import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../shared/models/enums.dart';
import '../../../shared/models/page_result.dart';
import '../domain/transaction_item.dart';

final transactionsRepositoryProvider = Provider<TransactionsRepository>((ref) {
  return TransactionsRepository(ref.watch(dioProvider));
});

final transactionsProvider = FutureProvider.autoDispose<PageResult<TransactionItem>>((ref) async {
  return ref.watch(transactionsRepositoryProvider).list();
});

final monthlyTransactionSummaryProvider = FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  final now = DateTime.now();
  return ref.watch(transactionsRepositoryProvider).monthlySummary(year: now.year, month: now.month);
});

class TransactionsRepository {
  const TransactionsRepository(this._dio);

  final Dio _dio;

  Future<PageResult<TransactionItem>> list({int page = 1}) async {
    final response = await _dio.get(
      '/transactions',
      queryParameters: {
        'page': page,
        'limit': 30,
        'sortBy': 'date',
        'sortOrder': 'desc',
      },
    );
    final data = unwrapData<List<dynamic>>(response);
    return PageResult(
      items: data.map((item) => TransactionItem.fromJson(item as Map<String, dynamic>)).toList(),
      meta: PageMeta.fromJson(unwrapMeta(response)),
    );
  }

  Future<Map<String, dynamic>> monthlySummary({required int year, required int month}) async {
    final response = await _dio.get(
      '/transactions/summary/monthly',
      queryParameters: {'year': year, 'month': month},
    );
    return unwrapData<Map<String, dynamic>>(response);
  }

  Future<void> create({
    required TransactionType type,
    required num amount,
    required Currency currency,
    required DateTime date,
    String? categoryId,
    String? description,
  }) async {
    await _dio.post(
      '/transactions',
      data: {
        'type': type.wire,
        'categoryId': categoryId,
        'amount': amount,
        'currency': currency.wire,
        'description': description,
        'date': date.toUtc().toIso8601String(),
      },
    );
  }
}
