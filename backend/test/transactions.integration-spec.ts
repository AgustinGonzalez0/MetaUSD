import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApiResponseInterceptor } from '../src/common/interceptors/api-response.interceptor';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { BudgetsService } from '../src/modules/budgets/budgets.service';
import { TransactionsController } from '../src/modules/transactions/transactions.controller';
import { TransactionsService } from '../src/modules/transactions/transactions.service';

describe('Transactions integration', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const prisma = {
      $transaction: jest.fn((input) => (Array.isArray(input) ? Promise.all(input) : input({}))),
      transaction: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0)
      }
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        TransactionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: BudgetsService, useValue: { evaluateBudgetForCategory: jest.fn() } },
        { provide: AuditService, useValue: { record: jest.fn() } }
      ]
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context) => {
          context.switchToHttp().getRequest().user = { id: 'user-1', email: 'user@metausd.com' };
          return true;
        }
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the API envelope for paginated transaction lists', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/transactions')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toEqual({
          data: [],
          meta: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false
          },
          errors: null
        });
      });
  });
});
