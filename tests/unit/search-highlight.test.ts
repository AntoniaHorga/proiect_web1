// DS-003: the part of a line name that matched the query, found the way the SQL matches it
// (case and Romanian diacritics ignored, D-021).
import { describe, expect, it } from 'vitest';
import { highlightParts, matchRange } from '../../src/lib/budget/search';

describe('matchRange', () => {
  it('finds the query ignoring case and diacritics, in the original text', () => {
    expect(matchRange('Invatamant secundar inferior', 'învățământ')).toEqual([0, 10]);
    expect(matchRange('Impozit pe clădiri', 'CLADIRI')).toEqual([11, 18]);
    expect(matchRange('Iluminat public si electrificari', 'public')).toEqual([9, 15]);
  });

  it('treats cedilla and comma letters alike, and returns null without a match', () => {
    expect(matchRange('Şcoala', 'școala')).toEqual([0, 6]);
    expect(matchRange('Drumuri', 'poduri')).toBeNull();
  });
});

describe('highlightParts (review of PR #11, finding 5)', () => {
  it('cuts the same normalised text it searched, so a decomposed letter does not shift the mark', () => {
    const decomposed = 'Scoala Școala'.normalize('NFD');
    const [before, match, after] = highlightParts('Școala gimnaziala', 'scoala')!;
    expect([before, match, after]).toEqual(['', 'Școala', ' gimnaziala']);
    expect(highlightParts(decomposed, 'școala')![1]).toBe('Scoala');
  });

  it('returns null without a match', () => {
    expect(highlightParts('Drumuri', 'poduri')).toBeNull();
  });
});

describe('a word split across lines in the file (Q-007)', () => {
  it('marks the split word in the text as shown, "- " included', () => {
    const name = 'finantarea sectiunii de dezvol- tare a bugetului';
    expect(highlightParts(name, 'dezvoltare')).toEqual(['finantarea sectiunii de ', 'dezvol- tare', ' a bugetului']);
    expect(highlightParts(name, 'Dezvoltare A')).toEqual(['finantarea sectiunii de ', 'dezvol- tare a', ' bugetului']);
  });

  it('still prefers the match in the text as it is', () => {
    expect(highlightParts('dezvol- tare', 'dezvol- t')).toEqual(['', 'dezvol- t', 'are']);
    expect(matchRange('intercomuni- tare', 'intercomunitare')).toEqual([0, 17]);
  });
});
