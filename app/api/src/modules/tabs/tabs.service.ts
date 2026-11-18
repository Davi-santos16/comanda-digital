import { AppError } from '@/shared/errors/app-error';
import { TabsRepository, TabWithDetails } from './tabs.repository';
import { TabResponse } from './tabs.schema';

export class TabsService {
  constructor(private readonly tabsRepository = new TabsRepository()) {}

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
    tableId: string,
    openedById: string,
  ): Promise<TabResponse> {
    const table = await this.tabsRepository.findTableById(tableId);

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

  async getById(id: string): Promise<TabResponse> {
    const tab = await this.tabsRepository.findById(id);

    if (!tab) {
      throw new AppError('Tab not found', 404);
    }

    return this.formatTab(tab);
  }

  async requestBill(id: string): Promise<TabResponse> {
    const tab = await this.tabsRepository.findById(id);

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
}
