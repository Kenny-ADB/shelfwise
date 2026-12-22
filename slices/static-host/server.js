import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertPublicPath, contentTypeFor } from './public-files.js';

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(MODULE_DIR, '../..');
const DIST_DIR = join(PROJECT_ROOT, 'dist');

export const DEFAULT_PORT = 5173;
export const MAX_URL_LENGTH = 512;
const MAX_STATIC_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_METHODS = Object.freeze(['GET', 'HEAD']);

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://plan.tensorpass.app https://*.tensorpass.app https://tensorpass.app https://openrouter.ai https://*.openrouter.ai",
  "frame-src https://plan.tensorpass.app https://*.tensorpass.app https://openrouter.ai",
  "base-uri 'none'",
  "object-src 'none'",
  "form-action 'self' https://plan.tensorpass.app https://openrouter.ai",
].join('; ');

const SECURITY_HEADERS = Object.freeze({
  'cache-control': 'no-store',
  'content-security-policy': CONTENT_SECURITY_POLICY,
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
});

export function parsePort(value) {
  if (value === undefined || value === '') return DEFAULT_PORT;
  if (typeof value !== 'string' || !/^[0-9]{4,5}$/.test(value)) throw new Error('Invalid PORT.');
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid PORT.');
  return port;
}

const sendText = (response, method, status, message, extraHeaders = {}) => {
  const body = Buffer.from(message, 'utf8');
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-length': body.length,
    'content-type': 'text/plain; charset=utf-8',
    ...extraHeaders,
  });
  if (method === 'HEAD') {
    response.end();
    return;
  }
  response.end(body);
};

export function createStaticServer({ rootDir } = {}) {
  if (typeof rootDir !== 'string' || rootDir.length === 0) throw new Error('Invalid root directory.');
  const serveRoot = resolve(rootDir);

  return createServer({
    headersTimeout: 5000,
    keepAliveTimeout: 1000,
    maxHeaderSize: 8192,
    requestTimeout: 5000,
  }, async (request, response) => {
    const method = request.method ?? '';

    try {
      if (!ALLOWED_METHODS.includes(method)) {
        sendText(response, method, 405, 'Method not allowed', { allow: ALLOWED_METHODS.join(', ') });
        return;
      }

      if (typeof request.url !== 'string' || request.url.length === 0 || request.url.length > MAX_URL_LENGTH) {
        sendText(response, method, 400, 'Bad request');
        return;
      }

      if (request.headers['content-length'] !== undefined && request.headers['content-length'] !== '0') {
        sendText(response, method, 400, 'Bad request');
        return;
      }
      if (request.headers['transfer-encoding'] !== undefined) {
        sendText(response, method, 400, 'Bad request');
        return;
      }

      if (!request.url.startsWith('/') || request.url.includes('?') || request.url.includes('#')) {
        sendText(response, method, 404, 'Not found');
        return;
      }

      let decoded;
      try {
        decoded = decodeURIComponent(request.url);
      } catch {
        sendText(response, method, 400, 'Bad request');
        return;
      }

      if (decoded.includes('\0') || decoded.includes('\\')) {
        sendText(response, method, 404, 'Not found');
        return;
      }

      let relativePath;
      if (decoded === '/') {
        relativePath = 'index.html';
      } else {
        if (!decoded.startsWith('/')) {
          sendText(response, method, 404, 'Not found');
          return;
        }
        const segments = decoded.slice(1).split('/');
        if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
          sendText(response, method, 404, 'Not found');
          return;
        }
        relativePath = decoded.slice(1);
      }

      try {
        assertPublicPath(relativePath);
      } catch {
        sendText(response, method, 404, 'Not found');
        return;
      }

      const type = contentTypeFor(relativePath);
      if (type === null) {
        sendText(response, method, 404, 'Not found');
        return;
      }

      const filePath = resolve(serveRoot, relativePath);
      if (!filePath.startsWith(`${serveRoot}${sep}`)) {
        sendText(response, method, 404, 'Not found');
        return;
      }

      let info;
      try {
        info = await stat(filePath);
      } catch {
        sendText(response, method, 404, 'Not found');
        return;
      }

      if (!info.isFile() || info.size > MAX_STATIC_FILE_BYTES) {
        sendText(response, method, 404, 'Not found');
        return;
      }

      const headers = {
        ...SECURITY_HEADERS,
        'content-length': info.size,
        'content-type': type,
      };

      if (method === 'HEAD') {
        response.writeHead(200, headers);
        response.end();
        return;
      }

      let body;
      try {
        body = await readFile(filePath);
      } catch {
        sendText(response, method, 500, 'Unavailable');
        return;
      }

      response.writeHead(200, headers);
      response.end(body);
    } catch {
      if (!response.headersSent) sendText(response, method, 500, 'Unavailable');
      else response.destroy();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const port = parsePort(process.env.PORT);
    const server = createStaticServer({ rootDir: DIST_DIR });
    server.listen(port, '127.0.0.1', () => {
      console.log(`Shelfwise is running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Server failed.');
    process.exit(1);
  }
}
