import { BadRequestException, ConflictException, HttpException, NotFoundException } from '@nestjs/common';
import { WipeRefusal } from '../domain/ports/tenant-data.port';

const ERRORS: Record<WipeRefusal, () => HttpException> = {
  NOT_FOUND:    () => new NotFoundException('Negocio no encontrado'),
  WRONG_NAME:   () => new BadRequestException('El nombre no coincide con el del negocio. No se borró nada.'),
  STILL_ACTIVE: () => new ConflictException('Suspende el negocio antes de eliminarlo. No se borró nada.'),
  SHARED_DATA:  () => new ConflictException('Hay datos de otro negocio enlazados a este. No se borró nada para no afectarlo.'),
};

export const wipeError = (refusal: WipeRefusal): HttpException => ERRORS[refusal]();
