// Review of PR #8, finding 5: a failing query still answers JSON (docs/API.md).
import { describe, expect, it, vi } from 'vitest';
import { jsonResponse, withJsonErrors } from '../../src/server/json';

describe('withJsonErrors', () => {
  it('passes the handler answer through', async () => {
    const res = await withJsonErrors(async () => jsonResponse({ ok: 1n }))();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: '1' });
  });

  it('turns a thrown error into a 500 JSON body without server details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await withJsonErrors(async () => {
      throw new Error('connection terminated: secret host');
    })();
    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toContain('application/json');
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ error: 'eroare_interna' });
    expect(text).not.toContain('secret');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
