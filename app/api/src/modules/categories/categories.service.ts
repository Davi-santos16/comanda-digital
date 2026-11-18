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

  async create(data: CreateCategoryInput): Promise<CategoryResponse> {
    const existingCategory = await this.categoriesRepository.findByName(
      data.name,
    );

    if (existingCategory) {
      throw new AppError('Category with same name already exists', 400);
    }

    return this.categoriesRepository.create({
      name: data.name,
      sortOrder: data.sortOrder,
      active: data.active,
    });
  }

  async list(onlyActive?: boolean): Promise<CategoryResponse[]> {
    return this.categoriesRepository.findAll(onlyActive);
  }

  async update(
    id: string,
    data: UpdateCategoryInput,
  ): Promise<CategoryResponse> {
    const category = await this.categoriesRepository.findById(id);

    if (!category) {
      throw new AppError('Category not found', 404);
    }

    if (data.name && data.name !== category.name) {
      const categoryWithSameName = await this.categoriesRepository.findByName(
        data.name,
      );

      if (categoryWithSameName) {
        throw new AppError('Category with same name already exists', 400);
      }
    }

    return this.categoriesRepository.update(id, data);
  }

  async delete(id: string): Promise<void> {
    const category = await this.categoriesRepository.findById(id);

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
