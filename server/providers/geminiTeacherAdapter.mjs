import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { selectCitedSources } from '../citations.mjs';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
// Verified Free Tier models (2.5-flash returned 404 for new keys)
const FREE_TIER_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
const MODEL_VERIFICATION_TTL_MS = 5 * 60 * 1000;

// In-memory verification cache keyed by short SHA-256 key fingerprint + candidate model
const verifiedModelCache = new Map();

export function clearGeminiModelCache() {
  verifiedModelCache.clear();
}

export function normalizeGeminiModelName(name) {
  return String(name || '').trim().replace(/^models\//, '');
}

/**
 * Strips any API key strings or key query params before error reporting or logging.
 */
export function sanitizeErrorMessage(message, apiKey = '') {
  let clean = typeof message === 'string' ? message : String(message || '');
  if (apiKey && apiKey.length >= 6) {
    clean = clean.split(apiKey).join('[REDACTED]');
  }
  clean = clean.replace(/AIza[0-9A-Za-z_-]{8,}/g, '[REDACTED_KEY]');
  clean = clean.replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
  return clean;
}

/**
 * Safe server-side diagnostic logger.
 * Logs ONLY status, category, stage, model, and sanitized message.
 * Never logs API keys, request headers, or student content.
 */
export function logGeminiDiagnostic({
  stage,
  model,
  rawStatus,
  category,
  statusCode,
  code,
  sanitizedMessage,
}) {
  const entry = {
    timestamp: new Date().toISOString(),
    stage: stage || 'unknown',
    model: model || DEFAULT_GEMINI_MODEL,
    rawStatus: rawStatus ?? 'none',
    category: category || 'unknown',
    statusCode,
    code,
    message: String(sanitizedMessage || '').slice(0, 280),
  };
  console.error('[AI Teacher Diagnostic]', JSON.stringify(entry));
}

function getKeyFingerprint(apiKey) {
  return crypto
    .createHash('sha256')
    .update(String(apiKey || ''))
    .digest('hex')
    .slice(0, 12);
}

function extractHttpStatus(err) {
  if (typeof err?.status === 'number') return err.status;
  if (typeof err?.statusCode === 'number') return err.statusCode;

  // Some SDK/fetch errors embed {"error":{"code":429,...}} inside message
  const rawMessage = typeof err?.message === 'string' ? err.message : '';
  const codeMatch = rawMessage.match(/"code"\s*:\s*(\d{3})/);
  if (codeMatch) {
    const parsed = Number(codeMatch[1]);
    if (Number.isInteger(parsed) && parsed >= 400 && parsed <= 599) {
      return parsed;
    }
  }
  return null;
}

/**
 * Maps Gemini SDK / network failures into safe HTTP statuses (400, 401, 403, 429, 500, 503)
 * and distinct diagnostic categories.
 */
export function mapGeminiError(err, apiKey = '', contextMeta = {}) {
  if (err && err.isMappedTeacherError) {
    return err;
  }

  const rawStatus = extractHttpStatus(err);
  const safeRawMsg = sanitizeErrorMessage(err?.message || '', apiKey);
  const lower = safeRawMsg.toLowerCase();

  let statusCode = 503;
  let code = 'GEMINI_UNAVAILABLE';
  let category = 'network_unavailable';
  let userMessage =
    'Gemini AI Teacher is temporarily unavailable (503). Please click Retry or switch to Safe Demo Mode.';

  if (
    rawStatus === 401 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthorized') ||
    lower.includes('invalid api key')
  ) {
    statusCode = 401;
    code = 'GEMINI_UNAUTHORIZED';
    category = 'auth_401';
    userMessage =
      'Gemini API authentication failed (401). Check your server-side key in .env / .env.local or use demo mode.';
  } else if (
    rawStatus === 403 ||
    lower.includes('permission denied') ||
    lower.includes('forbidden')
  ) {
    statusCode = 403;
    code = 'GEMINI_FORBIDDEN';
    category = 'forbidden_403';
    userMessage =
      'Gemini API access was denied (403). Verify that Gemini Developer API is enabled for this project without restricted key permissions.';
  } else if (
    rawStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    statusCode = 429;
    code = 'GEMINI_RATE_LIMITED';
    category = 'rate_limit_429';
    userMessage =
      'Gemini Free Tier rate limit reached (429). Please wait a few seconds and click Retry.';
  } else if (rawStatus === 400) {
    statusCode = 400;
    code = 'GEMINI_BAD_REQUEST';
    category = 'bad_request_400';
    userMessage =
      'Gemini could not accept this request (400). Try shortening or rephrasing your question.';
  } else if (rawStatus === 404) {
    statusCode = 503;
    code = 'GEMINI_MODEL_UNAVAILABLE';
    category = 'model_not_found_404';
    userMessage =
      'The configured Gemini model is not available for this project (404). Set GEMINI_MODEL to an active Free Tier model such as gemini-3.5-flash-lite.';
  } else if (rawStatus === 500) {
    statusCode = 500;
    code = 'GEMINI_INTERNAL_ERROR';
    category = 'provider_500';
    userMessage =
      'Gemini encountered an internal server error (500). Please click Retry in a moment.';
  } else if (
    rawStatus === 503 ||
    rawStatus === 502 ||
    rawStatus === 504 ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded')
  ) {
    statusCode = 503;
    code = 'GEMINI_UNAVAILABLE';
    category = 'overload_503';
    userMessage =
      'Gemini AI Teacher is temporarily unavailable (503 — high model demand). Please click Retry or switch GEMINI_MODEL to gemini-3.5-flash-lite.';
  } else if (
    lower.includes('fetch failed') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound')
  ) {
    statusCode = 503;
    code = 'GEMINI_UNAVAILABLE';
    category = 'network_unavailable';
    userMessage =
      'Unable to reach Gemini API right now (503). Check your internet connection and click Retry.';
  }

  logGeminiDiagnostic({
    stage: contextMeta.stage || 'gemini_request',
    model: contextMeta.model || DEFAULT_GEMINI_MODEL,
    rawStatus,
    category,
    statusCode,
    code,
    sanitizedMessage: safeRawMsg,
  });

  const mapped = new Error(userMessage);
  mapped.statusCode = statusCode;
  mapped.code = code;
  mapped.category = category;
  mapped.rawStatus = rawStatus;
  mapped.isMappedTeacherError = true;
  return mapped;
}

/**
 * Converts client chat messages ('user' | 'assistant') into Gemini Content objects ('user' | 'model').
 */
export function toGeminiContents(messages) {
  return messages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));
}

