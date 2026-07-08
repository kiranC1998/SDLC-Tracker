import { Body, Controller, Get, Module, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('approvals')
export class ApprovalsController {
  constructor(private prisma: PrismaService) {}

  // type: PUSH_REQUEST | CLOSURE_REQUEST | CHANGE_REQUEST | BUG_CLOSURE_REQUEST | BUG_ACK_REQUEST
  @UseGuards(AuthGuard('jwt'))
  @Post()
  create(@Body() body: { type: string; requesterId: string; requestedTo: string[]; taskId?: string; bugId?: string }) {
    return this.prisma.approvalRequest.create({
      data: {
        type: body.type as any,
        requesterId: body.requesterId,
        requestedTo: body.requestedTo,
        taskId: body.taskId,
        bugId: body.bugId,
        status: 'PENDING',
      },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  findMany(@Query('requestedToUserId') requestedToUserId?: string) {
    return this.prisma.approvalRequest.findMany({
      where: requestedToUserId ? { requestedTo: { has: requestedToUserId } } : {},
      orderBy: { createdAt: 'desc' },
    });
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/decide')
  decide(@Param('id') id: string, @Body() body: { status: 'APPROVED' | 'REJECTED' | 'NEEDS_INFO'; decidedById: string }) {
    return this.prisma.approvalRequest.update({
      where: { id },
      data: { status: body.status, decidedById: body.decidedById, decidedAt: new Date() },
    });
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [ApprovalsController],
})
export class ApprovalsModule {}
