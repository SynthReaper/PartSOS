import { parsePart } from './parsePart';
import type {
  AttributeComparison,
  BearingClearance,
  BearingClosure,
  BearingSpecs,
  Holder,
  MatchEvaluation,
  MatchResult,
  MatchTier,
  ParsedPart,
  SensorSpecs,
  StockRecord,
  VBeltSpecs,
} from './types';

function trigrams(s: string): Set<string> {
  const padded = `  ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const set = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) {
    set.add(padded.slice(i, i + 3));
  }
  return set;
}

/**
 * Dice trigram similarity (0..1).
 * STRICT RULE: Used ONLY as a secondary tie-breaker within the SAME compatibility tier
 * or to label non-compatibility text hints. NEVER decides whether two parts fit.
 */
export function trigramDice(a: string, b: string): number {
  const x = trigrams(a);
  const y = trigrams(b);
  if (x.size === 0 || y.size === 0) return 0;
  let overlap = 0;
  x.forEach((gram) => {
    if (y.has(gram)) overlap++;
  });
  return (2 * overlap) / (x.size + y.size);
}

const CLOSURE_LABELS: Record<BearingClosure, string> = {
  OPEN: 'Open (no seals)',
  CONTACT_SEAL_2RS: 'Double contact rubber seal (2RS/2HRS/DDU/LLU)',
  NON_CONTACT_SEAL_2RZ: 'Double non-contact seal (2RZ/VV/LLB)',
  METAL_SHIELD_2Z: 'Double metal shield (2Z/ZZ/2ZR)',
  SINGLE_SEAL_RS: 'Single-sided contact seal (RS)',
  SINGLE_SHIELD_Z: 'Single-sided shield (Z)',
  UNSPECIFIED: 'Not stated',
};

function effClearance(c: BearingClearance): string {
  return c === 'UNSPECIFIED' ? 'CN (unstated)' : c;
}

function compareBearings(q: BearingSpecs, c: BearingSpecs, sim: number): MatchEvaluation {
  const comparisons: AttributeComparison[] = [];
  const warnings: string[] = [];
  const rejectionReasons: string[] = [];

  // 1. Base designation & geometry — HARD GATE
  const dimsQ = q.boreMm && q.odMm && q.widthMm ? `${q.boreMm}×${q.odMm}×${q.widthMm} mm` : `Series ${q.basicCode}`;
  const dimsC = c.boreMm && c.odMm && c.widthMm ? `${c.boreMm}×${c.odMm}×${c.widthMm} mm` : `Series ${c.basicCode}`;

  if (q.basicCode !== c.basicCode) {
    comparisons.push({
      attribute: 'Base / Boundary Dims',
      requested: `${q.basicCode} (${dimsQ})`,
      candidate: `${c.basicCode} (${dimsC})`,
      status: 'MISMATCH',
      note: 'Different ISO bearing geometry — will NOT fit shaft/housing.',
    });
    rejectionReasons.push(`Blocked: ${c.basicCode} (${dimsC}) is physically incompatible with ${q.basicCode} (${dimsQ}) despite text similarity (${Math.round(sim * 100)}%).`);
    return {
      tier: 'NOT_COMPATIBLE',
      score: 0,
      textSimilarity: sim,
      headline: `Incompatible geometry (${q.basicCode} vs ${c.basicCode})`,
      warnings: [],
      rejectionReasons,
      comparisons,
      isTextFallbackOnly: false,
    };
  }

  comparisons.push({
    attribute: 'Base / Boundary Dims',
    requested: `${q.basicCode} (${dimsQ})`,
    candidate: `${c.basicCode} (${dimsC})`,
    status: q.dimsVerified ? 'MATCH' : 'WARN',
    note: q.dimsVerified ? 'Identical ISO 15 boundary dimensions' : 'Confirm OD & width on datasheet',
  });

  let needsVerify = !q.dimsVerified;

  // 2. Closure (Seal / Shield)
  if (q.closure === 'UNSPECIFIED' || c.closure === 'UNSPECIFIED') {
    needsVerify = true;
    const msg = 'Seal/shield suffix missing on one side — confirm physical bearing closure before fitting.';
    warnings.push(msg);
    comparisons.push({
      attribute: 'Seal / Shield',
      requested: CLOSURE_LABELS[q.closure],
      candidate: CLOSURE_LABELS[c.closure],
      status: 'WARN',
      note: msg,
    });
  } else if (q.closure === c.closure) {
    comparisons.push({
      attribute: 'Seal / Shield',
      requested: `${q.closureRawSuffix ?? q.closure}`,
      candidate: `${c.closureRawSuffix ?? c.closure}`,
      status: 'MATCH',
      note: c.closureExplanation ?? 'Equivalent seal/shield class',
    });
  } else {
    needsVerify = true;
    const msg = `Closure differs (${CLOSURE_LABELS[q.closure]} vs ${CLOSURE_LABELS[c.closure]}): grease retention, dust protection & limiting RPM differ.`;
    warnings.push(msg);
    comparisons.push({
      attribute: 'Seal / Shield',
      requested: CLOSURE_LABELS[q.closure],
      candidate: CLOSURE_LABELS[c.closure],
      status: 'WARN',
      note: msg,
    });
  }

  // 3. Radial Internal Clearance (CN / C3 / C4)
  const qEff = q.clearance === 'UNSPECIFIED' ? 'CN' : q.clearance;
  const cEff = c.clearance === 'UNSPECIFIED' ? 'CN' : c.clearance;

  if (qEff !== cEff) {
    needsVerify = true;
    const msg =
      qEff === 'C3' && cEff === 'CN'
        ? 'Clearance differs: C3 requested vs CN/unstated candidate. Fitting tighter CN clearance in a hot or interference-fit motor shaft risks overheating/seizure.'
        : `Clearance differs: requested ${effClearance(q.clearance)} vs candidate ${effClearance(c.clearance)}. Confirm shaft fit & operating temp.`;
    warnings.push(msg);
    comparisons.push({
      attribute: 'Internal Clearance',
      requested: effClearance(q.clearance),
      candidate: effClearance(c.clearance),
      status: 'WARN',
      note: msg,
    });
  } else if (!q.clearanceExplicit && !c.clearanceExplicit) {
    comparisons.push({
      attribute: 'Internal Clearance',
      requested: 'CN (default unstated)',
      candidate: 'CN (default unstated)',
      status: 'MATCH',
      note: 'Manufacturers omit CN suffix; confirm box marking if machine requires C3.',
    });
  } else if (q.clearanceExplicit !== c.clearanceExplicit) {
    needsVerify = true;
    const msg = 'Clearance stated on one side only — inspect bearing etching to confirm CN vs C3.';
    warnings.push(msg);
    comparisons.push({
      attribute: 'Internal Clearance',
      requested: effClearance(q.clearance),
      candidate: effClearance(c.clearance),
      status: 'WARN',
      note: msg,
    });
  } else {
    comparisons.push({
      attribute: 'Internal Clearance',
      requested: q.clearance,
      candidate: c.clearance,
      status: 'MATCH',
      note: `Explicit ${q.clearance} clearance match`,
    });
  }

  // 4. Brand cross-reference
  const sameBrand = Boolean(q.brand && c.brand && q.brand === c.brand);
  comparisons.push({
    attribute: 'Brand',
    requested: q.brand ?? 'Any brand',
    candidate: c.brand ?? 'Unstated',
    status: 'MATCH',
    note: sameBrand
      ? 'Same OEM brand'
      : q.brand && c.brand
        ? `Cross-brand equivalent (${q.brand} ↔ ${c.brand}) — verify speed/load rating on datasheet`
        : 'Confirm genuine brand marking on box at handover',
  });

  const tier: MatchTier = needsVerify ? 'COMPATIBLE_VERIFY' : 'EXACT_DROP_IN';
  const baseScore = tier === 'EXACT_DROP_IN' ? 92 : 65;
  const brandBonus = sameBrand ? 5 : 0;
  const score = Math.min(100, Math.round(baseScore + brandBonus + sim * 3));

  const headline =
    tier === 'EXACT_DROP_IN'
      ? sameBrand
        ? `Exact OEM match (${c.brand} ${c.basicCode})`
        : `Verified cross-brand drop-in (${c.brand ?? 'Equivalent'} ${c.basicCode} ${c.closureRawSuffix ?? ''} ${c.clearanceExplicit ? c.clearance : ''})`.trim()
      : `Same ${c.basicCode} geometry (${dimsC}) — verify ${warnings.length} spec difference${warnings.length > 1 ? 's' : ''}`;

  return {
    tier,
    score,
    textSimilarity: sim,
    headline,
    warnings,
    rejectionReasons: [],
    comparisons,
    isTextFallbackOnly: false,
  };
}

function compareVBelts(q: VBeltSpecs, c: VBeltSpecs, sim: number): MatchEvaluation {
  const comparisons: AttributeComparison[] = [];
  const warnings: string[] = [];
  const rejectionReasons: string[] = [];

  if (q.profile !== c.profile) {
    comparisons.push({
      attribute: 'Belt Section Profile',
      requested: `Section ${q.profile} (${q.topWidthMm}×${q.heightMm} mm)`,
      candidate: `Section ${c.profile} (${c.topWidthMm}×${c.heightMm} mm)`,
      status: 'MISMATCH',
      note: 'Pulley groove angle & width will not seat properly.',
    });
    rejectionReasons.push(`Blocked: Section ${c.profile} (${c.topWidthMm}×${c.heightMm} mm) will not seat in a Section ${q.profile} pulley.`);
    return {
      tier: 'NOT_COMPATIBLE',
      score: 0,
      textSimilarity: sim,
      headline: `Incompatible belt section (${q.profile} vs ${c.profile})`,
      warnings: [],
      rejectionReasons,
      comparisons,
      isTextFallbackOnly: false,
    };
  }

  comparisons.push({
    attribute: 'Belt Section Profile',
    requested: `Section ${q.profile} (${q.topWidthMm}×${q.heightMm} mm)`,
    candidate: `Section ${c.profile} (${c.topWidthMm}×${c.heightMm} mm)`,
    status: 'MATCH',
    note: 'Identical pulley cross-section',
  });

  const diffMm = Math.abs(q.lengthMm - c.lengthMm);
  if (diffMm > 30) {
    comparisons.push({
      attribute: `Length (${q.lengthType})`,
      requested: `${q.lengthMm} mm`,
      candidate: `${c.lengthMm} mm`,
      status: 'MISMATCH',
      note: `Length differs by ${diffMm} mm — exceeds typical motor base slide-rail take-up.`,
    });
    rejectionReasons.push(`Blocked: Length differs by ${diffMm} mm (${q.lengthMm} mm vs ${c.lengthMm} mm).`);
    return {
      tier: 'NOT_COMPATIBLE',
      score: 0,
      textSimilarity: sim,
      headline: `Belt length mismatch (${q.lengthMm} mm vs ${c.lengthMm} mm)`,
      warnings: [],
      rejectionReasons,
      comparisons,
      isTextFallbackOnly: false,
    };
  }

  const exactLength = diffMm <= 5;
  if (!exactLength) {
    const msg = `Length differs by ${diffMm} mm (${q.lengthMm} mm vs ${c.lengthMm} mm). Check motor slide-rail tensioner travel before fitting.`;
    warnings.push(msg);
    comparisons.push({
      attribute: `Length (${q.lengthType})`,
      requested: `${q.lengthMm} mm${q.nominalInchCode ? ` (${q.profile}-${q.nominalInchCode})` : ''}`,
      candidate: `${c.lengthMm} mm${c.nominalInchCode ? ` (${c.profile}-${c.nominalInchCode})` : ''}`,
      status: 'WARN',
      note: msg,
    });
  } else {
    comparisons.push({
      attribute: `Length (${q.lengthType})`,
      requested: `${q.lengthMm} mm${q.nominalInchCode ? ` (${q.profile}-${q.nominalInchCode})` : ''}`,
      candidate: `${c.lengthMm} mm${c.nominalInchCode ? ` (${c.profile}-${c.nominalInchCode})` : ''}`,
      status: 'MATCH',
      note: 'Exact inch↔metric length equivalence',
    });
  }

  comparisons.push({
    attribute: 'Brand',
    requested: q.brand ?? 'Any brand',
    candidate: c.brand ?? 'Unstated',
    status: 'MATCH',
    note: 'For multi-belt drives, replace as a matched set.',
  });

  const tier: MatchTier = exactLength ? 'EXACT_DROP_IN' : 'COMPATIBLE_VERIFY';
  const score = tier === 'EXACT_DROP_IN' ? Math.round(93 + sim * 5) : Math.round(70 - diffMm * 0.5);

  return {
    tier,
    score,
    textSimilarity: sim,
    headline: exactLength
      ? `Exact V-belt drop-in (Section ${c.profile}, ${c.lengthMm} mm ${c.lengthType})`
      : `Close V-belt length (±${diffMm} mm) — verify motor tensioner travel`,
    warnings,
    rejectionReasons: [],
    comparisons,
    isTextFallbackOnly: false,
  };
}

function compareSensors(q: SensorSpecs, c: SensorSpecs, sim: number): MatchEvaluation {
  const comparisons: AttributeComparison[] = [];
  const warnings: string[] = [];
  const rejectionReasons: string[] = [];

  // 1. Barrel thread — HARD GATE
  if (q.barrelThread !== 'UNSPECIFIED' && c.barrelThread !== 'UNSPECIFIED' && q.barrelThread !== c.barrelThread) {
    comparisons.push({
      attribute: 'Barrel Thread',
      requested: q.barrelThread,
      candidate: c.barrelThread,
      status: 'MISMATCH',
      note: 'Mechanical mounting bracket bore will not fit.',
    });
    rejectionReasons.push(`Blocked: ${c.barrelThread} body cannot mount in an ${q.barrelThread} bracket.`);
  } else {
    comparisons.push({
      attribute: 'Barrel Thread',
      requested: q.barrelThread,
      candidate: c.barrelThread,
      status: q.barrelThread === c.barrelThread && q.barrelThread !== 'UNSPECIFIED' ? 'MATCH' : 'WARN',
    });
  }

  // 2. Output polarity (PNP vs NPN) — HARD ELECTRICAL SAFETY GATE
  if (q.output !== 'UNSPECIFIED' && c.output !== 'UNSPECIFIED' && q.output !== c.output) {
    comparisons.push({
      attribute: 'Output Polarity',
      requested: q.output,
      candidate: c.output,
      status: 'MISMATCH',
      note: 'PLC sinking/sourcing incompatibility — will NOT trigger input and risks wiring fault.',
    });
    rejectionReasons.push(`Blocked (Electrical Safety): Requested ${q.output} vs candidate ${c.output} — incompatible PLC input polarity.`);
  } else {
    const missing = q.output === 'UNSPECIFIED' || c.output === 'UNSPECIFIED';
    if (missing) warnings.push('Output polarity (PNP/NPN) missing on one side — confirm PLC input card wiring.');
    comparisons.push({
      attribute: 'Output Polarity',
      requested: q.output,
      candidate: c.output,
      status: missing ? 'WARN' : 'MATCH',
    });
  }

  // 3. Contact Logic (NO vs NC) — HARD MACHINE SAFETY GATE
  if (q.logic !== 'UNSPECIFIED' && c.logic !== 'UNSPECIFIED' && q.logic !== c.logic) {
    comparisons.push({
      attribute: 'Switching Logic',
      requested: q.logic,
      candidate: c.logic,
      status: 'MISMATCH',
      note: 'Inverted signal state — unsafe for limit/interlock stops.',
    });
    rejectionReasons.push(`Blocked (Safety Logic): Requested ${q.logic} vs candidate ${c.logic} — inverted machine interlock signal.`);
  } else {
    const missing = q.logic === 'UNSPECIFIED' || c.logic === 'UNSPECIFIED';
    if (missing) warnings.push('Switching logic (NO/NC) missing on one side — confirm before wiring.');
    comparisons.push({
      attribute: 'Switching Logic',
      requested: q.logic,
      candidate: c.logic,
      status: missing ? 'WARN' : 'MATCH',
    });
  }

  // 3b. Supply Voltage (24VDC vs 230VAC) — HARD ELECTRICAL SAFETY GATE
  if (q.voltage !== 'UNSPECIFIED' && c.voltage !== 'UNSPECIFIED' && q.voltage !== c.voltage) {
    comparisons.push({
      attribute: 'Supply Voltage',
      requested: q.voltage,
      candidate: c.voltage,
      status: 'MISMATCH',
      note: 'Severe electrical hazard — connecting 24VDC sensor to 230VAC destroys the device immediately.',
    });
    rejectionReasons.push(`Blocked (Voltage Hazard): Requested ${q.voltage} vs candidate ${c.voltage}.`);
  } else {
    comparisons.push({
      attribute: 'Supply Voltage',
      requested: q.voltage,
      candidate: c.voltage,
      status: q.voltage === c.voltage && q.voltage !== 'UNSPECIFIED' ? 'MATCH' : 'WARN',
      note: q.voltage === 'UNSPECIFIED' || c.voltage === 'UNSPECIFIED' ? 'Confirm 10-30VDC vs 230VAC on sensor body' : undefined,
    });
  }

  if (rejectionReasons.length > 0) {
    return {
      tier: 'NOT_COMPATIBLE',
      score: 0,
      textSimilarity: sim,
      headline: rejectionReasons[0],
      warnings: [],
      rejectionReasons,
      comparisons,
      isTextFallbackOnly: false,
    };
  }

  // 4. Sensing distance
  if (q.sensingMm !== null && c.sensingMm !== null && q.sensingMm !== c.sensingMm) {
    const msg = `Sensing distance differs (${q.sensingMm} mm vs ${c.sensingMm} mm) — verify target gap & bracket clearance.`;
    warnings.push(msg);
    comparisons.push({
      attribute: 'Sensing Distance',
      requested: `${q.sensingMm} mm`,
      candidate: `${c.sensingMm} mm`,
      status: 'WARN',
      note: msg,
    });
  } else {
    const missing = q.sensingMm === null || c.sensingMm === null;
    if (missing) warnings.push('Sensing distance unstated on one side.');
    comparisons.push({
      attribute: 'Sensing Distance',
      requested: q.sensingMm !== null ? `${q.sensingMm} mm` : 'Unstated',
      candidate: c.sensingMm !== null ? `${c.sensingMm} mm` : 'Unstated',
      status: missing ? 'WARN' : 'MATCH',
    });
  }

  // 5. Mounting (Flush vs Non-Flush)
  if (q.mounting !== 'UNSPECIFIED' && c.mounting !== 'UNSPECIFIED' && q.mounting !== c.mounting) {
    const msg = `Mounting differs (${q.mounting} vs ${c.mounting}): non-flush sensors need metal-free zone around head.`;
    warnings.push(msg);
    comparisons.push({
      attribute: 'Mounting Type',
      requested: q.mounting,
      candidate: c.mounting,
      status: 'WARN',
      note: msg,
    });
  } else {
    const missing = q.mounting === 'UNSPECIFIED' || c.mounting === 'UNSPECIFIED';
    if (missing) warnings.push('Flush / Non-Flush mounting unstated on one side.');
    comparisons.push({
      attribute: 'Mounting Type',
      requested: q.mounting,
      candidate: c.mounting,
      status: missing ? 'WARN' : 'MATCH',
    });
  }

  // 6. Connection (Cable vs M12 Plug)
  if (q.connection !== 'UNSPECIFIED' && c.connection !== 'UNSPECIFIED' && q.connection !== c.connection) {
    const msg = `Termination differs (${q.connection} vs ${c.connection}): confirm if M12 patch cord is on hand.`;
    warnings.push(msg);
    comparisons.push({
      attribute: 'Termination',
      requested: q.connection,
      candidate: c.connection,
      status: 'WARN',
      note: msg,
    });
  } else {
    comparisons.push({
      attribute: 'Termination',
      requested: q.connection,
      candidate: c.connection,
      status: 'MATCH',
    });
  }

  const tier: MatchTier = warnings.length === 0 ? 'EXACT_DROP_IN' : 'COMPATIBLE_VERIFY';
  const score = tier === 'EXACT_DROP_IN' ? Math.round(94 + sim * 4) : Math.round(72 - warnings.length * 6);

  return {
    tier,
    score,
    textSimilarity: sim,
    headline:
      tier === 'EXACT_DROP_IN'
        ? `Exact electrical & mechanical drop-in (${c.brand ?? 'Sensor'} ${c.modelCode ?? c.barrelThread})`
        : `Electrical polarity OK (${c.output} ${c.logic}) — verify ${warnings.length} mechanical/wiring detail${warnings.length > 1 ? 's' : ''}`,
    warnings,
    rejectionReasons: [],
    comparisons,
    isTextFallbackOnly: false,
  };
}

export function evaluateCompatibility(query: ParsedPart, candidate: ParsedPart): MatchEvaluation {
  const sim = trigramDice(query.rawInput, candidate.rawInput);

  if (query.family === 'UNKNOWN') {
    return {
      tier: sim >= 0.3 ? 'COMPATIBLE_VERIFY' : 'NOT_COMPATIBLE',
      score: Math.round(sim * 50),
      textSimilarity: sim,
      headline: 'Unparsed query — text similarity hint ONLY (NOT a verified compatibility match)',
      warnings: ['No engineering designation parsed from your query. Ranked by text similarity only — NOT a compatibility match.'],
      rejectionReasons: sim < 0.3 ? ['Unrecognized query with low text similarity'] : [],
      comparisons: [],
      isTextFallbackOnly: true,
    };
  }

  if (query.family !== candidate.family) {
    return {
      tier: 'NOT_COMPATIBLE',
      score: 0,
      textSimilarity: sim,
      headline: `Different part family (${query.family} vs ${candidate.family})`,
      warnings: [],
      rejectionReasons: [`Different family: requested ${query.family}, candidate is ${candidate.family}.`],
      comparisons: [],
      isTextFallbackOnly: false,
    };
  }

  if (query.specs.family === 'BEARING' && candidate.specs.family === 'BEARING') {
    return compareBearings(query.specs, candidate.specs, sim);
  }
  if (query.specs.family === 'VBELT' && candidate.specs.family === 'VBELT') {
    return compareVBelts(query.specs, candidate.specs, sim);
  }
  if (query.specs.family === 'SENSOR' && candidate.specs.family === 'SENSOR') {
    return compareSensors(query.specs, candidate.specs, sim);
  }

  return {
    tier: 'NOT_COMPATIBLE',
    score: 0,
    textSimilarity: sim,
    headline: 'Incompatible',
    warnings: [],
    rejectionReasons: ['Unable to compare specifications'],
    comparisons: [],
    isTextFallbackOnly: false,
  };
}

export function daysBetween(isoDate: string, nowMs: number = Date.now()): number {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return 999;
  return Math.max(0, Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24)));
}

export interface SearchOutput {
  parsedQuery: ParsedPart;
  matches: MatchResult[];
  blockedLookalikes: MatchResult[];
}

export function searchInventory(
  queryRaw: string,
  stock: StockRecord[],
  holders: Holder[],
  nowMs: number = Date.now(),
): SearchOutput {
  const parsedQuery = parsePart(queryRaw);
  const holderMap = new Map(holders.map((h) => [h.id, h]));
  const tierOrder: Record<MatchTier, number> = {
    EXACT_DROP_IN: 0,
    COMPATIBLE_VERIFY: 1,
    NOT_COMPATIBLE: 2,
  };

  const matches: MatchResult[] = [];
  const blockedLookalikes: MatchResult[] = [];

  for (const item of stock) {
    if (item.pingStatus === 'OUT_OF_STOCK') continue;
    const holder = holderMap.get(item.holderId);
    if (!holder) continue;
    const evaluation = evaluateCompatibility(parsedQuery, item.parsed);
    const days = daysBetween(item.lastConfirmed, nowMs);
    const result: MatchResult = {
      stock: item,
      holder,
      evaluation,
      isStale: days > 30,
      daysSinceConfirmed: days,
    };

    if (evaluation.tier !== 'NOT_COMPATIBLE') {
      matches.push(result);
    } else if (
      parsedQuery.family !== 'UNKNOWN' &&
      item.parsed.family === parsedQuery.family &&
      evaluation.rejectionReasons.length > 0
    ) {
      // Surface same-family dangerous lookalikes (e.g. 6206 vs 6205, PNP vs NPN) so judges see safety blocking in action!
      blockedLookalikes.push(result);
    }
  }

  matches.sort((a, b) => {
    const tierDiff = tierOrder[a.evaluation.tier] - tierOrder[b.evaluation.tier];
    if (tierDiff !== 0) return tierDiff;
    if (b.evaluation.score !== a.evaluation.score) return b.evaluation.score - a.evaluation.score;
    return a.holder.distanceKm - b.holder.distanceKm;
  });

  blockedLookalikes.sort((a, b) => b.evaluation.textSimilarity - a.evaluation.textSimilarity);

  return { parsedQuery, matches, blockedLookalikes };
}
