import { randomUUID } from 'node:crypto';
import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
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

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    return companyId;
  }

  private formatTable(table: TableWithActiveTab): TableResponse {
    const currentTab = table.tabs?.[0];

    return {
      id: table.id,
      number: table.number,
      qrToken: table.qrToken,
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
            itemsCount: currentTab.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            ),
          }
        : null,
    };
  }

  async create(
    companyId: string | null,
    data: CreateTableInput,
  ): Promise<TableResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingTable = await this.tablesRepository.findByNumber(
      data.number,
      validCompanyId,
    );

    if (existingTable) {
      throw new AppError('Já existe uma mesa cadastrada com esse número.', 400);
    }

    const table = await this.tablesRepository.create({
      companyId: validCompanyId,
      number: data.number,
      active: data.active,
    });

    emitToCompany(validCompanyId, 'tables:updated', {
      action: 'CREATED',
      tableId: table.id,
      timestamp: new Date().toISOString(),
    });

    return this.formatTable(table);
  }

  async createBatch(
    companyId: string | null,
    data: BatchCreateTablesInput,
  ): Promise<BatchCreateTablesResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const { startNumber, endNumber } = data;

    if (startNumber > endNumber) {
      throw new AppError(
        'O número inicial deve ser menor ou igual ao número final.',
        400,
      );
    }

    if (endNumber - startNumber + 1 > 100) {
      throw new AppError('Só é possível gerar até 100 mesas por vez.', 400);
    }

    const existingNumbers =
      await this.tablesRepository.findExistingNumbersInRange(
        validCompanyId,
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

    const createdCount = await this.tablesRepository.createManyNumbers(
      validCompanyId,
      numbersToCreate,
    );
    const skippedCount = endNumber - startNumber + 1 - createdCount;

    if (createdCount > 0) {
      emitToCompany(validCompanyId, 'tables:updated', {
        action: 'CREATED',
        timestamp: new Date().toISOString(),
      });
    }

    const allTables = await this.list(validCompanyId);

    return {
      createdCount,
      skippedCount,
      tables: allTables,
    };
  }

  async list(
    companyId: string | null,
    filters?: ListTablesQuery,
  ): Promise<TableResponse[]> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const tables = await this.tablesRepository.findAll(validCompanyId, filters);

    return tables.map((table) => this.formatTable(table));
  }

  async update(
    companyId: string | null,
    id: string,
    data: UpdateTableInput,
  ): Promise<TableResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const existingTable = await this.tablesRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingTable) {
      throw new AppError('Mesa não encontrada.', 404);
    }

    if (data.number && data.number !== existingTable.number) {
      const tableWithSameNumber = await this.tablesRepository.findByNumber(
        data.number,
        validCompanyId,
      );

      if (tableWithSameNumber) {
        throw new AppError(
          'Já existe uma mesa cadastrada com esse número.',
          400,
        );
      }
    }

    if (data.active === false && existingTable.active) {
      const hasOpenTab = await this.tablesRepository.hasOpenTab(id);

      if (hasOpenTab) {
        throw new AppError(
          'Não é possível desativar uma mesa que está com comanda aberta.',
          400,
        );
      }
    }

    const updatedTable = await this.tablesRepository.update(id, data);

    emitToCompany(validCompanyId, 'tables:updated', {
      action: 'UPDATED',
      tableId: updatedTable.id,
      timestamp: new Date().toISOString(),
    });

    return this.formatTable(updatedTable);
  }

  async toggleActive(
    companyId: string | null,
    id: string,
    active?: boolean,
  ): Promise<TableResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const existingTable = await this.tablesRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingTable) {
      throw new AppError('Mesa não encontrada.', 404);
    }

    const nextActive = active !== undefined ? active : !existingTable.active;

    if (!nextActive && existingTable.active) {
      const hasOpenTab = await this.tablesRepository.hasOpenTab(id);

      if (hasOpenTab) {
        throw new AppError(
          'Não é possível desativar uma mesa que está com comanda aberta.',
          400,
        );
      }
    }

    const updatedTable = await this.tablesRepository.update(id, {
      active: nextActive,
    });

    emitToCompany(validCompanyId, 'tables:updated', {
      action: 'UPDATED',
      tableId: updatedTable.id,
      timestamp: new Date().toISOString(),
    });

    return this.formatTable(updatedTable);
  }

  async regenerateQrToken(
    companyId: string | null,
    id: string,
  ): Promise<TableResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const existingTable = await this.tablesRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingTable) {
      throw new AppError('Mesa não encontrada.', 404);
    }

    const updatedTable = await this.tablesRepository.update(id, {
      qrToken: randomUUID(),
      sessionNonce: randomUUID(),
    });

    emitToCompany(validCompanyId, 'tables:updated', {
      action: 'UPDATED',
      tableId: updatedTable.id,
      timestamp: new Date().toISOString(),
    });

    return this.formatTable(updatedTable);
  }

  async delete(companyId: string | null, id: string): Promise<void> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const existingTable = await this.tablesRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingTable) {
      throw new AppError('Mesa não encontrada.', 404);
    }

    const tabsCount = await this.tablesRepository.countTabs(id);

    if (tabsCount > 0) {
      throw new AppError(
        'Não é possível excluir uma mesa que já possui comandas registradas. Desative a mesa caso não vá mais utilizá-la.',
        400,
      );
    }

    await this.tablesRepository.delete(id);

    emitToCompany(validCompanyId, 'tables:updated', {
      action: 'DELETED',
      tableId: id,
      timestamp: new Date().toISOString(),
    });
  }
}
