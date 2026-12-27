import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PlanDto, SaasPlan } from '@pos/shared';
import { AdminGuard } from '../../../../common/guards/admin.guard';
import { RegisterUseCase } from '../../../auth/application/use-cases/register.use-case';
import { RegisterDto } from '../../../auth/application/dto/register.dto';
import { ListTenantsUseCase } from '../../application/use-cases/list-tenants.use-case';
import { ToggleTenantActiveUseCase } from '../../application/use-cases/toggle-tenant-active.use-case';
import { UpdateTenantPlanUseCase } from '../../application/use-cases/update-tenant-plan.use-case';
import { UpdateTenantModulesUseCase } from '../../application/use-cases/update-tenant-modules.use-case';
import { ListPlansUseCase } from '../../application/use-cases/list-plans.use-case';
import { UpdatePlanLimitsUseCase } from '../../application/use-cases/update-plan-limits.use-case';
import { ResetUserPasswordAdminUseCase } from '../../application/use-cases/reset-user-password-admin.use-case';
import { GetTenantHealthUseCase } from '../../application/use-cases/get-tenant-health.use-case';
import { UpdatePlanDto } from '../../application/dto/update-plan.dto';
import { UpdateModulesDto } from '../../application/dto/update-modules.dto';
import { UpdatePlanLimitsDto } from '../../application/dto/update-plan-limits.dto';
import { UpdateOwnerDto } from '../../application/dto/update-owner.dto';
import { DeleteTenantDto, ResetTenantDto } from '../../application/dto/tenant-data.dto';
import { UpdateOwnerUseCase } from '../../application/use-cases/update-owner.use-case';
import { GetTenantDataUseCase } from '../../application/use-cases/get-tenant-data.use-case';
import { ResetTenantUseCase } from '../../application/use-cases/reset-tenant.use-case';
import { DeleteTenantUseCase } from '../../application/use-cases/delete-tenant.use-case';
import { ListDeletedTenantsUseCase } from '../../application/use-cases/list-deleted-tenants.use-case';
import { ResetUserPasswordDto } from '../../application/dto/reset-user-password.dto';
import {
  LogBillingMessageDto, RegisterTenantPaymentDto, UpdateTenantBillingDto,
} from '../../application/dto/update-tenant-billing.dto';
import { LogBillingMessageUseCase } from '../../application/use-cases/log-billing-message.use-case';
import { GetBillingHistoryUseCase } from '../../application/use-cases/get-billing-history.use-case';
import { ListBillingUseCase } from '../../application/use-cases/list-billing.use-case';
import { UpdateTenantBillingUseCase } from '../../application/use-cases/update-tenant-billing.use-case';
import { ListTenantPaymentsUseCase } from '../../application/use-cases/list-tenant-payments.use-case';
import { RegisterTenantPaymentUseCase } from '../../application/use-cases/register-tenant-payment.use-case';
import { DeleteTenantPaymentUseCase } from '../../application/use-cases/delete-tenant-payment.use-case';

@Controller('admin')
@UseGuards(AdminGuard)
@Throttle({ global: { ttl: 60000, limit: 10 } })
export class AdminController {
  private readonly logger = new Logger(AdminController.name);

  constructor(
    private readonly listTenantsUseCase: ListTenantsUseCase,
    private readonly toggleTenantActiveUseCase: ToggleTenantActiveUseCase,
    private readonly updateTenantPlanUseCase: UpdateTenantPlanUseCase,
    private readonly updateTenantModulesUseCase: UpdateTenantModulesUseCase,
    private readonly listPlansUseCase: ListPlansUseCase,
    private readonly updatePlanLimitsUseCase: UpdatePlanLimitsUseCase,
    private readonly registerUseCase: RegisterUseCase,
    private readonly resetUserPasswordAdminUseCase: ResetUserPasswordAdminUseCase,
    private readonly updateOwnerUseCase: UpdateOwnerUseCase,
    private readonly getTenantDataUseCase: GetTenantDataUseCase,
    private readonly resetTenantUseCase: ResetTenantUseCase,
    private readonly deleteTenantUseCase: DeleteTenantUseCase,
    private readonly listDeletedTenantsUseCase: ListDeletedTenantsUseCase,
    private readonly getTenantHealthUseCase: GetTenantHealthUseCase,
    private readonly listBillingUseCase: ListBillingUseCase,
    private readonly updateTenantBillingUseCase: UpdateTenantBillingUseCase,
    private readonly listTenantPaymentsUseCase: ListTenantPaymentsUseCase,
    private readonly registerTenantPaymentUseCase: RegisterTenantPaymentUseCase,
    private readonly deleteTenantPaymentUseCase: DeleteTenantPaymentUseCase,
    private readonly logBillingMessageUseCase: LogBillingMessageUseCase,
    private readonly getBillingHistoryUseCase: GetBillingHistoryUseCase,
  ) {}

  @Get('ping')
  ping() {
    return { ok: true };
  }

  // ── Tenants ────────────────────────────────────────────────

  @Get('tenants')
  listTenants() {
    return this.listTenantsUseCase.execute();
  }

  @Post('tenants')
  createTenant(@Body() dto: RegisterDto) {
    return this.registerUseCase.execute(dto, true);
  }

