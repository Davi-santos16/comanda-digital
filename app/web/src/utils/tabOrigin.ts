export type TabOriginType = 'TABLE' | 'COUNTER' | 'TAKEOUT';

export const PRINT_ON_CLOSE_STORAGE_KEY = 'comanda_digital_print_on_close';

export function getPrintOnClosePreference(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(PRINT_ON_CLOSE_STORAGE_KEY) === 'true';
}

export function setPrintOnClosePreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    PRINT_ON_CLOSE_STORAGE_KEY,
    enabled ? 'true' : 'false',
  );
}

export function getTabTypeLabel(type: TabOriginType): string {
  switch (type) {
    case 'TABLE':
      return 'Mesa';
    case 'TAKEOUT':
      return 'Retirada';
    case 'COUNTER':
      return 'Balcão';
  }
}

export function formatTabOriginLabel(params: {
  type?: TabOriginType;
  tableNumber?: number | null;
  customerName?: string | null;
  separator?: string;
  uppercasePrefix?: boolean;
}): string {
  const {
    type = 'COUNTER',
    tableNumber = null,
    customerName = null,
    separator = ' — ',
    uppercasePrefix = false,
  } = params;

  if (tableNumber !== null && tableNumber !== undefined) {
    const prefix = uppercasePrefix ? 'MESA' : 'Mesa';
    return `${prefix} ${String(tableNumber).padStart(2, '0')}`;
  }

  const trimmedName = customerName?.trim() || '';
  const baseLabel =
    type === 'TAKEOUT'
      ? uppercasePrefix
        ? 'RETIRADA'
        : 'Retirada'
      : uppercasePrefix
        ? 'BALCÃO'
        : 'Balcão';

  return trimmedName ? `${baseLabel}${separator}${trimmedName}` : baseLabel;
}
