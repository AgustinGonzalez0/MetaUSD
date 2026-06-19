import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../shared/models/enums.dart';
import '../../../shared/models/page_result.dart';
import '../domain/budget_item.dart';

final budgetsRepositoryProvider = Provider<BudgetsRepository>((ref) {
  return BudgetsRepository(ref.watch(dioProvider));
});

final budgetsProvider = FutureProvider.autoDispose<PageResult<BudgetItem>>((ref) async {
  final now = DateTime.now();
  return ref.watch(budgetsRepositoryProvider).list(year: now.year, month: now.month);
});

class BudgetsRepository {
  const BudgetsRepository(this._dio);

  final Dio _dio;

  Future<PageResult<BudgetItem>> list({required int year, required int month}) async {
    final response = await _dio.get(
      '/budgets',
      queryParameters: {
        'year': year,
        'month': month,
        'limit': 50,
        'sortBy': 'amount',
        'sortOrder': 'desc',
      },
    );
    final data = unwrapData<List<dynamic>>(response);
    return PageResult(
      items: data.map((item) => BudgetItem.fromJson(item as Map<String, dynamic>)).toList(),
      meta: PageMeta.fromJson(unwrapMeta(response)),
    );
  }

  Future<void> create({
    required String categoryId,
    required int month,
    required int year,
    required num amount,
    required Currency currency,
  }) async {
    await _dio.post(
      '/budgets',
      data: {
        'categoryId': categoryId,
        'month': month,
        'year': year,
        'amount': amount,
        'currency': currency.wire,
      },
    );
  }
}
