import { Controller, Get, Query, Res, StreamableFile, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AnnualReportQueryDto, MonthlyReportQueryDto } from './dto/report-query.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('monthly')
  @ApiOperation({ summary: 'Get monthly financial report' })
  monthly(@CurrentUser() user: AuthenticatedUser, @Query() query: MonthlyReportQueryDto) {
    return this.reportsService.monthlySummary(user.id, query);
  }

  @Get('annual')
  @ApiOperation({ summary: 'Get annual financial report' })
  annual(@CurrentUser() user: AuthenticatedUser, @Query() query: AnnualReportQueryDto) {
    return this.reportsService.annualSummary(user.id, query);
  }

  @Get('spending-by-category')
  @ApiOperation({ summary: 'Get annual expenses grouped by category' })
  spendingByCategory(@CurrentUser() user: AuthenticatedUser, @Query() query: AnnualReportQueryDto) {
    return this.reportsService.spendingByCategoryReport(user.id, query);
  }

  @Get('wealth-evolution')
  @ApiOperation({ summary: 'Get net worth evolution by month' })
  wealthEvolution(@CurrentUser() user: AuthenticatedUser, @Query() query: AnnualReportQueryDto) {
    return this.reportsService.wealthEvolution(user.id, query);
  }

  @Get('savings-evolution')
  @ApiOperation({ summary: 'Get savings evolution by month' })
  savingsEvolution(@CurrentUser() user: AuthenticatedUser, @Query() query: AnnualReportQueryDto) {
    return this.reportsService.savingsEvolutionReport(user.id, query);
  }

  @Get('monthly/export/pdf')
  @ApiOperation({ summary: 'Export monthly report as PDF' })
  async exportPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MonthlyReportQueryDto,
    @Res({ passthrough: true }) response: Response
  ) {
    const file = await this.reportsService.exportMonthlyPdf(user.id, query);
    response.set({
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`
    });
    return new StreamableFile(file.buffer);
  }

  @Get('monthly/export/excel')
  @ApiOperation({ summary: 'Export monthly report as Excel' })
  async exportExcel(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: MonthlyReportQueryDto,
    @Res({ passthrough: true }) response: Response
  ) {
    const file = await this.reportsService.exportMonthlyExcel(user.id, query);
    response.set({
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`
    });
    return new StreamableFile(file.buffer);
  }
}
