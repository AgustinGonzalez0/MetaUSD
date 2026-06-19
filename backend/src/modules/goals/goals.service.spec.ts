import { Currency, GoalStatus, TransactionType } from '@prisma/client';
import { GoalsService } from './goals.service';

describe('GoalsService', () => {
  it('creates a goal and returns computed progress and required monthly saving', async () => {
    const targetDate = new Date();
    targetDate.setUTCMonth(targetDate.getUTCMonth() + 6);
    const goal = {
      id: 'goal-1',
      userId: 'user-1',
      title: 'Casa',
      description: null,
      targetAmount: 12000,
      currentAmount: 6000,
      currency: Currency.USD,
      targetDate,
      status: GoalStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const tx = {
      goal: { create: jest.fn().mockResolvedValue(goal) },
      auditLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const prisma = {
      $transaction: jest.fn((callback) => callback(tx)),
      transaction: {
        groupBy: jest.fn().mockResolvedValue([
          { type: TransactionType.INCOME, _sum: { amount: 12000 } },
          { type: TransactionType.EXPENSE, _sum: { amount: 6000 } }
        ])
      }
    };
    const audit = { record: jest.fn((_context, client) => client.auditLog.create({ data: {} })) };
    const notifications = {
      goalReached: jest.fn(),
      savingBehind: jest.fn()
    };
    const service = new GoalsService(prisma as never, audit as never, notifications as never);

    const result = await service.create('user-1', {
      title: 'Casa',
      targetAmount: 12000,
      currentAmount: 6000,
      currency: Currency.USD,
      targetDate: targetDate.toISOString()
    });

    expect(result.progressPercentage).toBe(50);
    expect(result.remainingAmount).toBe(6000);
    expect(result.requiredMonthlySaving).toBeGreaterThan(0);
    expect(notifications.goalReached).not.toHaveBeenCalled();
  });
});
