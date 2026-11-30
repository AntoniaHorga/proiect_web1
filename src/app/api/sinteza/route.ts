// C-001: GET /api/sinteza?an=2025 — the yearly summary of DS-001 (docs/API.md).
import { getSummary } from '../../../db/budget-queries';
import { readYear } from '../../../lib/budget/view-params';
import { getDb } from '../../../server/db';
import { invalidParameter, jsonResponse, withJsonErrors, yearNotPublished } from '../../../server/json';

export const dynamic = 'force-dynamic';

export const GET = withJsonErrors(async (request: Request): Promise<Response> => {
  const year = readYear(new URL(request.url).searchParams.get('an'));
  if (!year.ok) return invalidParameter('an');
  const summary = await getSummary(getDb(), year.value);
  return summary ? jsonResponse(summary) : yearNotPublished();
});
