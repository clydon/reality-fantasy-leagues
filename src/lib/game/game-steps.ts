import { countsOf } from "@/lib/sports/fantasy";
import { addsUp } from "@/lib/sports/few-counts";
import { holdsPaid, kindOf, winOf, type Spec, type WinWay } from "./game-board";
import { endOf, startOf } from "./spans";

// How a game goes, in three (docs/design-round/game-board-shape.md, "Start a game"): what you do, what happens, how it's won. Read off the game itself, so whatever's changed in it is said
// here too, and a kind nobody's thought of yet has its three. Two to four words each: tests/start-board.test.js holds them to it on every kind there is.

/** The people it has you name, where what they do is your score (Pick a few). */
const summed = (s: Spec) => ((q) => (q?.length === 1 && addsUp(q[0]) ? (q[0] as { pick?: number; settle: { points?: Record<string, number> } }) : null))(s.ask as unknown[] | undefined);
type Ask = { answer?: string; asked?: string; each?: string; confidence?: unknown };
/** A question that's more than one guess. */
const RANKED: Record<string, string> = { order: "Order them", confidence: "Rank them" };
const one = (s: Spec) => startOf(s) !== null && startOf(s) === endOf(s);

function first(s: Spec, part: string): string {
  const n = Number(s.get?.each ?? 1);
  const each = one(s) ? "" : ` each ${part}`;
  switch (kindOf(s)) {
    case "stages":
      return "Play each part";
    case "squares":
      return s.get.take === "deal" ? "Get your squares" : "Take squares";
    case "card":
      return "Get a card";
    case "pick":
      return `Pick ${n === 1 ? "one" : n}${each}`;
    case "draft":
      if (s.get.budget) return s.get.order === "auction" ? `Bid for ${n}` : holdsPaid(s) ? `Pick ${n} for $${s.get.budget.total ?? 100}` : `Buy ${n}`;
      return s.get.order === "draw" ? `Get dealt ${n}` : s.get.order === "snake" || !s.get.order ? `Draft ${n}` : `Pick any ${n}`;
    default: {
      const asks = ((s.ask ?? []) as Ask[]).filter((q) => q.answer !== "ticket");
      if (!asks.length || asks.every((q) => q.answer === "calls")) return `Make calls${each}`;
      if (asks[0].each === "game") return asks[0].confidence ? "Rank every winner" : asks[0].answer === "overUnder" ? "Guess every total" : "Pick every winner";
      // (Once is how a question is asked that doesn't say: a season's over or under, who outlasts whom.)
      const often = asks.every((q) => (q.asked ?? "once") === "once") ? "" : each;
      if (summed(s)) return `Pick any ${summed(s)!.pick ?? 1}`;
      if (asks[0].answer === "bracket") return "Fill in a bracket";
      const named = Number((asks[0] as { pick?: number }).pick ?? 1);
      if ((asks[0] as { films?: string }).films) return "Get dealt yours";
      if ((asks[0] as { awards?: boolean }).awards) return "Pick who wins";
      if (asks.length === 1 && asks[0].answer === "confidence" && named <= 10) return `Rank ${named}${often}`;
      if (asks.length === 1 && RANKED[asks[0].answer ?? ""]) return `${RANKED[asks[0].answer!]}${often}`;
      if (asks.length === 1 && asks[0].answer === "person" && named > 1) return `Name ${named}${often}`;
      // (An episode's five are one question of the game's, and five to whoever answers them: docs/PLAN-story-games.md.)
      const n = asks.reduce((x, q) => x + (q.answer === "see" ? 5 : 1), 0);
      return `${n === 1 ? "One guess" : `${n} guesses`}${often}`;
    }
  }
}
/** Somebody new for one who goes, as they go: not once, at a stage further on (Outlast's). */
const replaces = (s: Spec) => ((w) => !!w && !w.from && (w.replace === "always" || w.replace === "whenShort"))(s.extras?.waivers as { replace?: string; from?: unknown } | null | undefined);
function then(s: Spec, sport: string | null, part: string): string {
  const st = s.score ?? {};
  const n = Number(s.get?.each ?? 1);
  if (Array.isArray(s.stages)) return (s.stages as { alongside?: boolean }[]).some((x) => x.alongside) ? "It all adds up" : "Then start again";
  if (s.count?.start && s.count.start < n) return `Play ${s.count.start}`;
  if (s.count?.best && s.count.best < n) return `Best ${s.count.best} count`;
  if (st.bank) return "Bet on them";
  if (st.roles) return `Find the ${String(st.roles.name ?? "traitor").trim().toLowerCase().split(" ").pop() || "traitor"}`;
  if (st.lives) return "Miss, lose a life";
  if (st.by === "survive") return st.means === "scores" ? "They have to score" : "They have to last";
  // (Three people for $100: what's yours to do after you've picked them, where there's an episode after.)
  const change = holdsPaid(s) && !one(s) ? Number((s.extras?.waivers as { windows?: { swaps?: number } } | null | undefined)?.windows?.swaps ?? 1) : 0;
  if (change) return change >= n ? "Change who you like" : `Change ${change === 1 ? "one" : change} each ${part}`;
  // (A team that's all in play, where one who goes is replaced: it's what you do after the draft. Where some of them sit, who plays is said first.)
  if (!sport && !one(s) && kindOf(s) === "draft" && replaces(s)) return "Lose one, pick another";
  if (kindOf(s) === "pick" && (s.get as { repeat?: string }).repeat && (s.get as { repeat?: string }).repeat !== "any" && !one(s)) return "Nobody twice";
  if (st.by === "place") return st.reverse ? "They go early" : "They stay in";
  if (Array.isArray(st.categories)) return "They fill the stats";
  if (st.by === "stats") return countsOf(sport, st.points)?.name ?? "Fantasy points";
  if (summed(s)) return countsOf(sport, summed(s)!.settle.points)?.name ?? "Fantasy points";
  if (st.by === "lines") return "Mark it off";
  if (kindOf(s) === "squares") return "The score lands";
  return kindOf(s) === "draft" || kindOf(s) === "pick" ? "Fantasy points" : "See who’s right";
}
const WON: Partial<Record<WinWay, string>> = { matchups: "Beat a friend", coop: "Beat the show", cut: "Don’t be last", teams: "Best side wins", categories: "Win most stats", points: "Most points wins", chips: "Most chips wins", lines: "Most lines wins" };
function last(s: Spec): string {
  if (kindOf(s) === "squares") return "Your square wins";
  const won = winOf(s);
  return WON[won.draw.way] ?? won.name;
}
export const stepsOf = (s: Spec, o: { part: string; sport?: string | null }): [string, string, string] => [first(s, o.part), then(s, o.sport ?? null, o.part), last(s)];
