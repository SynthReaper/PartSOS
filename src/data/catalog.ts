import type {
  BeltProfile,
  SensorConnection,
  SensorLogic,
  SensorMounting,
  SensorOutput,
  SensorVoltage,
} from '../engine/types';

export interface BearingDimensionEntry {
  basicCode: string;
  boreMm: number;
  odMm: number;
  widthMm: number;
  typicalPriceInr: number;
  standardRef: string;
  datasheetUrl: string;
}

const ISO_REF = 'ISO 15:2017 / DIN 625-1 standard dimensions';
const SKF_6205_URL = 'https://www.skf.com/in/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings/productid-6205';
const SKF_CATALOG_URL = 'https://www.skf.com/in/products/rolling-bearings/ball-bearings/deep-groove-ball-bearings';

/**
 * ISO 15 / DIN 625-1 single-row deep-groove ball bearing boundary dimensions.
 * Verify load/speed ratings and cage material on the exact brand datasheet before fitting.
 */
export const BEARING_DIMENSIONS: Record<string, BearingDimensionEntry> = {
  '6000': { basicCode: '6000', boreMm: 10, odMm: 26, widthMm: 8, typicalPriceInr: 145, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6001': { basicCode: '6001', boreMm: 12, odMm: 28, widthMm: 8, typicalPriceInr: 160, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6002': { basicCode: '6002', boreMm: 15, odMm: 32, widthMm: 9, typicalPriceInr: 185, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6003': { basicCode: '6003', boreMm: 17, odMm: 35, widthMm: 10, typicalPriceInr: 210, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6004': { basicCode: '6004', boreMm: 20, odMm: 42, widthMm: 12, typicalPriceInr: 240, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6005': { basicCode: '6005', boreMm: 25, odMm: 47, widthMm: 12, typicalPriceInr: 275, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6006': { basicCode: '6006', boreMm: 30, odMm: 55, widthMm: 13, typicalPriceInr: 340, standardRef: `${ISO_REF} (Series 60)`, datasheetUrl: SKF_CATALOG_URL },
  '6200': { basicCode: '6200', boreMm: 10, odMm: 30, widthMm: 9, typicalPriceInr: 155, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6201': { basicCode: '6201', boreMm: 12, odMm: 32, widthMm: 10, typicalPriceInr: 170, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6202': { basicCode: '6202', boreMm: 15, odMm: 35, widthMm: 11, typicalPriceInr: 195, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6203': { basicCode: '6203', boreMm: 17, odMm: 40, widthMm: 12, typicalPriceInr: 225, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6204': { basicCode: '6204', boreMm: 20, odMm: 47, widthMm: 14, typicalPriceInr: 265, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6205': { basicCode: '6205', boreMm: 25, odMm: 52, widthMm: 15, typicalPriceInr: 320, standardRef: 'SKF 6205 Datasheet & ISO 15 (25×52×15 mm, open CN limiting speed 18,000 rpm)', datasheetUrl: SKF_6205_URL },
  '6206': { basicCode: '6206', boreMm: 30, odMm: 62, widthMm: 16, typicalPriceInr: 410, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6207': { basicCode: '6207', boreMm: 35, odMm: 72, widthMm: 17, typicalPriceInr: 560, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6208': { basicCode: '6208', boreMm: 40, odMm: 80, widthMm: 18, typicalPriceInr: 720, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6209': { basicCode: '6209', boreMm: 45, odMm: 85, widthMm: 19, typicalPriceInr: 860, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6210': { basicCode: '6210', boreMm: 50, odMm: 90, widthMm: 20, typicalPriceInr: 990, standardRef: `${ISO_REF} (Series 62)`, datasheetUrl: SKF_CATALOG_URL },
  '6304': { basicCode: '6304', boreMm: 20, odMm: 52, widthMm: 15, typicalPriceInr: 350, standardRef: `${ISO_REF} (Series 63)`, datasheetUrl: SKF_CATALOG_URL },
  '6305': { basicCode: '6305', boreMm: 25, odMm: 62, widthMm: 17, typicalPriceInr: 460, standardRef: `${ISO_REF} (Series 63)`, datasheetUrl: SKF_CATALOG_URL },
  '6306': { basicCode: '6306', boreMm: 30, odMm: 72, widthMm: 19, typicalPriceInr: 620, standardRef: `${ISO_REF} (Series 63)`, datasheetUrl: SKF_CATALOG_URL },
  '6307': { basicCode: '6307', boreMm: 35, odMm: 80, widthMm: 21, typicalPriceInr: 790, standardRef: `${ISO_REF} (Series 63)`, datasheetUrl: SKF_CATALOG_URL },
  '6308': { basicCode: '6308', boreMm: 40, odMm: 90, widthMm: 23, typicalPriceInr: 1080, standardRef: `${ISO_REF} (Series 63)`, datasheetUrl: SKF_CATALOG_URL },
};

export interface BeltProfileSpec {
  profile: BeltProfile;
  topWidthMm: number;
  heightMm: number;
  lengthType: 'Li' | 'Ld';
  standardRef: string;
  datasheetUrl: string;
}

export const VBELT_PROFILES: Record<BeltProfile, BeltProfileSpec> = {
  A: {
    profile: 'A',
    topWidthMm: 13,
    heightMm: 8,
    lengthType: 'Li',
    standardRef: 'ISO 4184 / IS 2494 Classical Section A (13×8 mm, Inside Length Li)',
    datasheetUrl: 'https://www.iso.org/standard/10002.html',
  },
  B: {
    profile: 'B',
    topWidthMm: 17,
    heightMm: 11,
    lengthType: 'Li',
    standardRef: 'ISO 4184 / IS 2494 Classical Section B (17×11 mm, Inside Length Li)',
    datasheetUrl: 'https://www.iso.org/standard/10002.html',
  },
  C: {
    profile: 'C',
    topWidthMm: 22,
    heightMm: 14,
    lengthType: 'Li',
    standardRef: 'ISO 4184 / IS 2494 Classical Section C (22×14 mm, Inside Length Li)',
    datasheetUrl: 'https://www.iso.org/standard/10002.html',
  },
  SPA: {
    profile: 'SPA',
    topWidthMm: 12.7,
    heightMm: 10,
    lengthType: 'Ld',
    standardRef: 'DIN 7753 / ISO 4184 Narrow Wedge SPA (12.7×10 mm, Datum Length Ld)',
    datasheetUrl: 'https://www.iso.org/standard/10002.html',
  },
  SPB: {
    profile: 'SPB',
    topWidthMm: 16.3,
    heightMm: 13,
    lengthType: 'Ld',
    standardRef: 'DIN 7753 / ISO 4184 Narrow Wedge SPB (16.3×13 mm, Datum Length Ld)',
    datasheetUrl: 'https://www.iso.org/standard/10002.html',
  },
};

export interface SensorCatalogEntry {
  modelCode: string;
  brand: string;
  barrelThread: 'M12' | 'M18' | 'M30';
  sensingMm: number;
  output: SensorOutput;
  logic: SensorLogic;
  mounting: SensorMounting;
  voltage: SensorVoltage;
  connection: SensorConnection;
  typicalPriceInr: number;
  standardRef: string;
  datasheetUrl: string;
}

/**
 * Curated IEC 60947-5-2 inductive proximity sensor cross-reference table.
 * Always verify wire colour code (BN/BU/BK) & switching frequency on physical label before wiring.
 */
export const SENSOR_MODEL_CATALOG: SensorCatalogEntry[] = [
  {
    modelCode: 'E2E-X2ME1',
    brand: 'OMRON',
    barrelThread: 'M12',
    sensingMm: 2,
    output: 'NPN',
    logic: 'NO',
    mounting: 'FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 1450,
    standardRef: 'Omron E2E Series (M12, 2mm, Flush, NPN NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.ia.omron.com/products/family/454/',
  },
  {
    modelCode: 'E2E-X2MF1',
    brand: 'OMRON',
    barrelThread: 'M12',
    sensingMm: 2,
    output: 'PNP',
    logic: 'NO',
    mounting: 'FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 1480,
    standardRef: 'Omron E2E Series (M12, 2mm, Flush, PNP NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.ia.omron.com/products/family/454/',
  },
  {
    modelCode: 'PR12-2DN',
    brand: 'AUTONICS',
    barrelThread: 'M12',
    sensingMm: 2,
    output: 'NPN',
    logic: 'NO',
    mounting: 'FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 890,
    standardRef: 'Autonics PR12-2DN (M12, 2mm, Flush, NPN NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.autonics.com/series/3000462',
  },
  {
    modelCode: 'PR12-2DP',
    brand: 'AUTONICS',
    barrelThread: 'M12',
    sensingMm: 2,
    output: 'PNP',
    logic: 'NO',
    mounting: 'FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 890,
    standardRef: 'Autonics PR12-2DP (M12, 2mm, Flush, PNP NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.autonics.com/series/3000462',
  },
  {
    modelCode: 'PR12-4DN',
    brand: 'AUTONICS',
    barrelThread: 'M12',
    sensingMm: 4,
    output: 'NPN',
    logic: 'NO',
    mounting: 'NON_FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 920,
    standardRef: 'Autonics PR12-4DN (M12, 4mm, Non-Flush, NPN NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.autonics.com/series/3000462',
  },
  {
    modelCode: 'PR12-4DP',
    brand: 'AUTONICS',
    barrelThread: 'M12',
    sensingMm: 4,
    output: 'PNP',
    logic: 'NO',
    mounting: 'NON_FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 920,
    standardRef: 'Autonics PR12-4DP (M12, 4mm, Non-Flush, PNP NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.autonics.com/series/3000462',
  },
  {
    modelCode: 'NBB4-12GM50-E2',
    brand: 'PEPPERL+FUCHS',
    barrelThread: 'M12',
    sensingMm: 4,
    output: 'PNP',
    logic: 'NO',
    mounting: 'FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 1850,
    standardRef: 'Pepperl+Fuchs NBB4-12GM50-E2 (M12, 4mm, Flush, PNP NO, 10–30VDC, Cable)',
    datasheetUrl: 'https://www.pepperl-fuchs.com/',
  },
  {
    modelCode: 'IME12-04BPSZC0S',
    brand: 'SICK',
    barrelThread: 'M12',
    sensingMm: 4,
    output: 'PNP',
    logic: 'NO',
    mounting: 'FLUSH',
    voltage: 'DC_10_30V',
    connection: 'M12_CONNECTOR',
    typicalPriceInr: 2100,
    standardRef: 'SICK IME12-04BPSZC0S (M12, 4mm, Flush, PNP NO, 10–30VDC, M12 Plug)',
    datasheetUrl: 'https://www.sick.com/',
  },
  {
    modelCode: 'PR18-8DP',
    brand: 'AUTONICS',
    barrelThread: 'M18',
    sensingMm: 8,
    output: 'PNP',
    logic: 'NO',
    mounting: 'NON_FLUSH',
    voltage: 'DC_10_30V',
    connection: 'CABLE_3W',
    typicalPriceInr: 1150,
    standardRef: 'Autonics PR18-8DP (M18, 8mm, Non-Flush, PNP NO, 12–24VDC, 3-wire)',
    datasheetUrl: 'https://www.autonics.com/series/3000462',
  },
];

export const FAMILY_HSN_CODES: Record<string, string> = {
  BEARING: '84821011',
  VBELT: '40103210',
  SENSOR: '85365090',
  UNKNOWN: '84879000',
};
