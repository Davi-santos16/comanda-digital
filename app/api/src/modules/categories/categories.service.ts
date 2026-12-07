import { AppError } from '@/shared/errors/app-error';
import { CategoriesRepository } from './categories.repository';
import {
  CategoryResponse,
  CreateCategoryInput,
  UpdateCategoryInput,
} from './categories.schema';

export class CategoriesService {
  constructor(
    private readonly categoriesRepository = new CategoriesRepository(),
  ) {}

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    return companyId;
  }

  async create(
    companyId: string | null,
    data: CreateCategoryInput,
  ): Promise<CategoryResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingCategory = await this.categoriesRepository.findByName(
      data.name,
      validCompanyId,
    );

    if (existingCategory) {
      throw new AppError(
        'Já existe uma categoria cadastrada com esse nome.',
        400,
      );
    }

    return this.categoriesRepository.create({
      companyId: validCompanyId,
      name: data.name,
      sortOrder: data.sortOrder,
      sendToKitchen: data.sendToKitchen,
      showInMenu: data.showInMenu,
      active: data.active,
    });
  }

  async list(
    companyId: string | null,
    onlyActive?: boolean,
  ): Promise<CategoryResponse[]> {
    const validCompanyId = this.ensureCompanyId(companyId);

    return this.categoriesRepository.findAll(validCompanyId, onlyActive);
  }

  async update(
    companyId: string | null,
    id: string,
    data: UpdateCategoryInput,
  ): Promise<CategoryResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const category = await this.categoriesRepository.findById(
      id,
      validCompanyId,
    );

    if (!category) {
      throw new AppError('Categoria não encontrada.', 404);
    }

    if (data.name && data.name !== category.name) {
      const categoryWithSameName = await this.categoriesRepository.findByName(
        data.name,
        validCompanyId,
      );

      if (categoryWithSameName) {
        throw new AppError(
          'Já existe uma categoria cadastrada com esse nome.',
          400,
        );
      }
    }

    return this.categoriesRepository.update(id, data);
  }

  async delete(companyId: string | null, id: string): Promise<void> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const category = await this.categoriesRepository.findById(
      id,
      validCompanyId,
    );

    if (!category) {
      throw new AppError('Categoria não encontrada.', 404);
    }

    const productsCount = await this.categoriesRepository.countProducts(id);

    if (productsCount > 0) {
      throw new AppError(
        'Não é possível excluir uma categoria que possui produtos vinculados. Exclua ou mova os produtos antes.',
        400,
      );
    }

    await this.categoriesRepository.delete(id);
  }
}
