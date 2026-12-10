import crypto from 'node:crypto';

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

export function clearFirebaseCertCacheForTests() {
  cachedCerts = null;
  cachedCertsExpiresAt = 0;
}

export function getConfiguredFirebaseProjectId() {
  const explicit = (process.env.FIREBASE_PROJECT_ID || '').trim();
  if (explicit) return explicit;
  return '';
}

function decodeBase64UrlToBuffer(segment) {
  const padded = String(segment || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const mod = padded.length % 4;
  const normalized = mod ? padded + '='.repeat(4 - mod) : padded;
  return Buffer.from(normalized, 'base64');
}

function parseJsonSegment(segment) {
  return JSON.parse(decodeBase64UrlToBuffer(segment).toString('utf8'));
}

async function fetchGooglePublicCerts(fetchImpl = globalThis.fetch) {
  if (cachedCerts && Date.now() < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch is unavailable for token verification.');
  }

  const response = await fetchImpl(FIREBASE_CERTS_URL, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Unable to fetch Firebase public certs (${response.status}).`);
  }

  const certs = await response.json();
  const cacheControl = response.headers?.get?.('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch
    ? Math.max(60, Number(maxAgeMatch[1])) * 1000
    : 5 * 60 * 1000;

  cachedCerts = certs;
  cachedCertsExpiresAt = Date.now() + maxAgeMs;
  return certs;
}

/**
 * Verifies a Firebase ID Token (RS256 JWT) using Google's public x509 certificates.
 */
export async function verifyFirebaseJwt(
  token,
  projectId,
  { fetchImpl = globalThis.fetch, nowSeconds = Math.floor(Date.now() / 1000) } = {}
) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Invalid authentication token format.' };
  }

  let header;
  let claims;
  try {
    header = parseJsonSegment(parts[0]);
    claims = parseJsonSegment(parts[1]);
  } catch {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Unreadable authentication token.' };
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Unsupported authentication token signature.' };
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (
    claims?.aud !== projectId ||
    claims?.iss !== expectedIssuer ||
    typeof claims?.sub !== 'string' ||
    !claims.sub.trim()
  ) {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Authentication token does not match this project.' };
  }

  if (typeof claims.exp !== 'number' || claims.exp <= nowSeconds) {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_EXPIRED', error: 'Your session expired. Please log in again.' };
  }

  if (typeof claims.iat !== 'number' || claims.iat > nowSeconds + 300) {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Authentication token timestamp is invalid.' };
  }

  let certs;
  try {
    certs = await fetchGooglePublicCerts(fetchImpl);
  } catch {
    return { ok: false, status: 503, code: 'AUTH_VERIFICATION_UNAVAILABLE', error: 'Unable to verify authentication session right now.' };
  }

  const certPem = certs?.[header.kid];
  if (typeof certPem !== 'string') {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Authentication signing key is unknown or rotated.' };
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = decodeBase64UrlToBuffer(parts[2]);
    const valid = verifier.verify(certPem, signature);
    if (!valid) {
      return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Authentication token signature verification failed.' };
    }
    return { ok: true, uid: claims.sub, email: typeof claims.email === 'string' ? claims.email : '' };
  } catch {
    return { ok: false, status: 401, code: 'AUTH_TOKEN_INVALID', error: 'Authentication token verification failed.' };
  }
}

/**
 * Enforces Firebase session verification on server API endpoints when
 * FIREBASE_PROJECT_ID is configured on the server.
 */
export async function verifyFirebaseRequestAuth(req, options = {}) {
  const projectId = options.firebaseProjectId ?? getConfiguredFirebaseProjectId();
  if (!projectId) {
    return { ok: true, uid: null, authRequired: false };
  }

  const rawAuthHeader = String(req?.headers?.authorization || '');
  const bearerMatch = rawAuthHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch || !bearerMatch[1].trim()) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Please log in to use the AI Teacher.',
    };
  }

  const token = bearerMatch[1].trim();
  if (typeof options.verifyAuthToken === 'function') {
    return options.verifyAuthToken(token, projectId);
  }

  return verifyFirebaseJwt(token, projectId, options);
}
