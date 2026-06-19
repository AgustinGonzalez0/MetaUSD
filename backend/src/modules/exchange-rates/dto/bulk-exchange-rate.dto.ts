import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive, IsString, MinLength } from 'class-validator';

export class BulkExchangeRateDto {
  @ApiProperty({ example: 950.25 })
  @IsNumber()
  @IsPositive()
  official: number;

  @ApiProperty({ example: 1220.5 })
  @IsNumber()
  @IsPositive()
  mep: number;

  @ApiProperty({ example: 1280.75 })
  @IsNumber()
  @IsPositive()
  blue: number;

  @ApiProperty({ example: 'manual' })
  @IsString()
  @MinLength(2)
  source: string;
}
