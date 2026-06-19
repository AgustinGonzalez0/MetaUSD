import '../../../shared/models/json_value.dart';

class DashboardSummary {
  const DashboardSummary({
    required this.month,
    required this.netWorth,
    required this.activeGoals,
    required this.activeGoalCount,
  });

  factory DashboardSummary.fromJson(Map<String, dynamic> json) {
    return DashboardSummary(
      month: MonthSummary.fromJson(json['month'] as Map<String, dynamic>),
      netWorth: _numMap(json['netWorth'] as Map<String, dynamic>?),
      activeGoals: (json['activeGoals'] as List<dynamic>? ?? [])
          .map((item) => DashboardGoal.fromJson(item as Map<String, dynamic>))
          .toList(),
      activeGoalCount: json['activeGoalCount'] as int? ?? 0,
    );
  }

  final MonthSummary month;
  final Map<String, num> netWorth;
  final List<DashboardGoal> activeGoals;
  final int activeGoalCount;
}

class MonthSummary {
  const MonthSummary({
    required this.income,
    required this.expense,
    required this.saving,
  });

  factory MonthSummary.fromJson(Map<String, dynamic> json) {
    return MonthSummary(
      income: _numMap(json['income'] as Map<String, dynamic>?),
      expense: _numMap(json['expense'] as Map<String, dynamic>?),
      saving: _numMap(json['saving'] as Map<String, dynamic>?),
    );
  }

  final Map<String, num> income;
  final Map<String, num> expense;
  final Map<String, num> saving;
}

class DashboardGoal {
  const DashboardGoal({
    required this.id,
    required this.title,
    required this.currency,
    required this.remainingAmount,
    required this.progressPercentage,
    required this.estimatedMonthsRemaining,
  });

  factory DashboardGoal.fromJson(Map<String, dynamic> json) {
    return DashboardGoal(
      id: json['id'] as String,
      title: json['title'] as String,
      currency: json['currency'] as String,
      remainingAmount: readNum(json['remainingAmount']),
      progressPercentage: readNum(json['progressPercentage']),
      estimatedMonthsRemaining: json['estimatedMonthsRemaining'] as int? ?? 0,
    );
  }

  final String id;
  final String title;
  final String currency;
  final num remainingAmount;
  final num progressPercentage;
  final int estimatedMonthsRemaining;
}

Map<String, num> _numMap(Map<String, dynamic>? json) {
  return (json ?? {}).map((key, value) => MapEntry(key, readNum(value)));
}
