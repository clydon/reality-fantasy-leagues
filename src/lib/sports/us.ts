// A league's Games tab, "how we're doing and what's on" (docs/design-round/league-games-spec.md, 3 to 6): what's due and which of it first, everybody's
// numbers as they're said, and where each of our games stands in What's on. Pure: the page (src/new/sports/us/) hands it what it read, and
// tests/league-us.test.js what it must say.

import { dueTitle, sayTime } from "../game/due-words";
import { someNamed } from "../game/people-named";
import { isNamedDay } from "./big-days";
import { eastDay } from "./hold";
import type { CouchRound, CouchTable, RoundGame, TablePerson, Tally } from "./couch-picks";

// ---------- what's due ----------

/** A move of mine in one of our games here, as Home lists them. */
export interface OurMove {
  leagueId: string;
  kind?: string;
  text: string;
  leagueName: string;
  deadline?: string | null;
}
export interface DueIn {
  /** The week's picks: the table's own (null: nothing left to pick, or a league with a game most nights, whose night isn't owed by anybody). */
  picks: CouchTable["due"];
  unit: CouchTable["unit"];
  /** My games here that are the week's picks: their moves are those picks', said once. */
  sheets: ReadonlySet<string>;
  moves: OurMove[];
  /** The next game of the league, where there's nothing to do: what starts, and when. */
  next: { label: string; at: string } | null;
  now: number;
  tz?: string | null;
}
export type DuePlate =
  | { kind: "picks"; tag: string; head: string; line: string; go: string; done: boolean; then: string | null }
  | { kind: "move"; leagueId: string; tag: string; head: string; line: string; go: string; done: false; then: string | null };

const starts = (at: string, now: number, tz?: string | null) => {
  const t = sayTime(Date.parse(at), now, tz);
  return /^\d/.test(t) ? `starts at ${t}` : `starts ${t}`;
};
const atOf = (m: OurMove) => (m.kind === "draftTurn" ? -Infinity : m.deadline ? Date.parse(m.deadline) : Infinity);
/** "Set your lineup", and in which: what follows the first thing due. */
const thenOf = (xs: string[]) => (xs.length ? `Then ${xs[0].charAt(0).toLowerCase()}${xs[0].slice(1)}${xs.length > 1 ? `, and ${xs.length - 1} more` : ""}` : null);

/**
 * The one plate: whatever stops being mine soonest, a draft waiting on me first; the rest in a line under its button. The week's picks are always due
 * while a game of it is still to start, whoever started what. All picked, they stay as the way back to them, unless something else is due.
 */
export function duePlate(o: DueIn): DuePlate | null {
  const moves = o.moves.filter((m) => !o.sheets.has(m.leagueId)).sort((a, b) => atOf(a) - atOf(b));
  const p = o.unit === "week" ? o.picks : null;
  const said = (m: OurMove) => `${dueTitle(m.text)} in ${m.leagueName}`;
  const one = p?.games === 1 && !p.begun;
  const picksThen = p && p.left ? (p.left === 1 ? "Pick the last winner" : `Pick ${p.left} winners`) : null;
  const first = moves[0];
  if (first && (!p || !p.left || atOf(first) < Date.parse(p.next))) {
    const at = atOf(first);
    const by = Number.isFinite(at) ? `by ${sayTime(at, o.now, o.tz)}` : first.kind === "draftTurn" ? "Everybody’s waiting on you" : null;
    return { kind: "move", leagueId: first.leagueId, tag: "Your move", head: first.leagueName, line: by ?? "", go: dueTitle(first.text), done: false, then: thenOf([...(picksThen ? [picksThen] : []), ...moves.slice(1).map(said)]) };
  }
  if (!p) return null;
  if (!p.left) return { kind: "picks", tag: p.round.label, head: one ? "You’ve picked it" : p.begun ? "All picked" : `All ${p.games} picked`, line: one ? "Change it until it starts" : "Change one until its game starts", go: one ? "See your pick" : "See your picks", done: true, then: null };
  const some = p.left < p.games || p.begun;
  return {
    kind: "picks",
    tag: p.round.label,
    head: one ? "One winner to pick" : `${p.left} ${p.left === 1 ? "winner" : "winners"}${p.left < p.games ? " left" : ""} to pick`,
    // (The first one of theirs to go, never one they've picked.)
    line: `${one ? "It" : p.left === 1 ? "That game" : p.left < p.games ? "The first of them" : p.begun ? "The next game" : "The first game"} ${starts(p.next, o.now, o.tz)}`,
    go: p.left === 1 ? "Pick who wins" : some && p.left < p.games ? "Finish your picks" : "Make your picks",
    done: false,
    then: thenOf(moves.map(said)),
  };
}
/** The line over a day everybody knows (big-days.ts), its games to pick under it: what a pick is, for whoever's made none, and who else has; then how many
 *  you've made. `open`: how many are still to start; none, and there's nothing to say. `others`: who else has picked any of them. */
