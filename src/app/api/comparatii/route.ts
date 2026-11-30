// C-003: GET /api/comparatii?axa=domeniu&unitate=lei — year-over-year comparison (docs/API.md).
import { getComparison } from '../../../db/budget-queries';
import { readAxis, readUnit } from '../../../lib/budget/view-params';
import { getDb } from '../../../server/db';
import { invalidParameter, jsonResponse, withJsonErrors } from '../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const params = new URL(request.url).searchParams;
  const axis = readAxis(params.get('axa'));
  if (!axis.ok) return invalidParameter('axa');
  const unit = readUnit(params.get('unitate'));
  if (!unit.ok) return invalidParameter('unitate');
  const comparison = await getComparison(getDb(), axis.value, unit.value);
  return comparison === 'populatie_lipsa' ? jsonResponse({ error: 'populatie_lipsa' }, 400) : jsonResponse(comparison);
});
