import { Currency, TransactionType } from '@prisma/client';
import { TransactionsService } from './transactions.service';

describe('TransactionsService', () => {
  it('builds a monthly summary grouped by currency and type', async () => {
    const prisma = {
      transaction: {
        groupBy: jest.fn().mockResolvedValue([
          { type: TransactionType.INCOME, currency: Currency.ARS, _sum: { amount: 500000 }, _count: { id: 2 } },
          { type: TransactionType.EXPENSE, currency: Currency.ARS, _sum: { amount: 300000 }, _count: { id: 3 } }
        ])
      }
    };
    const service = new TransactionsService(prisma as never, {} as never, {} as never);

    const summary = await service.monthlySummary('user-1', {
      year: 2026,
      month: 6
    });

    expect(summary.totalsByCurrency.ARS).toEqual({
      income: 500000,
      expense: 300000,
      savings: 200000
    });
  });
});
