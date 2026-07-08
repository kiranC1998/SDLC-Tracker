import { Body, Controller, Post, Param, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  register(@Body() body: { name: string; email: string; password: string; role: any; stream?: string }) {
    return this.authService.register(body);
  }

  @Post('login')
  login(@Body() body: { email: string; password: string }) {
    return this.authService.login(body.email, body.password);
  }

  // Admin-only: approve or reject a pending registration
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMIN' as any)
  @Post('approve/:userId')
  approve(@Param('userId') userId: string, @Body() body: { approve: boolean }) {
    return this.authService.setApproval(userId, body.approve);
  }
}
