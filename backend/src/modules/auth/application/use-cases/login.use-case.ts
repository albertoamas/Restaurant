import { ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User } from '../../domain/entities/user.entity';
import { UserRepositoryPort } from '../../domain/ports/user-repository.port';
import { TenantRepositoryPort } from '../../../tenant/domain/ports/tenant-repository.port';
import { PlanLimitService } from '../../../plans/application/plan-limit.service';
import { LoginDto } from '../dto/login.dto';
import { signSessionToken } from '../services/session-token';

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject('UserRepositoryPort')
    private readonly userRepository: UserRepositoryPort,
    @Inject('TenantRepositoryPort')
    private readonly tenantRepository: TenantRepositoryPort,
    private readonly planLimitService: PlanLimitService,
    private readonly jwtService: JwtService,
  ) {}

  async execute(dto: LoginDto) {
    const user = await this.findAccount(dto);
    if (!user) throw new UnauthorizedException('Correo o contraseña incorrectos');

    const tenant = await this.tenantRepository.findById(user.tenantId);

    if (!tenant?.isActive) {
      throw new ForbiddenException('Tu cuenta está inactiva. Contacta al administrador para activarla.');
    }

    const plan = await this.planLimitService.getPlan(tenant.plan);

    const token = signSessionToken(
      this.jwtService,
      { sub: user.id, tenantId: user.tenantId, branchId: user.branchId, role: user.role },
      dto.remember === true,
    );

    return {
      accessToken: token,
      user: {
        id:         user.id,
        tenantId:   user.tenantId,
        tenantName:    tenant.name,
        tenantAddress: tenant.businessAddress ?? null,
        tenantPhone:   tenant.businessPhone   ?? null,
        tenantSlogan:  tenant.receiptSlogan   ?? null,
        branchId:   user.branchId,
        email:      user.email,
        name:       user.name,
        role:       user.role,
        plan:       tenant.plan,
        planLimits: plan.limits,
        // `tenant.modules` está tipado con TenantModules: un flag nuevo viaja
        // solo, sin que haya que acordarse de agregarlo aquí y en /auth/me.
        modules: {
          ...tenant.modules,
          orderNumberResetPeriod: tenant.orderNumberResetPeriod,
          orderFlow: tenant.orderFlow,
        },
      },
    };
  }

  /** Dos negocios pueden tener el mismo correo de antes: la contraseña dice cuál de las cuentas es. */
  private async findAccount(dto: LoginDto): Promise<User | null> {
    for (const user of await this.userRepository.findAllByEmail(dto.email)) {
      if (user.isActive && await bcrypt.compare(dto.password, user.passwordHash)) return user;
    }
    return null;
  }
}
