// D-025: annotations on explorer nodes. Added `pending` by a logged-in user, decided once by an
// admin, public only when approved. The form carries the node and the text only (PATTERN-008).
import { and, asc, eq, isNull, or, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { parseUserId } from '../lib/auth/account-rule';
import { ANNOTATION_MAX_LENGTH, ANNOTATION_MIN_LENGTH, keysOf, nodeKey, type AnnotationNode } from '../lib/annotations';
import { pathOf } from '../lib/budget/explorer';
import type { ExplorerView } from '../lib/budget/view-params';
import type { Db, Tx } from './client';
import { getExplorer } from './explorer-queries';
import { annotations, users } from './schema';

const DOMAIN_KEY = /^[a-z_]{1,40}$/;
const FUNCTIONAL_CODE = /^\d{2}\.\d{2}(\.\d{2}){0,2}$/;
const CHAPTER = /^\d{2}\.\d{2}$/;
const TITLU = /^\d{2}$/;
const ARTICOL = /^\d{2}\.\d{2}$/;

const field = (form: FormData, name: string): string | null => {
  const value = form.get(name);
  return typeof value === 'string' && value !== '' ? value : null;
};

/** Reads the node (year, view, codes) and the text; null when the node is malformed. */
export function readAnnotationForm(form: FormData): { node: AnnotationNode; text: string } | null {
  const an = field(form, 'an');
  const view = field(form, 'view');
  if (an === null || !/^\d{4}$/.test(an) || (view !== 'functional' && view !== 'economic')) return null;
  const [domeniu, cod, titlu, articol] = [field(form, 'domeniu'), field(form, 'cod'), field(form, 'titlu'), field(form, 'articol')];
  const ok =
    view === 'functional'
      ? domeniu !== null && DOMAIN_KEY.test(domeniu) && (cod === null || FUNCTIONAL_CODE.test(cod)) && titlu === null && articol === null
      : domeniu === null && cod !== null && CHAPTER.test(cod) && (titlu === null || TITLU.test(titlu)) &&
        (articol === null || (titlu !== null && ARTICOL.test(articol)));
  if (!ok) return null;
  const text = form.get('text');
  return { node: { an: Number(an), view: view as ExplorerView, domeniu, cod, titlu, articol }, text: typeof text === 'string' ? text : '' };
}

export type AddOutcome = { added: true; id: number } | { added: false; reason: 'too_short' | 'too_long' | 'node_not_found' };

/** The node must be a child shown by the explorer for that published year (C-004's own query). */
async function nodeExists(db: Db | Tx, node: AnnotationNode): Promise<boolean> {
  const keys = keysOf(node);
  if (keys.length === 0) return false;
  const level = await getExplorer(db, { an: node.an, view: node.view, sectiune: null, ...pathOf(node.view, keys.slice(0, -1)) });
  return typeof level !== 'string' && level.an === node.an && level.copii.some((c) => c.cheie === keys.at(-1));
}

export async function addAnnotation(db: Db | Tx, userId: number, node: AnnotationNode, text: string): Promise<AddOutcome> {
  const body = text.trim();
  // Code points, as PostgreSQL's char_length counts them (an emoji is 2 UTF-16 units in .length).
  const length = [...body].length;
  if (length < ANNOTATION_MIN_LENGTH) return { added: false, reason: 'too_short' };
  if (length > ANNOTATION_MAX_LENGTH) return { added: false, reason: 'too_long' };
  if (!(await nodeExists(db, node))) return { added: false, reason: 'node_not_found' };
  const [row] = await db
    .insert(annotations)
    .values({ userId, fiscalYear: node.an, view: node.view, domeniu: node.domeniu, cod: node.cod, titlu: node.titlu, articol: node.articol, body })
    .returning({ id: annotations.id });
  return { added: true, id: row!.id };
}

export interface PublicAnnotation {
  id: number;
  author: string;
  body: string;
  createdAt: Date;
}

/** The approved annotations of the given nodes (one level of the explorer), oldest first, by nodeKey. */
export async function approvedForNodes(db: Db | Tx, nodes: AnnotationNode[]): Promise<Map<string, PublicAnnotation[]>> {
  const map = new Map<string, PublicAnnotation[]>();
  if (nodes.length === 0) return map;
  // Each node exactly (a missing key is NULL), so only the rows shown are read (review of PR #14).
  const sameKey = (column: AnyColumn, value: string | null): SQL => (value === null ? isNull(column) : eq(column, value));
  const matches = nodes.map((n) =>
    and(
      eq(annotations.fiscalYear, n.an),
      eq(annotations.view, n.view),
      sameKey(annotations.domeniu, n.domeniu),
      sameKey(annotations.cod, n.cod),
      sameKey(annotations.titlu, n.titlu),
      sameKey(annotations.articol, n.articol),
    ),
  );
  const rows = await db
    .select({
      id: annotations.id,
      author: users.name,
      body: annotations.body,
      createdAt: annotations.createdAt,
      an: annotations.fiscalYear,
      view: annotations.view,
      domeniu: annotations.domeniu,
      cod: annotations.cod,
      titlu: annotations.titlu,
      articol: annotations.articol,
    })
    .from(annotations)
    .innerJoin(users, eq(users.id, annotations.userId))
    .where(and(eq(annotations.status, 'approved'), or(...matches)))
    .orderBy(asc(annotations.createdAt), asc(annotations.id));
  for (const { id, author, body, createdAt, ...node } of rows) {
    const key = nodeKey({ ...node, view: node.view as ExplorerView });
    map.set(key, [...(map.get(key) ?? []), { id, author, body, createdAt }]);
  }
  return map;
}

export interface PendingAnnotation extends PublicAnnotation {
  node: AnnotationNode;
}

/** The queue shows this many (oldest first); the rest is counted (as the 50 differences of a reconciliation report). */
export const PENDING_SHOWN = 50;

export async function countPending(db: Db | Tx): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(annotations).where(eq(annotations.status, 'pending'));
  return row!.n;
}

