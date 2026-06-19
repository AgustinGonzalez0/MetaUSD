import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class AppScaffold extends StatelessWidget {
  const AppScaffold({required this.child, super.key});

  final Widget child;

  static const _destinations = [
    _Destination('Dashboard', Icons.dashboard_outlined, '/dashboard'),
    _Destination('Movimientos', Icons.swap_vert, '/transactions'),
    _Destination('Presupuestos', Icons.account_balance_wallet_outlined, '/budgets'),
    _Destination('Metas', Icons.flag_outlined, '/goals'),
    _Destination('Dolar', Icons.currency_exchange, '/exchange'),
    _Destination('Hipoteca', Icons.home_work_outlined, '/mortgage'),
    _Destination('Reportes', Icons.bar_chart, '/reports'),
  ];

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final currentIndex = _destinations.indexWhere(
      (item) => GoRouterState.of(context).uri.path.startsWith(item.path),
    );
    final index = currentIndex < 0 ? 0 : currentIndex;

    if (width < 720) {
      return Scaffold(
        appBar: AppBar(title: const Text('MetaUSD')),
        body: child,
        bottomNavigationBar: NavigationBar(
          selectedIndex: index.clamp(0, 4),
          onDestinationSelected: (value) => context.go(_destinations[value].path),
          destinations: _destinations.take(5).map((item) {
            return NavigationDestination(icon: Icon(item.icon), label: item.label);
          }).toList(),
        ),
      );
    }

    return Scaffold(
      body: Row(
        children: [
          NavigationRail(
            selectedIndex: index,
            labelType: NavigationRailLabelType.all,
            onDestinationSelected: (value) => context.go(_destinations[value].path),
            destinations: _destinations.map((item) {
              return NavigationRailDestination(
                icon: Icon(item.icon),
                label: Text(item.label),
              );
            }).toList(),
          ),
          const VerticalDivider(width: 1),
          Expanded(child: child),
        ],
      ),
    );
  }
}

class _Destination {
  const _Destination(this.label, this.icon, this.path);

  final String label;
  final IconData icon;
  final String path;
}
