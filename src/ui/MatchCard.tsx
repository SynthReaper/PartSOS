import { useState } from 'react';
import type { MatchResult } from '../engine/types';

interface MatchCardProps {
  result: MatchResult;
  revealIdentity: boolean;
  isClaimedThisStock: boolean;
  onPingStale: (stockId: string) => void;
}

export function MatchCard({
  result,
  revealIdentity,
  isClaimedThisStock,
  onPingStale,
}: MatchCardProps) {
  const [expanded, setExpanded] = useState(result.evaluation.tier === 'COMPATIBLE_VERIFY');
  const { stock, holder, evaluation, isStale, daysSinceConfirmed } = result;

  const tierClass =
    evaluation.tier === 'EXACT_DROP_IN'
      ? 'tier-exact'
      : evaluation.tier === 'COMPATIBLE_VERIFY'
        ? 'tier-verify'
        : 'tier-blocked';

  const tierLabel =
    evaluation.tier === 'EXACT_DROP_IN'
      ? 'Exact Drop-In'
      : evaluation.tier === 'COMPATIBLE_VERIFY'
        ? 'Compatible — Verify'
        : 'Blocked — Not Compatible';

  const holderDisplay = revealIdentity || isClaimedThisStock ? holder.displayName : holder.blindAlias;

  return (
    <article className={`match-card ${tierClass} ${isClaimedThisStock ? 'is-claimed' : ''}`}>
      <div className="match-head">
        <div className="match-title-group">
          <span className={`badge ${tierClass}`}>{tierLabel}</span>
          {evaluation.isTextFallbackOnly && (
            <span className="badge badge-neutral">Text Similarity Only</span>
          )}
          <code className="part-code">{stock.rawText}</code>
        </div>
        <div className="match-meta-right">
          <span className="pill-distance">
            {holder.distanceKm} km · ~{holder.etaMinutes} min
          </span>
          <span className="pill-qty">Qty: {stock.quantity ?? '?'}</span>
        </div>
      </div>

      <p className="match-headline">{evaluation.headline}</p>

      <div className="match-subrow">
        <span>
          <strong>{holderDisplay}</strong>
          {!revealIdentity && !isClaimedThisStock && (
            <span className="privacy-tag" title="Exact factory identity stays hidden until holder confirms physical stock">
              Blind stock
            </span>
          )}
        </span>
        <span className="muted">
          Last confirmed: {stock.lastConfirmed} ({daysSinceConfirmed}d ago)
        </span>
        {stock.unitPriceInr !== null && (
          <span className="muted">Est. ₹{stock.unitPriceInr.toLocaleString('en-IN')}</span>
        )}
      </div>

      {isStale && stock.pingStatus !== 'CONFIRMED_IN_STOCK' && (
        <div className="stale-banner">
          <span>
            Stale stock (&gt;30 days old) — confirm shelf availability before dispatching a runner.
          </span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => onPingStale(stock.id)}
          >
            {stock.pingStatus === 'PINGED' ? 'Mark Confirmed (Yes)' : 'Ping Holder: Still have it?'}
          </button>
        </div>
      )}

      {stock.pingStatus === 'CONFIRMED_IN_STOCK' && (
        <div className="fresh-banner">
          Shelf availability re-confirmed today by storekeeper.
        </div>
      )}

      {evaluation.warnings.length > 0 && (
        <ul className="warning-list">
          {evaluation.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      {evaluation.rejectionReasons.length > 0 && (
        <ul className="rejection-list">
          {evaluation.rejectionReasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      <div className="match-footer">
        <button
          type="button"
          className="link-btn"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? 'Hide spec comparison' : `Inspect ${evaluation.comparisons.length} engineering checks`}
        </button>
        {stock.parsed.datasheetRef && (
          <span className="muted datasheet-ref">
            Ref: {stock.parsed.datasheetRef}
          </span>
        )}
      </div>

      {expanded && evaluation.comparisons.length > 0 && (
        <div className="comparison-wrap">
          <table className="spec-table">
            <thead>
              <tr>
                <th>Attribute</th>
                <th>Requested</th>
                <th>In Stock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.comparisons.map((row) => (
                <tr key={row.attribute}>
                  <td>{row.attribute}</td>
                  <td>{row.requested}</td>
                  <td>{row.candidate}</td>
                  <td>
                    <span className={`status-dot status-${row.status.toLowerCase()}`}>
                      {row.status}
                    </span>
                    {row.note && <div className="cell-note">{row.note}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="verify-disclaimer">
            Engineering verification required: confirm physical etching/label against OEM datasheet before fitting.
          </p>
        </div>
      )}
    </article>
  );
}
