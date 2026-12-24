import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OrderStatus, UserRole } from '@pos/shared';
import { JwtAuthGuard } from '../../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../common/guards/roles.guard';
import { Roles } from '../../../../common/decorators/roles.decorator';
import { assertBranchAccess, scopedBranchId } from '../../../../common/utils/branch-scope';
import { ModuleGuard } from '../../../../common/guards/module.guard';
import { RequiresModule } from '../../../../common/decorators/module-flags.decorator';
import {
  CurrentTenant,
  CurrentUser,
  JwtPayload,
} from '../../../../common/decorators/tenant.decorator';
import { OrderState } from '../../domain/ports/order-repository.port';
import { CreateOrderDto } from '../../application/dto/create-order.dto';
import { UpdateOrderStatusDto } from '../../application/dto/update-order-status.dto';
import { RegisterOrderPaymentDto } from '../../application/dto/register-order-payment.dto';
import { CreateOrderUseCase } from '../../application/use-cases/create-order.use-case';
import { GetOrderUseCase } from '../../application/use-cases/get-order.use-case';
import { ListOrdersUseCase } from '../../application/use-cases/list-orders.use-case';
import { UpdateOrderStatusUseCase } from '../../application/use-cases/update-order-status.use-case';
import { RegisterOrderPaymentUseCase } from '../../application/use-cases/register-order-payment.use-case';
import { EditOrderUseCase } from '../../application/use-cases/edit-order.use-case';
import { EditOrderDto } from '../../application/dto/edit-order.dto';
import { ResetOrderSequenceUseCase } from '../../application/use-cases/reset-order-sequence.use-case';
import { AddOrderItemsUseCase } from '../../application/use-cases/add-order-items.use-case';
import { AddOrderItemsDto } from '../../application/dto/add-order-items.dto';

const ORDER_STATES: Record<OrderState, OrderState> = { open: 'open', closed: 'closed' };

@Controller('orders')
@UseGuards(JwtAuthGuard, ModuleGuard)
@RequiresModule('ordersEnabled')
export class OrderController {
  constructor(
    private readonly createOrderUseCase: CreateOrderUseCase,
    private readonly listOrdersUseCase: ListOrdersUseCase,
    private readonly getOrderUseCase: GetOrderUseCase,
    private readonly updateOrderStatusUseCase: UpdateOrderStatusUseCase,
    private readonly registerOrderPaymentUseCase: RegisterOrderPaymentUseCase,
    private readonly editOrderUseCase: EditOrderUseCase,
    private readonly resetOrderSequenceUseCase: ResetOrderSequenceUseCase,
    private readonly addOrderItemsUseCase: AddOrderItemsUseCase,
  ) {}

  @Post()
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') requestKey?: string,
  ) {
    if (requestKey && requestKey.length > 100) throw new BadRequestException('La clave del pedido no es válida');
    const branchId = scopedBranchId(user, dto.branchId);
    if (!branchId) throw new BadRequestException('Selecciona una sucursal primero');
    return this.createOrderUseCase.execute(tenantId, branchId, user.sub, user.role, dto, requestKey || undefined);
  }

  @Get()
  findAll(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Query('date') date?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('status') status?: OrderStatus,
    @Query('branchId') branchId?: string,
    @Query('customerId', new ParseUUIDPipe({ optional: true })) customerId?: string,
    @Query('q') q?: string,
    @Query('page') pageStr?: string,
    @Query('limit') limitStr?: string,
    @Query('state', new ParseEnumPipe(ORDER_STATES, { optional: true })) state?: OrderState,
  ) {
    const effectiveBranchId = scopedBranchId(user, branchId);
    const page  = pageStr  ? Number(pageStr)  : undefined;
    const limit = limitStr ? Number(limitStr) : undefined;
    return this.listOrdersUseCase.execute(tenantId, { date, from, to, status, state, branchId: effectiveBranchId, customerId, q, page, limit });
  }

  @Get(':id')
  findOne(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.getOrderUseCase.execute(id, tenantId).then((order) => {
      assertBranchAccess(user, order.branchId, 'ver');
      return order;
    });
  }

  @Post(':id/payments')
  registerPayments(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegisterOrderPaymentDto,
  ) {
    return this.getOrderUseCase.execute(id, tenantId).then((order) => {
      assertBranchAccess(user, order.branchId, 'cobrar');
      return this.registerOrderPaymentUseCase.execute(tenantId, id, user.role, dto);
    });
  }

  @Post(':id/items')
  addItems(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddOrderItemsDto,
  ) {
    return this.getOrderUseCase.execute(id, tenantId).then((order) => {
      assertBranchAccess(user, order.branchId, 'modificar');
      return this.addOrderItemsUseCase.execute(tenantId, id, user.role, dto);
    });
  }

  @Patch(':id')
  edit(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditOrderDto,
  ) {
    return this.getOrderUseCase.execute(id, tenantId).then(async (order) => {
      assertBranchAccess(user, order.branchId, 'editar');

      if (
        order.status === OrderStatus.DELIVERED &&
        user.role === UserRole.CASHIER
      ) {
        throw new ForbiddenException('Los cajeros no pueden editar pedidos ya entregados');
      }

      return this.editOrderUseCase.execute(id, tenantId, dto);
    });
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.getOrderUseCase.execute(id, tenantId).then(async (order) => {
      assertBranchAccess(user, order.branchId, 'actualizar');

      if (
        dto.status === OrderStatus.CANCELLED &&
        order.status === OrderStatus.DELIVERED &&
        user.role === UserRole.CASHIER
      ) {
        throw new ForbiddenException('Los cajeros no pueden cancelar pedidos ya entregados');
      }

      return this.updateOrderStatusUseCase.execute(id, tenantId, dto.status, { by: user.sub, reason: dto.reason });
    });
  }

  @Post('reset-sequence')
  @HttpCode(200)
  @UseGuards(RolesGuard)
  @Roles(UserRole.OWNER)
  resetSequence(@CurrentTenant() tenantId: string) {
    return this.resetOrderSequenceUseCase.execute(tenantId);
  }
}
