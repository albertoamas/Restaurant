import { IsEmail, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../../auth/application/services/email';

export class UpdateOwnerEmailDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(255)
  email: string;
}
