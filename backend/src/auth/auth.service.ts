import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../common/prisma.module';
import { Role } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  // Step 1: Self-registration -> lands in PENDING_APPROVAL, cannot log in yet.
  async register(input: { name: string; email: string; password: string; role: Role; stream?: string }) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new BadRequestException('An account with this email already exists.');

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        stream: input.stream,
        status: 'PENDING_APPROVAL',
      },
    });
    // TODO: notify Admins of new pending registration (Notifications module)
    return { id: user.id, email: user.email, status: user.status };
  }

  // Step 2: Admin approves or rejects.
  async setApproval(userId: string, approve: boolean) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { status: approve ? 'ACTIVE' : 'REJECTED' },
    });
  }

  // Step 3: Login — only ACTIVE users succeed.
  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    if (user.status === 'PENDING_APPROVAL') {
      throw new UnauthorizedException('Your account is awaiting admin approval.');
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active. Contact your admin.');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const token = this.jwt.sign({ sub: user.id, role: user.role });
    return {
      accessToken: token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  }
}
