export interface ParsedDiscountPercent {
  percent: number;
  invalid: boolean;
}

export function parseDiscountPercentInput(
  value: string,
): ParsedDiscountPercent {
  const trimmed = value.trim();
  if (!trimmed) {
    return { percent: 0, invalid: false };
  }

  const normalized = trimmed.replace(',', '.');
  if (!/^\d*(\.\d*)?$/.test(normalized) || normalized === '.') {
    return { percent: 0, invalid: true };
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return { percent: 0, invalid: true };
  }

  return { percent: Number(parsed.toFixed(2)), invalid: false };
}

export function calculateDiscountAmount(
  grossTotal: number,
  discountPercent: number,
): number {
  const normalizedPercent = Math.min(
    100,
    Math.max(0, Number(discountPercent.toFixed(2))),
  );

  if (normalizedPercent <= 0 || grossTotal <= 0) {
    return 0;
  }

  const grossInCents = Math.round(grossTotal * 100);
  const discountInCents = Math.round(
    (grossInCents * normalizedPercent) / 100,
  );

  return Math.min(grossTotal, discountInCents / 100);
}

export function formatDiscountPercent(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}%`;
}