export function bigSays(o: { games: number; open: number; mine: number; others: string[] }): string | null {
  if (!o.open) return null;
  const them = o.others.length ? ` ${someNamed(o.others)} ${o.others.length === 1 ? "has" : "have"} picked.` : "";
  if (!o.mine) return `Tap who you think wins.${them}`;
  if (o.mine >= o.games) return o.games === 1 ? "You’ve picked it. Change it until it starts." : `All ${o.games} picked. Change one until it starts.`;
  return `You’ve picked ${o.mine} of ${o.games}.${them}`;
}
/** Nothing due at all: what's next, or null where nobody knows. */
export const nothingDue = (o: Pick<DueIn, "next" | "now" | "tz">): string | null => (o.next ? `Nothing to do. ${o.next.label} ${starts(o.next.at, o.now, o.tz)}.` : null);

/** What's due, by the phone's own list of the week's games: for a league nobody's ever made the server's list of (couch-picks.ts slate). */
export function ownDue(games: { id: string; at: string | null; state: string; called: string | null }[], picked: (id: string) => boolean, week: { key: string; label: string }, now: number): CouchTable["due"] {
  const all = games.filter((g) => g.at && g.called !== "postponed" && g.called !== "canceled").sort((a, b) => a.at!.localeCompare(b.at!));
  const open = all.filter((g) => g.state === "pre" && Date.parse(g.at!) > now);
  if (!open.length) return null;
  return { round: { ...week, said: "This week", short: /\d+$/.exec(week.label)?.[0] ?? week.label }, games: open.length, left: open.filter((g) => !picked(g.id)).length, begun: open.length < all.length, next: (open.find((g) => !picked(g.id)) ?? open[0]).at!, sheet: null };
}

// ---------- how we're doing ----------

/** A number as it's drawn (couch/us/how-were-doing.tsx DoingCell). */
export interface SaidCount {
  n: number | null;
  of: number | null;
  yet: boolean;
  held: boolean;
  lit: boolean;
}
/** One of somebody's counts. `best`: the most right anybody has in that column, for the weeks (nobody's lit over the season, where one of us may have
 *  picked twice as many). `open`: a game of it hasn't started, so there could still be one. */
export function countOf(t: Tally, o: { best: number | null; open: boolean }): SaidCount {
  const none = { n: null, of: null, yet: false, held: false, lit: false };
  if (t.of) return { n: t.right, of: t.of, yet: false, held: false, lit: o.best === null || t.right === o.best };
  if (t.held) return { ...none, held: true };
  // (Only ties so far, or none of it decided: "Not yet" while there's a game of it to come; after that an empty place, never a nought.)
  return { ...none, yet: o.open || t.picked > 0 };
}

export interface SaidPerson {
  id: string;
  name: string;
  you: boolean;
  line: string | null;
  counts: SaidCount[];
}
export interface SaidTable {
  cols: { key: string; label: string; quiet: boolean; /** The round a tap on its numbers opens: its latest; null, the season. */ round: string | null }[];
  people: SaidPerson[];
  /** Where a tap on somebody goes: the first column with something decided or held. */
  latest: { round: string; label: string } | null;
  /** Something of the weeks here is held. */
  held: boolean;
}
/** How the list goes, said where it could go by more than one of its columns: whoever has the most right in the first of them is on top, however they stand
 *  in the others (somebody's 122 for the season under your 109 read as a mistake). */
