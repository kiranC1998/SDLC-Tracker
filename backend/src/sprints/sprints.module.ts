import { Body, Controller, Get, Module, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('sprints')
export class SprintsController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('DEV_LEAD' as any, 'TEST_LEAD' as any)
  @Post()
  create(@Body() body: { name: string; sheetName: string; startDate: string; endDate: string; goal?: string; createdBy: string }) {
    return this.prisma.sprint.create({
      data: {
        name: body.name,
        sheetName: body.sheetName,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        goal: body.goal,
        createdBy: body.createdBy,
      },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findAll() {
    return this.prisma.sprint.findMany({ orderBy: { startDate: 'desc' } });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id/health')
  async health(@Param('id') id: string) {
    const tasks = await this.prisma.task.findMany({ where: { sprintId: id } });
    const bugs = await this.prisma.bug.findMany({ where: { sprintId: id } });
    const now = new Date();

    const classify = (dueDate: Date | null, status: string) => {
      if (['CLOSED', 'PASSED', 'VERIFIED'].includes(status)) return 'GREEN';
      if (status === 'REOPENED') return 'RED';
      if (!dueDate) return 'BLUE';
      const hoursLeft = (dueDate.getTime() - now.getTime()) / 3600000;
      if (hoursLeft < 0) return 'RED';
      if (hoursLeft <= 48) return 'YELLOW';
      return 'GREEN';
    };

    const taskBreakdown = tasks.reduce((acc: Record<string, number>, t) => {
      const c = classify(t.dueDate, t.status);
      acc[c] = (acc[c] || 0) + 1;
      return acc;
    }, {});

    return {
      sprintId: id,
      totalTasks: tasks.length,
      totalBugs: bugs.length,
      taskColorBreakdown: taskBreakdown,
      byStatus: tasks.reduce((acc: Record<string, number>, t) => {
        acc[t.status] = (acc[t.status] || 0) + 1;
        return acc;
      }, {}),
    };
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [SprintsController],
})
export class SprintsModule {}
