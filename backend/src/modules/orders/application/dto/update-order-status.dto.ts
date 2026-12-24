import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { OrderStatus } from '@pos/shared';

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status: OrderStatus;

  /** Motivo de la anulación. Opcional aquí: una app instalada sin actualizar todavía no lo manda. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
