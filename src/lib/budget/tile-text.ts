// DESIGN.md contrast ≥ 4.5:1 for the label on a coloured tile or panel header, decided on the
// server so it holds before any script runs (review of PR #11, finding 3). For each fill token
// and theme: white (--color-white) or the dark text token (--fg-default in light, --bg-app in
// dark). tests/unit/tile-text.test.ts checks this table against the values in globals.css.
type Text = 'white' | 'dark';

export const TILE_TEXT: Record<string, { light: Text; dark: Text }> = {
  '--domain-drumuri': { light: 'white', dark: 'white' },
  '--domain-apa': { light: 'dark', dark: 'dark' },
  '--domain-iluminat': { light: 'dark', dark: 'dark' },
  '--domain-educatie': { light: 'white', dark: 'white' },
  '--domain-social': { light: 'white', dark: 'white' },
  '--domain-administratie': { light: 'white', dark: 'white' },
  '--domain-agricultura': { light: 'dark', dark: 'dark' },
  '--dual-operating': { light: 'white', dark: 'dark' },
  '--dual-investment': { light: 'white', dark: 'dark' },
  '--fg-subtle': { light: 'white', dark: 'dark' },
};

/** CSS custom properties for the classes `text-(--on-light) dark:text-(--on-dark)`. */
export function tileTextStyle(fillToken: string): { '--on-light': string; '--on-dark': string } {
  const t = TILE_TEXT[fillToken] ?? { light: 'white', dark: 'white' };
  return {
    '--on-light': t.light === 'white' ? 'var(--color-white)' : 'var(--fg-default)',
    '--on-dark': t.dark === 'white' ? 'var(--color-white)' : 'var(--bg-app)',
  };
}
