import { Inject, Injectable } from '@nestjs/common';
import { OptionGroup } from '../../domain/entities/option-group.entity';
import { OPTION_GROUP_REPOSITORY_PORT, OptionGroupRepositoryPort } from '../../domain/ports/option-group-repository.port';

@Injectable()
export class ListOptionGroupsUseCase {
  constructor(
    @Inject(OPTION_GROUP_REPOSITORY_PORT)
    private readonly repo: OptionGroupRepositoryPort,
  ) {}

  execute(tenantId: string): Promise<OptionGroup[]> {
    return this.repo.findAllByTenant(tenantId);
  }
}