export const orderSaid = (cols: { label: string }[]): string | null => (cols.length > 1 ? `Best ${cols[0].label.charAt(0).toLowerCase()}${cols[0].label.slice(1)} first` : null);
export function saidTable(t: CouchTable): SaidTable {
  const best = t.cols.map((c, i) => (c.rounds ? Math.max(0, ...t.people.map((p) => p.cols[i].right)) : null));
  const open = t.cols.map((c) => !!t.due && !!c.rounds?.includes(t.due.round.key));
  const cols = t.cols.map((c) => ({ key: c.key, label: c.label, quiet: !c.rounds, round: c.rounds?.at(-1) ?? null }));
  const at = t.cols.findIndex((c, i) => !!c.rounds && t.people.some((p) => p.cols[i].of > 0 || p.cols[i].held > 0));
  const left = (p: TablePerson) => (p.you || !p.left ? null : `${p.left} left to pick`);
  return {
    cols,
    people: t.people.map((p) => ({ id: p.id, name: p.you ? "You" : p.name, you: !!p.you, line: left(p), counts: p.cols.map((c, i) => countOf(c, { best: best[i], open: open[i] })) })),
    latest: at < 0 ? null : { round: cols[at].round!, label: cols[at].label },
    held: t.people.some((p) => p.cols.some((c, i) => !!t.cols[i].rounds && c.held > 0)),
  };
}
// The season's page (docs/design-round/league-games-spec.md, 3): who's ahead, week by week.

/** By the season alone: the most right, then the fewest wrong. */
export const seasonOrder = (t: CouchTable): TablePerson[] => {
  const s = (p: TablePerson) => p.cols.at(-1) ?? { right: 0, of: 0 };
  return [...t.people].filter((p) => s(p).of > 0 || (p.cols.at(-1)?.picked ?? 0) > 0).sort((a, b) => s(b).right - s(a).right || s(a).of - s(a).right - (s(b).of - s(b).right) || a.name.localeCompare(b.name));
};
/** Everybody's right picks added up, over the rounds with something decided; the best few and me, so the lines can be told apart. */
export function raceOf(t: CouchTable, most: number): { rounds: CouchTable["rounds"]; lines: { id: string; name: string; you?: boolean; at: number[]; from: number }[] } {
  const at = t.rounds.map((_, i) => i).filter((i) => t.people.some((p) => p.rounds[i].of > 0));
  const order = seasonOrder(t).filter((p) => at.some((i) => p.rounds[i].of > 0));
  const top = order.slice(0, most);
  const few = top.some((p) => p.you) ? top : [...order.slice(0, most - 1), ...order.filter((p) => p.you)];
  return {
    rounds: at.map((i) => t.rounds[i]),
    lines: few.map((p) => {
      let n = 0;
      return { id: p.id, name: p.name, you: p.you, at: at.map((i) => (n += p.rounds[i].right)), from: Math.max(0, at.findIndex((i) => p.rounds[i].picked > 0) - 1) };
    }),
  };
}
/** Who got the most right in each round that's over, everybody who's level; nobody where nobody got any, or where some of it's held from me. */
export const wonEach = (t: CouchTable) =>
  t.rounds.flatMap((r, i) => {
    if (r.open || !t.people.some((p) => p.rounds[i].of > 0 || p.rounds[i].held > 0)) return [];
    const best = t.people.some((p) => p.rounds[i].held) ? 0 : Math.max(...t.people.map((p) => p.rounds[i].right));
    return [{ key: r.key, label: r.label, short: r.short, who: best ? t.people.filter((p) => p.rounds[i].right === best).map((p) => ({ id: p.id, name: p.you ? "You" : p.name })) : [] }];
  });
/** The way to a column's own games: "Last week's games". */
export const gamesWords = (label: string) => `${label}’s games`;

// ---------- what's on ----------

