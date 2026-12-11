import { formatDiscountPercent } from './discount';
import type { TabOriginType } from './tabOrigin';

export type ThermalPaperWidth = '58mm' | '80mm';

const THERMAL_WIDTH_STORAGE_KEY = 'comanda_digital_thermal_width';

export interface ThermalLineItem {
  quantity: number;
  name: string;
  unitPrice?: number;
  notes?: string | null;
  categoryName?: string;
}

export interface ThermalPaymentEntry {
  method: 'PIX' | 'CARD' | 'CASH';
  amount: number;
}

export interface ThermalPreBillParams {
  originLabel: string;
  tabType?: TabOriginType;
  customerName?: string | null;
  customerPhone?: string | null;
  paymentStatusLabel?: string;
  openedAtIso?: string | null;
  waiterName?: string | null;
  items: ThermalLineItem[];
  subtotal: number;
  serviceFee: number;
  serviceFeeApplied: boolean;
  discount: number;
  discountPercent?: number;
  total: number;
  peopleCount?: number;
  paperWidth?: ThermalPaperWidth;
}

export interface ThermalPaymentReceiptParams {
  originLabel: string;
  tabType?: TabOriginType;
  customerName?: string | null;
  customerPhone?: string | null;
  paymentStatusLabel?: string;
  closedAtIso?: string | null;
  operatorName?: string | null;
  items?: ThermalLineItem[];
  subtotal: number;
  serviceFee: number;
  discount: number;
  discountPercent?: number;
  total: number;
  payments: ThermalPaymentEntry[];
  cashReceived?: number;
  changeAmount?: number;
  paperWidth?: ThermalPaperWidth;
}

export interface ThermalKitchenTicketParams {
  originLabel: string;
  tabType?: TabOriginType;
  customerName?: string | null;
  customerPhone?: string | null;
  createdAtIso: string;
  waiterNames: string[];
  statusLabel?: string;
  items: ThermalLineItem[];
  paperWidth?: ThermalPaperWidth;
}

const PAYMENT_LABEL: Record<ThermalPaymentEntry['method'], string> = {
  PIX: 'PIX',
  CARD: 'Cartão',
  CASH: 'Dinheiro',
};

export function getThermalPaperWidth(): ThermalPaperWidth {
  if (typeof window === 'undefined') return '80mm';
  const stored = window.localStorage.getItem(THERMAL_WIDTH_STORAGE_KEY);
  return stored === '58mm' ? '58mm' : '80mm';
}

export function setThermalPaperWidth(width: ThermalPaperWidth): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(THERMAL_WIDTH_STORAGE_KEY, width);
}

