import {
  CsvDelimiter,
  PreparedReportDocument,
} from './reportExport.types';

export interface CsvExportOptions {
  delimiter: CsvDelimiter;
  includeMetadata: boolean;
}

function sanitizeCsvCell(
  rawValue: string | number,
  delimiter: CsvDelimiter,
): string {
  if (typeof rawValue === 'number') {
    return String(rawValue);
  }

  let text = String(rawValue ?? '')
    .replace(/\r\n/g, ' ')
    .replace(/[\r\n]/g, ' ')
    .trim();

  if (
    /^[=+\-@]/.test(text) &&
    !/^-[0-9]+([.,][0-9]+)?%?$/.test(text)
  ) {
    text = `'${text}`;
  }

  const needsQuotes =
    text.includes(delimiter) ||
    text.includes('"') ||
    text.includes('\n') ||
    text.includes('\r');

  if (needsQuotes) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

function formatCsvRow(
  cells: ReadonlyArray<string | number>,
  delimiter: CsvDelimiter,
): string {
  return cells.map((cell) => sanitizeCsvCell(cell, delimiter)).join(delimiter);
}

export function buildReportCsvContent(
  doc: PreparedReportDocument,
  options: CsvExportOptions,
): string {
  const { delimiter, includeMetadata } = options;
  const lines: string[] = [];

  if (includeMetadata) {
    if (doc.includeCompanyHeader) {
      lines.push(formatCsvRow(['Empresa', doc.companyName], delimiter));
      lines.push(formatCsvRow(['Relatório', doc.title], delimiter));
      lines.push(formatCsvRow(['Período', doc.periodLabel], delimiter));
      lines.push(
        formatCsvRow(['Filtros Aplicados', doc.appliedFiltersLabel], delimiter),
      );
      lines.push(formatCsvRow(['Emitido em', doc.generatedAtLabel], delimiter));
      if (doc.notes) {
        lines.push(formatCsvRow(['Observações', doc.notes], delimiter));
      }
      lines.push('');
    }

    if (doc.includeSummaryCards && doc.summaryMetrics.length > 0) {
      lines.push(formatCsvRow(['RESUMO EXECUTIVO'], delimiter));
      lines.push(
        formatCsvRow(
          doc.summaryMetrics.map((m) => m.label),
          delimiter,
        ),
      );
      lines.push(
        formatCsvRow(
          doc.summaryMetrics.map((m) => m.value),
          delimiter,
        ),
      );
      lines.push('');
    }
  }

  doc.sections.forEach((section, index) => {
    if (includeMetadata || doc.sections.length > 1) {
      if (index > 0) {
        lines.push('');
      }
      lines.push(formatCsvRow([section.title.toUpperCase()], delimiter));
    }

    lines.push(
      formatCsvRow(
        section.headers.map((h) => h.label),
        delimiter,
      ),
    );

    if (section.csvRows.length === 0) {
      lines.push(
        formatCsvRow(
          ['Nenhum registro encontrado para os filtros selecionados.'],
          delimiter,
        ),
      );
    } else {
      for (const row of section.csvRows) {
        lines.push(formatCsvRow(row, delimiter));
      }

      if (doc.includeTotalsRow && section.csvTotalsRow) {
        lines.push(formatCsvRow(section.csvTotalsRow, delimiter));
      }
    }
  });

  // Prepend UTF-8 BOM so Microsoft Excel recognizes Portuguese accents automatically
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function downloadReportCsv(
  doc: PreparedReportDocument,
  options: CsvExportOptions,
): void {
  const csvContent = buildReportCsvContent(doc, options);
  const blob = new Blob([csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${doc.filenameBase}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
