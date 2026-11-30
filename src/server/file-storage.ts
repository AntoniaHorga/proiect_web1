// D-016: original files uploaded for audit, behind one interface. Filesystem locally and in the
// tests (uploads/original_files/), a private Vercel Blob store in production (D-015). Keys are
// content addresses only (D-024), so no key can leave the store's folder.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { get, put } from '@vercel/blob';
import type { FileFormat } from '../lib/budget/parse';

export interface FileStorageService {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  /** null when nothing is stored under the key. */
  get(key: string): Promise<Uint8Array | null>;
}

const KEY = /^original_files\/[0-9a-f]{64}\.(xlsx|csv)$/;

function checkKey(key: string): string {
  if (!KEY.test(key)) throw new Error(`file storage: invalid key "${key}"`);
  return key;
}

/** D-024: original_files/<sha256>.<xlsx|csv>. */
export function originalFileKey(sha256: string, format: FileFormat): string {
  return checkKey(`original_files/${sha256}.${format}`);
}

export const CONTENT_TYPE: Record<FileFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
};

export function filesystemStorage(root: string): FileStorageService {
  return {
    async put(key, data) {
      const path = join(root, checkKey(key));
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, data);
    },
    async get(key) {
      const path = join(root, checkKey(key));
      try {
        return new Uint8Array(await readFile(path));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
  };
}

/** A private store: files are never reachable by a public URL (D-016). */
export function blobStorage(token: string): FileStorageService {
  return {
    async put(key, data, contentType) {
      // Same key, same content (sha256): overwriting is harmless and keeps a re-upload working.
      await put(checkKey(key), Buffer.from(data), { access: 'private', token, contentType, addRandomSuffix: false, allowOverwrite: true });
    },
    async get(key) {
      const result = await get(checkKey(key), { access: 'private', token, useCache: false });
      if (result === null) return null;
      return new Uint8Array(await new Response(result.stream).arrayBuffer());
    },
  };
}

/** Vercel Blob when BLOB_READ_WRITE_TOKEN is set, else the uploads/ folder. */
export function getFileStorage(): FileStorageService {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  return token ? blobStorage(token) : filesystemStorage(join(process.cwd(), 'uploads'));
}
