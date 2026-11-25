import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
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

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
    }

    return companyId;
  }

  private formatProduct(product: ProductWithCategory): ProductResponse {
    return {
      ...product,
      price: Number(product.price),
    };
  }

  async create(
    companyId: string | null,
    data: CreateProductInput,
  ): Promise<ProductResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const category = await this.productsRepository.findCategoryById(
      data.categoryId,
      validCompanyId,
    );

    if (!category) {
      throw new AppError('Category not found', 404);
    }

    const product = await this.productsRepository.create({
      companyId: validCompanyId,
      categoryId: data.categoryId,
      name: data.name,
      description: data.description ?? null,
      price: data.price,
      available: data.available,
      sendToKitchen: data.sendToKitchen ?? null,
    });

    emitToCompany(validCompanyId, 'products:updated', {
      action: 'CREATED',
      productId: product.id,
      available: product.available,
      timestamp: new Date().toISOString(),
    });

    return this.formatProduct(product);
  }

  async list(
    companyId: string | null,
    filters?: ListProductsQuery,
  ): Promise<ProductResponse[]> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const products = await this.productsRepository.findAll(
      validCompanyId,
      filters,
    );

    return products.map((product) => this.formatProduct(product));
  }

  async update(
    companyId: string | null,
    id: string,
    data: UpdateProductInput,
  ): Promise<ProductResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingProduct = await this.productsRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingProduct) {
      throw new AppError('Product not found', 404);
    }

    if (data.categoryId && data.categoryId !== existingProduct.categoryId) {
      const category = await this.productsRepository.findCategoryById(
        data.categoryId,
        validCompanyId,
      );

      if (!category) {
        throw new AppError('Category not found', 404);
      }
    }

    const updatedProduct = await this.productsRepository.update(id, data);

    emitToCompany(validCompanyId, 'products:updated', {
      action: 'UPDATED',
      productId: updatedProduct.id,
      available: updatedProduct.available,
      timestamp: new Date().toISOString(),
    });

    return this.formatProduct(updatedProduct);
  }

  async toggleAvailability(
    companyId: string | null,
    id: string,
    available?: boolean,
  ): Promise<ProductResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingProduct = await this.productsRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingProduct) {
      throw new AppError('Product not found', 404);
    }

    const nextAvailable =
      available !== undefined ? available : !existingProduct.available;

    const updatedProduct = await this.productsRepository.update(id, {
      available: nextAvailable,
    });

    emitToCompany(validCompanyId, 'products:updated', {
      action: 'AVAILABILITY_CHANGED',
      productId: updatedProduct.id,
      available: updatedProduct.available,
      timestamp: new Date().toISOString(),
    });

    return this.formatProduct(updatedProduct);
  }

  async delete(companyId: string | null, id: string): Promise<void> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingProduct = await this.productsRepository.findById(
      id,
      validCompanyId,
    );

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

    emitToCompany(validCompanyId, 'products:updated', {
      action: 'DELETED',
      productId: id,
      timestamp: new Date().toISOString(),
    });
  }
}
