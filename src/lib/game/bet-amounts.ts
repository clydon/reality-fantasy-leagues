/** The amounts a bet offers (new/show/bet-flow.tsx): 25, 50, 100, then with a lot to bet a half of it (and a quarter, from 1,000), and all it can
 *  take. In fives, never more than it can. */
export function amounts(most: number): number[] {
  const top = Math.floor(most / 5) * 5;
  const round = (n: number) => Math.round(n / 25) * 25;
  const between = [...(top >= 1000 ? [round(top / 4)] : []), round(top / 2)].filter((n) => n > 100);
  return [...new Set([25, 50, 100, ...between].filter((n) => n < top).concat(top > 0 ? [top] : []))];
}
