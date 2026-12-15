import type { RequesterProfile } from '../data/localStore';
import type { Holder, SosRequest, StockRecord } from '../engine/types';

export type SyncMessage =
  | {
      type: 'SOS_UPDATED';
      sos: SosRequest | null;
      sentAt: number;
    }
  | {
      type: 'STATE_SYNC';
      holders: Holder[];
      stock: StockRecord[];
      requester: RequesterProfile;
      sentAt: number;
    }
  | {
      type: 'RESET';
      sos: null;
      sentAt: number;
    };

const CHANNEL_NAME = 'partsos-junction2027-live-v1';

export function createLiveChannel(onMessage: (msg: SyncMessage) => void): {
  broadcast: (msg: SyncMessage) => void;
  close: () => void;
} {
  if (typeof BroadcastChannel === 'undefined') {
    return {
      broadcast: () => undefined,
      close: () => undefined,
    };
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event: MessageEvent<SyncMessage>) => {
    if (event.data && typeof event.data.type === 'string') {
      onMessage(event.data);
    }
  };
  return {
    broadcast: (msg: SyncMessage) => {
      try {
        channel.postMessage(msg);
      } catch {
        // Ignore closed-channel edge cases
      }
    },
    close: () => {
      try {
        channel.close();
      } catch {
        // Ignore
      }
    },
  };
}

export function buildWhatsAppSosLink(holder: Holder, sos: SosRequest, stock: StockRecord): string {
  const urgencyLabel =
    sos.urgency === 'LINE_DOWN_CRITICAL'
      ? 'URGENT LINE-DOWN'
      : sos.urgency === 'DEGRADED_HIGH'
        ? 'HIGH PRIORITY'
        : 'STANDARD';
  const lines = [
    `[PartSOS ${urgencyLabel}]`,
    `Factory: ${sos.requesterFactory} (${sos.requesterCluster})`,
    `Needed: ${sos.queryRaw} (Qty ${sos.quantityNeeded})`,
    `Matched Item in Your Store: ${stock.rawText} [Bin: ${stock.binLocation}]`,
    'Can you physically verify in hand & hold 30 mins? Reply YES or NO.',
  ];
  return `https://wa.me/${holder.whatsappPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildWhatsAppPingLink(holder: Holder, stock: StockRecord): string {
  const msg = `PartSOS Quick Stock Check: Hi ${holder.contactName}, do you still have "${stock.rawText}" (last confirmed ${stock.lastConfirmed}) in stock? Reply Y or N.`;
  return `https://wa.me/${holder.whatsappPhone}?text=${encodeURIComponent(msg)}`;
}
