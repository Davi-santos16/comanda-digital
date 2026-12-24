import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { buildPublicMenuTheme } from './publicOrderUtils';
import PublicProductModal, {
  PublicMenuProductDetail,
} from './PublicProductModal';

function makeProduct(
  overrides: Partial<PublicMenuProductDetail> = {},
): PublicMenuProductDetail {
  return {
    id: 'prod-1',
    name: 'X-Burger Artesanal',
    description: 'Pão brioche selado na manteiga com carne 180g',
    price: 32,
    imageUrl: null,
    available: true,
    featured: true,
    sortOrder: 0,
    addons: [
      { id: 'addon-1', name: 'Bacon crocante', price: 6 },
      { id: 'addon-2', name: 'Cebola caramelizada', price: 0 },
    ],
    ...overrides,
  };
}

function renderModal(
  product: PublicMenuProductDetail | null,
  onClose = vi.fn(),
  hasActiveTableSession = true,
) {
  const theme = buildPublicMenuTheme('light');
  return {
    onClose,
    ...render(
      <ThemeProvider theme={theme}>
        <PublicProductModal
          product={product}
          primaryColor="#D97706"
          hasActiveTableSession={hasActiveTableSession}
          onClose={onClose}
        />
      </ThemeProvider>,
    ),
  };
}

describe('PublicProductModal', () => {
  it('simula valor total ao selecionar adicionais e alterar quantidade, e fecha corretamente', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal(makeProduct());

    expect(screen.getByText('X-Burger Artesanal')).toBeInTheDocument();
    expect(screen.getByText(/Simulação \(1x\)/)).toBeInTheDocument();

    // Seleciona adicional "Bacon crocante" (+ R$ 6,00 -> total R$ 38,00)
    await user.click(screen.getByText('Bacon crocante'));
    expect(screen.getByText(/R\$\s*38,00/)).toBeInTheDocument();

    // Aumenta quantidade para 2x (2 * 38,00 = R$ 76,00)
    await user.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
    expect(screen.getByText(/Simulação \(2x/)).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*76,00/)).toBeInTheDocument();

    // Fecha o modal pelo botão explícito de retorno
    await user.click(screen.getByRole('button', { name: 'Voltar ao Cardápio' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('oculta simulador quando produto está indisponível e mantém botão Voltar ao Cardápio', async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal(makeProduct({ available: false }));

    expect(screen.queryByRole('button', { name: 'Aumentar quantidade' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Voltar ao Cardápio' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
