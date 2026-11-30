// D-022: the theme comes from the "tema" cookie; only "dark" gives dark, anything else is light.
import { describe, expect, it } from 'vitest';
import { readTheme } from '../../src/lib/theme';

describe('readTheme (D-022)', () => {
  it('is light by default and dark only for the exact value "dark"', () => {
    expect(readTheme(undefined)).toBe('light');
    expect(readTheme('light')).toBe('light');
    expect(readTheme('dark')).toBe('dark');
    for (const bad of ['', 'DARK', 'dark ', 'system', '<script>']) expect(readTheme(bad), bad).toBe('light');
  });
});
