import 'package:intl/intl.dart';

String formatMoney(num value, String currency) {
  final symbol = currency == 'USD' ? 'USD' : 'ARS';
  final formatter = NumberFormat.currency(
    locale: 'es_AR',
    symbol: '$symbol ',
    decimalDigits: 2,
  );
  return formatter.format(value);
}
