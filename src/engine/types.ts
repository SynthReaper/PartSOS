export type PartFamily = 'BEARING' | 'VBELT' | 'SENSOR' | 'UNKNOWN';

export type BearingClosure =
  | 'OPEN'
  | 'CONTACT_SEAL_2RS'
  | 'NON_CONTACT_SEAL_2RZ'
  | 'METAL_SHIELD_2Z'
  | 'SINGLE_SEAL_RS'
  | 'SINGLE_SHIELD_Z'
  | 'UNSPECIFIED';

export type BearingClearance = 'C2' | 'CN' | 'C3' | 'C4' | 'C5' | 'UNSPECIFIED';

export interface BearingSpecs {
  family: 'BEARING';
  basicCode: string;
  boreMm: number | null;
  odMm: number | null;
  widthMm: number | null;
  dimsVerified: boolean;
  closure: BearingClosure;
  closureRawSuffix: string | null;
  closureExplanation: string | null;
  clearance: BearingClearance;
  clearanceExplicit: boolean;
  brand: string | null;
}

export type BeltProfile = 'A' | 'B' | 'C' | 'SPA' | 'SPB';

export interface VBeltSpecs {
  family: 'VBELT';
  profile: BeltProfile;
  topWidthMm: number;
  heightMm: number;
  lengthMm: number;
  lengthType: 'Li' | 'Ld';
  nominalInchCode: number | null;
  brand: string | null;
}

export type SensorOutput = 'PNP' | 'NPN' | 'UNSPECIFIED';
export type SensorLogic = 'NO' | 'NC' | 'UNSPECIFIED';
export type SensorMounting = 'FLUSH' | 'NON_FLUSH' | 'UNSPECIFIED';
export type SensorVoltage = 'DC_10_30V' | 'AC_230V' | 'UNSPECIFIED';
export type SensorConnection = 'CABLE_3W' | 'M12_CONNECTOR' | 'UNSPECIFIED';

export interface SensorSpecs {
  family: 'SENSOR';
  barrelThread: 'M12' | 'M18' | 'M30' | 'UNSPECIFIED';
  sensingMm: number | null;
  output: SensorOutput;
  logic: SensorLogic;
  mounting: SensorMounting;
  voltage: SensorVoltage;
  connection: SensorConnection;
  modelCode: string | null;
  brand: string | null;
}

export interface UnknownSpecs {
  family: 'UNKNOWN';
  brand: string | null;
}

export type ParsedSpecs = BearingSpecs | VBeltSpecs | SensorSpecs | UnknownSpecs;

export type ParseConfidence = 'HIGH' | 'REVIEW_NEEDED' | 'UNPARSED';

export interface ParsedPart {
  rawInput: string;
  normalizedText: string;
  family: PartFamily;
  specs: ParsedSpecs;
  confidence: ParseConfidence;
  confidenceScore: number; // 0..1
  missingCriticalFields: string[];
  notes: string[];
  hsnCode: string;
  datasheetRef: string | null;
  datasheetUrl: string | null;
}

export type MatchTier = 'EXACT_DROP_IN' | 'COMPATIBLE_VERIFY' | 'NOT_COMPATIBLE';

export interface AttributeComparison {
  attribute: string;
  requested: string;
  candidate: string;
  status: 'MATCH' | 'WARN' | 'MISMATCH';
  note?: string;
}

export interface MatchEvaluation {
  tier: MatchTier;
  score: number;
  textSimilarity: number; // Dice trigram similarity (ranking tie-breaker ONLY, never decides compatibility)
  headline: string;
  warnings: string[];
  rejectionReasons: string[];
  comparisons: AttributeComparison[];
  isTextFallbackOnly: boolean;
}

export type HolderType = 'FACTORY_STORE' | 'INDUSTRIAL_DEALER' | 'REPAIR_WORKSHOP';

export interface Holder {
  id: string;
  displayName: string;
  blindAlias: string;
  type: HolderType;
  cluster: string;
  distanceKm: number;
  etaMinutes: number;
  gstin: string;
  address: string;
  contactName: string;
  whatsappPhone: string;
  supportsBorrowReplace: boolean;
  supportsDirectSale: boolean;
}

export interface StockRecord {
  id: string;
  holderId: string;
  rawText: string;
  parsed: ParsedPart;
  quantity: number | null;
  binLocation: string;
  lastConfirmed: string; // YYYY-MM-DD
  unitPriceInr: number | null;
  source: 'SEED' | 'UPLOADED';
  pingStatus?: 'IDLE' | 'PINGED' | 'CONFIRMED_IN_STOCK' | 'OUT_OF_STOCK';
}

export interface MatchResult {
  stock: StockRecord;
  holder: Holder;
  evaluation: MatchEvaluation;
  isStale: boolean;
  daysSinceConfirmed: number;
}

export type UrgencyTier = 'LINE_DOWN_CRITICAL' | 'DEGRADED_HIGH' | 'PLANNED_NORMAL';
export type TransferMode = 'DIRECT_TAX_INVOICE' | 'BORROW_AND_REPLACE';
export type SosStatus = 'OPEN' | 'CLAIMED_HELD' | 'CANCELLED';

export interface SosClaim {
  holderId: string;
  stockId: string;
  claimedAtMs: number;
  holdExpiresAtMs: number;
  mode: TransferMode;
  physicallyVerified: boolean;
  pickupPin: string;
  boxPhotoDataUrl?: string;
  boxPhotoName?: string;
  unitValueInr: number;
  returnDueDays: number;
  holderNotes: string;
}

export interface SosRequest {
  id: string;
  createdAtMs: number;
  requesterName: string;
  requesterFactory: string;
  requesterCluster: string;
  requesterGstin: string;
  requesterAddress: string;
  machineName: string;
  queryRaw: string;
  parsedQuery: ParsedPart;
  quantityNeeded: number;
  urgency: UrgencyTier;
  status: SosStatus;
  matchedStockIds: string[];
  declinedHolderIds: string[];
  claim?: SosClaim;
  measuredMatchSeconds?: number;
}
