enum Currency { ars, usd }

enum TransactionType { income, expense }

enum GoalStatus { active, completed, canceled }

enum ExchangeRateType { official, mep, blue }

extension CurrencyWire on Currency {
  String get wire => switch (this) {
        Currency.ars => 'ARS',
        Currency.usd => 'USD',
      };

  static Currency fromWire(String value) => switch (value) {
        'USD' => Currency.usd,
        _ => Currency.ars,
      };
}

extension TransactionTypeWire on TransactionType {
  String get wire => switch (this) {
        TransactionType.income => 'INCOME',
        TransactionType.expense => 'EXPENSE',
      };

  static TransactionType fromWire(String value) => switch (value) {
        'EXPENSE' => TransactionType.expense,
        _ => TransactionType.income,
      };
}

extension GoalStatusWire on GoalStatus {
  String get wire => switch (this) {
        GoalStatus.active => 'ACTIVE',
        GoalStatus.completed => 'COMPLETED',
        GoalStatus.canceled => 'CANCELED',
      };

  static GoalStatus fromWire(String value) => switch (value) {
        'COMPLETED' => GoalStatus.completed,
        'CANCELED' => GoalStatus.canceled,
        _ => GoalStatus.active,
      };
}

extension ExchangeRateTypeWire on ExchangeRateType {
  String get wire => switch (this) {
        ExchangeRateType.official => 'OFFICIAL',
        ExchangeRateType.mep => 'MEP',
        ExchangeRateType.blue => 'BLUE',
      };

  static ExchangeRateType fromWire(String value) => switch (value) {
        'MEP' => ExchangeRateType.mep,
        'BLUE' => ExchangeRateType.blue,
        _ => ExchangeRateType.official,
      };
}
