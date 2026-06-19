import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, Goal, GoalStatus, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { roundMoney, toNumber } from '../../common/utils/money';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateGoalDto } from './dto/create-goal.dto';
import { GoalFiltersDto } from './dto/goal-filters.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';

type GoalEntity = Goal;

@Injectable()
export class GoalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService
  ) {}

  async list(userId: string, filters: GoalFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where = this.buildWhere(userId, filters);
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [goals, total] = await this.prisma.$transaction([
      this.prisma.goal.findMany({ where, orderBy, skip, take }),
      this.prisma.goal.count({ where })
    ]);
    const data = await Promise.all(goals.map((goal) => this.withProgress(userId, goal)));

    return paginated(data, page, limit, total);
  }

  async create(userId: string, dto: CreateGoalDto) {
    const status = this.resolveStatus(dto.currentAmount ?? 0, dto.targetAmount, GoalStatus.ACTIVE);
    const goal = await this.prisma.$transaction(async (tx) => {
      const created = await tx.goal.create({
        data: {
          userId,
          title: dto.title,
          description: dto.description,
          targetAmount: dto.targetAmount,
          currentAmount: dto.currentAmount ?? 0,
          currency: dto.currency,
          targetDate: new Date(dto.targetDate),
          status
        }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.CREATE_GOAL,
          entity: 'Goal',
          entityId: created.id,
          metadata: { title: created.title, targetAmount: dto.targetAmount, currency: dto.currency }
        },
        tx
      );
      return created;
    });

    await this.emitGoalNotifications(userId, goal);
    return this.withProgress(userId, goal);
  }

  async get(userId: string, id: string) {
    const goal = await this.prisma.goal.findFirst({ where: { id, userId } });
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }

    return this.withProgress(userId, goal);
  }

  async update(userId: string, id: string, dto: UpdateGoalDto) {
    const current = await this.prisma.goal.findFirst({ where: { id, userId } });
    if (!current) {
      throw new NotFoundException('Goal not found');
    }

    const nextTargetAmount = dto.targetAmount ?? toNumber(current.targetAmount);
    const nextCurrentAmount = dto.currentAmount ?? toNumber(current.currentAmount);
    const requestedStatus = dto.status ?? current.status;
    const status = this.resolveStatus(nextCurrentAmount, nextTargetAmount, requestedStatus);
    const goal = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.goal.update({
        where: { id },
        data: {
          title: dto.title,
          description: dto.description,
          targetAmount: dto.targetAmount,
          currentAmount: dto.currentAmount,
          currency: dto.currency,
          targetDate: dto.targetDate ? new Date(dto.targetDate) : undefined,
          status
        }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.UPDATE_GOAL,
          entity: 'Goal',
          entityId: id,
          metadata: dto
        },
        tx
      );
      return updated;
    });

    await this.emitGoalNotifications(userId, goal);
    return this.withProgress(userId, goal);
  }

  async delete(userId: string, id: string) {
    const goal = await this.prisma.goal.findFirst({ where: { id, userId } });
    if (!goal) {
      throw new NotFoundException('Goal not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.goal.delete({ where: { id } });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.DELETE_GOAL,
          entity: 'Goal',
          entityId: id,
          metadata: { title: goal.title, targetAmount: goal.targetAmount.toString() }
        },
        tx
      );
    });

    return { success: true };
  }

  private async withProgress(userId: string, goal: GoalEntity) {
    const targetAmount = toNumber(goal.targetAmount);
    const currentAmount = toNumber(goal.currentAmount);
    const remainingAmount = Math.max(0, targetAmount - currentAmount);
    const progressPercentage = targetAmount === 0 ? 0 : Math.min(100, (currentAmount / targetAmount) * 100);
    const monthsUntilTarget = this.monthsUntil(goal.targetDate);
    const requiredMonthlySaving =
      remainingAmount === 0 ? 0 : roundMoney(remainingAmount / Math.max(monthsUntilTarget, 1));
    const averageMonthlySaving = await this.averageMonthlySaving(userId, goal.currency);
    const estimatedMonthsRemaining =
      remainingAmount === 0 ? 0 : averageMonthlySaving > 0 ? Math.ceil(remainingAmount / averageMonthlySaving) : null;
    const estimatedCompletionDate =
      estimatedMonthsRemaining === null ? null : this.addMonths(new Date(), estimatedMonthsRemaining);

    return {
      ...goal,
      targetAmount,
      currentAmount,
      progressPercentage: roundMoney(progressPercentage),
      remainingAmount: roundMoney(remainingAmount),
      monthsUntilTarget,
      requiredMonthlySaving,
      averageMonthlySaving,
      estimatedMonthsRemaining,
      estimatedCompletionDate
    };
  }

  private buildWhere(userId: string, filters: GoalFiltersDto): Prisma.GoalWhereInput {
    return {
      userId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.currency ? { currency: filters.currency } : {}),
      ...(filters.targetFrom || filters.targetTo
        ? {
            targetDate: {
              ...(filters.targetFrom ? { gte: new Date(filters.targetFrom) } : {}),
              ...(filters.targetTo ? { lte: new Date(filters.targetTo) } : {})
            }
          }
        : {})
    };
  }

  private buildOrder(sortBy = 'targetDate', sortOrder: 'asc' | 'desc' = 'asc'): Prisma.GoalOrderByWithRelationInput {
    const allowed = new Set(['targetDate', 'targetAmount', 'currentAmount', 'createdAt', 'updatedAt', 'title']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid goal sort field');
    }

    return { [sortBy]: sortOrder };
  }

  private resolveStatus(currentAmount: number, targetAmount: number, requestedStatus: GoalStatus) {
    if (requestedStatus === GoalStatus.CANCELED) {
      return GoalStatus.CANCELED;
    }

    if (currentAmount >= targetAmount) {
      return GoalStatus.COMPLETED;
    }

    return GoalStatus.ACTIVE;
  }

  private monthsUntil(date: Date) {
    const now = new Date();
    const months = (date.getUTCFullYear() - now.getUTCFullYear()) * 12 + date.getUTCMonth() - now.getUTCMonth();
    return Math.max(0, months);
  }

  private addMonths(date: Date, months: number) {
    const next = new Date(date);
    next.setUTCMonth(next.getUTCMonth() + months);
    return next;
  }

  private async averageMonthlySaving(userId: string, currency: GoalEntity['currency']) {
    const end = new Date();
    const start = this.addMonths(end, -6);
    const rows = await this.prisma.transaction.groupBy({
      by: ['type'],
      where: {
        userId,
        currency,
        date: { gte: start, lte: end }
      },
      _sum: { amount: true }
    });
    const income = rows
      .filter((row) => row.type === TransactionType.INCOME)
      .reduce((sum, row) => sum + Number(row._sum.amount ?? 0), 0);
    const expense = rows
      .filter((row) => row.type === TransactionType.EXPENSE)
      .reduce((sum, row) => sum + Number(row._sum.amount ?? 0), 0);

    return roundMoney((income - expense) / 6);
  }

  private async emitGoalNotifications(userId: string, goal: GoalEntity) {
    const computed = await this.withProgress(userId, goal);
    if (computed.status === GoalStatus.COMPLETED) {
      await this.notificationsService.goalReached(userId, goal.id, goal.title);
    }

    if (
      computed.status === GoalStatus.ACTIVE &&
      computed.averageMonthlySaving > 0 &&
      computed.requiredMonthlySaving > computed.averageMonthlySaving
    ) {
      await this.notificationsService.savingBehind(userId, goal.id, goal.title, computed.requiredMonthlySaving);
    }
  }
}
