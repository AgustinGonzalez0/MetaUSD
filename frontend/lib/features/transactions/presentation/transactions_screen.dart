import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../shared/models/enums.dart';
import '../../../shared/models/money.dart';
import '../../../shared/widgets/async_value_view.dart';
import '../../dashboard/data/dashboard_repository.dart';
import '../data/categories_repository.dart';
import '../data/transactions_repository.dart';
import '../domain/category_item.dart';

class TransactionsScreen extends ConsumerWidget {
  const TransactionsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final transactions = ref.watch(transactionsProvider);
    final summary = ref.watch(monthlyTransactionSummaryProvider);

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text('Movimientos', style: Theme.of(context).textTheme.headlineSmall)),
              FilledButton.icon(
                onPressed: () => showModalBottomSheet<void>(
                  context: context,
                  isScrollControlled: true,
                  builder: (_) => const _TransactionForm(),
                ),
                icon: const Icon(Icons.add),
                label: const Text('Nuevo'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          summary.maybeWhen(
            data: (data) => _SummaryStrip(data: data),
            orElse: () => const SizedBox.shrink(),
          ),
          const SizedBox(height: 16),
          Expanded(
            child: AsyncValueView(
              value: transactions,
              data: (page) => RefreshIndicator(
                onRefresh: () => ref.refresh(transactionsProvider.future),
                child: ListView.separated(
                  itemCount: page.items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final tx = page.items[index];
                    return ListTile(
                      tileColor: Theme.of(context).colorScheme.surface,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                        side: const BorderSide(color: Color(0xFFE2E8F0)),
                      ),
                      leading: Icon(tx.type == TransactionType.income ? Icons.arrow_downward : Icons.arrow_upward),
                      title: Text(tx.description?.isNotEmpty == true ? tx.description! : tx.category?.name ?? 'Sin categoria'),
                      subtitle: Text(DateFormat.yMMMd('es_AR').format(tx.date)),
                      trailing: Text(
                        formatMoney(tx.amount, tx.currency.wire),
                        style: TextStyle(
                          color: tx.type == TransactionType.income ? Colors.green.shade700 : Colors.red.shade700,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SummaryStrip extends StatelessWidget {
  const _SummaryStrip({required this.data});

  final Map<String, dynamic> data;

  @override
  Widget build(BuildContext context) {
    final totals = data['totalsByCurrency'] as Map<String, dynamic>? ?? {};
    final ars = totals['ARS'] as Map<String, dynamic>? ?? {};
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Wrap(
          spacing: 20,
          runSpacing: 8,
          children: [
            Text('Ingresos: ${formatMoney(ars['income'] as num? ?? 0, 'ARS')}'),
            Text('Gastos: ${formatMoney(ars['expense'] as num? ?? 0, 'ARS')}'),
            Text('Ahorro: ${formatMoney(ars['savings'] as num? ?? 0, 'ARS')}'),
          ],
        ),
      ),
    );
  }
}

class _TransactionForm extends ConsumerStatefulWidget {
  const _TransactionForm();

  @override
  ConsumerState<_TransactionForm> createState() => _TransactionFormState();
}

class _TransactionFormState extends ConsumerState<_TransactionForm> {
  final _formKey = GlobalKey<FormState>();
  final _amount = TextEditingController();
  final _description = TextEditingController();
  TransactionType _type = TransactionType.expense;
  Currency _currency = Currency.ars;
  DateTime _date = DateTime.now();
  String? _categoryId;
  bool _saving = false;

  @override
  void dispose() {
    _amount.dispose();
    _description.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final categories = ref.watch(categoriesProvider);
    return Padding(
      padding: EdgeInsets.only(
        left: 24,
        right: 24,
        top: 24,
        bottom: MediaQuery.viewInsetsOf(context).bottom + 24,
      ),
      child: Form(
        key: _formKey,
        child: ListView(
          shrinkWrap: true,
          children: [
            Text('Nuevo movimiento', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            SegmentedButton<TransactionType>(
              segments: const [
                ButtonSegment(value: TransactionType.expense, icon: Icon(Icons.arrow_upward), label: Text('Gasto')),
                ButtonSegment(value: TransactionType.income, icon: Icon(Icons.arrow_downward), label: Text('Ingreso')),
              ],
              selected: {_type},
              onSelectionChanged: (value) => setState(() {
                _type = value.first;
                _categoryId = null;
              }),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _amount,
              decoration: const InputDecoration(labelText: 'Monto'),
              keyboardType: TextInputType.number,
              validator: (value) => (num.tryParse(value ?? '') ?? 0) > 0 ? null : 'Monto invalido',
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<Currency>(
              value: _currency,
              decoration: const InputDecoration(labelText: 'Moneda'),
              items: Currency.values.map((item) => DropdownMenuItem(value: item, child: Text(item.wire))).toList(),
              onChanged: (value) => setState(() => _currency = value ?? Currency.ars),
            ),
            const SizedBox(height: 12),
            categories.maybeWhen(
              data: (items) {
                final filtered = items.where((item) => item.type == _type).toList();
                return DropdownButtonFormField<String>(
                  value: _categoryId,
                  decoration: const InputDecoration(labelText: 'Categoria'),
                  items: filtered.map((item) => DropdownMenuItem(value: item.id, child: Text(item.name))).toList(),
                  onChanged: (value) => setState(() => _categoryId = value),
                );
              },
              orElse: () => const LinearProgressIndicator(),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _description,
              decoration: const InputDecoration(labelText: 'Descripcion'),
            ),
            const SizedBox(height: 12),
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(DateFormat.yMMMd('es_AR').format(_date)),
              trailing: const Icon(Icons.calendar_month),
              onTap: () async {
                final picked = await showDatePicker(
                  context: context,
                  firstDate: DateTime(2020),
                  lastDate: DateTime(2100),
                  initialDate: _date,
                );
                if (picked != null) {
                  setState(() => _date = picked);
                }
              },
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

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }
    setState(() => _saving = true);
    try {
      await ref.read(transactionsRepositoryProvider).create(
            type: _type,
            amount: num.parse(_amount.text),
            currency: _currency,
            date: _date,
            categoryId: _categoryId,
            description: _description.text,
          );
      ref.invalidate(transactionsProvider);
      ref.invalidate(monthlyTransactionSummaryProvider);
      ref.invalidate(dashboardProvider);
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
