/** Period keys bucket progress into a day (YYYY-MM-DD) or an ISO week (YYYY-Www). */
export function periodKey(period: string, date = new Date()): string {
  if (period === 'DAILY') return date.toISOString().slice(0, 10);

  const target = new Date(date);
  target.setUTCDate(target.getUTCDate() + 4 - (target.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
