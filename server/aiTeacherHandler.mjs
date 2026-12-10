import fs from 'node:fs';
import path from 'node:path';
import { verifyFirebaseRequestAuth } from './authMiddleware.mjs';
import {
  getTeacherProviderStatus,
  getTeacherReply,
} from './providers/teacherProvider.mjs';
import {
  logGeminiDiagnostic,
  sanitizeErrorMessage,
} from './providers/geminiTeacherAdapter.mjs';

const MAX_BODY_BYTES = 32 * 1024; // 32 KB guard (supports up to 20 turns + 4,000-char excerpts)
const MAX_MESSAGES = 20;
const MAX_USER_MESSAGE_LENGTH = 1000;
const MAX_ASSISTANT_HISTORY_LENGTH = 8000;

const MAX_EXCERPTS = 5;
const MAX_EXCERPT_CHARS = 1200;
const MAX_EXCERPT_TOTAL_CHARS = 4000;

const ALLOWED_MODES = new Set(['concept', 'socratic', 'quiz']);
const ALLOWED_LANGUAGES = new Set(['English', 'हिंदी', 'ગુજરાતી']);
const ALLOWED_EXCERPT_KINDS = new Set(['pdf', 'note']);

const DISALLOWED_PRIVACY_KEYS = new Set([
  'attachments',
  'attachment',
  'files',
  'file',
  'documents',
  'document',
  'lockerItems',
  'lockerContent',
  'noteContent',
  'sourcePreview',
  'pages',
  'pdfBytes',
  'rawText',
]);

let lastEnvSignature = '';
const envManagedKeys = new Set();

/**
 * Lightweight server-side .env / .env.local loader (no extra dependency).
 * Never exposes variables to Vite client bundles, and reloads if .env/.env.local
 * mtimes change while preserving process-level environment overrides.
 */
export function loadServerEnv(rootDir = process.cwd()) {
  const filenames = ['.env', '.env.local'];
  const fileEntries = filenames.map((filename) => {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) return { filePath, exists: false, mtimeMs: 0 };
    try {
      const stat = fs.statSync(filePath);
      return { filePath, exists: true, mtimeMs: stat.mtimeMs };
    } catch {
      return { filePath, exists: false, mtimeMs: 0 };
    }
  });

  const signature = `${rootDir}|${fileEntries
    .map((f) => `${f.exists ? f.mtimeMs : 'missing'}`)
    .join('|')}`;
  if (signature === lastEnvSignature) return;
  lastEnvSignature = signature;

  for (const key of envManagedKeys) {
    delete process.env[key];
  }
  envManagedKeys.clear();

  for (const entry of fileEntries) {
    if (!entry.exists) continue;
    try {
      const content = fs.readFileSync(entry.filePath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env) || envManagedKeys.has(key)) {
          process.env[key] = val;
          envManagedKeys.add(key);
        }
      }
    } catch {
      // Ignore unreadable env files safely
    }
  }
}

export function resetServerEnvLoaderForTests() {
  for (const key of envManagedKeys) {
    delete process.env[key];
  }
  envManagedKeys.clear();
  lastEnvSignature = '';
}

