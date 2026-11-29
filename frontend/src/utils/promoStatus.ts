export function getPromoStatus(promoUntil: string | null): {
    isLastDay: boolean;
    formattedDate: string | null;
  } {
    if (!promoUntil) {
      return { isLastDay: false, formattedDate: null };
    }
  
    // promoUntil приходит с бэкенда в формате "YYYY-MM-DD"
    const [year, month, day] = promoUntil.split('-').map(Number);
    const now = new Date();
    const isLastDay =
      now.getFullYear() === year &&
      now.getMonth() + 1 === month &&
      now.getDate() === day;
  
    const formattedDate = new Date(year, month - 1, day).toLocaleDateString('ru-RU');
    return { isLastDay, formattedDate };
  }
  