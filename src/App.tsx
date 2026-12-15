import { useEffect, useMemo, useRef, useState } from 'react';
import {
  clearAllLocalData,
  loadHolders,
  loadRequester,
  loadSos,
  loadStock,
  saveHolders,
  saveRequester,
  saveSos,
  saveStock,
  type RequesterProfile,
} from './data/localStore';
import { searchInventory } from './engine/matcher';
import { parsePart } from './engine/parsePart';
import type { Holder, SosRequest, StockRecord, UrgencyTier } from './engine/types';
import { createLiveChannel } from './sos/sync';
import { BrandLogo } from './ui/BrandLogo';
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
  const [requester, setRequester] = useState<RequesterProfile>(() => loadRequester());
  const [showRequesterForm, setShowRequesterForm] = useState(false);
  const [holders, setHolders] = useState<Holder[]>(() => loadHolders());
  const [stock, setStock] = useState<StockRecord[]>(() => loadStock());
  const [query, setQuery] = useState(() => loadSos()?.queryRaw ?? '');
  const [machineName, setMachineName] = useState(
    () => loadSos()?.machineName || loadRequester().defaultMachine,
  );
  const [quantityNeeded, setQuantityNeeded] = useState(1);
  const [urgency, setUrgency] = useState<UrgencyTier>('LINE_DOWN_CRITICAL');
  const [showBlocked, setShowBlocked] = useState(true);
  const [revealBlindNames, setRevealBlindNames] = useState(false);
  const [sos, setSos] = useState<SosRequest | null>(() => loadSos());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const holdersRef = useRef(holders);
  const stockRef = useRef(stock);
  const requesterRef = useRef(requester);

  useEffect(() => {
    holdersRef.current = holders;
    stockRef.current = stock;
    requesterRef.current = requester;
  }, [holders, stock, requester]);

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
        saveSos(msg.sos);
        if (msg.sos) {
          setQuery(msg.sos.queryRaw);
          setMachineName(msg.sos.machineName);
        }
      } else if (msg.type === 'STATE_SYNC') {
        setHolders(msg.holders);
        setStock(msg.stock);
        setRequester(msg.requester);
      } else if (msg.type === 'RESET') {
        setSos(null);
        setHolders([]);
        setStock([]);
      }
    });
    channelRef.current = ch;
    return () => ch.close();
  }, []);

  const syncStateToTabs = (
    nextHolders: Holder[],
    nextStock: StockRecord[],
    nextRequester: RequesterProfile,
  ) => {
    channelRef.current?.broadcast({
      type: 'STATE_SYNC',
      holders: nextHolders,
      stock: nextStock,
      requester: nextRequester,
      sentAt: Date.now(),
    });
  };

  const searchResult = useMemo(
    () => (query.trim() ? searchInventory(query, stock, holders, nowMs) : null),
    [query, stock, holders, nowMs],
  );

  const exactCount =
    searchResult?.matches.filter((m) => m.evaluation.tier === 'EXACT_DROP_IN').length ?? 0;
  const verifyCount =
    searchResult?.matches.filter((m) => m.evaluation.tier === 'COMPATIBLE_VERIFY').length ?? 0;

  const updateSosAndSync = (nextSos: SosRequest | null) => {
    setSos(nextSos);
    saveSos(nextSos);
    channelRef.current?.broadcast({
      type: 'SOS_UPDATED',
      sos: nextSos,
      sentAt: Date.now(),
    });
  };

  const handleUpdateRequester = (patch: Partial<RequesterProfile>) => {
    const next = { ...requesterRef.current, ...patch };
    requesterRef.current = next;
    setRequester(next);
    saveRequester(next);
    syncStateToTabs(holdersRef.current, stockRef.current, next);
  };

  const handleAddHolder = (holder: Holder) => {
    const next = [...holdersRef.current, holder];
    holdersRef.current = next;
    setHolders(next);
    saveHolders(next);
    syncStateToTabs(next, stockRef.current, requesterRef.current);
  };

  const handleRemoveHolder = (holderId: string) => {
    const nextHolders = holdersRef.current.filter((h) => h.id !== holderId);
    const nextStock = stockRef.current.filter((s) => s.holderId !== holderId);
    holdersRef.current = nextHolders;
    stockRef.current = nextStock;
    setHolders(nextHolders);
    setStock(nextStock);
    saveHolders(nextHolders);
    saveStock(nextStock);
    syncStateToTabs(nextHolders, nextStock, requesterRef.current);
  };

  const handleAddStockRecords = (records: StockRecord[], replaceHolderId?: string) => {
    const curStock = stockRef.current;
    const nextStock = replaceHolderId
      ? [...curStock.filter((r) => r.holderId !== replaceHolderId), ...records]
      : [...curStock, ...records];
    stockRef.current = nextStock;
    setStock(nextStock);
    saveStock(nextStock);
    syncStateToTabs(holdersRef.current, nextStock, requesterRef.current);
  };

  const handleRemoveStockRecord = (recordId: string) => {
    const nextStock = stockRef.current.filter((r) => r.id !== recordId);
    stockRef.current = nextStock;
    setStock(nextStock);
    saveStock(nextStock);
    syncStateToTabs(holdersRef.current, nextStock, requesterRef.current);
  };

  const handleEditRecordText = (recordId: string, newRawText: string) => {
    const nextStock = stockRef.current.map((r) =>
      r.id === recordId ? { ...r, rawText: newRawText, parsed: parsePart(newRawText) } : r,
    );
    stockRef.current = nextStock;
    setStock(nextStock);
    saveStock(nextStock);
    syncStateToTabs(holdersRef.current, nextStock, requesterRef.current);
  };

  const handleSendSos = () => {
    if (!searchResult) return;
    const createdAtMs = Date.now();
    const nextSos: SosRequest = {
      id: `SOS-${String(createdAtMs).slice(-6)}`,
      createdAtMs,
      requesterName: requester.requesterName.trim() || 'Maintenance Team',
      requesterFactory: requester.requesterFactory.trim() || 'Requesting Plant',
      requesterCluster: requester.requesterCluster.trim() || 'Local Industrial Area',
      requesterGstin: requester.requesterGstin.trim(),
      requesterAddress: requester.requesterAddress.trim() || 'Address not specified',
      machineName: machineName.trim() || 'Stopped Machine / Line',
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
    mode: 'DIRECT_TAX_INVOICE' | 'BORROW_AND_REPLACE';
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
    const nextStock = stockRef.current.map((item) => {
      if (item.id !== stockId) return item;
      if (item.pingStatus === 'PINGED') {
        return { ...item, pingStatus: 'CONFIRMED_IN_STOCK' as const, lastConfirmed: today };
      }
      return { ...item, pingStatus: 'PINGED' as const };
    });
    stockRef.current = nextStock;
    setStock(nextStock);
    saveStock(nextStock);
    syncStateToTabs(holdersRef.current, nextStock, requesterRef.current);
  };

  const handleConfirmStale = (stockId: string, inStock: boolean) => {
    const today = new Date().toISOString().slice(0, 10);
    const nextStock = stockRef.current.map((item) =>
      item.id === stockId
        ? {
            ...item,
            pingStatus: inStock ? ('CONFIRMED_IN_STOCK' as const) : ('OUT_OF_STOCK' as const),
            lastConfirmed: inStock ? today : item.lastConfirmed,
          }
        : item,
    );
    stockRef.current = nextStock;
    setStock(nextStock);
    saveStock(nextStock);
    syncStateToTabs(holdersRef.current, nextStock, requesterRef.current);
  };

  const handleClearAll = () => {
    clearAllLocalData();
    setHolders([]);
    setStock([]);
    setSos(null);
    setQuery('');
    setMachineName('');
    setQuantityNeeded(1);
    setUrgency('LINE_DOWN_CRITICAL');
    channelRef.current?.broadcast({ type: 'RESET', sos: null, sentAt: Date.now() });
  };

  const openHolderWindow = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'holder');
    window.open(url.toString(), '_blank', 'noopener');
  };

  const claimedHolder = sos?.claim
    ? holders.find((h) => h.id === sos.claim?.holderId) ?? null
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
          <div className="topbar-inner">
            <div className="brand-block">
              <span className="brand-mark">
                <BrandLogo size={38} />
              </span>
              <div>
                <h1 className="brand-wordmark">
                  Part<span className="brand-sos">SOS</span> <span className="brand-divider">/</span> Live Holder Receiver
                </h1>
                <p className="topbar-sub">
                  Real-time storekeeper dispatch receiver · Multi-tab local sync
                </p>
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
          </div>
        </header>
        <main className="main-container">
          <HolderConsole
            key={sos?.id ?? 'idle-standalone'}
            sos={sos}
            matches={searchResult?.matches ?? []}
            holders={holders}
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
      {/* Top Operations Header */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-block">
            <span className="brand-mark" aria-hidden="true">
              <BrandLogo size={38} />
            </span>
            <div>
              <div className="brand-title-row">
                <h1 className="brand-wordmark">
                  Part<span className="brand-sos">SOS</span>
                </h1>
                <span className="event-tag">ISO 15 · ISO 4184 · IEC 60947-5-2</span>
              </div>
              <p className="topbar-sub">
                Industrial spare-part compatibility &amp; emergency dispatch console
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="stat-pill">
              {stock.length} {stock.length === 1 ? 'part' : 'parts'} · {holders.length}{' '}
              {holders.length === 1 ? 'store' : 'stores'}
            </span>
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={() => setShowRequesterForm((v) => !v)}
            >
              {showRequesterForm ? 'Hide Plant Profile' : 'Plant Profile'}
            </button>
            <button type="button" className="btn btn-outline-light" onClick={openHolderWindow}>
              Holder Console ↗
            </button>
            {(stock.length > 0 || holders.length > 0 || sos) && (
              <button type="button" className="btn btn-outline-light" onClick={handleClearAll}>
                Clear Data
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Navigation */}
      <div className="subbar">
        <nav className="nav-tabs" aria-label="Main views">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'console' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('console')}
          >
            01 / Line-Down SOS &amp; Matcher
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'upload' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            02 / Stores &amp; Excel (.xlsx/.csv) Intake ({stock.length})
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'guide' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('guide')}
          >
            03 / Engineering Rules &amp; GST Honesty
          </button>
        </nav>
      </div>

      <main className="main-container">
        {showRequesterForm && (
          <section className="panel" style={{ marginBottom: 18 }}>
            <div className="panel-header">
              <div>
                <span className="step-kicker">YOUR PLANT / REQUESTER DETAILS (SAVED LOCALLY)</span>
                <h2>Requester Profile for SOS &amp; Rule 55 Transfer Sheet</h2>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => setShowRequesterForm(false)}
              >
                Done
              </button>
            </div>
            <div className="form-grid-compact">
              <label>
                <span>Factory / Company Name</span>
                <input
                  placeholder="Your factory name"
                  value={requester.requesterFactory}
                  onChange={(e) => handleUpdateRequester({ requesterFactory: e.target.value })}
                />
              </label>
              <label>
                <span>Contact Name &amp; Role</span>
                <input
                  placeholder="Maintenance Head"
                  value={requester.requesterName}
                  onChange={(e) => handleUpdateRequester({ requesterName: e.target.value })}
                />
              </label>
              <label>
                <span>Industrial Cluster / Area</span>
                <input
                  placeholder="e.g. Hingna MIDC, Nagpur"
                  value={requester.requesterCluster}
                  onChange={(e) => handleUpdateRequester({ requesterCluster: e.target.value })}
                />
              </label>
              <label>
                <span>Plant GSTIN</span>
                <input
                  placeholder="27..."
                  value={requester.requesterGstin}
                  onChange={(e) => handleUpdateRequester({ requesterGstin: e.target.value.toUpperCase() })}
                />
              </label>
              <label>
                <span>Plant Address</span>
                <input
                  placeholder="Plot / Road / Pin"
                  value={requester.requesterAddress}
                  onChange={(e) => handleUpdateRequester({ requesterAddress: e.target.value })}
                />
              </label>
            </div>
          </section>
        )}

        {activeTab === 'console' && (
          <>
            {stock.length === 0 && (
              <section className="scenario-strip" aria-label="Getting started">
                <div className="scenario-label">NO LOCAL INVENTORY YET</div>
                <div style={{ flex: 1, fontSize: '0.84rem' }}>
                  Add your stores &amp; parts in <strong>02 / Stores &amp; Excel Intake</strong> (upload an <code>.xlsx</code>/<code>.csv</code> register, paste rows, or quick-add parts) to start matching.
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setActiveTab('upload')}
                >
                  Add Stores &amp; Stock →
                </button>
              </section>
            )}

            {/* Primary Split-Screen: Requester Left | Holder Receiver Right */}
            <div className="split-grid">
              {/* LEFT: Requester Console */}
              <section className="panel requester-panel">
                <div className="panel-header">
                  <div>
                    <span className="step-kicker">
                      REQUESTER SIDE · {requester.requesterCluster || 'CONFIGURE PLANT PROFILE'}
                    </span>
                    <h2>Find Part or Broadcast Line-Down SOS</h2>
                  </div>
                  {sos && (
                    <div
                      className={`live-clock ${sos.claim ? 'clock-stopped' : 'clock-running'}`}
                      aria-live="polite"
                    >
                      {sos.claim
                        ? `HELD IN ${formatStopwatch(elapsedSeconds)}`
                        : `SOS LIVE · ${formatStopwatch(elapsedSeconds)}`}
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
                      placeholder="Enter part code: e.g. SKF 6205-2RS1 C3, Fenner B-54, Omron E2E-X2ME1"
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>

                  <div className="search-row-secondary">
                    <label className="field-grow">
                      <span className="field-label">Stopped Machine / Line</span>
                      <input
                        type="text"
                        placeholder="e.g. Hydraulic Press #4"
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
                      disabled={!searchResult || searchResult.matches.length === 0}
                      onClick={handleSendSos}
                    >
                      {sos && !sos.claim
                        ? 'Re-Broadcast SOS Alert'
                        : `Broadcast SOS to ${searchResult?.matches.length ?? 0} Matching Records`}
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
                {searchResult && (
                  <>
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
                            <span className="spec-chip">
                              Code: {searchResult.parsedQuery.specs.basicCode}
                            </span>
                            <span className="spec-chip">
                              Dims: {searchResult.parsedQuery.specs.boreMm ?? '?'}×
                              {searchResult.parsedQuery.specs.odMm ?? '?'}×
                              {searchResult.parsedQuery.specs.widthMm ?? '?'} mm
                            </span>
                            <span className="spec-chip">
                              Seal:{' '}
                              {searchResult.parsedQuery.specs.closureRawSuffix ??
                                searchResult.parsedQuery.specs.closure}
                            </span>
                            <span className="spec-chip">
                              Clearance:{' '}
                              {searchResult.parsedQuery.specs.clearanceExplicit
                                ? searchResult.parsedQuery.specs.clearance
                                : 'CN (default)'}
                            </span>
                          </>
                        )}
                        {searchResult.parsedQuery.specs.family === 'VBELT' && (
                          <>
                            <span className="spec-chip">
                              Section {searchResult.parsedQuery.specs.profile}
                            </span>
                            <span className="spec-chip">
                              Profile: {searchResult.parsedQuery.specs.topWidthMm}×
                              {searchResult.parsedQuery.specs.heightMm} mm
                            </span>
                            <span className="spec-chip">
                              Length: {searchResult.parsedQuery.specs.lengthMm} mm (
                              {searchResult.parsedQuery.specs.lengthType})
                            </span>
                          </>
                        )}
                        {searchResult.parsedQuery.specs.family === 'SENSOR' && (
                          <>
                            <span className="spec-chip">
                              Thread: {searchResult.parsedQuery.specs.barrelThread}
                            </span>
                            <span className="spec-chip">
                              Output: {searchResult.parsedQuery.specs.output}
                            </span>
                            <span className="spec-chip">
                              Logic: {searchResult.parsedQuery.specs.logic}
                            </span>
                            <span className="spec-chip">
                              Sensing: {searchResult.parsedQuery.specs.sensingMm ?? '?'} mm
                            </span>
                            <span className="spec-chip">
                              Mount: {searchResult.parsedQuery.specs.mounting}
                            </span>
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
                          Reveal blind store names
                        </label>
                      </div>
                    </div>

                    {/* Matching Cards */}
                    <div className="match-list">
                      {searchResult.matches.length === 0 ? (
                        <div className="empty-console">
                          <p className="empty-title">No compatible stock found in local stores.</p>
                          <p className="muted">
                            PartSOS never guesses silently. Add stores or upload a stock register in Tab 02.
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

                    {/* Blocked Look-Alikes Section */}
                    {showBlocked && searchResult.blockedLookalikes.length > 0 && (
                      <div className="blocked-section">
                        <h3 className="blocked-heading">
                          Safety Gate: Same-Family Look-Alikes Explicitly Blocked (
                          {searchResult.blockedLookalikes.length})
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
                  </>
                )}
              </section>

              {/* RIGHT: Holder Dispatch Receiver Console */}
              <HolderConsole
                key={sos?.id ?? 'idle-main'}
                sos={sos}
                matches={searchResult?.matches ?? []}
                holders={holders}
                allStock={stock}
                nowMs={nowMs}
                onClaim={handleClaim}
                onDecline={handleDecline}
                onConfirmStale={handleConfirmStale}
              />
            </div>

            {/* Post-Claim: Transparent Downtime Calculator + Printable Rule 55 Transfer Sheet */}
            {sos && sos.claim && claimedHolder && claimedStock && (
              <TransferSheet
                key={`${sos.id}-${sos.claim.stockId}`}
                sos={sos}
                holder={claimedHolder}
                stock={claimedStock}
              />
            )}
          </>
        )}

        {activeTab === 'upload' && (
          <UploadPanel
            holders={holders}
            allStock={stock}
            onAddHolder={handleAddHolder}
            onRemoveHolder={handleRemoveHolder}
            onAddStockRecords={handleAddStockRecords}
            onRemoveStockRecord={handleRemoveStockRecord}
            onEditRecordText={handleEditRecordText}
          />
        )}

        {activeTab === 'guide' && <EngineeringGuide />}
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <div className="footer-left">
            <div className="footer-brand-line">
              <span className="footer-wordmark">
                Part<span className="footer-sos">SOS</span>
              </span>
              <span className="footer-sep">·</span>
              <span>Industrial Spare-Part Compatibility &amp; Dispatch</span>
            </div>
            <p className="footer-disclaimer">
              Engineering assistance only — verify OEM datasheets, physical dimensions, and statutory GST documents before installation.
            </p>
          </div>
          <div className="footer-right">
            <a
              className="footer-repo-link"
              href="https://github.com/SynthReaper/PartSOS"
              target="_blank"
              rel="noreferrer"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              <span>github.com/SynthReaper/PartSOS</span>
            </a>
            <span className="footer-meta-tag">Client-side · Local browser storage</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
