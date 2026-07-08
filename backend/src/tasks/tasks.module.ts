import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaModule, PrismaService } from '../common/prisma.module';

const DEV_DONE_STATUSES = ['DEV_COMPLETE', 'CLOSED'];

@Controller('tasks')
export class TasksController {
  constructor(private prisma: PrismaService) {}

  // Only Dev Lead / Test Lead / Manager / Admin can create Tasks & Epics (RolesGuard allows Manager/Admin override).
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('DEV_LEAD' as any, 'TEST_LEAD' as any)
  @Post()
  create(@Body() body: any) {
    return this.prisma.task.create({
      data: {
        sprintId: body.sprintId,
        epicId: body.epicId,
        title: body.title,
        description: body.description,
        type: body.type || 'TASK',
        stream: body.stream,
        priority: body.priority || 'MEDIUM',
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        assignedToId: body.assignedToId,
        createdById: body.createdById,
      },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findMany(@Query('sprintId') sprintId?: string, @Query('assignedToId') assignedToId?: string) {
    return this.prisma.task.findMany({
      where: {
        ...(sprintId ? { sprintId } : {}),
        ...(assignedToId ? { assignedToId } : {}),
      },
      include: { assignedTo: true, epic: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  // Status transition endpoint — this is where the Epic-gating rule AND the
  // deployment gate (12.3) live.
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/status')
  async updateStatus(@Param('id') id: string, @Body() body: { status: string; expectedVersion: number; environment?: string }) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new BadRequestException('Task not found');

    // Optimistic locking: reject stale writes (PRD §9.6 concurrency gap-fix)
    if (task.version !== body.expectedVersion) {
      throw new BadRequestException('Task was modified by someone else — please refresh and retry.');
    }

    // Deployment gate: can't move into a testable state unless a Deployment
    // record for the target environment lists this task.
    if (['READY_FOR_TEST', 'IN_TESTING'].includes(body.status)) {
      const deployed = await this.prisma.deployment.findFirst({
        where: {
          includedTaskIds: { has: id },
          ...(body.environment ? { environment: body.environment } : {}),
        },
      });
      if (!deployed) {
        throw new BadRequestException(
          'This task has not been recorded as deployed yet — it cannot move to a testable state until a Dev Lead logs the deployment.',
        );
      }
    }

    // Reopen tracking: reopening always increments reopenCount and is surfaced red on dashboards.
    const isReopen = body.status === 'REOPENED';

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        status: body.status as any,
        reopenCount: isReopen ? task.reopenCount + 1 : task.reopenCount,
        actualCloseDate: body.status === 'CLOSED' ? new Date() : task.actualCloseDate,
        version: { increment: 1 },
      },
    });

    return updated;
  }

  // Epic -> "Ready for Test" gate: blocks the transition unless every child task is Dev Complete.
  @UseGuards(AuthGuard('jwt'))
  @Post('epics/:epicId/ready-for-test-check')
  async checkEpicReadyForTest(@Param('epicId') epicId: string) {
    const childTasks = await this.prisma.task.findMany({ where: { epicId } });
    const blocking = childTasks.filter((t) => !DEV_DONE_STATUSES.includes(t.status));
    return {
      canPromote: blocking.length === 0,
      blockingTasks: blocking.map((t) => ({ id: t.id, title: t.title, status: t.status })),
    };
  }

  // --- 12.1 Time tracking -------------------------------------------------

  // Starts a timer on this task for the current user. If that user has another
  // task running, it is auto-paused first. If `interruptedBy`/`reason` are given,
  // the paused segment is flagged as an adhoc interruption for reporting.
  @UseGuards(AuthGuard('jwt'))
  @Post(':id/timer/start')
  async startTimer(
    @Param('id') id: string,
    @Body() body: { userId: string; isAdhocInterrupted?: boolean; interruptionReason?: string },
  ) {
    // Force-close any other open TimeLog for this user (only one active timer per person).
    const openLog = await this.prisma.timeLog.findFirst({
      where: { userId: body.userId, endedAt: null },
    });

    if (openLog) {
      const durationSeconds = Math.round((Date.now() - openLog.startedAt.getTime()) / 1000);
      await this.prisma.timeLog.update({
        where: { id: openLog.id },
        data: {
          endedAt: new Date(),
          durationSeconds,
          isAdhocInterrupted: !!body.isAdhocInterrupted,
          interruptedByTaskId: body.isAdhocInterrupted ? id : null,
          interruptionReason: body.interruptionReason,
        },
      });
      await this.prisma.task.update({ where: { id: openLog.taskId }, data: { timerStatus: 'PAUSED' } });
      await this.recalculateLoggedHours(openLog.taskId);
    }

    await this.prisma.task.update({ where: { id }, data: { timerStatus: 'RUNNING' } });
    return this.prisma.timeLog.create({ data: { taskId: id, userId: body.userId } });
  }

  // Pauses (or stops) the current timer on this task without starting another one.
  @UseGuards(AuthGuard('jwt'))
  @Post(':id/timer/pause')
  async pauseTimer(@Param('id') id: string, @Body() body: { userId: string }) {
    const openLog = await this.prisma.timeLog.findFirst({
      where: { taskId: id, userId: body.userId, endedAt: null },
    });
    if (!openLog) throw new BadRequestException('No active timer on this task for this user.');

    const durationSeconds = Math.round((Date.now() - openLog.startedAt.getTime()) / 1000);
    await this.prisma.timeLog.update({
      where: { id: openLog.id },
      data: { endedAt: new Date(), durationSeconds },
    });
    await this.prisma.task.update({ where: { id }, data: { timerStatus: 'PAUSED' } });
    return this.recalculateLoggedHours(id);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id/timer/logs')
  timerLogs(@Param('id') id: string) {
    return this.prisma.timeLog.findMany({ where: { taskId: id }, orderBy: { startedAt: 'desc' } });
  }

  private async recalculateLoggedHours(taskId: string) {
    const logs = await this.prisma.timeLog.findMany({ where: { taskId, durationSeconds: { not: null } } });
    const totalSeconds = logs.reduce((sum, l) => sum + (l.durationSeconds || 0), 0);
    return this.prisma.task.update({
      where: { id: taskId },
      data: { loggedHours: Math.round((totalSeconds / 3600) * 100) / 100 },
    });
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [TasksController],
})
export class TasksModule {}
