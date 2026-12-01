// D-016, D-026: GET /audit/<an>/<cheltuieli|venituri> streams the original of the published batch
// of that kind and year through FileStorageService, as stored (XLSX, or the original CSV of a
// CSV upload). Anything else is a 404: an unpublished batch has no URL here (PATTERN-004).
import { readPublishedOriginal, type BatchKind } from '../../../../../db/audit-queries';
import { getDb } from '../../../../../server/db';
import { getFileStorage } from '../../../../../server/file-storage';

export const dynamic = 'force-dynamic';

const KIND: Record<string, BatchKind> = { cheltuieli: 'expense', venituri: 'revenue' };

/** RFC 6266: an ASCII fallback name and the exact name in UTF-8. */
function attachment(filename: string): string {
  const ascii = filename.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]|["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

const notFound = () => new Response('Fișierul nu există.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export async function GET(_request: Request, { params }: { params: Promise<{ an: string; tip: string }> }) {
  const { an, tip } = await params;
  // Own keys only: `constructor`, `toString`… are not kinds (review #19).
  const kind = Object.hasOwn(KIND, tip) ? KIND[tip] : undefined;
  if (!/^\d{4}$/.test(an) || !kind) return notFound();
  const file = await readPublishedOriginal(getDb(), getFileStorage(), Number(an), kind);
  if (!file) return notFound();
  return new Response(Buffer.from(file.data), {
    headers: {
      'content-type': file.contentType,
      'content-disposition': attachment(file.filename),
      'content-length': String(file.data.byteLength),
      'cache-control': 'no-store',
    },
  });
}
