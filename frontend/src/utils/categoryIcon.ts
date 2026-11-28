export function getCategoryIcon(category: string): string {
    const lower = category.toLowerCase();
    if (lower.includes('азс') || lower.includes('авто') || lower.includes('топлив')) return '⛽';
    if (lower.includes('супермаркет') || lower.includes('продукт') || lower.includes('еда')) return '🛒';
    if (lower.includes('кафе') || lower.includes('ресторан') || lower.includes('фастфуд')) return '☕';
    if (lower.includes('путешеств') || lower.includes('авиа') || lower.includes('отел') || lower.includes('мил')) return '✈️';
    if (lower.includes('такси') || lower.includes('транспорт')) return '🚕';
    if (lower.includes('аптек') || lower.includes('здоров') || lower.includes('медиц')) return '💊';
    if (lower.includes('одежд') || lower.includes('обув') || lower.includes('шопинг')) return '🛍️';
    if (lower.includes('дом') || lower.includes('ремонт') || lower.includes('жкх')) return '🏠';
    if (lower.includes('развлеч') || lower.includes('кино') || lower.includes('игр')) return '🎮';
    return '✨';
  }
  