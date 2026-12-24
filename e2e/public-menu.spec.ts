import { expect, test } from '@playwright/test';

const MOCK_MENU_RESPONSE = {
  company: {
    name: 'Bistrô Tavola',
    slug: 'bistro-tavola',
    logoUrl: null,
    bannerUrl: null,
    menuDescription: 'Cozinha artesanal e ingredientes selecionados',
    menuPrimaryColor: '#D97706',
    whatsapp: '11999998888',
    address: 'Rua das Flores, 123 - Centro',
    openingHours: 'Todos os dias · 00:00 às 23:59',
    menuShowTableTab: true,
    requiresLocationForTab: false,
  },
  categories: [
    {
      id: 'cat-lanches',
      name: 'Hambúrgueres',
      sortOrder: 0,
      products: [
        {
          id: 'prod-burger',
          name: 'Smash Tavola Duplo',
          description: 'Dois blends de 90g, queijo cheddar e maionese da casa',
          price: 34.9,
          imageUrl: null,
          available: true,
          featured: true,
          sortOrder: 0,
          addons: [
            { id: 'addon-bacon', name: 'Bacon crocante', price: 6 },
            { id: 'addon-extra-queijo', name: 'Queijo extra', price: 4.5 },
          ],
        },
        {
          id: 'prod-esgotado',
          name: 'Burger Trufado',
          description: 'Edição limitada',
          price: 46,
          imageUrl: null,
          available: false,
          featured: false,
          sortOrder: 1,
          addons: [],
        },
      ],
    },
    {
      id: 'cat-bebidas',
      name: 'Bebidas',
      sortOrder: 1,
      products: [
        {
          id: 'prod-limonada',
          name: 'Limonada Suíça',
          description: 'Refrescante, preparada na hora',
          price: 12,
          imageUrl: null,
          available: true,
          featured: false,
          sortOrder: 0,
          addons: [],
        },
      ],
    },
  ],
};

const MOCK_ACTIVE_TAB = {
  status: 'OPEN',
  openedAt: '2026-12-24T12:00:00.000Z',
  serviceFeeApplied: true,
  subtotal: 46.9,
  serviceFee: 4.69,
  discount: 0,
  total: 51.59,
  items: [
    {
      id: 'item-1',
      quantity: 1,
      unitPrice: 34.9,
      notes: 'Adicionais: + Bacon crocante | Obs: Sem cebola',
      status: 'READY',
      createdAt: '2026-12-24T12:05:00.000Z',
      updatedAt: '2026-12-24T12:12:00.000Z',
      productName: 'Smash Tavola Duplo',
      productImageUrl: null,
    },
    {
      id: 'item-2',
      quantity: 1,
      unitPrice: 12,
      notes: null,
      status: 'PREPARING',
      createdAt: '2026-12-24T12:06:00.000Z',
      updatedAt: '2026-12-24T12:07:00.000Z',
      productName: 'Limonada Suíça',
      productImageUrl: null,
    },
  ],
};

test.describe('Cardápio Digital Público (Mobile e Desktop)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/public/menu/bistro-tavola', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_MENU_RESPONSE),
      });
    });

    await page.route(
      '**/public/menu/bistro-tavola/table/qr-mesa-4/checkin',
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            table: { number: 4 },
            tabAccess: 'VISIBLE',
            sessionToken: 'mock-session-token-mesa-4',
            activeTab: MOCK_ACTIVE_TAB,
          }),
        });
      },
    );

    await page.route('**/public/menu/bistro-tavola/session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          table: { number: 4 },
          tabAccess: 'VISIBLE',
          refreshedSessionToken: null,
          activeTab: MOCK_ACTIVE_TAB,
        }),
      });
    });
  });

  test('navegação pelo slug público sem overflow horizontal, busca e modal de produto com simulador', async ({
    page,
  }) => {
    await page.goto('/cardapio/bistro-tavola');

    await expect(
      page.getByRole('heading', { name: 'Bistrô Tavola' }),
    ).toBeVisible();
    await expect(
      page.getByText('Smash Tavola Duplo').first(),
    ).toBeVisible();
    await expect(page.getByText('Limonada Suíça')).toBeVisible();

    // Garante que não há overflow horizontal no viewport (crítico para mobile)
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Abre o modal de detalhes do produto
    await page.getByText('Smash Tavola Duplo').first().click();

    await expect(page.getByText('Bacon crocante')).toBeVisible();
    await page.getByText('Bacon crocante').click();
    await page.getByRole('button', { name: 'Aumentar quantidade' }).click();

    // 2x (34,90 + 6,00) = R$ 81,80
    await expect(page.getByText(/81,80/)).toBeVisible();

    // Fecha o modal pelo botão Voltar ao Cardápio
    await page.getByRole('button', { name: 'Voltar ao Cardápio' }).click();
    await expect(
      page.getByRole('button', { name: 'Voltar ao Cardápio' }),
    ).toBeHidden();
  });

  test('check-in via QR Code da mesa (/m/:qrToken) e acompanhamento do pedido em /minha-conta', async ({
    page,
  }) => {
    await page.goto('/cardapio/bistro-tavola/m/qr-mesa-4');

    // Após check-in, o QR fixo deve ser limpo da URL e a Mesa 4 identificada
    await expect(page).toHaveURL(/\/cardapio\/bistro-tavola(\/minha-conta)?$/);
    await expect(page.getByText(/Mesa\s*0?4/i).first()).toBeVisible();

    // Navega para o acompanhamento da comanda da mesa
    await page.goto('/cardapio/bistro-tavola/minha-conta');
    await expect(page.getByText('Smash Tavola Duplo').first()).toBeVisible();
    await expect(page.getByText('Limonada Suíça').first()).toBeVisible();
    await expect(page.getByText(/51,59/).first()).toBeVisible();
  });
});
