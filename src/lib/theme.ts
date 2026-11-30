// D-022: light by default; the "tema" cookie holds the visitor's choice. Only "dark" gives dark.
export type Theme = 'light' | 'dark';

export const THEME_COOKIE = 'tema';

export function readTheme(value: string | undefined): Theme {
  return value === 'dark' ? 'dark' : 'light';
}
