import { describe, expect, it } from 'vitest';
import { safeNextPath } from '../../src/lib/auth/next-path';

describe('safeNextPath (no open redirect after login)', () => {
  it('keeps a path on this site', () => {
    expect(safeNextPath('/admin')).toBe('/admin');
    expect(safeNextPath('/explorator?an=2025&cod=70.02')).toBe('/explorator?an=2025&cod=70.02');
  });

  it('falls back to / for anything else', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'admin', '', null, undefined]) {
      expect(safeNextPath(bad)).toBe('/');
    }
  });
});
