import QRCode from 'qrcode';

export interface PrintableQrCard {
  title: string;
  subtitle: string;
  url: string;
}

export interface PrintQrCardsOptions {
  companyName: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  cards: PrintableQrCard[];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function generateQrDataUrl(
  url: string,
  width = 320,
): Promise<string> {
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#111827',
      light: '#FFFFFF',
    },
  });
}

export async function downloadQrPng(
  url: string,
  filename: string,
): Promise<void> {
  const dataUrl = await generateQrDataUrl(url, 640);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function printQrCards(options: PrintQrCardsOptions): Promise<void> {
  const { companyName, logoUrl, primaryColor, cards } = options;
  if (cards.length === 0) return;

  const accent =
    primaryColor && /^#[0-9A-Fa-f]{6}$/.test(primaryColor)
      ? primaryColor
      : '#0D6EFD';

  const renderedCards = await Promise.all(
    cards.map(async (card) => ({
      ...card,
      qrDataUrl: await generateQrDataUrl(card.url, 420),
    })),
  );

  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) {
    throw new Error(
      'Permita pop-ups no navegador para abrir a página de impressão.',
    );
  }

  const safeCompany = escapeHtml(companyName);
  const safeLogo = logoUrl ? escapeHtml(logoUrl) : null;

  const cardsHtml = renderedCards
    .map(
      (card) => `
      <div class="qr-card">
        <div class="card-bar"></div>
        <div class="card-body">
          ${safeLogo ? `<img class="brand-logo" src="${safeLogo}" alt="${safeCompany}" />` : ''}
          <div class="brand-name">${safeCompany}</div>
          <div class="card-title">${escapeHtml(card.title)}</div>
          <img class="qr-img" src="${card.qrDataUrl}" alt="QR Code ${escapeHtml(card.title)}" />
          <div class="card-subtitle">${escapeHtml(card.subtitle)}</div>
        </div>
      </div>
    `,
    )
    .join('');

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>QR Codes — ${safeCompany}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f4f6f9;
      color: #111827;
      padding: 20px;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      background: #fff;
      padding: 12px 16px;
      border-radius: 8px;
      border: 1px solid #dee2e6;
    }
    .toolbar button {
      background: ${accent};
      color: #fff;
      border: 0;
      padding: 10px 18px;
      border-radius: 6px;
      font-weight: 700;
      cursor: pointer;
      font-size: 14px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 18px;
    }
    .qr-card {
      background: #fff;
      border: 1.5px dashed #adb5bd;
      border-radius: 12px;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-bar {
      height: 8px;
      background: ${accent};
    }
    .card-body {
      padding: 20px 18px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .brand-logo {
      width: 54px;
      height: 54px;
      border-radius: 10px;
      object-fit: cover;
      margin-bottom: 8px;
      border: 1px solid #e9ecef;
    }
    .brand-name {
      font-size: 14px;
      font-weight: 700;
      color: #495057;
      margin-bottom: 4px;
    }
    .card-title {
      font-size: 24px;
      font-weight: 800;
      color: #111827;
      margin-bottom: 12px;
    }
    .qr-img {
      width: 210px;
      height: 210px;
      display: block;
      margin-bottom: 12px;
    }
    .card-subtitle {
      font-size: 12px;
      color: #495057;
      max-width: 230px;
      line-height: 1.4;
    }
    @media print {
      body { background: #fff; padding: 8mm; }
      .toolbar { display: none; }
      .grid { gap: 10mm; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>${safeCompany}</strong> — ${cards.length} QR Code${cards.length > 1 ? 's' : ''} pronto${cards.length > 1 ? 's' : ''} para impressão</div>
    <button onclick="window.print()">Imprimir agora</button>
  </div>
  <div class="grid">${cardsHtml}</div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => window.print(), 300);
    });
  </script>
</body>
</html>`);
  printWindow.document.close();
}
