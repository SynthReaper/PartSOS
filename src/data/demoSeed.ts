import { parsePart } from '../engine/parsePart';
import type { Holder, StockRecord } from '../engine/types';

/**
 * Fictional demo dataset modeled after Nagpur MIDC / Central Ave industrial clusters.
 * All names, GSTINs, and phone numbers are synthetic demo placeholders.
 */
export const DEMO_REQUESTER = {
  requesterName: 'Sandeep Deshmukh (Maint. Head)',
  requesterFactory: 'Vidarbha Auto-Stamping Pvt. Ltd. (Demo)',
  requesterCluster: 'Hingna MIDC, Plot D-18, Nagpur',
  requesterGstin: '27AADCV1234F1Z5',
  requesterAddress: 'Plot D-18, Hingna MIDC Industrial Area, Nagpur, MH 440016',
  defaultMachine: 'Hydraulic Press Line #4 — Main Drive Motor',
};

export const DEMO_HOLDERS: Holder[] = [
  {
    id: 'h-hingna-1',
    displayName: 'Narmada Agro-Machinery Works (Demo)',
    blindAlias: 'Verified MIDC Factory #1 · Hingna',
    type: 'FACTORY_STORE',
    cluster: 'Hingna MIDC',
    distanceKm: 1.4,
    etaMinutes: 12,
    gstin: '27AABCN4421K1Z8',
    address: 'Plot B-14, Hingna MIDC, Nagpur, MH 440016',
    contactName: 'Prakash Kulkarni (Stores)',
    whatsappPhone: '919800000001',
    supportsBorrowReplace: true,
    supportsDirectSale: true,
  },
  {
    id: 'h-hingna-2',
    displayName: 'Deccan Precision Gears Pvt. Ltd. (Demo)',
    blindAlias: 'Verified MIDC Factory #2 · Hingna',
    type: 'FACTORY_STORE',
    cluster: 'Hingna MIDC',
    distanceKm: 2.1,
    etaMinutes: 18,
    gstin: '27AAECD8812R1Z2',
    address: 'Plot E-09, Hingna MIDC, Nagpur, MH 440016',
    contactName: 'Rajesh Wankhede (Plant Maint.)',
    whatsappPhone: '919800000002',
    supportsBorrowReplace: true,
    supportsDirectSale: true,
  },
  {
    id: 'h-workshop-1',
    displayName: 'Mahalaxmi Motor Rewinding & Automation (Demo)',
    blindAlias: 'Industrial Repair Workshop #3 · Wadi',
    type: 'REPAIR_WORKSHOP',
    cluster: 'Wadi / Amravati Rd',
    distanceKm: 3.4,
    etaMinutes: 22,
    gstin: '27AFBPM3190H1Z9',
    address: 'Plot 7, Transport Nagar, Wadi, Nagpur, MH 440023',
    contactName: 'Sunil Tidke',
    whatsappPhone: '919800000003',
    supportsBorrowReplace: false,
    supportsDirectSale: true,
  },
  {
    id: 'h-dealer-1',
    displayName: 'Nagpur Industrial Bearings & Belts (Demo Dealer)',
    blindAlias: 'Authorized Industrial Dealer #4 · Central Ave',
    type: 'INDUSTRIAL_DEALER',
    cluster: 'Central Ave / Gandhibagh',
    distanceKm: 4.8,
    etaMinutes: 28,
    gstin: '27ABKFN7710M1Z4',
    address: 'Shop 12, Loha Oli, Central Avenue, Nagpur, MH 440018',
    contactName: 'Harish Agrawal',
    whatsappPhone: '919800000004',
    supportsBorrowReplace: false,
    supportsDirectSale: true,
  },
  {
    id: 'h-butibori-1',
    displayName: 'Satpuda Packaging & Blow-Moulding (Demo)',
    blindAlias: 'Verified MIDC Factory #5 · Butibori',
    type: 'FACTORY_STORE',
    cluster: 'Butibori MIDC',
    distanceKm: 14.5,
    etaMinutes: 42,
    gstin: '27AADCS9032P1Z1',
    address: 'Plot C-42, Five Star MIDC, Butibori, Nagpur, MH 441122',
    contactName: 'Nitin Joshi (Utilities)',
    whatsappPhone: '919800000005',
    supportsBorrowReplace: true,
    supportsDirectSale: true,
  },
  {
    id: 'h-you',
    displayName: 'Your Uploaded Store Register',
    blindAlias: 'Your Uploaded Store (Local)',
    type: 'FACTORY_STORE',
    cluster: 'Hingna MIDC (Uploaded)',
    distanceKm: 0.8,
    etaMinutes: 8,
    gstin: '27AAACY0000A1Z5',
    address: 'Uploaded locally in browser (private)',
    contactName: 'Storekeeper (You)',
    whatsappPhone: '919800000009',
    supportsBorrowReplace: true,
    supportsDirectSale: true,
  },
];

