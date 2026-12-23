// A sheet of sealed bids as it's made (lane 7 part 15: the auction room, new/show/draft.tsx AuctionRoom; docs/design-round/
// l7-p15-auction-shape.md). The one rule that keeps the sums out of the reader's head: your `need` highest bids, with the lowest price kept
// back for each place with none, never add up to more than there is, so whoever you win can be paid for (the engine takes a looser sheet and
// passes over what can't be paid: AuctionLogic.outcome). Pure: no React; tests/auction-sheet.test.js.

export interface BidRow {
  castawayId: string;
  bid: number;
}

/** What a game bids with: the money each, the lowest price, and how many places a team has to fill. */
export interface BidMoney {
  total: number;
  floor: number;
  need: number;
}

/** What the sheet could cost at most: its `need` highest bids. */
const worst = (rows: BidRow[], need: number): number =>
  [...rows]
    .sort((a, b) => b.bid - a.bid)
    .slice(0, need)
    .reduce((n, r) => n + r.bid, 0);

/** The money left, as the foot says it. */
export const moneyLeft = (rows: BidRow[], m: BidMoney): number => m.total - worst(rows, m.need);

/** Whether it can be paid for whoever it wins, the lowest price kept for each place with no bid. */
const pays = (rows: BidRow[], m: BidMoney): boolean => worst(rows, m.need) + m.floor * Math.max(0, m.need - rows.length) <= m.total;

/** The next one's bid: a fair share of what's left over the places with none; a backup's, just under your lowest that counts, since it
 *  spends only what an outbid gives back (at $1 it lost to anyone's $2: the check). */
export function openingBid(rows: BidRow[], m: BidMoney): number {
  const open = m.need - rows.length;
  if (open > 0) return Math.max(m.floor, Math.floor(moneyLeft(rows, m) / open));
  return Math.max(m.floor, [...rows].sort((a, b) => b.bid - a.bid)[m.need - 1].bid - 1);
}

/** Who's a backup: whoever is under your `need` highest bids (the first tapped before a later one at the same price). By the prices, never
 *  by the order they were tapped: bids are settled from the highest down, so a dearer "backup" was bought first (the check). */
export const backupsOf = (rows: BidRow[], need: number): Set<string> =>
  new Set(
    [...rows]
      .sort((a, b) => b.bid - a.bid)
      .slice(need)
      .map((r) => r.castawayId)
  );

const withBid = (rows: BidRow[], id: string, bid: number) => rows.map((r) => (r.castawayId === id ? { ...r, bid } : r));

/** One bid up to the next multiple of `step`, or to whatever less can still be paid; the same rows when nothing can. */
export function raise(rows: BidRow[], id: string, step: number, m: BidMoney): BidRow[] {
  const now = rows.find((r) => r.castawayId === id)?.bid;
  if (now === undefined) return rows;
  for (let to = Math.floor(now / step) * step + step; to > now; to--) {
    const next = withBid(rows, id, to);
    if (pays(next, m)) return next;
  }
  return rows;
}

/** One bid down to the multiple of `step` under it, never under the lowest price. */
export function lower(rows: BidRow[], id: string, step: number, m: BidMoney): BidRow[] {
  const now = rows.find((r) => r.castawayId === id)?.bid ?? m.floor;
  return withBid(rows, id, Math.max(m.floor, Math.ceil(now / step) * step - step));
}

/** What would happen with the sheet as it is, the room's one quiet line: what's short, then money going unused, then how to raise someone
 *  with nothing left. `fill`: a place no bid wins goes to whoever's left. */
export function sheetWords(rows: BidRow[], m: BidMoney, fill: boolean): string {
  const open = m.need - rows.length;
  if (open > 0) return `Bid on ${rows.length ? `${open} more` : m.need}, or ${fill ? "be given whoever's left" : `play ${open} short`}`;
  if (moneyLeft(rows, m) > 0) return "Money you don't bid goes unused";
  if (!open) return "Lower one to raise another, or add a backup";
  return `${m.need} ${m.need === 1 ? "bid" : "bids"}, and ${-open} ${open === -1 ? "backup" : "backups"} if you're outbid`;
}
