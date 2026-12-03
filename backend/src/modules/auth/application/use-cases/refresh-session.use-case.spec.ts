import { JwtService } from '@nestjs/jwt';
import { mock, MockProxy } from 'jest-mock-extended';
import { RefreshSessionUseCase } from './refresh-session.use-case';
import { REMEMBERED_SESSION_SECONDS } from '../services/session-token';

describe('RefreshSessionUseCase', () => {
  let jwt: MockProxy<JwtService>;
  let useCase: RefreshSessionUseCase;
  // Lo que deja JwtAuthGuard: la sucursal ya viene de la BD, no del token viejo.
  const user = { sub: 'u1', tenantId: 't1', branchId: 'b2', role: 'CASHIER' };

  beforeEach(() => {
    jwt = mock<JwtService>();
    jwt.sign.mockReturnValue('nuevo');
    useCase = new RefreshSessionUseCase(jwt);
  });

  it('una sesión recordada recibe otro token de 30 días', () => {
    expect(useCase.execute(user, true)).toEqual({ accessToken: 'nuevo' });
    expect(jwt.sign).toHaveBeenCalledWith(user, { expiresIn: REMEMBERED_SESSION_SECONDS });
  });

  it('una sesión sin recordar usa la duración configurada', () => {
    useCase.execute(user, false);
    expect(jwt.sign).toHaveBeenCalledWith(user);
  });

  it('firma la sucursal actual y no copia otros campos del usuario', () => {
    useCase.execute({ ...user, extra: 'x' } as typeof user, true);
    expect(jwt.sign.mock.calls[0][0]).toEqual(user);
  });
});
