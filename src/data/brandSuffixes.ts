import type { BearingClosure } from '../engine/types';

export interface SuffixRule {
  tokens: string[];
  closure: BearingClosure;
  canonicalSuffix: string;
  explanation: string;
}

/**
 * Per-brand bearing seal/shield suffix tables.
 * Different manufacturers encode identical double contact seals differently:
 * SKF: 2RS1 / 2RSH | FAG: 2HRS / 2RSR | NSK: DDU | NTN: LLU | Generic/NBC: 2RS
 */
export const BRAND_BEARING_SUFFIX_RULES: Record<string, SuffixRule[]> = {
  SKF: [
    { tokens: ['2RSH', '2RS1', '2RS'], closure: 'CONTACT_SEAL_2RS', canonicalSuffix: '2RSH/2RS1', explanation: 'SKF double-sided NBR contact rubber seal' },
    { tokens: ['2RZ'], closure: 'NON_CONTACT_SEAL_2RZ', canonicalSuffix: '2RZ', explanation: 'SKF double-sided low-friction non-contact seal' },
    { tokens: ['2Z', 'ZZ'], closure: 'METAL_SHIELD_2Z', canonicalSuffix: '2Z', explanation: 'SKF double-sided pressed steel shield' },
    { tokens: ['RSH', 'RS1', 'RS'], closure: 'SINGLE_SEAL_RS', canonicalSuffix: 'RS1', explanation: 'SKF single-sided contact rubber seal' },
    { tokens: ['Z'], closure: 'SINGLE_SHIELD_Z', canonicalSuffix: 'Z', explanation: 'SKF single-sided pressed steel shield' },
  ],
  FAG: [
    { tokens: ['2HRS', '2RSR', '2RS'], closure: 'CONTACT_SEAL_2RS', canonicalSuffix: '2HRS/2RSR', explanation: 'FAG double-sided lip contact seal (equiv. SKF 2RSH/2RS1)' },
    { tokens: ['2BRS', '2RZ'], closure: 'NON_CONTACT_SEAL_2RZ', canonicalSuffix: '2BRS', explanation: 'FAG double-sided non-contact labyrinth seal' },
    { tokens: ['2ZR', '2Z', 'ZZ'], closure: 'METAL_SHIELD_2Z', canonicalSuffix: '2ZR', explanation: 'FAG double-sided steel shield (equiv. SKF 2Z)' },
    { tokens: ['HRS', 'RSR', 'RS'], closure: 'SINGLE_SEAL_RS', canonicalSuffix: 'HRS', explanation: 'FAG single-sided contact rubber seal' },
    { tokens: ['ZR', 'Z'], closure: 'SINGLE_SHIELD_Z', canonicalSuffix: 'ZR', explanation: 'FAG single-sided metal shield' },
  ],
  NSK: [
    { tokens: ['DDU', 'DD', '2RS'], closure: 'CONTACT_SEAL_2RS', canonicalSuffix: 'DDU', explanation: 'NSK double-sided contact rubber seal (equiv. SKF 2RS1)' },
    { tokens: ['VV', '2RZ'], closure: 'NON_CONTACT_SEAL_2RZ', canonicalSuffix: 'VV', explanation: 'NSK double-sided non-contact rubber seal (equiv. SKF 2RZ)' },
    { tokens: ['ZZ', '2Z'], closure: 'METAL_SHIELD_2Z', canonicalSuffix: 'ZZ', explanation: 'NSK double-sided steel shield (equiv. SKF 2Z)' },
    { tokens: ['DU', 'RS'], closure: 'SINGLE_SEAL_RS', canonicalSuffix: 'DU', explanation: 'NSK single-sided contact rubber seal' },
    { tokens: ['Z'], closure: 'SINGLE_SHIELD_Z', canonicalSuffix: 'Z', explanation: 'NSK single-sided steel shield' },
  ],
  NTN: [
    { tokens: ['LLU', '2RS'], closure: 'CONTACT_SEAL_2RS', canonicalSuffix: 'LLU', explanation: 'NTN double-sided contact rubber seal (equiv. SKF 2RS1)' },
    { tokens: ['LLB', '2RZ'], closure: 'NON_CONTACT_SEAL_2RZ', canonicalSuffix: 'LLB', explanation: 'NTN double-sided non-contact rubber seal (equiv. SKF 2RZ)' },
    { tokens: ['ZZ', '2Z'], closure: 'METAL_SHIELD_2Z', canonicalSuffix: 'ZZ', explanation: 'NTN double-sided steel shield (equiv. SKF 2Z)' },
    { tokens: ['LU', 'RS'], closure: 'SINGLE_SEAL_RS', canonicalSuffix: 'LU', explanation: 'NTN single-sided contact rubber seal' },
    { tokens: ['Z'], closure: 'SINGLE_SHIELD_Z', canonicalSuffix: 'Z', explanation: 'NTN single-sided steel shield' },
  ],
  GENERIC: [
    { tokens: ['2RSH', '2RS1', '2HRS', '2RSR', 'DDU', 'LLU', '2RS'], closure: 'CONTACT_SEAL_2RS', canonicalSuffix: '2RS', explanation: 'Double-sided contact rubber seal' },
    { tokens: ['2RZ', '2BRS', 'VV', 'LLB'], closure: 'NON_CONTACT_SEAL_2RZ', canonicalSuffix: '2RZ', explanation: 'Double-sided non-contact rubber seal' },
    { tokens: ['2ZR', '2Z', 'ZZ', 'ZZR'], closure: 'METAL_SHIELD_2Z', canonicalSuffix: '2Z/ZZ', explanation: 'Double-sided pressed steel shield' },
    { tokens: ['RSH', 'RS1', 'HRS', 'RSR', 'DU', 'LU', 'RS'], closure: 'SINGLE_SEAL_RS', canonicalSuffix: 'RS', explanation: 'Single-sided contact seal (confirm if 2-sided needed)' },
    { tokens: ['ZR', 'Z'], closure: 'SINGLE_SHIELD_Z', canonicalSuffix: 'Z', explanation: 'Single-sided steel shield' },
    { tokens: ['OPEN'], closure: 'OPEN', canonicalSuffix: 'OPEN', explanation: 'Open bearing (no seals or shields)' },
  ],
};

export const KNOWN_BEARING_BRANDS = ['SKF', 'FAG', 'NSK', 'NTN', 'NBC', 'TIMKEN', 'KOYO', 'INA', 'NACHI', 'ZKL', 'NRB'];
export const KNOWN_BELT_BRANDS = ['FENNER', 'GATES', 'PIX', 'DUNLOP', 'OPTIBELT', 'CONTITECH', 'MITSUBOSHI', 'BANDO'];
export const KNOWN_SENSOR_BRANDS = ['OMRON', 'AUTONICS', 'SICK', 'PEPPERL+FUCHS', 'PEPPERL', 'P+F', 'IFM', 'SCHNEIDER', 'TURCK', 'BAUMER'];
