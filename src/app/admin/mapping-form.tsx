'use client';
// DS-007, D-024 step 2 (mock confirmed 2026-11-30): the first rows of the stored file and one
// select per field of the kind, pre-filled from a saved layout; optional "save as". The server
// reads the stored file again by its sha256, checks the limits, imports and reconciles it.
import { useActionState, useState } from 'react';
import {
  amountFieldsFor,
  CODE_FIELDS,
  columnLetter,
  EXPENSE_LAYOUT,
  REVENUE_LAYOUT,
  type AmountField,
  type CodeField,
  type ColumnLayout,
} from '../../lib/budget/layout';
import type { FormState } from '../auth-messages';
import { importMappedAction, type StoredUpload } from './actions';
import { fileSize, KIND_LABEL } from './upload-form';

const CODE_LABEL: Record<CodeField, string> = {
  capitol: 'Capitol',
  subcapitol: 'Subcapitol',
  paragraf: 'Paragraf',
  titlu: 'Titlu',
  articol: 'Articol',
  alineat: 'Alineat',
};
const AMOUNT_LABEL: Record<AmountField, string> = {
  credite_angajament_initiale: 'Credite de angajament inițiale',
  credite_angajament_definitive: 'Credite de angajament definitive',
  credite_bugetare_initiale: 'Credite bugetare inițiale',
  credite_bugetare_definitive: 'Credite bugetare definitive',
  angajamente_bugetare: 'Angajamente bugetare',
  angajamente_legale: 'Angajamente legale',
  plati_efectuate: 'Plăți efectuate',
  angajamente_legale_de_platit: 'Angajamente legale de plătit',
  cheltuieli_efective: 'Cheltuieli efective',
  prevederi_initiale: 'Prevederi inițiale',
  prevederi_definitive: 'Prevederi definitive',
  drepturi_total: 'Drepturi constatate — total',
  drepturi_ani_precedenti: 'Drepturi constatate din anii precedenți',
  drepturi_an_curent: 'Drepturi constatate în anul curent',
  incasari_realizate: 'Încasări realizate',
  stingeri_alte_cai: 'Stingeri pe alte căi',
  drepturi_contestate: 'Drepturi contestate',
};

export interface LayoutChoice {
  id: string;
  label: string;
  layout: ColumnLayout;
}

/** Every field as "<kind>:<name>" → column, from a layout; columns beyond the file are left empty. */
function columnsOf(layout: ColumnLayout, width: number): Record<string, string> {
  const out: Record<string, string> = { name: layout.name < width ? String(layout.name) : '' };
  for (const [k, v] of Object.entries(layout.codes)) out[`code_${k}`] = v !== undefined && v < width ? String(v) : '';
  for (const [k, v] of Object.entries(layout.amounts)) out[`amount_${k}`] = v !== undefined && v < width ? String(v) : '';
  return out;
}

