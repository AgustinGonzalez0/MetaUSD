import { ApiPropertyOptional } from '@nestjs/swagger';
import { Currency, GoalStatus } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class GoalFiltersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: GoalStatus })
  @IsOptional()
  @IsEnum(GoalStatus)
  status?: GoalStatus;

  @ApiPropertyOptional({ enum: Currency })
  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  targetFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  targetTo?: string;
}
