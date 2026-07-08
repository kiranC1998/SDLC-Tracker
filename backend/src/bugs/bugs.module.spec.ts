import { Test, TestingModule } from '@nestjs/testing';
import { BugsController } from './bugs.module';
import { PrismaService } from '../common/prisma.module';

// Covers PRD §12.2: a bug tagged to multiple assignees should only advance to
// BUG_CLOSURE_REQUESTED once every individual assignee has marked FIXED.

describe('BugsController — multi-assignee AND-gate', () => {
  let controller: BugsController;
  let prisma: {
    bugAssignee: { update: jest.Mock; findMany: jest.Mock };
    bug: { update: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      bugAssignee: { update: jest.fn(), findMany: jest.fn() },
      bug: { update: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BugsController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<BugsController>(BugsController);
  });

  it('does NOT advance the bug when only one of two assignees is Fixed', async () => {
    prisma.bugAssignee.findMany.mockResolvedValue([
      { userId: 'u1', status: 'FIXED' },
      { userId: 'u2', status: 'ASSIGNED' },
    ]);

    const result = await controller.updateAssigneeStatus('bug-1', 'u1', { status: 'FIXED' });

    expect(result.allAssigneesFixed).toBe(false);
    expect(prisma.bug.update).not.toHaveBeenCalled();
  });

  it('advances the bug to BUG_CLOSURE_REQUESTED once every assignee is Fixed', async () => {
    prisma.bugAssignee.findMany.mockResolvedValue([
      { userId: 'u1', status: 'FIXED' },
      { userId: 'u2', status: 'FIXED' },
    ]);

    const result = await controller.updateAssigneeStatus('bug-1', 'u2', { status: 'FIXED' });

    expect(result.allAssigneesFixed).toBe(true);
    expect(prisma.bug.update).toHaveBeenCalledWith({
      where: { id: 'bug-1' },
      data: { status: 'BUG_CLOSURE_REQUESTED' },
    });
  });
});
