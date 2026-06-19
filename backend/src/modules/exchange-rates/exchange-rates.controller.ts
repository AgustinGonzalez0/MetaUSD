import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { BulkExchangeRateDto } from './dto/bulk-exchange-rate.dto';
import { ConvertCurrencyDto } from './dto/convert-currency.dto';
import { CreateExchangeRateDto } from './dto/create-exchange-rate.dto';
import { ExchangeRateFiltersDto } from './dto/exchange-rate-filters.dto';
import { ExchangeRatesService } from './exchange-rates.service';

@ApiTags('Exchange Rates')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('exchange-rates')
export class ExchangeRatesController {
  constructor(private readonly exchangeRatesService: ExchangeRatesService) {}

  @Get()
  @ApiOperation({ summary: 'List exchange rate history with filters, pagination and sorting' })
  history(@Query() filters: ExchangeRateFiltersDto) {
    return this.exchangeRatesService.history(filters);
  }

  @Get('latest')
  @ApiOperation({ summary: 'Get latest OFFICIAL, MEP and BLUE exchange rates' })
  latest() {
    return this.exchangeRatesService.latest();
  }

  @Post()
  @ApiOperation({ summary: 'Update one exchange rate and keep history' })
  update(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateExchangeRateDto) {
    return this.exchangeRatesService.update(user.id, dto);
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Update OFFICIAL, MEP and BLUE rates in one operation' })
  bulkUpdate(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkExchangeRateDto) {
    return this.exchangeRatesService.bulkUpdate(user.id, dto);
  }

  @Post('convert')
  @ApiOperation({ summary: 'Convert money between ARS and USD using the selected rate type' })
  convert(@Body() dto: ConvertCurrencyDto) {
    return this.exchangeRatesService.convert(dto);
  }
}
