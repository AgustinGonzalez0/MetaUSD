import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CategoriesService } from './categories.service';
import { CategoryFiltersDto } from './dto/category-filters.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List categories with filters, pagination and sorting' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: CategoryFiltersDto) {
    return this.categoriesService.list(user.id, filters);
  }

  @Post()
  @ApiOperation({ summary: 'Create a category' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a category by id' })
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.categoriesService.get(user.id, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a category' })
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.update(user.id, id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Partially update a category' })
  patch(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.categoriesService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a category' })
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.categoriesService.delete(user.id, id);
  }
}
