import { parsePart } from '../engine/parsePart';
import type { StockRecord } from '../engine/types';

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB defensive cap

export interface SheetImportResult {
  records: StockRecord[];
  format: 'XLSX' | 'CSV' | 'TSV' | 'TEXT';
  skippedBannerRows: number;
  warnings: string[];
}

/**
 * RFC-4180 aware CSV / TSV / semicolon delimiter parser.
 */
export function parseDelimitedText(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return [];

  const sampleLine = lines.slice(0, 5).reduce((best, cur) => {
    const score = (s: string) => (s.match(/[\t,;]/g) ?? []).length;
    return score(cur) > score(best) ? cur : best;
  }, lines[0]);

  const tabCount = (sampleLine.match(/\t/g) ?? []).length;
  const semiCount = (sampleLine.match(/;/g) ?? []).length;
  const commaCount = (sampleLine.match(/,/g) ?? []).length;
  const delim = tabCount > 0 && tabCount >= commaCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

/**
 * Inflate raw deflate stream using Web Platform DecompressionStream.
 * Writes and reads concurrently to prevent backpressure deadlocks in browsers.
 */
async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(
      'This browser does not support native DecompressionStream. Please save your Excel file as CSV and upload.',
    );
  }
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const safeCopy = new Uint8Array(compressed.byteLength);
  safeCopy.set(compressed);

  const writePromise = (async () => {
    await writer.write(safeCopy);
    await writer.close();
  })();

  const readPromise = (async () => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
        if (total > 12 * 1024 * 1024) {
          throw new Error('Decompressed XML exceeds safety cap (12 MB).');
        }
      }
    }
    const result = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return result;
  })();

  const [, result] = await Promise.all([writePromise, readPromise]);
  return result;
}

async function extractZipEntries(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid .xlsx archive (ZIP directory not found).');
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const entries = new Map<string, Uint8Array>();

  for (let i = 0; i < cdEntries; i++) {
    if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const fileNameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const rawName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + fileNameLen));
    const normalizedName = rawName.replace(/^\/+/, '').toLowerCase();
    cdOffset += 46 + fileNameLen + extraLen + commentLen;

    if (
      normalizedName === 'xl/sharedstrings.xml' ||
      normalizedName.startsWith('xl/worksheets/sheet')
    ) {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const rawData = bytes.subarray(dataStart, dataStart + compressedSize);

      if (compressionMethod === 0) {
        entries.set(normalizedName, rawData);
      } else if (compressionMethod === 8) {
        entries.set(normalizedName, await inflateRaw(rawData));
      }
    }
  }
  return entries;
}

function colLettersToIndex(ref: string): number {
  const letters = ref.replace(/[0-9]/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function getElements(root: Document | Element, localName: string): Element[] {
  const nsList = root.getElementsByTagNameNS?.('*', localName);
  if (nsList && nsList.length > 0) return Array.from(nsList);
  return Array.from(root.getElementsByTagName(localName));
}

function excelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 30000 || serial > 70000) return null;
  // Excel epoch: 1899-12-30 (accounting for Excel's 1900 leap-year bug)
  const utcMs = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000;
  return new Date(utcMs).toISOString().slice(0, 10);
}

export async function parseXlsxArrayBuffer(buffer: ArrayBuffer): Promise<string[][]> {
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds 2 MB limit.');
  }
  const entries = await extractZipEntries(buffer);
  const decoder = new TextDecoder('utf-8');
  const parser = new DOMParser();

  const sharedStrings: string[] = [];
  const ssBytes = entries.get('xl/sharedstrings.xml');
  if (ssBytes) {
    const ssDoc = parser.parseFromString(decoder.decode(ssBytes), 'application/xml');
    const siNodes = getElements(ssDoc, 'si');
    for (const si of siNodes) {
      const tNodes = getElements(si, 't');
      sharedStrings.push(tNodes.map((n) => n.textContent ?? '').join(''));
    }
  }

  const sheetKey = Array.from(entries.keys())
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort()[0];
  if (!sheetKey) {
    throw new Error('No worksheet found inside .xlsx file.');
  }

  const sheetXml = decoder.decode(entries.get(sheetKey)!);
  const sheetDoc = parser.parseFromString(sheetXml, 'application/xml');
  const rowNodes = getElements(sheetDoc, 'row');
  const rows: string[][] = [];

  for (const rowNode of rowNodes) {
    const cellNodes = getElements(rowNode, 'c');
    const rowArr: string[] = [];
    for (const cNode of cellNodes) {
      const ref = cNode.getAttribute('r') ?? '';
      const colIdx = ref ? colLettersToIndex(ref) : rowArr.length;
      const cellType = cNode.getAttribute('t');
      let value = '';

      if (cellType === 's') {
        const vText = getElements(cNode, 'v')[0]?.textContent ?? '';
        const ssIdx = parseInt(vText, 10);
        value = Number.isFinite(ssIdx) ? (sharedStrings[ssIdx] ?? '') : '';
      } else if (cellType === 'inlineStr') {
        const tNodes = getElements(cNode, 't');
        value = tNodes.map((n) => n.textContent ?? '').join('');
      } else if (cellType === 'str' || cellType === 'e') {
        value = getElements(cNode, 'v')[0]?.textContent ?? '';
      } else if (cellType === 'b') {
        const bVal = getElements(cNode, 'v')[0]?.textContent ?? '';
        value = bVal === '1' ? 'TRUE' : 'FALSE';
      } else {
        value = getElements(cNode, 'v')[0]?.textContent ?? '';
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = value.trim();
    }
    if (rowArr.some((cell) => cell.length > 0)) {
      rows.push(rowArr);
    }
  }

  return rows;
}

