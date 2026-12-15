import { useState, type ChangeEvent } from 'react';
import type { Holder, MatchResult, SosRequest, StockRecord, TransferMode } from '../engine/types';
import { buildWhatsAppPingLink, buildWhatsAppSosLink } from '../sos/sync';

interface HolderConsoleProps {
  sos: SosRequest | null;
  matches: MatchResult[];
  holders: Holder[];
  allStock: StockRecord[];
  nowMs: number;
  onClaim: (params: {
    holderId: string;
    stockId: string;
    mode: TransferMode;
    unitValueInr: number;
    returnDueDays: number;
    boxPhotoDataUrl?: string;
    boxPhotoName?: string;
    holderNotes: string;
  }) => void;
  onDecline: (holderId: string) => void;
  onConfirmStale: (stockId: string, inStock: boolean) => void;
}

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function HolderConsole({
  sos,
  matches,
  holders,
  allStock,
  nowMs,
  onClaim,
  onDecline,
  onConfirmStale,
}: HolderConsoleProps) {
  const [checkedByHolder, setCheckedByHolder] = useState<Record<string, boolean>>({});
  const [modeByHolder, setModeByHolder] = useState<Record<string, TransferMode>>({});
  const [photoByHolder, setPhotoByHolder] = useState<Record<string, { url: string; name: string }>>({});
  const [notesByHolder, setNotesByHolder] = useState<Record<string, string>>({});

  // Deduplicate best matching stock per holder
  const holderAlerts: MatchResult[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    if (!seen.has(m.holder.id)) {
      seen.add(m.holder.id);
      holderAlerts.push(m);
    }
  }

  const handlePhotoUpload = (holderId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoByHolder((prev) => ({
          ...prev,
          [holderId]: { url: reader.result as string, name: file.name },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const claimedHolder = sos?.claim
    ? holders.find((h) => h.id === sos.claim?.holderId)
    : null;
  const claimedStock = sos?.claim
    ? allStock.find((s) => s.id === sos.claim?.stockId)
    : null;

  const staleItems = allStock.filter((s) => s.pingStatus === 'PINGED');

  return (
    <section className="panel holder-panel">
      <div className="panel-header">
        <div>
          <span className="step-kicker">HOLDER SIDE · LIVE DISPATCH RECEIVER</span>
          <h2>Nearby Stores &amp; Dealers Console</h2>
        </div>
        {sos && !sos.claim && (
          <span className="badge badge-sos-live">SOS ACTIVE · {holderAlerts.length} ALERTED</span>
        )}
        {sos?.claim && <span className="badge tier-exact">HELD &amp; LOCKED</span>}
      </div>

      {staleItems.length > 0 && (
        <div className="ping-inbox">
          <div className="ping-inbox-title">Incoming Stale-Stock Checks (&gt;30 days old)</div>
          {staleItems.map((stk) => {
            const h = holders.find((x) => x.id === stk.holderId);
            return (
              <div key={stk.id} className="ping-row">
                <div>
                  <strong>{h?.displayName ?? 'Store'}</strong> — Still have <code>{stk.rawText}</code> (Bin {stk.binLocation})?
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-emerald"
                    onClick={() => onConfirmStale(stk.id, true)}
                  >
                    Yes, in rack
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => onConfirmStale(stk.id, false)}
                  >
                    No (Out of stock)
                  </button>
                  {h && (
                    <a
                      className="btn btn-sm btn-ghost"
                      href={buildWhatsAppPingLink(h, stk)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp Ping
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!sos && (
        <div className="empty-console">
          <p className="empty-title">Standing by for line-down SOS broadcasts</p>
          <p className="muted">
            When a nearby factory sends an SOS, only holders with verified matching or compatible stock receive an alert here. Raw stock sheets remain private until a holder physically confirms and claims.
          </p>
          <p className="muted">
            Tip: Click <strong>Open Holder Tab (Live Sync)</strong> in the top bar to demonstrate real-time two-screen SOS broadcast across browser tabs with zero backend!
          </p>
        </div>
      )}

      {sos && sos.claim && claimedHolder && claimedStock && (
        <div className="claimed-box">
          <div className="claimed-banner">
            <div>
              <span className="kicker-emerald">PART CONFIRMED IN HAND · RUNNER READY</span>
              <h3>{claimedHolder.displayName}</h3>
              <p className="muted">
                {claimedHolder.address} · Contact: {claimedHolder.contactName}
              </p>
            </div>
            <div className="pin-box">
              <span className="pin-label">PICKUP PIN</span>
              <span className="pin-value">{sos.claim.pickupPin}</span>
            </div>
          </div>

          <div className="claimed-metrics">
            <div className="metric-tile">
              <span className="metric-label">Matched Item</span>
              <code>{claimedStock.rawText}</code>
              <span className="muted">Bin {claimedStock.binLocation}</span>
            </div>
            <div className="metric-tile">
              <span className="metric-label">Hold Timer Remaining</span>
              <span className="mono-big">
                {formatMmSs((sos.claim.holdExpiresAtMs - nowMs) / 1000)}
              </span>
              <span className="muted">30-minute physical reserve</span>
            </div>
            <div className="metric-tile">
              <span className="metric-label">Handover Mode</span>
              <strong>
                {sos.claim.mode === 'DIRECT_TAX_INVOICE'
                  ? 'Direct Sale (Tax Invoice)'
                  : `Borrow & Replace (${sos.claim.returnDueDays}d)`}
              </strong>
              <span className="muted">Est. ETA {claimedHolder.etaMinutes} min ({claimedHolder.distanceKm} km)</span>
            </div>
          </div>

          {sos.claim.boxPhotoDataUrl && (
            <div className="photo-evidence">
              <img src={sos.claim.boxPhotoDataUrl} alt="Box or etching verification" />
              <div>
                <strong>Box / Laser-Etching Verification Photo Attached</strong>
                <p className="muted">{sos.claim.boxPhotoName} — helps prevent wrong-clearance or counterfeit handovers before runner leaves.</p>
              </div>
            </div>
          )}

          {sos.claim.holderNotes && (
            <p className="holder-note-quote">Storekeeper note: &ldquo;{sos.claim.holderNotes}&rdquo;</p>
          )}
        </div>
      )}

      {sos && !sos.claim && (
        <div className="holder-alert-list">
          {holderAlerts.length === 0 ? (
            <p className="muted">No matching stock found across connected holders.</p>
          ) : (
            holderAlerts.map((match) => {
              const hid = match.holder.id;
              const isDeclined = sos.declinedHolderIds.includes(hid);
              const isVerified = Boolean(checkedByHolder[hid]);
              const chosenMode: TransferMode =
                modeByHolder[hid] ??
                (match.holder.supportsDirectSale ? 'DIRECT_TAX_INVOICE' : 'BORROW_AND_REPLACE');
              const photo = photoByHolder[hid];
              const notes = notesByHolder[hid] ?? '';

              return (
                <div
                  key={hid}
                  className={`holder-alert-card ${isDeclined ? 'is-declined' : ''}`}
                >
                  <div className="holder-alert-top">
                    <div>
                      <strong>{match.holder.displayName}</strong>
                      <span className="muted">
                        {' '}· {match.holder.cluster} ({match.holder.distanceKm} km)
                      </span>
                    </div>
                    <span
                      className={`badge ${
                        match.evaluation.tier === 'EXACT_DROP_IN' ? 'tier-exact' : 'tier-verify'
                      }`}
                    >
                      {match.evaluation.tier === 'EXACT_DROP_IN' ? 'Exact' : 'Verify Spec'}
                    </span>
                  </div>

                  <div className="holder-alert-item">
                    <span>
                      Rack item: <code>{match.stock.rawText}</code> · Bin{' '}
                      <strong>{match.stock.binLocation}</strong> · Qty {match.stock.quantity ?? '?'}
                    </span>
                  </div>

                  {!isDeclined ? (
                    <>
                      <label className="verify-checkbox">
                        <input
                          type="checkbox"
                          checked={isVerified}
                          onChange={(e) =>
                            setCheckedByHolder((prev) => ({
                              ...prev,
                              [hid]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          <strong>Physically verified in rack (part in hand)</strong> — checked designation &amp; seal/clearance marking
                        </span>
                      </label>

                      <div className="holder-options-row">
                        <div className="mode-toggle">
                          <label>
                            <input
                              type="radio"
                              name={`mode-${hid}`}
                              checked={chosenMode === 'DIRECT_TAX_INVOICE'}
                              onChange={() =>
                                setModeByHolder((prev) => ({
                                  ...prev,
                                  [hid]: 'DIRECT_TAX_INVOICE',
                                }))
                              }
                            />
                            Direct Sale (Tax Invoice — lowest GST risk)
                          </label>
                          {match.holder.supportsBorrowReplace && (
                            <label>
                              <input
                                type="radio"
                                name={`mode-${hid}`}
                                checked={chosenMode === 'BORROW_AND_REPLACE'}
                                onChange={() =>
                                  setModeByHolder((prev) => ({
                                    ...prev,
                                    [hid]: 'BORROW_AND_REPLACE',
                                  }))
                                }
                              />
                              Borrow &amp; Replace (7d — confirm GST with CA)
                            </label>
                          )}
                        </div>
                      </div>

                      <div className="holder-extras-row">
                        <label className="photo-upload-label">
                          <span>{photo ? `Photo: ${photo.name}` : 'Attach box/etching photo (optional)'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handlePhotoUpload(hid, e)}
                          />
                        </label>
                        <input
                          type="text"
                          className="note-input"
                          placeholder="Optional note (e.g. Gate #2 security, sealed FAG box)"
                          value={notes}
                          onChange={(e) =>
                            setNotesByHolder((prev) => ({ ...prev, [hid]: e.target.value }))
                          }
                        />
                      </div>

                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-emerald"
                          disabled={!isVerified}
                          title={!isVerified ? 'Tick physical check first before reserving part' : ''}
                          onClick={() =>
                            onClaim({
                              holderId: hid,
                              stockId: match.stock.id,
                              mode: chosenMode,
                              unitValueInr: match.stock.unitPriceInr ?? 350,
                              returnDueDays: 7,
                              boxPhotoDataUrl: photo?.url,
                              boxPhotoName: photo?.name,
                              holderNotes: notes,
                            })
                          }
                        >
                          Hold 30 Min &amp; Issue Pickup PIN
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => onDecline(hid)}
                        >
                          Not in Rack
                        </button>
                        <a
                          className="btn btn-ghost"
                          href={buildWhatsAppSosLink(match.holder, sos, match.stock)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          WhatsApp Fallback ↗
                        </a>
                      </div>
                    </>
                  ) : (
                    <p className="muted">Declined — marked unavailable for this SOS.</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
