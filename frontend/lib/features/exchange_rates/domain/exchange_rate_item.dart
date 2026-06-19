import '../../../shared/models/enums.dart';
import '../../../shared/models/json_value.dart';

class ExchangeRateItem {
  const ExchangeRateItem({
    required this.id,
    required this.type,
    required this.rate,
    required this.source,
    required this.capturedAt,
  });

  factory ExchangeRateItem.fromJson(Map<String, dynamic> json) {
    return ExchangeRateItem(
      id: json['id'] as String,
      type: ExchangeRateTypeWire.fromWire(json['type'] as String),
      rate: readNum(json['rate']),
      source: json['source'] as String,
      capturedAt: DateTime.parse(json['capturedAt'] as String),
    );
  }

  final String id;
  final ExchangeRateType type;
  final num rate;
  final String source;
  final DateTime capturedAt;
}
