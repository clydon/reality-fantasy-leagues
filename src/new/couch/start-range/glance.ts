import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import { draftOf } from "../gallery-bold/draft-words";
import { howLongOf, lengthsOf, lengthId, type Input, type Span } from "../gallery-bold/model";
import { momentsLine } from "../gallery-bold/moment-points";
import { teamOf } from "../gallery-bold/team-control";
import { countsOf, countsSaid } from "@/lib/sports/fantasy";
import { POINTS_NAMES } from "@/lib/game/scoring-worth";

// A game's settings as facts (docs/design-round/start-range-shape.md, R3): what can be changed about the game that's up, each as how it's
// set, two or three words. Pure: read from the spec, so whatever changes the game (a tap here, one of its turns, our AI) shows at once.
// And what it could become: the changes that make it another game, one tap each, with what each does in a few words.

type GM = typeof GalleryModule;

export interface Fact {
  id: string;
  label: string;
  value: string;
  /** Only how it always is ("None"): said quieter. */
  plain?: boolean;
  /** How it is and no other way: a tap says why, and it isn't marked as something to change. */
  fixed?: boolean;
}

type Loose = {
  stages?: unknown;
  get?: { by?: string; each?: number; own?: string; order?: string; budget?: number | { total?: number }; repeat?: string };
  score?: { by?: string; bank?: { start?: number }; only?: unknown; hits?: unknown; points?: unknown };
  extras?: { join?: string };
  ask?: { points?: number; asked?: string; answer?: string }[];
};
const DRAFT_WAY: Record<string, string> = { draw: "Out of a hat", blind: "Pick anyone", auction: "By bidding", snake: "Take turns" };

const onOf = (gm: GM, spec: Spec, row: string, pg: PageFacts) => gm.changeStates(spec, row, pg).filter((c) => c.on);

/** How long, in a few words: the runs' own ("To the finale", "Just Ep 7"), else its length's. */
export function longWords(gm: GM, spec: Spec, span: Span, input: Input): string {
  const run = howLongOf(input).options.find((x) => x.span.from === span.from && x.span.to === span.to);
  if (run && !input.sport) return run.label;
  const id = lengthId(span, input);
  return lengthsOf(spec, input, gm).find((l) => l.id === id)?.label.replace(/^The rest of the season$/, "Every game left") ?? "The season";
}

