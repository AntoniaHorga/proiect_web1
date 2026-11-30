// JSON answers of the data API (C-001..C-003): bigint amounts in bani become strings (D-019).
export function jsonResponse(body: unknown, status = 200): Response {
  const text = JSON.stringify(body, (_key, value) => (typeof value === 'bigint' ? value.toString() : value));
  return new Response(text, { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

export const invalidParameter = (parametru: string) => jsonResponse({ error: 'parametru_invalid', parametru }, 400);
export const yearNotPublished = () => jsonResponse({ error: 'an_nepublicat' }, 404);

/**
 * Wraps a Route Handler so an unexpected error (database down, a failing query) still answers
 * JSON: 500 `{ error: "eroare_interna" }`, with the details only in the server log.
 */
export function withJsonErrors<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      console.error(error);
      return jsonResponse({ error: 'eroare_interna' }, 500);
    }
  };
}

/** C-004 / C-005: the selected node is not in the year. */
export const levelNotFound = () => jsonResponse({ error: 'nivel_inexistent' }, 404);
