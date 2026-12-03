import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { BILLING_MESSAGE_TYPES, BillingMessageType, LogBillingMessageRequest, UpdateTenantBillingRequest } from '@pos/shared';

export class UpdateTenantBillingDto implements UpdateTenantBillingRequest {
  @ValidateIf((o) => o.contactName !== null)
  @IsString()
  @MaxLength(100)
  contactName: string | null;

  /** Se normaliza en el caso de uso: se aceptan espacios, guiones y el "+". */
  @ValidateIf((o) => o.whatsapp !== null)
  @IsString()
  @MaxLength(30)
  whatsapp: string | null;

  @ValidateIf((o) => o.customAmountBs !== null)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999)
  customAmountBs: number | null;

  @IsInt()
  @Min(1)
  @Max(31)
  dueDay: number;

  @IsInt()
  @Min(2020)
  @Max(2100)
  startYear: number;

  @IsInt()
  @Min(1)
  @Max(12)
  startMonth: number;
}

export class RegisterTenantPaymentDto {
  @IsInt()
  @Min(2020)
  @Max(2100)
  periodYear: number;

  @IsInt()
  @Min(1)
  @Max(12)
  periodMonth: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99999999)
  amountBs: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;

  @IsOptional()
  @IsBoolean()
  reactivate?: boolean;
}

export class LogBillingMessageDto implements LogBillingMessageRequest {
  @IsIn(BILLING_MESSAGE_TYPES)
  type: BillingMessageType;

  @IsOptional()
  @IsInt()
  @Min(2020)
  @Max(2100)
  periodYear?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  periodMonth?: number;
}