/** The game's facts, in the order people ask them: who, what you do, how it's scored and won, how long and when. */
export function factsOf(gm: GM, g: { spec: Spec; span: Span; bots: { n: number } | null }, input: Input, pg: PageFacts, own: boolean, turns: Turn[] = []): Fact[] {
  const spec = gm.expand(g.spec) as Spec & Loose;
  const kind = gm.kindOf(g.spec);
  const out: Fact[] = [];
  const mine = spec.extras?.join === "locked" || input.couch.members <= 1;
  const teams = onOf(gm, g.spec, "who", pg).find((c) => c.id === "teams" || c.id === "share");
  const bots = g.bots ? ` + ${g.bots.n} bot${g.bots.n > 1 ? "s" : ""}` : "";
  out.push({ id: "who", label: "Who plays", value: teams ? (teams.id === "teams" ? "In teams" : "Sharing teams") : `${mine ? (bots ? "You" : "Just you") : input.couch.members === 2 ? "Both of you" : `All ${input.couch.members} of you`}${bots}` });
  if (kind === "draft") {
    const t = teamOf(g.spec);
    out.push({ id: "team", label: "Your team", value: t.way === "all" || t.n === t.each ? `${t.each} each` : t.way === "best" ? `Best ${t.n} of ${t.each}` : `${t.n} of ${t.each} play` });
    const way = draftOf(g.spec).way as string;
    const b = spec.get?.budget;
    const budget = typeof b === "number" ? b : b?.total;
    out.push({ id: "play", label: "Your picks", value: budget && way !== "auction" ? `Under $${budget}` : (DRAFT_WAY[way] ?? "Take turns") });
  } else if (kind === "pick") {
    const n = spec.get?.each ?? 1;
    out.push({ id: "play", label: `Each ${input.ep}`, value: `${n} ${n === 1 ? "pick" : "picks"}${spec.get?.repeat === "never" ? ", no repeats" : ""}` });
  } else if (kind === "questions" && spec.ask?.length) {
    const n = spec.ask.length;
    out.push({ id: "play", label: spec.ask[0].asked === "once" ? "You answer" : `Each ${input.ep}`, value: `${n} ${n === 1 ? "question" : "questions"}` });
  }
  if (spec.score?.by === "moments") {
    const n = parseInt(momentsLine(gm, g.spec, pg) ?? "", 10);
    out.push({ id: "scoring", label: "Scoring", value: spec.score.only === undefined && spec.score.hits === undefined ? `Fantasy points, ${spec.score.points == null ? POINTS_NAMES.show : POINTS_NAMES.own}` : n ? `${n} ${n === 1 ? "way" : "ways"} to score` : "The show’s" });
  } else if (kind === "draft") out.push({ id: "scoring", label: "Scoring", value: spec.score?.by === "place" ? "How long they last" : input.sport ? ((c) => (c ? countsSaid(c) : "Every stat"))(countsOf(input.league, (spec.score as { points?: Record<string, number> } | undefined)?.points)) : "The show’s" });
  else if (kind === "questions" && !spec.score?.bank) {
    const pts = [...new Set((spec.ask ?? []).map((q) => Number(q.points ?? 0)))].filter((x) => x > 0).sort((a, b) => a - b);
    if (pts.length) out.push({ id: "play", label: "A right one", value: pts.length === 1 ? `${pts[0]} ${pts[0] === 1 ? "point" : "points"}` : `${pts[0]} to ${pts[pts.length - 1]} points` });
  }
  out.push({ id: "compete", label: "Who wins", value: onOf(gm, g.spec, "compete", pg)[0]?.name ?? "Most points" });
  out.push({ id: "length", label: "How long", value: longWords(gm, g.spec, g.span, input) });
  out.push({ id: "pace", label: "You each play", value: own ? "When you watch" : input.sport ? "As it’s on" : "As it airs" });
  const bets = onOf(gm, g.spec, "bets", pg).filter((c) => c.id !== "nobets");
  if (kind !== "draft" || bets.length) out.push({ id: "bets", label: "Bets", value: bets.length ? (spec.score?.bank ? `${spec.score.bank.start ?? 100} to bet` : bets[0].name) : "None", plain: !bets.length });
  // What's been added to it, wherever the catalog keeps it: whatever's ticked under the block is said in it.
  const extra = turns.filter((t) => t.on && EXTRA_ROWS.has(t.row) && t.id !== "cap");
  if (turns.some((t) => EXTRA_ROWS.has(t.row)) || extra.length) out.push({ id: "extras", label: "Extras", value: extra.length ? (extra.length > 1 ? `${extra.length} added` : extra[0].name) : "None", plain: !extra.length });
  // Eight at most, one block: where a game has more, the quietest go first.
  while (out.length > 8) {
    const i = out.findIndex((f) => f.plain);
    out.splice(i < 0 ? out.length - 1 : i, 1);
  }
  return out;
}

/** The catalog's rows whose changes are added to a game, not how it's played, won or bet on. */
export const EXTRA_ROWS = new Set(["play", "scoring", "twists", "season", "details"]);

