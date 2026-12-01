// Upload in two steps (D-024): store the original, preview, then import with a column layout,
// optionally saved by name. PostgreSQL 16, every test rolls back; files in a temporary folder.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import * as XLSX from 'xlsx';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listLayouts, saveLayout } from '../../src/db/layouts';
import { columnLayouts, importBatches } from '../../src/db/schema';
import { importStoredFile, storeUpload } from '../../src/db/upload';
import { EXPENSE_LAYOUT, LayoutError, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { UploadLimitError } from '../../src/lib/budget/parse';
import { filesystemStorage, originalFileKey } from '../../src/server/file-storage';
import { connectTestDb, expectRefused } from './helpers';

const { db, pool, inRollback } = connectTestDb();
const root = mkdtempSync(join(tmpdir(), 'upload-test-'));
const storage = filesystemStorage(root);
// A fresh copy each time: SheetJS adds helper properties to the array it reads.
const file = () => new Uint8Array(readFileSync('data/raw/venituri2025.xlsx'));
const FILE = file();
const SHA = createHash('sha256').update(FILE).digest('hex');

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});
afterAll(async () => {
  await pool.end();
  rmSync(root, { recursive: true, force: true });
});

describe('saveLayout / listLayouts (D-024)', () => {
  it('saves a validated layout by name and lists it', async () => {
    await inRollback(async (tx) => {
      const saved = await saveLayout(tx, 'Test venituri ăîș', REVENUE_LAYOUT);
      expect(saved).toMatchObject({ saved: true });
      const all = await listLayouts(tx);
      expect(all.find((l) => l.name === 'Test venituri ăîș')?.layout).toEqual(REVENUE_LAYOUT);
    });
  });

  it('refuses a name already used and never overwrites the saved layout', async () => {
    await inRollback(async (tx) => {
      await saveLayout(tx, 'Test dublu', REVENUE_LAYOUT);
      expect(await saveLayout(tx, 'Test dublu', EXPENSE_LAYOUT)).toEqual({ saved: false, reason: 'name_taken' });
      const [row] = await tx.select().from(columnLayouts).where(eq(columnLayouts.name, 'Test dublu'));
      expect(row!.layout).toEqual(REVENUE_LAYOUT);
    });
  });

  it('refuses an invalid layout before writing', async () => {
    await inRollback(async (tx) => {
      await expect(saveLayout(tx, 'Test invalid', { ...REVENUE_LAYOUT, name: 0 })).rejects.toThrow(LayoutError);
    });
  });

  it('has database constraints on the name', async () => {
    await inRollback(async (tx) => {
      await expectRefused(tx, (sp) => sp.insert(columnLayouts).values({ name: '   ', layout: REVENUE_LAYOUT }), 'column_layouts_name_check');
      await expectRefused(tx, (sp) => sp.insert(columnLayouts).values({ name: 'x'.repeat(101), layout: REVENUE_LAYOUT }), 'column_layouts_name_length_check');
    });
  });
});

describe('storeUpload', () => {
  it('checks the limits, stores the original under its sha256 and returns the preview', async () => {
    const stored = await storeUpload(storage, file(), 'xlsx');
    expect(stored.sha256).toBe(SHA);
    expect(stored.preview.columns).toBe(15);
    expect(await storage.get(originalFileKey(SHA, 'xlsx'))).toEqual(file());
  });

  it('refuses an XLSX with more cells than its declared range, before reading it (review of PR #14)', async () => {
    const ws = XLSX.utils.aoa_to_sheet([['a']]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const zip = XLSX.CFB.read(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer), { type: 'array' });
    const entry = zip.FileIndex[zip.FullPaths.findIndex((p: string) => p.endsWith('xl/worksheets/sheet1.xml'))]!;
    const xml = new TextDecoder().decode(entry.content as Uint8Array).replace(/<sheetData>[\s\S]*<\/sheetData>|<sheetData\/>/, `<sheetData>${`<row>${'<c><v>1</v></c>'.repeat(1000)}</row>`.repeat(151)}</sheetData>`);
    entry.content = new TextEncoder().encode(xml);
    entry.size = entry.content.length;
    const bomb = new Uint8Array(XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true }) as number[]);
    await expect(storeUpload(storage, bomb, 'xlsx')).rejects.toMatchObject({ code: 'too_many_cells' });
    const sha = createHash('sha256').update(bomb).digest('hex');
    expect(await storage.get(originalFileKey(sha, 'xlsx'))).toBeNull();
  });

  it('stores nothing when a limit refuses the file', async () => {
    const html = new TextEncoder().encode('<html></html>');
    await expect(storeUpload(storage, html, 'xlsx')).rejects.toThrow(UploadLimitError);
    const sha = createHash('sha256').update(html).digest('hex');
    expect(await storage.get(originalFileKey(sha, 'xlsx'))).toBeNull();
  });
});