export function parseOrderNotes(notes: string | null | undefined): {
  addons: string[];
  observation: string | null;
} {
  if (!notes) {
    return { addons: [], observation: null };
  }
  const trimmed = notes.trim();
  if (!trimmed.startsWith('Adicionais: ')) {
    return { addons: [], observation: trimmed || null };
  }
  const obsSeparator = ' | Obs: ';
  const separatorIdx = trimmed.indexOf(obsSeparator);
  const addonsSegment =
    separatorIdx >= 0
      ? trimmed.slice('Adicionais: '.length, separatorIdx)
      : trimmed.slice('Adicionais: '.length);
  const observation =
    separatorIdx >= 0
      ? trimmed.slice(separatorIdx + obsSeparator.length).trim() || null
      : null;
  const addons = addonsSegment
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  return { addons, observation };
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateTime(iso?: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function openThermalPrintWindow(
  title: string,
  bodyHtml: string,
  paperWidth: ThermalPaperWidth,
): void {
  const is58 = paperWidth === '58mm';
  const printableWidth = is58 ? '48mm' : '72mm';
  const screenMaxWidth = is58 ? '220px' : '305px';
  const baseFontSize = is58 ? '11.5px' : '12.5px';

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page {
      size: ${paperWidth} auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      color: #000;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      font-family: 'Courier New', Courier, monospace;
      font-size: ${baseFontSize};
      line-height: 1.28;
      background: #fff;
    }
    .ticket {
      width: 100%;
      max-width: ${screenMaxWidth};
      margin: 0 auto;
      padding: 10px 8px 18px;
    }
    @media print {
      .ticket {
        width: ${printableWidth};
        max-width: ${printableWidth};
        margin: 0 auto;
        padding: 2mm 1.5mm 5mm;
      }
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .title {
      font-size: ${is58 ? '14px' : '15px'};
      font-weight: 800;
      text-align: center;
      margin: 0 0 2px;
      letter-spacing: 0.3px;
    }
    .origin-banner {
      border: 2px solid #000;
      padding: 4px 6px;
      text-align: center;
      font-size: ${is58 ? '15px' : '17px'};
      font-weight: 900;
      margin: 6px 0;
    }
    .takeout-banner {
      background: #000;
      color: #fff !important;
      padding: 5px 6px;
      text-align: center;
      font-size: ${is58 ? '13px' : '14.5px'};
      font-weight: 900;
      letter-spacing: 0.5px;
      margin: 5px 0;
    }
    .customer-box {
      border: 1.5px dashed #000;
      padding: 4px 6px;
      text-align: center;
      margin: 5px 0;
    }
    .customer-name {
      font-size: ${is58 ? '13.5px' : '15px'};
      font-weight: 900;
    }
    .status-pill {
      border: 1.5px solid #000;
      padding: 2px 6px;
      text-align: center;
      font-size: ${is58 ? '11px' : '12px'};
      font-weight: 800;
      margin: 4px 0;
    }
    .meta {
      font-size: ${is58 ? '10.5px' : '11.5px'};
      margin: 2px 0;
      text-align: center;
    }
    .divider {
      border-top: 1px dashed #000;
      margin: 7px 0;
    }
    .double-divider {
      border-top: 2px solid #000;
      margin: 7px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    td {
      vertical-align: top;
      padding: 2px 0;
    }
    .item-detail {
      font-size: ${is58 ? '10.5px' : '11.5px'};
      padding-left: 10px;
    }
    .total-row td {
      font-size: ${is58 ? '14px' : '15.5px'};
      font-weight: 900;
      padding-top: 4px;
    }
    .kitchen-item {
      margin: 7px 0;
      padding-bottom: 6px;
      border-bottom: 1px dashed #000;
    }
    .kitchen-item:last-child {
      border-bottom: none;
    }
    .kitchen-qty-name {
      font-size: ${is58 ? '15px' : '17px'};
      font-weight: 900;
      line-height: 1.2;
    }
    .kitchen-addon {
      font-size: ${is58 ? '12.5px' : '13.5px'};
      font-weight: 800;
      padding-left: 10px;
      margin-top: 2px;
    }
    .kitchen-obs {
      margin-top: 4px;
      border: 1.5px solid #000;
      padding: 3px 5px;
      font-size: ${is58 ? '12px' : '13px'};
      font-weight: 900;
    }
    .footer {
      font-size: ${is58 ? '10px' : '11px'};
      text-align: center;
      margin-top: 8px;
    }
  </style>
</head>
<body>
  <div class="ticket">
    ${bodyHtml}
  </div>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=420,height=640');
  if (!printWindow) return;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onafterprint = () => {
    printWindow.close();
  };

  window.setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 120);
}

function renderCommercialItemsRows(items: ThermalLineItem[]): string {
  return items
    .map((item) => {
      const lineTotal =
        item.unitPrice !== undefined ? item.unitPrice * item.quantity : null;
      const parsed = parseOrderNotes(item.notes);
      const addonsHtml = parsed.addons
        .map(
          (addon) =>
            `<tr><td colspan="2" class="item-detail">${escapeHtml(addon)}</td></tr>`,
        )
        .join('');
      const obsHtml = parsed.observation
        ? `<tr><td colspan="2" class="item-detail">Obs: ${escapeHtml(parsed.observation)}</td></tr>`
        : '';

      return `
        <tr>
          <td class="bold">${item.quantity}x ${escapeHtml(item.name)}</td>
          <td class="right bold">${lineTotal !== null ? formatBRL(lineTotal) : ''}</td>
        </tr>
        ${addonsHtml}
        ${obsHtml}
      `;
    })
    .join('');
}

function renderTakeoutCustomerDetails(params: {
  tabType?: TabOriginType;
  customerName?: string | null;
  customerPhone?: string | null;
}): string {
  const trimmedName = params.customerName?.trim() || '';
  const trimmedPhone = params.customerPhone?.trim() || '';

  if (params.tabType !== 'TAKEOUT' && !trimmedPhone) {
    return '';
  }

  const lines: string[] = [];
  if (trimmedName) {
    lines.push(`<div class="customer-name">Cliente: ${escapeHtml(trimmedName)}</div>`);
  }
  if (trimmedPhone) {
    lines.push(`<div class="meta bold">Tel: ${escapeHtml(trimmedPhone)}</div>`);
  }

  return lines.length > 0 ? `<div class="customer-box">${lines.join('')}</div>` : '';
}

export function printThermalPreBill(params: ThermalPreBillParams): void {
  const width = params.paperWidth ?? getThermalPaperWidth();
  const validPeople = Math.max(1, Math.floor(params.peopleCount ?? 1));
  const perPerson = Number((params.total / validPeople).toFixed(2));
  const isTakeout = params.tabType === 'TAKEOUT';

  const itemsHtml = renderCommercialItemsRows(params.items);
  const discountLabel =
    params.discountPercent && params.discountPercent > 0
      ? `Desconto (${formatDiscountPercent(params.discountPercent)})`
      : 'Desconto';
  const discountRow =
    params.discount > 0
      ? `<tr><td>${discountLabel}</td><td class="right">- ${formatBRL(params.discount)}</td></tr>`
      : '';
  const splitRow =
    validPeople > 1
      ? `<tr><td>Divisão (${validPeople} pessoas)</td><td class="right bold">${formatBRL(perPerson)}/cada</td></tr>`
      : '';

  const customerHtml = renderTakeoutCustomerDetails({
    tabType: params.tabType,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
  });

  const statusText =
    params.paymentStatusLabel ??
    (isTakeout ? 'A PAGAR NA RETIRADA' : undefined);

  const bodyHtml = `
    <div class="title">${isTakeout ? 'COMPROVANTE DE RETIRADA' : 'CONFERÊNCIA DE CONTA'}</div>
    ${isTakeout ? '<div class="takeout-banner">*** PARA RETIRADA / VIAGEM ***</div>' : ''}
    <div class="origin-banner">${escapeHtml(params.originLabel)}</div>
    ${customerHtml}
    ${statusText ? `<div class="status-pill">${escapeHtml(statusText)}</div>` : ''}
    <div class="meta">Emissão: ${formatDateTime()}</div>
    ${params.openedAtIso ? `<div class="meta">Abertura: ${formatDateTime(params.openedAtIso)}</div>` : ''}
    ${params.waiterName ? `<div class="meta">Atendimento: ${escapeHtml(params.waiterName)}</div>` : ''}
    <div class="divider"></div>
    <table>${itemsHtml}</table>
    <div class="divider"></div>
    <table>
      <tr>
        <td>Subtotal</td>
        <td class="right">${formatBRL(params.subtotal)}</td>
      </tr>
      <tr>
        <td>${params.serviceFeeApplied ? 'Taxa serviço (10%)' : 'Taxa serviço (isenta)'}</td>
        <td class="right">${formatBRL(params.serviceFee)}</td>
      </tr>
      ${discountRow}
      <tr class="total-row">
        <td>TOTAL</td>
        <td class="right">${formatBRL(params.total)}</td>
      </tr>
      ${splitRow}
    </table>
    <div class="divider"></div>
    <div class="footer">${isTakeout ? 'Apresente este comprovante na retirada — Sem valor fiscal' : 'Conferência de consumo — Sem valor fiscal'}</div>
  `;

  openThermalPrintWindow(
    `${isTakeout ? 'Retirada' : 'Conferência'} - ${params.originLabel}`,
    bodyHtml,
    width,
  );
}

export function printThermalPaymentReceipt(
  params: ThermalPaymentReceiptParams,
): void {
  const width = params.paperWidth ?? getThermalPaperWidth();
  const isTakeout = params.tabType === 'TAKEOUT';
  const itemsSection =
    params.items && params.items.length > 0
      ? `<table>${renderCommercialItemsRows(params.items)}</table><div class="divider"></div>`
      : '';

  const discountLabel =
    params.discountPercent && params.discountPercent > 0
      ? `Desconto (${formatDiscountPercent(params.discountPercent)})`
      : 'Desconto';
  const discountRow =
    params.discount > 0
      ? `<tr><td>${discountLabel}</td><td class="right">- ${formatBRL(params.discount)}</td></tr>`
      : '';

  const paymentsRows = params.payments
    .map(
      (p) =>
        `<tr><td>${escapeHtml(PAYMENT_LABEL[p.method])}</td><td class="right bold">${formatBRL(p.amount)}</td></tr>`,
    )
    .join('');

  const cashDetailsRows =
    params.cashReceived && params.cashReceived > 0
      ? `
        <tr><td>Recebido (Dinheiro)</td><td class="right">${formatBRL(params.cashReceived)}</td></tr>
        <tr><td>Troco</td><td class="right bold">${formatBRL(params.changeAmount ?? 0)}</td></tr>
      `
      : '';

  const customerHtml = renderTakeoutCustomerDetails({
    tabType: params.tabType,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
  });

  const statusText =
    params.paymentStatusLabel ?? (isTakeout ? 'PAGO — RETIRADA' : undefined);

  const bodyHtml = `
    <div class="title">${isTakeout ? 'COMPROVANTE DE RETIRADA' : 'COMPROVANTE DE VENDA'}</div>
    ${isTakeout ? '<div class="takeout-banner">*** PARA RETIRADA / VIAGEM ***</div>' : ''}
    <div class="origin-banner">${escapeHtml(params.originLabel)}</div>
    ${customerHtml}
    ${statusText ? `<div class="status-pill">${escapeHtml(statusText)}</div>` : ''}
    <div class="meta">${formatDateTime(params.closedAtIso)}</div>
    ${params.operatorName ? `<div class="meta">Operador: ${escapeHtml(params.operatorName)}</div>` : ''}
    <div class="divider"></div>
    ${itemsSection}
    <table>
      <tr>
        <td>Subtotal</td>
        <td class="right">${formatBRL(params.subtotal)}</td>
      </tr>
      <tr>
        <td>Taxa de serviço</td>
        <td class="right">${formatBRL(params.serviceFee)}</td>
      </tr>
      ${discountRow}
      <tr class="total-row">
        <td>TOTAL PAGO</td>
        <td class="right">${formatBRL(params.total)}</td>
      </tr>
    </table>
    <div class="divider"></div>
    <div class="bold" style="margin-bottom:3px;">PAGAMENTO</div>
    <table>
      ${paymentsRows || `<tr><td>Isento / Desconto</td><td class="right">${formatBRL(0)}</td></tr>`}
      ${cashDetailsRows}
    </table>
    <div class="divider"></div>
    <div class="footer">${isTakeout ? 'Apresente este comprovante na retirada!<br/>Obrigado pela preferência — Sem valor fiscal' : 'Obrigado pela preferência!<br/>Documento sem valor fiscal'}</div>
  `;

  openThermalPrintWindow(
    `Comprovante - ${params.originLabel}`,
    bodyHtml,
    width,
  );
}

export function printThermalKitchenTicket(
  params: ThermalKitchenTicketParams,
): void {
  const width = params.paperWidth ?? getThermalPaperWidth();
  const isTakeout = params.tabType === 'TAKEOUT';
  const timeOnly = new Date(params.createdAtIso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const itemsHtml = params.items
    .map((item) => {
      const parsed = parseOrderNotes(item.notes);
      const addonsHtml = parsed.addons
        .map(
          (addon) => `<div class="kitchen-addon">${escapeHtml(addon)}</div>`,
        )
        .join('');
      const obsHtml = parsed.observation
        ? `<div class="kitchen-obs">OBS: ${escapeHtml(parsed.observation.toUpperCase())}</div>`
        : '';

      return `
        <div class="kitchen-item">
          <div class="kitchen-qty-name">${item.quantity}x ${escapeHtml(item.name)}</div>
          ${item.categoryName ? `<div style="font-size:11px;">[${escapeHtml(item.categoryName)}]</div>` : ''}
          ${addonsHtml}
          ${obsHtml}
        </div>
      `;
    })
    .join('');

  const customerHtml = renderTakeoutCustomerDetails({
    tabType: params.tabType,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
  });

  const bodyHtml = `
    <div class="title">PEDIDO DE COZINHA</div>
    ${isTakeout ? '<div class="takeout-banner">*** RETIRADA / PARA VIAGEM ***</div>' : ''}
    <div class="origin-banner">${escapeHtml(params.originLabel.toUpperCase())}</div>
    ${customerHtml}
    <div class="meta bold">Horário: ${timeOnly}</div>
    ${
      params.waiterNames.length > 0
        ? `<div class="meta">Atendimento: ${escapeHtml(params.waiterNames.join(', '))}</div>`
        : ''
    }
    ${params.statusLabel ? `<div class="meta">${escapeHtml(params.statusLabel)}</div>` : ''}
    <div class="double-divider"></div>
    ${itemsHtml}
    <div class="double-divider"></div>
    <div class="footer">${isTakeout ? 'EMBALAR PARA VIAGEM — ' : ''}Impresso às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
  `;

  openThermalPrintWindow(
    `Cozinha - ${params.originLabel}`,
    bodyHtml,
    width,
  );
}
