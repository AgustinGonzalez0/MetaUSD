import { ApiProperty } from '@nestjs/swagger';
import { Currency, ExchangeRateType } from '@prisma/client';
import { IsEnum, IsNumber, IsPositive, IsString, MinLength } from 'class-validator';

export class CreateExchangeRateDto {
  @ApiProperty({ enum: Currency, default: Currency.ARS })
  @IsEnum(Currency)
  baseCurrency: Currency = Currency.ARS;

  @ApiProperty({ enum: Currency, default: Currency.USD })
  @IsEnum(Currency)
  quoteCurrency: Currency = Currency.USD;

  @ApiProperty({ enum: ExchangeRateType })
  @IsEnum(ExchangeRateType)
  type: ExchangeRateType;

  @ApiProperty({ example: 1250.5, description: 'ARS needed to buy 1 USD for this rate type.' })
  @IsNumber()
  @IsPositive()
  rate: number;

  @ApiProperty({ example: 'admin-panel' })
  @IsString()
  @MinLength(2)
  source: string;
}
