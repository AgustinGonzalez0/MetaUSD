import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../shared/models/enums.dart';
import '../../../shared/models/page_result.dart';
import '../domain/goal_item.dart';

final goalsRepositoryProvider = Provider<GoalsRepository>((ref) {
  return GoalsRepository(ref.watch(dioProvider));
});

final goalsProvider = FutureProvider.autoDispose<PageResult<GoalItem>>((ref) async {
  return ref.watch(goalsRepositoryProvider).list();
});

class GoalsRepository {
  const GoalsRepository(this._dio);

  final Dio _dio;

  Future<PageResult<GoalItem>> list() async {
    final response = await _dio.get(
      '/goals',
      queryParameters: {'limit': 50, 'sortBy': 'targetDate', 'sortOrder': 'asc'},
    );
    final data = unwrapData<List<dynamic>>(response);
    return PageResult(
      items: data.map((item) => GoalItem.fromJson(item as Map<String, dynamic>)).toList(),
      meta: PageMeta.fromJson(unwrapMeta(response)),
    );
  }

  Future<void> create({
    required String title,
    required num targetAmount,
    required num currentAmount,
    required Currency currency,
    required DateTime targetDate,
    String? description,
  }) async {
    await _dio.post(
      '/goals',
      data: {
        'title': title,
        'description': description,
        'targetAmount': targetAmount,
        'currentAmount': currentAmount,
        'currency': currency.wire,
        'targetDate': targetDate.toUtc().toIso8601String(),
      },
    );
  }

  Future<void> cancel(String id) async {
    await _dio.patch('/goals/$id', data: {'status': GoalStatus.canceled.wire});
  }
}
