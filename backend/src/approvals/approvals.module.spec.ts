import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { ApprovalsController } from './approvals.module';
import { PrismaService } from '../common/prisma.module';

// Covers the fix for a real authorization gap found on 2026-07-08: any
// authenticated user could previously decide any approval request regardless
// of whether they were actually one of the requestedTo approvers.

describe('ApprovalsController — decide authorization', () => {
  let controller: ApprovalsController;
  let prisma: {
    approvalRequest: { findUnique: jest.Mock; update: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      approvalRequest: { findUnique: jest.fn(), update: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ApprovalsController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<ApprovalsController>(ApprovalsController);
  });

  const baseApproval = {
    id: 'approval-1',
    status: 'PENDING',
    requestedTo: ['user-approver'],
  };

  it('rejects a decide call from a user not listed in requestedTo', async () => {
    prisma.approvalRequest.findUnique.mockResolvedValue(baseApproval);
    const req = { user: { id: 'user-outsider', role: 'DEVELOPER' } } as any;

    await expect(controller.decide('approval-1', { status: 'APPROVED' }, req)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.approvalRequest.update).not.toHaveBeenCalled();
  });

  it('allows a decide call from a user listed in requestedTo, using their id as decidedById', async () => {
    prisma.approvalRequest.findUnique.mockResolvedValue(baseApproval);
    prisma.approvalRequest.update.mockResolvedValue({ ...baseApproval, status: 'APPROVED' });
    const req = { user: { id: 'user-approver', role: 'DEVELOPER' } } as any;

    await controller.decide('approval-1', { status: 'APPROVED' }, req);

    expect(prisma.approvalRequest.update).toHaveBeenCalledWith({
      where: { id: 'approval-1' },
      data: expect.objectContaining({ status: 'APPROVED', decidedById: 'user-approver' }),
    });
  });

  it('allows a Manager to decide even when not listed in requestedTo, per the standard RBAC override', async () => {
    prisma.approvalRequest.findUnique.mockResolvedValue(baseApproval);
    prisma.approvalRequest.update.mockResolvedValue({ ...baseApproval, status: 'REJECTED' });
    const req = { user: { id: 'manager-1', role: 'MANAGER' } } as any;

    await controller.decide('approval-1', { status: 'REJECTED' }, req);

    expect(prisma.approvalRequest.update).toHaveBeenCalled();
  });

  it('rejects re-deciding a request that has already been APPROVED or REJECTED', async () => {
    prisma.approvalRequest.findUnique.mockResolvedValue({ ...baseApproval, status: 'APPROVED' });
    const req = { user: { id: 'user-approver', role: 'DEVELOPER' } } as any;

    await expect(controller.decide('approval-1', { status: 'REJECTED' }, req)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.approvalRequest.update).not.toHaveBeenCalled();
  });
});