/** One of our games here, mine or one of the couch's to join. */
export interface OurGame {
  id: string;
  /** "Squares, Bills at Packers", "Every Patriots game". */
  name: string;
  /** I'm in it; else it's one to join. */
  mine: boolean;
  /** How long it lasts: a day (one real game, or a night of them), one of the league's weeks, or longer. */
  long: "day" | "week" | "season";
  /** That week ("Week 16"). */
  week: string | null;
  /** When it starts, or its next game does. */
  at: string | null;
  /** On now, as far as I may be told. */
  live: boolean;
  /** Over, as far as I may be told: not here any more, but on its week's page. */
  over: boolean;
}
/** How long a game lasts, from what it's on (game-title.ts sportsOn). `weeks`: the league's own, by name. */
export function lengthOf(o: { event: string | null; what: string | null; weeks: string[] }): Pick<OurGame, "long" | "week"> {
  const what = o.what ?? "";
  if (o.event || /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), [A-Z][a-z]{2} \d+$/.test(what) || isNamedDay(what)) return { long: "day", week: null };
  return o.weeks.includes(what) || /^Week \d+$/.test(what) ? { long: "week", week: what } : { long: "season", week: null };
}
/** A game's name on its line, from the one every list has ("Squares · Bills at Packers": play-name.ts sportsGameName): what it is and the real game it's on,
 *  "Squares, Bills at Packers"; one that's a question after the game it's of, "Bills at Packers: More than 48 points?"; one over a week or the season by
 *  what it is alone, since its heading says how long. */
export function lineName(name: string, long: OurGame["long"] = "day"): string {
  const at = name.indexOf(" · ");
  if (at < 0) return name;
  const [kind, on] = [name.slice(0, at), name.slice(at + 3)];
  if (long === "week" || (long === "season" && !/^(Every|\d+) /.test(on))) return kind;
  return kind.endsWith("?") ? `${on}: ${kind}` : `${kind}, ${on}`;
}

/** A game's picture, by what it's called (couch/gallery-bold/icons.tsx; the same ones it wears in Start a game). */
const ICONS: [RegExp, string][] = [
  [/squares/i, "s-squares"],
  [/confidence/i, "confidence"],
  [/guillotine/i, "guillotine"],
  [/best ball/i, "bestball"],
  [/head.to.head pick/i, "h2hpicks"],
  [/categor/i, "s-cats"],
  [/\broto\b/i, "s-roto"],
  [/auction/i, "auction"],
  [/keeper|dynasty/i, "keeper"],
  [/bracket/i, "s-bracket"],
  [/parlay/i, "parlay"],
  [/betting|\bbank\b/i, "bank"],
  [/prop sheet|three calls/i, "props"],
  [/over ?\/ ?under|^(more|fewer) than|\bor (more|fewer)\b|margin/i, "overunder"],
  [/pick a few|scorer|home run|who (gets|has|scores) |\bmost\b|\bpool\b/i, "most"],
  [/^who wins|pick.?em|\bpicks\b|^every /i, "picks"],
  [/draft|league|fantasy|points|high score/i, "fantasy"],
];
export const iconOf = (name: string): string => ICONS.find(([is]) => is.test(name))?.[1] ?? "sheet";

/** Who's in a game I could join: "Riley's in", "Riley and Mo are in". */
export const whosIn = (names: string[]): string => (names.length ? (names.length === 1 ? `${names[0]}’s in` : `${someNamed(names)} are in`) : "Nobody’s in yet");
/** A move of mine in one, on its line: what there is to do, and until when. */
export const moveLine = (m: { text: string; deadline: string | null }, now: number, tz?: string | null): string => `${dueTitle(m.text)}${m.deadline ? ` by ${sayTime(Date.parse(m.deadline), now, tz)}` : ""}`;
export interface OnGroupOf<G> {
  key: string;
  label: string;
  games: G[];
}
const dayKey = (t: number, tz?: string | null) => new Intl.DateTimeFormat("en-CA", { timeZone: tz ?? undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
/** A day as a heading: "Tonight" (from five o'clock, the reader's own), "Today", "Tomorrow", "Thursday", "Fri, Jan 1". */
export function dayWords(at: string, now: number, tz?: string | null): string {
  const t = Date.parse(at);
  const [a, b] = [dayKey(t, tz), dayKey(now, tz)];
  const days = Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: tz ?? undefined, hour: "numeric", hourCycle: "h23" }).format(t));
  if (days <= 0) return hour >= 17 ? "Tonight" : "Today";
  if (days === 1) return "Tomorrow";
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: tz ?? undefined, ...o }).format(t);
  return days < 7 ? f({ weekday: "long" }) : f({ weekday: "short", month: "short", day: "numeric" });
}
/** Whether one that's done has left the list for its week's page: a day's by the next morning (a night's over at four, the reader's own), a week's as the
 *  league's week turns, a longer one a week after its last game. Till then it says how it went. */
