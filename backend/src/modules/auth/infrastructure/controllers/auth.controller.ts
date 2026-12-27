import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@pos/shared';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../common/guards/roles.guard';
import { ModuleGuard } from '../../../../common/guards/module.guard';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { RequiresModule } from '../../../../common/decorators/module-flags.decorator';
import { CurrentTenant, CurrentUser, JwtPayload } from '../../../../common/decorators/tenant.decorator';
import { LoginDto } from '../../application/dto/login.dto';
import { RefreshSessionDto } from '../../application/dto/refresh-session.dto';
import { RefreshSessionUseCase } from '../../application/use-cases/refresh-session.use-case';
import { CreateCashierDto } from '../../application/dto/create-cashier.dto';
import { ChangePasswordDto } from '../../application/dto/change-password.dto';
import { ChangeEmailDto } from '../../application/dto/change-email.dto';
import { GetProfileUseCase } from '../../application/use-cases/get-profile.use-case';
import { LoginUseCase } from '../../application/use-cases/login.use-case';
import { CreateCashierUseCase } from '../../application/use-cases/create-cashier.use-case';
import { ListUsersUseCase } from '../../application/use-cases/list-users.use-case';
import { ToggleUserUseCase } from '../../application/use-cases/toggle-user.use-case';
import { ChangePasswordUseCase } from '../../application/use-cases/change-password.use-case';
import { ChangeEmailUseCase } from '../../application/use-cases/change-email.use-case';
import { UpdateUserBranchUseCase } from '../../application/use-cases/update-user-branch.use-case';
import { UpdateCashierUseCase } from '../../application/use-cases/update-cashier.use-case';
import { ResetCashierPasswordUseCase } from '../../application/use-cases/reset-cashier-password.use-case';
import { UpdateCashierDto } from '../../application/dto/update-cashier.dto';
import { ResetCashierPasswordDto } from '../../application/dto/reset-cashier-password.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly getProfileUseCase: GetProfileUseCase,
    private readonly createCashierUseCase: CreateCashierUseCase,
    private readonly listUsersUseCase: ListUsersUseCase,
    private readonly toggleUserUseCase: ToggleUserUseCase,
    private readonly changePasswordUseCase: ChangePasswordUseCase,
    private readonly changeEmailUseCase: ChangeEmailUseCase,
    private readonly updateUserBranchUseCase: UpdateUserBranchUseCase,
    private readonly updateCashierUseCase: UpdateCashierUseCase,
    private readonly resetCashierPasswordUseCase: ResetCashierPasswordUseCase,
  ) {}

  @Post('login')
  // La clave es el nombre del limitador de AppModule ('global'); otra clave se ignora.
  @Throttle({ global: { ttl: 60000, limit: 10 } })
  login(@Body() dto: LoginDto) {
    return this.loginUseCase.execute(dto);
  }

  /** Renueva el token mientras la app se usa: una sesión recordada solo vence tras 30 días sin abrirla. */
  @Post('refresh')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  refresh(@CurrentUser() user: JwtPayload, @Body() dto: RefreshSessionDto) {
    return this.refreshSessionUseCase.execute(user, dto.remember);
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  getProfile(@Request() req: { user: { sub: string; tenantId: string } }) {
    return this.getProfileUseCase.execute(req.user.sub, req.user.tenantId);
  }

  // ── Perfil propio (cualquier usuario autenticado) ─────────────

  @Patch('me/password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ global: { ttl: 60000, limit: 5 } })
  changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.changePasswordUseCase.execute(user.sub, user.tenantId, dto);
  }

  /** Solo el dueño: el correo de un cajero lo cambia su dueño (`PATCH users/:id`). */
  @Patch('me/email')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ global: { ttl: 60000, limit: 5 } })
  changeEmail(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangeEmailDto,
  ) {
    return this.changeEmailUseCase.execute(user.sub, user.tenantId, dto);
  }

  // ── Gestión de usuarios (solo OWNER) ─────────────────────────

  @Get('users')
  @UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
  @RequiresModule('teamEnabled')
  @Roles(UserRole.OWNER)
  listUsers(@CurrentTenant() tenantId: string) {
    return this.listUsersUseCase.execute(tenantId);
  }

  @Post('users')
  @UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
  @RequiresModule('teamEnabled')
  @Roles(UserRole.OWNER)
  createCashier(
    @CurrentTenant() tenantId: string,
    @Body() dto: CreateCashierDto,
  ) {
    return this.createCashierUseCase.execute(tenantId, dto);
  }

  @Patch('users/:id/branch')
  @UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
  @RequiresModule('teamEnabled')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  updateUserBranch(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @Body('branchId') branchId: string | null,
  ) {
    return this.updateUserBranchUseCase.execute(id, tenantId, branchId ?? null);
  }

  @Patch('users/:id/toggle')
  @UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
  @RequiresModule('teamEnabled')
  @Roles(UserRole.OWNER)
  toggleUser(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.toggleUserUseCase.execute(id, tenantId, user.sub);
  }

  @Patch('users/:id')
  @UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
  @RequiresModule('teamEnabled')
  @Roles(UserRole.OWNER)
  updateCashier(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @Body() dto: UpdateCashierDto,
  ) {
    return this.updateCashierUseCase.execute(id, tenantId, dto);
  }

  @Patch('users/:id/password')
  @UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
  @RequiresModule('teamEnabled')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  resetCashierPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @Body() dto: ResetCashierPasswordDto,
  ) {
    return this.resetCashierPasswordUseCase.execute(id, tenantId, dto);
  }
}
