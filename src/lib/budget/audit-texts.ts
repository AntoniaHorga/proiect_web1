// DS-005 /audit (D-026): the texts built from the data. „Cum am comparat anii” (D-009, D-018):
// sentences from the published lines and the taxonomy mapping each one matched, so they always
// say what the files hold. Labels of the reconciliation (D-004, D-018), shared with /admin.
import { formatInteger, formatLei } from '../money';
import type { PossibleExplanation, ReconciliationStatus } from './reconcile';

/** One published detail line with the mapping it matched (prefix null: necategorisit). */
export interface TaxonomyLine {
  an: number;
  /** venituri: revenue_source axis; cheltuieli: domain axis (functional code); sectiune: section axis (titlu). */
  axa: 'venituri' | 'cheltuieli' | 'sectiune';
  cod: string;
  denumire: string;
  /** Încasări realizate or plăți efectuate, bani. */
  realizat: bigint;
  prefix: string | null;
  categorie: string | null;
  note: string | null;
}

export interface Sentence {
  text: string;
  /** The note of the taxonomy mapping, shown under the sentence. */
  note: string | null;
}

/** The funds reported under different codes over the years (SCOPE §2.2), in display order. */
export const FUNDS = [
  { label: 'PNRR', prefixes: ['42.02.88', '42.02.89', '43.02.49'] },
  { label: 'FEADR', prefixes: ['48.02.04', '45.02.53'] },
] as const;

/** D-018: why a whole chapter stays necategorisit; `known` are the lines the reason is about. */
const UNCATEGORIZED_RULES: Record<string, { known: string[]; text: (years: string) => string }> = {
  'venituri/37.02': {
    known: ['37.02.03', '37.02.04'],
    text: (years) =>
      `Capitolul 37.02 al veniturilor (${years}). El conține vărsămintele dintre secțiunea de funcționare și cea de dezvoltare (37.02.03 și 37.02.04), care mută bani în interiorul aceluiași buget și nu sunt bani noi. Totalul încasărilor îl include, ca în fișier.`,
  },
};

export const EXPLANATION_LABEL: Record<PossibleExplanation, string> = {
  rounding: 'Rotunjire',
  duplicated_total_row: 'Rând de total dublat',
  negative_amount: 'Sumă negativă (stornare)',
  missing_subchapter: 'Subcapitol lipsă',
  unexplained: 'Fără explicație automată',
};

/** The tag of a published year on /audit; a discrepancy is published only with a justification (D-004). */
export const STATUS_LABEL: Record<ReconciliationStatus, string> = {
  exact_match: 'Potrivire exactă',
  rounded_match: 'Rotunjire admisă (±1,00 leu)',
  discrepancy_detected: 'Discrepanță justificată',
};

