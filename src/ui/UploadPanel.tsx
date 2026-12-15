import { useState, type ChangeEvent, type DragEvent } from 'react';
import type { StockRecord } from '../engine/types';
import {
  importUploadedFile,
  parseDelimitedText,
  parseXlsxArrayBuffer,
  rowsToStockRecords,
} from '../upload/spreadsheet';

interface UploadPanelProps {
  uploadedRecords: StockRecord[];
  onReplaceUploaded: (records: StockRecord[]) => void;
  onEditRecordText: (recordId: string, newRawText: string) => void;
}

const PASTE_PLACEHOLDER = [
  'Item, Qty, Bin',
  '6205 2rs skf c3, 4, R1-A4',
  'Fenner B-54 V belt, 6, R2-C1',
  'Autonics PR12-2DN, 2, E-05',
].join('\n');

export function UploadPanel({
  uploadedRecords,
  onReplaceUploaded,
  onEditRecordText,
}: UploadPanelProps) {
  const [pasteText, setPasteText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const handleFile = async (file: File) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await importUploadedFile(file, 'h-you');
      if (!res.records.length) {
        setErrorMsg('No stock rows detected in this file.');
        return;
      }
      onReplaceUploaded(res.records);
      const warnSuffix = res.warnings.length ? ` (${res.warnings.join(' ')})` : '';
      setStatusMsg(
        `Parsed ${res.records.length} rows from ${file.name} [${res.format}, 100% client-side]${warnSuffix}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to read spreadsheet.');
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void handleFile(f);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void handleFile(f);
  };

  const handlePasteImport = () => {
    setErrorMsg('');
    setStatusMsg('');
    const rows = parseDelimitedText(pasteText);
    const res = rowsToStockRecords(rows, 'h-you', 'TEXT');
    if (!res.records.length) {
      setErrorMsg('No readable rows found in pasted text.');
      return;
    }
    onReplaceUploaded(res.records);
    setPasteText('');
    setStatusMsg(`Imported ${res.records.length} pasted rows into "Your Uploaded Store".`);
  };

  const handleLoadSampleXlsx = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setLoadingSample(true);
    try {
      const response = await fetch('/samples/hingna_messy_register.xlsx');
      if (!response.ok) throw new Error('Could not fetch sample .xlsx file.');
      const buf = await response.arrayBuffer();
      const rows = await parseXlsxArrayBuffer(buf);
      const res = rowsToStockRecords(rows, 'h-you', 'XLSX');
      onReplaceUploaded(res.records);
      setStatusMsg(
        `Loaded real Hingna MIDC .xlsx workbook (${res.records.length} rows parsed natively in browser; auto-skipped ${res.skippedBannerRows} title rows).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load sample workbook.');
    } finally {
      setLoadingSample(false);
    }
  };

  const highCount = uploadedRecords.filter((r) => r.parsed.confidence === 'HIGH').length;
  const reviewCount = uploadedRecords.filter((r) => r.parsed.confidence === 'REVIEW_NEEDED').length;
  const unparsedCount = uploadedRecords.filter((r) => r.parsed.confidence === 'UNPARSED').length;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="step-kicker">IMPERFECT DATA INTAKE · ZERO SERVER UPLOAD</span>
          <h2>Messy Factory Excel (.xlsx / .csv) Normalizer</h2>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={loadingSample}
            onClick={() => void handleLoadSampleXlsx()}
          >
            {loadingSample ? 'Parsing .xlsx…' : '1-Click Test: Load Hingna MIDC .xlsx'}
          </button>
          <a className="btn btn-outline" href="/samples/hingna_messy_register.xlsx" download>
            Download Sample .xlsx
          </a>
          <a className="btn btn-ghost" href="/samples/hingna_messy_register.csv" download>
            Download .csv
          </a>
        </div>
      </div>

      <p className="muted">
        Upload any ugly Excel register (<code>.xlsx</code>, <code>.csv</code>, <code>.tsv</code>) or paste rows straight from Excel. Our zero-dependency native browser parser skips decorative factory header banners, extracts ISO bearings, V-belts, and proximity sensors, and flags anything ambiguous for 1-click inline editing. <strong>Files never leave your browser.</strong>
      </p>

      <div
        className={`dropzone ${isDragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <p className="dropzone-title">Drag &amp; drop a factory .xlsx or .csv stock register here</p>
        <p className="muted">Max 2 MB · Native browser ZIP/XML reader (zero SheetJS CVE risk)</p>
        <label className="btn btn-outline" style={{ display: 'inline-block', marginTop: 8 }}>
          Choose .xlsx / .csv File
          <input
            type="file"
            accept=".xlsx,.csv,.tsv,.txt"
            onChange={handleFileInput}
            style={{ display: 'none' }}
          />
        </label>
      </div>

      <div className="paste-box">
        <label htmlFor="paste-area" className="field-label">
          Or copy-paste rows directly from Excel / Google Sheets / WhatsApp:
        </label>
        <textarea
          id="paste-area"
          rows={3}
          placeholder={PASTE_PLACEHOLDER}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
        />
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!pasteText.trim()}
            onClick={handlePasteImport}
          >
            Parse Pasted Rows
          </button>
          {uploadedRecords.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                onReplaceUploaded([]);
                setStatusMsg('Cleared uploaded store rows.');
              }}
            >
              Clear Uploaded Rows
            </button>
          )}
        </div>
      </div>

      {statusMsg && <div className="fresh-banner">{statusMsg}</div>}
      {errorMsg && <div className="error-banner">{errorMsg}</div>}

      {uploadedRecords.length > 0 && (
        <div className="parsed-preview">
          <div className="preview-summary">
            <span className="badge tier-exact">{highCount} High Confidence</span>
            <span className="badge tier-verify">{reviewCount} Review Needed</span>
            <span className="badge tier-blocked">{unparsedCount} Unparsed (Manual Fix)</span>
            <span className="muted">
              Edit any raw text cell below — the deterministic engine re-parses instantaneously.
            </span>
          </div>

          <div className="table-scroll">
            <table className="spec-table">
              <thead>
                <tr>
                  <th>Raw Storekeeper Entry (Editable)</th>
                  <th>Family</th>
                  <th>Extracted Engineering Specs</th>
                  <th>Qty / Bin</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {uploadedRecords.map((rec) => {
                  const p = rec.parsed;
                  let specText = 'Unrecognized — edit to add 6xxx / belt / sensor spec';
                  if (p.specs.family === 'BEARING') {
                    specText = `${p.specs.basicCode} (${p.specs.boreMm ?? '?'}×${p.specs.odMm ?? '?'}×${p.specs.widthMm ?? '?'} mm) · ${p.specs.closureRawSuffix ?? p.specs.closure} · ${p.specs.clearanceExplicit ? p.specs.clearance : 'CN (unstated)'}`;
                  } else if (p.specs.family === 'VBELT') {
                    specText = `Section ${p.specs.profile} (${p.specs.topWidthMm}×${p.specs.heightMm} mm) · ${p.specs.lengthMm} mm ${p.specs.lengthType}`;
                  } else if (p.specs.family === 'SENSOR') {
                    specText = `${p.specs.barrelThread} · ${p.specs.output} ${p.specs.logic} · ${p.specs.sensingMm ?? '?'} mm · ${p.specs.mounting}`;
                  }

                  const badgeClass =
                    p.confidence === 'HIGH'
                      ? 'tier-exact'
                      : p.confidence === 'REVIEW_NEEDED'
                        ? 'tier-verify'
                        : 'tier-blocked';

                  return (
                    <tr key={rec.id}>
                      <td>
                        <input
                          type="text"
                          className="inline-edit-input"
                          value={rec.rawText}
                          aria-label={`Edit ${rec.rawText}`}
                          onChange={(e) => onEditRecordText(rec.id, e.target.value)}
                        />
                      </td>
                      <td>
                        <code>{p.family}</code>
                      </td>
                      <td>
                        <div>{specText}</div>
                        {p.missingCriticalFields.length > 0 && (
                          <div className="cell-note">
                            Missing: {p.missingCriticalFields.join(', ')}
                          </div>
                        )}
                      </td>
                      <td>
                        {rec.quantity ?? '?'} / {rec.binLocation}
                      </td>
                      <td>
                        <span className={`badge ${badgeClass}`}>{p.confidence}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
