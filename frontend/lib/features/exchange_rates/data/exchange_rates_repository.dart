import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../shared/models/enums.dart';
import '../domain/exchange_rate_item.dart';

final exchangeRatesRepositoryProvider = Provider<ExchangeRatesRepository>((ref) {
  return ExchangeRatesRepository(ref.watch(dioProvider));
});

final latestRatesProvider = FutureProvider.autoDispose<Map<ExchangeRateType, ExchangeRateItem?>>((ref) async {
  return ref.watch(exchangeRatesRepositoryProvider).latest();
});

class ExchangeRatesRepository {
  const ExchangeRatesRepository(this._dio);

  final Dio _dio;

  Future<Map<ExchangeRateType, ExchangeRateItem?>> latest() async {
    final response = await _dio.get('/exchange-rates/latest');
    final data = unwrapData<Map<String, dynamic>>(response);
    return {
      ExchangeRateType.official: _parse(data['OFFICIAL']),
      ExchangeRateType.mep: _parse(data['MEP']),
      ExchangeRateType.blue: _parse(data['BLUE']),
    };
  }

  Future<void> bulkUpdate({
    required num official,
    required num mep,
    required num blue,
    required String source,
  }) async {
    await _dio.post(
      '/exchange-rates/bulk',
      data: {
        'official': official,
        'mep': mep,
        'blue': blue,
        'source': source,
      },
    );
  }

  Future<Map<String, dynamic>> convert({
    required num amount,
    required Currency from,
    required Currency to,
    required ExchangeRateType type,
  }) async {
    final response = await _dio.post(
      '/exchange-rates/convert',
      data: {
        'amount': amount,
        'fromCurrency': from.wire,
        'toCurrency': to.wire,
        'rateType': type.wire,
      },
    );
    return unwrapData<Map<String, dynamic>>(response);
  }

  ExchangeRateItem? _parse(dynamic value) {
    if (value == null) {
      return null;
    }
    return ExchangeRateItem.fromJson(value as Map<String, dynamic>);
  }
}
