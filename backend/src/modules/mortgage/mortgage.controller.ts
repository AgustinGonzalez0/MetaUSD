import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateMortgageSimulationDto } from './dto/create-mortgage-simulation.dto';
import { MortgageFiltersDto } from './dto/mortgage-filters.dto';
import { MortgageService } from './mortgage.service';

@ApiTags('Mortgage Simulator')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('mortgage')
export class MortgageController {
  constructor(private readonly mortgageService: MortgageService) {}

  @Get()
  @ApiOperation({ summary: 'List saved mortgage simulations with filters, pagination and sorting' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: MortgageFiltersDto) {
    return this.mortgageService.list(user.id, filters);
  }

  @Post('simulate')
  @ApiOperation({ summary: 'Create a mortgage simulation using French amortization' })
  simulate(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateMortgageSimulationDto) {
    return this.mortgageService.simulate(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a mortgage simulation and its amortization table' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.mortgageService.get(user.id, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a saved mortgage simulation' })
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.mortgageService.delete(user.id, id);
  }
}
