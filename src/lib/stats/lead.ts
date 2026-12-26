import type { GameSpec, SpecQuestion } from "@/lib/game/game-spec/index.js";
import type { Moment } from "@/lib/game/formats/rulebook-moments";
import { sameCol } from "@/lib/sports/leaders";
import type { TableChip, TableCol } from "./table";

// Which number leads a pick (docs/PLAN-player-stats.md 1.3, "Which number leads"): the server's choice for each move, from how
// the game's spec settles it and the show's rulebook (its moments, their tags) or the sport's stats, never a show's or a game
// type's name. A move answered from the show's people (a question naming someone, a pick, a draft, a lineup) gets the number that
// predicts it, best first; a question about a moment (yes or no, how many) gets that moment's track record; a question nothing
// informs (a secret role, trivia, the couch's majority, the show's calls) gets nothing, and nothing pretends.
//
// Pure and browser-safe: the answers read and the pick screens share it, and the matrix check (Phase 5) runs it over every
// library rulebook and base game.

export type Lead =
  /** A table of the people (or groups), sorted on `col`; `beside`: columns worth a glance next to it (`safe` beside `danger`). */
  | { kind: "table"; col: TableCol; beside: TableCol[]; why: string }
  /** A question about a moment: how often it's happened (in 5 of 7 episodes; a sport's stat against a line). */
  | { kind: "track"; col: TableCol; why: string }
  /** Nothing here says who's likelier. */
  | { kind: "none"; why: string };

export interface LeadContext {
  /** A show's moments (momentsFor: their tags and short names), or null for a sport. */
  moments: Moment[] | null;
  /** A moment's key in the stats (a rulebook's alias for it: cast-stats.ts counts under it). */
  keyOf?: (id: string) => string;
  /** What one part is called ("episode", a sport's "game"). */
  part: { singular: string; plural: string };
  /** A sport's stats (key, label, short, better) and its chips (a lead found there keeps the chip's name: R3). */
  sport?: { stats: { key: string; label: string; short: string; better: "higher" | "lower" }[]; chips: TableChip[] } | null;
  /** The game's name, for its own points ("Points a game · Survivor Draft"). */
  game?: string | null;
  /** The game scores by who lasts (an Outlast: score.by "place"): its own points are the same for everyone still in, so they can't
   *  say who wins. */
  byPlace?: boolean;
}

const NONE = (why: string): Lead => ({ kind: "none", why });

/** The answers drawn from the show's people or groups (a question's), which a table of them informs. */
const PEOPLE = new Set(["person", "group", "pairs", "order", "confidence", "chips", "split"]);
/** A question about a moment rather than someone: its track record informs it. */
const ABOUT = new Set(["yesNo", "number", "overUnder", "choice"]);

const tagged = (ctx: LeadContext, tag: string) => (ctx.moments ?? []).filter((m) => !m.off && (m.tags ?? []).includes(tag as never));
const keyOf = (ctx: LeadContext, id: string) => ctx.keyOf?.(id) ?? id;

/** A column of moments added up (one: its own short name and label; several: `name`). */
function momentsCol(ctx: LeadContext, ms: Moment[], better: "higher" | "lower", name?: { id: string; short: string; label: string }): TableCol | null {
  if (!ms.length) return null;
  const of = Object.fromEntries(ms.map((m) => [keyOf(ctx, m.id), 1]));
  if (ms.length === 1) return { id: keyOf(ctx, ms[0].id), short: ms[0].short, label: ms[0].label, of, better, digits: 0 };
  return { id: name?.id ?? ms.map((m) => m.id).join("+"), short: name?.short ?? ms[0].short, label: name?.label ?? ms.map((m) => m.label).join(", "), of, better, digits: 0 };
}