/** /admin moderation queue: the PENDING_SHOWN oldest, so a flood of annotations cannot make the page unusable. */
export async function listPending(db: Db | Tx): Promise<PendingAnnotation[]> {
  const rows = await db
    .select({
      id: annotations.id,
      author: users.name,
      body: annotations.body,
      createdAt: annotations.createdAt,
      an: annotations.fiscalYear,
      view: annotations.view,
      domeniu: annotations.domeniu,
      cod: annotations.cod,
      titlu: annotations.titlu,
      articol: annotations.articol,
    })
    .from(annotations)
    .innerJoin(users, eq(users.id, annotations.userId))
    .where(eq(annotations.status, 'pending'))
    .orderBy(asc(annotations.createdAt), asc(annotations.id))
    .limit(PENDING_SHOWN);
  return rows.map(({ id, author, body, createdAt, ...node }) => ({ id, author, body, createdAt, node: { ...node, view: node.view as ExplorerView } }));
}

export type Decision = 'approved' | 'rejected';

export function readModerationForm(form: FormData): { id: number; decision: Decision } | null {
  const id = parseUserId(form.get('id'));
  const decision = form.get('decision');
  if (id === null || (decision !== 'approved' && decision !== 'rejected')) return null;
  return { id, decision };
}

/** False when the annotation does not exist or was already decided. */
export async function moderateAnnotation(db: Db | Tx, adminId: number, id: number, decision: Decision): Promise<boolean> {
  const rows = await db
    .update(annotations)
    .set({ status: decision, moderatedAt: sql`now()`, moderatedBy: adminId })
    .where(and(eq(annotations.id, id), eq(annotations.status, 'pending')))
    .returning({ id: annotations.id });
  return rows.length === 1;
}
