import { Injectable } from '@nestjs/common';
import { AuditAction, Currency, TransactionType } from '@prisma/client';
import PDFDocument = require('pdfkit');
import * as ExcelJS from 'exceljs';
import { monthRange, yearRange } from '../../common/utils/date-range';
import { roundMoney } from '../../common/utils/money';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AnnualReportQueryDto, MonthlyReportQueryDto } from './dto/report-query.dto';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async monthlySummary(userId: string, query: MonthlyReportQueryDto) {
    const { start, end } = monthRange(query.year, query.month);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: start, lt: end },
        ...(query.currency ? { currency: query.currency } : {})
      },
      include: { category: true },
      orderBy: { date: 'asc' }
    });

    const totals = this.totalsByCurrency(transactions);
    const spendingByCategory = this.spendingByCategory(transactions);

    return {
      year: query.year,
      month: query.month,
      totals,
      spendingByCategory,
      transactionCount: transactions.length
    };
  }

  async annualSummary(userId: string, query: AnnualReportQueryDto) {
    const { start, end } = yearRange(query.year);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: start, lt: end },
        ...(query.currency ? { currency: query.currency } : {})
      },
      include: { category: true },
      orderBy: { date: 'asc' }
    });

    const monthly = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const monthTransactions = transactions.filter((tx) => tx.date.getUTCMonth() + 1 === month);
      return {
        month,
        totals: this.totalsByCurrency(monthTransactions),
        spendingByCategory: this.spendingByCategory(monthTransactions)
      };
    });

    return {
      year: query.year,
      totals: this.totalsByCurrency(transactions),
      monthly,
      spendingByCategory: this.spendingByCategory(transactions),
      savingsEvolution: this.savingsEvolution(transactions),
      netWorthEvolution: this.netWorthEvolution(transactions)
    };
  }

  async spendingByCategoryReport(userId: string, query: AnnualReportQueryDto) {
    const { start, end } = yearRange(query.year);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        userId,
        type: TransactionType.EXPENSE,
        date: { gte: start, lt: end },
        ...(query.currency ? { currency: query.currency } : {})
      },
      include: { category: true }
    });

    return {
      year: query.year,
      categories: this.spendingByCategory(transactions)
    };
  }

  async wealthEvolution(userId: string, query: AnnualReportQueryDto) {
    const { start, end } = yearRange(query.year);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: start, lt: end },
        ...(query.currency ? { currency: query.currency } : {})
      },
      orderBy: { date: 'asc' }
    });

    return {
      year: query.year,
      points: this.netWorthEvolution(transactions)
    };
  }

  async savingsEvolutionReport(userId: string, query: AnnualReportQueryDto) {
    const { start, end } = yearRange(query.year);
    const transactions = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: start, lt: end },
        ...(query.currency ? { currency: query.currency } : {})
      },
      orderBy: { date: 'asc' }
    });

    return {
      year: query.year,
      points: this.savingsEvolution(transactions)
    };
  }

  async exportMonthlyPdf(userId: string, query: MonthlyReportQueryDto) {
    const summary = await this.monthlySummary(userId, query);
    await this.auditService.record({
      userId,
      action: AuditAction.EXPORT_REPORT,
      entity: 'Report',
      metadata: { format: 'pdf', year: query.year, month: query.month }
    });

    const doc = new PDFDocument({ margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    doc.fontSize(20).text('MetaUSD - Reporte mensual');
    doc.moveDown();
    doc.fontSize(12).text(`Periodo: ${query.month}/${query.year}`);
    doc.moveDown();
    doc.text('Totales');
    Object.entries(summary.totals).forEach(([currency, total]) => {
      doc.text(
        `${currency}: ingresos ${total.income.toFixed(2)} | gastos ${total.expense.toFixed(2)} | ahorro ${total.savings.toFixed(2)}`
      );
    });
    doc.moveDown();
    doc.text('Gastos por categoria');
    summary.spendingByCategory.forEach((item) => {
      doc.text(`${item.categoryName}: ${item.amount.toFixed(2)} ${item.currency}`);
    });
    doc.end();

    return {
      buffer: await done,
      filename: `metausd-reporte-${query.year}-${query.month}.pdf`,
      contentType: 'application/pdf'
    };
  }

  async exportMonthlyExcel(userId: string, query: MonthlyReportQueryDto) {
    const summary = await this.monthlySummary(userId, query);
    await this.auditService.record({
      userId,
      action: AuditAction.EXPORT_REPORT,
      entity: 'Report',
      metadata: { format: 'xlsx', year: query.year, month: query.month }
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'MetaUSD';
    const totals = workbook.addWorksheet('Totales');
    totals.columns = [
      { header: 'Moneda', key: 'currency', width: 12 },
      { header: 'Ingresos', key: 'income', width: 16 },
      { header: 'Gastos', key: 'expense', width: 16 },
      { header: 'Ahorro', key: 'savings', width: 16 }
    ];
    Object.entries(summary.totals).forEach(([currency, total]) => {
      totals.addRow({ currency, ...total });
    });

    const categories = workbook.addWorksheet('Gastos por categoria');
    categories.columns = [
      { header: 'Categoria', key: 'categoryName', width: 24 },
      { header: 'Moneda', key: 'currency', width: 12 },
      { header: 'Monto', key: 'amount', width: 16 },
      { header: 'Cantidad', key: 'count', width: 12 }
    ];
    summary.spendingByCategory.forEach((row) => categories.addRow(row));
    const buffer = await workbook.xlsx.writeBuffer();

    return {
      buffer: Buffer.from(buffer),
      filename: `metausd-reporte-${query.year}-${query.month}.xlsx`,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };
  }

  private totalsByCurrency(transactions: Array<{ type: TransactionType; amount: unknown; currency: Currency }>) {
    return transactions.reduce<Record<string, { income: number; expense: number; savings: number }>>((acc, tx) => {
      acc[tx.currency] ??= { income: 0, expense: 0, savings: 0 };
      const amount = Number(tx.amount);
      if (tx.type === TransactionType.INCOME) {
        acc[tx.currency].income += amount;
      } else {
        acc[tx.currency].expense += amount;
      }
      acc[tx.currency].income = roundMoney(acc[tx.currency].income);
      acc[tx.currency].expense = roundMoney(acc[tx.currency].expense);
      acc[tx.currency].savings = roundMoney(acc[tx.currency].income - acc[tx.currency].expense);
      return acc;
    }, {});
  }

  private spendingByCategory(
    transactions: Array<{
      type: TransactionType;
      amount: unknown;
      currency: Currency;
      category?: { id: string; name: string } | null;
    }>
  ) {
    const map = new Map<string, { categoryId: string | null; categoryName: string; currency: Currency; amount: number; count: number }>();
    transactions
      .filter((tx) => tx.type === TransactionType.EXPENSE)
      .forEach((tx) => {
        const key = `${tx.category?.id ?? 'uncategorized'}:${tx.currency}`;
        const current =
          map.get(key) ??
          {
            categoryId: tx.category?.id ?? null,
            categoryName: tx.category?.name ?? 'Sin categoria',
            currency: tx.currency,
            amount: 0,
            count: 0
          };
        current.amount = roundMoney(current.amount + Number(tx.amount));
        current.count += 1;
        map.set(key, current);
      });

    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }

  private savingsEvolution(transactions: Array<{ type: TransactionType; amount: unknown; currency: Currency; date: Date }>) {
    const points = Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      byCurrency: {} as Record<string, { income: number; expense: number; savings: number }>
    }));
    transactions.forEach((tx) => {
      const point = points[tx.date.getUTCMonth()];
      point.byCurrency[tx.currency] ??= { income: 0, expense: 0, savings: 0 };
      if (tx.type === TransactionType.INCOME) {
        point.byCurrency[tx.currency].income += Number(tx.amount);
      } else {
        point.byCurrency[tx.currency].expense += Number(tx.amount);
      }
      point.byCurrency[tx.currency].savings = roundMoney(
        point.byCurrency[tx.currency].income - point.byCurrency[tx.currency].expense
      );
    });

    return points;
  }

  private netWorthEvolution(transactions: Array<{ type: TransactionType; amount: unknown; currency: Currency; date: Date }>) {
    const running: Record<string, number> = {};
    return this.savingsEvolution(transactions).map((point) => {
      Object.entries(point.byCurrency).forEach(([currency, total]) => {
        running[currency] = roundMoney((running[currency] ?? 0) + total.savings);
      });
      return {
        month: point.month,
        byCurrency: { ...running }
      };
    });
  }
}
