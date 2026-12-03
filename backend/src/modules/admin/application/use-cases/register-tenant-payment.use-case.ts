import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { RegisterTenantPaymentRequest, RegisterTenantPaymentResponse } from '@pos/shared';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { billingToday, snapshotOrFail, toBillingDto } from '../billing-view';
import { ToggleTenantActiveUseCase } from './toggle-tenant-active.use-case';

@Injectable()
export class RegisterTenantPaymentUseCase {
  constructor(
    @Inject(BILLING_REPOSITORY_PORT) private readonly repo: BillingRepositoryPort,
    private readonly toggleActive: ToggleTenantActiveUseCase,
  ) {}

  async execute(tenantId: string, input: RegisterTenantPaymentRequest): Promise<RegisterTenantPaymentResponse> {
    const before = await snapshotOrFail(this.repo, tenantId);
    if (!before.config) {
      throw new BadRequestException('Configura primero los datos de cobro de este negocio');
    }

    const payment = await this.repo.createPayment({
      tenantId,
      periodYear:  input.periodYear,
      periodMonth: input.periodMonth,
      amountBs:    input.amountBs,
      note:        input.note?.trim() || null,
    });
    if (!payment) throw new ConflictException('Ese mes ya tiene un pago registrado');

    // El pago ya quedó guardado: reactivar va después y por el mismo camino que el botón de
    // la ficha, que devuelve el acceso al instante (limpia la caché de sesión).
    const reactivated = !!input.reactivate && !before.isActive;
    if (reactivated) await this.toggleActive.execute(tenantId);

    const billing = toBillingDto(await snapshotOrFail(this.repo, tenantId), billingToday());
    return { billing, payment, reactivated };
  }
}
