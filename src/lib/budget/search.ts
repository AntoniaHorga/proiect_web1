// DS-003: the same folding and matching as the search SQL (src/db/explorer-queries.ts, D-021, Q-007),
// to highlight the matched part of a line name on the page.
const FOLD: Record<string, string> = { ă: 'a', â: 'a', î: 'i', ș: 's', ş: 's', ț: 't', ţ: 't' };

/** Lowercase without Romanian diacritics; one character in, one character out. */
const fold = (text: string) => [...text.toLowerCase()].map((c) => FOLD[c] ?? c).join('');

/** [start, end) of the first match of `q` in `text`, or null. Like the SQL, a word split across
 * lines in the file („dezvol- tare”) also matches without its "- " (Q-007); the range then covers it. */
export function matchRange(text: string, q: string): [number, number] | null {
  const name = fold(text.normalize('NFC'));
  const needle = fold(q.normalize('NFC'));
  if (needle.length === 0) return null;
  const at = name.indexOf(needle);
  if (at >= 0) return [at, at + needle.length];
  // The name without "- ", with the index of each kept character in the original.
  const kept: number[] = [];
  for (let i = 0; i < name.length; i += 1) {
    if (name[i] === '-' && name[i + 1] === ' ') i += 1;
    else kept.push(i);
  }
  const joined = kept.map((i) => name[i]).join('');
  const j = joined.indexOf(needle);
  return j < 0 ? null : [kept[j]!, kept[j + needle.length - 1]! + 1];
}

/** [before, match, after] of the NFC form of `text` (the same string matchRange searched), or null. */
export function highlightParts(text: string, q: string): [string, string, string] | null {
  const name = text.normalize('NFC');
  const range = matchRange(name, q);
  return range ? [name.slice(0, range[0]), name.slice(range[0], range[1]), name.slice(range[1])] : null;
}
