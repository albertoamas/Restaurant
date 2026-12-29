import { unlink } from 'fs/promises';
import { join, basename } from 'path';
import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SOCKET_EVENTS } from '@pos/shared';
import { ProductRepositoryPort, PRODUCT_REPOSITORY_PORT } from '../../domain/ports/product-repository.port';
import { CategoryRepositoryPort, CATEGORY_REPOSITORY_PORT } from '../../domain/ports/category-repository.port';
import { OPTION_GROUP_REPOSITORY_PORT, OptionGroupRepositoryPort } from '../../domain/ports/option-group-repository.port';
import { assertOptionGroups } from '../check-option-groups';
import { Product } from '../../domain/entities/product.entity';
import { UpdateProductDto } from '../dto/update-product.dto';
import { EventsService } from '../../../events/events.service';

@Injectable()
export class UpdateProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY_PORT)
    private readonly productRepository: ProductRepositoryPort,
    @Inject(CATEGORY_REPOSITORY_PORT)
    private readonly categoryRepository: CategoryRepositoryPort,
    @Optional() private readonly eventsService?: EventsService,
    @Optional() @Inject(OPTION_GROUP_REPOSITORY_PORT)
    private readonly optionGroups?: OptionGroupRepositoryPort,
  ) {}

  async execute(id: string, tenantId: string, dto: UpdateProductDto): Promise<Product> {
    const product = await this.productRepository.findById(id, tenantId);
    if (!product) {
      throw new NotFoundException('Producto no encontrado');
    }

    if (dto.categoryId !== undefined) {
      const category = await this.categoryRepository.findById(dto.categoryId, tenantId);
      if (!category) {
        throw new NotFoundException('Categoría no encontrada');
      }
    }

    await assertOptionGroups(dto.optionGroups, tenantId, this.optionGroups);

    const oldImageUrl = product.imageUrl;

    product.update({
      categoryId: dto.categoryId,
      name: dto.name,
      price: dto.price,
      imageUrl: dto.imageUrl,
      optionGroups: dto.optionGroups,
    });

    const saved = await this.productRepository.save(product);
    this.eventsService?.emitToTenant(tenantId, SOCKET_EVENTS.PRODUCT_UPDATED, saved);

    if (dto.imageUrl !== undefined && oldImageUrl && dto.imageUrl !== oldImageUrl) {
      unlink(join(process.cwd(), 'uploads', basename(oldImageUrl))).catch(() => {});
    }

    return saved;
  }
}
