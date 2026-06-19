import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/storage/token_storage.dart';
import '../domain/user_profile.dart';

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(
    dio: ref.watch(dioProvider),
    storage: ref.watch(tokenStorageProvider),
  );
});

class AuthRepository {
  const AuthRepository({required this.dio, required this.storage});

  final Dio dio;
  final TokenStorage storage;

  Future<UserProfile> login({required String email, required String password}) async {
    final response = await dio.post('/auth/login', data: {'email': email, 'password': password});
    final data = unwrapData<Map<String, dynamic>>(response);
    await storage.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    return UserProfile.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<UserProfile> register({
    required String email,
    required String firstName,
    required String lastName,
    required String password,
  }) async {
    final response = await dio.post(
      '/auth/register',
      data: {
        'email': email,
        'firstName': firstName,
        'lastName': lastName,
        'password': password,
      },
    );
    final data = unwrapData<Map<String, dynamic>>(response);
    await storage.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    return UserProfile.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<UserProfile?> restoreSession() async {
    final token = await storage.getAccessToken();
    if (token == null) {
      return null;
    }
    final response = await dio.get('/users/me');
    return UserProfile.fromJson(unwrapData<Map<String, dynamic>>(response));
  }

  Future<void> logout() async {
    try {
      await dio.post('/auth/logout');
    } finally {
      await storage.clear();
    }
  }
}
