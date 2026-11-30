// DS-003: the part of a line name that matched the query, found the way the SQL matches it
// (case and Romanian diacritics ignored, D-021).
import { describe, expect, it } from 'vitest';
import { matchRange } from '../../src/lib/budget/search';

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
