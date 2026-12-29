import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { TenantModule } from '../tenant/tenant.module';
import { PlansModule } from '../plans/plans.module';

// Repository implementations
import { CategoryRepository } from './infrastructure/persistence/category.repository';
import { ProductRepository } from './infrastructure/persistence/product.repository';

import { OptionGroupRepository } from './infrastructure/persistence/option-group.repository';

// Port tokens
import { CATEGORY_REPOSITORY_PORT } from './domain/ports/category-repository.port';
import { PRODUCT_REPOSITORY_PORT } from './domain/ports/product-repository.port';

import { OPTION_GROUP_REPOSITORY_PORT } from './domain/ports/option-group-repository.port';

// Category use cases
import { CreateCategoryUseCase } from './application/use-cases/create-category.use-case';
import { UpdateCategoryUseCase } from './application/use-cases/update-category.use-case';
import { ListCategoriesUseCase } from './application/use-cases/list-categories.use-case';
import { DeleteCategoryUseCase } from './application/use-cases/delete-category.use-case';

// Product use cases
import { CreateProductUseCase } from './application/use-cases/create-product.use-case';
import { UpdateProductUseCase } from './application/use-cases/update-product.use-case';
import { ListProductsUseCase } from './application/use-cases/list-products.use-case';
import { ToggleProductUseCase } from './application/use-cases/toggle-product.use-case';
import { DeleteProductUseCase } from './application/use-cases/delete-product.use-case';

// Option groups
import { ListOptionGroupsUseCase } from './application/use-cases/list-option-groups.use-case';
import { SaveOptionGroupUseCase } from './application/use-cases/save-option-group.use-case';
import { DeleteOptionGroupUseCase } from './application/use-cases/delete-option-group.use-case';

// Controllers
import { OptionGroupController } from './infrastructure/controllers/option-group.controller';
import { CategoryController } from './infrastructure/controllers/category.controller';
import { ProductController } from './infrastructure/controllers/product.controller';

const categoryUseCases = [
  CreateCategoryUseCase,
  UpdateCategoryUseCase,
  ListCategoriesUseCase,
  DeleteCategoryUseCase,
];

const productUseCases = [
  CreateProductUseCase,
  UpdateProductUseCase,
  ListProductsUseCase,
  ToggleProductUseCase,
  DeleteProductUseCase,
];

@Module({
  imports: [EventsModule, TenantModule, PlansModule],
  controllers: [CategoryController, ProductController, OptionGroupController],
  providers: [
    {
      provide: CATEGORY_REPOSITORY_PORT,
      useClass: CategoryRepository,
    },
    {
      provide: PRODUCT_REPOSITORY_PORT,
      useClass: ProductRepository,
    },
    { provide: OPTION_GROUP_REPOSITORY_PORT, useClass: OptionGroupRepository },
    ListOptionGroupsUseCase,
    SaveOptionGroupUseCase,
    DeleteOptionGroupUseCase,
    ...categoryUseCases,
    ...productUseCases,
  ],
  exports: [CATEGORY_REPOSITORY_PORT, PRODUCT_REPOSITORY_PORT, OPTION_GROUP_REPOSITORY_PORT],
})
export class CatalogModule {}
