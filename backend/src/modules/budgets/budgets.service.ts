import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, Currency, Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { monthRange } from '../../common/utils/date-range';
import { toNumber } from '../../common/utils/money';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BudgetFiltersDto } from './dto/budget-filters.dto';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

type BudgetWithCategory = Prisma.BudgetGetPayload<{ include: { category: true } }>;

@Injectable()
export class BudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService
  ) {}

  async list(userId: string, filters: BudgetFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where: Prisma.BudgetWhereInput = {
      userId,
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.year ? { year: filters.year } : {}),
      ...(filters.month ? { month: filters.month } : {}),
      ...(filters.currency ? { currency: filters.currency } : {})
    };
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [budgets, total] = await this.prisma.$transaction([
      this.prisma.budget.findMany({
        where,
        include: { category: true },
        orderBy,
        skip,
        take
      }),
      this.prisma.budget.count({ where })
    ]);

    const data = await Promise.all(budgets.map((budget) => this.withUsage(userId, budget)));
    return paginated(data, page, limit, total);
  }

  async create(userId: string, dto: CreateBudgetDto) {
    await this.assertCategory(userId, dto.categoryId);
    const existing = await this.prisma.budget.findUnique({
      where: {
        userId_categoryId_month_year: {
          userId,
          categoryId: dto.categoryId,
          month: dto.month,
          year: dto.year
        }
      }
    });

    if (existing) {
      throw new ConflictException('Budget already exists for this category and month');
    }

    const budget = await this.prisma.$transaction(async (tx) => {
      const created = await tx.budget.create({
        data: { ...dto, userId },
        include: { category: true }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.CREATE_BUDGET,
          entity: 'Budget',
          entityId: created.id,
          metadata: { categoryId: dto.categoryId, month: dto.month, year: dto.year, amount: dto.amount }
        },
        tx
      );
      return created;
    });

    return this.withUsage(userId, budget);
  }

  async get(userId: string, id: string) {
    const budget = await this.prisma.budget.findFirst({
      where: { id, userId },
      include: { category: true }
    });

    if (!budget) {
      throw new NotFoundException('Budget not found');
    }

    return this.withUsage(userId, budget);
  }

  async update(userId: string, id: string, dto: UpdateBudgetDto) {
    const current = await this.prisma.budget.findFirst({ where: { id, userId } });
    if (!current) {
      throw new NotFoundException('Budget not found');
    }

    if (dto.categoryId) {
      await this.assertCategory(userId, dto.categoryId);
    }

    const nextCategoryId = dto.categoryId ?? current.categoryId;
    const nextMonth = dto.month ?? current.month;
    const nextYear = dto.year ?? current.year;
    const duplicate = await this.prisma.budget.findUnique({
      where: {
        userId_categoryId_month_year: {
          userId,
          categoryId: nextCategoryId,
          month: nextMonth,
          year: nextYear
        }
      }
    });

    if (duplicate && duplicate.id !== id) {
      throw new ConflictException('Budget already exists for this category and month');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.budget.update({
        where: { id },
        data: dto,
        include: { category: true }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.UPDATE_BUDGET,
          entity: 'Budget',
          entityId: id,
          metadata: dto
        },
        tx
      );
      return changed;
    });

    return this.withUsage(userId, updated);
  }

  async delete(userId: string, id: string) {
    const budget = await this.prisma.budget.findFirst({ where: { id, userId } });
    if (!budget) {
      throw new NotFoundException('Budget not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.budget.delete({ where: { id } });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.DELETE_BUDGET,
          entity: 'Budget',
          entityId: id,
          metadata: {
            categoryId: budget.categoryId,
            month: budget.month,
            year: budget.year,
            amount: budget.amount.toString()
          }
        },
        tx
      );
    });
    return { success: true };
  }

  async evaluateBudgetForCategory(userId: string, categoryId: string, date: Date, currency: Currency) {
    const month = date.getUTCMonth() + 1;
    const year = date.getUTCFullYear();
    const budget = await this.prisma.budget.findFirst({
      where: { userId, categoryId, month, year, currency },
      include: { category: true }
    });

    if (!budget) {
      return null;
    }

    const usage = await this.withUsage(userId, budget);
    if (usage.exceeded) {
      await this.notificationsService.budgetExceeded(
        userId,
        budget.category.name,
        budget.id,
        usage.spent,
        usage.amount
      );
    }

    return usage;
  }

  private async withUsage(userId: string, budget: BudgetWithCategory) {
    const { start, end } = monthRange(budget.year, budget.month);
    const aggregate = await this.prisma.transaction.aggregate({
      where: {
        userId,
        categoryId: budget.categoryId,
        type: TransactionType.EXPENSE,
        currency: budget.currency,
        date: { gte: start, lt: end }
      },
      _sum: { amount: true }
    });

    const amount = toNumber(budget.amount);
    const spent = toNumber(aggregate._sum.amount);
    const remaining = amount - spent;

    return {
      ...budget,
      amount,
      spent,
      remaining,
      progress: amount === 0 ? 0 : Math.min(100, (spent / amount) * 100),
      exceeded: spent > amount
    };
  }

  private async assertCategory(userId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        type: TransactionType.EXPENSE,
        OR: [{ userId }, { userId: null }]
      }
    });

    if (!category) {
      throw new NotFoundException('Expense category not found');
    }
  }

  private buildOrder(sortBy = 'year', sortOrder: 'asc' | 'desc' = 'desc'): Prisma.BudgetOrderByWithRelationInput[] {
    const allowed = new Set(['year', 'month', 'amount', 'createdAt', 'updatedAt']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid budget sort field');
    }

    return [{ [sortBy]: sortOrder }, { month: 'desc' }, { category: { name: 'asc' } }];
  }
}
