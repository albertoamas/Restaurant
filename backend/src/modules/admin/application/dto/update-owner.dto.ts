import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { UpdateOwnerRequest } from '@pos/shared';
import { NormalizeEmail } from '../../../auth/application/services/email';

export class UpdateOwnerDto implements UpdateOwnerRequest {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @NormalizeEmail()
  @IsEmail()
  @MaxLength(255)
  email: string;

  /** Es el mismo de Cobros. Ausente = no se toca; null = se borra. */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsapp?: string | null;
}
