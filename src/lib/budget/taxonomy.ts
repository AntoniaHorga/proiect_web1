// Common taxonomy (D-009, D-018): the categories of docs/SCOPE.md §2.2 and the code
// prefixes mapped to them. The seed (src/db/taxonomy.ts) writes these rows; matching is pure.
export type Axis = 'section' | 'domain' | 'revenue_source';

export interface Category {
  axis: Axis;
  key: string;
  label: string;
}

/** A mapping row; `category` is the category key on the same axis. NULL years are open-ended. */
export interface Mapping {
  axis: Axis;
  codePrefix: string;
  category: string;
  validFromYear: number | null;
  validToYear: number | null;
  note: string | null;
}

/** The result for a line that no mapping covers (D-009). */
export const NECATEGORISIT = 'necategorisit';
export const NECATEGORISIT_LABEL = 'Necategorisit';

export const CATEGORIES: Category[] = [
  { axis: 'section', key: 'functionare', label: 'Funcționare' },
  { axis: 'section', key: 'investitii', label: 'Investiții' },
  { axis: 'domain', key: 'drumuri_transport', label: 'Drumuri și Transport' },
  { axis: 'domain', key: 'apa_canalizare_mediu', label: 'Apă, Canalizare și Mediu' },
  { axis: 'domain', key: 'iluminat_dezvoltare', label: 'Iluminat Public și Dezvoltare Locală' },
  { axis: 'domain', key: 'educatie_cultura', label: 'Educație și Cultură' },
  { axis: 'domain', key: 'asistenta_sociala_sanatate', label: 'Asistență Socială și Sănătate' },
  { axis: 'domain', key: 'administratie', label: 'Administrație, Ordine Publică și Datorie' },
  { axis: 'domain', key: 'agricultura', label: 'Agricultură și Alte Acțiuni Economice' },
  { axis: 'revenue_source', key: 'taxe_locale', label: 'Taxe și venituri proprii locale' },
  { axis: 'revenue_source', key: 'buget_de_stat', label: 'Sume de la bugetul de stat' },
  { axis: 'revenue_source', key: 'fonduri_europene', label: 'Fonduri Europene' },
];

/** D-009 note on the 70.02.05 mapping (DS-002): why chapter 70.02 appears under two domains. */
export const WATER_NOTE =
  'Alimentarea cu apă (70.02.05) este numărată la „Apă, Canalizare și Mediu”; restul capitolului 70.02 la „Iluminat Public și Dezvoltare Locală”.';

const PNRR_NOTE = 'Banii PNRR vin de la Uniunea Europeană prin bugetul de stat.';

const row = (axis: Axis, category: string, codePrefix: string, note: string | null = null): Mapping => ({
  axis,
  codePrefix,
  category,
  validFromYear: null,
  validToYear: null,
  note,
});
const rows = (axis: Axis, category: string, prefixes: string[]): Mapping[] =>
  prefixes.map((prefix) => row(axis, category, prefix));

export const MAPPINGS: Mapping[] = [
  // Axis 1: the economic titlu.
  ...rows('section', 'functionare', ['10', '20', '30', '40', '55', '57', '59', '81', '85']),
  ...rows('section', 'investitii', ['56', '58', '60', '61', '71', '72']),
  // Axis 2: the functional code; 70.02.05 wins over 70.02 (longest prefix).
  ...rows('domain', 'drumuri_transport', ['84.02']),
  row('domain', 'apa_canalizare_mediu', '70.02.05', WATER_NOTE),
  ...rows('domain', 'apa_canalizare_mediu', ['74.02']),
  ...rows('domain', 'iluminat_dezvoltare', ['70.02']),
  ...rows('domain', 'educatie_cultura', ['65.02', '67.02']),
  ...rows('domain', 'asistenta_sociala_sanatate', ['68.02', '66.02']),
  ...rows('domain', 'administratie', ['51.02', '54.02', '55.02', '61.02']),
  ...rows('domain', 'agricultura', ['83.02', '87.02']),
  // Revenues: the full functional code (D-009). 03.02–18.02 and 30.02–36.02 as found in the
  // files, without 11.02; plus 39.02. 37.02 stays uncategorised (D-018).
  ...rows('revenue_source', 'taxe_locale', [
    '03.02', '04.02', '07.02', '12.02', '16.02', '18.02', '30.02', '33.02', '34.02', '35.02', '36.02', '39.02',
  ]),
  ...rows('revenue_source', 'buget_de_stat', ['11.02', '42.02', '43.02']),
  ...rows('revenue_source', 'fonduri_europene', ['45.02', '48.02']),
  row('revenue_source', 'fonduri_europene', '42.02.88', PNRR_NOTE),
  row('revenue_source', 'fonduri_europene', '42.02.89', PNRR_NOTE),
  // Moved chapters (SCOPE §2.2, verified 2026-11-26).
  row(
    'revenue_source',
    'fonduri_europene',
    '43.02.49',
    `${PNRR_NOTE} În 2025, PNRR este raportat și sub 43.02.49, pe lângă 42.02.88.`,
  ),
  row(
    'revenue_source',
    'fonduri_europene',
    '45.02.53',
    'În 2025, FEADR este raportat și sub 45.02.53 (cadrul 2023–2027), pe lângă 48.02.04 (cadrul 2014–2020).',
  ),
];

const covers = (prefix: string, code: string) => code === prefix || code.startsWith(`${prefix}.`);
const inYear = (m: Mapping, year: number) =>
  (m.validFromYear === null || m.validFromYear <= year) && (m.validToYear === null || year <= m.validToYear);

/** D-009: rows of the axis valid in `year`; the longest prefix of `code` wins; none → necategorisit. */
export function matchCategory(
  mappings: Mapping[],
  axis: Axis,
  code: string,
  year: number,
): { category: string; note: string | null } {
  let best: Mapping | undefined;
  for (const m of mappings) {
    if (m.axis !== axis || !inYear(m, year) || !covers(m.codePrefix, code)) continue;
    if (!best || m.codePrefix.length > best.codePrefix.length) best = m;
  }
  return best ? { category: best.category, note: best.note } : { category: NECATEGORISIT, note: null };
}
