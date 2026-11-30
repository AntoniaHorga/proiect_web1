// DS-003: the same folding as the search SQL (src/db/explorer-queries.ts, D-021), to highlight
// the matched part of a line name on the page.
const FOLD: Record<string, string> = { ă: 'a', â: 'a', î: 'i', ș: 's', ş: 's', ț: 't', ţ: 't' };

/** Lowercase without Romanian diacritics; one character in, one character out. */
const fold = (text: string) => [...text.toLowerCase()].map((c) => FOLD[c] ?? c).join('');

/** [start, end) of the first match of `q` in `text`, or null. */
export function matchRange(text: string, q: string): [number, number] | null {
  const name = text.normalize('NFC');
  const needle = fold(q.normalize('NFC'));
  const at = fold(name).indexOf(needle);
  return at < 0 || needle.length === 0 ? null : [at, at + needle.length];
}
