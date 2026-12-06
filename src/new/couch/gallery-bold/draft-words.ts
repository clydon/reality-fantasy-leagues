// How everyone gets their castaways, in words (D4b round 2: docs/design-round/draft-control-spec.md, -first-view.md). One set of
// words for the draft wherever it's said: the draft control's ways and sentence, and round 1's team control (its cast line and Make
// it shared, which is the same act as choosing "Everyone picks their own"). Sharing is said only in round 1's words: "nobody shares",
// "anyone can have the same castaway", Make it shared.
import type { Spec } from "@/lib/game/start-gallery/index.js";

export type Way = "draw" | "blind" | "auction" | "snake";

/** The ways, least asked of everyone first (the first-view doc's order): a hat asks nothing; by turns needs everyone, a pick at a time. */
export const WAYS: Way[] = ["draw", "blind", "auction", "snake"];

/** The draft as the spec has it: its way, whether anyone can share, and an auction's budget. */
export function draftOf(spec: Spec) {
  const g = (spec.get ?? {}) as { order?: string; own?: string; budget?: { total?: number } };
  const way: Way = g.order === "draw" ? "draw" : g.order === "auction" ? "auction" : g.order === "blind" ? "blind" : "snake";
  return { way, shared: g.own !== "exclusive", budget: way === "auction" && typeof g.budget?.total === "number" ? g.budget.total : null };
}

export const WAY_TITLE: Record<Way, string> = { draw: "Out of a hat", blind: "Everyone picks their own", auction: "Bids", snake: "By turns" };

/** What each way asks of everyone, before anything else about it. */
export function wayAsks(way: Way, person: string) {
  void person;
  return { draw: "Nothing to do: dealt at random", blind: "Each of you picks before it starts", auction: "Each of you bids from a budget", snake: "A draft together, a pick at a time" }[way];
}

/** Whether two of you can have the same one, in round 1's words (a hat deals, so its people are dealt). */
export function sharingWords(way: Way, shared: boolean, person: string) {
  if (!shared) return "nobody shares";
  return way === "draw" ? `anyone can be dealt the same ${person}` : `anyone can have the same ${person}`;
}

/** The sentence that says the draft, the same wherever it's said: the way, then the sharing (then an auction's budget). */
export function draftLine(spec: Spec, person = "castaway") {
  const d = draftOf(spec);
  const share = sharingWords(d.way, d.shared, person);
  return `${WAY_TITLE[d.way]} · ${share}${d.budget !== null ? ` · ${d.budget} to spend` : ""}`;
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
