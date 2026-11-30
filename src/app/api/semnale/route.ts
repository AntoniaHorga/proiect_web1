// C-002: GET /api/semnale?an=2025 — automatic signals per subchapter (D-010, D-019; docs/API.md).
import { getSignals } from '../../../db/budget-queries';
import { readYear } from '../../../lib/budget/view-params';
import { getDb } from '../../../server/db';
import { invalidParameter, jsonResponse, withJsonErrors, yearNotPublished } from '../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const year = readYear(new URL(request.url).searchParams.get('an'));
  if (!year.ok) return invalidParameter('an');
  const signals = await getSignals(getDb(), year.value);
  return signals ? jsonResponse(signals) : yearNotPublished();
});