interface SeedStockInput {
  id: string;
  holderId: string;
  rawText: string;
  quantity: number;
  binLocation: string;
  lastConfirmed: string;
  unitPriceInr: number;
}

const RAW_SEED_STOCK: SeedStockInput[] = [
  // Bearings: Zero exact "SKF 6205-2RS1 C3" in stock — proves cross-brand equivalent + safety blocking!
  {
    id: 'stk-01',
    holderId: 'h-hingna-2',
    rawText: 'FAG 6205-C-2HRS-C3',
    quantity: 3,
    binLocation: 'Rack B2-04',
    lastConfirmed: '2026-12-14',
    unitPriceInr: 345,
  },
  {
    id: 'stk-02',
    holderId: 'h-workshop-1',
    rawText: 'NSK 6205DDU C3',
    quantity: 4,
    binLocation: 'Shelf A-11',
    lastConfirmed: '2026-12-13',
    unitPriceInr: 330,
  },
  {
    id: 'stk-03',
    holderId: 'h-hingna-1',
    rawText: 'Brg 6205-2RS nbc',
    quantity: 5,
    binLocation: 'Bin 14-A',
    lastConfirmed: '2026-10-28', // >30 days old -> triggers stale check ping!
    unitPriceInr: 260,
  },
  {
    id: 'stk-04',
    holderId: 'h-dealer-1',
    rawText: 'SKF 6205-2Z C3',
    quantity: 12,
    binLocation: 'Counter-62',
    lastConfirmed: '2026-12-15',
    unitPriceInr: 325,
  },
  {
    id: 'stk-05',
    holderId: 'h-dealer-1',
    rawText: 'SKF 6206-2RS1 C3',
    quantity: 8,
    binLocation: 'Counter-63',
    lastConfirmed: '2026-12-15',
    unitPriceInr: 425,
  },
  {
    id: 'stk-06',
    holderId: 'h-butibori-1',
    rawText: 'NTN 6205LLU/C3',
    quantity: 2,
    binLocation: 'Store-R4',
    lastConfirmed: '2026-12-10',
    unitPriceInr: 340,
  },
  {
    id: 'stk-07',
    holderId: 'h-hingna-1',
    rawText: '6306 2RS1 SKF C3',
    quantity: 2,
    binLocation: 'Bin 18-C',
    lastConfirmed: '2026-12-09',
    unitPriceInr: 640,
  },
  // V-Belts
  {
    id: 'stk-08',
    holderId: 'h-dealer-1',
    rawText: 'Pix B54 belt 17x1372 Li',
    quantity: 10,
    binLocation: 'Belt-Hook-B',
    lastConfirmed: '2026-12-15',
    unitPriceInr: 290,
  },
  {
    id: 'stk-09',
    holderId: 'h-hingna-2',
    rawText: 'Gates B-54 classical belt',
    quantity: 4,
    binLocation: 'Rack D1',
    lastConfirmed: '2026-12-11',
    unitPriceInr: 360,
  },
  {
    id: 'stk-10',
    holderId: 'h-butibori-1',
    rawText: 'Fenner B-55 V-belt',
    quantity: 3,
    binLocation: 'Belt-Rack-2',
    lastConfirmed: '2026-12-04',
    unitPriceInr: 350,
  },
  {
    id: 'stk-11',
    holderId: 'h-hingna-1',
    rawText: 'Fenner A-42 belt',
    quantity: 6,
    binLocation: 'Bin 04-B',
    lastConfirmed: '2026-10-18',
    unitPriceInr: 185,
  },
  // Inductive Proximity Sensors
  {
    id: 'stk-12',
    holderId: 'h-workshop-1',
    rawText: 'Autonics PR12-2DN',
    quantity: 4,
    binLocation: 'Elec-Tray-2',
    lastConfirmed: '2026-12-14',
    unitPriceInr: 890,
  },
  {
    id: 'stk-13',
    holderId: 'h-hingna-2',
    rawText: 'Autonics PR12-2DP',
    quantity: 3,
    binLocation: 'Panel-Spare-1',
    lastConfirmed: '2026-12-13',
    unitPriceInr: 910,
  },
  {
    id: 'stk-14',
    holderId: 'h-butibori-1',
    rawText: 'Autonics PR12-4DN',
    quantity: 2,
    binLocation: 'PLC-Cab-2',
    lastConfirmed: '2026-12-11',
    unitPriceInr: 920,
  },
  {
    id: 'stk-15',
    holderId: 'h-butibori-1',
    rawText: 'Pepperl+Fuchs NBB4-12GM50-E2',
    quantity: 2,
    binLocation: 'PLC-Cab-3',
    lastConfirmed: '2026-12-12',
    unitPriceInr: 1850,
  },
  {
    id: 'stk-16',
    holderId: 'h-dealer-1',
    rawText: 'SICK IME12-04BPSZC0S',
    quantity: 5,
    binLocation: 'Auto-Shelf-4',
    lastConfirmed: '2026-12-15',
    unitPriceInr: 2100,
  },
];

