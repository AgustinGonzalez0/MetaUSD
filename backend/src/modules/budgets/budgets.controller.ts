import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { BudgetsService } from './budgets.service';
import { BudgetFiltersDto } from './dto/budget-filters.dto';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

@ApiTags('Budgets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  @ApiOperation({ summary: 'List budgets with accumulated spending, filters, pagination and sorting' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: BudgetFiltersDto) {
    return this.budgetsService.list(user.id, filters);
  }

  @Post()
  @ApiOperation({ summary: 'Create a monthly budget for one category' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBudgetDto) {
    return this.budgetsService.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get budget detail with accumulated spending' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.budgetsService.get(user.id, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a monthly budget' })
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgetsService.update(user.id, id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Partially update a monthly budget' })
  patch(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgetsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a monthly budget' })
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.budgetsService.delete(user.id, id);
  }
}
