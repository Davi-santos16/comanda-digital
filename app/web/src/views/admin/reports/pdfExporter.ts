import {
  ColumnAlignment,
  ExportTableSection,
  PreparedReportDocument,
} from './reportExport.types';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const COLORS = {
  brandOrange: { r: 0.918, g: 0.345, b: 0.047 }, // #EA580C
  brandOrangeSoft: { r: 1.0, g: 0.929, b: 0.835 }, // #FFEDD5
  slateDark: { r: 0.059, g: 0.09, b: 0.165 }, // #0F172A
  slateHeader: { r: 0.118, g: 0.161, b: 0.231 }, // #1E293B
  slateMuted: { r: 0.392, g: 0.455, b: 0.545 }, // #64748B
  rowZebra: { r: 0.973, g: 0.98, b: 0.988 }, // #F8FAFC
  cardBg: { r: 0.988, g: 0.984, b: 0.976 }, // #FCFBF9
  borderLight: { r: 0.886, g: 0.91, b: 0.941 }, // #E2E8F0
  white: { r: 1, g: 1, b: 1 },
} as const;

const SPECIAL_WINANSI_MAP: Record<number, number> = {
  0x20ac: 0x80, // €
  0x201a: 0x82,
  0x201e: 0x84,
  0x2026: 0x85, // …
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
};

function toWinAnsiByte(codePoint: number): number {
  if (codePoint >= 0x20 && codePoint <= 0x7e) {
    return codePoint;
  }
  if (codePoint >= 0xa0 && codePoint <= 0xff) {
    return codePoint;
  }
  const mapped = SPECIAL_WINANSI_MAP[codePoint];
  if (typeof mapped === 'number') {
    return mapped;
  }
  return 0x20;
}

function encodePdfLiteral(text: string): string {
  let out = '(';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const byte = toWinAnsiByte(code);
    if (byte === 0x28) {
      out += '\\(';
    } else if (byte === 0x29) {
      out += '\\)';
    } else if (byte === 0x5c) {
      out += '\\\\';
    } else if (byte >= 0x20 && byte <= 0x7e) {
      out += String.fromCharCode(byte);
    } else {
      out += `\\${byte.toString(8).padStart(3, '0')}`;
    }
  }
  out += ')';
  return out;
}

function estimateCharWidthRatio(ch: string, bold: boolean): number {
  if ('iIlj|!.,;:'.includes(ch)) return 0.28;
  if ('ftrt()[]{}'.includes(ch)) return 0.34;
  if (' ' === ch) return 0.28;
  if ('mwMW@%'.includes(ch)) return 0.82;
  if (ch >= 'A' && ch <= 'Z') return bold ? 0.68 : 0.64;
  if (ch >= '0' && ch <= '9') return 0.56;
  return bold ? 0.56 : 0.52;
}

function estimateTextWidth(text: string, fontSize: number, bold = false): number {
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    total += estimateCharWidthRatio(text[i], bold);
  }
  return total * fontSize;
}

function truncateTextToWidth(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold = false,
): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (estimateTextWidth(clean, fontSize, bold) <= maxWidth) {
    return clean;
  }
  const ellipsis = '...';
  const ellipsisWidth = estimateTextWidth(ellipsis, fontSize, bold);
  let result = '';
  for (let i = 0; i < clean.length; i += 1) {
    const candidate = result + clean[i];
    if (
      estimateTextWidth(candidate, fontSize, bold) + ellipsisWidth >
      maxWidth
    ) {
      break;
    }
    result = candidate;
  }
  return `${result.trimEnd()}${ellipsis}`;
}

