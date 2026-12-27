import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@pos/shared';
import { UserRepositoryPort } from '../../domain/ports/user-repository.port';
import { assertEmailFree, sameEmail } from '../services/email';
import { UpdateCashierDto } from '../dto/update-cashier.dto';

@Injectable()
export class UpdateCashierUseCase {
  constructor(
    @Inject('UserRepositoryPort')
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(userId: string, tenantId: string, dto: UpdateCashierDto) {
    if (!dto.name && !dto.email) {
      throw new BadRequestException('Debes proporcionar al menos un campo para actualizar');
    }

    const user = await this.userRepository.findById(userId, tenantId);
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (user.role !== UserRole.CASHIER) {
      throw new ForbiddenException('Solo se pueden editar cajeros');
    }

    const email = dto.email && !sameEmail(dto.email, user.email) ? dto.email : undefined;
    if (email) await assertEmailFree(this.userRepository, email);

    const updated = await this.userRepository.updateProfile(userId, tenantId, {
      name: dto.name,
      email,
    });

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      branchId: updated.branchId,
      isActive: updated.isActive,
    };
  }
}
