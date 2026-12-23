// How everyone gets their castaways, in words (D4b round 2: docs/design-round/draft-control-spec.md, -first-view.md, -check.md). One
// set of words for the draft wherever it's said: the draft control's ways and sentence, and round 1's team control (its cast line and
// Make it shared, which is the same act as choosing "Everyone picks their own"). Sharing is said only in round 1's words: "nobody
// shares", "anyone can have the same castaway", Make it shared.
import type { Spec } from "@/lib/game/start-gallery/index.js";

export type Way = "draw" | "blind" | "auction" | "snake";

/** The ways, least asked of everyone first (the first-view doc's order): a hat asks nothing; by turns needs everyone, a pick at a time. */
export const WAYS: Way[] = ["draw", "blind", "auction", "snake"];
/** The ways on offer. `bids`: whether bids can be one here, a show's (a sport has no sheet to bid on yet: lane 7 part 15); a game made of bids
 *  already keeps the way. */
export const waysNow = (way: string, bids = true): Way[] => WAYS.filter((w) => w !== "auction" || bids || way === "auction");

/** Whether a sport's draft can be by bids: a team by position (its lineup has places), on the leagues its sheet was made for (new/show/
 *  auction-sport.tsx, lane 7 part 21). */
export const bidsOn = (spec: Spec, sport: string | null | undefined): boolean =>
  !!sport && ["football", "basketball", "baseball", "hockey"].includes(sport) && Array.isArray((spec.count as { slots?: unknown[] } | null)?.slots);

/** The draft as the spec has it: its way, whether anyone can share, and its money. A priced game is an auction's bids, a stock
 *  market's buying (a budget that trades), or a salary cap's prices (its own square says the cap). */
export function draftOf(spec: Spec) {
  const g = (spec.get ?? {}) as { order?: string; own?: string; budget?: { total?: number; trade?: unknown } };
  const way: Way = g.order === "draw" ? "draw" : g.order === "auction" ? "auction" : g.order === "blind" ? "blind" : "snake";
  const money = typeof g.budget?.total === "number" ? g.budget.total : null;
  const priced: "bids" | "market" | "cap" | null = money === null ? null : way === "auction" ? "bids" : g.budget?.trade ? "market" : "cap";
  return { way, shared: g.own !== "exclusive", money, priced };
}

// B3: the same words as How you get them's ways (d-draftway), on the setup's row and wherever the draft is said.
export const WAY_TITLE: Record<Way, string> = { draw: "Out of a hat", blind: "Pick your own, in private", auction: "Bids", snake: "Draft in turns" };

/** What each way asks of everyone, before anything else about it; picking your own reads as the game prices it. */
export function wayAsks(way: Way, priced: "bids" | "market" | "cap" | null) {
  if (way === "blind") return priced === "market" ? "Each of you buys yours at its price" : priced === "cap" ? "Each of you picks yours under the cap" : "Picked alone, revealed together";
  return { draw: "Nothing to do: dealt at random", auction: "Each of you bids from a budget", snake: "A draft together, a pick at a time" }[way];
}

/** Whether two of you can have the same one, in round 1's words (a hat deals, so its people are dealt). */
export function sharingWords(way: Way, shared: boolean, person: string) {
  if (!shared) return "nobody shares";
  return way === "draw" ? `anyone can be dealt the same ${person}` : `anyone can have the same ${person}`;
}

/** The sentence that says the draft, the same wherever it's said: the way, the sharing, then its money when it has any to spend. */
export function draftLine(spec: Spec, person = "castaway") {
  const d = draftOf(spec);
  const money = d.priced === "bids" ? ` · ${d.money} to bid with` : d.priced === "market" ? ` · ${d.money} to buy with` : "";
  return `${WAY_TITLE[d.way]} · ${sharingWords(d.way, d.shared, person)}${money}`;
}

/** What Make it shared does from this way, said in full: its button's line and its toast. From by turns, everyone picks their own;
 *  from bids, the bidding ends too; from a hat, it stays a hat (dealt to several of you), still nothing to do, unless it's
 *  "Everyone picks their own" that was chosen (`toOwn`): then everyone picks, whatever the way was. */
export function shareWords(spec: Spec, person: string, toOwn = false) {
  const d = draftOf(spec);
  if (d.way === "draw" && !toOwn) return { line: `Anyone can be dealt the same ${person}: still nothing to do.`, toast: `Made it shared: anyone can be dealt the same ${person}` };
  if (d.way === "auction") return { line: `The bidding ends: anyone can have the same ${person}, and everyone picks their own.`, toast: `Made it shared: the bidding ends, and everyone picks their own` };
  return { line: `Anyone can have the same ${person}; everyone picks their own.`, toast: `Made it shared: anyone can have the same ${person}, and everyone picks their own` };
}
