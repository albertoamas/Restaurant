import { ConflictException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { UserRepositoryPort } from '../../domain/ports/user-repository.port';

/** Los correos se guardan sin espacios y en minúsculas. */
export const NormalizeEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

export const sameEmail = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** El ingreso busca el correo entre todos los negocios: no puede repetirse en ninguno. */
export async function assertEmailFree(users: UserRepositoryPort, email: string): Promise<void> {
  if ((await users.findAllByEmail(email)).length > 0) {
    throw new ConflictException('Ese correo ya lo usa otra cuenta. Usa uno diferente.');
  }
}
