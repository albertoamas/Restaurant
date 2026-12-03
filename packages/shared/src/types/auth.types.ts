import { UserRole } from './enums';

export interface LoginRequest {
  email: string;
  password: string;
  /** "Recordar sesión en este equipo": el token dura 30 días y se renueva con el uso. */
  remember?: boolean;
}

export interface RefreshSessionRequest {
  /** Lo que eligió al entrar: decide cuánto dura el token nuevo. */
  remember: boolean;
}

export interface RefreshSessionResponse {
  accessToken: string;
}

export interface RegisterRequest {
  businessName: string;
  ownerName: string;
  email: string;
  password: string;
  /** Nombre de la primera sucursal. Vacío o ausente -> se crea "Principal". */
  branchName?: string;
}

export interface RegisterResponse {
  message: string;
}

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    tenantId: string;
    tenantName: string;
    tenantLogo: string | null;
    tenantAddress: string | null;
    tenantPhone: string | null;
    tenantSlogan: string | null;
    branchId: string | null;
  };
}

export interface JwtPayload {
  sub: string;
  tenantId: string;
  branchId: string | null;
  role: UserRole;
}
