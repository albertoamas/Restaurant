import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateOrderDto } from '../../modules/orders/application/dto/create-order.dto';
import { validationException } from './validation-messages';

function messages(body: unknown): string[] {
  const errors = validateSync(plainToInstance(CreateOrderDto, body) as object, { whitelist: true, forbidNonWhitelisted: true });
  return (validationException(errors).getResponse() as { message: string[] }).message;
}
const item = { productId: '7a1f6a52-6c1e-4a7e-9d55-0f0a5c1f7a11', quantity: 1 };

describe('validationException', () => {
  it('nombra el campo y su límite, también dentro de una lista', () => {
    expect(messages({ type: 'DINE_IN', items: [{ ...item, quantity: 0 }] })).toEqual(['La cantidad: el mínimo es 1']);
    expect(messages({ type: 'DINE_IN', items: [{ ...item, quantity: 1000 }] })).toEqual(['La cantidad: el máximo es 999']);
    expect(messages({ type: 'DINE_IN', items: [] })).toEqual(['La lista de productos: agrega al menos 1']);
  });

  it('no deja pasar ningún mensaje en inglés', () => {
    const all = messages({ type: 'X', items: [{ productId: 'x', quantity: 1.5 }], payments: [{ method: 'X', amount: 'a' }], raro: 1 });
    expect(all.length).toBeGreaterThan(3);
    expect(all.join(' ')).not.toMatch(/must|should|each value|property/);
  });

  it('respeta el mensaje escrito a mano en el DTO', () => {
    const error = { property: 'reason', constraints: { minLength: 'Indica el motivo de la anulación' } };
    expect(validationException([error]).getResponse()).toMatchObject({ message: ['Indica el motivo de la anulación'] });
  });
});
