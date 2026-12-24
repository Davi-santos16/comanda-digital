import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getThermalPaperWidth,
  parseOrderNotes,
  printThermalKitchenTicket,
  setThermalPaperWidth,
} from './thermalPrinter';

describe('thermalPrinter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('persiste e recupera largura da bobina térmica (58mm/80mm)', () => {
    expect(getThermalPaperWidth()).toBe('80mm');
    setThermalPaperWidth('58mm');
    expect(getThermalPaperWidth()).toBe('58mm');
    setThermalPaperWidth('80mm');
    expect(getThermalPaperWidth()).toBe('80mm');
  });

  it('extrai adicionais e observação a partir de parseOrderNotes', () => {
    expect(
      parseOrderNotes('Adicionais: + Bacon, + Queijo extra | Obs: Sem cebola'),
    ).toEqual({
      addons: ['+ Bacon', '+ Queijo extra'],
      observation: 'Sem cebola',
    });

    expect(parseOrderNotes('Adicionais: + Molho especial')).toEqual({
      addons: ['+ Molho especial'],
      observation: null,
    });

    expect(parseOrderNotes('  Bem passado  ')).toEqual({
      addons: [],
      observation: 'Bem passado',
    });

    expect(parseOrderNotes(null)).toEqual({
      addons: [],
      observation: null,
    });
  });

  it('imprime via da cozinha via iframe oculto com fila sequencial sem usar window.open', () => {
    const windowOpenSpy = vi.spyOn(window, 'open');
    const createdFrames: HTMLIFrameElement[] = [];
    const originalCreateElement = document.createElement.bind(document);

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = originalCreateElement(tagName);
      if (tagName.toLowerCase() === 'iframe') {
        const iframe = el as HTMLIFrameElement;
        createdFrames.push(iframe);
      }
      return el;
    });

    printThermalKitchenTicket({
      originLabel: 'MESA 05',
      tabType: 'TABLE',
      createdAtIso: '2026-12-24T12:15:00.000Z',
      waiterNames: ['Carlos'],
      ticketKind: 'AUTO',
      paperWidth: '58mm',
      items: [
        {
          quantity: 2,
          name: 'X-Burger Artesanal',
          categoryName: 'Lanches',
          notes: 'Adicionais: + Bacon | Obs: Sem picles',
        },
      ],
    });

    printThermalKitchenTicket({
      originLabel: 'RETIRADA · MARIA',
      tabType: 'TAKEOUT',
      customerName: 'Maria',
      customerPhone: '11999990000',
      createdAtIso: '2026-12-24T12:16:00.000Z',
      waiterNames: ['Ana'],
      ticketKind: 'REPRINT',
      paperWidth: '80mm',
      items: [{ quantity: 1, name: 'Porção de Fritas' }],
    });

    expect(windowOpenSpy).not.toHaveBeenCalled();
    // Apenas 1 iframe ativo por vez (fila sequencial)
    expect(createdFrames).toHaveLength(1);

    const firstIframe = createdFrames[0];
    expect(firstIframe.getAttribute('aria-hidden')).toBe('true');
    const firstHtml = firstIframe.contentDocument?.documentElement.innerHTML ?? '';
    expect(firstHtml).toContain('size: 58mm auto');
    expect(firstHtml).toContain('NOVO PEDIDO · AUTO');
    expect(firstHtml).toContain('MESA 05');
    expect(firstHtml).toContain('X-Burger Artesanal');
    expect(firstHtml).toContain('+ Bacon');
    expect(firstHtml).toContain('OBS: SEM PICLES');

    vi.spyOn(firstIframe.contentWindow as Window, 'focus').mockImplementation(
      () => undefined,
    );
    const firstPrintSpy = vi
      .spyOn(firstIframe.contentWindow as Window, 'print')
      .mockImplementation(() => {
        firstIframe.contentWindow?.onafterprint?.(new Event('afterprint'));
      });

    vi.advanceTimersByTime(150);
    expect(firstPrintSpy).toHaveBeenCalledTimes(1);

    // Após limpeza do primeiro job (180ms), o segundo job da fila inicia automaticamente
    vi.advanceTimersByTime(250);
    expect(createdFrames).toHaveLength(2);
    expect(firstIframe.parentNode).toBeNull();

    const secondIframe = createdFrames[1];
    const secondHtml = secondIframe.contentDocument?.documentElement.innerHTML ?? '';
    expect(secondHtml).toContain('size: 80mm auto');
    expect(secondHtml).toContain('*** RETIRADA / PARA VIAGEM ***');
    expect(secondHtml).toContain('*** REIMPRESSÃO ***');
    expect(secondHtml).toContain('MARIA');
    expect(secondHtml).toContain('11999990000');

    vi.spyOn(secondIframe.contentWindow as Window, 'focus').mockImplementation(
      () => undefined,
    );
    const secondPrintSpy = vi
      .spyOn(secondIframe.contentWindow as Window, 'print')
      .mockImplementation(() => {
        secondIframe.contentWindow?.onafterprint?.(new Event('afterprint'));
      });

    vi.advanceTimersByTime(150);
    expect(secondPrintSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(250);
    expect(secondIframe.parentNode).toBeNull();
  });
});