export function buildSeedStockRecords(): StockRecord[] {
  return RAW_SEED_STOCK.map((item) => ({
    id: item.id,
    holderId: item.holderId,
    rawText: item.rawText,
    parsed: parsePart(item.rawText),
    quantity: item.quantity,
    binLocation: item.binLocation,
    lastConfirmed: item.lastConfirmed,
    unitPriceInr: item.unitPriceInr,
    source: 'SEED',
    pingStatus: 'IDLE',
  }));
}

export interface DemoScenario {
  id: string;
  label: string;
  query: string;
  machine: string;
  badge: string;
  summary: string;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'bearing-c3',
    label: 'Bearing: SKF 6205-2RS1 C3',
    query: 'SKF 6205-2RS1 C3',
    machine: 'Hydraulic Press Line #4 — Main Drive Motor',
    badge: 'Cross-Brand + C3 Safety',
    summary: 'Zero SKF exact stock -> finds FAG 2HRS-C3, NSK DDU C3 & NTN LLU/C3; warns on unstated CN & 2Z; blocks 6206.',
  },
  {
    id: 'belt-b54',
    label: 'V-Belt: Fenner B-54',
    query: 'Fenner B-54',
    machine: 'Air Compressor #2 — Pulley Drive',
    badge: 'Inch ↔ Metric',
    summary: 'Matches Pix 17×1372 Li & Gates B-54 as Exact; flags B-55 (+25mm) to verify tensioner; blocks Section A.',
  },
  {
    id: 'sensor-npn',
    label: 'Sensor: Omron E2E-X2ME1',
    query: 'Omron E2E-X2ME1',
    machine: 'CNC Auto-Feeder — Home Limit Switch',
    badge: 'PLC Polarity Block',
    summary: 'Matches Autonics PR12-2DN (M12 NPN NO 2mm Flush); warns on 4mm Non-Flush; HARD-BLOCKS PNP PR12-2DP.',
  },
  {
    id: 'sensor-param',
    label: 'Parametric: M12 PNP NO 4mm Flush',
    query: 'M12 PNP NO 4mm 24VDC flush',
    machine: 'Packaging Conveyor #1 — Carton Counter',
    badge: 'Free-Text Spec',
    summary: 'Matches Pepperl+Fuchs NBB4-12GM50-E2 & SICK IME12 (warns on M12 plug vs cable).',
  },
];
