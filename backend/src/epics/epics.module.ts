import { Body, Controller, Get, Module, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('epics')
export class EpicsController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('DEV_LEAD' as any, 'TEST_LEAD' as any)
  @Post()
  create(@Body() body: any) {
    return this.prisma.epic.create({
      data: {
        sprintId: body.sprintId,
        title: body.title,
        description: body.description,
        stream: body.stream,
        ownerId: body.ownerId,
        startDate: body.startDate ? new Date(body.startDate) : null,
        targetDate: body.targetDate ? new Date(body.targetDate) : null,
        createdBy: body.createdBy,
      },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findMany(@Query('sprintId') sprintId?: string) {
    return this.prisma.epic.findMany({
      where: sprintId ? { sprintId } : {},
      include: { tasks: true },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id/progress')
  async progress(@Param('id') id: string) {
    const tasks = await this.prisma.task.findMany({ where: { epicId: id } });
    const done = tasks.filter((t) => ['DEV_COMPLETE', 'CLOSED'].includes(t.status)).length;
    return {
      epicId: id,
      totalTasks: tasks.length,
      completed: done,
      percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    };
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [EpicsController],
})
export class EpicsModule {}
