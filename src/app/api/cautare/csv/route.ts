// C-007: GET /api/cautare/csv?q=… — every search result of every published year as CSV (D-028).
// Same parameter and errors as C-006.
import { searchLines } from '../../../../db/explorer-queries';
import { searchCsv, searchCsvFileName } from '../../../../lib/budget/csv';
import { readQuery } from '../../../../lib/budget/view-params';
import { getDb } from '../../../../server/db';
import { invalidParameter, withJsonErrors } from '../../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const q = readQuery(new URL(request.url).searchParams.get('q'));
  if (!q.ok || q.value === null) return invalidParameter('q');
  const search = await searchLines(getDb(), q.value, { limit: null });
  return new Response(searchCsv(search.ani), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${searchCsvFileName(q.value)}"` },
  });
});
