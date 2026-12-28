export const add = (amounts: number[]) => amounts.reduce((sum, it) => sum + it, 0);

/**
 * The share of each amount in whole percents that add up to 100. Rounding each by itself can
 * give 101. So all are rounded down, and what is missing goes to those that lost the most. When
 * there is nothing to share, all are 0.
 */
export function toPercents(amounts: number[]): number[] {
  const sum = add(amounts);
  if (sum === 0) return amounts.map(() => 0);
  const exact = amounts.map((it) => (it / sum) * 100);
  const percents = exact.map(Math.floor);
  const losers = exact
    .map((it, index) => ({ index, lost: it % 1 }))
    .sort((one, other) => other.lost - one.lost)
    .slice(0, 100 - add(percents));
  for (const { index } of losers) percents[index] = (percents[index] ?? 0) + 1;
  return percents;
}

export const daysIn = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
