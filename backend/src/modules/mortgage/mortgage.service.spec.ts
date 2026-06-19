import { BadRequestException } from '@nestjs/common';
import { Currency } from '@prisma/client';
import { MortgageService } from './mortgage.service';

describe('MortgageService', () => {
  const service = new MortgageService({} as never, {} as never);

  it('calculates French amortization with fixed payment and remaining balance', () => {
    const result = service.calculate({
      propertyValue: 100000,
      downPayment: 20000,
      annualRate: 6,
      termYears: 20,
      currency: Currency.USD
    });

    expect(result.loanAmount).toBe(80000);
    expect(result.monthlyPayment).toBeGreaterThan(570);
    expect(result.monthlyPayment).toBeLessThan(575);
    expect(result.totalInterest).toBeGreaterThan(57000);
    expect(result.amortizationTable).toHaveLength(240);
    expect(result.amortizationTable[0].interest).toBe(400);
    expect(result.amortizationTable[239].remainingBalance).toBe(0);
  });

  it('rejects down payments that cover the full property value', () => {
    expect(() =>
      service.calculate({
        propertyValue: 100000,
        downPayment: 100000,
        annualRate: 6,
        termYears: 20,
        currency: Currency.USD
      })
    ).toThrow(BadRequestException);
  });
});
