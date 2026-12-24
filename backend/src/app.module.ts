import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { MetricsModule } from './common/metrics/metrics.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UploadModule } from './modules/upload/upload.module';
import { BranchModule } from './modules/branch/branch.module';
import { CashSessionModule } from './modules/cash-session/cash-session.module';
import { EventsGatewayModule } from './modules/events/events-gateway.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { CustomersModule } from './modules/customers/customers.module';
import { RafflesModule } from './modules/raffles/raffles.module';
import { AdminModule } from './modules/admin/admin.module';
import { PlansModule } from './modules/plans/plans.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Por IP de cliente. Un local entero (varios equipos) sale por una sola IP. Igual que nginx.conf.
    ThrottlerModule.forRoot([{ name: 'global', ttl: 60000, limit: 300 }]),
    MetricsModule,
    PrismaModule,
    AuthModule,
    TenantModule,
    BranchModule,
    CatalogModule,
    OrdersModule,
    ReportsModule,
    UploadModule,
    CashSessionModule,
    EventsGatewayModule,
    ExpensesModule,
    CustomersModule,
    RafflesModule,
    AdminModule,
    PlansModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
