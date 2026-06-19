import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

const defaultCategories: Array<{ name: string; type: TransactionType; color: string; icon: string }> = [
  { name: 'Sueldo', type: TransactionType.INCOME, color: '#16A34A', icon: 'payments' },
  { name: 'Inversiones', type: TransactionType.INCOME, color: '#0F766E', icon: 'trending_up' },
  { name: 'Vivienda', type: TransactionType.EXPENSE, color: '#2563EB', icon: 'home' },
  { name: 'Transporte', type: TransactionType.EXPENSE, color: '#F97316', icon: 'directions_car' },
  { name: 'Alimentos', type: TransactionType.EXPENSE, color: '#DC2626', icon: 'restaurant' },
  { name: 'Ahorro', type: TransactionType.EXPENSE, color: '#7C3AED', icon: 'savings' }
];

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.UserCreateInput) {
    const existing = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    return this.prisma.user.create({
      data: {
        ...data,
        categories: {
          create: defaultCategories
        }
      },
      select: this.safeSelect()
    });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: this.safeSelect()
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: dto,
      select: this.safeSelect()
    });
  }

  updatePassword(userId: string, passwordHash: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null
      }
    });
  }

  updateRefreshTokenHash(userId: string, refreshTokenHash: string | null) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash }
    });
  }

  updateResetToken(userId: string, resetPasswordTokenHash: string, resetPasswordExpiresAt: Date) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { resetPasswordTokenHash, resetPasswordExpiresAt }
    });
  }

  private safeSelect() {
    return {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      createdAt: true,
      updatedAt: true
    } satisfies Prisma.UserSelect;
  }
}
