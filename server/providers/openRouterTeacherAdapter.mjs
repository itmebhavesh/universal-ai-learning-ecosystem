import { selectCitedSources } from '../citations.mjs';
import {
  logGeminiDiagnostic,
  sanitizeErrorMessage,
} from './geminiTeacherAdapter.mjs';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const OPENROUTER_CHAT_ENDPOINT = '/chat/completions';
export const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
export const DEFAULT_OPENROUTER_TIMEOUT_MS = 25000;

/**
 * Strips Gemini, OpenRouter, and Bearer credentials from error messages/logs.
 */
export function sanitizeOpenRouterErrorMessage(message, apiKey = '') {
  let clean = sanitizeErrorMessage(message, apiKey);
  clean = clean.replace(/sk-or-[0-9A-Za-z_-]{8,}/gi, '[REDACTED_KEY]');
  clean = clean.replace(/sk-[0-9A-Za-z_-]{12,}/gi, '[REDACTED_KEY]');
  clean = clean.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
  return clean;
}

function extractOpenRouterErrorDetail(rawText, apiKey = '') {
  if (!rawText || typeof rawText !== 'string') return '';
  try {
    const parsed = JSON.parse(rawText);
    const msg =
      parsed?.error?.message ||
      parsed?.message ||
      parsed?.error?.metadata?.raw ||
      rawText;
    return sanitizeOpenRouterErrorMessage(String(msg), apiKey);
  } catch {
    return sanitizeOpenRouterErrorMessage(rawText, apiKey);
  }
}

/**
 * Maps OpenRouter HTTP / network / timeout failures into safe HTTP statuses
 * and clear, non-sensitive student-facing error messages.
 */
export function mapOpenRouterFailure({
  rawStatus = null,
  rawMessage = '',
  apiKey = '',
  model = DEFAULT_OPENROUTER_MODEL,
  stage = 'openrouter.chat.completions',
  isTimeout = false,
}) {
  const safeRawMsg = sanitizeOpenRouterErrorMessage(rawMessage, apiKey);
  const lower = safeRawMsg.toLowerCase();

  let statusCode = 503;
  let code = 'OPENROUTER_UNAVAILABLE';
  let category = 'network_unavailable';
  let userMessage =
    'OpenRouter AI Teacher is temporarily unavailable (503). Please click Retry or switch to Safe Demo Mode.';

  if (isTimeout || lower.includes('aborted') || lower.includes('timeout')) {
    statusCode = 504;
    code = 'OPENROUTER_TIMEOUT';
    category = 'timeout_504';
    userMessage =
      'OpenRouter AI Teacher took too long to respond (504). Please click Retry.';
  } else if (
    rawStatus === 401 ||
    lower.includes('invalid api key') ||
    lower.includes('user not found') ||
    lower.includes('missing authentication') ||
    lower.includes('unauthorized')
  ) {
    statusCode = 401;
    code = 'OPENROUTER_UNAUTHORIZED';
    category = 'auth_401';
    userMessage =
      'OpenRouter API authentication failed (401). Check your server-side OPENROUTER_API_KEY or switch to demo mode.';
  } else if (
    rawStatus === 402 ||
    lower.includes('insufficient credits') ||
    lower.includes('more credits') ||
    lower.includes('can only afford') ||
    lower.includes('payment required')
  ) {
    statusCode = 402;
    code = 'OPENROUTER_INSUFFICIENT_CREDITS';
    category = 'credits_402';
    userMessage =
      'OpenRouter account has insufficient credits (402). Use a free model such as openrouter/free or switch to Safe Demo Mode.';
  } else if (
    rawStatus === 403 ||
    lower.includes('forbidden') ||
    lower.includes('permission denied')
  ) {
    statusCode = 403;
    code = 'OPENROUTER_FORBIDDEN';
    category = 'forbidden_403';
    userMessage =
      'OpenRouter denied access to this request or model (403). Check your OpenRouter key permissions or selected model.';
  } else if (
    rawStatus === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('quota')
  ) {
    statusCode = 429;
    code = 'OPENROUTER_RATE_LIMITED';
    category = 'rate_limit_429';
    userMessage =
      'OpenRouter rate limit reached (429). Please wait a few seconds and click Retry.';
  } else if (rawStatus === 404 || lower.includes('no endpoints found')) {
    statusCode = 503;
    code = 'OPENROUTER_MODEL_UNAVAILABLE';
    category = 'model_not_found_404';
    userMessage =
      'The configured OpenRouter model is unavailable (404). Set OPENROUTER_MODEL to an active model such as openrouter/free.';
  } else if (rawStatus === 400) {
    statusCode = 400;
    code = 'OPENROUTER_BAD_REQUEST';
    category = 'bad_request_400';
    userMessage =
      'OpenRouter could not accept this request (400). Try shortening or rephrasing your question.';
  } else if (rawStatus === 500) {
    statusCode = 500;
    code = 'OPENROUTER_INTERNAL_ERROR';
    category = 'provider_500';
    userMessage =
      'OpenRouter encountered an internal server error (500). Please click Retry in a moment.';
  } else if (
    rawStatus === 502 ||
    rawStatus === 503 ||
    rawStatus === 504 ||
    lower.includes('overloaded') ||
    lower.includes('provider returned error') ||
    lower.includes('temporarily unavailable')
  ) {
    statusCode = 503;
    code = 'OPENROUTER_UNAVAILABLE';
    category = 'overload_503';
    userMessage =
      'OpenRouter AI Teacher is temporarily unavailable (503). Please click Retry or switch to Safe Demo Mode.';
  } else if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('enotfound')
  ) {
    statusCode = 503;
    code = 'OPENROUTER_UNAVAILABLE';
    category = 'network_unavailable';
    userMessage =
      'Unable to reach OpenRouter API right now (503). Check your internet connection and click Retry.';
  }

  logGeminiDiagnostic({
    stage,
    model,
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

function toOpenRouterMessages(messages, systemPrompt) {
  const out = [];
  if (typeof systemPrompt === 'string' && systemPrompt.trim()) {
    out.push({ role: 'system', content: systemPrompt });
  }
  for (const msg of messages) {
    out.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    });
  }
  return out;
}

