// FileStorageService, filesystem implementation (D-016): keys are content addresses only.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { chooseFileStorage, filesystemStorage, originalFileKey } from '../../src/server/file-storage';

const root = mkdtempSync(join(tmpdir(), 'file-storage-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const SHA = 'b'.repeat(64);

describe('FileStorageService (filesystem)', () => {
  it('builds the key original_files/<sha256>.<format>', () => {
    expect(originalFileKey(SHA, 'xlsx')).toBe(`original_files/${SHA}.xlsx`);
    expect(() => originalFileKey('../x', 'xlsx')).toThrow();
  });

  it('stores and reads back the same bytes; a missing key is null', async () => {
    const storage = filesystemStorage(root);
    const data = new Uint8Array([1, 2, 3, 250]);
    await storage.put(originalFileKey(SHA, 'csv'), data, 'text/csv');
    expect(await storage.get(originalFileKey(SHA, 'csv'))).toEqual(data);
    expect(await storage.get(originalFileKey('c'.repeat(64), 'csv'))).toBeNull();
  });

  it('refuses any key that is not a content address (no path traversal)', async () => {
    const storage = filesystemStorage(root);
    for (const key of ['../escape.xlsx', `original_files/../../${SHA}.xlsx`, `original_files/${SHA}.exe`, '/etc/passwd']) {
      await expect(storage.put(key, new Uint8Array([1]), 'text/csv'), key).rejects.toThrow();
      await expect(storage.get(key), key).rejects.toThrow();
    }
  });
});

// Which implementation getFileStorage picks (user, 2026-12-01): a store connected on Vercel gets
// BLOB_STORE_ID (OIDC auth, no read-write token); a read-write token also works; neither is the disk.
describe('chooseFileStorage', () => {
  it('Blob with the read-write token when BLOB_READ_WRITE_TOKEN is set', () => {
    expect(chooseFileStorage({ BLOB_READ_WRITE_TOKEN: 'rw-test', BLOB_STORE_ID: 'store-test' })).toEqual({ kind: 'blob', token: 'rw-test' });
  });
  it('Blob with OIDC (no token passed) when only BLOB_STORE_ID is set', () => {
    expect(chooseFileStorage({ BLOB_STORE_ID: 'store-test' })).toEqual({ kind: 'blob', token: undefined });
  });
  it('the uploads/ folder when neither is set (or they are empty)', () => {
    expect(chooseFileStorage({})).toEqual({ kind: 'filesystem' });
    expect(chooseFileStorage({ BLOB_READ_WRITE_TOKEN: '', BLOB_STORE_ID: ' ' })).toEqual({ kind: 'filesystem' });
  });
});
