import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { paginated, paginationParams } from '../../common/utils/pagination';
import { CategoryFiltersDto } from './dto/category-filters.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, filters: CategoryFiltersDto) {
    const { page, limit, skip, take } = paginationParams(filters);
    const where: Prisma.CategoryWhereInput = {
      OR: [{ userId }, { userId: null }],
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.search ? { name: { contains: filters.search, mode: Prisma.QueryMode.insensitive } } : {})
    };
    const orderBy = this.buildOrder(filters.sortBy, filters.sortOrder);
    const [data, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({ where, orderBy, skip, take }),
      this.prisma.category.count({ where })
    ]);

    return paginated(data, page, limit, total);
  }

  async create(userId: string, dto: CreateCategoryDto) {
    await this.assertUnique(userId, dto.name, dto.type);
    return this.prisma.category.create({
      data: {
        userId,
        name: dto.name,
        type: dto.type,
        color: dto.color ?? '#2563EB',
        icon: dto.icon ?? 'category'
      }
    });
  }

  async get(userId: string, id: string) {
    const category = await this.prisma.category.findFirst({
      where: { id, OR: [{ userId }, { userId: null }] }
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async update(userId: string, id: string, dto: UpdateCategoryDto) {
    const category = await this.get(userId, id);
    if (!category.userId) {
      throw new ConflictException('Global categories cannot be modified');
    }

    if (dto.name || dto.type) {
      await this.assertUnique(userId, dto.name ?? category.name, dto.type ?? category.type, id);
    }

    return this.prisma.category.update({
      where: { id },
      data: dto
    });
  }

  async delete(userId: string, id: string) {
    const category = await this.get(userId, id);
    if (!category.userId) {
      throw new ConflictException('Global categories cannot be deleted');
    }

    await this.prisma.category.delete({ where: { id } });
    return { success: true };
  }

  private async assertUnique(userId: string, name: string, type: TransactionType, excludeId?: string) {
    const existing = await this.prisma.category.findFirst({
      where: {
        userId,
        name: { equals: name, mode: Prisma.QueryMode.insensitive },
        type,
        ...(excludeId ? { id: { not: excludeId } } : {})
      }
    });

    if (existing) {
      throw new ConflictException('Category already exists for this type');
    }
  }

  private buildOrder(sortBy = 'name', sortOrder: 'asc' | 'desc' = 'asc'): Prisma.CategoryOrderByWithRelationInput[] {
    const allowed = new Set(['name', 'type', 'createdAt', 'updatedAt']);
    if (!allowed.has(sortBy)) {
      throw new BadRequestException('Invalid category sort field');
    }

    return [{ [sortBy]: sortOrder }, { name: 'asc' }];
  }
}
