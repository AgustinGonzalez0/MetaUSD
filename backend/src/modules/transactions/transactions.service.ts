import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, Prisma, TransactionType } from '@prisma/client';
import { monthRange } from '../../common/utils/date-range';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { BudgetsService } from '../budgets/budgets.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { MonthlyTransactionSummaryDto } from './dto/monthly-transaction-summary.dto';
import { TransactionFiltersDto } from './dto/transaction-filters.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgetsService: BudgetsService,
    private readonly auditService: AuditService
  ) {}

  async list(userId: string, filters: TransactionFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where = this.buildWhere(userId, filters);
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [data, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        include: { category: true },
        orderBy,
        skip,
        take
      }),
      this.prisma.transaction.count({ where })
    ]);

    return paginated(data, page, limit, total);
  }

  async create(userId: string, dto: CreateTransactionDto) {
    await this.assertCategoryMatches(userId, dto.categoryId, dto.type);
    const transaction = await this.prisma.$transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: {
          userId,
          type: dto.type,
          categoryId: dto.categoryId,
          amount: dto.amount,
          currency: dto.currency,
          description: dto.description,
          date: new Date(dto.date)
        },
        include: { category: true }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.CREATE_TRANSACTION,
          entity: 'Transaction',
          entityId: created.id,
          metadata: { amount: dto.amount, currency: dto.currency, type: dto.type }
        },
        tx
      );
      return created;
    });

    if (transaction.type === TransactionType.EXPENSE && transaction.categoryId) {
      await this.budgetsService.evaluateBudgetForCategory(
        userId,
        transaction.categoryId,
        transaction.date,
        transaction.currency
      );
    }

    return transaction;
  }

  async get(userId: string, id: string) {
    const transaction = await this.prisma.transaction.findFirst({
      where: { id, userId },
      include: { category: true }
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    const current = await this.prisma.transaction.findFirst({ where: { id, userId } });
    if (!current) {
      throw new NotFoundException('Transaction not found');
    }

    const nextType = dto.type ?? current.type;
    const nextCategoryId = dto.categoryId ?? current.categoryId ?? undefined;
    await this.assertCategoryMatches(userId, nextCategoryId, nextType);

    const transaction = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.transaction.update({
        where: { id },
        data: {
          ...dto,
          date: dto.date ? new Date(dto.date) : undefined
        },
        include: { category: true }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.UPDATE_TRANSACTION,
          entity: 'Transaction',
          entityId: id,
          metadata: dto
        },
        tx
      );
      return updated;
    });

    if (transaction.type === TransactionType.EXPENSE && transaction.categoryId) {
      await this.budgetsService.evaluateBudgetForCategory(
        userId,
        transaction.categoryId,
        transaction.date,
        transaction.currency
      );
    }

    return transaction;
  }

  async delete(userId: string, id: string) {
    const transaction = await this.prisma.transaction.findFirst({ where: { id, userId } });
    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.transaction.delete({ where: { id } });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.DELETE_TRANSACTION,
          entity: 'Transaction',
          entityId: id,
          metadata: {
            amount: transaction.amount.toString(),
            currency: transaction.currency,
            type: transaction.type
          }
        },
        tx
      );
    });
    return { success: true };
  }

  async monthlySummary(userId: string, query: MonthlyTransactionSummaryDto) {
    const { start, end } = monthRange(query.year, query.month);
    const grouped = await this.prisma.transaction.groupBy({
      by: ['type', 'currency'],
      where: {
        userId,
        date: { gte: start, lt: end },
        ...(query.currency ? { currency: query.currency } : {})
      },
      _sum: { amount: true },
      _count: { id: true }
    });

    const rows = grouped.map((row) => ({
      type: row.type,
      currency: row.currency,
      total: Number(row._sum.amount ?? 0),
      count: row._count.id
    }));
    const totalsByCurrency = rows.reduce<Record<string, { income: number; expense: number; savings: number }>>(
      (acc, row) => {
        acc[row.currency] ??= { income: 0, expense: 0, savings: 0 };
        if (row.type === TransactionType.INCOME) {
          acc[row.currency].income += row.total;
        } else {
          acc[row.currency].expense += row.total;
        }
        acc[row.currency].savings = acc[row.currency].income - acc[row.currency].expense;
        return acc;
      },
      {}
    );

    return {
      year: query.year,
      month: query.month,
      rows,
      totalsByCurrency
    };
  }

  private buildWhere(userId: string, filters: TransactionFiltersDto): Prisma.TransactionWhereInput {
    return {
      userId,
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.startDate || filters.endDate
        ? {
            date: {
              ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
              ...(filters.endDate ? { lte: new Date(filters.endDate) } : {})
            }
          }
        : {}),
      ...(filters.minAmount !== undefined || filters.maxAmount !== undefined
        ? {
            amount: {
              ...(filters.minAmount !== undefined ? { gte: filters.minAmount } : {}),
              ...(filters.maxAmount !== undefined ? { lte: filters.maxAmount } : {})
            }
          }
        : {})
    };
  }

  private buildOrder(sortBy = 'date', sortOrder: 'asc' | 'desc' = 'desc'): Prisma.TransactionOrderByWithRelationInput {
    const allowed = new Set(['date', 'amount', 'createdAt', 'type']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid transaction sort field');
    }

    return { [sortBy]: sortOrder };
  }

  private async assertCategoryMatches(userId: string, categoryId: string | undefined, type: TransactionType) {
    if (!categoryId) {
      return;
    }

    const category = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        type,
        OR: [{ userId }, { userId: null }]
      }
    });

    if (!category) {
      throw new BadRequestException('Category does not match transaction type or does not exist');
    }
  }
}
