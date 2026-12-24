import { formatTabOriginLabel, TabOriginType } from 'src/utils/tabOrigin';
import type { KitchenQueueItem } from './KitchenQueue';

export type ActiveKitchenStatus = 'PENDING' | 'PREPARING' | 'READY';

export interface KitchenOrderGroup {
  groupKey: string;
  tabId: string;
  tabType: TabOriginType;
  tableNumber: number | null;
  customerName: string | null;
  customerPhone: string | null;
  status: ActiveKitchenStatus;
  items: KitchenQueueItem[];
  oldestCreatedAt: string;
  waiterNames: string[];
}

export function formatKitchenOrigin(group: {
  tabType: TabOriginType;
  tableNumber: number | null;
  customerName: string | null;
}): string {
  return formatTabOriginLabel({
    type: group.tabType,
    tableNumber: group.tableNumber,
    customerName: group.customerName,
    uppercasePrefix: true,
  });
}

export function getElapsedInfo(
  createdAtIso: string,
  nowMs: number,
): {
  minutes: number;
  compactText: string;
  severity: 'normal' | 'warning' | 'urgent';
} {
  const diffMin = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAtIso).getTime()) / 60000),
  );
  if (diffMin < 1) {
    return { minutes: 0, compactText: 'agora', severity: 'normal' };
  }
  if (diffMin < 60) {
    return {
      minutes: diffMin,
      compactText: `${diffMin} min`,
      severity: diffMin >= 15 ? 'urgent' : diffMin >= 10 ? 'warning' : 'normal',
    };
  }
  const hours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return {
    minutes: diffMin,
    compactText:
      remMin > 0 ? `${hours}h${String(remMin).padStart(2, '0')}` : `${hours}h`,
    severity: 'urgent',
  };
}
