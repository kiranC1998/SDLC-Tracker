import { Controller, Get, Module, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import * as ExcelJS from 'exceljs';
import { PrismaModule, PrismaService } from '../common/prisma.module';

@Controller('export')
export class ExportController {
  constructor(private prisma: PrismaService) {}

  // GET /export/sprint?sprintId=... — full sprint export: one sheet of Tasks, one of Bugs.
  @UseGuards(AuthGuard('jwt'))
  @Get('sprint')
  async exportSprint(@Query('sprintId') sprintId: string, @Res() res: Response) {
    const sprint = await this.prisma.sprint.findUnique({ where: { id: sprintId } });
    if (!sprint) {
      res.status(404).json({ message: 'Sprint not found' });
      return;
    }

    const tasks = await this.prisma.task.findMany({
      where: { sprintId },
      include: { assignedTo: true, epic: true },
    });
    const bugs = await this.prisma.bug.findMany({
      where: { sprintId },
      include: { assignedTo: true, reportedBy: true },
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sprint Tracker';
    workbook.created = new Date();

    const taskSheet = workbook.addWorksheet(`${sprint.sheetName}-Tasks`);
    taskSheet.columns = [
      { header: 'ID', key: 'id', width: 36 },
      { header: 'Title', key: 'title', width: 40 },
      { header: 'Epic', key: 'epic', width: 25 },
      { header: 'Type', key: 'type', width: 10 },
      { header: 'Priority', key: 'priority', width: 10 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Assigned To', key: 'assignedTo', width: 20 },
      { header: 'Estimated Hours', key: 'estimatedHours', width: 14 },
      { header: 'Logged Hours', key: 'loggedHours', width: 14 },
      { header: 'Due Date', key: 'dueDate', width: 14 },
      { header: 'Closed Date', key: 'actualCloseDate', width: 14 },
      { header: 'Reopen Count', key: 'reopenCount', width: 12 },
      { header: 'Ticket Ref', key: 'ticketRef', width: 16 },
    ];
    tasks.forEach((t) =>
      taskSheet.addRow({
        id: t.id,
        title: t.title,
        epic: t.epic?.title || '',
        type: t.type,
        priority: t.priority,
        status: t.status,
        assignedTo: t.assignedTo?.name || 'Unassigned',
        estimatedHours: t.estimatedHours || '',
        loggedHours: t.loggedHours || 0,
        dueDate: t.dueDate?.toISOString().split('T')[0] || '',
        actualCloseDate: t.actualCloseDate?.toISOString().split('T')[0] || '',
        reopenCount: t.reopenCount,
        ticketRef: t.ticketRef || '',
      }),
    );
    taskSheet.getRow(1).font = { bold: true };

    const bugSheet = workbook.addWorksheet(`${sprint.sheetName}-Bugs`);
    bugSheet.columns = [
      { header: 'ID', key: 'id', width: 36 },
      { header: 'Title', key: 'title', width: 40 },
      { header: 'Severity', key: 'severity', width: 10 },
      { header: 'Priority', key: 'priority', width: 10 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Ack Status', key: 'ackStatus', width: 14 },
      { header: 'Reported By', key: 'reportedBy', width: 18 },
      { header: 'Assigned To', key: 'assignedTo', width: 18 },
      { header: 'Due Date', key: 'dueDate', width: 14 },
      { header: 'Closed Date', key: 'closedDate', width: 14 },
      { header: 'Reopen Count', key: 'reopenCount', width: 12 },
    ];
    bugs.forEach((b) =>
      bugSheet.addRow({
        id: b.id,
        title: b.title,
        severity: b.severity,
        priority: b.priority,
        status: b.status,
        ackStatus: b.ackStatus,
        reportedBy: b.reportedBy?.name || '',
        assignedTo: b.assignedTo?.name || 'Unassigned',
        dueDate: b.dueDate?.toISOString().split('T')[0] || '',
        closedDate: b.closedDate?.toISOString().split('T')[0] || '',
        reopenCount: b.reopenCount,
      }),
    );
    bugSheet.getRow(1).font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${sprint.sheetName}-export.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
  }

  // GET /export/my-tasks?userId=...&from=...&to=... — personal export, e.g. "weekly".
  @UseGuards(AuthGuard('jwt'))
  @Get('my-tasks')
  async exportMyTasks(
    @Query('userId') userId: string,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Res() res: Response,
  ) {
    const tasks = await this.prisma.task.findMany({
      where: {
        assignedToId: userId,
        ...(from || to
          ? {
              updatedAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
      },
      include: { sprint: true, epic: true },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('My Tasks');
    sheet.columns = [
      { header: 'Sprint', key: 'sprint', width: 16 },
      { header: 'Title', key: 'title', width: 40 },
      { header: 'Epic', key: 'epic', width: 25 },
      { header: 'Priority', key: 'priority', width: 10 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Logged Hours', key: 'loggedHours', width: 14 },
      { header: 'Due Date', key: 'dueDate', width: 14 },
    ];
    tasks.forEach((t) =>
      sheet.addRow({
        sprint: t.sprint?.name || '',
        title: t.title,
        epic: t.epic?.title || '',
        priority: t.priority,
        status: t.status,
        loggedHours: t.loggedHours || 0,
        dueDate: t.dueDate?.toISOString().split('T')[0] || '',
      }),
    );
    sheet.getRow(1).font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="my-tasks-export.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [ExportController],
})
export class ExportModule {}