async function verifySingleModel(client, modelId) {
  const info = await client.models.get({ model: modelId });
  const actions = Array.isArray(info?.supportedActions)
    ? info.supportedActions
    : null;
  if (actions && !actions.includes('generateContent')) {
    const unsupportedErr = new Error(
      `Model ${modelId} does not support generateContent.`
    );
    unsupportedErr.statusCode = 503;
    unsupportedErr.code = 'GEMINI_MODEL_UNAVAILABLE';
    unsupportedErr.category = 'model_not_found_404';
    unsupportedErr.isMappedTeacherError = true;
    logGeminiDiagnostic({
      stage: 'models.get',
      model: modelId,
      rawStatus: 200,
      category: 'model_not_found_404',
      statusCode: 503,
      code: 'GEMINI_MODEL_UNAVAILABLE',
      sanitizedMessage: unsupportedErr.message,
    });
    throw unsupportedErr;
  }
  return normalizeGeminiModelName(info?.name || modelId);
}

/**
 * Verifies that the configured GEMINI_MODEL (default: gemini-3.8-flash) is
 * accessible on this project's API tier before generating content.
 * Caches verification per key fingerprint + configured model for 5 minutes.
 */
export async function verifyAndResolveGeminiModel(
  client,
  candidateModel,
  apiKey
) {
  const requested = normalizeGeminiModelName(candidateModel) || DEFAULT_GEMINI_MODEL;
  const cacheKey = `${getKeyFingerprint(apiKey)}:${requested}`;
  const cached = verifiedModelCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached;
  }

  try {
    const verifiedName = await verifySingleModel(client, requested);
    const record = {
      resolvedModel: verifiedName,
      requestedModel: requested,
      fallbackUsed: false,
      expiresAt: Date.now() + MODEL_VERIFICATION_TTL_MS,
    };
    verifiedModelCache.set(cacheKey, record);
    return record;
  } catch (err) {
    const status = extractHttpStatus(err);
    // Only probe free-tier fallbacks when the default candidate returned 404 (not available on project)
    if (status === 404 && requested === DEFAULT_GEMINI_MODEL) {
      logGeminiDiagnostic({
        stage: 'models.get',
        model: requested,
        rawStatus: 404,
        category: 'model_not_found_404',
        statusCode: 404,
        code: 'GEMINI_MODEL_404_PROBING_FALLBACK',
        sanitizedMessage: sanitizeErrorMessage(err?.message || '', apiKey),
      });
      for (const fallbackModel of FREE_TIER_FALLBACK_MODELS) {
        try {
          const verifiedFallback = await verifySingleModel(
            client,
            fallbackModel
          );
          const record = {
            resolvedModel: verifiedFallback,
            requestedModel: requested,
            fallbackUsed: true,
            expiresAt: Date.now() + MODEL_VERIFICATION_TTL_MS,
          };
          verifiedModelCache.set(cacheKey, record);
          return record;
        } catch (fallbackErr) {
          const fallbackStatus = extractHttpStatus(fallbackErr);
          if (fallbackStatus !== 404) {
            throw mapGeminiError(fallbackErr, apiKey, {
              stage: 'models.get',
              model: fallbackModel,
            });
          }
        }
      }
    }
    throw mapGeminiError(err, apiKey, {
      stage: 'models.get',
      model: requested,
    });
  }
}

