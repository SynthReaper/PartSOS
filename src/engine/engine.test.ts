import { describe, expect, it } from 'vitest';
import { calculateDowntimeSavings } from '../calc/downtime';
import { DEMO_HOLDERS, buildSeedStockRecords } from '../data/demoSeed';
import { parseDelimitedText, rowsToStockRecords } from '../upload/spreadsheet';
import { evaluateCompatibility, searchInventory } from './matcher';
import { parsePart } from './parsePart';

const tierOf = (a: string, b: string) => evaluateCompatibility(parsePart(a), parsePart(b)).tier;

describe('Golden Bearing Compatibility Rules', () => {
  it('blocks 6205 vs 6206 despite 1-character string similarity', () => {
    expect(tierOf('SKF 6205-2RS1 C3', 'SKF 6206-2RS1 C3')).toBe('NOT_COMPATIBLE');
  });

  it('matches cross-brand double contact seals with explicit C3 (SKF 2RSH = FAG 2HRS = NSK DDU = NTN LLU)', () => {
    expect(tierOf('SKF 6205-2RSH/C3', 'FAG 6205-C-2HRS-C3')).toBe('EXACT_DROP_IN');
    expect(tierOf('SKF 6205-2RS1 C3', 'NSK 6205DDU C3')).toBe('EXACT_DROP_IN');
    expect(tierOf('SKF 6205-2RS1 C3', 'NTN 6205LLU/C3')).toBe('EXACT_DROP_IN');
  });

  it('parses stuck-together designations without hyphens or spaces', () => {
    const p1 = parsePart('62052RSHC3');
    const p2 = parsePart('NSK 6205DDU');
    expect(p1.specs.family).toBe('BEARING');
    expect(p2.specs.family).toBe('BEARING');
    if (p1.specs.family === 'BEARING') {
      expect(p1.specs.basicCode).toBe('6205');
      expect(p1.specs.closure).toBe('CONTACT_SEAL_2RS');
      expect(p1.specs.clearance).toBe('C3');
    }
    if (p2.specs.family === 'BEARING') {
      expect(p2.specs.basicCode).toBe('6205');
      expect(p2.specs.closure).toBe('CONTACT_SEAL_2RS');
    }
  });

  it('flags 2RS1 vs 2Z metal shield as COMPATIBLE_VERIFY (never exact)', () => {
    expect(tierOf('SKF 6205-2RS1 C3', 'SKF 6205-2Z C3')).toBe('COMPATIBLE_VERIFY');
  });

  it('flags C3 vs unstated clearance as COMPATIBLE_VERIFY (never exact)', () => {
    expect(tierOf('SKF 6205-2RS1/C3', 'Brg 6205-2RS nbc')).toBe('COMPATIBLE_VERIFY');
  });

  it('flags single-sided RS vs double-sided 2RS as COMPATIBLE_VERIFY', () => {
    expect(tierOf('6205-2RS', 'Brg 6205-RS')).toBe('COMPATIBLE_VERIFY');
  });

  it('flags bare designation with missing seal as COMPATIBLE_VERIFY', () => {
    expect(tierOf('6205-2RS', '6205')).toBe('COMPATIBLE_VERIFY');
  });

  it('normalizes messy storekeeper strings to the same bearing', () => {
    expect(tierOf('6205 2rs skf', '6205-2RS')).toBe('EXACT_DROP_IN');
  });

  it('verifies ISO 15 boundary dimensions for 6200 & 6205', () => {
    const b00 = parsePart('6200-2Z');
    const b05 = parsePart('6205-2RS1');
    expect(b00.specs.family === 'BEARING' && b00.specs.boreMm).toBe(10);
    expect(b05.specs.family === 'BEARING' && b05.specs.boreMm).toBe(25);
    expect(b05.specs.family === 'BEARING' && b05.specs.odMm).toBe(52);
  });
});

describe('Golden V-Belt Compatibility Rules (Inch <-> Metric)', () => {
  it('matches Fenner B-54 with Pix 17x1372 Li as EXACT_DROP_IN', () => {
    expect(tierOf('Fenner B-54', 'Pix B54 belt 17x1372 Li')).toBe('EXACT_DROP_IN');
  });

  it('flags B-54 vs B-55 (+25mm) as COMPATIBLE_VERIFY for tensioner check', () => {
    expect(tierOf('Fenner B-54', 'Fenner B-55 V-belt')).toBe('COMPATIBLE_VERIFY');
  });

  it('blocks different pulley profiles (Section A vs Section B)', () => {
    expect(tierOf('Fenner B-54', 'Fenner A-54')).toBe('NOT_COMPATIBLE');
  });

  it('does not misclassify C3 bearing clearance as a C-section V-belt', () => {
    expect(parsePart('6205 2rs c3').family).toBe('BEARING');
  });
});