function fmtNum(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function fillColorCmd(c: RgbColor): string {
  return `${fmtNum(c.r)} ${fmtNum(c.g)} ${fmtNum(c.b)} rg`;
}

function strokeColorCmd(c: RgbColor): string {
  return `${fmtNum(c.r)} ${fmtNum(c.g)} ${fmtNum(c.b)} RG`;
}

function drawRectCmd(
  x: number,
  yTop: number,
  w: number,
  h: number,
  pageHeight: number,
  mode: 'f' | 'S' | 'B' = 'f',
): string {
  const pdfY = pageHeight - yTop - h;
  return `${fmtNum(x)} ${fmtNum(pdfY)} ${fmtNum(w)} ${fmtNum(h)} re ${mode}`;
}

function drawLineCmd(
  x1: number,
  y1Top: number,
  x2: number,
  y2Top: number,
  pageHeight: number,
): string {
  const py1 = pageHeight - y1Top;
  const py2 = pageHeight - y2Top;
  return `${fmtNum(x1)} ${fmtNum(py1)} m ${fmtNum(x2)} ${fmtNum(py2)} l S`;
}

function drawTextCmd(params: {
  text: string;
  x: number;
  yTop: number;
  fontSize: number;
  bold?: boolean;
  color: RgbColor;
  pageHeight: number;
  align?: ColumnAlignment;
  boxWidth?: number;
}): string {
  const {
    text,
    x,
    yTop,
    fontSize,
    bold = false,
    color,
    pageHeight,
    align = 'left',
    boxWidth = 0,
  } = params;

  if (!text) return '';

  const textWidth = estimateTextWidth(text, fontSize, bold);
  let targetX = x;
  if (align === 'right' && boxWidth > 0) {
    targetX = x + Math.max(0, boxWidth - textWidth);
  } else if (align === 'center' && boxWidth > 0) {
    targetX = x + Math.max(0, (boxWidth - textWidth) / 2);
  }

  const pdfY = pageHeight - yTop - fontSize * 0.82;
  const fontKey = bold ? '/F2' : '/F1';

  return [
    fillColorCmd(color),
    `BT ${fontKey} ${fmtNum(fontSize)} Tf ${fmtNum(targetX)} ${fmtNum(pdfY)} Td ${encodePdfLiteral(text)} Tj ET`,
  ].join('\n');
}

export function buildReportPdfBytes(doc: PreparedReportDocument): Uint8Array {
  const isLandscape = doc.orientation === 'landscape';
  const pageWidth = isLandscape ? 841.89 : 595.28;
  const pageHeight = isLandscape ? 595.28 : 841.89;
  const marginX = 32;
  const marginTop = 30;
  const marginBottom = 38;
  const contentWidth = pageWidth - marginX * 2;
  const maxContentY = pageHeight - marginBottom;

  const pageStreams: string[][] = [];
  let currentCommands: string[] = [];
  let cursorY = marginTop;

  const startNewPage = () => {
    if (currentCommands.length > 0) {
      pageStreams.push(currentCommands);
    }
    currentCommands = [];
    cursorY = marginTop;
  };

  const ensureSpace = (neededHeight: number): boolean => {
    if (cursorY + neededHeight > maxContentY) {
      startNewPage();
      return true;
    }
    return false;
  };

  // 1. Header Banner
  if (doc.includeCompanyHeader) {
    const headerHeight = 68;
    currentCommands.push(
      fillColorCmd(COLORS.slateDark),
      drawRectCmd(marginX, cursorY, contentWidth, headerHeight, pageHeight, 'f'),
      fillColorCmd(COLORS.brandOrange),
      drawRectCmd(marginX, cursorY, 6, headerHeight, pageHeight, 'f'),
    );

    currentCommands.push(
      drawTextCmd({
        text: doc.companyName.toUpperCase(),
        x: marginX + 16,
        yTop: cursorY + 11,
        fontSize: 9,
        bold: true,
        color: COLORS.brandOrange,
        pageHeight,
      }),
      drawTextCmd({
        text: truncateTextToWidth(doc.title, contentWidth - 185, 15, true),
        x: marginX + 16,
        yTop: cursorY + 24,
        fontSize: 15,
        bold: true,
        color: COLORS.white,
        pageHeight,
      }),
      drawTextCmd({
        text: truncateTextToWidth(
          `Período: ${doc.periodLabel}  •  ${doc.appliedFiltersLabel}`,
          contentWidth - 32,
          8.5,
          false,
        ),
        x: marginX + 16,
        yTop: cursorY + 47,
        fontSize: 8.5,
        bold: false,
        color: COLORS.borderLight,
        pageHeight,
      }),
      drawTextCmd({
        text: `Emitido em ${doc.generatedAtLabel}`,
        x: marginX + contentWidth - 170,
        yTop: cursorY + 12,
        fontSize: 8,
        bold: false,
        color: COLORS.borderLight,
        pageHeight,
        align: 'right',
        boxWidth: 156,
      }),
    );

    cursorY += headerHeight + 12;
  } else {
    currentCommands.push(
      drawTextCmd({
        text: truncateTextToWidth(doc.title, contentWidth, 14, true),
        x: marginX,
        yTop: cursorY,
        fontSize: 14,
        bold: true,
        color: COLORS.slateDark,
        pageHeight,
      }),
    );
    cursorY += 22;
  }

  // 2. Custom Notes
  if (doc.notes) {
    const noteBoxHeight = 24;
    ensureSpace(noteBoxHeight + 8);
    currentCommands.push(
      fillColorCmd(COLORS.brandOrangeSoft),
      strokeColorCmd(COLORS.brandOrange),
      '0.6 w',
      drawRectCmd(
        marginX,
        cursorY,
        contentWidth,
        noteBoxHeight,
        pageHeight,
        'B',
      ),
      drawTextCmd({
        text: truncateTextToWidth(
          `Obs.: ${doc.notes}`,
          contentWidth - 20,
          8.5,
          false,
        ),
        x: marginX + 10,
        yTop: cursorY + 7,
        fontSize: 8.5,
        bold: false,
        color: COLORS.slateDark,
        pageHeight,
      }),
    );
    cursorY += noteBoxHeight + 10;
  }

  // 3. Executive Summary KPI Cards
  if (doc.includeSummaryCards && doc.summaryMetrics.length > 0) {
    const cardsCount = doc.summaryMetrics.length;
    const gap = 8;
    const cardWidth =
      (contentWidth - gap * (cardsCount - 1)) / Math.max(1, cardsCount);
    const cardHeight = 42;

    ensureSpace(cardHeight + 14);

    doc.summaryMetrics.forEach((metric, index) => {
      const cardX = marginX + index * (cardWidth + gap);
      currentCommands.push(
        fillColorCmd(COLORS.cardBg),
        strokeColorCmd(COLORS.borderLight),
        '0.7 w',
        drawRectCmd(cardX, cursorY, cardWidth, cardHeight, pageHeight, 'B'),
        fillColorCmd(COLORS.brandOrange),
        drawRectCmd(cardX, cursorY, cardWidth, 2.5, pageHeight, 'f'),
        drawTextCmd({
          text: truncateTextToWidth(
            metric.label.toUpperCase(),
            cardWidth - 12,
            7,
            true,
          ),
          x: cardX + 6,
          yTop: cursorY + 9,
          fontSize: 7,
          bold: true,
          color: COLORS.slateMuted,
          pageHeight,
        }),
        drawTextCmd({
          text: truncateTextToWidth(metric.value, cardWidth - 12, 10.5, true),
          x: cardX + 6,
          yTop: cursorY + 22,
          fontSize: 10.5,
          bold: true,
          color: COLORS.slateDark,
          pageHeight,
        }),
      );
    });

    cursorY += cardHeight + 14;
  }

  // 4. Table Sections
  const renderTableHeader = (
    section: ExportTableSection,
    colWidths: number[],
    isContinuation = false,
  ) => {
    const sectionHeaderHeight = isContinuation ? 18 : 28;
    currentCommands.push(
      drawTextCmd({
        text: isContinuation
          ? `${section.title} (continuação)`
          : section.title,
        x: marginX,
        yTop: cursorY,
        fontSize: 11,
        bold: true,
        color: COLORS.slateDark,
        pageHeight,
      }),
    );

    if (!isContinuation && section.subtitle) {
      currentCommands.push(
        drawTextCmd({
          text: truncateTextToWidth(section.subtitle, contentWidth, 8, false),
          x: marginX,
          yTop: cursorY + 14,
          fontSize: 8,
          bold: false,
          color: COLORS.slateMuted,
          pageHeight,
        }),
      );
    }

    cursorY += sectionHeaderHeight;

    const thHeight = 22;
    currentCommands.push(
      fillColorCmd(COLORS.slateHeader),
      drawRectCmd(marginX, cursorY, contentWidth, thHeight, pageHeight, 'f'),
    );

    let colX = marginX;
    section.headers.forEach((header, idx) => {
      const colW = colWidths[idx];
      const cellPad = 6;
      const innerW = Math.max(10, colW - cellPad * 2);
      currentCommands.push(
        drawTextCmd({
          text: truncateTextToWidth(header.label, innerW, 8, true),
          x: colX + cellPad,
          yTop: cursorY + 6.5,
          fontSize: 8,
          bold: true,
          color: COLORS.white,
          pageHeight,
          align: header.align,
          boxWidth: innerW,
        }),
      );
      colX += colW;
    });

    cursorY += thHeight;
  };

  for (const section of doc.sections) {
    const totalWeight = section.headers.reduce(
      (sum, h) => sum + Math.max(0.4, h.widthWeight),
      0,
    );
    const colWidths = section.headers.map(
      (h) => (Math.max(0.4, h.widthWeight) / totalWeight) * contentWidth,
    );

    ensureSpace(75);
    renderTableHeader(section, colWidths, false);

    const rowHeight = 19;

    if (section.rows.length === 0) {
      currentCommands.push(
        fillColorCmd(COLORS.rowZebra),
        strokeColorCmd(COLORS.borderLight),
        '0.5 w',
        drawRectCmd(marginX, cursorY, contentWidth, 24, pageHeight, 'B'),
        drawTextCmd({
          text: 'Nenhum registro encontrado para os filtros selecionados.',
          x: marginX + 10,
          yTop: cursorY + 7,
          fontSize: 8.5,
          bold: false,
          color: COLORS.slateMuted,
          pageHeight,
        }),
      );
      cursorY += 36;
      continue;
    }

    section.rows.forEach((row, rowIndex) => {
      if (cursorY + rowHeight > maxContentY) {
        startNewPage();
        renderTableHeader(section, colWidths, true);
      }

      if (rowIndex % 2 === 1) {
        currentCommands.push(
          fillColorCmd(COLORS.rowZebra),
          drawRectCmd(
            marginX,
            cursorY,
            contentWidth,
            rowHeight,
            pageHeight,
            'f',
          ),
        );
      }

      currentCommands.push(
        strokeColorCmd(COLORS.borderLight),
        '0.4 w',
        drawLineCmd(
          marginX,
          cursorY + rowHeight,
          marginX + contentWidth,
          cursorY + rowHeight,
          pageHeight,
        ),
      );

      let colX = marginX;
      row.forEach((cellValue, colIdx) => {
        const colW = colWidths[colIdx];
        const align = section.headers[colIdx]?.align ?? 'left';
        const cellPad = 6;
        const innerW = Math.max(10, colW - cellPad * 2);
        const isBoldCell = colIdx === 0 || align === 'right';

        currentCommands.push(
          drawTextCmd({
            text: truncateTextToWidth(cellValue, innerW, 8, isBoldCell),
            x: colX + cellPad,
            yTop: cursorY + 5.5,
            fontSize: 8,
            bold: isBoldCell,
            color: COLORS.slateDark,
            pageHeight,
            align,
            boxWidth: innerW,
          }),
        );
        colX += colW;
      });

      cursorY += rowHeight;
    });

    if (doc.includeTotalsRow && section.totalsRow) {
      const totalRowHeight = 22;
      if (cursorY + totalRowHeight > maxContentY) {
        startNewPage();
        renderTableHeader(section, colWidths, true);
      }

      currentCommands.push(
        fillColorCmd(COLORS.brandOrangeSoft),
        strokeColorCmd(COLORS.brandOrange),
        '0.6 w',
        drawRectCmd(
          marginX,
          cursorY,
          contentWidth,
          totalRowHeight,
          pageHeight,
          'B',
        ),
      );

      let colX = marginX;
      section.totalsRow.forEach((cellValue, colIdx) => {
        const colW = colWidths[colIdx];
        const align = section.headers[colIdx]?.align ?? 'left';
        const cellPad = 6;
        const innerW = Math.max(10, colW - cellPad * 2);

        currentCommands.push(
          drawTextCmd({
            text: truncateTextToWidth(cellValue, innerW, 8.5, true),
            x: colX + cellPad,
            yTop: cursorY + 6.5,
            fontSize: 8.5,
            bold: true,
            color: COLORS.slateDark,
            pageHeight,
            align,
            boxWidth: innerW,
          }),
        );
        colX += colW;
      });

      cursorY += totalRowHeight;
    }

    cursorY += 16;
  }

  if (currentCommands.length > 0 || pageStreams.length === 0) {
    pageStreams.push(currentCommands);
  }

  // Add footer with page numbers to all pages
  const totalPages = pageStreams.length;
  pageStreams.forEach((commands, idx) => {
    const footerY = pageHeight - 24;
    commands.push(
      strokeColorCmd(COLORS.borderLight),
      '0.5 w',
      drawLineCmd(
        marginX,
        footerY - 5,
        marginX + contentWidth,
        footerY - 5,
        pageHeight,
      ),
      drawTextCmd({
        text: `${doc.companyName} • Comanda Digital`,
        x: marginX,
        yTop: footerY,
        fontSize: 7.5,
        bold: false,
        color: COLORS.slateMuted,
        pageHeight,
      }),
      drawTextCmd({
        text: `Página ${idx + 1} de ${totalPages}`,
        x: marginX + contentWidth - 110,
        yTop: footerY,
        fontSize: 7.5,
        bold: true,
        color: COLORS.slateMuted,
        pageHeight,
        align: 'right',
        boxWidth: 110,
      }),
    );
  });

  // Assemble valid PDF 1.4 structure
  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  // Object 1: Catalog, Object 2: Pages, Object 3: Helvetica, Object 4: Helvetica-Bold
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(''); // placeholder for Object 2 (/Pages)
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  objects.push(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );

  for (const commands of pageStreams) {
    const streamBody = commands.join('\n');
    const contentObjId = objects.length + 1;
    objects.push(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`,
    );

    const pageObjId = objects.length + 1;
    pageObjectIds.push(pageObjId);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmtNum(pageWidth)} ${fmtNum(pageHeight)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>`,
    );
  }

  const kidsRef = pageObjectIds.map((id) => `${id} 0 R`).join(' ');
  objects[1] = `<< /Type /Pages /Kids [${kidsRef}] /Count ${pageObjectIds.length} >>`;

  let pdfText = '%PDF-1.4\n';
  const offsets: number[] = [0];

  objects.forEach((objContent, idx) => {
    offsets.push(pdfText.length);
    pdfText += `${idx + 1} 0 obj\n${objContent}\nendobj\n`;
  });

  const xrefOffset = pdfText.length;
  pdfText += `xref\n0 ${objects.length + 1}\n`;
  pdfText += '0000000000 65535 f \n';

  for (let i = 1; i <= objects.length; i += 1) {
    pdfText += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdfText += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new Uint8Array(pdfText.length);
  for (let i = 0; i < pdfText.length; i += 1) {
    bytes[i] = pdfText.charCodeAt(i) & 0xff;
  }

  return bytes;
}

export function downloadReportPdf(doc: PreparedReportDocument): void {
  const pdfBytes = buildReportPdfBytes(doc);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${doc.filenameBase}.pdf`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
