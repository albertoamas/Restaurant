import { IsEmail, IsString, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../services/email';

export class ChangeEmailDto {
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MaxLength(128)
  currentPassword: string;
}
