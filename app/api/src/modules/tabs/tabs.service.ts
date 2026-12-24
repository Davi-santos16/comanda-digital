import { env } from '@/config/env';
import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
import { getDayBoundsInTimeZone } from '@/shared/utils/timezone';
import { Prisma, Role } from '../../../generated/prisma/client';
import { resolveOrderItemPricingAndNotes } from '../orders/orders.service';
import {
  CashSessionWithDetails,
  ClosedTabWithPayments,
  CounterOrderItemRecord,
  PaymentRecord,
  TabsRepository,
  TabWithDetails,
} from './tabs.repository';
import {
  ActiveCounterTabSummary,
  CashierClosedTab,
  CashierSummaryResponse,
  CashierSummaryScope,
  CashSessionResponse,
  CloseCashSessionInput,
  CloseTabInput,
  CreateCashMovementInput,
  CreateCounterSaleInput,
  ListCounterTabsQuery,
  OpenCashSessionInput,
  OpenCounterTabInput,
  TabResponse,
  TransferTableInput,
  UpdateTabCustomerInput,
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
      discount: Number(tab.discount),
      total: Number(tab.total),
      items: tab.items.map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
        goesToKitchen:
          item.product.sendToKitchen ?? item.product.category.sendToKitchen,
      })),
    };
  }

  private calculateDiscountAmount(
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

  private async prepareCounterItems(
    companyId: string,
    rawItems: {
      productId: string;
      quantity: number;
      notes?: string | null;
      addonIds?: string[];
      sendToKitchen?: boolean;
    }[],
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
        (item.sendToKitchen ??
          product.sendToKitchen ??
          product.category.sendToKitchen);

      const { unitPrice, notes } = resolveOrderItemPricingAndNotes({
        productName: product.name,
        basePrice: Number(product.price),
        availableAddons: product.addons,
        addonIds: item.addonIds,
        rawNotes: item.notes,
      });

      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice,
        notes,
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
    typeFilter: ListCounterTabsQuery['type'] = 'ALL',
  ): Promise<ActiveCounterTabSummary[]> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tabs = await this.tabsRepository.findActiveCounterTabs(
      validCompanyId,
      typeFilter,
    );

    return tabs.map((tab) => {
      let itemsCount = 0;
      let readyItemsCount = 0;
      let kitchenPendingCount = 0;

      for (const item of tab.items) {
        itemsCount += item.quantity;
        if (item.status === 'READY') {
          readyItemsCount += item.quantity;
        } else if (item.status === 'PENDING' || item.status === 'PREPARING') {
          kitchenPendingCount += item.quantity;
        }
      }

      return {
        id: tab.id,
        type: tab.type,
        customerName: tab.customerName,
        customerPhone: tab.customerPhone,
        status: tab.status === 'CLOSING' ? 'CLOSING' : 'OPEN',
        subtotal: Number(tab.subtotal),
        total: Number(tab.total),
        openedAt: tab.openedAt,
        openedByName: tab.openedBy ? tab.openedBy.name : null,
        itemsCount,
        readyItemsCount,
        kitchenPendingCount,
      };
    });
  }

  async openCounterTab(
    companyId: string | null,
    openedById: string,
    data: OpenCounterTabInput,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tabType = data.type ?? 'COUNTER';
    const trimmedCustomerName = data.customerName?.trim() || null;
    const trimmedCustomerPhone = data.customerPhone?.trim() || null;

    if (
      tabType === 'TAKEOUT' &&
      (!trimmedCustomerName || trimmedCustomerName.length < 2)
    ) {
      throw new AppError(
        'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
        400,
      );
    }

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

    const newTab = await this.tabsRepository.createCounterTab({
      companyId: validCompanyId,
      openedById,
      type: tabType,
      customerName: trimmedCustomerName,
      customerPhone: trimmedCustomerPhone,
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

    const pendingItemIds = newTab.items
      .filter((item) => item.status === 'PENDING')
      .map((item) => item.id);

    if (pendingItemIds.length > 0) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'ADDED',
        tabId: newTab.id,
        itemIds: pendingItemIds,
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
    const tabType = data.type ?? 'COUNTER';
    const trimmedCustomerName = data.customerName?.trim() || null;
    const trimmedCustomerPhone = data.customerPhone?.trim() || null;

    if (
      tabType === 'TAKEOUT' &&
      (!trimmedCustomerName || trimmedCustomerName.length < 2)
    ) {
      throw new AppError(
        'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
        400,
      );
    }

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
    const grossTotal = Number((subtotal + serviceFee).toFixed(2));
    const discountPercent = data.discountPercent ?? 0;

    if (discountPercent < 0 || discountPercent > 100) {
      throw new AppError('O desconto deve estar entre 0% e 100%.', 400);
    }

    const discount = this.calculateDiscountAmount(grossTotal, discountPercent);
    const total = Number((grossTotal - discount).toFixed(2));

    let paymentsToRegister: PaymentRecord[] = [];
    if (total > 0) {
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
    }

    const closedTab = await this.tabsRepository.createCounterSale({
      companyId: validCompanyId,
      userId,
      type: tabType,
      customerName: trimmedCustomerName,
      customerPhone: trimmedCustomerPhone,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      discount,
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

    const pendingItemIds = closedTab.items
      .filter((item) => item.status === 'PENDING')
      .map((item) => item.id);

    if (pendingItemIds.length > 0) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'ADDED',
        tabId: closedTab.id,
        itemIds: pendingItemIds,
        timestamp,
      });
    }

    return this.formatTab(closedTab);
  }

  async updateCustomerInfo(
    companyId: string | null,
    tabId: string,
    data: UpdateTabCustomerInput,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const normalizedName =
      data.customerName !== undefined
        ? data.customerName?.trim() || null
        : undefined;
    const normalizedPhone =
      data.customerPhone !== undefined
        ? data.customerPhone?.trim() || null
        : undefined;

    const result = await this.tabsRepository.updateCustomerInfo({
      tabId,
      companyId: validCompanyId,
      type: data.type,
      customerName: normalizedName,
      customerPhone: normalizedPhone,
    });

    if (result.outcome === 'TAB_NOT_FOUND') {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (result.outcome === 'ALREADY_FINALIZED') {
      throw new AppError(
        'Não é possível editar uma comanda que já foi fechada ou cancelada.',
        409,
      );
    }

    if (result.outcome === 'IS_TABLE_TAB') {
      throw new AppError(
        'Esta edição é permitida apenas para comandas de balcão ou retirada.',
        400,
      );
    }

    if (result.outcome === 'CUSTOMER_NAME_REQUIRED') {
      throw new AppError(
        'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
        400,
      );
    }

    const updatedTab = result.tab;
    const timestamp = new Date().toISOString();

    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: updatedTab.id,
      tableId: null,
      tabType: updatedTab.type,
      timestamp,
    });

    const hasActiveKitchenItems = updatedTab.items.some(
      (item) =>
        item.status === 'PENDING' ||
        item.status === 'PREPARING' ||
        item.status === 'READY',
    );

    if (hasActiveKitchenItems) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'STATUS_CHANGED',
        tabId: updatedTab.id,
        timestamp,
      });
    }

    return this.formatTab(updatedTab);
  }

  async transferTable(
    companyId: string | null,
    tabId: string,
    data: TransferTableInput,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const result = await this.tabsRepository.transferTable({
      tabId,
      companyId: validCompanyId,
      targetTableId: data.targetTableId,
    });

    if (result.outcome === 'TAB_NOT_FOUND') {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (result.outcome === 'ALREADY_FINALIZED') {
      throw new AppError(
        'Não é possível transferir uma comanda que já foi fechada ou cancelada.',
        409,
      );
    }

    if (result.outcome === 'SAME_TABLE') {
      throw new AppError('A comanda já está vinculada a esta mesa.', 400);
    }

    if (result.outcome === 'TARGET_TABLE_NOT_FOUND') {
      throw new AppError('Mesa de destino não encontrada.', 404);
    }

    if (result.outcome === 'TARGET_TABLE_INACTIVE') {
      throw new AppError(
        'Não é possível transferir para uma mesa inativa.',
        400,
      );
    }

    if (result.outcome === 'TARGET_TABLE_OCCUPIED') {
      throw new AppError(
        'A mesa selecionada já está ocupada. Escolha uma mesa livre.',
        409,
      );
    }

    const updatedTab = result.tab;
    const timestamp = new Date().toISOString();

    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: updatedTab.id,
      tableId: result.targetTableId,
      tabType: updatedTab.type,
      timestamp,
    });

    if (result.previousTableId) {
      emitToCompany(validCompanyId, 'tables:updated', {
        action: 'STATUS_CHANGED',
        tableId: result.previousTableId,
        timestamp,
      });
    }

    emitToCompany(validCompanyId, 'tables:updated', {
      action: 'STATUS_CHANGED',
      tableId: result.targetTableId,
      timestamp,
    });

    const hasActiveKitchenItems = updatedTab.items.some(
      (item) =>
        item.status === 'PENDING' ||
        item.status === 'PREPARING' ||
        item.status === 'READY',
    );

    if (hasActiveKitchenItems) {
      emitToCompany(validCompanyId, 'orders:updated', {
        action: 'STATUS_CHANGED',
        tabId: updatedTab.id,
        timestamp,
      });
    }

    return this.formatTab(updatedTab);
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
    const grossTotal = Number((subtotal + serviceFee).toFixed(2));
    const discountPercent = data.discountPercent ?? 0;

    if (discountPercent < 0 || discountPercent > 100) {
      throw new AppError('O desconto deve estar entre 0% e 100%.', 400);
    }

    const discount = this.calculateDiscountAmount(grossTotal, discountPercent);
    const total = Number((grossTotal - discount).toFixed(2));

    const hasConsumption = activeItems.length > 0 && grossTotal > 0;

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

    if (finalStatus === 'CLOSED' && total > 0) {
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
      discount,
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

  private async formatCashSession(
    session: CashSessionWithDetails,
    preloadedTabs?: ClosedTabWithPayments[],
  ): Promise<CashSessionResponse> {
    const endBound = session.closedAt ?? new Date(Date.now() + 60000);
    const closedTabs =
      preloadedTabs ??
      (await this.tabsRepository.findClosedBetween(
        session.companyId,
        session.openedAt,
        endBound,
      ));

    const shiftTotalsInCents = { PIX: 0, CARD: 0, CASH: 0 };
    for (const tab of closedTabs) {
      for (const payment of tab.payments) {
        shiftTotalsInCents[payment.method] += Math.round(
          Number(payment.amount) * 100,
        );
      }
    }

    let suppliesInCents = 0;
    let withdrawalsInCents = 0;

    const movements = session.movements.map((mov) => {
      const amount = Number(mov.amount);
      if (mov.type === 'SUPPLY') {
        suppliesInCents += Math.round(amount * 100);
      } else {
        withdrawalsInCents += Math.round(amount * 100);
      }

      return {
        id: mov.id,
        type: mov.type,
        amount,
        description: mov.description,
        createdAt: mov.createdAt,
        createdByName: mov.createdBy ? mov.createdBy.name : null,
      };
    });

    const openingBalance = Number(session.openingBalance);
    const openingBalanceInCents = Math.round(openingBalance * 100);
    const expectedDrawerCashInCents =
      openingBalanceInCents +
      shiftTotalsInCents.CASH +
      suppliesInCents -
      withdrawalsInCents;

    return {
      id: session.id,
      status: session.status,
      openingBalance,
      closingBalance:
        session.closingBalance !== null ? Number(session.closingBalance) : null,
      closingNotes: session.closingNotes,
      openedAt: session.openedAt,
      closedAt: session.closedAt,
      openedByName: session.openedBy ? session.openedBy.name : null,
      closedByName: session.closedBy ? session.closedBy.name : null,
      totalSupplies: suppliesInCents / 100,
      totalWithdrawals: withdrawalsInCents / 100,
      shiftTotalsByMethod: {
        PIX: shiftTotalsInCents.PIX / 100,
        CARD: shiftTotalsInCents.CARD / 100,
        CASH: shiftTotalsInCents.CASH / 100,
      },
      shiftTotalReceived:
        (shiftTotalsInCents.PIX +
          shiftTotalsInCents.CARD +
          shiftTotalsInCents.CASH) /
        100,
      shiftClosedTabsCount: closedTabs.length,
      expectedDrawerCash: expectedDrawerCashInCents / 100,
      movements,
    };
  }

  async openCashSession(
    companyId: string | null,
    userId: string,
    data: OpenCashSessionInput,
  ): Promise<CashSessionResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const openingBalance = Number((data.openingBalance ?? 0).toFixed(2));

    const { session, created } = await this.tabsRepository.openCashSession({
      companyId: validCompanyId,
      openedById: userId,
      openingBalance,
    });

    if (!created) {
      throw new AppError(
        'Já existe um turno de caixa aberto para esta empresa.',
        409,
      );
    }

    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: session.id,
      tableId: null,
      tabType: 'COUNTER',
      timestamp: new Date().toISOString(),
    });

    return this.formatCashSession(session, []);
  }

  async createCashMovement(
    companyId: string | null,
    userId: string,
    data: CreateCashMovementInput,
  ): Promise<CashSessionResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const activeSession =
      await this.tabsRepository.findActiveCashSession(validCompanyId);

    if (!activeSession) {
      throw new AppError(
        'Abra um turno de caixa antes de registrar sangria ou suprimento.',
        400,
      );
    }

    const updatedSession = await this.tabsRepository.createCashMovement({
      cashSessionId: activeSession.id,
      createdById: userId,
      type: data.type,
      amount: Number(data.amount.toFixed(2)),
      description: data.description?.trim() || null,
    });

    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: updatedSession.id,
      tableId: null,
      tabType: 'COUNTER',
      timestamp: new Date().toISOString(),
    });

    return this.formatCashSession(updatedSession);
  }

  async closeCashSession(
    companyId: string | null,
    userId: string,
    data: CloseCashSessionInput,
  ): Promise<CashSessionResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const activeSession =
      await this.tabsRepository.findActiveCashSession(validCompanyId);

    if (!activeSession) {
      throw new AppError(
        'Não há nenhum turno de caixa aberto no momento.',
        404,
      );
    }

    const closingBalance =
      data.closingBalance !== undefined && data.closingBalance !== null
        ? Number(data.closingBalance.toFixed(2))
        : null;

    const closedSession = await this.tabsRepository.closeCashSession({
      cashSessionId: activeSession.id,
      closedById: userId,
      closingBalance,
      closingNotes: data.closingNotes?.trim() || null,
    });

    emitToCompany(validCompanyId, 'tabs:updated', {
      action: 'CLOSED',
      tabId: closedSession.id,
      tableId: null,
      tabType: 'COUNTER',
      timestamp: new Date().toISOString(),
    });

    return this.formatCashSession(closedSession);
  }

  async getCashierSummary(
    companyId: string | null,
    scope: CashierSummaryScope = 'day',
  ): Promise<CashierSummaryResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const { start: dayStart, end: dayEnd } = getDayBoundsInTimeZone(
      new Date(),
      env.APP_TIMEZONE,
    );

    const activeSession =
      await this.tabsRepository.findActiveCashSession(validCompanyId);

    let closedTabs: ClosedTabWithPayments[] = [];
    let activeSessionResponse: CashSessionResponse | null = null;

    if (scope === 'shift' && activeSession) {
      const shiftEnd = new Date(Date.now() + 60000);
      closedTabs = await this.tabsRepository.findClosedBetween(
        validCompanyId,
        activeSession.openedAt,
        shiftEnd,
      );
      activeSessionResponse = await this.formatCashSession(
        activeSession,
        closedTabs,
      );
    } else if (scope === 'shift' && !activeSession) {
      closedTabs = [];
      activeSessionResponse = null;
    } else {
      closedTabs = await this.tabsRepository.findClosedBetween(
        validCompanyId,
        dayStart,
        dayEnd,
      );
      if (activeSession) {
        activeSessionResponse = await this.formatCashSession(activeSession);
      }
    }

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
        customerPhone: tab.customerPhone,
        closedAt: tab.closedAt,
        closedByName: tab.closedBy ? tab.closedBy.name : null,
        subtotal: Number(tab.subtotal),
        serviceFee: Number(tab.serviceFee),
        discount: Number(tab.discount),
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
      date: (scope === 'shift' && activeSession
        ? activeSession.openedAt
        : dayStart
      ).toISOString(),
      scope,
      totalReceived:
        (totalsInCents.PIX + totalsInCents.CARD + totalsInCents.CASH) / 100,
      closedTabsCount: formattedTabs.length,
      totalsByMethod,
      closedTabs: formattedTabs,
      activeSession: activeSessionResponse,
    };
  }
}
