import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@pos/shared';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../common/guards/roles.guard';
import { ModuleGuard } from '../../../../common/guards/module.guard';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { RequiresModule } from '../../../../common/decorators/module-flags.decorator';
import { CurrentTenant, CurrentUser, JwtPayload } from '../../../../common/decorators/tenant.decorator';
import { CreateRaffleUseCase } from '../../application/use-cases/create-raffle.use-case';
import { ListRafflesUseCase } from '../../application/use-cases/list-raffles.use-case';
import { HasActiveRaffleUseCase } from '../../application/use-cases/has-active-raffle.use-case';
import { GetRaffleUseCase } from '../../application/use-cases/get-raffle.use-case';
import { CloseRaffleUseCase } from '../../application/use-cases/close-raffle.use-case';
import { ReopenRaffleUseCase } from '../../application/use-cases/reopen-raffle.use-case';
import { DeleteRaffleUseCase } from '../../application/use-cases/delete-raffle.use-case';
import { RegisterWinnerUseCase } from '../../application/use-cases/register-winner.use-case';
import { VoidWinnerUseCase } from '../../application/use-cases/void-winner.use-case';
import { SetTicketsPrintedUseCase } from '../../application/use-cases/set-tickets-printed.use-case';
import { UpdateRaffleUseCase } from '../../application/use-cases/update-raffle.use-case';
import { CreateRaffleDto } from '../../application/dto/create-raffle.dto';
import { SetTicketsPrintedDto } from '../../application/dto/set-tickets-printed.dto';
import { UpdateRaffleDto } from '../../application/dto/update-raffle.dto';
import { RegisterWinnerDto } from '../../application/dto/register-winner.dto';
import { VoidWinnerDto } from '../../application/dto/void-winner.dto';

@Controller('raffles')
@UseGuards(JwtAuthGuard, ModuleGuard, RolesGuard)
@RequiresModule('rafflesEnabled')
@Roles(UserRole.OWNER)
export class RaffleController {
  constructor(
    private readonly createRaffle: CreateRaffleUseCase,
    private readonly listRaffles: ListRafflesUseCase,
    private readonly getRaffle: GetRaffleUseCase,
    private readonly closeRaffle: CloseRaffleUseCase,
    private readonly reopenRaffle: ReopenRaffleUseCase,
    private readonly deleteRaffle: DeleteRaffleUseCase,
    private readonly registerWinner: RegisterWinnerUseCase,
    private readonly voidWinner: VoidWinnerUseCase,
    private readonly setTicketsPrinted: SetTicketsPrintedUseCase,
    private readonly updateRaffle: UpdateRaffleUseCase,
    private readonly hasActiveRaffle: HasActiveRaffleUseCase,
  ) {}

  @Post()
  create(@CurrentTenant() tenantId: string, @Body() dto: CreateRaffleDto) {
    return this.createRaffle.execute(tenantId, dto);
  }

  @Get()
  findAll(@CurrentTenant() tenantId: string) {
    return this.listRaffles.execute(tenantId);
  }

  /** Va antes de `:id`. El cajero también lo lee: solo dice si hay un sorteo activo. */
  @Get('active')
  @Roles(UserRole.OWNER, UserRole.CASHIER)
  active(@CurrentTenant() tenantId: string) {
    return this.hasActiveRaffle.execute(tenantId);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.getRaffle.execute(id, tenantId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @Body() dto: UpdateRaffleDto,
  ) {
    return this.updateRaffle.execute(id, tenantId, dto);
  }

  @Patch(':id/close')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.closeRaffle.execute(id, tenantId);
  }

  @Patch(':id/reopen')
  reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.reopenRaffle.execute(id, tenantId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
  ) {
    return this.deleteRaffle.execute(id, tenantId);
  }

  @Post(':id/winners')
  addWinner(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @Body() dto: RegisterWinnerDto,
  ) {
    return this.registerWinner.execute(id, tenantId, dto.ticketNumber);
  }

  @Patch(':id/winners/:winnerId/void')
  voidOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('winnerId', ParseUUIDPipe) winnerId: string,
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: VoidWinnerDto,
  ) {
    return this.voidWinner.execute(id, winnerId, tenantId, user.sub, dto.reason);
  }

  @Patch(':id/tickets/printed')
  @HttpCode(HttpStatus.NO_CONTENT)
  setPrinted(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentTenant() tenantId: string,
    @Body() dto: SetTicketsPrintedDto,
  ) {
    return this.setTicketsPrinted.execute(id, dto.ticketIds, dto.printed, tenantId);
  }
}
