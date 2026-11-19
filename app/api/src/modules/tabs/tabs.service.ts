import { AppError } from '@/shared/errors/app-error';
import {
  PaymentRecord,
  TabsRepository,
  TabWithDetails,
} from './tabs.repository';
import {
  CashierClosedTab,
  CashierSummaryResponse,
  CloseTabInput,
  TabResponse,
} from './tabs.schema';

export class TabsService {
  constructor(private readonly tabsRepository = new TabsRepository()) {}

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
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
      throw new AppError('Table not found', 404);
    }

    if (!table.active) {
      throw new AppError('Cannot open a tab on an inactive table', 400);
    }

    const activeTab = await this.tabsRepository.findActiveByTableId(tableId);

    if (activeTab) {
      return this.formatTab(activeTab);
    }

    const newTab = await this.tabsRepository.createAndOccupyTable(
      tableId,
      openedById,
    );

    return this.formatTab(newTab);
  }

  async getById(companyId: string | null, id: string): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tab = await this.tabsRepository.findById(id, validCompanyId);

    if (!tab) {
      throw new AppError('Tab not found', 404);
    }

    return this.formatTab(tab);
  }

  async requestBill(
    companyId: string | null,
    id: string,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tab = await this.tabsRepository.findById(id, validCompanyId);

    if (!tab) {
      throw new AppError('Tab not found', 404);
    }

    if (tab.status === 'CLOSED' || tab.status === 'CANCELED') {
      throw new AppError(
        'Cannot request bill for a closed or canceled tab',
        400,
      );
    }

    if (tab.status === 'CLOSING') {
      return this.formatTab(tab);
    }

    const updatedTab = await this.tabsRepository.markAsClosing(
      tab.id,
      tab.tableId,
    );

    return this.formatTab(updatedTab);
  }

  async closeAndReleaseTable(
    companyId: string | null,
    id: string,
    closedById: string,
    data: CloseTabInput,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tab = await this.tabsRepository.findById(id, validCompanyId);

    if (!tab) {
      throw new AppError('Tab not found', 404);
    }

    if (tab.status === 'CLOSED' || tab.status === 'CANCELED') {
      throw new AppError('This tab is already closed or canceled', 400);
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
            'The sum of the payments must be equal to the tab total',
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

    const updatedTab = await this.tabsRepository.closeAndReleaseTable({
      tabId: tab.id,
      tableId: tab.tableId,
      closedById,
      status: finalStatus,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      payments: paymentsToRegister,
    });

    return this.formatTab(updatedTab);
  }

  async cancelItem(
    companyId: string | null,
    tabId: string,
    itemId: string,
  ): Promise<TabResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tab = await this.tabsRepository.findById(tabId, validCompanyId);

    if (!tab) {
      throw new AppError('Tab not found', 404);
    }

    if (tab.status === 'CLOSED' || tab.status === 'CANCELED') {
      throw new AppError('Cannot cancel items of a closed or canceled tab', 400);
    }

    const item = tab.items.find((current) => current.id === itemId);

    if (!item) {
      throw new AppError('Order item not found in this tab', 404);
    }

    if (item.status === 'CANCELED') {
      throw new AppError('Order item is already canceled', 400);
    }

    const updatedTab = await this.tabsRepository.cancelItemAndRecalculate({
      tabId: tab.id,
      itemId: item.id,
      serviceFeeApplied: tab.serviceFeeApplied,
    });

    return this.formatTab(updatedTab);
  }

  async getCashierSummary(
    companyId: string | null,
  ): Promise<CashierSummaryResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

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
        tableNumber: tab.table.number,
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
