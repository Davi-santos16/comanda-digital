import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { TabsController } from './tabs.controller';
import {
  activeCounterTabSummarySchema,
  cashierSummaryQuerySchema,
  cashierSummaryResponseSchema,
  cashSessionResponseSchema,
  closeCashSessionBodySchema,
  closeTabBodySchema,
  createCashMovementBodySchema,
  createCounterSaleBodySchema,
  listCounterTabsQuerySchema,
  openCashSessionBodySchema,
  openCounterTabBodySchema,
  openTabBodySchema,
  tabIdParamSchema,
  tabItemParamSchema,
  tabResponseSchema,
  transferTableBodySchema,
  updateTabCustomerBodySchema,
} from './tabs.schema';

export async function tabsRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const tabsController = new TabsController();

  typedApp.post(
    '/tabs',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary: 'Abre uma comanda em uma mesa livre ou retorna a comanda ativa da mesa',
        body: openTabBodySchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.openOrGetActive,
  );

  typedApp.get(
    '/tabs/counter',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary: 'Lista as comandas abertas de balcão e retirada (sem mesa)',
        querystring: listCounterTabsQuerySchema,
        response: {
          200: z.array(activeCounterTabSummarySchema),
        },
      },
    },
    tabsController.listActiveCounterTabs,
  );

  typedApp.post(
    '/tabs/counter',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Abre uma nova comanda de balcão ou retirada (sem mesa) com itens iniciais opcionais',
        body: openCounterTabBodySchema,
        response: {
          201: tabResponseSchema,
        },
      },
    },
    tabsController.openCounterTab,
  );

  typedApp.post(
    '/tabs/counter-sale',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['CASHIER', 'ADMIN']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Registra uma venda rápida de balcão ou retirada paga na hora (sem mesa) [CASHIER, ADMIN]',
        body: createCounterSaleBodySchema,
        response: {
          201: tabResponseSchema,
        },
      },
    },
    tabsController.createCounterSale,
  );

  typedApp.get(
    '/tabs/:id',
    {
      preHandler: [ensureAuthenticated],
      schema: {
        tags: ['Tabs'],
        summary: 'Busca os detalhes completos de uma comanda pelo ID (com itens e totais)',
        params: tabIdParamSchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.getById,
  );

  typedApp.patch(
    '/tabs/:id/customer',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Atualiza nome/telefone do cliente ou alterna entre Balcão e Retirada em uma comanda aberta sem mesa',
        params: tabIdParamSchema,
        body: updateTabCustomerBodySchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.updateCustomerInfo,
  );

  typedApp.patch(
    '/tabs/:id/transfer-table',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary: 'Transfere uma comanda aberta para outra mesa livre',
        params: tabIdParamSchema,
        body: transferTableBodySchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.transferTable,
  );

  typedApp.patch(
    '/tabs/:id/request-bill',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary: 'Solicita fechamento da conta (muda comanda e mesa para CLOSING)',
        params: tabIdParamSchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.requestBill,
  );

  typedApp.patch(
    '/tabs/:id/close',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Registra pagamento (opcional) e desocupa a mesa (volta status da mesa para FREE)',
        params: tabIdParamSchema,
        body: closeTabBodySchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.closeAndRelease,
  );

  typedApp.patch(
    '/tabs/:id/items/:itemId/cancel',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['CASHIER', 'ADMIN']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Cancela um item da comanda e recalcula subtotal, taxa de serviço e total [CASHIER, ADMIN]',
        params: tabItemParamSchema,
        response: {
          200: tabResponseSchema,
        },
      },
    },
    tabsController.cancelItem,
  );

  typedApp.get(
    '/tabs/cashier/summary',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['CASHIER', 'ADMIN']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Retorna o consolidado do caixa do dia ou do turno aberto (com status do turno e comandas fechadas) [CASHIER, ADMIN]',
        querystring: cashierSummaryQuerySchema,
        response: {
          200: cashierSummaryResponseSchema,
        },
      },
    },
    tabsController.getCashierSummary,
  );

  typedApp.post(
    '/tabs/cashier/session/open',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['CASHIER', 'ADMIN']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Abre um novo turno de caixa com fundo de troco inicial [CASHIER, ADMIN]',
        body: openCashSessionBodySchema,
        response: {
          201: cashSessionResponseSchema,
        },
      },
    },
    tabsController.openCashSession,
  );

  typedApp.post(
    '/tabs/cashier/session/movements',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['CASHIER', 'ADMIN']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Registra sangria (retirada) ou suprimento (entrada) no turno de caixa aberto [CASHIER, ADMIN]',
        body: createCashMovementBodySchema,
        response: {
          201: cashSessionResponseSchema,
        },
      },
    },
    tabsController.createCashMovement,
  );

  typedApp.post(
    '/tabs/cashier/session/close',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['CASHIER', 'ADMIN']),
      ],
      schema: {
        tags: ['Tabs'],
        summary:
          'Encerra o turno de caixa aberto registrando conferência opcional de gaveta [CASHIER, ADMIN]',
        body: closeCashSessionBodySchema,
        response: {
          200: cashSessionResponseSchema,
        },
      },
    },
    tabsController.closeCashSession,
  );
}
