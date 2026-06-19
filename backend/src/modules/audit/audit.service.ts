import { Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditContext {
  userId?: string | null;
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(context: AuditContext, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.auditLog.create({
      data: {
        userId: context.userId ?? null,
        action: context.action,
        entity: context.entity,
        entityId: context.entityId ?? null,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        metadata: context.metadata as Prisma.InputJsonValue | undefined
      }
    });
  }
}
