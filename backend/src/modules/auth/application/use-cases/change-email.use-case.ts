import * as bcrypt from 'bcryptjs';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { UserRepositoryPort } from '../../domain/ports/user-repository.port';
import { ChangeEmailDto } from '../dto/change-email.dto';
import { assertEmailFree, sameEmail } from '../services/email';

/** El dueño cambia su propio correo. Pide la contraseña: un celular abierto no basta para quedarse con la cuenta. */
@Injectable()
export class ChangeEmailUseCase {
  constructor(
    @Inject('UserRepositoryPort')
    private readonly userRepository: UserRepositoryPort,
  ) {}

  async execute(userId: string, tenantId: string, dto: ChangeEmailDto): Promise<void> {
    const user = await this.userRepository.findById(userId, tenantId);
    if (!user) throw new NotFoundException('Usuario no encontrado');

    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('La contraseña actual es incorrecta');
    }
    if (sameEmail(dto.email, user.email)) throw new BadRequestException('Ese ya es tu correo');
    await assertEmailFree(this.userRepository, dto.email);

    await this.userRepository.updateProfile(userId, tenantId, { email: dto.email });
  }
}
