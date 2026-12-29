import { IsBoolean, IsInt, IsUUID, Max, Min, ValidateIf } from 'class-validator';

/** Obligatorio: exactamente `choose`. Opcional: hasta `choose`, o sin tope si es null. */
export class ProductOptionGroupDto {
  @IsUUID()
  groupId: string;

  @IsBoolean()
  required: boolean;

  @ValidateIf((link: ProductOptionGroupDto) => link.required || link.choose !== null)
  @IsInt()
  @Min(1)
  @Max(10)
  choose: number | null;
}
