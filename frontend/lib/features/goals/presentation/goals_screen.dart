import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../shared/models/enums.dart';
import '../../../shared/models/money.dart';
import '../../../shared/widgets/async_value_view.dart';
import '../../dashboard/data/dashboard_repository.dart';
import '../data/goals_repository.dart';

class GoalsScreen extends ConsumerWidget {
  const GoalsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final goals = ref.watch(goalsProvider);
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text('Metas de ahorro', style: Theme.of(context).textTheme.headlineSmall)),
              FilledButton.icon(
                onPressed: () => showModalBottomSheet<void>(
                  context: context,
                  isScrollControlled: true,
                  builder: (_) => const _GoalForm(),
                ),
                icon: const Icon(Icons.add),
                label: const Text('Nueva'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: AsyncValueView(
              value: goals,
              data: (page) => RefreshIndicator(
                onRefresh: () => ref.refresh(goalsProvider.future),
                child: ListView.separated(
                  itemCount: page.items.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 12),
                  itemBuilder: (context, index) {
                    final goal = page.items[index];
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(goal.title, style: Theme.of(context).textTheme.titleMedium)),
                                _StatusChip(status: goal.status),
                              ],
                            ),
                            if (goal.description?.isNotEmpty == true) ...[
                              const SizedBox(height: 4),
                              Text(goal.description!),
                            ],
                            const SizedBox(height: 10),
                            LinearProgressIndicator(value: (goal.progressPercentage / 100).clamp(0, 1).toDouble()),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 16,
                              runSpacing: 6,
                              children: [
                                Text('Actual ${formatMoney(goal.currentAmount, goal.currency.wire)}'),
                                Text('Objetivo ${formatMoney(goal.targetAmount, goal.currency.wire)}'),
                                Text('Restante ${formatMoney(goal.remainingAmount, goal.currency.wire)}'),
                                Text('Ahorro mensual ${formatMoney(goal.requiredMonthlySaving, goal.currency.wire)}'),
                                Text('Fecha ${DateFormat.yMMMd('es_AR').format(goal.targetDate)}'),
                              ],
                            ),
                            if (goal.status == GoalStatus.active) ...[
                              const SizedBox(height: 8),
                              Align(
                                alignment: Alignment.centerRight,
                                child: TextButton.icon(
                                  onPressed: () async {
                                    await ref.read(goalsRepositoryProvider).cancel(goal.id);
                                    ref.invalidate(goalsProvider);
                                    ref.invalidate(dashboardProvider);
                                  },
                                  icon: const Icon(Icons.cancel_outlined),
                                  label: const Text('Cancelar'),
                                ),
                              ),
                            ],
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

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.status});

  final GoalStatus status;

  @override
  Widget build(BuildContext context) {
    final label = switch (status) {
      GoalStatus.active => 'Activa',
      GoalStatus.completed => 'Completada',
      GoalStatus.canceled => 'Cancelada',
    };
    return Chip(label: Text(label));
  }
}

class _GoalForm extends ConsumerStatefulWidget {
  const _GoalForm();

  @override
  ConsumerState<_GoalForm> createState() => _GoalFormState();
}

class _GoalFormState extends ConsumerState<_GoalForm> {
  final _formKey = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _target = TextEditingController();
  final _current = TextEditingController(text: '0');
  Currency _currency = Currency.usd;
  DateTime _targetDate = DateTime.now().add(const Duration(days: 365));
  bool _saving = false;

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    _target.dispose();
    _current.dispose();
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
        child: ListView(
          shrinkWrap: true,
          children: [
            Text('Nueva meta', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            TextFormField(
              controller: _title,
              decoration: const InputDecoration(labelText: 'Titulo'),
              validator: (value) => value != null && value.length >= 3 ? null : 'Minimo 3 caracteres',
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _description,
              decoration: const InputDecoration(labelText: 'Descripcion'),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _target,
              decoration: const InputDecoration(labelText: 'Monto objetivo'),
              keyboardType: TextInputType.number,
              validator: (value) => (num.tryParse(value ?? '') ?? 0) > 0 ? null : 'Monto invalido',
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _current,
              decoration: const InputDecoration(labelText: 'Monto actual'),
              keyboardType: TextInputType.number,
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<Currency>(
              value: _currency,
              decoration: const InputDecoration(labelText: 'Moneda'),
              items: Currency.values.map((item) => DropdownMenuItem(value: item, child: Text(item.wire))).toList(),
              onChanged: (value) => setState(() => _currency = value ?? Currency.usd),
            ),
            const SizedBox(height: 12),
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(DateFormat.yMMMd('es_AR').format(_targetDate)),
              trailing: const Icon(Icons.calendar_month),
              onTap: () async {
                final picked = await showDatePicker(
                  context: context,
                  firstDate: DateTime.now(),
                  lastDate: DateTime(2100),
                  initialDate: _targetDate,
                );
                if (picked != null) {
                  setState(() => _targetDate = picked);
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
      await ref.read(goalsRepositoryProvider).create(
            title: _title.text,
            description: _description.text,
            targetAmount: num.parse(_target.text),
            currentAmount: num.tryParse(_current.text) ?? 0,
            currency: _currency,
            targetDate: _targetDate,
          );
      ref.invalidate(goalsProvider);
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
