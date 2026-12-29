import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SOCKET_EVENTS } from '@pos/shared';
import { ProductRepositoryPort, PRODUCT_REPOSITORY_PORT } from '../../domain/ports/product-repository.port';
import { CategoryRepositoryPort, CATEGORY_REPOSITORY_PORT } from '../../domain/ports/category-repository.port';
import { OPTION_GROUP_REPOSITORY_PORT, OptionGroupRepositoryPort } from '../../domain/ports/option-group-repository.port';
import { assertOptionGroups } from '../check-option-groups';
import { Product } from '../../domain/entities/product.entity';
import { CreateProductDto } from '../dto/create-product.dto';
import { EventsService } from '../../../events/events.service';
import { TenantRepositoryPort } from '../../../tenant/domain/ports/tenant-repository.port';
import { PlanLimitService } from '../../../plans/application/plan-limit.service';

@Injectable()
export class CreateProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY_PORT)
    private readonly productRepository: ProductRepositoryPort,
    @Inject(CATEGORY_REPOSITORY_PORT)
    private readonly categoryRepository: CategoryRepositoryPort,
    @Inject('TenantRepositoryPort')
    private readonly tenantRepository: TenantRepositoryPort,
    private readonly planLimitService: PlanLimitService,
    @Optional() private readonly eventsService?: EventsService,
    @Optional() @Inject(OPTION_GROUP_REPOSITORY_PORT)
    private readonly optionGroups?: OptionGroupRepositoryPort,
  ) {}

  async execute(tenantId: string, dto: CreateProductDto): Promise<Product> {
    const tenant = await this.tenantRepository.findById(tenantId);
    if (tenant) {
      const plan = await this.planLimitService.getPlan(tenant.plan);
      const count = await this.productRepository.countByTenant(tenantId);
      this.planLimitService.assertWithinLimit('productos', plan, count);
    }

    const category = await this.categoryRepository.findById(dto.categoryId, tenantId);
    if (!category) throw new NotFoundException('Categoría no encontrada');

    await assertOptionGroups(dto.optionGroups, tenantId, this.optionGroups);

    const product = Product.create({
      tenantId,
      categoryId: dto.categoryId,
      name: dto.name,
      price: dto.price,
      imageUrl: dto.imageUrl ?? null,
      optionGroups: dto.optionGroups,
    });

    const saved = await this.productRepository.save(product);
    this.eventsService?.emitToTenant(tenantId, SOCKET_EVENTS.PRODUCT_CREATED, saved);
    return saved;
  }
}