export function MappingForm({ stored, saved }: { stored: StoredUpload; saved: LayoutChoice[] }) {
  const [state, action, pending] = useActionState(importMappedAction, {} as FormState);
  const { preview, kind } = stored;
  const choices: LayoutChoice[] = [
    { id: 'implicit', label: `Implicit — ${KIND_LABEL[kind].toLowerCase()} (fișierele din data/raw)`, layout: kind === 'expense' ? EXPENSE_LAYOUT : REVENUE_LAYOUT },
    ...saved.filter((s) => s.layout.kind === kind),
  ];
  const [choice, setChoice] = useState(choices[0]!.id);
  const [columns, setColumns] = useState(() => columnsOf(choices[0]!.layout, preview.columns));
  const [headerRows, setHeaderRows] = useState(String(choices[0]!.layout.headerRows));
  const pick = (id: string) => {
    const c = choices.find((x) => x.id === id)!;
    setChoice(id);
    setColumns(columnsOf(c.layout, preview.columns));
    setHeaderRows(String(c.layout.headerRows));
  };

  const letters = Array.from({ length: preview.columns }, (_, i) => columnLetter(i));
  const headerText = (i: number) => preview.cells[0]?.[i] ?? '';
  const field = 'w-full min-w-0 rounded-md border border-border-default bg-bg-surface px-2.5 py-2 text-sm text-fg-default';
  const label = 'flex min-w-0 flex-col gap-1 text-xs font-bold text-fg-default';
  const select = (name: string, text: string) => (
    <label key={name} className={label}>
      {text}
      <select name={name} required value={columns[name] ?? ''} onChange={(e) => setColumns({ ...columns, [name]: e.target.value })} className={field}>
        <option value="">— alege coloana —</option>
        {letters.map((l, i) => (
          <option key={l} value={i}>{l}{headerText(i) ? ` · ${headerText(i).replace(/\s+/g, ' ')}` : ''}</option>
        ))}
      </select>
    </label>
  );
  const fieldset = 'min-w-0 rounded-lg border border-border-default px-4 pt-3 pb-4';
  const legend = 'px-1.5 text-sm font-extrabold';
  const grid = 'grid gap-x-4 gap-y-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,14rem),1fr))]';
  const headers = Number(headerRows);

  return (
    <form action={action} className="flex min-w-0 flex-col gap-4" aria-labelledby="mapping-title">
      <h2 id="mapping-title" className="text-sm font-extrabold">Pasul 2 · Maparea coloanelor</h2>
      <p className="text-xs text-fg-muted">
        <strong className="break-all text-fg-default">{stored.filename}</strong> · {fileSize(stored.bytes)} · {KIND_LABEL[kind]} {stored.fiscalYear} ·{' '}
        {preview.rows} rânduri × {preview.columns} coloane · originalul este salvat pentru audit
      </p>
      <input type="hidden" name="sha256" value={stored.sha256} />
      <input type="hidden" name="format" value={stored.format} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="fiscalYear" value={stored.fiscalYear} />
      <input type="hidden" name="filename" value={stored.filename} />

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <label className={`${label} max-w-full`}>
          Pornește de la un layout salvat
          <select value={choice} onChange={(e) => pick(e.target.value)} className={field}>
            {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label className={label}>
          Rânduri de antet înainte de date
          <input type="number" name="headerRows" required min={0} max={20} step={1} value={headerRows} onChange={(e) => setHeaderRows(e.target.value)} className={`${field} w-24`} />
        </label>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-extrabold">Primele rânduri din fișier</h3>
        <div className="relative overflow-x-auto rounded-lg border border-border-default">
          <table className="min-w-full border-collapse text-xs">
            <thead>
              <tr className="bg-bg-surface-subtle font-mono text-fg-muted">
                <th scope="col" className="border-r border-b border-border-default px-2.5 py-1.5 text-left">Rând</th>
                {letters.map((l) => <th key={l} scope="col" className="border-r border-b border-border-default px-2.5 py-1.5 text-left">{l}</th>)}
              </tr>
            </thead>
            <tbody>
              {preview.cells.map((row, r) => (
                <tr key={r} className={r < headers ? 'bg-brand-gold-subtle font-bold' : ''}>
                  <th scope="row" className="border-r border-b border-border-default px-2.5 py-1.5 text-left font-mono text-fg-muted">{r + 1}</th>
                  {row.map((v, c) => (
                    <td key={c} className="max-w-56 truncate border-r border-b border-border-default px-2.5 py-1.5 whitespace-nowrap text-fg-default" title={v ?? undefined}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <fieldset className={fieldset}>
        <legend className={legend}>Coduri bugetare</legend>
        <div className={grid}>{(kind === 'expense' ? CODE_FIELDS : CODE_FIELDS.slice(0, 3)).map((f) => select(`code_${f}`, CODE_LABEL[f]))}</div>
      </fieldset>
      <fieldset className={fieldset}>
        <legend className={legend}>Denumire</legend>
        <div className={grid}>{select('name', 'Denumire indicator')}</div>
      </fieldset>
      <fieldset className={fieldset}>
        <legend className={legend}>Sume (lei)</legend>
        <div className={grid}>{amountFieldsFor(kind).map((f) => select(`amount_${f}`, AMOUNT_LABEL[f]))}</div>
      </fieldset>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <label className={`${label} flex-[1_1_16rem]`}>
          Salvează layout-ul ca (opțional)
          <input type="text" name="layoutName" maxLength={100} placeholder={`ex. Șura Mare ${KIND_LABEL[kind].toLowerCase()} ${stored.fiscalYear}`} className={field} />
        </label>
        <span className="flex-[1_1_16rem] text-xs text-fg-muted">Un nume deja folosit este refuzat; un layout salvat nu se suprascrie.</span>
      </div>

      {state.error && <p role="alert" className="rounded-md bg-finance-critical-bg px-3 py-2 text-sm text-finance-critical">{state.error}</p>}
      {state.success && <p role="status" className="rounded-md bg-finance-positive-bg px-3 py-2 text-sm text-finance-positive">{state.success}</p>}
      {state.info && <p role="status" className="rounded-md bg-bg-surface-subtle px-3 py-2 text-sm text-fg-muted">{state.info}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href="/admin" className="text-sm font-bold text-brand-primary no-underline">← Alege alt fișier</a>
        <button type="submit" disabled={pending}
          className="flex items-center gap-1.5 rounded-md bg-brand-primary-fixed px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-primary-hover dark:hover:text-bg-app disabled:cursor-not-allowed disabled:opacity-50">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
          Importă și reconciliază
        </button>
      </div>
    </form>
  );
}
