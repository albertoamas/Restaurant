import { BadRequestException, Controller, Get, ParseIntPipe, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@pos/shared';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../common/guards/roles.guard';
import { ModuleGuard } from '../../../../common/guards/module.guard';
import { ReportHistoryGuard } from '../../../../common/guards/report-history.guard';
import { RequiresModule } from '../../../../common/decorators/module-flags.decorator';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { CurrentTenant, CurrentUser, JwtPayload } from '../../../../common/decorators/tenant.decorator';
import { GetDailyReportUseCase } from '../../application/use-cases/get-daily-report.use-case';
import { GetReportByRangeUseCase } from '../../application/use-cases/get-report-by-range.use-case';
import { GetTopProductsUseCase } from '../../application/use-cases/get-top-products.use-case';
import { GetTopCustomersUseCase } from '../../application/use-cases/get-top-customers.use-case';
import { GetDailySeriesUseCase } from '../../application/use-cases/get-daily-series.use-case';
import { GetByCashierUseCase } from '../../application/use-cases/get-by-cashier.use-case';
import { GetByBranchUseCase } from '../../application/use-cases/get-by-branch.use-case';
import { GetDailySeriesByBranchUseCase } from '../../application/use-cases/get-daily-series-by-branch.use-case';
import { GetTopCategoriesUseCase } from '../../application/use-cases/get-top-categories.use-case';
import { GetByHourUseCase } from '../../application/use-cases/get-by-hour.use-case';
import { GetCashSessionsReportUseCase } from '../../application/use-cases/get-cash-sessions-report.use-case';
import { GetByDayHourUseCase } from '../../application/use-cases/get-by-day-hour.use-case';
import { scopedBranchId } from '../../../../common/utils/branch-scope';

const DATE_LABEL = { date: 'La fecha', from: 'La fecha inicial', to: 'La fecha final' };

function validateISODate(val: string | undefined, name: keyof typeof DATE_LABEL): void {
  if (val === undefined) return;
  if (isNaN(new Date(val).getTime())) throw new BadRequestException(`${DATE_LABEL[name]} no es válida`);
}

@Controller('reports')
@UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard, ReportHistoryGuard)
@Roles(UserRole.OWNER)
export class ReportController {
  constructor(
    private readonly getDailyReportUseCase: GetDailyReportUseCase,
    private readonly getReportByRangeUseCase: GetReportByRangeUseCase,
    private readonly getTopProductsUseCase: GetTopProductsUseCase,
    private readonly getTopCustomersUseCase: GetTopCustomersUseCase,
    private readonly getDailySeriesUseCase: GetDailySeriesUseCase,
    private readonly getByCashierUseCase: GetByCashierUseCase,
    private readonly getByBranchUseCase: GetByBranchUseCase,
    private readonly getDailySeriesByBranchUseCase: GetDailySeriesByBranchUseCase,
    private readonly getTopCategoriesUseCase: GetTopCategoriesUseCase,
    private readonly getByHourUseCase: GetByHourUseCase,
    private readonly getCashSessionsReportUseCase: GetCashSessionsReportUseCase,
    private readonly getByDayHourUseCase: GetByDayHourUseCase,
  ) {}

  @Get('daily')
  getDailyReport(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(date, 'date');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getDailyReportUseCase.execute(tenantId, effectiveBranchId, date);
  }

  @Get('range')
  @Roles(UserRole.OWNER, UserRole.CASHIER)
  getReportByRange(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = scopedBranchId(user, branchId) ?? null;
    // Un cajero ve su rendición: los pedidos que tomó él, no los de toda la sucursal.
    const createdBy = user.role === UserRole.CASHIER ? user.sub : undefined;
    return this.getReportByRangeUseCase.execute(tenantId, effectiveBranchId, from, to, createdBy);
  }

  @Get('top-products')
  @RequiresModule('advancedReportsEnabled')
  getTopProducts(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
    @Query('categoryId', new ParseUUIDPipe({ optional: true })) categoryId?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getTopProductsUseCase.execute(tenantId, effectiveBranchId, from, to, categoryId, limit);
  }

  @Get('top-customers')
  @RequiresModule('advancedReportsEnabled')
  getTopCustomers(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getTopCustomersUseCase.execute(tenantId, effectiveBranchId, from, to, limit);
  }

  @Get('daily-series')
  getDailySeries(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getDailySeriesUseCase.execute(tenantId, effectiveBranchId, from, to);
  }

  @Get('by-cashier')
  @RequiresModule('advancedReportsEnabled')
  getByCashier(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getByCashierUseCase.execute(tenantId, effectiveBranchId, from, to);
  }

  /**
   * Comparativa entre sucursales. No acepta branchId: siempre devuelve todas.
   *
   * No lleva `advancedReportsEnabled`: la alimenta la pestaña Resumen, que es
   * gratis. Es parte de multi-sucursal — con una sola sucursal devuelve una
   * fila y ya.
   */
  @Get('by-branch')
  getByBranch(
    @CurrentTenant() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    return this.getByBranchUseCase.execute(tenantId, from, to);
  }

  /**
   * Evolución diaria de cada sucursal. Mismo criterio que `by-branch`: sin
   * `branchId` (compara todas) y sin `advancedReportsEnabled` — cualquier
   * negocio con más de una sucursal tiene que poder compararlas.
   */
  @Get('by-branch-daily')
  getDailySeriesByBranch(
    @CurrentTenant() tenantId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    return this.getDailySeriesByBranchUseCase.execute(tenantId, from, to);
  }

  @Get('top-categories')
  @RequiresModule('advancedReportsEnabled')
  getTopCategories(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getTopCategoriesUseCase.execute(tenantId, effectiveBranchId, from, to, limit);
  }

  @Get('by-hour')
  @RequiresModule('advancedReportsEnabled')
  getByHour(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getByHourUseCase.execute(tenantId, effectiveBranchId, from, to);
  }

  @Get('by-day-hour')
  getByDayHour(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getByDayHourUseCase.execute(tenantId, effectiveBranchId, from, to);
  }

  @Get('cash-sessions')
  @RequiresModule('advancedReportsEnabled')
  getCashSessions(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('branchId') branchId?: string,
  ) {
    validateISODate(from, 'from');
    validateISODate(to, 'to');
    const effectiveBranchId = user.branchId ?? branchId ?? null;
    return this.getCashSessionsReportUseCase.execute(tenantId, effectiveBranchId, from, to);
  }
}
