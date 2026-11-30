// C-005: GET /api/explorator/csv?… — the detail lines under the explorer's current node as CSV
// (Q-004, D-014, D-021). Same parameters and errors as C-004.
import { getExplorerLines } from '../../../../db/explorer-queries';
import { csvFileName, explorerCsv } from '../../../../lib/budget/csv';
import { readExplorerParams } from '../../../../lib/budget/view-params';
import { getDb } from '../../../../server/db';
import { invalidParameter, levelNotFound, withJsonErrors, yearNotPublished } from '../../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const params = new URL(request.url).searchParams;
  const read = readExplorerParams((name) => params.get(name));
  if (!read.ok) return invalidParameter(read.parametru);
  const result = await getExplorerLines(getDb(), read.value);
  if (result === 'an_nepublicat') return yearNotPublished();
  if (result === 'nivel_inexistent') return levelNotFound();
  const name = csvFileName({ ...read.value, an: result.an });
  return new Response(explorerCsv(result.linii), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"` },
  });
});