describe('importStoredFile', () => {
  const input = { sha256: SHA, format: 'xlsx' as const, fiscalYear: 2096, filename: 'venituri2025.xlsx', layout: REVENUE_LAYOUT, layoutName: null };

  it('imports the stored file as reconciled (never published) and saves the layout when named', async () => {
    await storeUpload(storage, file(), 'xlsx');
    await inRollback(async (tx) => {
      const outcome = await importStoredFile(tx, storage, { ...input, layoutName: 'Test layout import' });
      expect(outcome).toMatchObject({ imported: true });
      const id = outcome.imported ? outcome.importId : 0;
      const [batch] = await tx.select().from(importBatches).where(eq(importBatches.id, id));
      expect(batch).toMatchObject({ status: 'reconciled', fiscalYear: 2096, kind: 'revenue', sourceSha256: SHA, columnLayout: REVENUE_LAYOUT });
      expect((await listLayouts(tx)).some((l) => l.name === 'Test layout import')).toBe(true);
      expect(await importStoredFile(tx, storage, input)).toMatchObject({ imported: false, reason: 'already_imported', importId: id });
    });
  });

  it('refuses a layout name already used before importing anything', async () => {
    await storeUpload(storage, file(), 'xlsx');
    await inRollback(async (tx) => {
      await saveLayout(tx, 'Test ocupat', REVENUE_LAYOUT);
      expect(await importStoredFile(tx, storage, { ...input, layoutName: 'Test ocupat' })).toEqual({ imported: false, reason: 'name_taken' });
      expect(await tx.select().from(importBatches).where(eq(importBatches.fiscalYear, 2096))).toHaveLength(0);
    });
  });

  it('saves no layout when the file was already imported (security review of PR #14)', async () => {
    await storeUpload(storage, file(), 'xlsx');
    await inRollback(async (tx) => {
      expect(await importStoredFile(tx, storage, input)).toMatchObject({ imported: true });
      expect(await importStoredFile(tx, storage, { ...input, layoutName: 'Test dublura' })).toMatchObject({ imported: false, reason: 'already_imported' });
      expect((await listLayouts(tx)).some((l) => l.name === 'Test dublura')).toBe(false);
    });
  });

  it('reports a file that was never stored', async () => {
    await inRollback(async (tx) => {
      expect(await importStoredFile(tx, storage, { ...input, sha256: 'd'.repeat(64) })).toEqual({ imported: false, reason: 'file_missing' });
    });
  });

  it('takes the format from the stored original, not from the form (D-030, review #18)', async () => {
    await storeUpload(storage, file(), 'xlsx');
    await inRollback(async (tx) => {
      const outcome = await importStoredFile(tx, storage, { ...input, format: 'csv' });
      expect(outcome).toMatchObject({ imported: true });
      const id = outcome.imported ? outcome.importId : 0;
      const [batch] = await tx.select().from(importBatches).where(eq(importBatches.id, id));
      expect(batch).toMatchObject({ sourceFilename: 'venituri2025.xlsx', sourceSha256: SHA });
    });
  });

  it('refuses a file name whose extension is not the stored format (D-030, review #18)', async () => {
    await storeUpload(storage, file(), 'xlsx');
    await inRollback(async (tx) => {
      expect(await importStoredFile(tx, storage, { ...input, format: 'csv', filename: 'venituri2025.csv' })).toEqual({ imported: false, reason: 'name_mismatch' });
      expect(await tx.select().from(importBatches).where(eq(importBatches.fiscalYear, 2096))).toHaveLength(0);
    });
  });

  it('saves no layout when the file does not parse with it', async () => {
    await storeUpload(storage, file(), 'xlsx');
    await inRollback(async (tx) => {
      const wrong = { ...REVENUE_LAYOUT, codes: { capitol: 6, subcapitol: 1, paragraf: 2 }, name: 0 };
      await expect(importStoredFile(tx, storage, { ...input, layout: wrong, layoutName: 'Test greșit' })).rejects.toThrow();
      expect((await listLayouts(tx)).some((l) => l.name === 'Test greșit')).toBe(false);
    });
  });
});
