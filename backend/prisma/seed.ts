import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding local dev data...');

  const adminPassword = await bcrypt.hash('Admin@12345', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@local.test' },
    update: {},
    create: {
      name: 'Local Admin',
      email: 'admin@local.test',
      passwordHash: adminPassword,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  const devPassword = await bcrypt.hash('Dev@12345', 10);
  const developer = await prisma.user.upsert({
    where: { email: 'dev@local.test' },
    update: {},
    create: {
      name: 'Sample Developer',
      email: 'dev@local.test',
      passwordHash: devPassword,
      role: 'DEVELOPER',
      stream: 'Backend',
      status: 'ACTIVE',
    },
  });

  const testerPassword = await bcrypt.hash('Test@12345', 10);
  const tester = await prisma.user.upsert({
    where: { email: 'tester@local.test' },
    update: {},
    create: {
      name: 'Sample Tester',
      email: 'tester@local.test',
      passwordHash: testerPassword,
      role: 'TESTER',
      status: 'ACTIVE',
    },
  });

  const devLeadPassword = await bcrypt.hash('Lead@12345', 10);
  const devLead = await prisma.user.upsert({
    where: { email: 'devlead@local.test' },
    update: {},
    create: {
      name: 'Sample Dev Lead',
      email: 'devlead@local.test',
      passwordHash: devLeadPassword,
      role: 'DEV_LEAD',
      status: 'ACTIVE',
    },
  });

  const sprint = await prisma.sprint.upsert({
    where: { sheetName: 'Sprint-1' },
    update: {},
    create: {
      name: 'Sprint 1',
      sheetName: 'Sprint-1',
      startDate: new Date(),
      endDate: new Date(Date.now() + 14 * 24 * 3600 * 1000),
      goal: 'Seed sprint for local testing',
      status: 'ACTIVE',
      createdBy: devLead.id,
    },
  });

  const epic = await prisma.epic.create({
    data: {
      sprintId: sprint.id,
      title: 'Sample Epic — Login Flow',
      stream: 'Backend',
      ownerId: devLead.id,
      createdBy: devLead.id,
    },
  });

  await prisma.task.create({
    data: {
      sprintId: sprint.id,
      epicId: epic.id,
      title: 'Sample Task — Implement password reset',
      priority: 'HIGH',
      dueDate: new Date(Date.now() + 24 * 3600 * 1000),
      assignedToId: developer.id,
      createdById: devLead.id,
    },
  });

  await prisma.bug.create({
    data: {
      sprintId: sprint.id,
      title: 'Sample Bug — Login button misaligned on mobile',
      severity: 'LOW',
      priority: 'LOW',
      reportedById: tester.id,
      status: 'NEW',
    },
  });

  console.log('Seed complete. Login with:');
  console.log('  admin@local.test / Admin@12345');
  console.log('  devlead@local.test / Lead@12345');
  console.log('  dev@local.test / Dev@12345');
  console.log('  tester@local.test / Test@12345');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
