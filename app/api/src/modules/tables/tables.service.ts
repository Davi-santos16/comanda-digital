import { AppError } from '@/shared/errors/app-error';
import { TablesRepository, TableWithActiveTab } from './tables.repository';
import {
  BatchCreateTablesInput,
  BatchCreateTablesResponse,
  CreateTableInput,
  ListTablesQuery,
  TableResponse,
  UpdateTableInput,
} from './tables.schema';

export class TablesService {
  constructor(private readonly tablesRepository = new TablesRepository()) {}

  private formatTable(table: TableWithActiveTab): TableResponse {
    const currentTab = table.tabs?.[0];

    return {
      id: table.id,
      number: table.number,
      status: table.status,
      active: table.active,
      createdAt: table.createdAt,
      updatedAt: table.updatedAt,
      activeTab: currentTab
        ? {
            id: currentTab.id,
            status: currentTab.status === 'CLOSING' ? 'CLOSING' : 'OPEN',
            subtotal: Number(currentTab.subtotal),
            total: Number(currentTab.total),
            openedAt: currentTab.openedAt,
            openedByName: currentTab.openedBy?.name ?? null,
            itemsCount: currentTab._count.items,
          }
        : null,
    };
  }

  async create(data: CreateTableInput): Promise<TableResponse> {
    const existingTable = await this.tablesRepository.findByNumber(data.number);

    if (existingTable) {
      throw new AppError('Table with this number already exists', 400);
    }

    const table = await this.tablesRepository.create({
      number: data.number,
      active: data.active,
    });

    return this.formatTable(table);
  }

  async createBatch(
    data: BatchCreateTablesInput,
  ): Promise<BatchCreateTablesResponse> {
    const { startNumber, endNumber } = data;

    if (startNumber > endNumber) {
      throw new AppError(
        'Start number must be less than or equal to end number',
        400,
      );
    }

    if (endNumber - startNumber + 1 > 100) {
      throw new AppError('Cannot create more than 100 tables at once', 400);
    }

    const existingNumbers =
      await this.tablesRepository.findExistingNumbersInRange(
        startNumber,
        endNumber,
      );
    const existingSet = new Set(existingNumbers);

    const numbersToCreate: number[] = [];
    for (let num = startNumber; num <= endNumber; num += 1) {
      if (!existingSet.has(num)) {
        numbersToCreate.push(num);
      }
    }

    const createdCount =
      await this.tablesRepository.createManyNumbers(numbersToCreate);
    const skippedCount = endNumber - startNumber + 1 - createdCount;

    const allTables = await this.list();

    return {
      createdCount,
      skippedCount,
      tables: allTables,
    };
  }

  async list(filters?: ListTablesQuery): Promise<TableResponse[]> {
    const tables = await this.tablesRepository.findAll(filters);

    return tables.map((table) => this.formatTable(table));
  }

  async update(id: string, data: UpdateTableInput): Promise<TableResponse> {
    const existingTable = await this.tablesRepository.findById(id);

    if (!existingTable) {
      throw new AppError('Table not found', 404);
    }

    if (data.number && data.number !== existingTable.number) {
      const tableWithSameNumber = await this.tablesRepository.findByNumber(
        data.number,
      );

      if (tableWithSameNumber) {
        throw new AppError('Table with this number already exists', 400);
      }
    }

    if (data.active === false && existingTable.active) {
      const hasOpenTab = await this.tablesRepository.hasOpenTab(id);

      if (hasOpenTab) {
        throw new AppError(
          'Cannot deactivate a table while it has an open tab',
          400,
        );
      }
    }

    const updatedTable = await this.tablesRepository.update(id, data);

    return this.formatTable(updatedTable);
  }

  async toggleActive(id: string, active?: boolean): Promise<TableResponse> {
    const existingTable = await this.tablesRepository.findById(id);

    if (!existingTable) {
      throw new AppError('Table not found', 404);
    }

    const nextActive = active !== undefined ? active : !existingTable.active;

    if (!nextActive && existingTable.active) {
      const hasOpenTab = await this.tablesRepository.hasOpenTab(id);

      if (hasOpenTab) {
        throw new AppError(
          'Cannot deactivate a table while it has an open tab',
          400,
        );
      }
    }

    const updatedTable = await this.tablesRepository.update(id, {
      active: nextActive,
    });

    return this.formatTable(updatedTable);
  }

  async delete(id: string): Promise<void> {
    const existingTable = await this.tablesRepository.findById(id);

    if (!existingTable) {
      throw new AppError('Table not found', 404);
    }

    const tabsCount = await this.tablesRepository.countTabs(id);

    if (tabsCount > 0) {
      throw new AppError(
        'Cannot delete table with associated tabs. Deactivate it instead.',
        400,
      );
    }

    await this.tablesRepository.delete(id);
  }
}
