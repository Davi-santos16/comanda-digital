import { AppError } from '@/shared/errors/app-error';
import { TabsRepository, TabWithDetails } from './tabs.repository';
import { CloseTabInput, TabResponse } from './tabs.schema';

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

    const updatedTab = await this.tabsRepository.closeAndReleaseTable({
      tabId: tab.id,
      tableId: tab.tableId,
      closedById,
      status: finalStatus,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      paymentMethod:
        finalStatus === 'CLOSED' ? (data.paymentMethod ?? 'CARD') : undefined,
    });

    return this.formatTab(updatedTab);
  }
}
