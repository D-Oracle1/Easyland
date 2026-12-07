/**
 * Festive season: 1 December – 6 January (Epiphany), in the visitor's local
 * time. Christmas decorations and carols switch themselves on and off with it.
 */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0 = January, 11 = December
  return month === 11 || (month === 0 && date.getDate() <= 6);
}