function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function createBodyError(message, statusCode, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function parseJsonStringBody(raw) {
  if (!raw.trim()) {
    throw createBodyError('Request body is empty.', 400, 'EMPTY_BODY');
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    throw createBodyError(
      'Request payload exceeds 32 KB limit.',
      413,
      'PAYLOAD_TOO_LARGE'
    );
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw createBodyError('Invalid JSON payload.', 400, 'INVALID_JSON');
  }
}

function readJsonBody(req) {
  const declaredLength = Number(req?.headers?.['content-length']);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return Promise.reject(
      createBodyError(
        'Request payload exceeds 32 KB limit.',
        413,
        'PAYLOAD_TOO_LARGE'
      )
    );
  }

  // Support serverless runtimes (such as Vercel Node functions) that pre-parse req.body
  if (req && req.body !== undefined) {
    try {
      if (typeof req.body === 'string') {
        return Promise.resolve(parseJsonStringBody(req.body));
      }
      if (Buffer.isBuffer(req.body) || req.body instanceof Uint8Array) {
        const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body);
        if (buf.byteLength > MAX_BODY_BYTES) {
          return Promise.reject(
            createBodyError(
              'Request payload exceeds 32 KB limit.',
              413,
              'PAYLOAD_TOO_LARGE'
            )
          );
        }
        return Promise.resolve(parseJsonStringBody(buf.toString('utf8')));
      }
      if (req.body === null || Array.isArray(req.body) || typeof req.body !== 'object') {
        return Promise.reject(
          createBodyError(
            'Unsupported request body type. Send a JSON object.',
            400,
            'UNSUPPORTED_BODY_TYPE'
          )
        );
      }

      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) {
        return Promise.reject(
          createBodyError(
            'Request payload exceeds 32 KB limit.',
            413,
            'PAYLOAD_TOO_LARGE'
          )
        );
      }
      return Promise.resolve(req.body);
    } catch (err) {
      if (typeof err?.statusCode === 'number') {
        return Promise.reject(err);
      }
      return Promise.reject(
        createBodyError('Invalid JSON payload.', 400, 'INVALID_JSON')
      );
    }
  }

  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    let settled = false;
    const chunks = [];

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        chunks.length = 0;
        if (typeof req.pause === 'function') {
          req.pause();
        }
        reject(
          createBodyError(
            'Request payload exceeds 32 KB limit.',
            413,
            'PAYLOAD_TOO_LARGE'
          )
        );
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(parseJsonStringBody(raw));
      } catch (err) {
        reject(err);
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(
        createBodyError('Failed to read request body.', 400, 'READ_ERROR')
      );
    });
  });
}

function hasDisallowedPrivacyFields(body) {
  for (const key of DISALLOWED_PRIVACY_KEYS) {
    if (body[key] !== undefined) return true;
  }
  if (body.context && typeof body.context === 'object') {
    for (const key of DISALLOWED_PRIVACY_KEYS) {
      if (body.context[key] !== undefined) return true;
    }
  }
  return false;
}

function validateExcerpts(body) {
  const { documentConsentConfirmed, documentExcerpts, noRelevantPassageFound } =
    body;

  if (
    documentConsentConfirmed !== undefined &&
    typeof documentConsentConfirmed !== 'boolean'
  ) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CONSENT_FLAG',
      error: 'Invalid document consent flag.',
    };
  }

  if (noRelevantPassageFound !== undefined && typeof noRelevantPassageFound !== 'boolean') {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_GROUNDING_FLAG',
      error: 'Invalid document match flag.',
    };
  }

  // Strictly refuse documentExcerpts whenever explicit consent is not confirmed
  if (documentExcerpts !== undefined && documentConsentConfirmed !== true) {
    return {
      ok: false,
      status: 400,
      code: 'DOCUMENT_CONSENT_REQUIRED',
      error:
        'Explicit document sharing consent is required before document excerpts can be sent.',
    };
  }

  if (documentConsentConfirmed !== true || documentExcerpts === undefined) {
    return {
      ok: true,
      documentConsentConfirmed: documentConsentConfirmed === true,
      documentExcerpts: [],
      noRelevantPassageFound:
        documentConsentConfirmed === true && noRelevantPassageFound === true,
    };
  }

  if (!Array.isArray(documentExcerpts)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_EXCERPTS',
      error: 'documentExcerpts must be an array.',
    };
  }

  if (documentExcerpts.length > MAX_EXCERPTS) {
    return {
      ok: false,
      status: 400,
      code: 'TOO_MANY_EXCERPTS',
      error: `At most ${MAX_EXCERPTS} document excerpts may be included per question.`,
    };
  }

  const normalizedExcerpts = [];
  let totalExcerptChars = 0;

  for (const rawItem of documentExcerpts) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_EXCERPT_ITEM',
        error: 'Each document excerpt must be an object.',
      };
    }

    const fileName =
      typeof rawItem.fileName === 'string' ? rawItem.fileName.trim() : '';
    if (!fileName || fileName.length > 160) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_EXCERPT_FILENAME',
        error: 'Each document excerpt requires a valid filename (1-160 chars).',
      };
    }

    const sourceKind = ALLOWED_EXCERPT_KINDS.has(rawItem.sourceKind)
      ? rawItem.sourceKind
      : null;
    if (!sourceKind) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_EXCERPT_KIND',
        error: 'Excerpt sourceKind must be "pdf" or "note".',
      };
    }

    let pageNumber;
    if (sourceKind === 'pdf') {
      if (
        typeof rawItem.pageNumber !== 'number' ||
        !Number.isInteger(rawItem.pageNumber) ||
        rawItem.pageNumber < 1
      ) {
        return {
          ok: false,
          status: 400,
          code: 'INVALID_EXCERPT_PAGE',
          error: 'PDF excerpts must include a valid pageNumber (>= 1).',
        };
      }
      pageNumber = rawItem.pageNumber;
    }

    const text = typeof rawItem.text === 'string' ? rawItem.text.trim() : '';
    if (!text) {
      return {
        ok: false,
        status: 400,
        code: 'EMPTY_EXCERPT',
        error: 'Document excerpt text cannot be empty.',
      };
    }

    if (text.length > MAX_EXCERPT_CHARS) {
      return {
        ok: false,
        status: 400,
        code: 'EXCERPT_TOO_LONG',
        error: `Each document excerpt must be ${MAX_EXCERPT_CHARS} characters or fewer.`,
      };
    }

    totalExcerptChars += text.length;
    if (totalExcerptChars > MAX_EXCERPT_TOTAL_CHARS) {
      return {
        ok: false,
        status: 400,
        code: 'EXCERPT_TOTAL_TOO_LARGE',
        error: `Combined document excerpts cannot exceed ${MAX_EXCERPT_TOTAL_CHARS} characters.`,
      };
    }

    const resourceId =
      typeof rawItem.resourceId === 'string'
        ? rawItem.resourceId.trim().slice(0, 120)
        : '';

    normalizedExcerpts.push({
      resourceId,
      fileName,
      sourceKind,
      ...(pageNumber !== undefined ? { pageNumber } : {}),
      text,
    });
  }

  return {
    ok: true,
    documentConsentConfirmed: true,
    documentExcerpts: normalizedExcerpts,
    noRelevantPassageFound:
      normalizedExcerpts.length === 0 && noRelevantPassageFound === true,
  };
}

