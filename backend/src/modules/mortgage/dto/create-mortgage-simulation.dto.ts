import { ApiProperty } from '@nestjs/swagger';
import { Currency } from '@prisma/client';
import { IsEnum, IsInt, IsNumber, Max, Min } from 'class-validator';

export class CreateMortgageSimulationDto {
  @ApiProperty({ example: 120000 })
  @IsNumber()
  @Min(1)
  propertyValue: number;

  @ApiProperty({ example: 30000 })
  @IsNumber()
  @Min(0)
  downPayment: number;

  @ApiProperty({ example: 7.5, description: 'Annual nominal rate as percentage.' })
  @IsNumber()
  @Min(0)
  @Max(100)
  annualRate: number;

  @ApiProperty({ example: 20 })
  @IsInt()
  @Min(1)
  @Max(40)
  termYears: number;

  @ApiProperty({ enum: Currency })
  @IsEnum(Currency)
  currency: Currency;
}
