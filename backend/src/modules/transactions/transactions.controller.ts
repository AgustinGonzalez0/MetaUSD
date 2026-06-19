import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { MonthlyTransactionSummaryDto } from './dto/monthly-transaction-summary.dto';
import { TransactionFiltersDto } from './dto/transaction-filters.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { TransactionsService } from './transactions.service';

@ApiTags('Transactions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get()
  @ApiOperation({ summary: 'List transactions with filters, pagination and sorting' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: TransactionFiltersDto) {
    return this.transactionsService.list(user.id, filters);
  }

  @Get('summary/monthly')
  @ApiOperation({ summary: 'Get monthly income, expense and savings summary' })
  monthlySummary(@CurrentUser() user: AuthenticatedUser, @Query() query: MonthlyTransactionSummaryDto) {
    return this.transactionsService.monthlySummary(user.id, query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a transaction' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTransactionDto) {
    return this.transactionsService.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a transaction by id' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.transactionsService.get(user.id, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a transaction' })
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateTransactionDto) {
    return this.transactionsService.update(user.id, id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Partially update a transaction' })
  patch(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateTransactionDto) {
    return this.transactionsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a transaction' })
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.transactionsService.delete(user.id, id);
  }
}
