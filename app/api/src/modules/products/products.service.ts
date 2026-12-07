import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
import type { ValidatedImageFile } from '@/shared/storage/image-validator';
import { imageStorage } from '@/shared/storage/storage.provider';
import {
  ProductAddonUpsertRecord,
  ProductsRepository,
  ProductWithCategory,
} from './products.repository';
import {
  CreateProductInput,
  ListProductsQuery,
  ProductAddonInput,
  ProductResponse,
  UpdateProductInput,
} from './products.schema';

export class ProductsService {
  constructor(private readonly productsRepository = new ProductsRepository()) {}

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    return companyId;
  }

  private normalizeAddons(
    addons?: ProductAddonInput[],
  ): ProductAddonUpsertRecord[] | undefined {
    if (addons === undefined) return undefined;

    return addons.map((addon) => ({
      ...(addon.id ? { id: addon.id } : {}),
      name: addon.name.trim(),
      price: Number(addon.price.toFixed(2)),
      active: addon.active ?? true,
    }));
  }

  private formatProduct(product: ProductWithCategory): ProductResponse {
    return {
      id: product.id,
      categoryId: product.categoryId,
      name: product.name,
      description: product.description,
      price: Number(product.price),
      imageUrl: product.imageUrl,
      available: product.available,
      sendToKitchen: product.sendToKitchen,
      showInMenu: product.showInMenu,
      featured: product.featured,
      sortOrder: product.sortOrder,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      category: product.category,
      addons: product.addons.map((addon) => ({
        id: addon.id,
        productId: addon.productId,
        name: addon.name,
        price: Number(addon.price),
        active: addon.active,
      })),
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
      throw new AppError('Categoria não encontrada.', 404);
    }

    const normalizedAddons = this.normalizeAddons(data.addons);

    const product = await this.productsRepository.create({
      companyId: validCompanyId,
      categoryId: data.categoryId,
      name: data.name.trim(),
      description: data.description ?? null,
      price: data.price,
      available: data.available,
      sendToKitchen: data.sendToKitchen ?? null,
      showInMenu: data.showInMenu,
      featured: data.featured,
      sortOrder: data.sortOrder,
      ...(normalizedAddons && normalizedAddons.length > 0
        ? {
            addons: {
              create: normalizedAddons.map((addon) => ({
                name: addon.name,
                price: addon.price,
                active: addon.active,
              })),
            },
          }
        : {}),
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
      throw new AppError('Produto não encontrado.', 404);
    }

    if (data.categoryId && data.categoryId !== existingProduct.categoryId) {
      const category = await this.productsRepository.findCategoryById(
        data.categoryId,
        validCompanyId,
      );

      if (!category) {
        throw new AppError('Categoria não encontrada.', 404);
      }
    }

    const { addons, ...productFields } = data;
    const normalizedAddons = this.normalizeAddons(addons);

    const updatedProduct = await this.productsRepository.update(
      id,
      productFields,
      normalizedAddons,
    );

    emitToCompany(validCompanyId, 'products:updated', {
      action: 'UPDATED',
      productId: updatedProduct.id,
      available: updatedProduct.available,
      timestamp: new Date().toISOString(),
    });

    return this.formatProduct(updatedProduct);
  }

  async uploadImage(
    companyId: string | null,
    id: string,
    file: ValidatedImageFile,
  ): Promise<ProductResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingProduct = await this.productsRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingProduct) {
      throw new AppError('Produto não encontrado.', 404);
    }

    const uploaded = await imageStorage.uploadImage({
      companyId: validCompanyId,
      folder: 'products',
      buffer: file.buffer,
      mimeType: file.mimeType,
      extension: file.extension,
    });

    try {
      const updatedProduct = await this.productsRepository.update(id, {
        imageUrl: uploaded.url,
        imageKey: uploaded.key,
      });

      if (existingProduct.imageKey && existingProduct.imageKey !== uploaded.key) {
        await imageStorage.deleteImage(existingProduct.imageKey);
      }

      emitToCompany(validCompanyId, 'products:updated', {
        action: 'UPDATED',
        productId: updatedProduct.id,
        available: updatedProduct.available,
        timestamp: new Date().toISOString(),
      });

      return this.formatProduct(updatedProduct);
    } catch (error) {
      await imageStorage.deleteImage(uploaded.key);
      throw error;
    }
  }

  async deleteImage(
    companyId: string | null,
    id: string,
  ): Promise<ProductResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);

    const existingProduct = await this.productsRepository.findById(
      id,
      validCompanyId,
    );

    if (!existingProduct) {
      throw new AppError('Produto não encontrado.', 404);
    }

    const updatedProduct = await this.productsRepository.update(id, {
      imageUrl: null,
      imageKey: null,
    });

    if (existingProduct.imageKey) {
      await imageStorage.deleteImage(existingProduct.imageKey);
    }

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
      throw new AppError('Produto não encontrado.', 404);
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
      throw new AppError('Produto não encontrado.', 404);
    }

    const orderItemsCount = await this.productsRepository.countOrderItems(id);

    if (orderItemsCount > 0) {
      throw new AppError(
        'Não é possível excluir um produto que já foi lançado em pedidos. Marque o produto como esgotado em vez de excluí-lo.',
        400,
      );
    }

    await this.productsRepository.delete(id);

    if (existingProduct.imageKey) {
      await imageStorage.deleteImage(existingProduct.imageKey);
    }

    emitToCompany(validCompanyId, 'products:updated', {
      action: 'DELETED',
      productId: id,
      timestamp: new Date().toISOString(),
    });
  }
}
