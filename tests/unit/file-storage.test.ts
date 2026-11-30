// FileStorageService, filesystem implementation (D-016): keys are content addresses only.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { filesystemStorage, originalFileKey } from '../../src/server/file-storage';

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
