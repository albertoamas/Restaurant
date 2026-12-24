import { ArgumentsHost, BadRequestException, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { HttpExceptionFilter } from './http-exception.filter';

function run(exception: unknown) {
  const json = jest.fn();
  const response = { headersSent: false, status: jest.fn().mockReturnValue({ json }) };
  new HttpExceptionFilter().catch(exception, { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost);
  return json.mock.calls[0][0];
}

describe('HttpExceptionFilter', () => {
  it('deja pasar el mensaje de un caso de uso tal cual', () => {
    expect(run(new NotFoundException('Pedido no encontrado'))).toMatchObject({ statusCode: 404, message: 'Pedido no encontrado', error: 'Not Found' });
    expect(run(new BadRequestException(['Uno', 'Dos']))).toMatchObject({ statusCode: 400, message: ['Uno', 'Dos'] });
  });

  it.each([
    [new UnauthorizedException(), 401, /sesión venció/],
    [new ThrottlerException(), 429, /Demasiadas peticiones/],
    [new NotFoundException('Cannot GET /api/v1/x'), 404, /no existe/],
    [new BadRequestException('Validation failed (uuid is expected)'), 400, /no es válido/],
  ])('traduce los mensajes del framework (%#)', (exception, statusCode, message) => {
    const body = run(exception);
    expect(body.statusCode).toBe(statusCode);
    expect(body.message).toMatch(message);
  });

  it('un error inesperado responde 500 sin filtrar el detalle, que queda en el log', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const body = run(new Error('password authentication failed for user "pos_user"'));
    expect(body).toMatchObject({ statusCode: 500, message: 'Ocurrió un error inesperado. Intenta de nuevo.' });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('password authentication failed'));
    log.mockRestore();
  });

  it('respeta el 4xx de Express (JSON mal formado)', () => {
    expect(run(Object.assign(new SyntaxError('Unexpected token'), { status: 400 }))).toMatchObject({ statusCode: 400, message: 'La petición no es válida' });
  });
});
