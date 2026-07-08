import { Test, TestingModule } from '@nestjs/testing';
import { TasksController } from './tasks.module';
import { PrismaService } from '../common/prisma.module';

// This test targets the single most important business rule in the app: an
// Epic cannot be promoted to "Ready for Test" while any child task is still
// incomplete. It's a unit test with Prisma mocked — fast feedback on the rule
// itself, independent of a real database. See testing-standards for when to
// also add an integration test.

describe('TasksController — Epic ready-for-test gate', () => {
  let controller: TasksController;
  let prisma: { task: { findMany: jest.Mock } };

  beforeEach(async () => {
    prisma = { task: { findMany: jest.fn() } };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [TasksController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<TasksController>(TasksController);
  });

  it('blocks promotion when a child task is not Dev Complete', async () => {
    prisma.task.findMany.mockResolvedValue([
      { id: 't1', title: 'Task A', status: 'DEV_COMPLETE' },
      { id: 't2', title: 'Task B', status: 'IN_PROGRESS' },
    ]);

    const result = await controller.checkEpicReadyForTest('epic-1');

    expect(result.canPromote).toBe(false);
    expect(result.blockingTasks).toHaveLength(1);
    expect(result.blockingTasks[0].id).toBe('t2');
  });

  it('allows promotion once every child task is Dev Complete or Closed', async () => {
    prisma.task.findMany.mockResolvedValue([
      { id: 't1', title: 'Task A', status: 'DEV_COMPLETE' },
      { id: 't2', title: 'Task B', status: 'CLOSED' },
    ]);

    const result = await controller.checkEpicReadyForTest('epic-1');

    expect(result.canPromote).toBe(true);
    expect(result.blockingTasks).toHaveLength(0);
  });

  it('allows promotion for an epic with no child tasks (nothing to block on)', async () => {
    prisma.task.findMany.mockResolvedValue([]);

    const result = await controller.checkEpicReadyForTest('epic-empty');

    expect(result.canPromote).toBe(true);
  });
});
