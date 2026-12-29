import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SOCKET_EVENTS } from '@pos/shared';
import { EventsService } from '../../../events/events.service';
import { OPTION_GROUP_REPOSITORY_PORT, OptionGroupRepositoryPort } from '../../domain/ports/option-group-repository.port';

@Injectable()
export class DeleteOptionGroupUseCase {
  constructor(
    @Inject(OPTION_GROUP_REPOSITORY_PORT)
    private readonly repo: OptionGroupRepositoryPort,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  async execute(id: string, tenantId: string): Promise<void> {
    if (!(await this.repo.delete(id, tenantId))) throw new NotFoundException('Esta lista de opciones ya no existe');
    this.eventsService?.emitToTenant(tenantId, SOCKET_EVENTS.OPTION_GROUPS_CHANGED, { id });
  }
}
