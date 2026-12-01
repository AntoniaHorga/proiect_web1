// D-025: where an annotation belongs (an explorer node of one year and view) and its text limits.
// Pure, so the panel's form (client) and the server share the same values.
import { nodeKeys } from './budget/explorer';
import type { ExplorerView } from './budget/view-params';

export const ANNOTATION_MIN_LENGTH = 10;
export const ANNOTATION_MAX_LENGTH = 1000;

/**
 * A node by its codes (PATTERN-004). Functional: `domeniu`, and `cod` for a chapter, subchapter
 * or paragraph. Economic: `cod` (chapter), `titlu`, `articol` (e.g. "20.01").
 */
export interface AnnotationNode {
  an: number;
  view: ExplorerView;
  domeniu: string | null;
  cod: string | null;
  titlu: string | null;
  articol: string | null;
}

/** The node of an explorer child, from its keys (domain/chapter/… or chapter/titlu/articol). */
export function nodeOf(an: number, view: ExplorerView, keys: string[]): AnnotationNode {
  if (view === 'economic') return { an, view, domeniu: null, cod: keys[0] ?? null, titlu: keys[1] ?? null, articol: keys[2] ?? null };
  return { an, view, domeniu: keys[0] ?? null, cod: keys.length >= 2 ? keys.at(-1)! : null, titlu: null, articol: null };
}

/** The explorer keys of a node (the inverse of nodeOf). */
export function keysOf(node: AnnotationNode): string[] {
  if (node.view === 'economic') return [node.cod, node.titlu, node.articol].filter((k): k is string => k !== null);
  return nodeKeys('functional', { domeniu: node.domeniu, cod: node.cod, titlu: null });
}

/** One string per node, to group annotations by node. */
export function nodeKey(node: AnnotationNode): string {
  return [node.an, node.view, node.domeniu ?? '', node.cod ?? '', node.titlu ?? '', node.articol ?? ''].join('|');
}
