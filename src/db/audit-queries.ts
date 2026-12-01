// DS-005 /audit (D-016, D-026): the reconciliation reports of the published batches (D-004,
// D-018), the published lines with the taxonomy mapping they matched (D-009), and the originals,
// read through FileStorageService by the published batch's sha256 (D-024 keys). Published only.
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { TaxonomyLine } from '../lib/budget/audit-texts';
import type { FileFormat } from '../lib/budget/parse';
import type { ReconciliationStatus } from '../lib/budget/reconcile';
import { CONTENT_TYPE, originalFileKey, type FileStorageService } from '../server/file-storage';
import { matchCategory } from './budget-queries';
import type { Db, Tx } from './client';
import type { BatchDifference } from './publish';
import { importBatches, reconciliationChecks } from './schema';

export type BatchKind = 'expense' | 'revenue';

/** The amount columns of the file's grand total shown on a card, in display order. */
export const TOTAL_COLUMNS: Record<BatchKind, readonly string[]> = {
  expense: ['credite_bugetare_definitive', 'plati_efectuate'],
  revenue: ['prevederi_definitive', 'incasari_realizate'],
};

export interface AuditTotal {
  column: string;
  reported: bigint;
  computed: bigint;
  difference: bigint;
}

export interface AuditFile {
  kind: BatchKind;
  filename: string;
  reconciliationStatus: ReconciliationStatus;
  justification: string | null;
  publishedAt: Date | null;
  checkCount: number;
  totals: AuditTotal[];
  differences: BatchDifference[];
}

export interface AuditYear {
  an: number;
  /** Expenses first. */
  files: AuditFile[];
}

/** Every year with at least one published batch, oldest first. */
export async function getAuditYears(db: Db | Tx): Promise<AuditYear[]> {
  const batches = await db
    .select({
      id: importBatches.id,
      kind: importBatches.kind,
      an: importBatches.fiscalYear,
      filename: importBatches.sourceFilename,
      reconciliationStatus: importBatches.reconciliationStatus,
      justification: importBatches.justification,
      publishedAt: importBatches.publishedAt,
      checkCount: sql<number>`(SELECT count(*)::int FROM reconciliation_checks c WHERE c.import_id = "import_batches"."id")`,
    })
    .from(importBatches)
    .where(eq(importBatches.status, 'published'))
    .orderBy(asc(importBatches.fiscalYear), asc(importBatches.kind));
  if (batches.length === 0) return [];
  const ids = batches.map((b) => b.id);

  // The grand total of the file: the total-vs-chapters check of the functional block.
  const totals = await db
    .select({
      importId: reconciliationChecks.importId,
      column: reconciliationChecks.amountColumn,
      reported: reconciliationChecks.reportedBani,
      computed: reconciliationChecks.computedBani,
      difference: reconciliationChecks.differenceBani,
    })
    .from(reconciliationChecks)
    .where(
      and(
        inArray(reconciliationChecks.importId, ids),
        eq(reconciliationChecks.checkKind, 'total_vs_chapters'),
        eq(reconciliationChecks.block, 'functional'),
      ),
    )
    .orderBy(asc(reconciliationChecks.sourceRow), asc(reconciliationChecks.id));

  const differences = await db
    .select()
    .from(reconciliationChecks)
    .where(and(inArray(reconciliationChecks.importId, ids), ne(reconciliationChecks.differenceBani, 0n)))
    .orderBy(asc(reconciliationChecks.importId), asc(reconciliationChecks.sourceRow), asc(reconciliationChecks.id));

  const years = new Map<number, AuditFile[]>();
  for (const b of batches) {
    const kind = b.kind as BatchKind;
    const own = totals.filter((t) => t.importId === b.id);
    const file: AuditFile = {
      kind,
      filename: b.filename,
      reconciliationStatus: b.reconciliationStatus as ReconciliationStatus,
      justification: b.justification,
      publishedAt: b.publishedAt,
      checkCount: b.checkCount,
      totals: TOTAL_COLUMNS[kind].flatMap((column) => {
        const t = own.find((t) => t.column === column);
        return t ? [{ column, reported: t.reported, computed: t.computed, difference: t.difference }] : [];
      }),
      differences: differences
        .filter((d) => d.importId === b.id)
        .map(({ id: _id, importId: _importId, ...d }) => ({ ...d, status: d.status as ReconciliationStatus })),
    };
    years.set(b.an, [...(years.get(b.an) ?? []), file]);
  }
  return [...years].map(([an, files]) => ({ an, files }));
}

