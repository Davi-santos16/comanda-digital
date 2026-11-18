import { AppError } from '@/shared/errors/app-error';
import { TablesRepository } from './tables.repository';
import {
  CreateTableInput,
  ListTablesQuery,
  TableResponse,
  UpdateTableInput,
} from './tables.schema';

export class TablesService {
  constructor(private readonly tablesRepository = new TablesRepository()) {}

  async create(data: CreateTableInput): Promise<TableResponse> {
    const existingTable = await this.tablesRepository.findByNumber(data.number);

    if (existingTable) {
      throw new AppError('Table with this number already exists', 400);
    }

    return this.tablesRepository.create({
      number: data.number,
      active: data.active,
    });
  }

  async list(filters?: ListTablesQuery): Promise<TableResponse[]> {
    return this.tablesRepository.findAll(filters);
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

    return this.tablesRepository.update(id, data);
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

    return this.tablesRepository.update(id, {
      active: nextActive,
    });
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
