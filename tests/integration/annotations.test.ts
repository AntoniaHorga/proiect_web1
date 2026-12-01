// Annotations (D-025): pending until an admin approves or rejects them once; only approved are
// public. PostgreSQL 16, every test rolls back. The real 2025 expense file is imported as year 2995.
import { readFileSync } from 'node:fs';
import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  addAnnotation,
  approvedForNodes,
  countPending,
  listPending,
  PENDING_SHOWN,
  moderateAnnotation,
  readAnnotationForm,
  readModerationForm,
} from '../../src/db/annotations';
import type { Tx } from '../../src/db/client';
import { getExplorer } from '../../src/db/explorer-queries';
import { importBudgetFile } from '../../src/db/import';
import { publishBatch } from '../../src/db/publish';
import { annotations, budgetCategories, importBatches, users } from '../../src/db/schema';
import { seedTaxonomy } from '../../src/db/taxonomy';
import { nodeKey, type AnnotationNode } from '../../src/lib/annotations';
import { EXPENSE_LAYOUT, REVENUE_LAYOUT } from '../../src/lib/budget/layout';
import { connectTestDb, expectRefused } from './helpers';

const { db, pool, inRollback } = connectTestDb();
const YEAR = 2995;

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'drizzle' });
});
afterAll(async () => {
  await pool.end();
});

/** Publishes the 2025 expense file as YEAR, adds a user and an admin; returns a real functional node. */
async function setup(tx: Tx) {
  const [{ n }] = (await tx.select({ n: sql<number>`count(*)::int` }).from(budgetCategories)) as [{ n: number }];
  if (n === 0) await seedTaxonomy(tx);
  // A year is published when both kinds are (D-019).
  for (const [filename, layout] of [['cheltuieli2025.xlsx', EXPENSE_LAYOUT], ['venituri2025.xlsx', REVENUE_LAYOUT]] as const) {
    const outcome = await importBudgetFile(tx, { data: new Uint8Array(readFileSync(`data/raw/${filename}`)), filename, format: 'xlsx', fiscalYear: YEAR, layout });
    // The file may already sit in the test database: its batch is moved to YEAR inside the rolled-back transaction.
    if (!outcome.imported) {
      await tx.update(importBatches).set({ fiscalYear: YEAR, status: 'reconciled', publishedAt: null }).where(eq(importBatches.id, outcome.importId));
    }
    await publishBatch(tx, outcome.importId, '');
  }
  const [user] = await tx.insert(users).values({ email: `ann-user-${Date.now()}@test.local`, name: 'Ana Test', passwordHash: 'x' }).returning({ id: users.id });
  const [admin] = await tx.insert(users).values({ email: `ann-admin-${Date.now()}@test.local`, name: 'Admin Test', passwordHash: 'x', role: 'admin' }).returning({ id: users.id });
  const root = await getExplorer(tx, { an: YEAR, view: 'functional', domeniu: null, cod: null, titlu: null, sectiune: null });
  if (typeof root === 'string') throw new Error(root);
  const domeniu = root.copii[0]!.cheie;
  const level = await getExplorer(tx, { an: YEAR, view: 'functional', domeniu, cod: null, titlu: null, sectiune: null });
  if (typeof level === 'string') throw new Error(level);
  const node: AnnotationNode = { an: YEAR, view: 'functional', domeniu, cod: level.copii[0]!.cheie, titlu: null, articol: null };
  return { userId: user!.id, adminId: admin!.id, node, domainNode: { ...node, cod: null } };
}

const TEXT = 'Când se termină lucrările de pe strada Nouă?';

