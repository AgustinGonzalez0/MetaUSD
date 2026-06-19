import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/models/enums.dart';
import '../../../shared/models/money.dart';
import '../../../shared/widgets/async_value_view.dart';
import '../../transactions/data/categories_repository.dart';
import '../../transactions/domain/category_item.dart';
import '../data/budgets_repository.dart';

class BudgetsScreen extends ConsumerWidget {
  const BudgetsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final budgets = ref.watch(budgetsProvider);
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text('Presupuestos', style: Theme.of(context).textTheme.headlineSmall)),
              FilledButton.icon(
                onPressed: () => showModalBottomSheet<void>(
                  context: context,
                  isScrollControlled: true,
                  builder: (_) => const _BudgetForm(),
                ),
                icon: const Icon(Icons.add),
                label: const Text('Nuevo'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: AsyncValueView(
              value: budgets,
              data: (page) => RefreshIndicator(
                onRefresh: () => ref.refresh(budgetsProvider.future),
                child: ListView.separated(
                  itemCount: page.items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final budget = page.items[index];
                    final color = budget.exceeded ? Theme.of(context).colorScheme.error : Theme.of(context).colorScheme.primary;
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(budget.category.name, style: Theme.of(context).textTheme.titleMedium)),
                                Text('${budget.month}/${budget.year}'),
                              ],
                            ),
                            const SizedBox(height: 8),
                            LinearProgressIndicator(
                              value: (budget.progress / 100).clamp(0, 1).toDouble(),
                              color: color,
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 16,
                              children: [
                                Text('Gastado ${formatMoney(budget.spent, budget.currency.wire)}'),
                                Text('Limite ${formatMoney(budget.amount, budget.currency.wire)}'),
                                Text('Disponible ${formatMoney(budget.remaining, budget.currency.wire)}'),
                              ],
                            ),
                          ],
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

class _BudgetForm extends ConsumerStatefulWidget {
  const _BudgetForm();

  @override
  ConsumerState<_BudgetForm> createState() => _BudgetFormState();
}

class _BudgetFormState extends ConsumerState<_BudgetForm> {
  final _formKey = GlobalKey<FormState>();
  final _amount = TextEditingController();
  Currency _currency = Currency.ars;
  int _month = DateTime.now().month;
  int _year = DateTime.now().year;
  String? _categoryId;
  bool _saving = false;

  @override
  void dispose() {
    _amount.dispose();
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
            Text('Nuevo presupuesto', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            categories.maybeWhen(
              data: (items) {
                final expenses = items.where((item) => item.type == TransactionType.expense).toList();
                return DropdownButtonFormField<String>(
                  value: _categoryId,
                  decoration: const InputDecoration(labelText: 'Categoria'),
                  items: expenses.map((CategoryItem item) => DropdownMenuItem(value: item.id, child: Text(item.name))).toList(),
                  validator: (value) => value == null ? 'Selecciona una categoria' : null,
                  onChanged: (value) => setState(() => _categoryId = value),
                );
              },
              orElse: () => const LinearProgressIndicator(),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _amount,
              decoration: const InputDecoration(labelText: 'Monto limite'),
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
            Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<int>(
                    value: _month,
                    decoration: const InputDecoration(labelText: 'Mes'),
                    items: List.generate(12, (index) => index + 1)
                        .map((item) => DropdownMenuItem(value: item, child: Text(item.toString())))
                        .toList(),
                    onChanged: (value) => setState(() => _month = value ?? _month),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    initialValue: _year.toString(),
                    decoration: const InputDecoration(labelText: 'Anio'),
                    keyboardType: TextInputType.number,
                    onChanged: (value) => _year = int.tryParse(value) ?? _year,
                  ),
                ),
              ],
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
      await ref.read(budgetsRepositoryProvider).create(
            categoryId: _categoryId!,
            month: _month,
            year: _year,
            amount: num.parse(_amount.text),
            currency: _currency,
          );
      ref.invalidate(budgetsProvider);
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
