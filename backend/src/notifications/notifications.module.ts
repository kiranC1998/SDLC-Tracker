import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaModule, PrismaService } from '../common/prisma.module';
import { Request } from 'express';
import { User } from '@prisma/client';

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

  // Priority (HIGH/CRITICAL) notifications back the login-blocking modal and
  // carry the app's mutual-consent rule — they can't be silently dismissed,
  // a comment is required, same pattern as bug acknowledge/reject.
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/read')
  async markRead(@Param('id') id: string, @Body() body: { comment?: string }, @Req() req: Request & { user: User }) {
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    if (!notification) throw new BadRequestException('Notification not found');

    if (['HIGH', 'CRITICAL'].includes(notification.priority) && !body.comment) {
      throw new BadRequestException('A comment is required to dismiss a priority notification.');
    }

    if (body.comment) {
      await this.prisma.comment.create({
        data: {
          authorId: req.user.id,
          text: body.comment,
          taskId: notification.refEntityType === 'Task' ? notification.refEntityId : undefined,
          bugId: notification.refEntityType === 'Bug' ? notification.refEntityId : undefined,
        },
      });
    }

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
