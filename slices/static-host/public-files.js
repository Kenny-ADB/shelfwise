export const PUBLIC_FILES = Object.freeze([
  'index.html',
  'manifest.webmanifest',
  'icon.png',
  'main.js',
  'slices/catalog/books.js',
  'slices/catalog/catalog.js',
  'slices/catalog/tools.js',
  'slices/catalog-ui/styles.css',
  'slices/catalog-ui/view-model.js',
  'slices/catalog-ui/ui.js',
  'slices/ai-connect/ai-connect.css',
  'slices/ai-connect/ai-connect.js',
  'slices/ai-connect/config.js',
  'slices/scroll-reveal/scroll-reveal.css',
  'slices/scroll-reveal/scroll-reveal.js',
]);

const PUBLIC_FILE_SET = new Set(PUBLIC_FILES);

const MIME_BY_EXTENSION = Object.freeze({
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
});

const extensionOf = (path) => {
  const index = path.lastIndexOf('.');
  return index === -1 ? '' : path.slice(index).toLowerCase();
};

export function assertPublicPath(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 200) {
    throw new Error('Path is not in the public allowlist.');
  }
  if (value.startsWith('/') || value.includes('\\') || value.includes('\0')) {
    throw new Error('Path is not in the public allowlist.');
  }
  if (value.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw new Error('Path is not in the public allowlist.');
  }
  if (!PUBLIC_FILE_SET.has(value)) throw new Error('Path is not in the public allowlist.');
  return value;
}

export function contentTypeFor(path) {
  try {
    assertPublicPath(path);
  } catch {
    return null;
  }
  return MIME_BY_EXTENSION[extensionOf(path)] ?? null;
}

export function publicFileSet() {
  return [...PUBLIC_FILES];
}
