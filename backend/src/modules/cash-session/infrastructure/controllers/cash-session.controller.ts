import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../common/guards/roles.guard';
import { ModuleGuard } from '../../../../common/guards/module.guard';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { RequiresModule } from '../../../../common/decorators/module-flags.decorator';
import { CurrentTenant, CurrentUser, JwtPayload } from '../../../../common/decorators/tenant.decorator';
import { UserRole } from '@pos/shared';
import { OpenCashSessionDto } from '../../application/dto/open-cash-session.dto';
import { CloseCashSessionDto } from '../../application/dto/close-cash-session.dto';
import { CashHistoryQueryDto } from '../../application/dto/cash-history-query.dto';
import { OpenCashSessionUseCase } from '../../application/use-cases/open-cash-session.use-case';
import { CloseCashSessionUseCase } from '../../application/use-cases/close-cash-session.use-case';
import { GetCurrentSessionUseCase } from '../../application/use-cases/get-current-session.use-case';
import { GetSessionHistoryUseCase } from '../../application/use-cases/get-session-history.use-case';
import { BadRequestException } from '@nestjs/common';
import { scopedBranchId } from '../../../../common/utils/branch-scope';

@Controller('cash-sessions')
@UseGuards(JwtAuthGuard, ModuleGuard)
@RequiresModule('cashEnabled')
export class CashSessionController {
  constructor(
    private readonly openUseCase: OpenCashSessionUseCase,
    private readonly closeUseCase: CloseCashSessionUseCase,
    private readonly getCurrentUseCase: GetCurrentSessionUseCase,
    private readonly getHistoryUseCase: GetSessionHistoryUseCase,
  ) {}

  @Get('current')
  getCurrent(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('branchId') queryBranchId?: string,
  ) {
    const branchId = scopedBranchId(user, queryBranchId);
    if (!branchId) throw new BadRequestException('Selecciona una sucursal primero');
    return this.getCurrentUseCase.execute(tenantId, branchId);
  }

  /** Cierres de la sucursal por páginas; el total viene en X-Total-Count. Solo el dueño: muestran el esperado y la diferencia. */
  @Get('history')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER)
  async getHistory(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Res({ passthrough: true }) res: Response,
    @Query() query: CashHistoryQueryDto,
  ) {
    const branchId = scopedBranchId(user, query.branchId);
    if (!branchId) throw new BadRequestException('Selecciona una sucursal primero');
    const page = await this.getHistoryUseCase.execute(tenantId, branchId, query.limit ?? 20, query.offset ?? 0);
    res.setHeader('X-Total-Count', page.total);
    return page.items;
  }

  @Post('open')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER)
  open(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: OpenCashSessionDto,
    @Query('branchId') queryBranchId?: string,
  ) {
    const branchId = scopedBranchId(user, queryBranchId);
    if (!branchId) throw new BadRequestException('Selecciona una sucursal primero');
    return this.openUseCase.execute(tenantId, branchId, user.sub, dto);
  }

  @Post('close')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER)
  close(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: CloseCashSessionDto,
    @Query('branchId') queryBranchId?: string,
  ) {
    const branchId = scopedBranchId(user, queryBranchId);
    if (!branchId) throw new BadRequestException('Selecciona una sucursal primero');
    return this.closeUseCase.execute(tenantId, branchId, user.sub, dto);
  }
}
