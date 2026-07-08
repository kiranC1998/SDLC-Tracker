import { Body, Controller, Get, Module, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('deployments')
export class DeploymentsController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('DEV_LEAD' as any)
  @Post()
  create(
    @Body()
    body: {
      sprintId?: string;
      environment: string;
      deployedById: string;
      includedTaskIds?: string[];
      includedBugIds?: string[];
      notes?: string;
    },
  ) {
    return this.prisma.deployment.create({
      data: {
        sprintId: body.sprintId,
        environment: body.environment,
        deployedById: body.deployedById,
        includedTaskIds: body.includedTaskIds || [],
        includedBugIds: body.includedBugIds || [],
        notes: body.notes,
      },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findMany(@Query('sprintId') sprintId?: string) {
    return this.prisma.deployment.findMany({
      where: sprintId ? { sprintId } : {},
      orderBy: { deployedAt: 'desc' },
    });
  }

  // Quick check used by the frontend before letting someone attempt a testable-state transition.
  @UseGuards(AuthGuard('jwt'))
  @Get('is-deployed')
  async isDeployed(@Query('taskId') taskId?: string, @Query('bugId') bugId?: string, @Query('environment') environment?: string) {
    const deployment = await this.prisma.deployment.findFirst({
      where: {
        ...(taskId ? { includedTaskIds: { has: taskId } } : {}),
        ...(bugId ? { includedBugIds: { has: bugId } } : {}),
        ...(environment ? { environment } : {}),
      },
    });
    return { deployed: !!deployment, deployment };
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [DeploymentsController],
})
export class DeploymentsModule {}
