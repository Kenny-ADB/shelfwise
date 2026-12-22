import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAP_PATH = join(ROOT, 'MAP.md');
const SLICES_DIR = join(ROOT, 'slices');
const strict = process.argv.slice(2).includes('--strict');

const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

let content;
try {
  content = await readFile(MAP_PATH, 'utf8');
} catch {
  fail(2, 'MAP.md cannot be read.');
}

const lines = content.split(/\r?\n/);
const mapHeading = lines.findIndex((line) => line.trim() === '## MAPA DE SLICES');
if (mapHeading === -1) fail(2, 'MAP.md has no "## MAPA DE SLICES" section.');

const errors = [];
const slices = new Map();
const linePattern = /^([^\s#|]+)\s+#\s+([^|]+?)\s+\|\s+([^|]+?)\s+\|\s+([^|]+?)\s+\|\s+deps:\s*(.+)$/;

for (let index = mapHeading + 1; index < lines.length; index += 1) {
  const line = lines[index].trim();
  if (line === '') continue;
  if (line.startsWith('## ')) break;
  if (line.startsWith('### ')) continue;

  const match = line.match(linePattern);
  if (!match) {
    errors.push(`${index + 1}: invalid slice line format.`);
    continue;
  }

  const [, route, responsibility, entry, effects, depsRaw] = match;

  if (!route.startsWith('slices/')) {
    errors.push(`${index + 1}: slice path must start with "slices/": ${route}`);
    continue;
  }
  if (route.endsWith('/')) {
    errors.push(`${index + 1}: slice path must not end with "/": ${route}`);
  }
  if (slices.has(route)) {
    errors.push(`${index + 1}: duplicate slice: ${route}`);
    continue;
  }
  if ([responsibility, entry, effects].some((value) => value.trim().length === 0)) {
    errors.push(`${index + 1}: responsibility, entrada and efectos are required.`);
    continue;
  }

  try {
    const info = await stat(join(ROOT, route));
    if (!info.isDirectory() && !info.isFile()) errors.push(`${index + 1}: path is not a file or directory: ${route}`);
  } catch {
    errors.push(`${index + 1}: path does not exist: ${route}`);
  }

  const depsText = depsRaw.trim();
  let deps = [];
  if (depsText !== 'none') {
    deps = depsText.split(',').map((dep) => dep.trim());
    if (deps.some((dep) => dep.length === 0)) {
      errors.push(`${index + 1}: empty dependency in deps list.`);
    }
    for (const dep of deps) {
      if (dep === '*' || dep.includes('*') || dep.toLowerCase() === 'todos' || dep.toLowerCase() === 'all') {
        errors.push(`${index + 1}: wildcard dependency is forbidden: ${dep}`);
      } else if (!dep.startsWith('slices/')) {
        errors.push(`${index + 1}: dependency must be a slice under "slices/": ${dep}`);
      }
    }
  }

  slices.set(route, { line: index + 1, deps });
}

if (slices.size === 0) errors.push(`${mapHeading + 1}: no slices declared.`);

if (strict) {
  for (const [route, info] of slices) {
    for (const dep of info.deps) {
      if (dep.length === 0 || dep === '*' || dep.includes('*')) continue;
      if (!slices.has(dep)) errors.push(`${info.line}: dependency does not resolve to a mapped slice: ${dep}`);
    }
  }
}

try {
  const entries = await readdir(SLICES_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const route = `slices/${entry.name}`;
    if (!slices.has(route)) errors.push(`${route}: directory exists but is not declared in MAP.md.`);
  }
} catch {
  fail(2, 'slices directory cannot be read.');
}

if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

console.log(`MAP.md OK: ${slices.size} slices${strict ? ' (strict)' : ''}`);
process.exit(0);
