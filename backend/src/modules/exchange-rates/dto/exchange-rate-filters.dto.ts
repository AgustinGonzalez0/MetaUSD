import { ApiPropertyOptional } from '@nestjs/swagger';
import { ExchangeRateType } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ExchangeRateFiltersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ExchangeRateType })
  @IsOptional()
  @IsEnum(ExchangeRateType)
  type?: ExchangeRateType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}
