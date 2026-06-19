import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/models/money.dart';
import '../../../shared/widgets/async_value_view.dart';
import '../../../shared/widgets/metric_card.dart';
import '../../auth/presentation/auth_controller.dart';
import '../data/dashboard_repository.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final dashboard = ref.watch(dashboardProvider);
    final user = ref.watch(authControllerProvider).user;

    return Padding(
      padding: const EdgeInsets.all(24),
      child: AsyncValueView(
        value: dashboard,
        data: (data) {
          final arsIncome = data.month.income['ARS'] ?? 0;
          final arsExpense = data.month.expense['ARS'] ?? 0;
          final arsSaving = data.month.saving['ARS'] ?? 0;
          final arsNetWorth = data.netWorth['ARS'] ?? 0;

          return RefreshIndicator(
            onRefresh: () => ref.refresh(dashboardProvider.future),
            child: ListView(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Hola, ${user?.firstName ?? 'MetaUSD'}',
                        style: Theme.of(context).textTheme.headlineSmall,
                      ),
                    ),
                    IconButton(
                      tooltip: 'Cerrar sesion',
                      onPressed: () => ref.read(authControllerProvider.notifier).logout(),
                      icon: const Icon(Icons.logout),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                LayoutBuilder(
                  builder: (context, constraints) {
                    final columns = constraints.maxWidth > 900 ? 4 : 2;
                    return GridView.count(
                      crossAxisCount: columns,
                      shrinkWrap: true,
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      physics: const NeverScrollableScrollPhysics(),
                      childAspectRatio: 2.6,
                      children: [
                        MetricCard(
                          title: 'Ingresos del mes',
                          value: formatMoney(arsIncome, 'ARS'),
                          icon: Icons.trending_up,
                        ),
                        MetricCard(
                          title: 'Gastos del mes',
                          value: formatMoney(arsExpense, 'ARS'),
                          icon: Icons.trending_down,
                        ),
                        MetricCard(
                          title: 'Ahorro mensual',
                          value: formatMoney(arsSaving, 'ARS'),
                          icon: Icons.savings_outlined,
                        ),
                        MetricCard(
                          title: 'Patrimonio',
                          value: formatMoney(arsNetWorth, 'ARS'),
                          icon: Icons.account_balance,
                        ),
                      ],
                    );
                  },
                ),
                const SizedBox(height: 24),
                Text('Objetivos activos (${data.activeGoalCount})', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 12),
                ...data.activeGoals.map(
                  (goal) => Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(child: Text(goal.title, style: Theme.of(context).textTheme.titleMedium)),
                                Text('${goal.progressPercentage.toStringAsFixed(1)}%'),
                              ],
                            ),
                            const SizedBox(height: 8),
                            LinearProgressIndicator(value: (goal.progressPercentage / 100).clamp(0, 1).toDouble()),
                            const SizedBox(height: 8),
                            Text(
                              'Restante ${formatMoney(goal.remainingAmount, goal.currency)} - ${goal.estimatedMonthsRemaining} meses',
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
