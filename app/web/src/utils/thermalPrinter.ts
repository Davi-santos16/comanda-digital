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

export type ThermalKitchenTicketKind = 'NEW' | 'AUTO' | 'REPRINT';

export interface ThermalKitchenTicketParams {
  originLabel: string;
  tabType?: TabOriginType;
  customerName?: string | null;
  customerPhone?: string | null;
  createdAtIso: string;
  waiterNames: string[];
  statusLabel?: string;
  ticketKind?: ThermalKitchenTicketKind;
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

interface QueuedThermalPrintJob {
  title: string;
  html: string;
}

const thermalPrintQueue: QueuedThermalPrintJob[] = [];
let isProcessingThermalPrint = false;

function processNextThermalPrintJob(): void {
  if (isProcessingThermalPrint) return;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    thermalPrintQueue.length = 0;
    return;
  }

  const nextJob = thermalPrintQueue.shift();
  if (!nextJob) return;

  isProcessingThermalPrint = true;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.title = nextJob.title;
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  let finished = false;
  let fallbackTimer: number | null = null;

  const finalize = () => {
    if (finished) return;
    finished = true;

    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }

    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      isProcessingThermalPrint = false;
      processNextThermalPrintJob();
    }, 180);
  };

  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDocument = iframe.contentDocument ?? frameWindow?.document;

  if (!frameWindow || !frameDocument) {
    finalize();
    return;
  }

  frameDocument.open();
  frameDocument.write(nextJob.html);
  frameDocument.close();

  frameWindow.onafterprint = finalize;

  window.setTimeout(() => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } catch {
      finalize();
      return;
    }

    // Fallback de limpeza caso o navegador não dispare onafterprint (ex.: alguns WebViews/modo kiosk)
    fallbackTimer = window.setTimeout(finalize, 2000);
  }, 120);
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
      line-height: 1.3;
      background: #fff;
    }
    .ticket {
      width: 100%;
      max-width: ${screenMaxWidth};
      margin: 0 auto;
      padding: 10px 8px 22px;
    }
    @media print {
      .ticket {
        width: ${printableWidth};
        max-width: ${printableWidth};
        margin: 0 auto;
        padding: 2mm 1.5mm 10mm;
      }
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .title {
      font-size: ${is58 ? '13.5px' : '15px'};
      font-weight: 800;
      text-align: center;
      margin: 0 0 3px;
      letter-spacing: 0.4px;
    }
    .origin-banner {
      border: 2px solid #000;
      padding: 4px 6px;
      text-align: center;
      font-size: ${is58 ? '15px' : '17px'};
      font-weight: 900;
      margin: 6px 0;
      word-break: break-word;
    }
    .takeout-banner {
      background: #000;
      color: #fff !important;
      padding: 5px 6px;
      text-align: center;
      font-size: ${is58 ? '12.5px' : '14px'};
      font-weight: 900;
      letter-spacing: 0.5px;
      margin: 5px 0;
    }
    .customer-box {
      border: 1.5px dashed #000;
      padding: 4px 6px;
      text-align: center;
      margin: 5px 0;
      word-break: break-word;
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
      border-top: 2.5px solid #000;
      margin: 8px 0;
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
    /* Estilos dedicados para leitura rápida na Via da Cozinha */
    .kitchen-ticket {
      font-family: 'Arial', 'Helvetica Neue', 'Liberation Sans', sans-serif;
    }
    .kitchen-header {
      text-align: center;
      margin-bottom: 4px;
    }
    .kitchen-title {
      font-size: ${is58 ? '12px' : '13px'};
      font-weight: 800;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .kitchen-kind-badge {
      display: inline-block;
      margin-top: 3px;
      padding: 2px 7px;
      border: 1.5px solid #000;
      font-size: ${is58 ? '10px' : '11px'};
      font-weight: 900;
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
    .kitchen-kind-badge.reprint {
      border-style: dashed;
    }
    .kitchen-origin-tag {
      text-align: center;
      font-size: ${is58 ? '11px' : '12px'};
      font-weight: 800;
      letter-spacing: 0.6px;
      padding: 3px 6px;
      border: 1.5px solid #000;
      margin: 5px 0 4px;
      text-transform: uppercase;
    }
    .kitchen-origin-box {
      border: 2.5px solid #000;
      padding: ${is58 ? '6px 5px' : '7px 8px'};
      text-align: center;
      font-size: ${is58 ? '18px' : '22px'};
      font-weight: 900;
      line-height: 1.15;
      letter-spacing: 0.4px;
      margin: 5px 0;
      word-break: break-word;
    }
    .kitchen-meta-table {
      width: 100%;
      margin: 5px 0 2px;
      font-size: ${is58 ? '11px' : '12px'};
    }
    .kitchen-meta-table td {
      padding: 1.5px 0;
    }
    .kitchen-item {
      padding: 7px 0;
      border-bottom: 1.5px dashed #000;
    }
    .kitchen-item:last-child {
      border-bottom: none;
      padding-bottom: 2px;
    }
    .kitchen-category {
      font-size: ${is58 ? '10px' : '11px'};
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 3px;
    }
    .kitchen-item-row {
      display: flex;
      align-items: flex-start;
      gap: 6px;
    }
    .kitchen-qty {
      flex-shrink: 0;
      min-width: ${is58 ? '28px' : '32px'};
      text-align: center;
      font-size: ${is58 ? '15px' : '17px'};
      font-weight: 900;
      line-height: 1.15;
      padding: 1px 4px;
      border: 1.5px solid #000;
    }
    .kitchen-qty.multi {
      background: #000;
      color: #fff !important;
    }
    .kitchen-item-name {
      flex: 1;
      font-size: ${is58 ? '15px' : '17px'};
      font-weight: 900;
      line-height: 1.2;
      word-break: break-word;
    }
    .kitchen-addons {
      margin-top: 5px;
      padding-left: ${is58 ? '8px' : '12px'};
    }
    .kitchen-addon {
      font-size: ${is58 ? '12.5px' : '13.5px'};
      font-weight: 800;
      line-height: 1.3;
      margin-top: 2px;
      word-break: break-word;
    }
    .kitchen-obs {
      margin-top: 6px;
      border: 2px solid #000;
      padding: 4px 6px;
      font-size: ${is58 ? '12px' : '13.5px'};
      font-weight: 900;
      line-height: 1.25;
      word-break: break-word;
    }
    .kitchen-summary {
      font-size: ${is58 ? '11.5px' : '12.5px'};
      font-weight: 800;
      text-align: center;
      margin: 4px 0;
    }
    .footer {
      font-size: ${is58 ? '10px' : '11px'};
      text-align: center;
      margin-top: 6px;
    }
  </style>
</head>
<body>
  <div class="ticket">
    ${bodyHtml}
  </div>
</body>
</html>`;

  thermalPrintQueue.push({ title, html });
  processNextThermalPrintJob();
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

function formatAddonLine(rawAddon: string): string {
  const trimmed = rawAddon.trim();
  if (!trimmed) return '';
  return trimmed.startsWith('+') ? trimmed : `+ ${trimmed}`;
}

export function printThermalKitchenTicket(
  params: ThermalKitchenTicketParams,
): void {
  const width = params.paperWidth ?? getThermalPaperWidth();
  const isTakeout = params.tabType === 'TAKEOUT';
  const isCounter = params.tabType === 'COUNTER';
  const timeOnly = new Date(params.createdAtIso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const printedAt = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const totalUnits = params.items.reduce(
    (sum, item) => sum + Math.max(1, item.quantity),
    0,
  );

  const kindBadgeHtml =
    params.ticketKind === 'AUTO'
      ? '<div class="kitchen-kind-badge">NOVO PEDIDO · AUTO</div>'
      : params.ticketKind === 'REPRINT'
        ? '<div class="kitchen-kind-badge reprint">*** REIMPRESSÃO ***</div>'
        : params.ticketKind === 'NEW'
          ? '<div class="kitchen-kind-badge">NOVO PEDIDO</div>'
          : '';

  const trimmedCustomerName = params.customerName?.trim() || '';
  const trimmedCustomerPhone = params.customerPhone?.trim() || '';

  // Evita repetir o nome do cliente duas vezes quando ele já aparece no banner de origem
  const originBannerText =
    isTakeout && trimmedCustomerName
      ? trimmedCustomerName.toUpperCase()
      : params.originLabel.toUpperCase();

  const originSectionHtml = isTakeout
    ? `
      <div class="takeout-banner">*** RETIRADA / PARA VIAGEM ***</div>
      <div class="kitchen-origin-box">${escapeHtml(originBannerText)}</div>
      ${
        trimmedCustomerPhone
          ? `<div class="customer-box"><div class="meta bold">Tel: ${escapeHtml(trimmedCustomerPhone)}</div></div>`
          : ''
      }
    `
    : isCounter
      ? `
        <div class="kitchen-origin-tag">BALCÃO · CONSUMO LOCAL</div>
        <div class="kitchen-origin-box">${escapeHtml(originBannerText)}</div>
        ${
          trimmedCustomerPhone
            ? `<div class="customer-box"><div class="meta bold">Tel: ${escapeHtml(trimmedCustomerPhone)}</div></div>`
            : ''
        }
      `
      : `<div class="kitchen-origin-box">${escapeHtml(originBannerText)}</div>`;

  const itemsHtml = params.items
    .map((item) => {
      const parsed = parseOrderNotes(item.notes);
      const addonsLines = parsed.addons
        .map(formatAddonLine)
        .filter(Boolean)
        .map((addon) => `<div class="kitchen-addon">${escapeHtml(addon)}</div>`)
        .join('');
      const addonsHtml = addonsLines
        ? `<div class="kitchen-addons">${addonsLines}</div>`
        : '';
      const obsHtml = parsed.observation
        ? `<div class="kitchen-obs">OBS: ${escapeHtml(parsed.observation.toUpperCase())}</div>`
        : '';
      const qtyClass =
        item.quantity > 1 ? 'kitchen-qty multi' : 'kitchen-qty';

      return `
        <div class="kitchen-item">
          ${item.categoryName ? `<div class="kitchen-category">[${escapeHtml(item.categoryName)}]</div>` : ''}
          <div class="kitchen-item-row">
            <div class="${qtyClass}">${item.quantity}x</div>
            <div class="kitchen-item-name">${escapeHtml(item.name)}</div>
          </div>
          ${addonsHtml}
          ${obsHtml}
        </div>
      `;
    })
    .join('');

  const waiterRowHtml =
    params.waiterNames.length > 0
      ? `<tr><td colspan="2">Atendente: <span class="bold">${escapeHtml(params.waiterNames.join(', '))}</span></td></tr>`
      : '';

  const statusRowHtml =
    params.statusLabel && params.ticketKind !== 'AUTO'
      ? `<tr><td colspan="2">Situação: <span class="bold">${escapeHtml(params.statusLabel)}</span></td></tr>`
      : '';

  const bodyHtml = `
    <div class="kitchen-ticket">
      <div class="kitchen-header">
        <div class="kitchen-title">VIA DA COZINHA</div>
        ${kindBadgeHtml}
      </div>
      ${originSectionHtml}
      <table class="kitchen-meta-table">
        <tr>
          <td>Pedido: <span class="bold">${timeOnly}</span></td>
          <td class="right">Qtd: <span class="bold">${totalUnits} un.</span></td>
        </tr>
        ${waiterRowHtml}
        ${statusRowHtml}
      </table>
      <div class="double-divider"></div>
      ${itemsHtml}
      <div class="double-divider"></div>
      <div class="kitchen-summary">
        ${params.items.length} ${params.items.length === 1 ? 'item' : 'itens'} · ${totalUnits} ${totalUnits === 1 ? 'unidade' : 'unidades'}
      </div>
      ${isTakeout ? '<div class="takeout-banner">&gt;&gt;&gt; EMBALAR PARA VIAGEM &lt;&lt;&lt;</div>' : ''}
      <div class="footer">Impresso em ${printedAt} · Tavola</div>
    </div>
  `;

  openThermalPrintWindow(
    `Cozinha - ${params.originLabel}`,
    bodyHtml,
    width,
  );
}

export function printThermalKitchenTestTicket(
  paperWidth?: ThermalPaperWidth,
): void {
  printThermalKitchenTicket({
    originLabel: 'MESA 01 (TESTE)',
    tabType: 'TABLE',
    createdAtIso: new Date().toISOString(),
    waiterNames: ['Teste Térmica'],
    ticketKind: 'AUTO',
    paperWidth,
    items: [
      {
        quantity: 2,
        name: 'X-Burger Artesanal',
        categoryName: 'Lanches',
        notes: 'Adicionais: + Bacon crocante, + Cheddar extra | Obs: Ponto bem passado e sem cebola',
      },
      {
        quantity: 1,
        name: 'Porção de Batata Frita',
        categoryName: 'Porções',
        notes: 'Obs: Caprichar no sal',
      },
    ],
  });
}
