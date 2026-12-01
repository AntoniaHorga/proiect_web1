'use client';
// DS-007, D-024 step 1: the file, its kind and year. The server checks the limits, stores the
// original for audit and answers with the first rows for the mapping (step 2).
import { useActionState } from 'react';
import { createPortal } from 'react-dom';
import { UPLOAD_LIMITS } from '../../lib/budget/parse';
import { uploadFileAction, type UploadState } from './actions';
import { MappingForm, type LayoutChoice } from './mapping-form';
import { MAPPING_SLOT } from './upload-messages';

const KB = 1024;
export const fileSize = (bytes: number) => (bytes < KB * KB ? `${Math.max(1, Math.round(bytes / KB))} KB` : `${(bytes / KB / KB).toFixed(1).replace('.', ',')} MB`);
export const KIND_LABEL = { expense: 'Cheltuieli', revenue: 'Venituri' } as const;

export function UploadForm({ saved }: { saved: LayoutChoice[] }) {
  const [state, action, pending] = useActionState(uploadFileAction, {} as UploadState);
  const field = 'rounded-md border border-border-default bg-bg-surface px-2.5 py-2 text-sm text-fg-default';
  const label = 'flex flex-col gap-1 text-xs font-bold text-fg-default';
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-3">
        <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-border-default bg-bg-surface-subtle p-6 text-center hover:border-brand-primary focus-within:border-brand-primary">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="mb-1 size-8 fill-none stroke-current stroke-2 text-brand-primary" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
            <path d="M12 12v9" />
            <path d="m16 16-4-4-4 4" />
          </svg>
          <span className="text-sm font-bold">Fișier XLSX sau CSV (UTF-8)</span>
          <span className="text-xs text-fg-muted">
            cel mult {UPLOAD_LIMITS.maxBytes / KB / KB} MB, {UPLOAD_LIMITS.maxRows} de rânduri și {UPLOAD_LIMITS.maxColumns} de coloane
          </span>
          <input type="file" name="file" required accept=".xlsx,.csv" className="mt-2 max-w-full text-xs text-fg-default file:mr-2 file:rounded-md file:border-0 file:bg-brand-primary-fixed file:px-3 file:py-1.5 file:font-bold file:text-white" />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label className={label}>
            Tip
            <select name="kind" required defaultValue="expense" className={field}>
              <option value="expense">Cheltuieli</option>
              <option value="revenue">Venituri</option>
            </select>
          </label>
          <label className={label}>
            An bugetar
            <input type="number" name="fiscalYear" required min={2000} max={2100} step={1} className={`${field} w-28`} />
          </label>
          <button type="submit" disabled={pending}
            className="rounded-md bg-brand-primary-fixed px-4 py-2 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app disabled:cursor-not-allowed disabled:opacity-50">
            Încarcă și verifică
          </button>
        </div>
        {state.error && <p role="alert" className="rounded-md bg-finance-critical-bg px-3 py-2 text-sm text-finance-critical">{state.error}</p>}
      </form>
      {/* Step 2 is its own full-width card under the upload and moderation row (DS-007 mock). */}
      {state.stored &&
        createPortal(
          <section className="min-w-0 rounded-xl border border-border-default bg-bg-surface p-4 shadow-sm sm:p-6">
            <MappingForm key={state.stored.sha256} stored={state.stored} saved={saved} />
          </section>,
          document.getElementById(MAPPING_SLOT)!,
        )}
    </div>
  );
}
