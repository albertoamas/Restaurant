import { IsBoolean, IsString, MaxLength } from 'class-validator';

export class DeleteTenantDto {
  /** El nombre del negocio, escrito a mano por el admin. */
  @IsString()
  @MaxLength(255)
  confirmName: string;
}

export class ResetTenantDto extends DeleteTenantDto {
  /** Borrar también los clientes. */
  @IsBoolean()
  customers: boolean;
}
