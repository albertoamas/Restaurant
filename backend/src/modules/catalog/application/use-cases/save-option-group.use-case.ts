import { BadRequestException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SOCKET_EVENTS } from '@pos/shared';
import { EventsService } from '../../../events/events.service';
import { OptionGroup } from '../../domain/entities/option-group.entity';
import { OPTION_GROUP_REPOSITORY_PORT, OptionGroupRepositoryPort } from '../../domain/ports/option-group-repository.port';
import { SaveOptionGroupDto } from '../dto/save-option-group.dto';

@Injectable()
export class SaveOptionGroupUseCase {
  constructor(
    @Inject(OPTION_GROUP_REPOSITORY_PORT)
    private readonly repo: OptionGroupRepositoryPort,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  /** Sin `id` la crea. */
  async execute(tenantId: string, dto: SaveOptionGroupDto, id?: string): Promise<OptionGroup> {
    const repeated = OptionGroup.repeatedName(dto.options);
    if (repeated) throw new BadRequestException(`"${repeated}" está repetida en la lista`);

    const saved = id ? await this.update(id, tenantId, dto) : await this.repo.create(OptionGroup.create(tenantId, dto.name, dto.options));
    if (!saved) throw new NotFoundException('Esta lista de opciones ya no existe');
    this.eventsService?.emitToTenant(tenantId, SOCKET_EVENTS.OPTION_GROUPS_CHANGED, { id: saved.id });
    return saved;
  }

  private async update(id: string, tenantId: string, dto: SaveOptionGroupDto): Promise<OptionGroup | null> {
    const group = await this.repo.findById(id, tenantId);
    if (!group) return null;
    group.name = dto.name;
    group.replaceOptions(dto.options);
    return this.repo.update(group);
  }
}
