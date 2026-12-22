import { copyFile, lstat, mkdir, rm } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PUBLIC_FILES, assertPublicPath, contentTypeFor } from './public-files.js';

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(MODULE_DIR, '../..');
const MAX_PUBLIC_FILE_BYTES = 2 * 1024 * 1024;

const isInside = (parent, child) => {
  const path = relative(parent, child);
  return path !== '' && !path.startsWith('..') && !isAbsolute(path);
};

export async function buildPublic({ rootDir = PROJECT_ROOT, outDir = join(rootDir, 'dist') } = {}) {
  if (typeof rootDir !== 'string' || typeof outDir !== 'string') throw new Error('Invalid build paths.');

  const sourceRoot = resolve(rootDir);
  const targetRoot = resolve(outDir);

  if (targetRoot === sourceRoot || isInside(targetRoot, sourceRoot)) {
    throw new Error('Unsafe output directory.');
  }

  await rm(targetRoot, { recursive: true, force: true });
  await mkdir(targetRoot, { recursive: true });

  for (const candidate of PUBLIC_FILES) {
    const relativeFile = assertPublicPath(candidate);
    if (contentTypeFor(relativeFile) === null) throw new Error('Unsupported public file type.');

    const source = resolve(sourceRoot, relativeFile);
    if (!isInside(sourceRoot, source)) throw new Error('Invalid public file path.');

    const info = await lstat(source);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('Invalid public file.');
    if (info.size > MAX_PUBLIC_FILE_BYTES) throw new Error('Public file exceeds size budget.');

    const destination = resolve(targetRoot, relativeFile);
    if (!isInside(targetRoot, destination)) throw new Error('Invalid build path.');

    await mkdir(dirname(destination), { recursive: true });
    await copyFile(source, destination);
  }

  return { outDir: targetRoot, files: [...PUBLIC_FILES] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildPublic()
    .then(({ outDir, files }) => {
      console.log(`Built ${files.length} allowlisted public files in ${outDir}`);
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : 'Build failed.');
      process.exit(1);
    });
}