export function validateTeacherPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_BODY',
      error: 'Expected JSON object.',
    };
  }

  if (hasDisallowedPrivacyFields(body)) {
    return {
      ok: false,
      status: 400,
      code: 'PRIVATE_FILES_NOT_ALLOWED',
      error:
        'Unapproved file attachments or raw Study Locker document payloads cannot be sent to /api/ai-teacher.',
    };
  }

  const { messages, mode, language, context } = body;

  if (!Array.isArray(messages) || messages.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'MESSAGES_REQUIRED',
      error: 'Please enter a message before sending.',
    };
  }

  if (messages.length > MAX_MESSAGES) {
    return {
      ok: false,
      status: 400,
      code: 'TOO_MANY_MESSAGES',
      error: `Conversation window exceeds ${MAX_MESSAGES} messages.`,
    };
  }

  const normalizedMessages = [];
  for (const item of messages) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_MESSAGE',
        error: 'Invalid message item.',
      };
    }
    if (item.role !== 'user' && item.role !== 'assistant') {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_ROLE',
        error: 'Invalid message role.',
      };
    }
    if (typeof item.content !== 'string' || !item.content.trim()) {
      return {
        ok: false,
        status: 400,
        code: 'EMPTY_MESSAGE',
        error: 'Message content cannot be empty.',
      };
    }

    const trimmedContent = item.content.trim();
    const maxLenForRole =
      item.role === 'user'
        ? MAX_USER_MESSAGE_LENGTH
        : MAX_ASSISTANT_HISTORY_LENGTH;

    if (trimmedContent.length > maxLenForRole) {
      return {
        ok: false,
        status: 400,
        code: 'MESSAGE_TOO_LONG',
        error:
          item.role === 'user'
            ? `Messages must be ${MAX_USER_MESSAGE_LENGTH} characters or fewer.`
            : `Assistant history entries must be ${MAX_ASSISTANT_HISTORY_LENGTH} characters or fewer.`,
      };
    }

    normalizedMessages.push({
      role: item.role,
      content: trimmedContent,
    });
  }

  const lastMessage = normalizedMessages[normalizedMessages.length - 1];
  if (lastMessage.role !== 'user') {
    return {
      ok: false,
      status: 400,
      code: 'USER_MESSAGE_EXPECTED',
      error: 'The latest message must come from the student.',
    };
  }

  const excerptValidation = validateExcerpts(body);
  if (!excerptValidation.ok) {
    return excerptValidation;
  }

  const safeMode = ALLOWED_MODES.has(mode) ? mode : 'concept';
  const safeLanguage = ALLOWED_LANGUAGES.has(language) ? language : 'English';
  const safeContext =
    context && typeof context === 'object' && !Array.isArray(context)
      ? {
          subject:
            typeof context.subject === 'string'
              ? context.subject.slice(0, 120)
              : '',
          topic:
            typeof context.topic === 'string'
              ? context.topic.slice(0, 160)
              : '',
          materialTitle:
            typeof context.materialTitle === 'string'
              ? context.materialTitle.slice(0, 120)
              : '',
          mainSubject:
            typeof context.mainSubject === 'string'
              ? context.mainSubject.slice(0, 80)
              : '',
          educationLevel:
            typeof context.educationLevel === 'string'
              ? context.educationLevel.slice(0, 60)
              : '',
          course:
            typeof context.course === 'string'
              ? context.course.slice(0, 80)
              : '',
          semester:
            typeof context.semester === 'string'
              ? context.semester.slice(0, 40)
              : '',
        }
      : undefined;

  return {
    ok: true,
    value: {
      messages: normalizedMessages,
      mode: safeMode,
      language: safeLanguage,
      context: safeContext,
      documentConsentConfirmed: excerptValidation.documentConsentConfirmed,
      documentExcerpts: excerptValidation.documentExcerpts,
      noRelevantPassageFound: excerptValidation.noRelevantPassageFound,
    },
  };
}

