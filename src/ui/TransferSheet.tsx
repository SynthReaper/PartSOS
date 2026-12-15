import { useState } from 'react';
import { calculateDowntimeSavings } from '../calc/downtime';
import type { Holder, SosRequest, StockRecord, TransferMode } from '../engine/types';

interface TransferSheetProps {
  sos: SosRequest;
  holder: Holder;
  stock: StockRecord;
}

export function TransferSheet({ sos, holder, stock }: TransferSheetProps) {
  const claim = sos.claim;
  const [mode, setMode] = useState<TransferMode>(claim?.mode ?? 'DIRECT_TAX_INVOICE');
  const [consignorGstin, setConsignorGstin] = useState(holder.gstin);
  const [consigneeName, setConsigneeName] = useState(sos.requesterFactory);
  const [consigneeGstin, setConsigneeGstin] = useState(sos.requesterGstin);
  const [hsnCode, setHsnCode] = useState(stock.parsed.hsnCode);
  const [taxableValue, setTaxableValue] = useState(
    String((claim?.unitValueInr ?? stock.unitPriceInr ?? 350) * sos.quantityNeeded),
  );
  const [hourlyCost, setHourlyCost] = useState(12000);
  const [normalLeadHours, setNormalLeadHours] = useState(24);

  if (!claim) return null;

  const dateIso = new Date(claim.claimedAtMs).toISOString().slice(0, 10);
  const recordNo = `PS-${dateIso.replace(/-/g, '')}-${claim.pickupPin}`;
  const numVal = parseFloat(taxableValue) || 0;
  const measuredSeconds = sos.measuredMatchSeconds ?? Math.max(1, (claim.claimedAtMs - sos.createdAtMs) / 1000);

  const savings = calculateDowntimeSavings({
    hourlyStoppageCostInr: hourlyCost,
    normalLeadHours,
    measuredMatchSeconds: measuredSeconds,
    pickupEtaMinutes: holder.etaMinutes,
    consignmentValueInr: numVal,
  });

  return (
    <div className="post-claim-grid">
      {/* Honest Downtime Loss Calculator */}
      <section className="panel calc-panel">
        <div className="panel-header">
          <div>
            <span className="step-kicker">TRANSPARENT IMPACT · ZERO INVENTED KPIs</span>
            <h2>Cost of Waiting Calculator</h2>
          </div>
        </div>

        <p className="muted">
          Enter your plant&apos;s hourly stoppage cost and typical supplier lead time. PartSOS uses <strong>only the measured request-to-hold clock</strong> from this SOS plus estimated MIDC travel time.
        </p>

        <div className="calc-inputs">
          <label>
            <span>Line stoppage cost (₹ / hour)</span>
            <input
              type="number"
              min={0}
              step={500}
              value={hourlyCost}
              onChange={(e) => setHourlyCost(Number(e.target.value))}
            />
          </label>
          <label>
            <span>Normal vendor lead time (hours)</span>
            <input
              type="number"
              min={1}
              max={720}
              value={normalLeadHours}
              onChange={(e) => setNormalLeadHours(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="calc-results">
          <div className="calc-stat">
            <span className="metric-label">Measured Request → Hold</span>
            <strong>{measuredSeconds.toFixed(1)} sec</strong>
          </div>
          <div className="calc-stat">
            <span className="metric-label">Est. Local Pickup ETA</span>
            <strong>{holder.etaMinutes} min ({holder.distanceKm} km)</strong>
          </div>
          <div className="calc-stat">
            <span className="metric-label">Downtime Hours Avoided</span>
            <strong>{savings.hoursSaved.toFixed(1)} hrs</strong>
          </div>
          <div className="calc-stat highlight-stat">
            <span className="metric-label">Estimated Stoppage Loss Avoided</span>
            <strong>₹{savings.lossAvoidedInr.toLocaleString('en-IN')}</strong>
          </div>
        </div>

        <p className="muted tiny-note">
          Measured clock reflects browser dispatch-to-hold time; actual pickup depends on runner transit and gate clearance.
        </p>
      </section>

      {/* Rule 55 Transfer Data Sheet */}
      <section className="panel paperwork-panel">
        <div className="panel-header">
          <div>
            <span className="step-kicker">HANDOVER DATA SHEET · GST RULE 55 FIELDS</span>
            <h2>Accountant-Ready Transfer Record</h2>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            Print / Save as PDF
          </button>
        </div>

        <div className="mode-toggle" style={{ marginBottom: 10 }}>
          <label>
            <input
              type="radio"
              checked={mode === 'DIRECT_TAX_INVOICE'}
              onChange={() => setMode('DIRECT_TAX_INVOICE')}
            />
            Direct Sale on Consignor&apos;s Tax Invoice (Recommended)
          </label>
          <label>
            <input
              type="radio"
              checked={mode === 'BORROW_AND_REPLACE'}
              onChange={() => setMode('BORROW_AND_REPLACE')}
            />
            Borrow &amp; Replace (7-day return)
          </label>
        </div>

        {mode === 'BORROW_AND_REPLACE' && (
          <div className="gst-advisory">
            <strong>CA Review Advisory (CGST Sec. 7 &amp; Rule 55):</strong> Returning a <em>different</em> brand-new replacement part later may be treated as a barter/exchange (taxable supply), not a tax-free return. Default to a regular Tax Invoice or confirm challan treatment with your CA before dispatch.
          </div>
        )}

        {savings.ewayBillWarning && (
          <div className="gst-advisory">
            <strong>E-Way Bill Threshold Alert (&gt; ₹50,000):</strong> Consignment value exceeds ₹50,000. Verify Maharashtra intra-state E-Way Bill requirement before movement.
          </div>
        )}

        <div className="form-grid-compact">
          <label>
            <span>Consignor GSTIN</span>
            <input value={consignorGstin} onChange={(e) => setConsignorGstin(e.target.value)} />
          </label>
          <label>
            <span>Consignee Factory</span>
            <input value={consigneeName} onChange={(e) => setConsigneeName(e.target.value)} />
          </label>
          <label>
            <span>Consignee GSTIN</span>
            <input value={consigneeGstin} onChange={(e) => setConsigneeGstin(e.target.value)} />
          </label>
          <label>
            <span>HSN Code</span>
            <input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} />
          </label>
          <label>
            <span>Taxable Value (₹)</span>
            <input value={taxableValue} onChange={(e) => setTaxableValue(e.target.value)} />
          </label>
        </div>

        {/* Printable Document */}
        <div id="printable-transfer-record" className="print-sheet">
          <div className="print-sheet-header">
            <div>
              <div className="print-title">PARTSOS — SPARE PART TRANSFER DATA SHEET</div>
              <div className="print-sub">
                Prepared for factory accounts / CA to issue Tax Invoice or Delivery Challan (CGST Rule 55 fields)
              </div>
            </div>
            <div className="print-meta">
              <div><strong>Record No.:</strong> {recordNo}</div>
              <div><strong>Date:</strong> {dateIso}</div>
              <div><strong>Pickup PIN:</strong> {claim.pickupPin}</div>
            </div>
          </div>

          <div className="print-parties">
            <div>
              <div className="print-label">CONSIGNOR (HOLDER)</div>
              <div><strong>{holder.displayName}</strong></div>
              <div>{holder.address}</div>
              <div>GSTIN: <code>{consignorGstin || '________________'}</code></div>
              <div>Contact: {holder.contactName}</div>
            </div>
            <div>
              <div className="print-label">CONSIGNEE (REQUESTER)</div>
              <div><strong>{consigneeName || '________________'}</strong></div>
              <div>{sos.requesterAddress}</div>
              <div>GSTIN: <code>{consigneeGstin || '________________'}</code></div>
              <div>Machine: {sos.machineName}</div>
            </div>
          </div>

          <table className="print-table">
            <thead>
              <tr>
                <th>Item / Part Description</th>
                <th>HSN</th>
                <th>Qty</th>
                <th>Mode</th>
                <th>Taxable Value (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{stock.rawText}</strong>
                  <div className="print-small">
                    Requested: {sos.queryRaw} · Bin: {stock.binLocation}
                  </div>
                </td>
                <td><code>{hsnCode || '____'}</code></td>
                <td>{sos.quantityNeeded}</td>
                <td>{mode === 'DIRECT_TAX_INVOICE' ? 'Sale (Tax Invoice)' : `Borrow & Replace (${claim.returnDueDays}d)`}</td>
                <td>₹{numVal.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>

          <div className="print-sigs">
            <div>Issued By (Consignor / Security): _______________________</div>
            <div>Received By (Runner / Consignee): _______________________</div>
          </div>

          <div className="print-disclaimer">
            DISCLAIMER: Prepared for your accountant; NOT a tax invoice, legal delivery challan, or tax advice. Your accountant/CA decides the statutory document type and applicable GST/E-Way Bill compliance. Verify physical part specs against manufacturer datasheet before fitting.
          </div>
        </div>
      </section>
    </div>
  );
}
