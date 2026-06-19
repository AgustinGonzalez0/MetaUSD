import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../domain/category_item.dart';

final categoriesRepositoryProvider = Provider<CategoriesRepository>((ref) {
  return CategoriesRepository(ref.watch(dioProvider));
});

final categoriesProvider = FutureProvider.autoDispose<List<CategoryItem>>((ref) async {
  return ref.watch(categoriesRepositoryProvider).list();
});

class CategoriesRepository {
  const CategoriesRepository(this._dio);

  final Dio _dio;

  Future<List<CategoryItem>> list() async {
    final response = await _dio.get('/categories', queryParameters: {'limit': 100, 'sortBy': 'name'});
    final data = unwrapData<List<dynamic>>(response);
    return data.map((item) => CategoryItem.fromJson(item as Map<String, dynamic>)).toList();
  }
}