export function leftList(g: Pick<OurGame, "long" | "week"> & { last: string | null }, o: { week: string | null; now: number; tz?: string | null }): boolean {
  if (!g.last) return true;
  const [last, night] = [Date.parse(g.last), (t: number) => dayKey(t - 4 * 3_600_000, o.tz)];
  if (g.long === "day") return night(last) < night(o.now);
  return g.long === "week" && o.week ? g.week !== o.week : o.now - last > 7 * 86_400_000;
}
/** Our games in the order they're on: what's on now, then a day at a time, then the ones for a week (`week`: the league's own, "Week 16"), then those that go
 *  on all season; mine before the ones to join. One that's over isn't on. */
export function onNow<G extends OurGame>(games: G[], o: { week: string | null; now: number; tz?: string | null }): OnGroupOf<G>[] {
  const on = games.filter((g) => !g.over);
  const start = (g: G) => (g.at ? Date.parse(g.at) : Number.MAX_SAFE_INTEGER);
  const byStart = (a: G, b: G) => start(a) - start(b) || a.name.localeCompare(b.name);
  const out: OnGroupOf<G>[] = [];
  const put = (key: string, label: string, g: G) => {
    const x = out.find((y) => y.key === key);
    if (x) x.games.push(g);
    else out.push({ key, label, games: [g] });
  };
  const [days, weeks] = [on.filter((g) => g.long === "day"), on.filter((g) => g.long === "week")];
  for (const g of days.filter((x) => x.live).sort(byStart)) put("now", "On now", g);
  for (const g of days.filter((x) => !x.live).sort(byStart)) put(g.at ? `day:${dayKey(Date.parse(g.at), o.tz)}` : "day", g.at ? dayWords(g.at, o.now, o.tz) : "Soon", g);
  for (const g of weeks.sort(byStart)) put(`week:${g.week}`, !o.week || g.week === o.week ? "This week" : g.week!, g);
  for (const g of on.filter((x) => x.long === "season").sort(byStart)) put("season", "All season", g);
  return out.map((x) => ({ ...x, games: [...x.games.filter((g) => g.mine), ...x.games.filter((g) => !g.mine)] }));
}

// ---------- a game we watch together ----------

/** A game of today's some of us are in for or watching, or one to start with (docs/design-round/league-games-spec.md, 8). */
export interface NightGame<G> {
  game: G;
  on: boolean;
  /** How it stands may be told. */
  open: boolean;
  /** Who's watching it now, and who said before it started that they would, by account. */
  here: string[];
  said: string[];
}
/** The most of them at once: a Sunday has a dozen on. */
const NIGHTS = 2;
/** No game is still on this long after it started, whatever the last answer we had about it said (a source that's stopped answering). */
const LONGEST = 6 * 3_600_000;
/** Whoever opens a league's page during a game came for that game, so one that's on comes first, somebody in it or not: the ones we're in, else my own
 *  team's, else the only one on. Then those still to come today that somebody's in for; while nobody's in any, my team's, or the only one left. `over`: done,
 *  as far as I may be told (held, by the clock alone). `open`: how it stands may be told: who's watching goes as a game ends, and would say so. `here`,
 *  `said`: the couch's (sports/watching.ts). `mine`: a team I follow is in it. */
