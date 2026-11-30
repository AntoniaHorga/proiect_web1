// Review of PR #11, finding 3: the text colour on a tile or the panel header is chosen on the
// server (before any script runs) and must meet the DESIGN.md 4.5:1 guardrail in both themes.
// The table in src/lib/budget/tile-text.ts is checked here against the token values in globals.css.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio, readableTextColor } from '../../src/lib/budget/contrast';
import { TILE_TEXT, tileTextStyle } from '../../src/lib/budget/tile-text';

const css = readFileSync(new URL('../../src/app/globals.css', import.meta.url), 'utf8');
const block = (start: string) => css.slice(css.indexOf(start), css.indexOf('}', css.indexOf(start)));
const light = block(':root {');
const dark = block('html.dark {'); // D-022: dark tokens under html.dark
const value = (name: string, theme: 'light' | 'dark') => {
  const re = new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`);
  return ((theme === 'dark' ? re.exec(dark) : null) ?? re.exec(light))![1]!;
};

describe('TILE_TEXT', () => {
  for (const [token, choice] of Object.entries(TILE_TEXT)) {
    for (const theme of ['light', 'dark'] as const) {
      it(`${token} in ${theme}: the better of white and the dark text token, at least 4.5:1`, () => {
        const fill = value(token, theme);
        const white = value('--color-white', theme);
        const darkText = theme === 'light' ? value('--fg-default', 'light') : value('--bg-app', 'dark');
        const best = readableTextColor(fill, white, darkText) === white ? 'white' : 'dark';
        expect(choice[theme]).toBe(best);
        expect(contrastRatio(fill, best === 'white' ? white : darkText)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it('gives token references only (no raw colours) for both themes', () => {
    expect(tileTextStyle('--domain-iluminat')).toEqual({ '--on-light': 'var(--fg-default)', '--on-dark': 'var(--bg-app)' });
    expect(tileTextStyle('--domain-educatie')).toEqual({ '--on-light': 'var(--color-white)', '--on-dark': 'var(--color-white)' });
  });
});
