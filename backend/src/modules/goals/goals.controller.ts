import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateGoalDto } from './dto/create-goal.dto';
import { GoalFiltersDto } from './dto/goal-filters.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { GoalsService } from './goals.service';

@ApiTags('Goals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('goals')
export class GoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  @Get()
  @ApiOperation({ summary: 'List savings goals with progress, filters, pagination and sorting' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: GoalFiltersDto) {
    return this.goalsService.list(user.id, filters);
  }

  @Post()
  @ApiOperation({ summary: 'Create a savings goal' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateGoalDto) {
    return this.goalsService.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a savings goal with computed progress' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.goalsService.get(user.id, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a savings goal' })
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateGoalDto) {
    return this.goalsService.update(user.id, id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Partially update a savings goal' })
  patch(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateGoalDto) {
    return this.goalsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a savings goal' })
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.goalsService.delete(user.id, id);
  }
}