function extractOpenRouterReplyText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
}

/**
 * Generates a real Sage AI Teacher reply using the official OpenRouter Chat Completions API.
 */
export async function generateOpenRouterTeacherReply(
  payload,
  {
    apiKey,
    model = DEFAULT_OPENROUTER_MODEL,
    systemPrompt,
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_OPENROUTER_TIMEOUT_MS,
  }
) {
  if (typeof fetchImpl !== 'function') {
    throw mapOpenRouterFailure({
      rawStatus: 500,
      rawMessage: 'Global fetch is unavailable in this Node runtime.',
      apiKey,
      model,
    });
  }

  const configuredModel = String(model || '').trim() || DEFAULT_OPENROUTER_MODEL;
  const endpoint = `${OPENROUTER_BASE_URL}${OPENROUTER_CHAT_ENDPOINT}`;
  const controller = new AbortController();
  const safeTimeoutMs =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? timeoutMs
      : DEFAULT_OPENROUTER_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), safeTimeoutMs);

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'Universal AI Learning Ecosystem',
      },
      body: JSON.stringify({
        model: configuredModel,
        messages: toOpenRouterMessages(payload.messages, systemPrompt),
        temperature: payload.mode === 'quiz' ? 0.5 : 0.7,
        max_tokens: 2048,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort =
      err?.name === 'AbortError' ||
      String(err?.message || '')
        .toLowerCase()
        .includes('aborted');
    throw mapOpenRouterFailure({
      rawStatus: null,
      rawMessage: err instanceof Error ? err.message : String(err || ''),
      apiKey,
      model: configuredModel,
      isTimeout: isAbort,
    });
  } finally {
    clearTimeout(timer);
  }

  const rawBodyText = await response.text().catch(() => '');
  if (!response.ok) {
    throw mapOpenRouterFailure({
      rawStatus: response.status,
      rawMessage: extractOpenRouterErrorDetail(rawBodyText, apiKey),
      apiKey,
      model: configuredModel,
    });
  }

  let data;
  try {
    data = JSON.parse(rawBodyText);
  } catch {
    throw mapOpenRouterFailure({
      rawStatus: 502,
      rawMessage: 'OpenRouter returned unreadable JSON payload.',
      apiKey,
      model: configuredModel,
    });
  }

  if (data?.error) {
    const embeddedStatus =
      typeof data.error.code === 'number' ? data.error.code : 503;
    throw mapOpenRouterFailure({
      rawStatus: embeddedStatus,
      rawMessage: data.error.message || 'OpenRouter provider returned an error.',
      apiKey,
      model: configuredModel,
    });
  }

  const replyText = extractOpenRouterReplyText(data);
  if (!replyText) {
    const emptyErr = new Error(
      'OpenRouter returned an empty response. Please click Retry.'
    );
    emptyErr.statusCode = 503;
    emptyErr.code = 'OPENROUTER_EMPTY_RESPONSE';
    emptyErr.category = 'empty_response';
    emptyErr.isMappedTeacherError = true;
    logGeminiDiagnostic({
      stage: 'openrouter.chat.completions',
      model: configuredModel,
      rawStatus: 200,
      category: 'empty_response',
      statusCode: 503,
      code: 'OPENROUTER_EMPTY_RESPONSE',
      sanitizedMessage: 'OpenRouter response contained no assistant text.',
    });
    throw emptyErr;
  }

  const usedModel =
    typeof data?.model === 'string' && data.model.trim()
      ? data.model.trim()
      : configuredModel;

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
    provider: 'openrouter',
    model: usedModel,
    isDemo: false,
    systemPromptPrepared: systemPrompt.length > 0,
    citations,
    groundedUsed,
    noRelevantPassageFound,
    notice: `Powered by OpenRouter (${usedModel}).`,
  };
}
