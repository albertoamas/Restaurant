import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@pos/shared';
import { CurrentTenant } from '../../../../common/decorators/tenant.decorator';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../common/guards/roles.guard';
import { SaveOptionGroupDto } from '../../application/dto/save-option-group.dto';
import { DeleteOptionGroupUseCase } from '../../application/use-cases/delete-option-group.use-case';
import { ListOptionGroupsUseCase } from '../../application/use-cases/list-option-groups.use-case';
import { SaveOptionGroupUseCase } from '../../application/use-cases/save-option-group.use-case';

/** Listas de opciones (sabores, salsas). Las lee quien vende; las cambia el dueño. */
@Controller('option-groups')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OptionGroupController {
  constructor(
    private readonly listGroups: ListOptionGroupsUseCase,
    private readonly saveGroup: SaveOptionGroupUseCase,
    private readonly deleteGroup: DeleteOptionGroupUseCase,
  ) {}

  @Get()
  findAll(@CurrentTenant() tenantId: string) {
    return this.listGroups.execute(tenantId);
  }

  @Post()
  @Roles(UserRole.OWNER)
  create(@CurrentTenant() tenantId: string, @Body() dto: SaveOptionGroupDto) {
    return this.saveGroup.execute(tenantId, dto);
  }

  @Put(':id')
  @Roles(UserRole.OWNER)
  update(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() tenantId: string, @Body() dto: SaveOptionGroupDto) {
    return this.saveGroup.execute(tenantId, dto, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.OWNER)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentTenant() tenantId: string) {
    return this.deleteGroup.execute(id, tenantId);
  }
}
