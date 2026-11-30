// JSON answers of the data API (C-001..C-003): bigint amounts in bani become strings (D-019).
export function jsonResponse(body: unknown, status = 200): Response {
  const text = JSON.stringify(body, (_key, value) => (typeof value === 'bigint' ? value.toString() : value));
  return new Response(text, { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

export const invalidParameter = (parametru: string) => jsonResponse({ error: 'parametru_invalid', parametru }, 400);
export const yearNotPublished = () => jsonResponse({ error: 'an_nepublicat' }, 404);
