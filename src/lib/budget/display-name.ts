// D-023: official line names written only in capitals are shown in sentence case. Display only:
// the data, the API, the CSV and the search keep the names from the files. The length never
// changes, so a search highlight computed on the file's name lines up with the displayed one.

/** Acronyms in the official names that stay in capitals. */
const ACRONYMS = new Set(['TVA', 'UE', 'FEN']);
/** Roman numerals up to 39 (the economic titles go to XX). */
const ROMAN = /^X{0,3}(IX|IV|V?I{0,3})$/;

const hasLower = (text: string) => text !== text.toUpperCase();
const hasLetter = (text: string) => /\p{L}/u.test(text);

/** A chunk between spaces kept as in the file: a code prefix (`A1.2`, `C1.`, `A.`) or a number. */
const keepChunk = (chunk: string) => /\d/.test(chunk) || /^\p{Lu}\.$/u.test(chunk);

export function displayName(name: string): string {
  if (!hasLetter(name) || hasLower(name)) return name;
  const lowered = name
    .split(/(\s+)/)
    .map((chunk) =>
      keepChunk(chunk) ? chunk : chunk.replace(/\p{L}+/gu, (word) => (ACRONYMS.has(word) || ROMAN.test(word) ? word : word.toLowerCase())),
    )
    .join('');
  const first = lowered.search(/\p{L}/u);
  return lowered.slice(0, first) + lowered[first]!.toUpperCase() + lowered.slice(first + 1);
}
