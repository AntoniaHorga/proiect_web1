// D-024 for XLSX (review of PR #14): the declared range (<dimension>) is written by the file's
// author, and SheetJS builds every cell of the sheet XML before that range can be checked. This
// counts the cells of every worksheet while inflating it, straight from the ZIP directory, and stops
// at maxRows × maxColumns, so a small file with millions of cells is refused before XLSX.read.
// Q-013 (user, 2026-12-01): every part together inflates to at most 20 MB, checked from the ZIP
// directory and again while inflating (the directory can lie). Every part, not only the XML ones:
// SheetJS inflates them all. Server only (node:zlib).
import { createInflateRaw } from 'node:zlib';
import { MAX_UNZIPPED_BYTES, UPLOAD_LIMITS, UploadLimitError, type UploadLimits } from './parse';

export { MAX_UNZIPPED_BYTES };

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
/** A cell element, with or without a namespace prefix: <c>, <c r="A1">, <x:c/>; not <col>, <cfRule>. */
const CELL = /<(?:[A-Za-z_][\w.-]*:)?c[\s/>]/g;

interface Entry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
}

function notXlsx(): UploadLimitError {
  return new UploadLimitError('not_xlsx', 'the ZIP directory of the workbook cannot be read');
}

function entries(data: Uint8Array): Entry[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  // The end-of-central-directory record is in the last 22 + 65535 bytes (its comment is at most 65535).
  let eocd = -1;
  for (let i = data.byteLength - 22; i >= Math.max(0, data.byteLength - 22 - 65535); i--) {
    if (view.getUint32(i, true) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw notXlsx();
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const list: Entry[] = [];
  for (let n = 0; n < count; n++) {
    if (p + 46 > data.byteLength || view.getUint32(p, true) !== CENTRAL) throw notXlsx();
    const nameLength = view.getUint16(p + 28, true);
    list.push({
      method: view.getUint16(p + 10, true),
      compressedSize: view.getUint32(p + 20, true),
      size: view.getUint32(p + 24, true),
      localOffset: view.getUint32(p + 42, true),
      name: decoder.decode(data.subarray(p + 46, p + 46 + nameLength)),
    });
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return list;
}

function compressedBytes(data: Uint8Array, e: Entry): Uint8Array {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const p = e.localOffset;
  if (p + 30 > data.byteLength || view.getUint32(p, true) !== LOCAL) throw notXlsx();
  const start = p + 30 + view.getUint16(p + 26, true) + view.getUint16(p + 28, true);
  if (start + e.compressedSize > data.byteLength) throw notXlsx();
  return data.subarray(start, start + e.compressedSize);
}

/** Counts cells in a stream of XML text; `tail` keeps a tag cut between two chunks. */
function cellCounter(max: number) {
  let count = 0;
  let tail = '';
  const decoder = new TextDecoder();
  return (chunk: Uint8Array): boolean => {
    const text = tail + decoder.decode(chunk, { stream: true });
    const cut = text.lastIndexOf('<');
    const whole = cut > text.length - 64 && cut >= 0 ? text.slice(0, cut) : text;
    tail = text.slice(whole.length);
    count += whole.match(CELL)?.length ?? 0;
    return count > max;
  };
}

function tooLarge(): UploadLimitError {
  return new UploadLimitError('too_large_unzipped', `the workbook parts inflate to more than ${MAX_UNZIPPED_BYTES} bytes`);
}

/** Feeds the inflated bytes of one part to `take`; stops (resolves true) when `take` returns true. */
function inflateEntry(bytes: Uint8Array, method: number, take: (chunk: Uint8Array) => boolean): Promise<boolean> {
  if (method === 0) return Promise.resolve(take(bytes) || take(new Uint8Array()));
  if (method !== 8) return Promise.reject(notXlsx());
  return new Promise((resolve, reject) => {
    const inflate = createInflateRaw();
    let done = false;
    inflate.on('data', (chunk: Buffer) => {
      if (!done && take(chunk)) {
        done = true;
        inflate.destroy();
        resolve(true);
      }
    });
    inflate.on('end', () => {
      if (!done) resolve(take(new Uint8Array()));
    });
    inflate.on('error', () => {
      if (!done) reject(notXlsx());
    });
    inflate.end(bytes);
  });
}

/**
 * Refuses an XLSX whose parts inflate to more than MAX_UNZIPPED_BYTES in total (Q-013), or with more
 * than maxRows × maxColumns cells in its worksheets, in total (D-024).
 */
export async function checkXlsxCells(data: Uint8Array, limits: UploadLimits = UPLOAD_LIMITS): Promise<void> {
  const list = entries(data);
  if (list.reduce((sum, e) => sum + e.size, 0) > MAX_UNZIPPED_BYTES) throw tooLarge();
  const max = limits.maxRows * limits.maxColumns;
  const cells = cellCounter(max);
  let inflated = 0;
  for (const e of list) {
    const sheet = /^xl\/worksheets\/[^/]+\.xml$/.test(e.name);
    let reason: 'size' | 'cells' | null = null;
    await inflateEntry(compressedBytes(data, e), e.method, (chunk) => {
      inflated += chunk.byteLength;
      if (inflated > MAX_UNZIPPED_BYTES) reason = 'size';
      else if (sheet && cells(chunk)) reason = 'cells';
      return reason !== null;
    });
    if (reason === 'size') throw tooLarge();
    if (reason === 'cells') throw new UploadLimitError('too_many_cells', `the worksheets hold more than ${max} cells`);
  }
}
