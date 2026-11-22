import { mkdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';

export const MAX_PDF_BYTES = 5 * 1024 * 1024;

/** Local upload directory; never committed (see .gitignore). */
export function getUploadDir(): string {
  return process.env.UPLOAD_DIR
    ? resolve(process.env.UPLOAD_DIR)
    : resolve(process.cwd(), 'uploads');
}

export function ensureUploadDir(): string {
  const dir = getUploadDir();
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Resolves a stored relative path while refusing anything outside the upload directory. */
export function resolveStoredPath(filePath: string): string {
  const root = getUploadDir();
  const target = resolve(root, filePath);
  if (target !== root && !target.startsWith(root + sep)) {
    throw new Error('Stored document path is outside the upload directory');
  }
  return target;
}
