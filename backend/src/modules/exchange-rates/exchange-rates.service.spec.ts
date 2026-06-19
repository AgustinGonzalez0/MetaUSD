import { NotFoundException } from '@nestjs/common';
import { Currency, ExchangeRateType } from '@prisma/client';
import { ExchangeRatesService } from './exchange-rates.service';

describe('ExchangeRatesService', () => {
  const audit = { record: jest.fn() };

  it('converts ARS to USD using the latest selected rate', async () => {
    const prisma = {
      exchangeRate: {
        findFirst: jest.fn().mockResolvedValue({
          rate: 1000,
          capturedAt: new Date('2026-01-01T00:00:00.000Z'),
          source: 'test'
        })
      }
    };
    const service = new ExchangeRatesService(prisma as never, audit as never);

    await expect(
      service.convert({
        amount: 100000,
        fromCurrency: Currency.ARS,
        toCurrency: Currency.USD,
        rateType: ExchangeRateType.BLUE
      })
    ).resolves.toMatchObject({
      convertedAmount: 100,
      rate: 1000,
      rateType: ExchangeRateType.BLUE
    });
  });

  it('converts USD to ARS using the latest selected rate', async () => {
    const prisma = {
      exchangeRate: {
        findFirst: jest.fn().mockResolvedValue({
          rate: 1200,
          capturedAt: new Date('2026-01-01T00:00:00.000Z'),
          source: 'test'
        })
      }
    };
    const service = new ExchangeRatesService(prisma as never, audit as never);

    await expect(
      service.convert({
        amount: 250,
        fromCurrency: Currency.USD,
        toCurrency: Currency.ARS,
        rateType: ExchangeRateType.MEP
      })
    ).resolves.toMatchObject({ convertedAmount: 300000 });
  });

  it('fails when the requested rate type has no history', async () => {
    const prisma = {
      exchangeRate: {
        findFirst: jest.fn().mockResolvedValue(null)
      }
    };
    const service = new ExchangeRatesService(prisma as never, audit as never);

    await expect(
      service.convert({
        amount: 1000,
        fromCurrency: Currency.ARS,
        toCurrency: Currency.USD,
        rateType: ExchangeRateType.OFFICIAL
      })
    ).rejects.toThrow(NotFoundException);
  });
});
