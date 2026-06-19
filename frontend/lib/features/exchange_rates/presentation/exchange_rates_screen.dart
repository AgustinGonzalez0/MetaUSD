import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../shared/models/enums.dart';
import '../../../shared/models/json_value.dart';
import '../../../shared/models/money.dart';
import '../../../shared/widgets/async_value_view.dart';
import '../data/exchange_rates_repository.dart';

class ExchangeRatesScreen extends ConsumerWidget {
  const ExchangeRatesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final latest = ref.watch(latestRatesProvider);
    return Padding(
      padding: const EdgeInsets.all(24),
      child: ListView(
        children: [
          Row(
            children: [
              Expanded(child: Text('Cotizaciones', style: Theme.of(context).textTheme.headlineSmall)),
              FilledButton.icon(
                onPressed: () => showModalBottomSheet<void>(
                  context: context,
                  isScrollControlled: true,
                  builder: (_) => const _RatesForm(),
                ),
                icon: const Icon(Icons.update),
                label: const Text('Actualizar'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          AsyncValueView(
            value: latest,
            data: (rates) => LayoutBuilder(
              builder: (context, constraints) {
                final columns = constraints.maxWidth > 760 ? 3 : 1;
                return GridView.count(
                  crossAxisCount: columns,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                  childAspectRatio: 2.5,
                  children: ExchangeRateType.values.map((type) {
                    final rate = rates[type];
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(type.wire, style: Theme.of(context).textTheme.titleMedium),
                            const SizedBox(height: 8),
                            Text(rate == null ? 'Sin datos' : formatMoney(rate.rate, 'ARS')),
                            if (rate != null)
                              Text(
                                DateFormat.yMd('es_AR').add_Hm().format(rate.capturedAt),
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
                );
              },
            ),
          ),
          const SizedBox(height: 24),
          const _ConverterCard(),
        ],
      ),
    );
  }
}

class _RatesForm extends ConsumerStatefulWidget {
  const _RatesForm();

  @override
  ConsumerState<_RatesForm> createState() => _RatesFormState();
}

class _RatesFormState extends ConsumerState<_RatesForm> {
  final _formKey = GlobalKey<FormState>();
  final _official = TextEditingController();
  final _mep = TextEditingController();
  final _blue = TextEditingController();
  final _source = TextEditingController(text: 'manual');
  bool _saving = false;

  @override
  void dispose() {
    _official.dispose();
    _mep.dispose();
    _blue.dispose();
    _source.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 24,
        right: 24,
        top: 24,
        bottom: MediaQuery.viewInsetsOf(context).bottom + 24,
      ),
      child: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Actualizar cotizaciones', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            _moneyField(_official, 'Oficial'),
            const SizedBox(height: 12),
            _moneyField(_mep, 'MEP'),
            const SizedBox(height: 12),
            _moneyField(_blue, 'Blue'),
            const SizedBox(height: 12),
            TextFormField(
              controller: _source,
              decoration: const InputDecoration(labelText: 'Fuente'),
              validator: (value) => value != null && value.length >= 2 ? null : 'Requerido',
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _saving ? null : _save,
              icon: const Icon(Icons.save),
              label: Text(_saving ? 'Guardando...' : 'Guardar'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _moneyField(TextEditingController controller, String label) {
    return TextFormField(
      controller: controller,
      decoration: InputDecoration(labelText: label),
      keyboardType: TextInputType.number,
      validator: (value) => (num.tryParse(value ?? '') ?? 0) > 0 ? null : 'Monto invalido',
    );
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }
    setState(() => _saving = true);
    try {
      await ref.read(exchangeRatesRepositoryProvider).bulkUpdate(
            official: num.parse(_official.text),
            mep: num.parse(_mep.text),
            blue: num.parse(_blue.text),
            source: _source.text,
          );
      ref.invalidate(latestRatesProvider);
      if (mounted) {
        Navigator.of(context).pop();
      }
    } finally {
      if (mounted) {
        setState(() => _saving = false);
      }
    }
  }
}

class _ConverterCard extends ConsumerStatefulWidget {
  const _ConverterCard();

  @override
  ConsumerState<_ConverterCard> createState() => _ConverterCardState();
}

class _ConverterCardState extends ConsumerState<_ConverterCard> {
  final _amount = TextEditingController();
  Currency _from = Currency.ars;
  Currency _to = Currency.usd;
  ExchangeRateType _type = ExchangeRateType.blue;
  num? _converted;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Conversor', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: [
                SizedBox(
                  width: 180,
                  child: TextField(
                    controller: _amount,
                    decoration: const InputDecoration(labelText: 'Monto'),
                    keyboardType: TextInputType.number,
                  ),
                ),
                SizedBox(width: 140, child: _currencyDropdown(_from, (value) => setState(() => _from = value))),
                SizedBox(width: 140, child: _currencyDropdown(_to, (value) => setState(() => _to = value))),
                SizedBox(
                  width: 160,
                  child: DropdownButtonFormField<ExchangeRateType>(
                    value: _type,
                    decoration: const InputDecoration(labelText: 'Tipo'),
                    items: ExchangeRateType.values.map((item) => DropdownMenuItem(value: item, child: Text(item.wire))).toList(),
                    onChanged: (value) => setState(() => _type = value ?? ExchangeRateType.blue),
                  ),
                ),
                FilledButton.icon(
                  onPressed: _convert,
                  icon: const Icon(Icons.currency_exchange),
                  label: const Text('Convertir'),
                ),
              ],
            ),
            if (_converted != null) ...[
              const SizedBox(height: 16),
              Text('Resultado: ${formatMoney(_converted!, _to.wire)}', style: Theme.of(context).textTheme.titleMedium),
            ],
          ],
        ),
      ),
    );
  }

  Widget _currencyDropdown(Currency value, ValueChanged<Currency> onChanged) {
    return DropdownButtonFormField<Currency>(
      value: value,
      decoration: const InputDecoration(labelText: 'Moneda'),
      items: Currency.values.map((item) => DropdownMenuItem(value: item, child: Text(item.wire))).toList(),
      onChanged: (value) => onChanged(value ?? Currency.ars),
    );
  }

  Future<void> _convert() async {
    final amount = num.tryParse(_amount.text);
    if (amount == null || amount <= 0) {
      return;
    }
    final result = await ref.read(exchangeRatesRepositoryProvider).convert(
          amount: amount,
          from: _from,
          to: _to,
          type: _type,
        );
    setState(() => _converted = readNum(result['convertedAmount']));
  }
}
