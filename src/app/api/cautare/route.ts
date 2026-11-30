// C-006: GET /api/cautare?q=… — line names that contain the query, per published year
// (DS-003, D-021), docs/API.md.
import { searchLines } from '../../../db/explorer-queries';
import { readQuery } from '../../../lib/budget/view-params';
import { getDb } from '../../../server/db';
import { invalidParameter, jsonResponse, withJsonErrors } from '../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const q = readQuery(new URL(request.url).searchParams.get('q'));
  if (!q.ok || q.value === null) return invalidParameter('q');
  return jsonResponse(await searchLines(getDb(), q.value));
});
