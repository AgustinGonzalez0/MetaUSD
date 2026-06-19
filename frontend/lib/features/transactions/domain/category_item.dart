import '../../../shared/models/enums.dart';

class CategoryItem {
  const CategoryItem({
    required this.id,
    required this.name,
    required this.type,
    required this.color,
    required this.icon,
  });

  factory CategoryItem.fromJson(Map<String, dynamic> json) {
    return CategoryItem(
      id: json['id'] as String,
      name: json['name'] as String,
      type: TransactionTypeWire.fromWire(json['type'] as String),
      color: json['color'] as String? ?? '#2563EB',
      icon: json['icon'] as String? ?? 'category',
    );
  }

  final String id;
  final String name;
  final TransactionType type;
  final String color;
  final String icon;
}