export function nightsOf<G extends { id: string; at: string | null; called?: string | null }>(
  games: G[],
  o: { now: number; begun: (g: G) => boolean; over: (g: G) => boolean; open: (g: G) => boolean; here: { game: string; userId: string }[]; said: { game: string; userId: string }[]; mine: (g: G) => boolean }
): NightGame<G>[] {
  const who = (xs: { game: string; userId: string }[], g: G) => [...new Set(xs.filter((x) => x.game === g.id).map((x) => x.userId))];
  const today = eastDay(o.now);
  const all = games
    .filter((g) => g.at && g.called !== "postponed" && g.called !== "canceled" && !o.over(g) && o.now - Date.parse(g.at) < LONGEST && (o.begun(g) || eastDay(Date.parse(g.at)) === today))
    .sort((a, b) => a.at!.localeCompare(b.at!) || a.id.localeCompare(b.id))
    .map((g): NightGame<G> => {
      const on = o.begun(g);
      // (There before it starts, they're in for it.)
      return { game: g, on, open: o.open(g), here: on && o.open(g) ? who(o.here, g) : [], said: on ? who(o.said, g) : who([...o.said, ...o.here], g) };
    });
  const ours = (xs: NightGame<G>[]) => xs.filter((x) => x.here.length || x.said.length);
  const first = (xs: NightGame<G>[]) => ((x) => (x ? [x] : []))(xs.find((y) => o.mine(y.game)) ?? (xs.length === 1 ? xs[0] : null));
  const [on, left] = [all.filter((x) => x.on), all.filter((x) => !x.on)];
  return [...(ours(on).length ? ours(on) : first(on)), ...(ours(all).length ? ours(left) : first(left))].slice(0, NIGHTS);
}
/** Who's in, or watching, in words; yours first. Nothing of one that's held where nobody said they'd be in: that nobody's watching is news too. */
export function nightSays(x: { on: boolean; open: boolean; here: string[]; said: string[] }): string {
  const [one, more] = x.on ? x.here : [];
  if (one) return more ? `${someNamed(x.here)} are watching` : one === "You" ? "You’re watching" : `${one}’s watching`;
  if (x.on && !x.said.length) return x.open ? "Nobody’s watching yet" : "";
  return x.said.length === 1 && x.said[0] === "You" ? (x.on ? "You’re in" : "Just you so far") : whosIn(x.said);
}

// ---------- one round, opened ----------

/** What became of a pick, as far as I may be told. */
export type Came = "right" | "wrong" | "tie" | "held" | "waiting";
/** `side`: a team's id, or "draw", which some leagues take. */
export function cameOf(g: Pick<RoundGame, "state" | "winner">, side: string): Came {
  if (g.state === "held") return "held";
  if (!g.winner) return "waiting";
  if (g.winner === "tie") return side === "draw" ? "right" : "tie";
  return g.winner === side ? "right" : "wrong";
}
export const pickOf = (w: Pick<CouchRound, "picks">, who: string, game: string): string | null => w.picks.find((p) => p.who === who && p.game === game)?.side ?? null;

export interface PairOf {
  /** Two different teams, the ones there's most to say about; the same one; and those only one of us picked. */
  differ: RoundGame[];
  same: RoundGame[];
  onlyThem: RoundGame[];
  onlyYou: RoundGame[];
}
/** Me and somebody, game by game, a pick on a game to come as it's made. */
export function pairOf(w: Pick<CouchRound, "games" | "picks">, me: string, them: string): PairOf {
  const out: PairOf = { differ: [], same: [], onlyThem: [], onlyYou: [] };
  for (const g of w.games) {
    if (g.state === "off") continue;
    const [m, t] = [pickOf(w, me, g.id), pickOf(w, them, g.id)];
    if (m && t) (m === t ? out.same : out.differ).push(g);
    else if (t) out.onlyThem.push(g);
    else if (m) out.onlyYou.push(g);
  }
  return out;
}
/** How many of some games somebody got right, in words ("8 right"); null while one of them is held from me, or none is decided. */
export function rightIn(w: Pick<CouchRound, "picks">, who: string, games: RoundGame[]): number | null {
  const came = games.map((g) => ((side) => (side ? cameOf(g, side) : "waiting"))(pickOf(w, who, g.id)));
  if (came.includes("held") || !came.some((c) => c === "right" || c === "wrong")) return null;
  return came.filter((c) => c === "right").length;
}
/** What's under somebody's number at the head of a week's sheet. Nothing picked is "not yet" while they still could; after that nothing's said, since a
 *  nought reads as a bad week. `open`: a game of it hasn't started. */
export function sheetUnder(t: Tally, open: boolean): string | undefined {
  if (t.of) return `of ${t.of}`;
  if (t.held) return "hidden";
  return t.picked ? "picked" : open ? "not yet" : undefined;
}
/** What's said beside a heading of the pair's: "You got 1, Riley got 3", "8 right". */
export function pairAside(w: Pick<CouchRound, "picks">, x: PairOf, key: keyof PairOf, me: string, them: { id: string; name: string }): string | null {
  const [a, b] = [rightIn(w, me, x[key]), rightIn(w, them.id, x[key])];
  if (key === "differ") return a === null || b === null ? null : `You got ${a}, ${them.name} got ${b}`;
  const n = key === "onlyThem" ? b : a;
  return n === null ? null : `${n} right`;
}
