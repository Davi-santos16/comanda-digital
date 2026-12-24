import { expect, test } from '@playwright/test';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

const MOCK_KITCHEN_QUEUE = [
  {
    id: 'item-kds-1',
    tabId: 'tab-kds-1',
    productId: 'prod-1',
    waiterId: 'waiter-1',
    quantity: 2,
    unitPrice: 34.9,
    notes: 'Adicionais: + Bacon | Obs: Ponto médio',
    status: 'PENDING',
    createdAt: '2026-12-24T12:10:00.000Z',
    updatedAt: '2026-12-24T12:10:00.000Z',
    product: {
      id: 'prod-1',
      name: 'Smash Tavola Duplo',
      category: { id: 'cat-1', name: 'Hambúrgueres' },
    },
    waiter: { id: 'waiter-1', name: 'Carlos' },
    tab: {
      id: 'tab-kds-1',
      type: 'TABLE',
      customerName: null,
      customerPhone: null,
      status: 'OPEN',
      table: { id: 'table-7', number: 7 },
    },
  },
];

test.describe('Cozinha (KDS) — Auto-Impressão e Impressora Térmica', () => {
  test.beforeEach(async ({ context, page }) => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = createFakeJwt({
      sub: 'kitchen-user-1',
      role: 'KITCHEN',
      companyId: 'comp-1',
      exp,
    });
    const user = {
      id: 'kitchen-user-1',
      companyId: 'comp-1',
      name: 'Chef Tavola',
      email: 'cozinha@tavola.local',
      role: 'KITCHEN',
      active: true,
    };

    await context.addCookies([
      {
        name: 'comanda_digital_token',
        value: encodeURIComponent(token),
        domain: '127.0.0.1',
        path: '/',
      },
      {
        name: 'comanda_digital_user',
        value: encodeURIComponent(JSON.stringify(user)),
        domain: '127.0.0.1',
        path: '/',
      },
    ]);

    await page.route('**/orders/queue**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_KITCHEN_QUEUE),
      });
    });

    await page.route('**/socket.io/**', async (route) => {
      await route.abort();
    });
  });

  test('ativa Auto-Impressão com persistência, configura bobina 58mm e imprime via de teste em iframe oculto', async ({
    page,
  }) => {
    // Intercepta window.print dentro de iframes sem bloquear a execução do teste
    await page.addInitScript(() => {
      const win = window as unknown as {
        __tavolaPrintCalls?: Array<{ title: string; bodyText: string }>;
      };
      win.__tavolaPrintCalls = [];

      const originalAppendChild = Node.prototype.appendChild;
      Node.prototype.appendChild = function patchedAppendChild<T extends Node>(
        node: T,
      ): T {
        const result = originalAppendChild.call(this, node) as T;
        if (node instanceof HTMLIFrameElement && node.contentWindow) {
          const frame = node;
          frame.contentWindow.print = () => {
            win.__tavolaPrintCalls?.push({
              title: frame.title,
              bodyText: frame.contentDocument?.body?.innerText ?? '',
            });
            frame.contentWindow?.onafterprint?.(new Event('afterprint'));
          };
        }
        return result;
      };
    });

    await page.goto('/cozinha');

    await expect(page.getByText('Smash Tavola Duplo')).toBeVisible();
    await expect(page.getByText(/MESA 07/i)).toBeVisible();

    // Liga o toggle de Auto-Impressão e valida persistência no localStorage
    await page.getByText(/^Auto-Impressão$/).click();
    await expect(page.getByText('Auto-Impressão (80mm)')).toBeVisible();

    const storedFlag = await page.evaluate(() =>
      window.localStorage.getItem('tavola_kitchen_auto_print'),
    );
    expect(storedFlag).toBe('true');

    // Abre o modal de configurações da impressora, alterna para 58mm e dispara via de teste
    await page.getByRole('button', { name: /Impressora/i }).click();
    await expect(page.getByText(/--kiosk-printing/i).first()).toBeVisible();

    await page.getByRole('button', { name: /58mm/i }).click();
    await page.getByRole('button', { name: /Imprimir Via de Teste/i }).click();

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const win = window as unknown as {
            __tavolaPrintCalls?: Array<{ title: string; bodyText: string }>;
          };
          return win.__tavolaPrintCalls?.length ?? 0;
        });
      })
      .toBe(1);

    const printCall = await page.evaluate(() => {
      const win = window as unknown as {
        __tavolaPrintCalls?: Array<{ title: string; bodyText: string }>;
      };
      return win.__tavolaPrintCalls?.[0] ?? null;
    });
    expect(printCall?.bodyText).toContain('TESTE');
  });
});