/**
 * The detail lines of the published batches with the mapping each matched in its year (D-009):
 * revenues on the revenue_source axis, expenses on the domain axis (functional block) and on the
 * section axis (titlu, economic summary block). Summary rows are not lines (DATA.md §4.2).
 */
export async function getTaxonomyLines(db: Db | Tx): Promise<TaxonomyLine[]> {
  const mapped = sql`cat.code_prefix AS prefix, cat.label AS categorie, cat.note`;
  const result = await db.execute<{ an: number; axa: TaxonomyLine['axa']; cod: string; denumire: string; realizat: string; prefix: string | null; categorie: string | null; note: string | null }>(sql`
    WITH pub AS (SELECT id, kind, fiscal_year FROM import_batches WHERE status = 'published')
    SELECT b.fiscal_year AS an, 'venituri' AS axa, l.functional_code AS cod, l.name AS denumire, l.incasari_realizate::text AS realizat, ${mapped}
      FROM revenue_lines l JOIN pub b ON b.id = l.import_id AND b.kind = 'revenue'
      ${matchCategory('revenue_source', sql`l.functional_code`, sql`b.fiscal_year`)}
      WHERE l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL
    UNION ALL
    SELECT b.fiscal_year, 'cheltuieli', l.functional_code, l.name, l.plati_efectuate::text, ${mapped}
      FROM expense_lines l JOIN pub b ON b.id = l.import_id AND b.kind = 'expense'
      ${matchCategory('domain', sql`l.functional_code`, sql`b.fiscal_year`)}
      WHERE l.block = 'functional' AND l.is_leaf AND NOT l.is_summary AND l.functional_code IS NOT NULL
    UNION ALL
    SELECT b.fiscal_year, 'sectiune', l.titlu, l.name, l.plati_efectuate::text, ${mapped}
      FROM expense_lines l JOIN pub b ON b.id = l.import_id AND b.kind = 'expense'
      ${matchCategory('section', sql`l.titlu`, sql`b.fiscal_year`)}
      WHERE l.block = 'economic_summary' AND l.is_leaf AND NOT l.is_summary AND l.titlu IS NOT NULL
    ORDER BY 1, 2, 3`);
  return result.rows.map((r) => ({ ...r, realizat: BigInt(r.realizat) }));
}


const FORMAT = /\.(xlsx|csv)$/i;

/**
 * D-026: the original of the published batch of that kind and year, read by its sha256; null
 * when nothing is published, the name has no known extension, or the file is not stored.
 */
export async function readPublishedOriginal(
  db: Db | Tx,
  storage: FileStorageService,
  an: number,
  kind: BatchKind,
): Promise<{ filename: string; contentType: string; data: Uint8Array } | null> {
  const [batch] = await db
    .select({ filename: importBatches.sourceFilename, sha256: importBatches.sourceSha256 })
    .from(importBatches)
    .where(and(eq(importBatches.fiscalYear, an), eq(importBatches.kind, kind), eq(importBatches.status, 'published')));
  const format = batch ? (FORMAT.exec(batch.filename)?.[1]?.toLowerCase() as FileFormat | undefined) : undefined;
  if (!batch || !format) return null;
  const data = await storage.get(originalFileKey(batch.sha256, format));
  return data === null ? null : { filename: batch.filename, contentType: CONTENT_TYPE[format], data };
}
