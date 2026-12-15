import { useState, type ChangeEvent, type DragEvent } from 'react';
import { parsePart } from '../engine/parsePart';
import type { Holder, HolderType, StockRecord } from '../engine/types';
import {
  importUploadedFile,
  parseDelimitedText,
  parseXlsxArrayBuffer,
  rowsToStockRecords,
} from '../upload/spreadsheet';

interface UploadPanelProps {
  holders: Holder[];
  allStock: StockRecord[];
  onAddHolder: (holder: Holder) => void;
  onRemoveHolder: (holderId: string) => void;
  onAddStockRecords: (records: StockRecord[], replaceHolderId?: string) => void;
  onRemoveStockRecord: (recordId: string) => void;
  onEditRecordText: (recordId: string, newRawText: string) => void;
}

const PASTE_PLACEHOLDER = [
  'Item, Qty, Bin',
  '6205 2rs skf c3, 4, R1-A4',
  'Fenner B-54 V belt, 6, R2-C1',
  'Autonics PR12-2DN, 2, E-05',
].join('\n');

export function UploadPanel({
  holders,
  allStock,
  onAddHolder,
  onRemoveHolder,
  onAddStockRecords,
  onRemoveStockRecord,
  onEditRecordText,
}: UploadPanelProps) {
  const [selectedHolderId, setSelectedHolderId] = useState<string>(holders[0]?.id ?? '');
  const [showHolderForm, setShowHolderForm] = useState(holders.length === 0);

  // New Holder form state
  const [hName, setHName] = useState('');
  const [hType, setHType] = useState<HolderType>('FACTORY_STORE');
  const [hCluster, setHCluster] = useState('');
  const [hDistance, setHDistance] = useState('1.5');
  const [hEta, setHEta] = useState('15');
  const [hGstin, setHGstin] = useState('');
  const [hAddress, setHAddress] = useState('');
  const [hContact, setHContact] = useState('');
  const [hPhone, setHPhone] = useState('');

  // Quick-Add single part state
  const [singlePart, setSinglePart] = useState('');
  const [singleQty, setSingleQty] = useState('2');
  const [singleBin, setSingleBin] = useState('');
  const [singlePrice, setSinglePrice] = useState('');

  const [pasteText, setPasteText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const activeHolderId = holders.some((h) => h.id === selectedHolderId)
    ? selectedHolderId
    : holders[0]?.id ?? '';

  const ensureTargetHolder = (): string => {
    if (activeHolderId) return activeHolderId;
    const autoId = `h-${Date.now().toString(36)}`;
    const autoHolder: Holder = {
      id: autoId,
      displayName: 'Local Store #1',
      blindAlias: 'Verified Local Store #1',
      type: 'FACTORY_STORE',
      cluster: 'Local Industrial Area',
      distanceKm: 1.0,
      etaMinutes: 10,
      gstin: '',
      address: 'Local Browser Store',
      contactName: 'Storekeeper',
      whatsappPhone: '',
      supportsBorrowReplace: true,
      supportsDirectSale: true,
    };
    onAddHolder(autoHolder);
    setSelectedHolderId(autoId);
    return autoId;
  };

  const handleCreateHolder = () => {
    setErrorMsg('');
    const name = hName.trim();
    if (!name) {
      setErrorMsg('Enter a Store / Factory / Dealer name.');
      return;
    }
    const id = `h-${Date.now().toString(36)}`;
    const cluster = hCluster.trim() || 'Local Area';
    const nextHolder: Holder = {
      id,
      displayName: name,
      blindAlias: `${hType === 'INDUSTRIAL_DEALER' ? 'Dealer' : hType === 'REPAIR_WORKSHOP' ? 'Workshop' : 'Factory Store'} #${holders.length + 1} · ${cluster}`,
      type: hType,
      cluster,
      distanceKm: Math.max(0.1, parseFloat(hDistance) || 1),
      etaMinutes: Math.max(1, parseInt(hEta, 10) || 15),
      gstin: hGstin.trim().toUpperCase(),
      address: hAddress.trim() || cluster,
      contactName: hContact.trim() || 'Storekeeper',
      whatsappPhone: hPhone.replace(/[^0-9]/g, ''),
      supportsBorrowReplace: hType === 'FACTORY_STORE',
      supportsDirectSale: true,
    };
    onAddHolder(nextHolder);
    setSelectedHolderId(id);
    setHName('');
    setHCluster('');
    setHGstin('');
    setHAddress('');
    setHContact('');
    setHPhone('');
    setShowHolderForm(false);
    setStatusMsg(`Added store "${nextHolder.displayName}". Now add parts or upload its register.`);
  };

  const handleAddSinglePart = () => {
    setErrorMsg('');
    const raw = singlePart.trim();
    if (!raw) return;
    const holderId = ensureTargetHolder();
    const today = new Date().toISOString().slice(0, 10);
    const priceNum = parseFloat(singlePrice);
    const record: StockRecord = {
      id: `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      holderId,
      rawText: raw,
      parsed: parsePart(raw),
      quantity: Math.max(1, parseInt(singleQty, 10) || 1),
      binLocation: singleBin.trim() || 'Rack-1',
      lastConfirmed: today,
      unitPriceInr: Number.isFinite(priceNum) && priceNum > 0 ? priceNum : null,
      source: 'UPLOADED',
    };
    onAddStockRecords([record]);
    setSinglePart('');
    setSingleBin('');
    setSinglePrice('');
    setStatusMsg(`Added "${raw}" to store inventory.`);
  };

  const handleFile = async (file: File) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const targetId = ensureTargetHolder();
      const res = await importUploadedFile(file, targetId);
      if (!res.records.length) {
        setErrorMsg('No stock rows detected in this file.');
        return;
      }
      onAddStockRecords(res.records, targetId);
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
    const targetId = ensureTargetHolder();
    const rows = parseDelimitedText(pasteText);
    const res = rowsToStockRecords(rows, targetId, 'TEXT');
    if (!res.records.length) {
      setErrorMsg('No readable rows found in pasted text.');
      return;
    }
    onAddStockRecords(res.records, targetId);
    setPasteText('');
    setStatusMsg(`Imported ${res.records.length} pasted rows into selected store.`);
  };

  const handleLoadSampleXlsx = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setLoadingSample(true);
    try {
      const targetId = ensureTargetHolder();
      const response = await fetch('/samples/hingna_messy_register.xlsx');
      if (!response.ok) throw new Error('Could not fetch sample .xlsx file.');
      const buf = await response.arrayBuffer();
      const rows = await parseXlsxArrayBuffer(buf);
      const res = rowsToStockRecords(rows, targetId, 'XLSX');
      onAddStockRecords(res.records, targetId);
      setStatusMsg(
        `Loaded Hingna MIDC .xlsx workbook (${res.records.length} rows parsed natively in browser; auto-skipped ${res.skippedBannerRows} title rows).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load sample workbook.');
    } finally {
      setLoadingSample(false);
    }
  };

  const highCount = allStock.filter((r) => r.parsed.confidence === 'HIGH').length;
  const reviewCount = allStock.filter((r) => r.parsed.confidence === 'REVIEW_NEEDED').length;
  const unparsedCount = allStock.filter((r) => r.parsed.confidence === 'UNPARSED').length;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="step-kicker">LOCAL STORE &amp; EXCEL INTAKE · CLIENT-SIDE PARSER</span>
          <h2>Stores, Dealers &amp; Stock Register Manager</h2>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setShowHolderForm((v) => !v)}
          >
            {showHolderForm ? 'Hide Store Form' : '+ Add Store / Dealer'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={loadingSample}
            onClick={() => void handleLoadSampleXlsx()}
          >
            {loadingSample ? 'Parsing .xlsx…' : 'Load Sample .xlsx File'}
          </button>
          <a className="btn btn-ghost" href="/samples/hingna_messy_register.xlsx" download>
            Download Sample .xlsx
          </a>
        </div>
      </div>

      {/* Store / Holder Selector & Creator */}
      <div className="parsed-query-box" style={{ marginTop: 0, marginBottom: 14 }}>
        <div className="parsed-query-head" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="field-label" style={{ margin: 0 }}>
              Active Store / Holder ({holders.length}):
            </span>
            {holders.length > 0 ? (
              <select
                aria-label="Select active store"
                style={{ width: 'auto', minWidth: 240 }}
                value={activeHolderId}
                onChange={(e) => setSelectedHolderId(e.target.value)}
              >
                {holders.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.displayName} ({h.cluster} · {h.distanceKm} km)
                  </option>
                ))}
              </select>
            ) : (
              <span className="muted">
                No stores added yet — add one below, or upload a file to auto-create Local Store #1.
              </span>
            )}
          </div>
          {activeHolderId && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => onRemoveHolder(activeHolderId)}
            >
              Remove Selected Store
            </button>
          )}
        </div>

        {showHolderForm && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
            <div className="form-grid-compact">
              <label>
                <span>Store / Factory Name *</span>
                <input
                  placeholder="e.g. Vidarbha Bearings"
                  value={hName}
                  onChange={(e) => setHName(e.target.value)}
                />
              </label>
              <label>
                <span>Type</span>
                <select value={hType} onChange={(e) => setHType(e.target.value as HolderType)}>
                  <option value="FACTORY_STORE">Factory Store</option>
                  <option value="INDUSTRIAL_DEALER">Industrial Dealer</option>
                  <option value="REPAIR_WORKSHOP">Repair Workshop</option>
                </select>
              </label>
              <label>
                <span>Industrial Area / Cluster</span>
                <input
                  placeholder="e.g. Hingna MIDC"
                  value={hCluster}
                  onChange={(e) => setHCluster(e.target.value)}
                />
              </label>
              <label>
                <span>Distance (km)</span>
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={hDistance}
                  onChange={(e) => setHDistance(e.target.value)}
                />
              </label>
              <label>
                <span>Pickup ETA (min)</span>
                <input
                  type="number"
                  min={1}
                  value={hEta}
                  onChange={(e) => setHEta(e.target.value)}
                />
              </label>
              <label>
                <span>GSTIN (optional)</span>
                <input
                  placeholder="27..."
                  value={hGstin}
                  onChange={(e) => setHGstin(e.target.value)}
                />
              </label>
              <label>
                <span>Contact Person</span>
                <input
                  placeholder="Storekeeper name"
                  value={hContact}
                  onChange={(e) => setHContact(e.target.value)}
                />
              </label>
              <label>
                <span>WhatsApp Phone (with 91)</span>
                <input
                  placeholder="9198..."
                  value={hPhone}
                  onChange={(e) => setHPhone(e.target.value)}
                />
              </label>
              <label>
                <span>Address</span>
                <input
                  placeholder="Plot / Shop address"
                  value={hAddress}
                  onChange={(e) => setHAddress(e.target.value)}
                />
              </label>
            </div>
            <button type="button" className="btn btn-primary" onClick={handleCreateHolder}>
              Save Store / Holder
            </button>
          </div>
        )}
      </div>

      {/* Quick-Add Single Part */}
      <div className="parsed-query-box" style={{ marginTop: 0, marginBottom: 14 }}>
        <span className="field-label">Quick-Add Single Part to Selected Store</span>
        <div className="search-row-secondary" style={{ alignItems: 'flex-end' }}>
          <label className="field-grow">
            <span className="field-label">Part Designation / Spec</span>
            <input
              type="text"
              placeholder="e.g. FAG 6205-C-2HRS-C3, Fenner B-54, Autonics PR12-2DN"
              value={singlePart}
              onChange={(e) => setSinglePart(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddSinglePart();
              }}
            />
          </label>
          <label style={{ width: 76 }}>
            <span className="field-label">Qty</span>
            <input
              type="number"
              min={1}
              value={singleQty}
              onChange={(e) => setSingleQty(e.target.value)}
            />
          </label>
          <label style={{ width: 120 }}>
            <span className="field-label">Bin / Rack</span>
            <input
              type="text"
              placeholder="Rack B2"
              value={singleBin}
              onChange={(e) => setSingleBin(e.target.value)}
            />
          </label>
          <label style={{ width: 110 }}>
            <span className="field-label">Est. Price (₹)</span>
            <input
              type="number"
              min={0}
              placeholder="340"
              value={singlePrice}
              onChange={(e) => setSinglePrice(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn btn-emerald"
            disabled={!singlePart.trim()}
            onClick={handleAddSinglePart}
          >
            + Add Part
          </button>
        </div>
      </div>

      <p className="muted">
        Or upload any Excel register (<code>.xlsx</code>, <code>.csv</code>, <code>.tsv</code>) or paste rows straight from Excel. Our native browser parser skips decorative factory header banners, extracts ISO bearings, V-belts, and proximity sensors, and flags anything ambiguous for 1-click inline editing. <strong>All data stays in your browser&apos;s localStorage.</strong>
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
        </div>
      </div>

      {statusMsg && <div className="fresh-banner">{statusMsg}</div>}
      {errorMsg && <div className="error-banner">{errorMsg}</div>}

      {allStock.length > 0 && (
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
                  <th>Store</th>
                  <th>Raw Storekeeper Entry (Editable)</th>
                  <th>Family</th>
                  <th>Extracted Engineering Specs</th>
                  <th>Qty / Bin</th>
                  <th>Confidence</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {allStock.map((rec) => {
                  const p = rec.parsed;
                  const holder = holders.find((h) => h.id === rec.holderId);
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
                        <strong>{holder?.displayName ?? rec.holderId}</strong>
                      </td>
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
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => onRemoveStockRecord(rec.id)}
                        >
                          Remove
                        </button>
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
