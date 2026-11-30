// C-004: GET /api/explorator?an=2025&view=functional&domeniu=…&cod=… — one level of the
// explorer (DS-002, Q-006), docs/API.md.
import { getExplorer } from '../../../db/explorer-queries';
import { readExplorerParams } from '../../../lib/budget/view-params';
import { getDb } from '../../../server/db';
import { invalidParameter, jsonResponse, levelNotFound, withJsonErrors, yearNotPublished } from '../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const params = new URL(request.url).searchParams;
  const read = readExplorerParams((name) => params.get(name));
  if (!read.ok) return invalidParameter(read.parametru);
  const explorer = await getExplorer(getDb(), read.value);
  if (explorer === 'an_nepublicat') return yearNotPublished();
  if (explorer === 'nivel_inexistent') return levelNotFound();
  return jsonResponse(explorer);
});
