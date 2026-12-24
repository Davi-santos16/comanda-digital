import { describe, expect, it } from 'vitest';
import {
  formatElapsedMinutes,
  getInitialPublicColorMode,
  getOrderStatusSummary,
  getReadableAccentColor,
  PublicTabOrderItem,
  savePublicColorMode,
} from './publicOrderUtils';

function makeOrderItem(
  overrides: Partial<PublicTabOrderItem> = {},
): PublicTabOrderItem {
  return {
    id: 'item-1',
    quantity: 1,
    unitPrice: 29.9,
    notes: null,
    status: 'PENDING',
    createdAt: '2026-12-24T12:00:00.000Z',
    productName: 'Burger',
    ...overrides,
  };
}

describe('publicOrderUtils', () => {
  it('resume corretamente status dos itens priorizando Prontos > Em preparo > Na fila > Entregues', () => {
    const empty = getOrderStatusSummary([], '#D97706');
    expect(empty.headline).toBe('Nenhum item pedido ainda');
    expect(empty.progressPercent).toBe(0);

    const readySummary = getOrderStatusSummary(
      [
        makeOrderItem({ id: '1', quantity: 2, status: 'READY' }),
        makeOrderItem({ id: '2', quantity: 1, status: 'PREPARING' }),
      ],
      '#D97706',
    );
    expect(readySummary.ready).toBe(2);
    expect(readySummary.preparing).toBe(1);
    expect(readySummary.inProgress).toBe(3);
    expect(readySummary.headline).toBe('2 itens prontos!');
    expect(readySummary.progressPercent).toBeGreaterThan(70);

    const allDelivered = getOrderStatusSummary(
      [makeOrderItem({ id: '3', quantity: 3, status: 'DELIVERED' })],
      '#D97706',
    );
    expect(allDelivered.headline).toBe('Todos os itens entregues');
    expect(allDelivered.progressPercent).toBe(100);
    expect(allDelivered.inProgress).toBe(0);
  });

  it('formata tempo decorrido em minutos e horas de forma amigável', () => {
    const baseMs = new Date('2026-12-24T13:00:00.000Z').getTime();
    expect(formatElapsedMinutes('2026-12-24T12:59:40.000Z', baseMs)).toBe('agora');
    expect(formatElapsedMinutes('2026-12-24T12:45:00.000Z', baseMs)).toBe('há 15 min');
    expect(formatElapsedMinutes('2026-12-24T11:55:00.000Z', baseMs)).toBe('há 1h05');
    expect(formatElapsedMinutes('2026-12-24T11:00:00.000Z', baseMs)).toBe('há 2h');
    expect(formatElapsedMinutes('data-invalida', baseMs)).toBe('');
  });

  it('persiste modo claro/escuro do cardápio público e ajusta contraste da cor primária', () => {
    expect(getInitialPublicColorMode()).toBe('light');
    savePublicColorMode('dark');
    expect(getInitialPublicColorMode()).toBe('dark');

    // Cor muito escura em modo escuro deve ser clareada
    expect(getReadableAccentColor('#111111', true)).not.toBe('#111111');
    // Cor muito clara em modo claro deve ser escurecida
    expect(getReadableAccentColor('#FFF59D', false)).not.toBe('#FFF59D');
  });
});