/** What a game could become, by what it is: the ones that change it most first. */
const TURNS: Record<string, string[]> = {
  draft: ["matchups", "knockouts", "cap", "traitors", "teams", "captain", "replacements", "race", "bounty", "redraft", "market", "bot"],
  pick: ["matchups", "standing", "teams", "coop", "second", "stake", "knockouts", "bot"],
  questions: ["bank", "matchups", "coop", "teams", "knockouts", "majority", "beatbot", "double", "jackpot", "pot", "race", "early", "bot"],
};
/** Each as a person would say it, and what it does ("{ep}": an episode, a week). */
const SAYS: Record<string, [string, string]> = {
  matchups: ["Head to head", "You against one of them each {ep}"],
  knockouts: ["Knockouts", "The lowest is out till one’s left"],
  cap: ["On a budget", "Everybody has a price"],
  traitors: ["Secret roles", "One of you is playing against the rest"],
  teams: ["In teams", "Split up, score together"],
  captain: ["Double points", "One of yours scores double"],
  replacements: ["A second chance", "Pick again when one goes home"],
  standing: ["A second chance", "One miss isn’t the end"],
  race: ["A race", "First to 50 wins"],
  bounty: ["Bounties", "Vote theirs out, take their points"],
  redraft: ["Pick again", "New teams at the next stage"],
  market: ["Buy and sell", "Trade them as their prices move"],
  coop: ["All of you together", "Against the show, sharing lives"],
  second: ["Two picks", "On a night two go home"],
  stake: ["A stake", "Bet on how sure you are"],
  bank: ["With a bank", "100 each, bet on every guess"],
  majority: ["Read each other", "Guess what most of you will say"],
  beatbot: ["Beat the bot", "Score when it’s wrong"],
  double: ["Double or nothing", "Risk your points on one guess"],
  jackpot: ["A jackpot", "Nobody right? It grows"],
  pot: ["Split the pot", "Everyone right shares it"],
  early: ["Early pays more", "Sooner you say it, the more it’s worth"],
  bot: ["A bot", "Takes a seat beside you"],
};
/** What a turn sets once it's on, past the change itself. */
const SETS: Record<string, [string, unknown]> = { race: ["to", 50], traitors: ["count", 1], standing: ["lives", 2] };

export interface Turn {
  id: string;
  name: string;
  line: string;
  icon: string;
  on: boolean;
  /** The catalog's row it belongs to. */
  row: string;
}

/** What a change does, as it's said here; the catalog's own line where it has none. */
export const turnLine = (id: string, own: string, ep: string) => (SAYS[id]?.[1] ?? own).replace("{ep}", ep);

/** The game with a turn made, or null where this game, this couch or this season can't have it. */
export function turned(gm: GM, spec: Spec, id: string, pg: PageFacts): Spec | null {
  try {
    let next = gm.applyChange(spec, id, pg);
    const set = SETS[id];
    if (set && gm.changeStates(next, gm.changeById(id)?.row ?? "", pg).find((c) => c.id === id)?.controls.some((k) => k.id === set[0])) next = gm.setControl(next, id, set[0], set[1], pg);
    if (!gm.check(next, pg).ok) next = gm.fitToLimits(next, pg).spec;
    return gm.check(next, pg).ok ? next : null;
  } catch {
    return null;
  }
}

/** What it could become: the turns this game, this couch and this season can have, and the ones on. */
export function turnsOf(gm: GM, g: { spec: Spec; bots: { n: number } | null }, input: Input, pg: PageFacts): Turn[] {
  const kind = gm.kindOf(g.spec);
  const out: Turn[] = [];
  for (const id of TURNS[kind] ?? []) {
    const c = gm.changeById(id);
    if (!c) continue;
    const st = gm.changeStates(g.spec, c.row, pg).find((x) => x.id === id);
    const on = id === "bot" ? !!g.bots : !!st?.on;
    if (!st || st.coming || (st.why && !on)) continue;
    if (id === "race" && pg.left && pg.left < 8 && !on) continue;
    if (id === "bot" && gm.botsFit(g.spec)) continue;
    if (!on && id !== "bot" && !turned(gm, g.spec, id, pg)) continue;
    const [name, line] = SAYS[id] ?? [c.name, c.line];
    out.push({ id, name, line: line.replace("{ep}", input.ep), icon: c.icon, on, row: c.row });
  }
  return out;
}
