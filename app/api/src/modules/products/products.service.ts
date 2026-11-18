import { AppError } from '@/shared/errors/app-error';
import {
  ProductsRepository,
  ProductWithCategory,
} from './products.repository';
import {
  CreateProductInput,
  ListProductsQuery,
  ProductResponse,
  UpdateProductInput,
} from './products.schema';

export class ProductsService {
  constructor(private readonly productsRepository = new ProductsRepository()) {}

  private formatProduct(product: ProductWithCategory): ProductResponse {
    return {
      ...product,
      price: Number(product.price),
    };
  }

  async create(data: CreateProductInput): Promise<ProductResponse> {
    const category = await this.productsRepository.findCategoryById(
      data.categoryId,
    );

    if (!category) {
      throw new AppError('Category not found', 404);
    }

    const product = await this.productsRepository.create({
      categoryId: data.categoryId,
      name: data.name,
      description: data.description ?? null,
      price: data.price,
      available: data.available,
    });

    return this.formatProduct(product);
  }

  async list(filters?: ListProductsQuery): Promise<ProductResponse[]> {
    const products = await this.productsRepository.findAll(filters);

    return products.map((product) => this.formatProduct(product));
  }

  async update(id: string, data: UpdateProductInput): Promise<ProductResponse> {
    const existingProduct = await this.productsRepository.findById(id);

    if (!existingProduct) {
      throw new AppError('Product not found', 404);
    }

    if (data.categoryId && data.categoryId !== existingProduct.categoryId) {
      const category = await this.productsRepository.findCategoryById(
        data.categoryId,
      );

      if (!category) {
        throw new AppError('Category not found', 404);
      }
    }

    const updatedProduct = await this.productsRepository.update(id, data);

    return this.formatProduct(updatedProduct);
  }

  async toggleAvailability(
    id: string,
    available?: boolean,
  ): Promise<ProductResponse> {
    const existingProduct = await this.productsRepository.findById(id);

    if (!existingProduct) {
      throw new AppError('Product not found', 404);
    }

    const nextAvailable =
      available !== undefined ? available : !existingProduct.available;

    const updatedProduct = await this.productsRepository.update(id, {
      available: nextAvailable,
    });

    return this.formatProduct(updatedProduct);
  }

  async delete(id: string): Promise<void> {
    const existingProduct = await this.productsRepository.findById(id);

    if (!existingProduct) {
      throw new AppError('Product not found', 404);
    }

    const orderItemsCount = await this.productsRepository.countOrderItems(id);

    if (orderItemsCount > 0) {
      throw new AppError(
        'Cannot delete product with associated orders. Mark it as unavailable instead.',
        400,
      );
    }

    await this.productsRepository.delete(id);
  }
}
