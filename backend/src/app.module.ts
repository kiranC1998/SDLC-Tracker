import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SprintsModule } from './sprints/sprints.module';
import { TasksModule } from './tasks/tasks.module';
import { EpicsModule } from './epics/epics.module';
import { BugsModule } from './bugs/bugs.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { DeploymentsModule } from './deployments/deployments.module';
import { ExportModule } from './export/export.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './common/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UsersModule,
    SprintsModule,
    EpicsModule,
    TasksModule,
    BugsModule,
    ApprovalsModule,
    DeploymentsModule,
    ExportModule,
    NotificationsModule,
  ],
})
export class AppModule {}
