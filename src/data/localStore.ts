import type { Holder, SosRequest, StockRecord } from '../engine/types';

export interface RequesterProfile {
  requesterName: string;
  requesterFactory: string;
  requesterCluster: string;
  requesterGstin: string;
  requesterAddress: string;
  defaultMachine: string;
}

export const EMPTY_REQUESTER_PROFILE: RequesterProfile = {
  requesterName: '',
  requesterFactory: '',
  requesterCluster: '',
  requesterGstin: '',
  requesterAddress: '',
  defaultMachine: '',
};

const KEYS = {
  requester: 'partsos.requester.v1',
  holders: 'partsos.holders.v1',
  stock: 'partsos.stock.v1',
  sos: 'partsos.sos.v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRequester(): RequesterProfile {
  return readJson<RequesterProfile>(KEYS.requester, EMPTY_REQUESTER_PROFILE);
}

export function saveRequester(profile: RequesterProfile): void {
  writeJson(KEYS.requester, profile);
}

export function loadHolders(): Holder[] {
  return readJson<Holder[]>(KEYS.holders, []);
}

export function saveHolders(holders: Holder[]): void {
  writeJson(KEYS.holders, holders);
}

export function loadStock(): StockRecord[] {
  return readJson<StockRecord[]>(KEYS.stock, []);
}

export function saveStock(stock: StockRecord[]): void {
  writeJson(KEYS.stock, stock);
}

export function loadSos(): SosRequest | null {
  return readJson<SosRequest | null>(KEYS.sos, null);
}

export function saveSos(sos: SosRequest | null): void {
  writeJson(KEYS.sos, sos);
}

export function clearAllLocalData(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KEYS.requester);
    window.localStorage.removeItem(KEYS.holders);
    window.localStorage.removeItem(KEYS.stock);
    window.localStorage.removeItem(KEYS.sos);
  } catch {
    // Ignore
  }
}
