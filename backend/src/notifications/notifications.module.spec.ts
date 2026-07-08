import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { NotificationsController } from './notifications.module';
import { PrismaService } from '../common/prisma.module';

// Covers the fix for a gap found on 2026-07-08: priority (HIGH/CRITICAL)
// notifications back the login-blocking modal and the app's mutual-consent
// rule, but could previously be dismissed with no comment at all.

describe('NotificationsController — priority dismissal requires a comment', () => {
  let controller: NotificationsController;
  let prisma: {
    notification: { findUnique: jest.Mock; update: jest.Mock };
    comment: { create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      notification: { findUnique: jest.fn(), update: jest.fn() },
      comment: { create: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  const req = { user: { id: 'user-1' } } as any;

  it('rejects marking a CRITICAL notification read with no comment', async () => {
    prisma.notification.findUnique.mockResolvedValue({ id: 'n1', priority: 'CRITICAL', refEntityType: 'Bug', refEntityId: 'bug-1' });

    await expect(controller.markRead('n1', {}, req)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.notification.update).not.toHaveBeenCalled();
  });

  it('rejects marking a HIGH notification read with no comment', async () => {
    prisma.notification.findUnique.mockResolvedValue({ id: 'n1', priority: 'HIGH', refEntityType: 'Bug', refEntityId: 'bug-1' });

    await expect(controller.markRead('n1', {}, req)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows marking a MEDIUM notification read with no comment (unchanged behavior)', async () => {
    prisma.notification.findUnique.mockResolvedValue({ id: 'n1', priority: 'MEDIUM', refEntityType: 'Bug', refEntityId: 'bug-1' });
    prisma.notification.update.mockResolvedValue({ id: 'n1', isRead: true });

    await controller.markRead('n1', {}, req);

    expect(prisma.comment.create).not.toHaveBeenCalled();
    expect(prisma.notification.update).toHaveBeenCalledWith({ where: { id: 'n1' }, data: { isRead: true } });
  });

  it('marks a CRITICAL notification read and records the comment against the referenced bug when a comment is given', async () => {
    prisma.notification.findUnique.mockResolvedValue({ id: 'n1', priority: 'CRITICAL', refEntityType: 'Bug', refEntityId: 'bug-1' });
    prisma.notification.update.mockResolvedValue({ id: 'n1', isRead: true });

    await controller.markRead('n1', { comment: 'Followed up with the assignee' }, req);

    expect(prisma.comment.create).toHaveBeenCalledWith({
      data: { authorId: 'user-1', text: 'Followed up with the assignee', taskId: undefined, bugId: 'bug-1' },
    });
    expect(prisma.notification.update).toHaveBeenCalledWith({ where: { id: 'n1' }, data: { isRead: true } });
  });
});