/** Each part's points by the game's own rules (a lineup's, a draft's): its key is "points" in a show's stats. */
function gamePoints(ctx: LeadContext): TableCol {
  return { id: "points/part", short: `Pts/${ctx.part.singular === "episode" ? "ep" : ctx.part.singular}`, label: `Points ${/^[aeiou]/i.test(ctx.part.singular) ? "an" : "a"} ${ctx.part.singular}${ctx.game ? ` · ${ctx.game}` : ""}`, of: { points: 1 }, per: "game", better: "higher", digits: 1, min: 1 };
}

/** How many parts they've lasted (outlasting): their games counted. */
function lasted(ctx: LeadContext): TableCol {
  const word = ctx.part.plural.charAt(0).toUpperCase() + ctx.part.plural.slice(1);
  return { id: "GP", short: word, label: `${word} lasted`, of: { GP: 1 }, better: "higher", digits: 0 };
}

/** A sport's stats added up (by weight) a game: the chip's own column when one is the same number (R3), else its own. */
function sportCol(ctx: LeadContext, of: Record<string, number>, better?: "higher" | "lower"): TableCol | null {
  const s = ctx.sport;
  if (!s) return null;
  const want = { of, per: "game" as const };
  for (const c of s.chips) {
    const found = c.cols.find((x) => sameCol(x, want));
    if (found) return better && better !== found.better ? { ...found, better } : found;
  }
  const keys = Object.keys(of).filter((k) => of[k]);
  const defs = keys.map((k) => s.stats.find((x) => x.key === k)).filter((x): x is NonNullable<typeof x> => !!x);
  if (!defs.length) return null;
  const one = keys.length === 1 && of[keys[0]] === 1;
  return {
    id: `${keys.join("+")}/G`,
    short: one ? `${defs[0].short}/G` : "PTS/G",
    label: one ? `${defs[0].label} a game` : "Points a game",
    of,
    per: "game",
    better: better ?? (one ? defs[0].better : "higher"),
    digits: 1,
    min: 3,
  };
}

/** The `danger` moments (in the firing line and lived), `safe` and `safety` beside: who's likelier to stay, or to go. */
function dangerLead(ctx: LeadContext, toGo: boolean): Lead {
  const danger = momentsCol(ctx, tagged(ctx, "danger"), toGo ? "higher" : "lower", { id: "danger", short: "In danger", label: "Times in danger (votes against them, at risk, in the bottom)" });
  if (!danger) return NONE("Nothing in this show's rulebook says who's in danger yet");
  const beside = [momentsCol(ctx, tagged(ctx, "safe"), toGo ? "lower" : "higher", { id: "safe", short: "Safe", label: "Times safely with the numbers" }), momentsCol(ctx, tagged(ctx, "safety"), toGo ? "lower" : "higher", { id: "safety", short: "Kept safe", label: "Times kept off the chopping block" })].filter((c): c is TableCol => !!c && c.id !== danger.id);
  return { kind: "table", col: danger, beside, why: toGo ? "Most often in danger first" : "Least often in danger first" };
}

/** The show's own points a part (its rulebook's), with `threat` moments beside: who's likelier to win. */
function winLead(ctx: LeadContext): Lead {
  const threat = momentsCol(ctx, tagged(ctx, "threat"), "higher", { id: "threat", short: "Big wins", label: "Wins that make them a target" });
  // A show's game scored by who lasts (lane 3 part 4, an Outlast's "Who wins?"): its points a part ("2.9 an episode") are everyone's
  // still in alike, so the show's big wins lead, the danger beside them; else who's been in danger least.
  if (ctx.byPlace && ctx.moments) {
    const safe = dangerLead(ctx, false);
    if (threat) return { kind: "table", col: threat, beside: safe.kind === "table" ? [safe.col] : [], why: "Most big wins first" };
    return safe;
  }
  return { kind: "table", col: gamePoints(ctx), beside: threat ? [threat] : [], why: "Most points first" };
}

