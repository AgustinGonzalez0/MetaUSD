import { ApiProperty } from '@nestjs/swagger';
import { Currency, ExchangeRateType } from '@prisma/client';
import { IsEnum, IsNumber, IsPositive } from 'class-validator';

export class ConvertCurrencyDto {
  @ApiProperty({ example: 100000 })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({ enum: Currency })
  @IsEnum(Currency)
  fromCurrency: Currency;

  @ApiProperty({ enum: Currency })
  @IsEnum(Currency)
  toCurrency: Currency;

  @ApiProperty({ enum: ExchangeRateType })
  @IsEnum(ExchangeRateType)
  rateType: ExchangeRateType;
}
