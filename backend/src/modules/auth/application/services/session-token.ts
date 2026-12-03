import { JwtService } from '@nestjs/jwt';

/**
 * Duración de una sesión con "Recordar sesión en este equipo". Sin recordar, el token usa
 * `JWT_EXPIRATION` (24 h en producción) y además vive en `sessionStorage`: se va al cerrar la app.
 *
 * El frontend la renueva mientras se usa (`POST /auth/refresh`), así que solo se pierde tras
 * 30 días sin abrir la app. Un token largo no deja acceso abierto: cada petición y el socket
 * revisan en la BD que el usuario y el negocio sigan activos (`ActiveSessionService`).
 */
export const REMEMBERED_SESSION_SECONDS = 30 * 24 * 60 * 60;

export interface SessionClaims {
  sub: string;
  tenantId: string;
  branchId: string | null;
  role: string;
}

export function signSessionToken(jwt: JwtService, claims: SessionClaims, remember: boolean): string {
  const payload = { sub: claims.sub, tenantId: claims.tenantId, branchId: claims.branchId, role: claims.role };
  return remember ? jwt.sign(payload, { expiresIn: REMEMBERED_SESSION_SECONDS }) : jwt.sign(payload);
}