/** What leads a question's answer: a table of the people, a moment's track record, or nothing. */
export function leadOfQuestion(q: Pick<SpecQuestion, "answer" | "settle">, ctx: LeadContext): Lead {
  const st = q.settle as { by: string; take?: string; moment?: string; stat?: string } | undefined;
  if (!st) return NONE("Nothing settles it");
  const about = ABOUT.has(q.answer);
  if (!PEOPLE.has(q.answer) && !about) return NONE("Not about the show's people");
  if (st.by === "moment" && st.moment) {
    // A question names its moment by the rulebook's id or by the key the stats count it under (an engine's event id, its alias).
    const m = (ctx.moments ?? []).find((x) => x.id === st.moment || keyOf(ctx, x.id) === st.moment);
    const col = m ? momentsCol(ctx, [m], "higher") : null;
    if (!col) return NONE("A moment this show's rulebook doesn't count");
    if (about) return { kind: "track", col, why: `How often it's happened` };
    return { kind: "table", col, beside: [], why: "Most often first" };
  }
  // People whose stats add up (Pick a few): what they'd do at its own table leads.
  const table = (st as { points?: Record<string, number> }).points;
  if (st.by === "stat" && st.take === "sum" && table) {
    const col = sportCol(ctx, table);
    return col ? { kind: "table", col, beside: [], why: "Most first" } : NONE("Stats this sport doesn't keep");
  }
  if (st.by === "stat" && st.stat) {
    const col = sportCol(ctx, { [st.stat]: 1 }, st.take === "least" ? "lower" : undefined);
    if (!col) return NONE("A stat this sport doesn't keep");
    if (about) return { kind: "track", col, why: "Their games against the line" };
    return { kind: "table", col, beside: [], why: st.take === "least" ? "Fewest first" : "Most first" };
  }
  if (about) return NONE("Nothing here says how it'll go");
  if (st.by === "results") {
    if (st.take === "out") return dangerLead(ctx, true);
    if (st.take === "stays") return dangerLead(ctx, false);
    if (st.take === "winner" || st.take === "placed" || st.take === "top" || st.take === "order") return winLead(ctx);
    if (st.take === "outlast") return { kind: "table", col: lasted(ctx), beside: [], why: "Lasted longest first" };
    return NONE("Nothing here says who's likelier");
  }
  if (st.by === "points") return { kind: "table", col: gamePoints(ctx), beside: [], why: "Most points first" };
  // A secret role, the show's calls, trivia, the couch's majority, a ticket, a fact, a phase, a game's final: nothing informs it.
  return NONE("Nothing here says who's likelier");
}

/** What leads a move that picks people for a game (a pick, a draft, a lineup, waivers), from how the game scores them. */
export function leadOfMove(spec: Pick<GameSpec, "get" | "score" | "count">, ctx: LeadContext): Lead {
  const score = spec.score as { by: string; means?: string; points?: Record<string, number> | null; only?: string[] | "card" };
  if (score.by === "survive") return score.means === "scores" ? winLead(ctx) : dangerLead(ctx, false);
  if (score.by === "stats") {
    const pts = score.points && Object.keys(score.points).length ? score.points : null;
    const col = pts ? sportCol(ctx, pts) : null;
    return col ? { kind: "table", col, beside: [], why: "Most first" } : NONE("Nothing this sport keeps scores it");
  }
  if (score.by === "moments") {
    // Only some moments count (a pick scored by them): those moments a part, weighted as the game scores them.
    if (Array.isArray(score.only) && score.only.length && ctx.moments) {
      const ms = ctx.moments.filter((m) => (score.only as string[]).includes(m.id) || (score.only as string[]).includes(keyOf(ctx, m.id)));
      const col = momentsCol(ctx, ms, "higher");
      if (col) return { kind: "table", col, beside: [], why: "Most often first" };
    }
    return { kind: "table", col: gamePoints(ctx), beside: [], why: "Most points first" };
  }
  if (score.by === "place") return { kind: "table", col: lasted(ctx), beside: dangerLead(ctx, false).kind === "table" ? [(dangerLead(ctx, false) as { col: TableCol }).col] : [], why: "Lasted longest first" };
  return NONE("Nothing here says who's likelier");
}
