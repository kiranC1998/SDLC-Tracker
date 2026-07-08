import { BadRequestException, Body, Controller, ForbiddenException, Get, Module, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaModule, PrismaService } from '../common/prisma.module';
import { Request } from 'express';
import { User } from '@prisma/client';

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

  // Only a requestedTo user (or Manager/Admin, per the same override RolesGuard
  // applies everywhere else) may decide a request — otherwise anyone with a
  // valid token could approve/reject a request addressed to someone else.
  // decidedById always comes from the authenticated caller, never the body,
  // so a caller can't claim to be a different approver.
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/decide')
  async decide(
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED' | 'NEEDS_INFO' },
    @Req() req: Request & { user: User },
  ) {
    const approval = await this.prisma.approvalRequest.findUnique({ where: { id } });
    if (!approval) throw new BadRequestException('Approval request not found');

    const caller = req.user;
    const isAuthorized = caller.role === 'ADMIN' || caller.role === 'MANAGER' || approval.requestedTo.includes(caller.id);
    if (!isAuthorized) {
      throw new ForbiddenException('You are not one of the approvers for this request.');
    }

    if (approval.status === 'APPROVED' || approval.status === 'REJECTED') {
      throw new BadRequestException('This request has already been decided and cannot be changed.');
    }

    return this.prisma.approvalRequest.update({
      where: { id },
      data: { status: body.status, decidedById: caller.id, decidedAt: new Date() },
    });
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [ApprovalsController],
})
export class ApprovalsModule {}
