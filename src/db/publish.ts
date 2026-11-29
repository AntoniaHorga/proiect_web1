// Publication of an imported batch (D-004, D-018, Q-009). The reconciliation status is read
// from the database only: the form carries the batch id and the justification, nothing else.
import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import { parseUserId } from '../lib/auth/account-rule';
import {
  canPublish,
  MAX_JUSTIFICATION_LENGTH,
  type PossibleExplanation,
  type ReconciliationStatus,
} from '../lib/budget/reconcile';
import type { Db, Tx } from './client';
import { importBatches, reconciliationChecks } from './schema';

export type PublishOutcome =
  | { published: true; previousId?: number }
  | { published: false; reason: 'not_found' | 'not_reconciled' | 'justification_required' | 'justification_too_long' };

/** Q-009: only these two fields are read; anything else the client sends is ignored. */
export function readPublishForm(form: FormData): { importId: number; justification: string } | null {
  // parseUserId accepts any positive PostgreSQL integer id, which is what a batch id is too.
  const importId = parseUserId(form.get('importId'));
  if (importId === null) return null;
  const justification = form.get('justification');
  return { importId, justification: typeof justification === 'string' ? justification : '' };
}

/**
 * Publishes a `reconciled` batch if D-004 allows it. The batch published before for the same
 * kind and fiscal year goes back to `reconciled` in the same transaction (D-018).
 */
export async function publishBatch(db: Db | Tx, importId: number, justification: string): Promise<PublishOutcome> {
  const text = justification.trim();
  if (text.length > MAX_JUSTIFICATION_LENGTH) return { published: false, reason: 'justification_too_long' };

  return db.transaction(async (tx) => {
    const [batch] = await tx
      .select({
        kind: importBatches.kind,
        fiscalYear: importBatches.fiscalYear,
        status: importBatches.status,
        reconciliationStatus: importBatches.reconciliationStatus,
      })
      .from(importBatches)
      .where(eq(importBatches.id, importId))
      .for('update');
    if (!batch) return { published: false, reason: 'not_found' } as const;
    if (batch.status !== 'reconciled' || batch.reconciliationStatus === null) {
      return { published: false, reason: 'not_reconciled' } as const;
    }
    if (!canPublish(batch.reconciliationStatus as ReconciliationStatus, text)) {
      return { published: false, reason: 'justification_required' } as const;
    }

    // First, so the one-published-per-year index never sees two published batches.
    const [previous] = await tx
      .update(importBatches)
      .set({ status: 'reconciled', publishedAt: null })
      .where(
        and(
          eq(importBatches.kind, batch.kind),
          eq(importBatches.fiscalYear, batch.fiscalYear),
          eq(importBatches.status, 'published'),
          ne(importBatches.id, importId),
        ),
      )
      .returning({ id: importBatches.id });
    await tx
      .update(importBatches)
      .set({ status: 'published', publishedAt: new Date(), justification: text === '' ? null : text })
      .where(eq(importBatches.id, importId));
    return previous ? { published: true, previousId: previous.id } : { published: true };
  });
}

export interface BatchDifference {
  checkKind: string;
  block: string;
  code: string;
  sourceRow: number;
  amountColumn: string;
  reportedBani: bigint;
  computedBani: bigint;
  differenceBani: bigint;
  status: ReconciliationStatus;
  possibleExplanation: PossibleExplanation | null;
}

export interface BatchReport {
  id: number;
  kind: string;
  fiscalYear: number;
  sourceFilename: string;
  parserVersion: number;
  status: string;
  reconciliationStatus: ReconciliationStatus | null;
  justification: string | null;
  reconciledAt: Date | null;
  publishedAt: Date | null;
  checkCount: number;
  /** The checks whose difference is not zero. */
  differences: BatchDifference[];
}

/** The reconciliation report of every batch, for /admin: newest parser version first per file. */
export async function listBatchesWithChecks(db: Db | Tx): Promise<BatchReport[]> {
  const batches = await db
    .select({
      id: importBatches.id,
      kind: importBatches.kind,
      fiscalYear: importBatches.fiscalYear,
      sourceFilename: importBatches.sourceFilename,
      parserVersion: importBatches.parserVersion,
      status: importBatches.status,
      reconciliationStatus: importBatches.reconciliationStatus,
      justification: importBatches.justification,
      reconciledAt: importBatches.reconciledAt,
      publishedAt: importBatches.publishedAt,
      checkCount: sql<number>`count(${reconciliationChecks.id})::int`,
    })
    .from(importBatches)
    .leftJoin(reconciliationChecks, eq(reconciliationChecks.importId, importBatches.id))
    .groupBy(importBatches.id)
    .orderBy(desc(importBatches.fiscalYear), asc(importBatches.kind), desc(importBatches.parserVersion), desc(importBatches.id));

  const differences = await db
    .select()
    .from(reconciliationChecks)
    .where(ne(reconciliationChecks.differenceBani, 0n))
    .orderBy(asc(reconciliationChecks.importId), asc(reconciliationChecks.sourceRow), asc(reconciliationChecks.id));
  const byBatch = new Map<number, BatchDifference[]>();
  for (const { id: _id, importId, ...d } of differences) {
    const list = byBatch.get(importId) ?? [];
    list.push({ ...d, status: d.status as ReconciliationStatus });
    byBatch.set(importId, list);
  }

  return batches.map((b) => ({
    ...b,
    reconciliationStatus: b.reconciliationStatus as ReconciliationStatus | null,
    differences: byBatch.get(b.id) ?? [],
  }));
}
