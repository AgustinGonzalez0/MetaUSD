import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/auth_repository.dart';
import '../domain/user_profile.dart';

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  return AuthController(ref.watch(authRepositoryProvider));
});

class AuthState {
  const AuthState({
    required this.isLoading,
    this.user,
    this.error,
  });

  const AuthState.loading() : this(isLoading: true);

  final bool isLoading;
  final UserProfile? user;
  final String? error;

  bool get isAuthenticated => user != null;

  AuthState copyWith({bool? isLoading, UserProfile? user, String? error, bool clearUser = false}) {
    return AuthState(
      isLoading: isLoading ?? this.isLoading,
      user: clearUser ? null : user ?? this.user,
      error: error,
    );
  }
}

class AuthController extends StateNotifier<AuthState> {
  AuthController(this._repository) : super(const AuthState.loading()) {
    restore();
  }

  final AuthRepository _repository;

  Future<void> restore() async {
    try {
      final user = await _repository.restoreSession();
      state = AuthState(isLoading: false, user: user);
    } catch (error) {
      state = AuthState(isLoading: false, error: error.toString());
    }
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true);
    try {
      final user = await _repository.login(email: email, password: password);
      state = AuthState(isLoading: false, user: user);
      return true;
    } catch (error) {
      state = AuthState(isLoading: false, error: error.toString(), clearUser: true);
      return false;
    }
  }

  Future<bool> register(String email, String firstName, String lastName, String password) async {
    state = state.copyWith(isLoading: true);
    try {
      final user = await _repository.register(
        email: email,
        firstName: firstName,
        lastName: lastName,
        password: password,
      );
      state = AuthState(isLoading: false, user: user);
      return true;
    } catch (error) {
      state = AuthState(isLoading: false, error: error.toString(), clearUser: true);
      return false;
    }
  }

  Future<void> logout() async {
    await _repository.logout();
    state = const AuthState(isLoading: false);
  }
}
