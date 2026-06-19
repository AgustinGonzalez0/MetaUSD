class PageMeta {
  const PageMeta({
    required this.page,
    required this.limit,
    required this.total,
    required this.totalPages,
  });

  factory PageMeta.fromJson(Map<String, dynamic>? json) {
    return PageMeta(
      page: json?['page'] as int? ?? 1,
      limit: json?['limit'] as int? ?? 20,
      total: json?['total'] as int? ?? 0,
      totalPages: json?['totalPages'] as int? ?? 1,
    );
  }

  final int page;
  final int limit;
  final int total;
  final int totalPages;
}

class PageResult<T> {
  const PageResult({required this.items, required this.meta});

  final List<T> items;
  final PageMeta meta;
}
