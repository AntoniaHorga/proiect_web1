// C-008: GET /api/comparatii/csv?axa=… — the comparison by axis as CSV, in lei (D-028). Same `axa`
// as C-003; a `unitate` is refused, because a per-capita amount is not whole lei (D-021).
import { getComparison } from '../../../../db/budget-queries';
import { comparisonCsv, comparisonCsvFileName } from '../../../../lib/budget/csv';
import { readAxis } from '../../../../lib/budget/view-params';
import { getDb } from '../../../../server/db';
import { invalidParameter, withJsonErrors } from '../../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const params = new URL(request.url).searchParams;
  const axis = readAxis(params.get('axa'));
  if (!axis.ok) return invalidParameter('axa');
  if (params.has('unitate')) return invalidParameter('unitate');
  const comparison = await getComparison(getDb(), axis.value, 'lei');
  if (comparison === 'populatie_lipsa') throw new Error('unreachable: lei needs no population');
  return new Response(comparisonCsv(comparison), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${comparisonCsvFileName(axis.value)}"` },
  });
});
