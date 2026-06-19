import '../../../shared/models/enums.dart';
import '../../../shared/models/json_value.dart';

class GoalItem {
  const GoalItem({
    required this.id,
    required this.title,
    required this.targetAmount,
    required this.currentAmount,
    required this.currency,
    required this.targetDate,
    required this.status,
    required this.progressPercentage,
    required this.remainingAmount,
    required this.requiredMonthlySaving,
    required this.estimatedMonthsRemaining,
    this.description,
  });

  factory GoalItem.fromJson(Map<String, dynamic> json) {
    return GoalItem(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String?,
      targetAmount: readNum(json['targetAmount']),
      currentAmount: readNum(json['currentAmount']),
      currency: CurrencyWire.fromWire(json['currency'] as String),
      targetDate: DateTime.parse(json['targetDate'] as String),
      status: GoalStatusWire.fromWire(json['status'] as String),
      progressPercentage: readNum(json['progressPercentage']),
      remainingAmount: readNum(json['remainingAmount']),
      requiredMonthlySaving: readNum(json['requiredMonthlySaving']),
      estimatedMonthsRemaining: json['estimatedMonthsRemaining'] as int?,
    );
  }

  final String id;
  final String title;
  final String? description;
  final num targetAmount;
  final num currentAmount;
  final Currency currency;
  final DateTime targetDate;
  final GoalStatus status;
  final num progressPercentage;
  final num remainingAmount;
  final num requiredMonthlySaving;
  final int? estimatedMonthsRemaining;
}