describe('readAnnotationForm (PATTERN-008)', () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  it('reads only the node and the text', () => {
    const r = readAnnotationForm(form({ an: '2025', view: 'economic', cod: '51.02', titlu: '20', articol: '20.01', text: TEXT, status: 'approved', userId: '1' }));
    expect(r).toEqual({ node: { an: 2025, view: 'economic', domeniu: null, cod: '51.02', titlu: '20', articol: '20.01' }, text: TEXT });
  });
  it('refuses a malformed node', () => {
    const cases: Record<string, string>[] = [
      { an: '25', view: 'functional', domeniu: 'sanatate' },
      { an: '2025', view: 'other', domeniu: 'sanatate' },
      { an: '2025', view: 'functional', domeniu: 'Sănătate' },
      { an: '2025', view: 'functional', domeniu: 'sanatate', cod: '66' },
      { an: '2025', view: 'functional', cod: '66.02' },
      { an: '2025', view: 'functional', domeniu: 'sanatate', titlu: '20' },
      { an: '2025', view: 'economic', cod: '66.02.50' },
      { an: '2025', view: 'economic', titlu: '20' },
      { an: '2025', view: 'economic', cod: '66.02', articol: '20.01' },
      { an: '2025', view: 'economic' },
      { an: '2025', view: 'functional' },
    ];
    for (const bad of cases) {
      expect(readAnnotationForm(form({ ...bad, text: TEXT })), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('addAnnotation (D-025)', () => {
  it('adds a pending annotation on an existing node', async () => {
    await inRollback(async (tx) => {
      const { userId, node } = await setup(tx);
      const r = await addAnnotation(tx, userId, node, `  ${TEXT}  `);
      expect(r).toMatchObject({ added: true });
      const [row] = await tx.select().from(annotations).where(eq(annotations.userId, userId));
      expect(row).toMatchObject({ status: 'pending', body: TEXT, fiscalYear: YEAR, view: 'functional', domeniu: node.domeniu, cod: node.cod });
    });
  });

  it('refuses fewer than 10 or more than 1000 characters after trimming', async () => {
    await inRollback(async (tx) => {
      const { userId, node } = await setup(tx);
      expect(await addAnnotation(tx, userId, node, '   123456789   ')).toEqual({ added: false, reason: 'too_short' });
      expect(await addAnnotation(tx, userId, node, 'x'.repeat(1001))).toEqual({ added: false, reason: 'too_long' });
      expect(await addAnnotation(tx, userId, node, 'x'.repeat(1000))).toMatchObject({ added: true });
    });
  });

  it('counts characters as PostgreSQL does (code points): 5 emoji are too short, 1000 emoji fit (security review of PR #14)', async () => {
    await inRollback(async (tx) => {
      const { userId, node } = await setup(tx);
      expect(await addAnnotation(tx, userId, node, '😀'.repeat(5))).toEqual({ added: false, reason: 'too_short' });
      expect(await addAnnotation(tx, userId, node, '😀'.repeat(1001))).toEqual({ added: false, reason: 'too_long' });
      expect(await addAnnotation(tx, userId, node, '😀'.repeat(1000))).toMatchObject({ added: true });
    });
  });

  it('refuses a node that does not exist in that published year', async () => {
    await inRollback(async (tx) => {
      const { userId, node } = await setup(tx);
      expect(await addAnnotation(tx, userId, { ...node, cod: '99.02' }, TEXT)).toEqual({ added: false, reason: 'node_not_found' });
      expect(await addAnnotation(tx, userId, { ...node, an: 1901 }, TEXT)).toEqual({ added: false, reason: 'node_not_found' });
    });
  });

  it('has database constraints on the text length and the status', async () => {
    await inRollback(async (tx) => {
      const { userId } = await setup(tx);
      const row = { userId, fiscalYear: YEAR, view: 'functional', domeniu: 'x', body: TEXT };
      await expectRefused(tx, (sp) => sp.insert(annotations).values({ ...row, body: ' short    ' }), 'annotations_body_length_check');
      await expectRefused(tx, (sp) => sp.insert(annotations).values({ ...row, body: 'x'.repeat(1001) }), 'annotations_body_length_check');
      await expectRefused(tx, (sp) => sp.insert(annotations).values({ ...row, status: 'published' }), 'annotations_status_check');
      await expectRefused(tx, (sp) => sp.insert(annotations).values({ ...row, view: 'other' }), 'annotations_view_check');
    });
  });
});

describe('moderation and public reading (D-025)', () => {
  it('shows only approved annotations, on their node, with the author name', async () => {
    await inRollback(async (tx) => {
      const { userId, adminId, node, domainNode } = await setup(tx);
      const a = await addAnnotation(tx, userId, node, `${TEXT} (1)`);
      const b = await addAnnotation(tx, userId, node, `${TEXT} (2)`);
      await addAnnotation(tx, userId, node, `${TEXT} (3)`);
      await addAnnotation(tx, userId, domainNode, `${TEXT} (4)`);
      expect(await moderateAnnotation(tx, adminId, a.added ? a.id : 0, 'approved')).toBe(true);
      expect(await moderateAnnotation(tx, adminId, b.added ? b.id : 0, 'rejected')).toBe(true);
      const shown = await approvedForNodes(tx, [node, domainNode]);
      expect(shown.get(nodeKey(node))?.map((x) => x.body)).toEqual([`${TEXT} (1)`]);
      expect(shown.get(nodeKey(node))?.[0]?.author).toBe('Ana Test');
      expect(shown.get(nodeKey(domainNode))).toBeUndefined();
      expect((await approvedForNodes(tx, [{ ...node, an: YEAR - 1 }])).size).toBe(0);
    });
  });

  it('reads only the approved annotations of the requested nodes from the database (review of PR #14, user 2026-12-01)', async () => {
    await inRollback(async (tx) => {
      const { userId, node, domainNode } = await setup(tx);
      const row = { userId, fiscalYear: YEAR, view: 'functional', body: TEXT, status: 'approved' };
      // Same year and view, other nodes: the parent domain, and the same code with a title.
      await tx.insert(annotations).values([
        ...Array.from({ length: 40 }, () => ({ ...row, domeniu: domainNode.domeniu, cod: null })),
        ...Array.from({ length: 40 }, () => ({ ...row, domeniu: node.domeniu, cod: node.cod, titlu: '20' })),
        { ...row, domeniu: node.domeniu, cod: node.cod, body: `${TEXT} (pe nod)` },
      ]);
      const returned: number[] = [];
      const query = pg.Client.prototype.query;
      const spy = vi.spyOn(pg.Client.prototype, 'query').mockImplementation(function (this: pg.Client, ...args: unknown[]) {
        const result = (query as (...a: unknown[]) => unknown).apply(this, args);
        if (result instanceof Promise) void result.then((r: pg.QueryResult) => returned.push(r.rows.length), () => undefined);
        return result as never;
      });
      try {
        const shown = await approvedForNodes(tx, [node]);
        expect(shown.get(nodeKey(node))?.map((x) => x.body)).toEqual([`${TEXT} (pe nod)`]);
      } finally {
        spy.mockRestore();
      }
      expect(returned).toEqual([1]);
    });
  });

  it('lists pending annotations oldest first with author and node; each is decided once', async () => {
    await inRollback(async (tx) => {
      const { userId, adminId, node } = await setup(tx);
      const a = await addAnnotation(tx, userId, node, `${TEXT} (1)`);
      await addAnnotation(tx, userId, node, `${TEXT} (2)`);
      const pending = (await listPending(tx)).filter((p) => p.node.an === YEAR);
      expect(pending.map((p) => p.body)).toEqual([`${TEXT} (1)`, `${TEXT} (2)`]);
      expect(pending[0]).toMatchObject({ author: 'Ana Test', node });
      const id = a.added ? a.id : 0;
      expect(await moderateAnnotation(tx, adminId, id, 'approved')).toBe(true);
      expect(await moderateAnnotation(tx, adminId, id, 'rejected')).toBe(false);
      const [row] = await tx.select().from(annotations).where(eq(annotations.id, id));
      expect(row).toMatchObject({ status: 'approved', moderatedBy: adminId });
      expect(row!.moderatedAt).toBeInstanceOf(Date);
    });
  });

  it('the queue shows the 50 oldest and counts them all, so a flood cannot make /admin unusable (review of PR #14)', async () => {
    await inRollback(async (tx) => {
      const { userId, node } = await setup(tx);
      const before = await countPending(tx);
      const rows = Array.from({ length: 52 }, (_, i) => ({
        userId, fiscalYear: YEAR, view: 'functional', domeniu: node.domeniu, cod: node.cod,
        body: `${TEXT} #${i}`, createdAt: new Date(Date.UTC(1990, 0, 1, 0, i)),
      }));
      await tx.insert(annotations).values(rows);
      const shown = await listPending(tx);
      expect(shown).toHaveLength(PENDING_SHOWN);
      expect(PENDING_SHOWN).toBe(50);
      expect(shown[0]!.body).toBe(`${TEXT} #0`);
      expect(await countPending(tx)).toBe(before + 52);
    });
  });

  it('readModerationForm reads only the id and a known decision', () => {
    const f = (fields: Record<string, string>) => {
      const d = new FormData();
      for (const [k, v] of Object.entries(fields)) d.set(k, v);
      return d;
    };
    expect(readModerationForm(f({ id: '12', decision: 'approved', status: 'x' }))).toEqual({ id: 12, decision: 'approved' });
    expect(readModerationForm(f({ id: '12', decision: 'rejected' }))).toEqual({ id: 12, decision: 'rejected' });
    expect(readModerationForm(f({ id: '12', decision: 'pending' }))).toBeNull();
    expect(readModerationForm(f({ id: '-1', decision: 'approved' }))).toBeNull();
  });
});
