import { Injectable } from '@nestjs/common';
import { GoalStatus, TransactionType } from '@prisma/client';
import { monthRange } from '../../common/utils/date-range';
import { roundMoney, toNumber } from '../../common/utils/money';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const now = new Date();
    const { start, end } = monthRange(now.getUTCFullYear(), now.getUTCMonth() + 1);
    const [monthRows, allRows, goals, activeGoalCount] = await this.prisma.$transaction([
      this.prisma.transaction.groupBy({
        by: ['type', 'currency'],
        where: { userId, date: { gte: start, lt: end } },
        _sum: { amount: true }
      }),
      this.prisma.transaction.groupBy({
        by: ['type', 'currency'],
        where: { userId },
        _sum: { amount: true }
      }),
      this.prisma.goal.findMany({
        where: { userId, status: GoalStatus.ACTIVE },
        orderBy: { targetDate: 'asc' },
        take: 5
      }),
      this.prisma.goal.count({ where: { userId, status: GoalStatus.ACTIVE } })
    ]);

    return {
      month: {
        income: this.pickTotals(monthRows, TransactionType.INCOME),
        expense: this.pickTotals(monthRows, TransactionType.EXPENSE),
        saving: this.netByCurrency(monthRows)
      },
      netWorth: this.netByCurrency(allRows),
      activeGoals: goals.map((goal) => this.goalProjection(goal)),
      activeGoalCount
    };
  }

  private pickTotals(rows: Array<{ type: TransactionType; currency: string; _sum: { amount: unknown } }>, type: TransactionType) {
    return rows
      .filter((row) => row.type === type)
      .reduce<Record<string, number>>((acc, row) => {
        acc[row.currency] = roundMoney(toNumber(row._sum.amount));
        return acc;
      }, {});
  }

  private netByCurrency(rows: Array<{ type: TransactionType; currency: string; _sum: { amount: unknown } }>) {
    return rows.reduce<Record<string, number>>((acc, row) => {
      const sign = row.type === TransactionType.INCOME ? 1 : -1;
      acc[row.currency] = roundMoney((acc[row.currency] ?? 0) + sign * toNumber(row._sum.amount));
      return acc;
    }, {});
  }

  private goalProjection(goal: {
    id: string;
    title: string;
    targetAmount: unknown;
    currentAmount: unknown;
    targetDate: Date;
    currency: string;
  }) {
    const targetAmount = toNumber(goal.targetAmount);
    const currentAmount = toNumber(goal.currentAmount);
    const remainingAmount = Math.max(0, targetAmount - currentAmount);
    const progressPercentage = targetAmount === 0 ? 0 : Math.min(100, (currentAmount / targetAmount) * 100);
    const monthsRemaining = Math.max(
      0,
      (goal.targetDate.getUTCFullYear() - new Date().getUTCFullYear()) * 12 +
        goal.targetDate.getUTCMonth() -
        new Date().getUTCMonth()
    );

    return {
      id: goal.id,
      title: goal.title,
      currency: goal.currency,
      targetAmount,
      currentAmount,
      remainingAmount: roundMoney(remainingAmount),
      progressPercentage: roundMoney(progressPercentage),
      targetDate: goal.targetDate,
      estimatedMonthsRemaining: monthsRemaining
    };
  }
}