function extractReplyText(response) {
  if (typeof response?.text === 'string' && response.text.trim()) {
    return response.text.trim();
  }
  const parts = response?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const joined = parts
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
    if (joined) return joined;
  }
  return '';
}

/**
 * Generates a real Sage AI Teacher reply using the official @google/genai SDK.
 */
export async function generateGeminiTeacherReply(
  payload,
  { apiKey, model, systemPrompt, createClient }
) {
  const client =
    typeof createClient === 'function'
      ? createClient(apiKey)
      : new GoogleGenAI({ apiKey });

  const modelResolution = await verifyAndResolveGeminiModel(
    client,
    model || DEFAULT_GEMINI_MODEL,
    apiKey
  );

  const usedModel = modelResolution.resolvedModel;

  try {
    const response = await client.models.generateContent({
      model: usedModel,
      contents: toGeminiContents(payload.messages),
      config: {
        systemInstruction: systemPrompt,
        temperature: payload.mode === 'quiz' ? 0.5 : 0.7,
        maxOutputTokens: 2048,
      },
    });

    const replyText = extractReplyText(response);
    if (!replyText) {
      const finishReason = response?.candidates?.[0]?.finishReason || 'UNKNOWN';
      if (finishReason === 'SAFETY') {
        const safetyErr = new Error(
          'Sage could not answer that phrasing due to safety guidelines. Please rephrase your study question.'
        );
        safetyErr.statusCode = 400;
        safetyErr.code = 'GEMINI_SAFETY_BLOCKED';
        safetyErr.category = 'bad_request_400';
        safetyErr.isMappedTeacherError = true;
        logGeminiDiagnostic({
          stage: 'models.generateContent',
          model: usedModel,
          rawStatus: 200,
          category: 'bad_request_400',
          statusCode: 400,
          code: 'GEMINI_SAFETY_BLOCKED',
          sanitizedMessage: 'Response blocked by safety filter.',
        });
        throw safetyErr;
      }

      const emptyErr = new Error(
        'Gemini returned an empty response. Please click Retry.'
      );
      emptyErr.statusCode = 503;
      emptyErr.code = 'GEMINI_EMPTY_RESPONSE';
      emptyErr.category = 'empty_response';
      emptyErr.isMappedTeacherError = true;
      logGeminiDiagnostic({
        stage: 'models.generateContent',
        model: usedModel,
        rawStatus: 200,
        category: 'empty_response',
        statusCode: 503,
        code: 'GEMINI_EMPTY_RESPONSE',
        sanitizedMessage: `Empty response text (finishReason=${finishReason}).`,
      });
      throw emptyErr;
    }

    const hasExcerpts =
      Array.isArray(payload.documentExcerpts) &&
      payload.documentExcerpts.length > 0;
    const citations = hasExcerpts
      ? selectCitedSources(replyText, payload.documentExcerpts)
      : [];
    const groundedUsed = citations.length > 0;
    const noRelevantPassageFound =
      Boolean(payload.noRelevantPassageFound) ||
      (hasExcerpts && citations.length === 0);

    return {
      reply: replyText,
      mode: payload.mode,
      language: payload.language,
      provider: 'gemini',
      model: usedModel,
      isDemo: false,
      systemPromptPrepared: systemPrompt.length > 0,
      citations,
      groundedUsed,
      noRelevantPassageFound,
      notice: modelResolution.fallbackUsed
        ? `Powered by Gemini (${usedModel}; ${modelResolution.requestedModel} was unavailable on this project).`
        : `Powered by Gemini (${usedModel}).`,
    };
  } catch (err) {
    throw mapGeminiError(err, apiKey, {
      stage: 'models.generateContent',
      model: usedModel,
    });
  }
}
