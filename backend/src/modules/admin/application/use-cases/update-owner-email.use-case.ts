import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@pos/shared';
import { assertEmailFree, sameEmail } from '../../../auth/application/services/email';
import { UserRepositoryPort } from '../../../auth/domain/ports/user-repository.port';
import { UpdateOwnerEmailDto } from '../dto/update-owner-email.dto';

@Injectable()
export class UpdateOwnerEmailUseCase {
  constructor(
    @Inject('UserRepositoryPort')
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(userId: string, dto: UpdateOwnerEmailDto): Promise<{ email: string }> {
    const user = await this.userRepository.findByIdGlobal(userId);
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (user.role !== UserRole.OWNER) {
      throw new ForbiddenException('El correo de un cajero lo cambia su dueño, en Equipo');
    }
    if (sameEmail(dto.email, user.email)) throw new BadRequestException('Ese ya es el correo del dueño');
    await assertEmailFree(this.userRepository, dto.email);

    const updated = await this.userRepository.updateProfile(user.id, user.tenantId, { email: dto.email });
    return { email: updated.email };
  }
}
