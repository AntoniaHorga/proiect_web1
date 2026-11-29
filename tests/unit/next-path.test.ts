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

  it('refuses control characters that browsers strip (tab, LF, CR → //evil.example)', () => {
    for (const bad of ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\t\t/evil.example', '/admin\u0000', '/x\u007f']) {
      expect(safeNextPath(bad)).toBe('/');
    }
  });

  it('never resolves to another origin', () => {
    for (const next of ['/admin', '/\t/evil.example', '/%2F/evil.example', '/./admin']) {
      expect(new URL(safeNextPath(next), 'http://localhost').origin).toBe('http://localhost');
    }
  });
});