export function rowsToStockRecords(
  rawRows: string[][],
  holderId: string,
  format: SheetImportResult['format'],
): SheetImportResult {
  const warnings: string[] = [];
  if (!rawRows.length) {
    return { records: [], format, skippedBannerRows: 0, warnings: ['No readable rows found.'] };
  }

  const HEADER_REGEX =
    /item|part|particular|desc|material|bearing|spare|name|code|sku|qty|quantity|stock|nos|bin|rack|loc|date|checked|price|rate|mrp/i;
  let headerRowIdx = -1;

  for (let i = 0; i < Math.min(15, rawRows.length); i++) {
    const nonEmpty = rawRows[i].filter((c) => c.trim().length > 0);
    const headerHits = nonEmpty.filter((c) => HEADER_REGEX.test(c)).length;
    if (headerHits >= 2 || (nonEmpty.length === 1 && headerHits === 1 && i === 0)) {
      headerRowIdx = i;
      break;
    }
  }

  let skippedBannerRows = 0;
  let dataRows = rawRows;
  let partCol = 0;
  let qtyCol = -1;
  let binCol = -1;
  let dateCol = -1;
  let priceCol = -1;

  if (headerRowIdx >= 0) {
    skippedBannerRows = headerRowIdx;
    const headers = rawRows[headerRowIdx].map((h) => h.toLowerCase());
    partCol = headers.findIndex((h) =>
      /item|part|particular|desc|material|spare|name|code|sku/.test(h),
    );
    if (partCol < 0) partCol = 0;
    qtyCol = headers.findIndex(
      (h, idx) => idx !== partCol && /qty|quantity|stock|nos|bal|count/.test(h),
    );
    binCol = headers.findIndex(
      (h, idx) => idx !== partCol && /bin|rack|loc|shelf|store/.test(h),
    );
    dateCol = headers.findIndex(
      (h, idx) => idx !== partCol && /date|check|confirm|updated/.test(h),
    );
    priceCol = headers.findIndex(
      (h, idx) => idx !== partCol && /price|rate|mrp|cost|value/.test(h),
    );
    dataRows = rawRows.slice(headerRowIdx + 1);
  } else {
    const first = rawRows[0] ?? [];
    qtyCol = first.findIndex(
      (_, col) =>
        col !== partCol &&
        rawRows.every((r) => !r[col] || /^\d+(\.\d+)?$/.test(r[col].trim())),
    );
  }

  if (skippedBannerRows > 0) {
    warnings.push(
      `Auto-skipped ${skippedBannerRows} factory title/banner row${skippedBannerRows > 1 ? 's' : ''} above the table header.`,
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const records: StockRecord[] = [];
  const batchId = Date.now().toString(36);

  dataRows.forEach((row, idx) => {
    const rawText = (row[partCol] ?? '').trim();
    if (!rawText) return;
    const qtyRaw = qtyCol >= 0 ? (row[qtyCol] ?? '').trim() : '';
    const parsedQty = qtyRaw ? parseInt(qtyRaw, 10) : NaN;
    const binLocation = binCol >= 0 && row[binCol] ? row[binCol].trim() : `Row-${idx + 1}`;

    const rawDate = dateCol >= 0 && row[dateCol] ? row[dateCol].trim() : '';
    let lastConfirmed = todayIso;
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      lastConfirmed = rawDate;
    } else if (/^\d{5}(\.\d+)?$/.test(rawDate)) {
      lastConfirmed = excelSerialToIso(parseFloat(rawDate)) ?? todayIso;
    }

    const priceRaw = priceCol >= 0 ? (row[priceCol] ?? '').replace(/[^0-9.]/g, '') : '';
    const parsedPrice = priceRaw ? parseFloat(priceRaw) : NaN;

    records.push({
      id: `${holderId}-imp-${batchId}-${idx}`,
      holderId,
      rawText,
      parsed: parsePart(rawText),
      quantity: Number.isFinite(parsedQty) ? parsedQty : null,
      binLocation,
      lastConfirmed,
      unitPriceInr: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null,
      source: 'UPLOADED',
      pingStatus: 'IDLE',
    });
  });

  return { records, format, skippedBannerRows, warnings };
}

export async function importUploadedFile(file: File, holderId: string): Promise<SheetImportResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File exceeds 2 MB safety limit.');
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    const buf = await file.arrayBuffer();
    const rows = await parseXlsxArrayBuffer(buf);
    return rowsToStockRecords(rows, holderId, 'XLSX');
  }
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const rows = parseDelimitedText(text);
    const fmt = lower.endsWith('.tsv') ? 'TSV' : 'CSV';
    return rowsToStockRecords(rows, holderId, fmt);
  }
  throw new Error(
    'Unsupported file type. Upload .xlsx, .csv, .tsv, or paste rows directly from Excel.',
  );
}
