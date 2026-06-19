import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../storage/token_storage.dart';

final dioProvider = Provider<Dio>((ref) {
  final storage = ref.watch(tokenStorageProvider);
  final dio = Dio(
    BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 20),
      headers: {'Content-Type': 'application/json'},
    ),
  );
  final refreshDio = Dio(BaseOptions(baseUrl: AppConfig.apiBaseUrl));

  dio.interceptors.add(
    QueuedInterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await storage.getAccessToken();
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        final status = error.response?.statusCode;
        final alreadyRetried = error.requestOptions.extra['retried'] == true;
        if (status != 401 || alreadyRetried) {
          handler.next(error);
          return;
        }

        final refreshToken = await storage.getRefreshToken();
        if (refreshToken == null) {
          handler.next(error);
          return;
        }

        try {
          final refreshResponse = await refreshDio.post(
            '/auth/refresh',
            data: {'refreshToken': refreshToken},
          );
          final data = refreshResponse.data['data'] as Map<String, dynamic>;
          await storage.saveTokens(
            accessToken: data['accessToken'] as String,
            refreshToken: data['refreshToken'] as String,
          );
          final retryOptions = error.requestOptions;
          retryOptions.extra['retried'] = true;
          retryOptions.headers['Authorization'] = 'Bearer ${data['accessToken']}';
          handler.resolve(await dio.fetch(retryOptions));
        } catch (_) {
          await storage.clear();
          handler.next(error);
        }
      },
    ),
  );

  return dio;
});

T unwrapData<T>(Response<dynamic> response) {
  final body = response.data;
  if (body is Map<String, dynamic> && body.containsKey('data')) {
    return body['data'] as T;
  }
  return body as T;
}

Map<String, dynamic>? unwrapMeta(Response<dynamic> response) {
  final body = response.data;
  if (body is Map<String, dynamic> && body['meta'] is Map<String, dynamic>) {
    return body['meta'] as Map<String, dynamic>;
  }
  return null;
}
