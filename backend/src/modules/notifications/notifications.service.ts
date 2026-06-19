import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { NotificationFiltersDto } from './dto/notification-filters.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, filters: NotificationFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(filters.unreadOnly ? { readAt: null } : {})
    };
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [data, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({ where, orderBy, skip, take }),
      this.prisma.notification.count({ where })
    ]);

    return paginated(data, page, limit, total);
  }

  create(userId: string, dto: CreateNotificationDto) {
    return this.prisma.notification.create({
      data: {
        userId,
        type: dto.type,
        title: dto.title,
        message: dto.message,
        metadata: dto.metadata as Prisma.InputJsonValue | undefined
      }
    });
  }

  budgetExceeded(userId: string, categoryName: string, budgetId: string, spent: number, limit: number) {
    return this.create(userId, {
      type: NotificationType.BUDGET_EXCEEDED,
      title: 'Presupuesto excedido',
      message: `La categoria ${categoryName} supero el presupuesto mensual.`,
      metadata: { budgetId, spent, limit }
    });
  }

  goalReached(userId: string, goalId: string, title: string) {
    return this.create(userId, {
      type: NotificationType.GOAL_REACHED,
      title: 'Meta alcanzada',
      message: `Alcanzaste tu objetivo: ${title}.`,
      metadata: { goalId }
    });
  }

  savingBehind(userId: string, goalId: string, title: string, requiredMonthlySaving: number) {
    return this.create(userId, {
      type: NotificationType.SAVING_BEHIND,
      title: 'Ahorro insuficiente',
      message: `Tu meta ${title} requiere ahorrar ${requiredMonthlySaving} por mes.`,
      metadata: { goalId, requiredMonthlySaving }
    });
  }

  async markAsRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() }
    });
  }

  async delete(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    await this.prisma.notification.delete({ where: { id } });
    return { success: true };
  }

  private buildOrder(
    sortBy = 'createdAt',
    sortOrder: 'asc' | 'desc' = 'desc'
  ): Prisma.NotificationOrderByWithRelationInput {
    const allowed = new Set(['createdAt', 'readAt', 'type', 'title']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid notification sort field');
    }

    return { [sortBy]: sortOrder };
  }
}
