import {
  BRAND_BEARING_SUFFIX_RULES,
  KNOWN_BEARING_BRANDS,
  KNOWN_BELT_BRANDS,
  KNOWN_SENSOR_BRANDS,
} from '../data/brandSuffixes';
import {
  BEARING_DIMENSIONS,
  FAMILY_HSN_CODES,
  SENSOR_MODEL_CATALOG,
  VBELT_PROFILES,
} from '../data/catalog';
import type {
  BearingClearance,
  BearingClosure,
  BearingSpecs,
  BeltProfile,
  ParseConfidence,
  ParsedPart,
  SensorConnection,
  SensorLogic,
  SensorMounting,
  SensorOutput,
  SensorSpecs,
  SensorVoltage,
  VBeltSpecs,
} from './types';

export function normalizeText(input: string): string {
  return input
    .toUpperCase()
    .replace(/[_.,;:()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectBrand(tokens: string[], upperRaw: string, brandList: string[]): string | null {
  for (const b of brandList) {
    if (b.includes('+')) {
      if (upperRaw.includes(b)) return b === 'P+F' ? 'PEPPERL+FUCHS' : b;
    } else if (tokens.includes(b)) {
      return b === 'PEPPERL' ? 'PEPPERL+FUCHS' : b;
    }
  }
  return null;
}

/**
 * Splits glued bearing tokens such as:
 * "62052RSHC3" -> ["6205", "2RSH", "C3"]
 * "6205DDU"    -> ["6205", "DDU"]
 * "6205-C-2HRS-C3" -> ["6205", "C", "2HRS", "C3"]
 */
function tokenizeBearingString(raw: string): string[] {
  const spaced = raw
    .toUpperCase()
    .replace(/[-/_.,;:()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const out: string[] = [];
  for (const rawTok of spaced.split(' ')) {
    if (!rawTok) continue;
    const glued = rawTok.match(/^(6[0234]\d{2})([A-Z0-9]+)$/);
    if (glued) {
      out.push(glued[1]);
      splitGluedSuffix(glued[2], out);
    } else {
      splitGluedSuffix(rawTok, out);
    }
  }
  return out;
}

function splitGluedSuffix(tok: string, out: string[]): void {
  const clearanceEnd = tok.match(
    /^(2RSH|2RS1|2HRS|2RSR|2BRS|2RZ|2ZR|2RS|2Z|ZZR|ZZ|DDU|LLU|LLB|VV|RSH|RS1|HRS|RSR|RS|DU|LU|ZR|Z)(C[2-5]|CN)$/,
  );
  if (clearanceEnd) {
    out.push(clearanceEnd[1]);
    out.push(clearanceEnd[2]);
    return;
  }
  out.push(tok);
}

function tryParseBearing(raw: string): ParsedPart | null {
  const tokens = tokenizeBearingString(raw);
  const basicCode = tokens.find((t) => /^6[0234]\d{2}$/.test(t));
  if (!basicCode) return null;

  const brand = detectBrand(tokens, raw.toUpperCase(), KNOWN_BEARING_BRANDS);
  const rulesToTry = [
    ...(brand && BRAND_BEARING_SUFFIX_RULES[brand] ? BRAND_BEARING_SUFFIX_RULES[brand] : []),
    ...BRAND_BEARING_SUFFIX_RULES.GENERIC,
  ];

  let closure: BearingClosure = 'UNSPECIFIED';
  let closureRawSuffix: string | null = null;
  let closureExplanation: string | null = null;

  for (const rule of rulesToTry) {
    const matchedTok = tokens.find((t) => rule.tokens.includes(t));
    if (matchedTok) {
      closure = rule.closure;
      closureRawSuffix = matchedTok;
      closureExplanation = rule.explanation;
      break;
    }
  }

  let clearance: BearingClearance = 'UNSPECIFIED';
  let clearanceExplicit = false;
  for (const tok of tokens) {
    if (/^C[2-5]$/.test(tok)) {
      clearance = tok as BearingClearance;
      clearanceExplicit = true;
      break;
    }
    if (tok === 'CN') {
      clearance = 'CN';
      clearanceExplicit = true;
      break;
    }
  }

  const dimEntry = BEARING_DIMENSIONS[basicCode];
  const boreCode = parseInt(basicCode.slice(2), 10);
  const derivedBore = boreCode < 4 ? [10, 12, 15, 17][boreCode] : boreCode * 5;

  const missingCriticalFields: string[] = [];
  const notes: string[] = [];

  if (closure === 'UNSPECIFIED') {
    missingCriticalFields.push('Seal / shield suffix (e.g. 2RS1, 2Z, OPEN)');
  }
  if (!clearanceExplicit) {
    notes.push(
      'Clearance omitted (standard CN assumed by manufacturers; confirm against box/etching if hot/tight-fit motor).',
    );
  }
  if (!dimEntry) {
    missingCriticalFields.push('Boundary dimensions (not in verified table)');
    notes.push(`Series ${basicCode} bore code suggests ${derivedBore} mm; confirm OD & width on datasheet.`);
  }
  if (closure === 'SINGLE_SEAL_RS' || closure === 'SINGLE_SHIELD_Z') {
    notes.push(
      `Single-sided suffix "${closureRawSuffix}" detected — check whether double-sided (2RS/2Z) is required.`,
    );
  }

  const confidenceScore =
    0.45 +
    (dimEntry ? 0.15 : 0) +
    (closure !== 'UNSPECIFIED' ? 0.2 : 0) +
    (clearanceExplicit ? 0.1 : 0) +
    (brand ? 0.1 : 0);

  const confidence: ParseConfidence =
    closure !== 'UNSPECIFIED' && dimEntry ? 'HIGH' : 'REVIEW_NEEDED';

  const specs: BearingSpecs = {
    family: 'BEARING',
    basicCode,
    boreMm: dimEntry ? dimEntry.boreMm : derivedBore,
    odMm: dimEntry ? dimEntry.odMm : null,
    widthMm: dimEntry ? dimEntry.widthMm : null,
    dimsVerified: Boolean(dimEntry),
    closure,
    closureRawSuffix,
    closureExplanation,
    clearance,
    clearanceExplicit,
    brand,
  };

  return {
    rawInput: raw,
    normalizedText: normalizeText(raw),
    family: 'BEARING',
    specs,
    confidence,
    confidenceScore: Math.min(1, Number(confidenceScore.toFixed(2))),
    missingCriticalFields,
    notes,
    hsnCode: FAMILY_HSN_CODES.BEARING,
    datasheetRef: dimEntry
      ? dimEntry.standardRef
      : 'Verify dimensions against ISO 15 / manufacturer catalog',
    datasheetUrl: dimEntry ? dimEntry.datasheetUrl : null,
  };
}

function tryParseSensor(raw: string): ParsedPart | null {
  const upper = raw.toUpperCase();
  const compact = upper.replace(/\s+/g, '');

  for (const entry of SENSOR_MODEL_CATALOG) {
    const modelNoDash = entry.modelCode.replace(/-/g, '');
    if (upper.includes(entry.modelCode) || compact.includes(modelNoDash)) {
      const specs: SensorSpecs = {
        family: 'SENSOR',
        barrelThread: entry.barrelThread,
        sensingMm: entry.sensingMm,
        output: entry.output,
        logic: entry.logic,
        mounting: entry.mounting,
        voltage: entry.voltage,
        connection: entry.connection,
        modelCode: entry.modelCode,
        brand: entry.brand,
      };
      return {
        rawInput: raw,
        normalizedText: normalizeText(raw),
        family: 'SENSOR',
        specs,
        confidence: 'HIGH',
        confidenceScore: 0.96,
        missingCriticalFields: [],
        notes: [
          `Decoded from IEC 60947-5-2 catalog (${entry.brand} ${entry.modelCode}). Verify pinout/wire colours on body label.`,
        ],
        hsnCode: FAMILY_HSN_CODES.SENSOR,
        datasheetRef: entry.standardRef,
        datasheetUrl: entry.datasheetUrl,
      };
    }
  }

  const hasSensorHint =
    /\b(PROX|PROXIMITY|SENSOR|INDUCTIVE|PNP|NPN)\b/.test(upper) ||
    (/\bM(12|18|30)\b/.test(upper) && /\b(24V|24VDC|FLUSH|NO|NC|\d+\s*MM)\b/.test(upper));

  if (!hasSensorHint) return null;

  const tokens = normalizeText(raw).replace(/-/g, ' ').split(' ');
  const brand = detectBrand(tokens, upper, KNOWN_SENSOR_BRANDS);

  let barrelThread: SensorSpecs['barrelThread'] = 'UNSPECIFIED';
  if (/\bM12\b/.test(upper)) barrelThread = 'M12';
  else if (/\bM18\b/.test(upper)) barrelThread = 'M18';
  else if (/\bM30\b/.test(upper)) barrelThread = 'M30';

  const sensingMatch = upper.match(/\b(\d{1,2})\s*MM\b/);
  const sensingMm = sensingMatch ? parseInt(sensingMatch[1], 10) : null;

  let output: SensorOutput = 'UNSPECIFIED';
  if (/\bPNP\b/.test(upper)) output = 'PNP';
  else if (/\bNPN\b/.test(upper)) output = 'NPN';

  let logic: SensorLogic = 'UNSPECIFIED';
  if (/\bNO\b/.test(upper) || /NORMALLY\s+OPEN/.test(upper)) logic = 'NO';
  else if (/\bNC\b/.test(upper) || /NORMALLY\s+CLOSED/.test(upper)) logic = 'NC';

  let mounting: SensorMounting = 'UNSPECIFIED';
  if (/NON[\s-]?FLUSH|UNSHIELDED/.test(upper)) mounting = 'NON_FLUSH';
  else if (/\bFLUSH\b|\bSHIELDED\b/.test(upper)) mounting = 'FLUSH';

  let voltage: SensorVoltage = 'UNSPECIFIED';
  if (/24\s*V|10[\s-]*30\s*V|12[\s-]*24\s*V|DC/.test(upper)) voltage = 'DC_10_30V';
  else if (/230\s*V|220\s*V|AC/.test(upper)) voltage = 'AC_230V';

  let connection: SensorConnection = 'UNSPECIFIED';
  if (/CONNECTOR|PLUG|QD|4[\s-]?PIN/.test(upper)) connection = 'M12_CONNECTOR';
  else if (/CABLE|3[\s-]?WIRE|3W|2M/.test(upper)) connection = 'CABLE_3W';

  const missingCriticalFields: string[] = [];
  if (barrelThread === 'UNSPECIFIED') missingCriticalFields.push('Barrel thread (M12/M18/M30)');
  if (output === 'UNSPECIFIED') missingCriticalFields.push('Output polarity (PNP or NPN)');
  if (logic === 'UNSPECIFIED') missingCriticalFields.push('Contact logic (NO or NC)');
  if (sensingMm === null) missingCriticalFields.push('Sensing distance (mm)');
  if (mounting === 'UNSPECIFIED') missingCriticalFields.push('Mounting (Flush vs Non-Flush)');

  const presentCount = 5 - missingCriticalFields.length;
  const confidenceScore = Number((0.25 + presentCount * 0.14).toFixed(2));
  const confidence: ParseConfidence = missingCriticalFields.length === 0 ? 'HIGH' : 'REVIEW_NEEDED';

  const specs: SensorSpecs = {
    family: 'SENSOR',
    barrelThread,
    sensingMm,
    output,
    logic,
    mounting,
    voltage,
    connection,
    modelCode: null,
    brand,
  };

  return {
    rawInput: raw,
    normalizedText: normalizeText(raw),
    family: 'SENSOR',
    specs,
    confidence,
    confidenceScore,
    missingCriticalFields,
    notes: [
      'Parametric inductive proximity sensor spec (IEC 60947-5-2). Confirm wiring & load rating before energizing.',
    ],
    hsnCode: FAMILY_HSN_CODES.SENSOR,
    datasheetRef: 'IEC 60947-5-2 Inductive Proximity Switch',
    datasheetUrl: null,
  };
}

function tryParseVBelt(raw: string): ParsedPart | null {
  const upper = raw.toUpperCase();
  const tokens = normalizeText(raw).replace(/-/g, ' ').split(' ');
  const brand = detectBrand(tokens, upper, KNOWN_BELT_BRANDS);
  const hasBeltKeyword = /\b(BELT|V[\s-]?BELT|VBELT|FAN\s+BELT)\b/.test(upper) || Boolean(brand);

  const wedgeMatch = upper.match(/\b(SPA|SPB)[\s-]?(\d{3,4})\b/);
  if (wedgeMatch) {
    const profile = wedgeMatch[1] as BeltProfile;
    const lengthMm = parseInt(wedgeMatch[2], 10);
    const profSpec = VBELT_PROFILES[profile];
    const specs: VBeltSpecs = {
      family: 'VBELT',
      profile,
      topWidthMm: profSpec.topWidthMm,
      heightMm: profSpec.heightMm,
      lengthMm,
      lengthType: profSpec.lengthType,
      nominalInchCode: null,
      brand,
    };
    return {
      rawInput: raw,
      normalizedText: normalizeText(raw),
      family: 'VBELT',
      specs,
      confidence: 'HIGH',
      confidenceScore: 0.92,
      missingCriticalFields: [],
      notes: [
        `Narrow wedge section ${profile} (${profSpec.topWidthMm}×${profSpec.heightMm} mm), datum length ${lengthMm} mm Ld.`,
      ],
      hsnCode: FAMILY_HSN_CODES.VBELT,
      datasheetRef: profSpec.standardRef,
      datasheetUrl: profSpec.datasheetUrl,
    };
  }

  const metricMatch = upper.match(/\b(13|17|22)\s*[X×]\s*(\d{3,4})\b/);
  if (metricMatch && hasBeltKeyword) {
    const width = parseInt(metricMatch[1], 10);
    const lengthMm = parseInt(metricMatch[2], 10);
    const profile: BeltProfile = width === 13 ? 'A' : width === 17 ? 'B' : 'C';
    const profSpec = VBELT_PROFILES[profile];
    const inchEst = Math.round(lengthMm / 25.4);
    const specs: VBeltSpecs = {
      family: 'VBELT',
      profile,
      topWidthMm: profSpec.topWidthMm,
      heightMm: profSpec.heightMm,
      lengthMm,
      lengthType: 'Li',
      nominalInchCode: inchEst,
      brand,
    };
    return {
      rawInput: raw,
      normalizedText: normalizeText(raw),
      family: 'VBELT',
      specs,
      confidence: 'HIGH',
      confidenceScore: 0.92,
      missingCriticalFields: [],
      notes: [
        `Metric ${width}×${lengthMm} Li maps to classical Section ${profile}-${inchEst} (~${lengthMm} mm inside length).`,
      ],
      hsnCode: FAMILY_HSN_CODES.VBELT,
      datasheetRef: profSpec.standardRef,
      datasheetUrl: profSpec.datasheetUrl,
    };
  }

  const classicalMatch = upper.match(/\b([ABC])[\s-]?(\d{2,3})\b/);
  if (classicalMatch) {
    const profile = classicalMatch[1] as BeltProfile;
    const inches = parseInt(classicalMatch[2], 10);
    const explicitlyFormatted = /\b[ABC]-\d{2,3}\b/.test(upper);
    if (inches >= 18 && inches <= 360 && (hasBeltKeyword || explicitlyFormatted)) {
      const profSpec = VBELT_PROFILES[profile];
      const lengthMm = Math.round(inches * 25.4);
      const specs: VBeltSpecs = {
        family: 'VBELT',
        profile,
        topWidthMm: profSpec.topWidthMm,
        heightMm: profSpec.heightMm,
        lengthMm,
        lengthType: 'Li',
        nominalInchCode: inches,
        brand,
      };
      return {
        rawInput: raw,
        normalizedText: normalizeText(raw),
        family: 'VBELT',
        specs,
        confidence: 'HIGH',
        confidenceScore: brand ? 0.94 : 0.86,
        missingCriticalFields: [],
        notes: [
          `Classical Section ${profile}-${inches} = ${profSpec.topWidthMm}×${profSpec.heightMm} mm cross-section, ${lengthMm} mm inside length (Li).`,
        ],
        hsnCode: FAMILY_HSN_CODES.VBELT,
        datasheetRef: profSpec.standardRef,
        datasheetUrl: profSpec.datasheetUrl,
      };
    }
  }

  return null;
}

export function parsePart(raw: string): ParsedPart {
  const cleaned = raw.trim();
  if (!cleaned) {
    return {
      rawInput: raw,
      normalizedText: '',
      family: 'UNKNOWN',
      specs: { family: 'UNKNOWN', brand: null },
      confidence: 'UNPARSED',
      confidenceScore: 0,
      missingCriticalFields: ['Empty part description'],
      notes: [],
      hsnCode: FAMILY_HSN_CODES.UNKNOWN,
      datasheetRef: null,
      datasheetUrl: null,
    };
  }

  const sensor = tryParseSensor(cleaned);
  if (sensor) return sensor;

  const bearing = tryParseBearing(cleaned);
  if (bearing) return bearing;

  const belt = tryParseVBelt(cleaned);
  if (belt) return belt;

  return {
    rawInput: raw,
    normalizedText: normalizeText(raw),
    family: 'UNKNOWN',
    specs: { family: 'UNKNOWN', brand: null },
    confidence: 'UNPARSED',
    confidenceScore: 0,
    missingCriticalFields: [
      'No recognized bearing (6xxx), V-belt (A/B/C/SPA/SPB), or inductive sensor spec',
    ],
    notes: [
      'Flagged for manual storekeeper edit — PartSOS never guesses compatibility on unrecognized items.',
    ],
    hsnCode: FAMILY_HSN_CODES.UNKNOWN,
    datasheetRef: null,
    datasheetUrl: null,
  };
}
