import '../../../shared/models/enums.dart';
import '../../../shared/models/json_value.dart';
import '../../transactions/domain/category_item.dart';

class BudgetItem {
  const BudgetItem({
    required this.id,
    required this.month,
    required this.year,
    required this.amount,
    required this.currency,
    required this.spent,
    required this.remaining,
    required this.progress,
    required this.exceeded,
    required this.category,
  });

  factory BudgetItem.fromJson(Map<String, dynamic> json) {
    return BudgetItem(
      id: json['id'] as String,
      month: json['month'] as int,
      year: json['year'] as int,
      amount: readNum(json['amount']),
      currency: CurrencyWire.fromWire(json['currency'] as String),
      spent: readNum(json['spent']),
      remaining: readNum(json['remaining']),
      progress: readNum(json['progress']),
      exceeded: json['exceeded'] as bool? ?? false,
      category: CategoryItem.fromJson(json['category'] as Map<String, dynamic>),
    );
  }

  final String id;
  final int month;
  final int year;
  final num amount;
  final Currency currency;
  final num spent;
  final num remaining;
  final num progress;
  final bool exceeded;
  final CategoryItem category;
}
