// DESIGN.md guardrail (text contrast ≥ 4.5:1) on the primary buttons: white text on
// --brand-primary-fixed, and on hover --brand-primary-hover, which is a light blue in the dark
// theme, so the text turns --bg-app there (user, 2026-12-01: white was hard to read on hover).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../src/lib/budget/contrast';

const css = readFileSync(new URL('../../src/app/globals.css', import.meta.url), 'utf8');
const block = (start: string) => css.slice(css.indexOf(start), css.indexOf('}', css.indexOf(start)));
const light = block(':root {');
const dark = block('html.dark {');
const value = (name: string, theme: 'light' | 'dark') => {
  const re = new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`);
  return ((theme === 'dark' ? re.exec(dark) : null) ?? re.exec(light))![1]!;
};

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.tsx') ? [path] : [];
  });
}

describe('primary buttons', () => {
  it('white on --brand-primary-fixed, both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      expect(contrastRatio(value('--brand-primary-fixed', theme), value('--color-white', theme))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('on hover: white in light, --bg-app in dark, on --brand-primary-hover', () => {
    expect(contrastRatio(value('--brand-primary-hover', 'light'), value('--color-white', 'light'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(value('--brand-primary-hover', 'dark'), value('--bg-app', 'dark'))).toBeGreaterThanOrEqual(4.5);
    // The reason for the dark rule: white fails there.
    expect(contrastRatio(value('--brand-primary-hover', 'dark'), value('--color-white', 'dark'))).toBeLessThan(4.5);
  });

  it('every class list with white text and that hover darkens the text in the dark theme', () => {
    const offenders: string[] = [];
    for (const file of sources('src')) {
      for (const [, classes] of readFileSync(file, 'utf8').matchAll(/["'`]([^"'`]*hover:bg-brand-primary-hover[^"'`]*)["'`]/g)) {
        if (/\btext-white\b/.test(classes!) && !classes!.includes('dark:hover:text-bg-app')) offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('current header link (aria-current="page", D-026 plan)', () => {
  it('white text ≥ 4.5:1 and the gold underline ≥ 3:1 on --brand-primary-fixed-active, both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      const bg = value('--brand-primary-fixed-active', theme);
      expect(contrastRatio(bg, value('--color-white', theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(bg, value('--brand-gold-fixed', theme))).toBeGreaterThanOrEqual(3);
    }
  });
});
