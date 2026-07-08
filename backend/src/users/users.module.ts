import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../common/prisma.module';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';

@Controller('users')
export class UsersController {
  constructor(private prisma: PrismaService) {}

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN' as any)
  @Get('pending')
  getPending() {
    return this.prisma.user.findMany({ where: { status: 'PENDING_APPROVAL' } });
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  getAll() {
    return this.prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true, email: true, role: true, stream: true },
    });
  }
}

@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
})
export class UsersModule {}
