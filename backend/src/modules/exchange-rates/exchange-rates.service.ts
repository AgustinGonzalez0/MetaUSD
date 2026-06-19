import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, Currency, ExchangeRateType, Prisma } from '@prisma/client';
import { roundMoney, toNumber } from '../../common/utils/money';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { BulkExchangeRateDto } from './dto/bulk-exchange-rate.dto';
import { ConvertCurrencyDto } from './dto/convert-currency.dto';
import { CreateExchangeRateDto } from './dto/create-exchange-rate.dto';
import { ExchangeRateFiltersDto } from './dto/exchange-rate-filters.dto';

@Injectable()
export class ExchangeRatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async history(filters: ExchangeRateFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where: Prisma.ExchangeRateWhereInput = {
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.from || filters.to
        ? {
            capturedAt: {
              ...(filters.from ? { gte: new Date(filters.from) } : {}),
              ...(filters.to ? { lte: new Date(filters.to) } : {})
            }
          }
        : {})
    };
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [data, total] = await this.prisma.$transaction([
      this.prisma.exchangeRate.findMany({ where, orderBy, skip, take }),
      this.prisma.exchangeRate.count({ where })
    ]);

    return paginated(data, page, limit, total);
  }

  async latest() {
    const types = [ExchangeRateType.OFFICIAL, ExchangeRateType.MEP, ExchangeRateType.BLUE];
    const rates = await Promise.all(
      types.map((type) =>
        this.prisma.exchangeRate.findFirst({
          where: { type },
          orderBy: { capturedAt: 'desc' }
        })
      )
    );

    return Object.fromEntries(types.map((type, index) => [type, rates[index]]));
  }

  update(userId: string, dto: CreateExchangeRateDto) {
    this.assertPair(dto.baseCurrency, dto.quoteCurrency);
    return this.prisma.$transaction(async (tx) => {
      const rate = await tx.exchangeRate.create({
        data: {
          baseCurrency: dto.baseCurrency,
          quoteCurrency: dto.quoteCurrency,
          type: dto.type,
          rate: dto.rate,
          source: dto.source
        }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.UPDATE_EXCHANGE_RATE,
          entity: 'ExchangeRate',
          entityId: rate.id,
          metadata: { type: dto.type, rate: dto.rate, source: dto.source }
        },
        tx
      );
      return rate;
    });
  }

  bulkUpdate(userId: string, dto: BulkExchangeRateDto) {
    return this.prisma.$transaction(async (tx) => {
      const data = [
        { type: ExchangeRateType.OFFICIAL, rate: dto.official },
        { type: ExchangeRateType.MEP, rate: dto.mep },
        { type: ExchangeRateType.BLUE, rate: dto.blue }
      ];
      const rates = [];
      for (const item of data) {
        const rate = await tx.exchangeRate.create({
          data: {
            baseCurrency: Currency.ARS,
            quoteCurrency: Currency.USD,
            type: item.type,
            rate: item.rate,
            source: dto.source
          }
        });
        rates.push(rate);
      }
      await this.auditService.record(
        {
          userId,
          action: AuditAction.UPDATE_EXCHANGE_RATE,
          entity: 'ExchangeRate',
          metadata: { source: dto.source, count: rates.length }
        },
        tx
      );
      return rates;
    });
  }

  async convert(dto: ConvertCurrencyDto) {
    if (dto.fromCurrency === dto.toCurrency) {
      return {
        amount: dto.amount,
        convertedAmount: dto.amount,
        rate: 1,
        rateType: dto.rateType,
        fromCurrency: dto.fromCurrency,
        toCurrency: dto.toCurrency
      };
    }

    this.assertPair(dto.fromCurrency, dto.toCurrency);
    const rate = await this.prisma.exchangeRate.findFirst({
      where: { type: dto.rateType },
      orderBy: { capturedAt: 'desc' }
    });
    if (!rate) {
      throw new NotFoundException('Exchange rate not found for requested type');
    }

    const numericRate = toNumber(rate.rate);
    const convertedAmount =
      dto.fromCurrency === Currency.USD ? dto.amount * numericRate : dto.amount / numericRate;

    return {
      amount: dto.amount,
      convertedAmount: roundMoney(convertedAmount),
      rate: numericRate,
      rateType: dto.rateType,
      fromCurrency: dto.fromCurrency,
      toCurrency: dto.toCurrency,
      capturedAt: rate.capturedAt,
      source: rate.source
    };
  }

  private assertPair(from: Currency, to: Currency) {
    const valid =
      (from === Currency.ARS && to === Currency.USD) || (from === Currency.USD && to === Currency.ARS);
    if (!valid) {
      throw new BadRequestException('Only ARS/USD conversions are supported');
    }
  }

  private buildOrder(
    sortBy = 'capturedAt',
    sortOrder: 'asc' | 'desc' = 'desc'
  ): Prisma.ExchangeRateOrderByWithRelationInput {
    const allowed = new Set(['capturedAt', 'rate', 'type', 'source']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid exchange rate sort field');
    }

    return { [sortBy]: sortOrder };
  }
}
