import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_HOLDERS,
  DEMO_REQUESTER,
  DEMO_SCENARIOS,
  buildSeedStockRecords,
} from './data/demoSeed';
import { searchInventory } from './engine/matcher';
import { parsePart } from './engine/parsePart';
import type { SosRequest, StockRecord, TransferMode, UrgencyTier } from './engine/types';
import { createLiveChannel } from './sos/sync';
import { EngineeringGuide } from './ui/EngineeringGuide';
import { HolderConsole } from './ui/HolderConsole';
import { MatchCard } from './ui/MatchCard';
import { TransferSheet } from './ui/TransferSheet';
import { UploadPanel } from './ui/UploadPanel';

type ActiveTab = 'console' | 'upload' | 'guide';

function formatStopwatch(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const isStandaloneHolderTab = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('view') === 'holder';
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('console');
  const [stock, setStock] = useState<StockRecord[]>(() => buildSeedStockRecords());
  const [query, setQuery] = useState(DEMO_SCENARIOS[0].query);
  const [machineName, setMachineName] = useState(DEMO_SCENARIOS[0].machine);
  const [quantityNeeded, setQuantityNeeded] = useState(1);
  const [urgency, setUrgency] = useState<UrgencyTier>('LINE_DOWN_CRITICAL');
  const [showBlocked, setShowBlocked] = useState(true);
  const [revealBlindNames, setRevealBlindNames] = useState(false);
  const [sos, setSos] = useState<SosRequest | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const channelRef = useRef<ReturnType<typeof createLiveChannel> | null>(null);

  // Live clock for SOS stopwatch and 30-min hold timer
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  // Multi-tab BroadcastChannel live sync (Requester Tab <-> Holder Tab)
  useEffect(() => {
    const ch = createLiveChannel((msg) => {
      if (msg.type === 'SOS_UPDATED') {
        setSos(msg.sos);
        if (msg.sos) {
          setQuery(msg.sos.queryRaw);
          setMachineName(msg.sos.machineName);
        }
      } else if (msg.type === 'RESET') {
        setSos(null);
        setStock(buildSeedStockRecords());
      }
    });
    channelRef.current = ch;
    return () => ch.close();
  }, []);

  const searchResult = useMemo(
    () => searchInventory(query, stock, DEMO_HOLDERS, nowMs),
    [query, stock, nowMs],
  );

  const uploadedRecords = useMemo(
    () => stock.filter((r) => r.source === 'UPLOADED'),
    [stock],
  );

  const exactCount = searchResult.matches.filter(
    (m) => m.evaluation.tier === 'EXACT_DROP_IN',
  ).length;
  const verifyCount = searchResult.matches.filter(
    (m) => m.evaluation.tier === 'COMPATIBLE_VERIFY',
  ).length;

  const updateSosAndSync = (nextSos: SosRequest | null) => {
    setSos(nextSos);
    channelRef.current?.broadcast({
      type: 'SOS_UPDATED',
      sos: nextSos,
      sentAt: Date.now(),
    });
  };

  const handleSendSos = () => {
    const createdAtMs = Date.now();
    const nextSos: SosRequest = {
      id: `SOS-${String(createdAtMs).slice(-6)}`,
      createdAtMs,
      requesterName: DEMO_REQUESTER.requesterName,
      requesterFactory: DEMO_REQUESTER.requesterFactory,
      requesterCluster: DEMO_REQUESTER.requesterCluster,
      requesterGstin: DEMO_REQUESTER.requesterGstin,
      requesterAddress: DEMO_REQUESTER.requesterAddress,
      machineName: machineName.trim() || DEMO_REQUESTER.defaultMachine,
      queryRaw: query.trim(),
      parsedQuery: searchResult.parsedQuery,
      quantityNeeded: Math.max(1, quantityNeeded),
      urgency,
      status: 'OPEN',
      matchedStockIds: searchResult.matches.map((m) => m.stock.id),
      declinedHolderIds: [],
    };
    updateSosAndSync(nextSos);
  };

  const handleClaim = (params: {
    holderId: string;
    stockId: string;
    mode: TransferMode;
    unitValueInr: number;
    returnDueDays: number;
    boxPhotoDataUrl?: string;
    boxPhotoName?: string;
    holderNotes: string;
  }) => {
    if (!sos || sos.claim) return;
    const claimedAtMs = Date.now();
    const measuredMatchSeconds = Math.max(0.5, (claimedAtMs - sos.createdAtMs) / 1000);
    const pickupPin = String(1000 + Math.floor(Math.random() * 9000));

    const updated: SosRequest = {
      ...sos,
      status: 'CLAIMED_HELD',
      measuredMatchSeconds,
      claim: {
        holderId: params.holderId,
        stockId: params.stockId,
        claimedAtMs,
        holdExpiresAtMs: claimedAtMs + 30 * 60 * 1000,
        mode: params.mode,
        physicallyVerified: true,
        pickupPin,
        boxPhotoDataUrl: params.boxPhotoDataUrl,
        boxPhotoName: params.boxPhotoName,
        unitValueInr: params.unitValueInr,
        returnDueDays: params.returnDueDays,
        holderNotes: params.holderNotes,
      },
    };
    updateSosAndSync(updated);
  };

  const handleDecline = (holderId: string) => {
    if (!sos || sos.claim) return;
    if (sos.declinedHolderIds.includes(holderId)) return;
    updateSosAndSync({
      ...sos,
      declinedHolderIds: [...sos.declinedHolderIds, holderId],
    });
  };

  const handlePingStale = (stockId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setStock((prev) =>
      prev.map((item) => {
        if (item.id !== stockId) return item;
        if (item.pingStatus === 'PINGED') {
          return { ...item, pingStatus: 'CONFIRMED_IN_STOCK', lastConfirmed: today };
        }
        return { ...item, pingStatus: 'PINGED' };
      }),
    );
  };

  const handleConfirmStale = (stockId: string, inStock: boolean) => {
    const today = new Date().toISOString().slice(0, 10);
    setStock((prev) =>
      prev.map((item) =>
        item.id === stockId
          ? {
              ...item,
              pingStatus: inStock ? 'CONFIRMED_IN_STOCK' : 'OUT_OF_STOCK',
              lastConfirmed: inStock ? today : item.lastConfirmed,
            }
          : item,
      ),
    );
  };

  const handleReplaceUploaded = (records: StockRecord[]) => {
    setStock((prev) => [...prev.filter((r) => r.source !== 'UPLOADED'), ...records]);
  };

  const handleEditRecordText = (recordId: string, newRawText: string) => {
    setStock((prev) =>
      prev.map((r) =>
        r.id === recordId ? { ...r, rawText: newRawText, parsed: parsePart(newRawText) } : r,
      ),
    );
  };

  const handleResetDemo = () => {
    setStock(buildSeedStockRecords());
    setQuery(DEMO_SCENARIOS[0].query);
    setMachineName(DEMO_SCENARIOS[0].machine);
    setQuantityNeeded(1);
    setUrgency('LINE_DOWN_CRITICAL');
    setSos(null);
    channelRef.current?.broadcast({ type: 'RESET', sos: null, sentAt: Date.now() });
  };

  const openHolderWindow = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'holder');
    window.open(url.toString(), '_blank', 'noopener');
  };

  const claimedHolder = sos?.claim
    ? DEMO_HOLDERS.find((h) => h.id === sos.claim?.holderId) ?? null
    : null;
  const claimedStock = sos?.claim
    ? stock.find((s) => s.id === sos.claim?.stockId) ?? null
    : null;

  const elapsedSeconds = sos
    ? sos.claim
      ? (sos.claim.claimedAtMs - sos.createdAtMs) / 1000
      : (nowMs - sos.createdAtMs) / 1000
    : 0;

  // Dedicated Live-Synced Holder Tab View
  if (isStandaloneHolderTab) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <div className="brand-block">
            <span className="brand-mark">PS</span>
            <div>
              <h1>PartSOS · Live Holder Receiver</h1>
              <p className="topbar-sub">Synced via Browser BroadcastChannel — trigger an SOS in the main tab to see it appear live here.</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline-light"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete('view');
              window.location.href = url.toString();
            }}
          >
            Back to Full Console
          </button>
        </header>
        <main className="main-container">
          <HolderConsole
            key={sos?.id ?? 'idle-standalone'}
            sos={sos}
            matches={searchResult.matches}
            holders={DEMO_HOLDERS}
            allStock={stock}
            nowMs={nowMs}
            onClaim={handleClaim}
            onDecline={handleDecline}
            onConfirmStale={handleConfirmStale}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Top Mission-Control Bar */}
      <header className="topbar">
        <div className="brand-block">
          <span className="brand-mark" aria-hidden="true">PS</span>
          <div>
            <div className="brand-title-row">
              <h1>PartSOS</h1>
              <span className="event-tag">Junction 2027 · Vidarbha MIDC / MIHAN</span>
            </div>
            <p className="topbar-sub">
              Line-down emergency spare finder · Deterministic ISO/IEC compatibility rules · Zero AI · Fictional demo data
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className="stat-pill">
            {stock.length} parts · 3 families · {DEMO_HOLDERS.length - (uploadedRecords.length ? 0 : 1)} holders
          </span>
          <button type="button" className="btn btn-outline-light" onClick={openHolderWindow}>
            Open Holder Tab (Live Sync) ↗
          </button>
          <button type="button" className="btn btn-outline-light" onClick={handleResetDemo}>
            Reset Demo
          </button>
        </div>
      </header>

      {/* Navigation + Guided Demo Scenario Strip */}
      <div className="subbar">
        <nav className="nav-tabs" aria-label="Main views">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'console' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('console')}
          >
            1. Line-Down SOS &amp; Matcher
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'upload' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            2. Messy Excel (.xlsx/.csv) Intake {uploadedRecords.length > 0 ? `(${uploadedRecords.length})` : ''}
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'guide' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('guide')}
          >
            3. Engineering Rules &amp; GST Honesty
          </button>
        </nav>
      </div>

      <main className="main-container">
        {activeTab === 'console' && (
          <>
            {/* 1-Click Guided Judge Demo Scenarios */}
            <section className="scenario-strip" aria-label="Quick judge scenarios">
              <div className="scenario-label">2-Minute Judge Demos:</div>
              <div className="scenario-buttons">
                {DEMO_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className={`scenario-pill ${query === sc.query ? 'is-selected' : ''}`}
                    title={sc.summary}
                    onClick={() => {
                      setQuery(sc.query);
                      setMachineName(sc.machine);
                      if (sos) updateSosAndSync(null);
                    }}
                  >
                    <strong>{sc.label}</strong>
                    <span className="scenario-badge">{sc.badge}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Primary Split-Screen: Requester Left | Holder Receiver Right */}
            <div className="split-grid">
              {/* LEFT: Requester Console */}
              <section className="panel requester-panel">
                <div className="panel-header">
                  <div>
                    <span className="step-kicker">REQUESTER SIDE · {DEMO_REQUESTER.requesterCluster}</span>
                    <h2>Find Part or Broadcast Line-Down SOS</h2>
                  </div>
                  {sos && (
                    <div className={`live-clock ${sos.claim ? 'clock-stopped' : 'clock-running'}`} aria-live="polite">
                      {sos.claim ? `HELD IN ${formatStopwatch(elapsedSeconds)}` : `SOS LIVE · ${formatStopwatch(elapsedSeconds)}`}
                    </div>
                  )}
                </div>

                <div className="search-controls">
                  <div className="field-grow">
                    <label htmlFor="part-query" className="field-label">
                      Missing Part Designation or Spec (Bearing, V-Belt, or Sensor)
                    </label>
                    <input
                      id="part-query"
                      type="text"
                      className="query-input"
                      value={query}
                      placeholder="e.g. SKF 6205-2RS1 C3, Fenner B-54, Omron E2E-X2ME1"
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>

                  <div className="search-row-secondary">
                    <label className="field-grow">
                      <span className="field-label">Stopped Machine / Line</span>
                      <input
                        type="text"
                        value={machineName}
                        onChange={(e) => setMachineName(e.target.value)}
                      />
                    </label>
                    <label style={{ width: 78 }}>
                      <span className="field-label">Qty</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={quantityNeeded}
                        onChange={(e) => setQuantityNeeded(Math.max(1, Number(e.target.value)))}
                      />
                    </label>
                    <label>
                      <span className="field-label">Urgency</span>
                      <select
                        value={urgency}
                        onChange={(e) => setUrgency(e.target.value as UrgencyTier)}
                      >
                        <option value="LINE_DOWN_CRITICAL">Line Down (Critical)</option>
                        <option value="DEGRADED_HIGH">Degraded (High)</option>
                        <option value="PLANNED_NORMAL">Planned (Normal)</option>
                      </select>
                    </label>
                  </div>

                  <div className="sos-cta-row">
                    <button
                      type="button"
                      className="btn btn-danger btn-lg"
                      disabled={searchResult.matches.length === 0}
                      onClick={handleSendSos}
                    >
                      {sos && !sos.claim ? 'Re-Broadcast SOS Alert' : `Broadcast SOS to ${searchResult.matches.length} Matching Records`}
                    </button>
                    {sos && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => updateSosAndSync(null)}
                      >
                        Cancel / New SOS
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Parsed Query Transparency Bar */}
                <div className="parsed-query-box">
                  <div className="parsed-query-head">
                    <span className="badge badge-neutral">
                      Parsed Family: {searchResult.parsedQuery.family}
                    </span>
                    <span className="muted">HSN {searchResult.parsedQuery.hsnCode}</span>
                    {searchResult.parsedQuery.datasheetRef && (
                      <span className="muted">· {searchResult.parsedQuery.datasheetRef}</span>
                    )}
                  </div>
                  <div className="spec-chips">
                    {searchResult.parsedQuery.specs.family === 'BEARING' && (
                      <>
                        <span className="spec-chip">Code: {searchResult.parsedQuery.specs.basicCode}</span>
                        <span className="spec-chip">
                          Dims: {searchResult.parsedQuery.specs.boreMm ?? '?'}×{searchResult.parsedQuery.specs.odMm ?? '?'}×{searchResult.parsedQuery.specs.widthMm ?? '?'} mm
                        </span>
                        <span className="spec-chip">
                          Seal: {searchResult.parsedQuery.specs.closureRawSuffix ?? searchResult.parsedQuery.specs.closure}
                        </span>
                        <span className="spec-chip">
                          Clearance: {searchResult.parsedQuery.specs.clearanceExplicit ? searchResult.parsedQuery.specs.clearance : 'CN (default)'}
                        </span>
                      </>
                    )}
                    {searchResult.parsedQuery.specs.family === 'VBELT' && (
                      <>
                        <span className="spec-chip">Section {searchResult.parsedQuery.specs.profile}</span>
                        <span className="spec-chip">
                          Profile: {searchResult.parsedQuery.specs.topWidthMm}×{searchResult.parsedQuery.specs.heightMm} mm
                        </span>
                        <span className="spec-chip">
                          Length: {searchResult.parsedQuery.specs.lengthMm} mm ({searchResult.parsedQuery.specs.lengthType})
                        </span>
                      </>
                    )}
                    {searchResult.parsedQuery.specs.family === 'SENSOR' && (
                      <>
                        <span className="spec-chip">Thread: {searchResult.parsedQuery.specs.barrelThread}</span>
                        <span className="spec-chip">Output: {searchResult.parsedQuery.specs.output}</span>
                        <span className="spec-chip">Logic: {searchResult.parsedQuery.specs.logic}</span>
                        <span className="spec-chip">Sensing: {searchResult.parsedQuery.specs.sensingMm ?? '?'} mm</span>
                        <span className="spec-chip">Mount: {searchResult.parsedQuery.specs.mounting}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Match Summary + Privacy & Blocked Safety Toggles */}
                <div className="results-toolbar">
                  <div className="results-counts">
                    <span className="badge tier-exact">{exactCount} Exact Drop-In</span>
                    <span className="badge tier-verify">{verifyCount} Compatible (Verify)</span>
                    {searchResult.blockedLookalikes.length > 0 && (
                      <span className="badge tier-blocked">
                        {searchResult.blockedLookalikes.length} Dangerous Look-Alike Blocked
                      </span>
                    )}
                  </div>
                  <div className="toolbar-toggles">
                    <label className="tiny-toggle">
                      <input
                        type="checkbox"
                        checked={showBlocked}
                        onChange={(e) => setShowBlocked(e.target.checked)}
                      />
                      Show blocked safety mismatches
                    </label>
                    <label className="tiny-toggle">
                      <input
                        type="checkbox"
                        checked={revealBlindNames}
                        onChange={(e) => setRevealBlindNames(e.target.checked)}
                      />
                      Reveal blind factory names (demo)
                    </label>
                  </div>
                </div>

                {/* Matching Cards */}
                <div className="match-list">
                  {searchResult.matches.length === 0 ? (
                    <div className="empty-console">
                      <p className="empty-title">No compatible stock found.</p>
                      <p className="muted">
                        PartSOS never guesses silently. Try uploading a factory sheet in Tab 2 or testing one of the 1-click scenarios above.
                      </p>
                    </div>
                  ) : (
                    searchResult.matches.map((m) => (
                      <MatchCard
                        key={m.stock.id}
                        result={m}
                        revealIdentity={revealBlindNames}
                        isClaimedThisStock={sos?.claim?.stockId === m.stock.id}
                        onPingStale={handlePingStale}
                      />
                    ))
                  )}
                </div>

                {/* Blocked Look-Alikes Section (Proves deterministic safety vs naive fuzzy/AI search!) */}
                {showBlocked && searchResult.blockedLookalikes.length > 0 && (
                  <div className="blocked-section">
                    <h3 className="blocked-heading">
                      Safety Gate: Same-Family Look-Alikes Explicitly Blocked ({searchResult.blockedLookalikes.length})
                    </h3>
                    <p className="muted" style={{ marginBottom: 8 }}>
                      Naive fuzzy search or LLMs often recommend these because the text looks nearly identical. PartSOS blocks them deterministically.
                    </p>
                    {searchResult.blockedLookalikes.map((b) => (
                      <MatchCard
                        key={b.stock.id}
                        result={b}
                        revealIdentity={revealBlindNames}
                        isClaimedThisStock={false}
                        onPingStale={handlePingStale}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* RIGHT: Holder Dispatch Receiver Console */}
              <HolderConsole
                key={sos?.id ?? 'idle-main'}
                sos={sos}
                matches={searchResult.matches}
                holders={DEMO_HOLDERS}
                allStock={stock}
                nowMs={nowMs}
                onClaim={handleClaim}
                onDecline={handleDecline}
                onConfirmStale={handleConfirmStale}
              />
            </div>

            {/* Post-Claim: Transparent Downtime Calculator + Printable Rule 55 Transfer Sheet */}
            {sos && sos.claim && claimedHolder && claimedStock && (
              <TransferSheet key={`${sos.id}-${sos.claim.stockId}`} sos={sos} holder={claimedHolder} stock={claimedStock} />
            )}
          </>
        )}

        {activeTab === 'upload' && (
          <UploadPanel
            uploadedRecords={uploadedRecords}
            onReplaceUploaded={handleReplaceUploaded}
            onEditRecordText={handleEditRecordText}
          />
        )}

        {activeTab === 'guide' && <EngineeringGuide />}
      </main>

      <footer className="app-footer">
        <span>
          PartSOS · Built for Junction 2027 (Advantage Vidarbha, AID Nagpur) · Static client-side app (zero cold starts, zero API keys, zero AI).
        </span>
        <span>
          Compatibility output is engineering assistance — confirm physical specs &amp; statutory GST paperwork before use.
        </span>
      </footer>
    </div>
  );
}