  /** Semáforo del checklist de alta: ver docs/onboarding-cliente.md. */
  @Get('tenants/:id/health')
  getTenantHealth(@Param('id', ParseUUIDPipe) id: string) {
    return this.getTenantHealthUseCase.execute(id);
  }

  @Patch('tenants/:id/toggle')
  async toggleTenant(@Param('id', ParseUUIDPipe) id: string) {
    const result = await this.toggleTenantActiveUseCase.execute(id);
    this.logger.log(`toggleTenant tenantId=${id} isActive=${result.isActive}`);
    return result;
  }

  @Patch('tenants/:id/plan')
  async updateTenantPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlanDto,
  ) {
    const { tenant, excess } = await this.updateTenantPlanUseCase.execute(id, dto.plan);
    this.logger.log(
      `updateTenantPlan tenantId=${id} plan=${dto.plan}` +
      (excess.length ? ` excess=${JSON.stringify(excess)}` : ''),
    );
    // El tenant se devuelve plano por compatibilidad con /admin; `excess` viaja
    // al lado para que la UI avise del downgrade sin romper el shape anterior.
    return { ...tenant, excess };
  }

  @Patch('tenants/:id/modules')
  async updateModules(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateModulesDto,
  ) {
    const result = await this.updateTenantModulesUseCase.execute(id, dto);
    this.logger.log(`updateModules tenantId=${id} ${JSON.stringify(dto)}`);
    return result;
  }

  // ── Reiniciar y eliminar ───────────────────────────────────

  /** Se pide cada vez que se abre la pestaña Datos: más holgado que el resto del panel. */
  @Get('tenants/:id/data')
  @Throttle({ global: { ttl: 60000, limit: 40 } })
  getTenantData(@Param('id', ParseUUIDPipe) id: string) {
    return this.getTenantDataUseCase.execute(id);
  }

  @Post('tenants/:id/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetTenant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResetTenantDto) {
    await this.resetTenantUseCase.execute(id, dto);
    this.logger.warn(`resetTenant tenantId=${id} customers=${dto.customers}`);
  }

  /** POST y no DELETE: lleva el nombre escrito como confirmación, y un proxy puede descartar el cuerpo de un DELETE. */
  @Post('tenants/:id/delete')
  @HttpCode(HttpStatus.OK)
  async deleteTenant(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DeleteTenantDto) {
    const result = await this.deleteTenantUseCase.execute(id, dto);
    this.logger.warn(`deleteTenant tenantId=${id} photosDeleted=${result.photosDeleted}`);
    return result;
  }

  @Get('deleted-tenants')
  listDeletedTenants() {
    return this.listDeletedTenantsUseCase.execute();
  }

  // ── Cobros (mensualidad de YankoSoft) ───────────────────────

  @Get('billing')
  listBilling() {
    return this.listBillingUseCase.execute();
  }

  @Put('tenants/:id/billing')
  updateTenantBilling(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantBillingDto,
  ) {
    return this.updateTenantBillingUseCase.execute(id, dto);
  }

  @Get('tenants/:id/billing-history')
  getBillingHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.getBillingHistoryUseCase.execute(id);
  }

  @Post('tenants/:id/billing-messages')
  logBillingMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LogBillingMessageDto,
  ) {
    return this.logBillingMessageUseCase.execute(id, dto);
  }

  @Get('tenants/:id/payments')
  listTenantPayments(@Param('id', ParseUUIDPipe) id: string) {
    return this.listTenantPaymentsUseCase.execute(id);
  }

  @Post('tenants/:id/payments')
  async registerTenantPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegisterTenantPaymentDto,
  ) {
    const result = await this.registerTenantPaymentUseCase.execute(id, dto);
    this.logger.log(
      `registerTenantPayment tenantId=${id} period=${dto.periodYear}-${dto.periodMonth} ` +
      `amountBs=${dto.amountBs} reactivated=${result.reactivated}`,
    );
    return result;
  }

  @Delete('tenants/:id/payments/:paymentId')
  async deleteTenantPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
  ) {
    const result = await this.deleteTenantPaymentUseCase.execute(id, paymentId);
    this.logger.log(`deleteTenantPayment tenantId=${id} paymentId=${paymentId}`);
    return result;
  }

  // ── Users ──────────────────────────────────────────────────

  @Patch('users/:id/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  resetUserPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetUserPasswordDto,
  ) {
    return this.resetUserPasswordAdminUseCase.execute(id, dto);
  }

  @Patch('users/:id')
  async updateOwner(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOwnerDto,
  ) {
    const result = await this.updateOwnerUseCase.execute(id, dto);
    this.logger.log(`updateOwner userId=${id}`);
    return result;
  }

  // ── Plans ──────────────────────────────────────────────────

  @Get('plans')
  listPlans(): Promise<PlanDto[]> {
    return this.listPlansUseCase.execute();
  }

  @Patch('plans/:id')
  updatePlan(
    @Param('id') id: string,
    @Body() dto: UpdatePlanLimitsDto,
  ) {
    return this.updatePlanLimitsUseCase.execute(id as SaasPlan, dto);
  }
}
