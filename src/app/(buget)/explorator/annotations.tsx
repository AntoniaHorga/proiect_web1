'use client';
// DS-002 (D-025): the approved annotations of the selected node and, for a logged-in user, the
// form. Every text is rendered as React text, never as HTML.
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { ANNOTATION_MAX_LENGTH, ANNOTATION_MIN_LENGTH, type AnnotationNode } from '../../../lib/annotations';
import type { FormState } from '../../auth-messages';
import { addAnnotationAction } from './actions';

export interface AnnotationView {
  id: number;
  author: string;
  body: string;
  /** Formatted on the server (ro-RO, Europe/Bucharest). */
  date: string;
  /** ISO 8601, for <time datetime>. */
  dateTime: string;
}

export function Annotations({ node, items, loggedIn, loginHref }: { node: AnnotationNode; items: AnnotationView[]; loggedIn: boolean; loginHref: string }) {
  const titleId = 'adnotari-titlu';
  return (
    <section id="adnotari" aria-labelledby={titleId} className="flex flex-col gap-2.5 border-t border-border-default pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="flex items-center gap-1.5 text-sm font-bold">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          Adnotări și întrebări ({items.length})
        </h3>
        <span className="text-xs text-fg-muted">Moderate de administrator</span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-fg-muted">Nicio adnotare aprobată pentru acest element.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((a) => (
            <li key={a.id} className="rounded-lg border border-border-default bg-bg-surface-subtle p-3">
              <div className="mb-1 flex flex-wrap justify-between gap-2 text-xs">
                <span className="font-bold break-words text-fg-default">{a.author}</span>
                <time dateTime={a.dateTime} className="text-fg-muted tabular-nums">{a.date}</time>
              </div>
              <p className="text-sm whitespace-pre-wrap break-words text-fg-default">{a.body}</p>
            </li>
          ))}
        </ul>
      )}

      {loggedIn ? (
        <AnnotationForm node={node} />
      ) : (
        <p className="text-xs text-fg-muted">
          <Link href={loginHref} rel="nofollow" className="font-semibold text-brand-primary">Autentifică-te</Link> pentru a adăuga o întrebare sau un comentariu.
        </p>
      )}
    </section>
  );
}

function AnnotationForm({ node }: { node: AnnotationNode }) {
  const [state, action, pending] = useActionState(addAnnotationAction, {} as FormState);
  const [text, setText] = useState(state.values?.text ?? '');
  const inputId = 'adnotare-text';
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="an" value={node.an} />
      <input type="hidden" name="view" value={node.view} />
      {node.domeniu && <input type="hidden" name="domeniu" value={node.domeniu} />}
      {node.cod && <input type="hidden" name="cod" value={node.cod} />}
      {node.titlu && <input type="hidden" name="titlu" value={node.titlu} />}
      {node.articol && <input type="hidden" name="articol" value={node.articol} />}
      <label htmlFor={inputId} className="flex flex-wrap justify-between gap-2 text-xs font-semibold text-fg-default">
        <span>Adaugă o întrebare sau un comentariu</span>
        <span className="font-normal text-fg-muted tabular-nums">{[...text.trim()].length}/{ANNOTATION_MAX_LENGTH}</span>
      </label>
      <textarea id={inputId} name="text" required minLength={ANNOTATION_MIN_LENGTH} maxLength={ANNOTATION_MAX_LENGTH}
        value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Scrie o întrebare sau un comentariu referitor la sumele acestui element..."
        className="min-h-18 w-full rounded-md border border-border-default bg-bg-surface p-2.5 text-sm text-fg-default placeholder:text-fg-subtle" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-fg-muted">Apare public după moderare</span>
        <button type="submit" disabled={pending}
          className="flex items-center gap-1.5 rounded-md bg-brand-primary-fixed px-4 py-2 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app disabled:cursor-not-allowed disabled:opacity-50">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
          Trimite
        </button>
      </div>
      {state.error && <p role="alert" className="text-xs text-finance-critical">{state.error}</p>}
      {state.success && <p role="status" className="text-xs text-finance-positive">{state.success}</p>}
    </form>
  );
}
