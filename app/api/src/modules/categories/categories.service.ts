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
      throw new AppError('User is not associated with any company', 403);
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
      throw new AppError('Category with same name already exists', 400);
    }

    return this.categoriesRepository.create({
      companyId: validCompanyId,
      name: data.name,
      sortOrder: data.sortOrder,
      sendToKitchen: data.sendToKitchen,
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
      throw new AppError('Category not found', 404);
    }

    if (data.name && data.name !== category.name) {
      const categoryWithSameName = await this.categoriesRepository.findByName(
        data.name,
        validCompanyId,
      );

      if (categoryWithSameName) {
        throw new AppError('Category with same name already exists', 400);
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
      throw new AppError('Category not found', 404);
    }

    const productsCount = await this.categoriesRepository.countProducts(id);

    if (productsCount > 0) {
      throw new AppError(
        'Cannot delete category with associated products',
        400,
      );
    }

    await this.categoriesRepository.delete(id);
  }
}
