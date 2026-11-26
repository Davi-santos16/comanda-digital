import { env } from '@/config/env';
import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
import { getDayBoundsInTimeZone } from '@/shared/utils/timezone';
import { Prisma, Role } from '../../../generated/prisma/client';
import {
  CounterOrderItemRecord,
  PaymentRecord,
  TabsRepository,
  TabWithDetails,
} from './tabs.repository';
import {
  ActiveCounterTabSummary,
  CashierClosedTab,
  CashierSummaryResponse,
  CloseTabInput,
  CreateCounterSaleInput,
  OpenCounterTabInput,
  TabResponse,
} from './tabs.schema';

export class TabsService {
  constructor(private readonly tabsRepository = new TabsRepository()) {}

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    return companyId;
  }

  private formatTab(tab: TabWithDetails): TabResponse {
    return {
      ...tab,
      subtotal: Number(tab.subtotal),
      serviceFee: Number(tab.serviceFee),
      total: Number(tab.total),
      items: tab.items.map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
      })),
    };
  }

  private async prepareCounterItems(
    companyId: string,
    rawItems: { productId: string; quantity: number; notes?: string | null }[],
    allowKitchenRouting: boolean,
  ): Promise<CounterOrderItemRecord[]> {
    if (rawItems.length === 0) return [];

    const uniqueProductIds = Array.from(
      new Set(rawItems.map((item) => item.productId)),
    );
    const products = await this.tabsRepository.findProductsWithCategoryByIds(
      uniqueProductIds,
      companyId,
    );
    const productsMap = new Map(
      products.map((product) => [product.id, product]),
    );

    return rawItems.map((item) => {
      const product = productsMap.get(item.productId);
      if (!product) {
        throw new AppError('Um ou mais produtos não foram encontrados.', 404);
      }
      if (!product.available) {
        throw new AppError(
          `O produto "${product.name}" está esgotado no momento.`,
          400,
        );
      }

      const goesToKitchen =
        allowKitchenRouting &&
        (product.sendToKitchen ?? product.category.sendToKitchen);

      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: Number(product.price),
        notes: item.notes ? item.notes.trim() : null,
        status: goesToKitchen ? 'PENDING' : 'DELIVERED',
      };
    });
  }

  async openOrGetActiveTab(
    companyId: string | null,
    tableId: string,
    openedById: string,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const table = await this.tabsRepository.findTableById(
      tableId,
      validCompanyId,
    );

    if (!table) {
      throw new AppError('Mesa não encontrada.', 404);
    }

    if (!table.active) {
      throw new AppError(
        'Não é possível abrir comanda em uma mesa inativa. Ative a mesa primeiro.',
        400,
      );
    }

    const activeTab = await this.tabsRepository.findActiveByTableId(tableId);

    if (activeTab) {
      return this.formatTab(activeTab);
    }

    try {
      const { tab: newTab, created } =
        await this.tabsRepository.createAndOccupyTable(
          validCompanyId,
          tableId,
          openedById,
        );

      if (created) {
        const timestamp = new Date().toISOString();
        emitToCompany(validCompanyId, 'tabs:updated', {
          action: 'OPENED',
          tabId: newTab.id,
          tableId: newTab.tableId,
          tabType: newTab.type,
          timestamp,
        });
        emitToCompany(validCompanyId, 'tables:updated', {
          action: 'STATUS_CHANGED',
          tableId,
          timestamp,
        });
      }

      return this.formatTab(newTab);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const concurrentTab =
          await this.tabsRepository.findActiveByTableId(tableId);
        if (concurrentTab) {
          return this.formatTab(concurrentTab);
        }
      }

      throw error;
    }
  }

  async listActiveCounterTabs(
    companyId: string | null,
  ): Promise<ActiveCounterTabSummary[]> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tabs = await this.tabsRepository.findActiveCounterTabs(validCompanyId);

    return tabs.map((tab) => ({
      id: tab.id,
      type: tab.type,
      customerName: tab.customerName,
      status: tab.status === 'CLOSING' ? 'CLOSING' : 'OPEN',
      subtotal: Number(tab.subtotal),
      total: Number(tab.total),
      openedAt: tab.openedAt,
      openedByName: tab.openedBy ? tab.openedBy.name : null,
      itemsCount: tab.items.reduce((sum, item) => sum + item.quantity, 0),
    }));
  }

  async openCounterTab(
    companyId: string | null,
    openedById: string,
    data: OpenCounterTabInput,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const preparedItems = await this.prepareCounterItems(
      validCompanyId,
      data.items ?? [],
      true,
    );

    const subtotal = Number(
      preparedItems
        .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
        .toFixed(2),
    );
    const serviceFeeApplied = data.serviceFeeApplied;
    const serviceFee = serviceFeeApplied
      ? Number((subtotal * 0.1).toFixed(2))
      : 0;
    const total = Number((subtotal + serviceFee).toFixed(2));
    const trimmedCustomerName = data.customerName?.trim() || null;

    const newTab = await this.tabsRepository.createCounterTab({
      companyId: validCompanyId,
      openedById,
      customerName: trimmedCustomerName,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      items: preparedItems,
    });

    const timestamp = new Date().toISOString();
    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'OPENED',
      tabId: newTab.id,
      tableId: null,
      tabType: newTab.type,
      timestamp,
    });

    if (preparedItems.some((item) => item.status === 'PENDING')) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'ADDED',
        tabId: newTab.id,
        timestamp,
      });
    }

    return this.formatTab(newTab);
  }

  async createCounterSale(
    companyId: string | null,
    userId: string,
    data: CreateCounterSaleInput,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const preparedItems = await this.prepareCounterItems(
      validCompanyId,
      data.items,
      data.sendToKitchen,
    );

    const subtotal = Number(
      preparedItems
        .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
        .toFixed(2),
    );
    const serviceFeeApplied = data.serviceFeeApplied;
    const serviceFee = serviceFeeApplied
      ? Number((subtotal * 0.1).toFixed(2))
      : 0;
    const total = Number((subtotal + serviceFee).toFixed(2));

    let paymentsToRegister: PaymentRecord[] = [];
    if (data.payments && data.payments.length > 0) {
      const paidInCents = data.payments.reduce(
        (sum, payment) => sum + Math.round(payment.amount * 100),
        0,
      );
      if (paidInCents !== Math.round(total * 100)) {
        throw new AppError(
          'A soma dos pagamentos deve ser igual ao valor total da venda.',
          400,
        );
      }
      paymentsToRegister = data.payments.map((payment) => ({
        method: payment.method,
        amount: Number(payment.amount.toFixed(2)),
      }));
    } else {
      paymentsToRegister = [
        { method: data.paymentMethod ?? 'CARD', amount: total },
      ];
    }

    const trimmedCustomerName = data.customerName?.trim() || null;

    const closedTab = await this.tabsRepository.createCounterSale({
      companyId: validCompanyId,
      userId,
      customerName: trimmedCustomerName,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      items: preparedItems,
      payments: paymentsToRegister,
    });

    const timestamp = new Date().toISOString();
    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'CLOSED',
      tabId: closedTab.id,
      tableId: null,
      tabType: closedTab.type,
      timestamp,
    });

    if (preparedItems.some((item) => item.status === 'PENDING')) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'ADDED',
        tabId: closedTab.id,
        timestamp,
      });
    }

    return this.formatTab(closedTab);
  }

  async getById(companyId: string | null, id: string): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tab = await this.tabsRepository.findById(id, validCompanyId);

    if (!tab) {
      throw new AppError('Comanda não encontrada.', 404);
    }

    return this.formatTab(tab);
  }

  async requestBill(
    companyId: string | null,
    id: string,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const result = await this.tabsRepository.markAsClosing(id, validCompanyId);

    if (result.outcome === 'NOT_FOUND') {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (result.outcome === 'ALREADY_FINALIZED') {
      throw new AppError(
        'Não é possível pedir a conta de uma comanda já fechada ou cancelada.',
        409,
      );
    }

    const updatedTab = result.tab;

    if (result.statusChanged) {
      const timestamp = new Date().toISOString();
      emitToCompany(validCompanyId, 'tabs:updated', {
        action: 'BILL_REQUESTED',
        tabId: updatedTab.id,
        tableId: updatedTab.tableId,
        tabType: updatedTab.type,
        timestamp,
      });

      if (updatedTab.tableId) {
        emitToCompany(validCompanyId, 'tables:updated', {
          action: 'STATUS_CHANGED',
          tableId: updatedTab.tableId,
          timestamp,
        });
      }
    }

    return this.formatTab(updatedTab);
  }

  async closeAndReleaseTable(
    companyId: string | null,
    id: string,
    closedById: string,
    data: CloseTabInput,
    requesterRole: Role = 'ADMIN',
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tab = await this.tabsRepository.findById(id, validCompanyId);

    if (!tab) {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (tab.status === 'CLOSED' || tab.status === 'CANCELED') {
      throw new AppError('Esta comanda já foi fechada ou cancelada.', 409);
    }

    const activeItems = tab.items.filter((item) => item.status !== 'CANCELED');
    const subtotal = Number(
      activeItems
        .reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0)
        .toFixed(2),
    );

    const serviceFeeApplied =
      data.serviceFeeApplied !== undefined
        ? data.serviceFeeApplied
        : tab.serviceFeeApplied;
    const serviceFee = serviceFeeApplied
      ? Number((subtotal * 0.1).toFixed(2))
      : 0;
    const total = Number((subtotal + serviceFee).toFixed(2));

    const hasConsumption = activeItems.length > 0 && total > 0;

    if (
      !data.paid &&
      hasConsumption &&
      requesterRole !== 'CASHIER' &&
      requesterRole !== 'ADMIN' &&
      requesterRole !== 'MASTER'
    ) {
      throw new AppError(
        'Apenas o Caixa ou o Administrador pode cancelar uma comanda com consumo.',
        403,
      );
    }

    const finalStatus = data.paid && hasConsumption ? 'CLOSED' : 'CANCELED';

    let paymentsToRegister: PaymentRecord[] = [];

    if (finalStatus === 'CLOSED') {
      if (data.payments && data.payments.length > 0) {
        const paidInCents = data.payments.reduce(
          (sum, payment) => sum + Math.round(payment.amount * 100),
          0,
        );

        if (paidInCents !== Math.round(total * 100)) {
          throw new AppError(
            'A soma dos pagamentos deve ser igual ao valor total da comanda.',
            400,
          );
        }

        paymentsToRegister = data.payments.map((payment) => ({
          method: payment.method,
          amount: Number(payment.amount.toFixed(2)),
        }));
      } else {
        paymentsToRegister = [
          { method: data.paymentMethod ?? 'CARD', amount: total },
        ];
      }
    }

    const closeResult = await this.tabsRepository.closeAndReleaseTable({
      tabId: tab.id,
      companyId: validCompanyId,
      closedById,
      paid: data.paid,
      serviceFeeAppliedOverride: data.serviceFeeApplied,
      expectedSubtotalInCents: Math.round(subtotal * 100),
      payments: paymentsToRegister,
    });

    if (closeResult.outcome === 'NOT_FOUND') {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (closeResult.outcome === 'ALREADY_FINALIZED') {
      throw new AppError('Esta comanda já foi fechada ou cancelada.', 409);
    }

    if (closeResult.outcome === 'TOTAL_CHANGED') {
      throw new AppError(
        'Os itens ou o valor total da comanda mudaram durante o fechamento. Confira e tente novamente.',
        409,
      );
    }

    const updatedTab = closeResult.tab;
    const timestamp = new Date().toISOString();
    emitToCompany(validCompanyId, 'tabs:updated', {
      action: updatedTab.status === 'CLOSED' ? 'CLOSED' : 'CANCELED',
      tabId: updatedTab.id,
      tableId: updatedTab.tableId,
      tabType: updatedTab.type,
      timestamp,
    });

    if (updatedTab.tableId) {
      emitToCompany(validCompanyId, 'tables:updated', {
        action: 'STATUS_CHANGED',
        tableId: updatedTab.tableId,
        timestamp,
      });
    }

    const hadActiveKitchenItems = updatedTab.items.some(
      (item) =>
        item.status === 'PENDING' ||
        item.status === 'PREPARING' ||
        item.status === 'READY',
    );

    if (
      hadActiveKitchenItems &&
      (updatedTab.status === 'CANCELED' || updatedTab.type === 'TABLE')
    ) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'CANCELED',
        tabId: updatedTab.id,
        timestamp,
      });
    }

    return this.formatTab(updatedTab);
  }

  async cancelItem(
    companyId: string | null,
    tabId: string,
    itemId: string,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const cancelResult = await this.tabsRepository.cancelItemAndRecalculate({
      tabId,
      companyId: validCompanyId,
      itemId,
    });

    if (cancelResult.outcome === 'TAB_NOT_FOUND') {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (cancelResult.outcome === 'ALREADY_FINALIZED') {
      throw new AppError(
        'Não é possível cancelar itens de uma comanda que já foi fechada ou cancelada.',
        409,
      );
    }

    if (cancelResult.outcome === 'ITEM_NOT_FOUND') {
      throw new AppError('Item não encontrado nesta comanda.', 404);
    }

    if (cancelResult.outcome === 'ITEM_ALREADY_CANCELED') {
      throw new AppError('Este item já foi cancelado.', 409);
    }

    const updatedTab = cancelResult.tab;

    const timestamp = new Date().toISOString();
    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: updatedTab.id,
      tableId: updatedTab.tableId,
      tabType: updatedTab.type,
      timestamp,
    });
    emitToCompany(validCompanyId, 'orders:updated', {
      action: 'CANCELED',
      tabId: updatedTab.id,
      itemIds: [itemId],
      status: 'CANCELED',
      timestamp,
    });

    return this.formatTab(updatedTab);
  }

  async getCashierSummary(
    companyId: string | null,
  ): Promise<CashierSummaryResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const { start, end } = getDayBoundsInTimeZone(
      new Date(),
      env.APP_TIMEZONE,
    );

    const closedTabs = await this.tabsRepository.findClosedBetween(
      validCompanyId,
      start,
      end,
    );

    const totalsInCents = { PIX: 0, CARD: 0, CASH: 0 };

    const formattedTabs: CashierClosedTab[] = closedTabs.map((tab) => {
      const payments = tab.payments.map((payment) => {
        const amount = Number(payment.amount);
        totalsInCents[payment.method] += Math.round(amount * 100);

        return {
          id: payment.id,
          method: payment.method,
          amount,
        };
      });

      return {
        id: tab.id,
        tabType: tab.type,
        tableNumber: tab.table ? tab.table.number : null,
        customerName: tab.customerName,
        closedAt: tab.closedAt,
        closedByName: tab.closedBy ? tab.closedBy.name : null,
        subtotal: Number(tab.subtotal),
        serviceFee: Number(tab.serviceFee),
        total: Number(tab.total),
        payments,
      };
    });

    const totalsByMethod = {
      PIX: totalsInCents.PIX / 100,
      CARD: totalsInCents.CARD / 100,
      CASH: totalsInCents.CASH / 100,
    };

    return {
      date: start.toISOString(),
      totalReceived:
        (totalsInCents.PIX + totalsInCents.CARD + totalsInCents.CASH) / 100,
      closedTabsCount: formattedTabs.length,
      totalsByMethod,
      closedTabs: formattedTabs,
    };
  }
}
