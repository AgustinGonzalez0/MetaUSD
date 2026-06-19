import '../../../shared/models/enums.dart';
import '../../../shared/models/json_value.dart';
import 'category_item.dart';

class TransactionItem {
  const TransactionItem({
    required this.id,
    required this.type,
    required this.amount,
    required this.currency,
    required this.date,
    this.description,
    this.category,
  });

  factory TransactionItem.fromJson(Map<String, dynamic> json) {
    return TransactionItem(
      id: json['id'] as String,
      type: TransactionTypeWire.fromWire(json['type'] as String),
      amount: readNum(json['amount']),
      currency: CurrencyWire.fromWire(json['currency'] as String),
      description: json['description'] as String?,
      date: DateTime.parse(json['date'] as String),
      category: json['category'] == null ? null : CategoryItem.fromJson(json['category'] as Map<String, dynamic>),
    );
  }

  final String id;
  final TransactionType type;
  final num amount;
  final Currency currency;
  final String? description;
  final DateTime date;
  final CategoryItem? category;
}
