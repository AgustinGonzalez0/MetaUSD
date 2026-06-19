import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { roundMoney, toNumber } from '../../common/utils/money';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateMortgageSimulationDto } from './dto/create-mortgage-simulation.dto';
import { MortgageFiltersDto } from './dto/mortgage-filters.dto';

export interface AmortizationRow {
  installment: number;
  payment: number;
  interest: number;
  principal: number;
  remainingBalance: number;
}

@Injectable()
export class MortgageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  async list(userId: string, filters: MortgageFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where: Prisma.MortgageSimulationWhereInput = {
      userId,
      ...(filters.currency ? { currency: filters.currency } : {}),
      ...(filters.from || filters.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: new Date(filters.from) } : {}),
              ...(filters.to ? { lte: new Date(filters.to) } : {})
            }
          }
        : {})
    };
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [data, total] = await this.prisma.$transaction([
      this.prisma.mortgageSimulation.findMany({ where, orderBy, skip, take }),
      this.prisma.mortgageSimulation.count({ where })
    ]);

    return paginated(data, page, limit, total);
  }

  async simulate(userId: string, dto: CreateMortgageSimulationDto) {
    const calculated = this.calculate(dto);
    return this.prisma.$transaction(async (tx) => {
      const simulation = await tx.mortgageSimulation.create({
        data: {
          userId,
          propertyValue: dto.propertyValue,
          downPayment: dto.downPayment,
          annualRate: dto.annualRate,
          termYears: dto.termYears,
          currency: dto.currency,
          monthlyPayment: calculated.monthlyPayment,
          totalCost: calculated.totalCost,
          totalInterest: calculated.totalInterest,
          amortizationJson: calculated.amortizationTable as unknown as Prisma.InputJsonValue
        }
      });
      await this.auditService.record(
        {
          userId,
          action: AuditAction.CREATE_MORTGAGE_SIMULATION,
          entity: 'MortgageSimulation',
          entityId: simulation.id,
          metadata: {
            propertyValue: dto.propertyValue,
            downPayment: dto.downPayment,
            termYears: dto.termYears,
            annualRate: dto.annualRate
          }
        },
        tx
      );

      return {
        ...simulation,
        propertyValue: toNumber(simulation.propertyValue),
        downPayment: toNumber(simulation.downPayment),
        annualRate: toNumber(simulation.annualRate),
        monthlyPayment: toNumber(simulation.monthlyPayment),
        totalCost: toNumber(simulation.totalCost),
        totalInterest: toNumber(simulation.totalInterest),
        amortizationTable: calculated.amortizationTable
      };
    });
  }

  async get(userId: string, id: string) {
    const simulation = await this.prisma.mortgageSimulation.findFirst({ where: { id, userId } });
    if (!simulation) {
      throw new NotFoundException('Mortgage simulation not found');
    }

    return {
      ...simulation,
      propertyValue: toNumber(simulation.propertyValue),
      downPayment: toNumber(simulation.downPayment),
      annualRate: toNumber(simulation.annualRate),
      monthlyPayment: toNumber(simulation.monthlyPayment),
      totalCost: toNumber(simulation.totalCost),
      totalInterest: toNumber(simulation.totalInterest),
      amortizationTable: simulation.amortizationJson
    };
  }

  async delete(userId: string, id: string) {
    const simulation = await this.prisma.mortgageSimulation.findFirst({ where: { id, userId } });
    if (!simulation) {
      throw new NotFoundException('Mortgage simulation not found');
    }

    await this.prisma.mortgageSimulation.delete({ where: { id } });
    return { success: true };
  }

  calculate(dto: CreateMortgageSimulationDto) {
    if (dto.downPayment >= dto.propertyValue) {
      throw new BadRequestException('Down payment must be lower than property value');
    }

    const principal = dto.propertyValue - dto.downPayment;
    const months = dto.termYears * 12;
    const monthlyRate = dto.annualRate / 100 / 12;
    const monthlyPayment =
      monthlyRate === 0
        ? principal / months
        : (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
          (Math.pow(1 + monthlyRate, months) - 1);
    let balance = principal;
    const amortizationTable: AmortizationRow[] = [];

    for (let installment = 1; installment <= months; installment += 1) {
      const interest = balance * monthlyRate;
      const principalPayment = monthlyRate === 0 ? monthlyPayment : monthlyPayment - interest;
      balance = Math.max(0, balance - principalPayment);
      amortizationTable.push({
        installment,
        payment: roundMoney(monthlyPayment),
        interest: roundMoney(interest),
        principal: roundMoney(principalPayment),
        remainingBalance: roundMoney(balance)
      });
    }

    const totalCost = monthlyPayment * months + dto.downPayment;
    const totalInterest = monthlyPayment * months - principal;

    return {
      loanAmount: roundMoney(principal),
      monthlyPayment: roundMoney(monthlyPayment),
      totalCost: roundMoney(totalCost),
      totalInterest: roundMoney(totalInterest),
      amortizationTable
    };
  }

  private buildOrder(
    sortBy = 'createdAt',
    sortOrder: 'asc' | 'desc' = 'desc'
  ): Prisma.MortgageSimulationOrderByWithRelationInput {
    const allowed = new Set(['createdAt', 'propertyValue', 'downPayment', 'annualRate', 'termYears', 'monthlyPayment']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid mortgage simulation sort field');
    }

    return { [sortBy]: sortOrder };
  }
}