/** „a”, „a și b”, „a, b și c”. */
export function joinRo(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} și ${items.at(-1)}`;
}

const covers = (prefix: string, code: string) => code === prefix || code.startsWith(`${prefix}.`);

/** A note contained in a longer one of the list is dropped (the 43.02.49 note repeats the PNRR one). */
function distinctNotes(notes: (string | null)[]): string[] {
  const unique = [...new Set(notes.filter((n): n is string => n !== null))];
  return unique.filter((n) => !unique.some((other) => other !== n && other.includes(n)));
}

/** „În <an>, X era raportat sub Y” for each fund, then the other mapping notes of the year. */
export function yearSentences(an: number, lines: TaxonomyLine[]): Sentence[] {
  const year = lines.filter((l) => l.an === an);
  const revenue = year.filter((l) => l.axa === 'venituri');
  const sentences: Sentence[] = [];
  const used = new Set<TaxonomyLine>();
  const missing: string[] = [];
  for (const fund of FUNDS) {
    const found = fund.prefixes.filter((p) => revenue.some((l) => covers(p, l.cod)));
    if (found.length === 0) {
      missing.push(fund.label);
      continue;
    }
    const fundLines = revenue.filter((l) => fund.prefixes.some((p) => covers(p, l.cod)));
    fundLines.forEach((l) => used.add(l));
    const category = fundLines.find((l) => l.categorie !== null)?.categorie;
    const counted = category ? `, numărat la „${category}”` : ', necategorisit';
    const notes = distinctNotes(fundLines.map((l) => l.note));
    sentences.push({ text: `În ${an}, ${fund.label} era raportat sub ${joinRo(found)}${counted}.`, note: notes.length > 0 ? notes.join(' ') : null });
  }
  if (missing.length > 0) {
    sentences.push({ text: `În ${an} nu apar linii ${missing.join(' sau ')} în fișierul de venituri.`, note: null });
  }
  for (const note of distinctNotes(year.filter((l) => !used.has(l)).map((l) => l.note))) {
    if (!sentences.some((s) => s.note?.includes(note))) sentences.push({ text: note, note: null });
  }
  return sentences;
}

const chapterOf = (l: TaxonomyLine) => (l.axa === 'sectiune' ? l.cod : l.cod.split('.').slice(0, 2).join('.'));
const AXIS_TEXT: Record<TaxonomyLine['axa'], (code: string) => string> = {
  venituri: (c) => `Capitolul ${c} al veniturilor`,
  cheltuieli: (c) => `Capitolul ${c} al cheltuielilor`,
  sectiune: (c) => `Titlul ${c} al cheltuielilor`,
};

/** What stays necategorisit, per chapter (or titlu), with the reason; then a closing line. */
export function uncategorizedSentences(lines: TaxonomyLine[]): string[] {
  const groups = new Map<string, TaxonomyLine[]>();
  for (const l of lines.filter((l) => l.prefix === null)) {
    const key = `${l.axa}/${chapterOf(l)}`;
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  const out: string[] = [];
  for (const [key, group] of groups) {
    const years = [...new Set(group.map((l) => l.an))].sort((a, b) => a - b).join(', ');
    const chapter = chapterOf(group[0]!);
    const rule = UNCATEGORIZED_RULES[key];
    if (!rule) {
      out.push(`${AXIS_TEXT[group[0]!.axa](chapter)} (${years}): nicio regulă din taxonomie nu acoperă codul.`);
      continue;
    }
    out.push(rule.text(years));
    const others = new Map<string, TaxonomyLine[]>();
    for (const l of group.filter((l) => !rule.known.includes(l.cod))) others.set(l.cod, [...(others.get(l.cod) ?? []), l]);
    for (const [cod, same] of others) {
      const amounts = same.sort((a, b) => a.an - b.an).map((l) => `${formatLei(l.realizat)} în ${l.an}`);
      out.push(
        `Tot sub ${chapter} este raportat „${same[0]!.denumire}” (${cod}): ${joinRo(amounts)}. Pentru că regula privește tot capitolul, rămâne și el necategorisit.`,
      );
    }
  }
  out.push(
    out.length > 0
      ? 'Toate celelalte linii de cheltuieli și venituri din anii publicați au o categorie.'
      : 'Toate liniile de cheltuieli și venituri din anii publicați au o categorie.',
  );
  return out;
}

/** Romanian plural: „de” from 20 (1.476 de verificări, 1.404 verificări). */
export const countOf = (n: number, word: string) => `${formatInteger(n)} ${n % 100 >= 20 || (n >= 100 && n % 100 === 0) ? 'de ' : ''}${word}`;

/** The line under a file's totals. */
export function checksText(count: number, differences: number, kind: 'expense' | 'revenue'): string {
  const scope = kind === 'expense' ? ' (capitole, subcapitole, titluri)' : '';
  const tail =
    differences === 0 ? 'toate cu diferența 0,00 lei' : `dintre care ${differences === 1 ? 'una' : formatInteger(differences)} cu diferență`;
  return `${countOf(count, 'verificări')}${scope}, ${tail}`;
}
