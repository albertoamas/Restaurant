import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { OwnerDto, UserRole } from '@pos/shared';
import { assertEmailFree, sameEmail } from '../../../auth/application/services/email';
import { UserRepositoryPort } from '../../../auth/domain/ports/user-repository.port';
import { BILLING_REPOSITORY_PORT, BillingRepositoryPort } from '../../domain/ports/billing-repository.port';
import { normalizeWhatsapp } from '../../domain/whatsapp';
import { UpdateOwnerDto } from '../dto/update-owner.dto';

@Injectable()
export class UpdateOwnerUseCase {
  constructor(
    @Inject('UserRepositoryPort')
    private readonly userRepository: UserRepositoryPort,
    @Inject(BILLING_REPOSITORY_PORT)
    private readonly billing: BillingRepositoryPort,
  ) {}

  async execute(userId: string, dto: UpdateOwnerDto): Promise<OwnerDto> {
    const user = await this.userRepository.findByIdGlobal(userId);
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (user.role !== UserRole.OWNER) {
      throw new ForbiddenException('Los datos de un cajero los cambia su dueño, en Equipo');
    }

    const whatsapp = dto.whatsapp === undefined ? undefined : normalizeWhatsapp(dto.whatsapp);
    if (whatsapp === 'invalid') {
      throw new BadRequestException('El WhatsApp debe tener 8 dígitos o incluir el código de país, ej. 59171234567');
    }
    const email = sameEmail(dto.email, user.email) ? undefined : dto.email;
    if (email) await assertEmailFree(this.userRepository, email);

    // Crear aquí los datos de cobro empezaría a contarle deuda: eso se decide en Cobros.
    if (whatsapp !== undefined && !(await this.billing.saveWhatsapp(user.tenantId, whatsapp))) {
      throw new ConflictException('Primero configura la mensualidad de este negocio en Cobros');
    }
    const updated = await this.userRepository.updateProfile(user.id, user.tenantId, { name: dto.name, email });
    const config = (await this.billing.findOne(user.tenantId))?.config;
    return { name: updated.name, email: updated.email, whatsapp: config?.whatsapp ?? null };
  }
}