/**
 * Safe read-only status handler for GET /api/ai-teacher/status (never exposes keys).
 */
export function handleAiTeacherStatusRequest(req, res) {
  loadServerEnv();

  if (req.method !== 'GET') {
    sendJson(res, 405, {
      error: 'Method not allowed. Use GET /api/ai-teacher/status.',
      code: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  sendJson(res, 200, getTeacherProviderStatus());
}

/**
 * Node HTTP handler for POST /api/ai-teacher
 */
export async function handleAiTeacherRequest(req, res, options = {}) {
  loadServerEnv();

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      error: 'Method not allowed. Use POST /api/ai-teacher.',
      code: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  const authCheck = await verifyFirebaseRequestAuth(req, options);
  if (!authCheck.ok) {
    sendJson(res, authCheck.status, {
      error: authCheck.error,
      code: authCheck.code,
    });
    return;
  }

  try {
    const rawBody = await readJsonBody(req);
    const validation = validateTeacherPayload(rawBody);
    if (!validation.ok) {
      sendJson(res, validation.status, {
        error: validation.error,
        code: validation.code,
      });
      return;
    }

    const result = await getTeacherReply(validation.value, options);
    sendJson(res, 200, result);
  } catch (err) {
    const statusCode =
      typeof err?.statusCode === 'number' ? err.statusCode : 500;
    const code = typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR';
    const rawMessage =
      err instanceof Error && err.message
        ? err.message
        : 'Unable to process AI Teacher request right now.';
    let safeMessage = sanitizeErrorMessage(
      rawMessage,
      process.env.GEMINI_API_KEY || ''
    );
    safeMessage = sanitizeErrorMessage(
      safeMessage,
      process.env.OPENROUTER_API_KEY || ''
    );
    safeMessage = safeMessage
      .replace(/sk-or-[0-9A-Za-z_-]{8,}/gi, '[REDACTED_KEY]')
      .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
    if (!err?.isMappedTeacherError) {
      const activeProvider = (process.env.AI_PROVIDER || 'demo')
        .trim()
        .toLowerCase();
      const activeModel =
        activeProvider === 'openrouter'
          ? (process.env.OPENROUTER_MODEL || '').trim() || 'openrouter/free'
          : (process.env.GEMINI_MODEL || '').trim() || 'unset';
      logGeminiDiagnostic({
        stage: 'ai_teacher_handler',
        model: activeModel,
        rawStatus: statusCode,
        category:
          typeof err?.category === 'string'
            ? err.category
            : `http_${statusCode}`,
        statusCode,
        code,
        sanitizedMessage: safeMessage,
      });
    }
    if (statusCode === 413 && !res.headersSent) {
      res.setHeader('Connection', 'close');
    }
    sendJson(res, statusCode, { error: safeMessage, code });
  }
}
