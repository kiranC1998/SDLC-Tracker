import { Body, Controller, Get, Module, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('notifications')
export class NotificationsController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findForUser(@Query('userId') userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Called on login to show blocking modal for priority items (e.g. Bug Ack requests).
  @UseGuards(AuthGuard('jwt'))
  @Get('priority')
  findPriorityUnread(@Query('userId') userId: string) {
    return this.prisma.notification.findMany({
      where: { userId, isRead: false, priority: { in: ['HIGH', 'CRITICAL'] } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/read')
  markRead(@Param('id') id: string) {
    return this.prisma.notification.update({ where: { id }, data: { isRead: true } });
  }

  @UseGuards(AuthGuard('jwt'))
  @Post()
  create(@Body() body: { userId: string; type: string; refEntityType: string; refEntityId: string; message: string; priority?: string }) {
    return this.prisma.notification.create({
      data: {
        userId: body.userId,
        type: body.type,
        refEntityType: body.refEntityType,
        refEntityId: body.refEntityId,
        message: body.message,
        priority: (body.priority as any) || 'MEDIUM',
      },
    });
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [NotificationsController],
})
export class NotificationsModule {}
