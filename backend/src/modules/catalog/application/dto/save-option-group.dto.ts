import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export class OptionItemDto {
  /** Falta en las nuevas. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name: string;

  /** Falta si no cambia el precio. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(99999)
  extraPrice?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/** Crear o guardar una lista: llega entera, en el orden en que se muestra. */
export class SaveOptionGroupDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OptionItemDto)
  options: OptionItemDto[];
}
