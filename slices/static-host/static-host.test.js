import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { buildPublic } from './build.js';
import { PUBLIC_FILES, assertPublicPath, contentTypeFor } from './public-files.js';
import { MAX_URL_LENGTH, createStaticServer, parsePort } from './server.js';

const PROJECT_ROOT = resolve(import.meta.dirname, '../..');
let tempRoot;
let server;
let port;

const request = ({ method = 'GET', path = '/', headers = {} } = {}) => new Promise((resolveRequest, rejectRequest) => {
  const req = httpRequest({ host: '127.0.0.1', port, method, path, headers }, (response) => {
    const chunks = [];
    response.on('data', (chunk) => chunks.push(chunk));
    response.on('end', () => {
      resolveRequest({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
    });
  });
  req.on('error', rejectRequest);
  req.end();
});

const listFiles = async (directory, base = directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(fullPath, base));
    else files.push(relative(base, fullPath).replaceAll('\\', '/'));
  }
  return files.sort();
};

before(async () => {
  tempRoot = await mkdtemp(join(tmpdir(), 'shelfwise-dist-'));
  await buildPublic({ outDir: tempRoot });
  server = createStaticServer({ rootDir: tempRoot });
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  port = server.address().port;
});

after(async () => {
  await new Promise((resolveClose) => server.close(resolveClose));
  await rm(tempRoot, { recursive: true, force: true });
});

test('buildPublic emits exactly the declared public allowlist', async () => {
  const built = await listFiles(tempRoot);
  assert.deepEqual(built, [...PUBLIC_FILES].sort());
  assert.equal(built.includes('package.json'), false);
  assert.equal(built.includes('slices/catalog/catalog.test.js'), false);
  assert.equal(built.includes('slices/static-host/server.js'), false);
});

test('public path guards reject traversal, unknown files and non-canonical paths', () => {
  assert.equal(assertPublicPath('index.html'), 'index.html');
  assert.equal(contentTypeFor('index.html'), 'text/html; charset=utf-8');
  assert.equal(contentTypeFor('package.json'), null);

  for (const invalid of [
    '',
    null,
    42,
    '/index.html',
    '../index.html',
    'slices/../index.html',
    'slices/./books.js',
    'slices\\catalog\\books.js',
    'slices//catalog/books.js',
    'package.json',
    'a'.repeat(201),
  ]) {
    assert.throws(() => assertPublicPath(invalid), /public allowlist/);
  }
});

test('buildPublic refuses an unsafe output directory before deleting anything', async () => {
  await assert.rejects(() => buildPublic({ outDir: PROJECT_ROOT }), /Unsafe output directory/);
  await assert.rejects(() => buildPublic({ outDir: resolve(PROJECT_ROOT, '..') }), /Unsafe output directory/);
});

test('static server serves allowlisted files with fixed secure headers', async () => {
  const response = await request({ path: '/' });
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.equal(response.headers['x-frame-options'], 'DENY');
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['cross-origin-resource-policy'], 'same-origin');
  assert.match(response.headers['content-security-policy'], /default-src 'self'/);
  assert.match(response.headers['content-security-policy'], /object-src 'none'/);
  assert.match(response.body, /Shelfwise/);

  const script = await request({ path: '/main.js' });
  assert.equal(script.status, 200);
  assert.equal(script.headers['content-type'], 'text/javascript; charset=utf-8');

  const icon = await request({ path: '/icon.png' });
  assert.equal(icon.status, 200);
  assert.equal(icon.headers['content-type'], 'image/png');
});

test('static server supports HEAD without a body and rejects every other method', async () => {
  const head = await request({ method: 'HEAD', path: '/' });
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.ok(Number(head.headers['content-length']) > 0);

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'TRACE']) {
    const response = await request({ method, path: '/' });
    assert.equal(response.status, 405);
    assert.equal(response.headers.allow, 'GET, HEAD');
    assert.equal(response.body, 'Method not allowed');
  }
});

test('static server denies files that exist in the repo but are not in the public allowlist', async () => {
  for (const path of [
    '/package.json',
    '/server.mjs',
    '/MAP.md',
    '/slices/catalog/catalog.test.js',
    '/slices/static-host/server.js',
    '/.git/config',
    '/dist/index.html',
  ]) {
    const response = await request({ path });
    assert.equal(response.status, 404, path);
    assert.equal(response.body, 'Not found', path);
  }
});

test('static server denies traversal, dot segments, backslashes and double slashes', async () => {
  for (const path of [
    '/../package.json',
    '/%2e%2e/package.json',
    '/%2E%2E/package.json',
    '/slices/../index.html',
    '/slices/%2e%2e/index.html',
    '/slices/catalog/./books.js',
    '/slices%5ccatalog%5cbooks.js',
    '//index.html',
    '/index.html/',
  ]) {
    const response = await request({ path });
    assert.equal(response.status, 404, path);
    assert.equal(response.body, 'Not found', path);
  }
});

test('static server rejects query strings, malformed encodings and oversized URLs', async () => {
  const query = await request({ path: '/?v=1' });
  assert.equal(query.status, 404);
  assert.equal(query.body, 'Not found');

  const malformed = await request({ path: '/%ZZ' });
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body, 'Bad request');

  const oversized = await request({ path: `/${'a'.repeat(MAX_URL_LENGTH)}` });
  assert.equal(oversized.status, 400);
  assert.equal(oversized.body, 'Bad request');
});

test('static server rejects GET requests that try to carry a body', async () => {
  const response = await request({ path: '/', headers: { 'content-length': '1' } });
  assert.equal(response.status, 400);
  assert.equal(response.body, 'Bad request');
});

test('parsePort accepts only explicit safe ports', () => {
  assert.equal(parsePort(undefined), 5173);
  assert.equal(parsePort('8080'), 8080);
  for (const invalid of ['80', '0', '99999', 'abc', '5173.5', ' 5173']) {
    assert.throws(() => parsePort(invalid), /Invalid PORT/);
  }
});