describe('Golden Inductive Proximity Sensor Safety Rules', () => {
  it('cross-matches Omron E2E-X2ME1 with Autonics PR12-2DN as EXACT_DROP_IN', () => {
    expect(tierOf('Omron E2E-X2ME1', 'Autonics PR12-2DN')).toBe('EXACT_DROP_IN');
  });

  it('HARD-BLOCKS NPN vs PNP polarity mismatch', () => {
    expect(tierOf('Omron E2E-X2ME1', 'Autonics PR12-2DP')).toBe('NOT_COMPATIBLE');
  });

  it('flags Flush 2mm vs Non-Flush 4mm (same NPN NO) as COMPATIBLE_VERIFY', () => {
    expect(tierOf('Omron E2E-X2ME1', 'Autonics PR12-4DN')).toBe('COMPATIBLE_VERIFY');
  });

  it('HARD-BLOCKS 230VAC vs 24VDC sensor voltage mismatch', () => {
    expect(tierOf('M12 PNP NO 4mm 230VAC flush', 'Pepperl+Fuchs NBB4-12GM50-E2')).toBe('NOT_COMPATIBLE');
  });

  it('matches parametric query against SICK & Pepperl+Fuchs catalog models', () => {
    expect(tierOf('M12 PNP NO 4mm 24VDC flush', 'Pepperl+Fuchs NBB4-12GM50-E2')).toBe('EXACT_DROP_IN');
    expect(tierOf('M12 PNP NO 4mm 24VDC flush', 'SICK IME12-04BPSZC0S')).toBe('EXACT_DROP_IN');
  });
});

describe('Messy Sheet Intake, Search Safety & Calculator', () => {
  it('auto-skips factory title banner rows and parses columns accurately', () => {
    const csv = [
      'SHREE GANESH PRECISION WORKS - HINGNA MIDC',
      'SPARES REGISTER',
      'Item Particulars,Rack / Bin,Stock Qty,Last Checked',
      '"6205, 2rs skf c3",R1-A4,4,2026-12-12',
      'Hydraulic oil ISO VG 68,Y-01,1,2026-12-09',
    ].join('\n');
    const parsed = rowsToStockRecords(parseDelimitedText(csv), 'h-you', 'CSV');
    expect(parsed.skippedBannerRows).toBe(2);
    expect(parsed.records).toHaveLength(2);
    expect(parsed.records[0].quantity).toBe(4);
    expect(parsed.records[0].parsed.family).toBe('BEARING');
    expect(parsed.records[1].parsed.confidence).toBe('UNPARSED');
  });

  it('separates safe matches from blocked look-alikes in searchInventory', () => {
    const stock = buildSeedStockRecords();
    const res = searchInventory('SKF 6205-2RS1 C3', stock, DEMO_HOLDERS, Date.parse('2026-12-16'));
    expect(
      res.matches.every(
        (m) => m.stock.parsed.specs.family === 'BEARING' && m.stock.parsed.specs.basicCode === '6205',
      ),
    ).toBe(true);
    expect(res.blockedLookalikes.some((b) => b.stock.rawText.includes('6206'))).toBe(true);
  });

  it('flags stale stock older than 30 days', () => {
    const stock = buildSeedStockRecords();
    const res = searchInventory('SKF 6205-2RS1 C3', stock, DEMO_HOLDERS, Date.parse('2026-12-16'));
    const nbcMatch = res.matches.find((m) => m.stock.rawText.includes('nbc'));
    expect(nbcMatch?.isStale).toBe(true);
  });

  it('calculates downtime avoided and E-way bill threshold accurately', () => {
    const calc = calculateDowntimeSavings({
      hourlyStoppageCostInr: 12000,
      normalLeadHours: 24,
      measuredMatchSeconds: 36,
      pickupEtaMinutes: 18,
      consignmentValueInr: 65000,
    });
    expect(calc.hoursSaved).toBeGreaterThan(23.5);
    expect(calc.lossAvoidedInr).toBeGreaterThan(280000);
    expect(calc.ewayBillWarning).toBe(true);
  });
});
