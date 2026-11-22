import { readdirSync, unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import type { Db } from '../db';

export type DeletionSummary = {
  profiles: number;
  expenses: number;
  loanDocuments: number;
  loanFields: number;
  schemeProfiles: number;
  filesRemoved: number;
  fileFailures: string[];
};

type Unlink = (path: string) => void;

function resolveWithin(root: string, name: string): string {
  const target = resolve(root, name);
  if (target !== root && !target.startsWith(root + sep)) {
    throw new Error('Unsafe stored document path');
  }
  return target;
}

/**
 * Removes every locally stored record and upload. File failures are reported instead of
 * thrown so no database records are left behind because a file could not be unlinked.
 */
export function deleteAllLocalData(
  db: Db,
  uploadDir: string,
  unlink: Unlink = unlinkSync,
): DeletionSummary {
  const documentPaths = (db.prepare('SELECT file_path FROM loan_document').all() as Array<{
    file_path: string;
  }>).map((row) => row.file_path);

  const removed = db.transaction(() => ({
    loanFields: db.prepare('DELETE FROM loan_field').run().changes,
    loanDocuments: db.prepare('DELETE FROM loan_document').run().changes,
    expenses: db.prepare('DELETE FROM expense').run().changes,
    schemeProfiles: db.prepare('DELETE FROM scheme_profile').run().changes,
    profiles: db.prepare('DELETE FROM profile').run().changes,
  }))();

  const failures = new Set<string>();
  let filesRemoved = 0;

  const attempt = (path: string, label: string) => {
    try {
      unlink(path);
      filesRemoved += 1;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== 'ENOENT') failures.add(label);
    }
  };

  for (const name of documentPaths) {
    try {
      attempt(resolveWithin(uploadDir, name), name);
    } catch {
      failures.add(name);
    }
  }

  // Sweep any leftover upload files so orphaned documents cannot remain.
  try {
    for (const entry of readdirSync(uploadDir, { withFileTypes: true })) {
      if (entry.isFile()) attempt(resolve(uploadDir, entry.name), entry.name);
    }
  } catch (error) {
    if ((error as { code?: string }).code !== 'ENOENT') failures.add('upload directory');
  }

  return {
    profiles: removed.profiles,
    expenses: removed.expenses,
    loanDocuments: removed.loanDocuments,
    loanFields: removed.loanFields,
    schemeProfiles: removed.schemeProfiles,
    filesRemoved,
    fileFailures: [...failures],
  };
}
