import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleAiTeacherRequest,
  handleAiTeacherStatusRequest,
  loadServerEnv,
} from './aiTeacherHandler.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DIST_DIR = path.join(DEFAULT_ROOT_DIR, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function sendPlainError(res, statusCode, message) {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(message);
}

function sendJsonError(res, statusCode, error, code) {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify({ error, code }));
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function isWithinDirectory(baseDir, targetPath) {
  const rel = path.relative(baseDir, targetPath);
  if (rel === '') return true;
  return !rel.startsWith('..') && !path.isAbsolute(rel);
}

function parseSafePathname(rawUrl) {
  const rawString = String(rawUrl || '/');
  const rawPathPart = rawString.split('?')[0].split('#')[0];

  // Block raw encoded traversal sequences before URL normalization collapses ".."
  let decodedRawPath;
  try {
    decodedRawPath = decodeURIComponent(rawPathPart);
  } catch {
    return { ok: false, status: 400, reason: 'Malformed URL encoding.' };
  }

  if (
    decodedRawPath.includes('\0') ||
    /(?:^|[\\/])\.\.(?:$|[\\/])/.test(decodedRawPath)
  ) {
    return { ok: false, status: 403, reason: 'Forbidden path.' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawString, 'http://localhost');
  } catch {
    return { ok: false, status: 400, reason: 'Invalid request URL.' };
  }

  let decodedPathname;
  try {
    decodedPathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    return { ok: false, status: 400, reason: 'Malformed URL pathname.' };
  }

  if (
    decodedPathname.includes('\0') ||
    /(?:^|[\\/])\.\.(?:$|[\\/])/.test(decodedPathname)
  ) {
    return { ok: false, status: 403, reason: 'Forbidden path.' };
  }

  return { ok: true, pathname: decodedPathname };
}

function serveFile(req, res, filePath, cacheControl) {
  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      sendPlainError(res, 404, 'Not found.');
      return;
    }

    setSecurityHeaders(res);
    res.statusCode = 200;
    res.setHeader('Content-Type', getMimeType(filePath));
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Cache-Control', cacheControl);

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      sendPlainError(res, 500, 'Failed to read static asset.');
    });
    stream.pipe(res);
  });
}

function resolveDistFile(distDir, pathname) {
  const relative = pathname.replace(/^\/+/, '');
  const candidate = path.resolve(distDir, relative);
  if (!isWithinDirectory(distDir, candidate)) {
    return { forbidden: true, filePath: null };
  }
  return { forbidden: false, filePath: candidate };
}

/**
 * Creates a production Node.js HTTP request listener serving dist/ + AI Teacher APIs.
 */
export function createProductionRequestHandler({
  distDir = DEFAULT_DIST_DIR,
  handlerOptions = {},
} = {}) {
  const resolvedDistDir = path.resolve(distDir);
  const indexHtmlPath = path.join(resolvedDistDir, 'index.html');

  return async function handleRequest(req, res) {
    try {
      const parsed = parseSafePathname(req.url);
      if (!parsed.ok) {
        sendPlainError(res, parsed.status, parsed.reason);
        return;
      }

      const pathname = parsed.pathname;

      if (pathname === '/api/ai-teacher/status') {
        setSecurityHeaders(res);
        handleAiTeacherStatusRequest(req, res);
        return;
      }

      if (pathname === '/api/ai-teacher' || pathname === '/api/ai-teacher/') {
        setSecurityHeaders(res);
        await handleAiTeacherRequest(req, res, handlerOptions);
        return;
      }

      if (pathname === '/api' || pathname.startsWith('/api/')) {
        sendJsonError(res, 404, 'API endpoint not found.', 'NOT_FOUND');
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendPlainError(res, 405, 'Method not allowed.');
        return;
      }

      const targetPath =
        pathname === '/' ? indexHtmlPath : resolveDistFile(resolvedDistDir, pathname);

      if (typeof targetPath === 'object') {
        if (targetPath.forbidden) {
          sendPlainError(res, 403, 'Forbidden path.');
          return;
        }
      }

      const requestedFile =
        typeof targetPath === 'string' ? targetPath : targetPath.filePath;

      const looksLikeAssetOrFile =
        pathname.startsWith('/assets/') || path.extname(pathname) !== '';

      fs.stat(requestedFile, (err, stat) => {
        if (!err && stat.isFile()) {
          const isHtml = path.extname(requestedFile).toLowerCase() === '.html';
          const cacheHeader = isHtml
            ? 'no-cache'
            : pathname.startsWith('/assets/')
              ? 'public, max-age=31536000, immutable'
              : 'public, max-age=3600';
          serveFile(req, res, requestedFile, cacheHeader);
          return;
        }

        if (looksLikeAssetOrFile) {
          sendPlainError(res, 404, 'Not found.');
          return;
        }

        // SPA fallback for client routes (never masks /api/* or missing /assets/* files)
        fs.stat(indexHtmlPath, (indexErr, indexStat) => {
          if (indexErr || !indexStat.isFile()) {
            sendPlainError(
              res,
              500,
              'Production build missing dist/index.html. Run npm run build first.'
            );
            return;
          }
          serveFile(req, res, indexHtmlPath, 'no-cache');
        });
      });
    } catch {
      sendPlainError(res, 500, 'Internal server error.');
    }
  };
}

export function createProductionServer(options = {}) {
  loadServerEnv(options.rootDir || DEFAULT_ROOT_DIR);
  const requestHandler = createProductionRequestHandler(options);
  return http.createServer((req, res) => {
    void requestHandler(req, res);
  });
}

function parsePort(rawPort, fallbackPort = 3000) {
  const num = Number(rawPort);
  if (Number.isInteger(num) && num >= 0 && num <= 65535 && rawPort !== '') {
    return num;
  }
  return fallbackPort;
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntrypoint) {
  const port = parsePort(process.env.PORT, 3000);
  const host = (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';
  const server = createProductionServer();

  server.listen(port, host, () => {
    const addr = server.address();
    const activePort =
      addr && typeof addr === 'object' ? addr.port : port;
    console.log(
      `[Universal AI Learning Ecosystem] Production server listening on http://${host}:${activePort}`
    );
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
