import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RefreshSessionResponse } from '@pos/shared';
import { SessionClaims, signSessionToken } from '../services/session-token';

/**
 * Entrega un token nuevo para una sesión que sigue viva. `JwtAuthGuard` ya validó el token
 * actual y que el usuario y el negocio sigan activos; la sucursal viene de la BD, no del token.
 */
@Injectable()
export class RefreshSessionUseCase {
  constructor(private readonly jwtService: JwtService) {}

  execute(user: SessionClaims, remember: boolean): RefreshSessionResponse {
    return { accessToken: signSessionToken(this.jwtService, user, remember) };
  }
}
