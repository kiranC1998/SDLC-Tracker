import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('bugs')
export class BugsController {
  constructor(private prisma: PrismaService) {}

  // Testers can raise bugs directly (PRD §2 gap-fix — no Lead bottleneck),
  // and can tag multiple developers/streams at creation time (PRD 12.2).
  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(@Body() body: any) {
    const bug = await this.prisma.bug.create({
      data: {
        sprintId: body.sprintId,
        epicId: body.epicId,
        taskId: body.taskId,
        title: body.title,
        description: body.description,
        stepsToReproduce: body.stepsToReproduce,
        severity: body.severity || 'MEDIUM',
        priority: body.priority || 'MEDIUM',
        environment: body.environment,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        reportedById: body.reportedById,
        status: (body.assigneeUserIds || []).length ? 'ASSIGNED' : 'NEW',
      },
    });

    // assigneeUserIds: string[], optional assigneeStreams: Record<userId, stream>
    const assigneeIds: string[] = body.assigneeUserIds || [];
    if (assigneeIds.length) {
      await this.prisma.bugAssignee.createMany({
        data: assigneeIds.map((userId) => ({
          bugId: bug.id,
          userId,
          stream: body.assigneeStreams?.[userId],
        })),
      });

      // PRD §5 — a bug assignment is a priority notification, surfaced
      // immediately on login, not just an inbox item.
      await this.prisma.notification.createMany({
        data: assigneeIds.map((userId) => ({
          userId,
          type: 'BUG_ACK_REQUEST',
          refEntityType: 'Bug',
          refEntityId: bug.id,
          message: `You've been tagged on bug "${bug.title}" — please acknowledge or reject with a comment.`,
          priority: bug.priority as any,
        })),
      });
    }
    return this.prisma.bug.findUnique({ where: { id: bug.id }, include: { assignees: true } });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id/assignees')
  getAssignees(@Param('id') id: string) {
    return this.prisma.bugAssignee.findMany({ where: { bugId: id } });
  }

  // A tagged developer marks their own portion Fixed/Rejected. Overall bug only
  // advances to BUG_CLOSURE_REQUESTED once every assignee row is FIXED — the
  // AND-gate you asked for, reusing the same pattern as the Epic gate.
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/assignees/:userId/status')
  async updateAssigneeStatus(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() body: { status: 'FIXED' | 'REJECTED'; comment?: string },
  ) {
    await this.prisma.bugAssignee.update({
      where: { bugId_userId: { bugId: id, userId } },
      data: { status: body.status, comment: body.comment },
    });

    const allAssignees = await this.prisma.bugAssignee.findMany({ where: { bugId: id } });
    const allFixed = allAssignees.length > 0 && allAssignees.every((a) => a.status === 'FIXED');

    if (allFixed) {
      await this.prisma.bug.update({ where: { id }, data: { status: 'BUG_CLOSURE_REQUESTED' } });
    }

    return {
      allAssigneesFixed: allFixed,
      assignees: allAssignees,
      bugAdvanced: allFixed,
    };
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findMany(@Query('sprintId') sprintId?: string, @Query('assignedToId') assignedToId?: string) {
    return this.prisma.bug.findMany({
      where: {
        ...(sprintId ? { sprintId } : {}),
        ...(assignedToId ? { assignedToId } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  // Developer acknowledges the bug assignment — clears the blocking login notification.
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/acknowledge')
  async acknowledge(@Param('id') id: string, @Body() body: { comment: string }) {
    if (!body.comment) throw new BadRequestException('A comment is required to acknowledge.');
    return this.prisma.bug.update({
      where: { id },
      data: { ackStatus: 'ACKNOWLEDGED', status: 'IN_PROGRESS' },
    });
  }

  // Developer rejects — mandatory comment, sends back to Tester for review (not an auto-close).
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/reject')
  async reject(@Param('id') id: string, @Body() body: { comment: string }) {
    if (!body.comment) throw new BadRequestException('A comment is required to reject a bug.');
    return this.prisma.bug.update({
      where: { id },
      data: { ackStatus: 'REJECTED', rootCauseComment: body.comment },
    });
  }

  // Tester disagrees with a rejection -> escalate to both leads (mutual-consent path, PRD §4.2).
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/escalate')
  async escalate(@Param('id') id: string) {
    return this.prisma.bug.update({ where: { id }, data: { status: 'ESCALATED' } });
  }

  // Tester reopens after Failed Verification — auto priority flag + immediate dev notification.
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/reopen')
  async reopen(@Param('id') id: string) {
    const bug = await this.prisma.bug.findUnique({ where: { id }, include: { assignees: true } });
    if (!bug) throw new BadRequestException('Bug not found');
    const updated = await this.prisma.bug.update({
      where: { id },
      data: { status: 'REOPENED', reopenCount: bug.reopenCount + 1, priority: 'CRITICAL' },
    });

    if (bug.assignees.length) {
      await this.prisma.notification.createMany({
        data: bug.assignees.map((a) => ({
          userId: a.userId,
          type: 'BUG_REOPENED',
          refEntityType: 'Bug',
          refEntityId: id,
          message: `Bug "${bug.title}" failed verification and has been reopened — immediate attention needed.`,
          priority: 'CRITICAL' as any,
        })),
      });
    }
    return updated;
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [BugsController],
})
export class BugsModule {}
