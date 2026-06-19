import {
  BadRequestException,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuditAction } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditContext, AuditService } from '../audit/audit.service';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtPayload } from './jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.usersService.create({
      email: dto.email.toLowerCase(),
      firstName: dto.firstName,
      lastName: dto.lastName,
      passwordHash
    });
    const tokens = await this.issueTokens(user.id, user.email);
    await this.usersService.updateRefreshTokenHash(user.id, await bcrypt.hash(tokens.refreshToken, 12));

    return { user, ...tokens };
  }

  async login(dto: LoginDto, audit?: Pick<AuditContext, 'ip' | 'userAgent'>) {
    const user = await this.usersService.findByEmail(dto.email.toLowerCase());
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const validPassword = await bcrypt.compare(dto.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.issueTokens(user.id, user.email);
    const refreshTokenHash = await bcrypt.hash(tokens.refreshToken, 12);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { refreshTokenHash } });
      await this.auditService.record(
        {
          userId: user.id,
          action: AuditAction.LOGIN,
          entity: 'User',
          entityId: user.id,
          ip: audit?.ip,
          userAgent: audit?.userAgent
        },
        tx
      );
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      },
      ...tokens
    };
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(dto.refreshToken, {
        secret: this.configService.get<string>('jwt.refreshSecret')
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user?.refreshTokenHash) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const validToken = await bcrypt.compare(dto.refreshToken, user.refreshTokenHash);
    if (!validToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = await this.issueTokens(user.id, user.email);
    await this.usersService.updateRefreshTokenHash(user.id, await bcrypt.hash(tokens.refreshToken, 12));

    return tokens;
  }

  async logout(userId: string) {
    await this.usersService.updateRefreshTokenHash(userId, null);
    return { success: true };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.usersService.findByEmail(dto.email.toLowerCase());
    if (!user) {
      return { message: 'If the email exists, a reset token was generated.' };
    }

    const resetToken = randomBytes(32).toString('hex');
    const resetPasswordTokenHash = await bcrypt.hash(resetToken, 12);
    const resetPasswordExpiresAt = new Date(Date.now() + 1000 * 60 * 30);
    await this.usersService.updateResetToken(user.id, resetPasswordTokenHash, resetPasswordExpiresAt);

    const response: { message: string; resetToken?: string } = {
      message: 'If the email exists, a reset token was generated.'
    };
    if (this.configService.get<string>('app.nodeEnv') !== 'production') {
      response.resetToken = resetToken;
    }

    return response;
  }

  async resetPasswordWithToken(dto: ResetPasswordDto) {
    const tokenHashCandidates = await this.findUsersWithActiveResetToken();
    const user = await this.matchResetToken(dto.token, tokenHashCandidates);
    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetPasswordTokenHash: null,
          resetPasswordExpiresAt: null,
          refreshTokenHash: null
        }
      });
      await this.auditService.record(
        {
          userId: user.id,
          action: AuditAction.RESET_PASSWORD,
          entity: 'User',
          entityId: user.id
        },
        tx
      );
    });

    return { success: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto, audit?: Pick<AuditContext, 'ip' | 'userAgent'>) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Invalid user');
    }

    const validPassword = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!validPassword) {
      throw new BadRequestException('Current password is invalid');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          resetPasswordTokenHash: null,
          resetPasswordExpiresAt: null,
          refreshTokenHash: null
        }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.CHANGE_PASSWORD,
          entity: 'User',
          entityId: userId,
          ip: audit?.ip,
          userAgent: audit?.userAgent
        },
        tx
      );
    });

    return { success: true };
  }

  private async issueTokens(userId: string, email: string) {
    const payload: JwtPayload = { sub: userId, email };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: this.configService.get<string>('jwt.accessTtl')
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
        expiresIn: this.configService.get<string>('jwt.refreshTtl')
      })
    ]);

    return { accessToken, refreshToken };
  }

  private async findUsersWithActiveResetToken() {
    return this.prisma.user.findMany({
      where: {
        resetPasswordTokenHash: { not: null },
        resetPasswordExpiresAt: { gt: new Date() }
      }
    });
  }

  private async matchResetToken(token: string, users: Array<{ id: string; resetPasswordTokenHash: string | null }>) {
    for (const user of users) {
      if (user.resetPasswordTokenHash && (await bcrypt.compare(token, user.resetPasswordTokenHash))) {
        return user;
      }
    }

    return null;
  }
}
