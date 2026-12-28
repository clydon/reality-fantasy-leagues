// Channels' sport (docs/PLAN-hub.md slice 4; the rules: docs/design-round/hub-channels.md): a team I follow is a channel, before, during and
// after its game; a league I follow with no team in it (or play in) is one too; and each league is a line under the row. Pure
// (tests/hub-channels.test.js): src/new/hub/channels/sports.ts hands it today's strip's reads, team.tsx and league-line.tsx draw it.
//
// Scores are held unless they've been asked for. A held game never says how it stands, nor whether it's still on (lib/sports/hide.ts): "On
// now" is by the clock alone, for as long as a game like it runs, so overtime and a blowout both read the same. After that it's only
// "since 1 PM", with the way in still there, until no game could still be going.
import type { Move } from "@/new/data";
import { airTime, dayDiff, hourOf } from "@/new/clock";
import { begun } from "@/lib/sports/hide";
import type { Act, Now, Person } from "./channels";
import { cap, DAY, HOUR, names, shortDay } from "./words";

export interface Side {
  id: string;
  name: string;
  abbr: string;
  /** Its colour (hex, no #), and its key for the couch's own picture of it. */
  color: string | null;
  alt?: string | null;
  key: string;
  home: boolean;
  score: number | null;
  record: string | null;
}

/** pre: to come. on: on now. since: begun, and nobody can say more. over: it's over. */
export type Moment = "pre" | "on" | "since" | "over";

/** A game as I may be told it: `told`, its score may be said and is here; `waiting`, it may be and is on its way; neither, held. */
export interface Match {
  id: string;
  league: string;
  at: number;
  /** Its day is known and its time isn't. */
  tbd: boolean;
  /** Not today: its day is said with its time wherever it stands beside others. */
  day: boolean;
  network: string | null;
  /** The city, where neither team is at home. */
  place: string | null;
  /** The line on it in words ("DET by 3"), before it starts. */
  odds: string | null;
  away: Side;
  home: Side;
  moment: Moment;
  told: boolean;
  waiting: boolean;
  /** Told, and on: "0:24 left · 2nd". */
  clock: string | null;
  /** What's here of it is too old to be read as now: it's being asked for again. */
  old: boolean;
  /** Behind on my own clock in it: "Q2 0:00". */
  behind: string | null;
}
/** A matchup on a week's picks, with the side I've said. */
export type Said = Match & { yours?: string | null };

/** What the phone has of a game (the week's read), before it's judged. */
export interface RawGame {
  id: string;
  league: string;
  at: string | null;
  state: "pre" | "in" | "post";
  final: boolean;
  called: string | null;
  tbd?: boolean;
  network: string | null;
  place?: string | null;
  line: string | null;
  clock: { period: number | null; display: string | null; detail: string | null; half: boolean } | null;
  sides: { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null; home: boolean | null; score: string | null; record: string | null }[];
}

export interface Team {
  league: string;
  id: string;
  name: string;
  abbr: string;
  color: string | null;
  alt?: string | null;
  key: string;
  /** My team in its league (the first I followed there, or the one I made it). */
  first: boolean;
  /** When I took it up; who else follows it. */
  since: number | null;
  fans: Person[];
}

export interface League {
  league: string;
  name: string;
  /** I follow it; else a game of mine is in it. */
  follows: boolean;
  fans: Person[];
  art: { src: string; position: string } | null;
  /** Its week ("Week 6") and every one of its weeks, for a league people follow by the week; off-season, when it's back. */
  week: string | null;
  weeks: { label: string; from: string; to: string }[];
  on: boolean;
  /** Its playoffs: who plays next is how the last one went. Null while that isn't known. */
  post: boolean | null;
  back: string | null;
}

export interface Sports {
  teams: Team[];
  leagues: League[];
  matches: Match[];
  /** On their way: a league's days ("football/nfl": a first visit, before the server has asked for them all), or one team's next game
   *  ("football/nfl|17": its week off). A team of mine with none found is a channel all the same, its game's room held; what's counted over a
   *  league's week waits. */
  coming?: Set<string>;
  /** Seen on an earlier visit: it's done with. */
  seen: (id: string) => boolean;
  /** Each game of mine's league, and the games it's on. */
  plays: Map<string, { league: string; events: string[] }>;
  /** This couch's picks of a week (or a day) still going, the one that's over first first. */
  picks?: Picks[];
}
/** The picks of a week, as the home read has them (server/sports/picks-in.ts): how many of its games I've picked, and who else has any. */
export interface Picks {
  league: string;
  /** "Week 16", and its page. */
  label: string;
  href: string;
  /** I'm in it. */
  mine: boolean;
  in: number;
  of: number;
  few?: true;
  who: string[];
}

interface Base {
  id: string;
  name: string;
  full: string;
  league: string;
  leagueName: string;
  /** When I took it up: its place in the row. */
  since: number | null;
  head: string;
  under: string | null;
  act: Act | null;
  tag: string;
  lit: boolean;
  live: boolean;
  theirs: false;
  hot: null;
  told: null;
  waits: false;
  won: false;
  /** It has something for me by its own reads, whoever's watching: what the row's order goes by (that comes later, with the couch's read). */
  calls: boolean;
  /** What's due on it, the soonest first. */
  moves: Move[];
  /** The first of them, said where the bar has something else to say. */
  owes: { title: string; under: string; href: string } | null;
  /** A game of mine in its league: how it stands. */
  standing: { name: string; fact: string; href: string } | null;
  /** Who else follows it, and who's watching it (its game, or any of its games) now. */
  fans: Person[];
  watchers: Person[];
}
export interface TeamChannel extends Base {
  kind: "team";
  team: Team;
  /** Null while its league's days are on their way (Sports.coming). */
  match: Match | null;
  /** Once it's over: the one after it. */
  next: string | null;
}
export interface LeagueChannel extends Base {
  kind: "league";
  art: League["art"];
  /** What the page is called where that isn't the league: a couch's picks of it, to a guest in them who's on no couch ("Week 16 picks"). */
  title: string | null;
  /** The first three of its games that are on, else that are next: its picture. */
  games: Said[];
  /** Who else on the couch has picked in the week's picks; null where nobody has. `all`: on a page that is those picks, how many are in it. */
  pickers: { who: Person[]; mine: boolean; label: string; href: string; all?: number } | null;
  /** Its games that are on, and held. */
  held: string[];
}
export type SportChannel = TeamChannel | LeagueChannel;

// ---------- a game ----------

const sportOf = (league: string) => league.split("/")[0];
/** How long a game of each runs, nearly every time. */
const RUNS: Record<string, number> = { football: 3.25, basketball: 2.4, hockey: 2.6, baseball: 3, soccer: 2 };
/** After that, how long one still could be going. */
const STILL = 1.75 * HOUR;
export const runsFor = (league: string) => (RUNS[sportOf(league)] ?? 3) * HOUR;

const ORD = ["", "1st", "2nd", "3rd", "4th"];
/** Where it is, as people say it: "0:24 left · 2nd", "Halftime", "3:10 left · overtime"; else the league's own words ("Top 5th"). */
export function clockWords(league: string, c: { period: number | null; display: string | null; detail: string | null; half: boolean } | null): string | null {
  if (!c) return null;
  if (c.half) return "Halftime";
  const sport = sportOf(league);
  const last = sport === "hockey" ? 3 : sport === "football" || sport === "basketball" ? 4 : 0;
  if (!last || c.period == null || c.period < 1) return c.detail ? c.detail.split(" - ")[0] : null;
  const part = c.period > last ? "overtime" : ORD[c.period];
  if (!c.display) return part;
  return /^0?0:00(\.0)?$/.test(c.display) ? `End of ${c.period > last ? "" : "the "}${part}` : `${c.display} left · ${part}`;
}

/** How it stands in the least room: "3:31 · 2nd", "End 1st", "Final", its time before it starts. */
export const shortState = (m: Match): string =>
  m.moment === "pre" ? (m.tbd ? "To be set" : m.day ? airTime(m.at) : hourOf(m.at))
  : m.moment === "over" ? "Final"
  : m.moment === "since" ? `Since ${hourOf(m.at)}`
  : m.old ? "Catching up"
  : (m.clock?.replace(" left", "").replace("End of the ", "End ").replace("overtime", "OT") ?? "On now");

/** The game as I may be told it. `open`: its score may be (scores.tsx's rules); `waiting`: its result isn't here yet; `old`: what's here of it is too old to be
 *  read as now (back after a while in another app). */
export function matchOf(g: RawGame, o: { open: boolean; waiting: boolean; place: string | null; old?: boolean; now: number; key: (league: string, id: string) => string }): Match | null {
  if (!g.at || g.sides.length !== 2 || (g.called && g.called !== "suspended")) return null;
  const at = Date.parse(g.at);
  const age = o.now - at;
  const started = begun(g, o.now);
  // Begun by the clock and not yet by the league's word: on, as far as anyone can say, with no score to give or to hold.
  const said = o.open && !o.waiting && g.state !== "pre";
  const told = started && said;
  const byClock: Moment = age < runsFor(g.league) ? "on" : age < runsFor(g.league) + STILL ? "since" : "over";
  const moment: Moment = !started ? "pre" : told ? (g.state === "post" || g.final ? "over" : "on") : byClock;
  const [a, h] = g.sides[0].home ? [g.sides[1], g.sides[0]] : [g.sides[0], g.sides[1]];
  const side = (x: RawGame["sides"][number], home: boolean): Side => ({
    id: x.id, name: x.short, abbr: (x.abbreviation ?? x.short).slice(0, 4), color: x.color, alt: x.alt, key: o.key(g.league, x.id), home,
    score: told && x.score != null && x.score !== "" ? Number(x.score) : null,
    // A record is a result: only for someone who holds nothing (the read brings none to anyone else).
    record: started ? null : x.record,
  });
  return {
    id: g.id, league: g.league, at, tbd: !!g.tbd, day: dayDiff(at, o.now) !== 0, network: g.network, place: g.place ?? null, odds: started ? null : g.line,
    away: side(a, false), home: side(h, true), moment, told, waiting: started && o.open && !told,
    clock: told && moment === "on" ? clockWords(g.league, g.clock) : null, old: !!o.old && told && moment === "on", behind: o.place,
  };
}

/** "Jets at Patriots". */
export const versus = (m: Match) => `${m.away.name} at ${m.home.name}`;
/** The leagues whose teams take a "the" ("the Patriots", never "the Arsenal"). */
const THE = /^(football\/nfl|basketball\/w?nba|baseball\/mlb|hockey\/nhl)$/;
export const theTeam = (league: string, name: string) => (THE.test(league) ? `the ${name}` : name);

const longDay = (t: number, now: number) => {
  const d = dayDiff(t, now);
  if (d === 0) return new Date(t).getHours() >= 17 ? "Tonight" : "Today";
  if (d === 1) return "Tomorrow";
  return new Date(t).toLocaleDateString("en-US", d < 7 ? { weekday: "long" } : { weekday: "long", month: "long", day: "numeric" });
};
/** Under its poster, before it starts: "Tonight 8:15", "Tomorrow", "Sun 1 PM", "Jan 3". */
const soonTag = (m: Match, now: number) => {
  const d = dayDiff(m.at, now);
  if (d === 1) return "Tomorrow";
  if (m.tbd) return d === 0 ? longDay(m.at, now) : d < 7 ? new Date(m.at).toLocaleDateString("en-US", { weekday: "long" }) : shortDay(m.at, now);
  return d === 0 ? `${longDay(m.at, now)} ${longDay(m.at, now) === "Tonight" ? hourOf(m.at).replace(/ PM$/, "") : hourOf(m.at)}` : shortDay(m.at, now);
};

/** The name whole on one line, or a team a line. */
export const versusLines = (m: Match) => (versus(m).length <= 18 ? [versus(m)] : [m.away.name, `at ${m.home.name}`]);

// ---------- which game a team's channel is on ----------

/** How long a game that's over stays the team's news. */
const FRESH = 36 * HOUR;

/** The one that's on; else the one today; else the last one, a day and a half, until I've seen it; else the next. */
export function gameOf(t: Team, s: Sports, now: number): { match: Match; next: Match | null } | null {
  const own = s.matches.filter((m) => m.league === t.league && (m.away.id === t.id || m.home.id === t.id)).sort((a, b) => a.at - b.at);
  const next = own.find((m) => m.moment === "pre") ?? null;
  const on = own.find((m) => m.moment === "on" || m.moment === "since");
  if (on) return { match: on, next };
  if (next && dayDiff(next.at, now) === 0) return { match: next, next: null };
  const last = own.filter((m) => m.moment === "over" && now - m.at < FRESH && !s.seen(m.id)).pop();
  if (last) return { match: last, next };
  return next && { match: next, next: null };
}

// ---------- the channels ----------

export interface SportCtx {
  now: number;
  /** My moves on a sport, the soonest first, and how each is said and opened. */
  moves: Move[];
  say: (m: Move) => { title: string; by: string; href: string };
  here: Now[];
  /** Whether a move is on this one game, and it's still to come. */
  on: (m: Move, match: Match | null) => boolean;
  standing: (league: string) => Base["standing"];
  /** Somebody on the couch, by who they are. */
  person: (id: string) => Person | undefined;
  hrefs: { matchup: (league: string, event: string) => string; league: (league: string) => string };
}

const base = { theirs: false, hot: null, told: null, waits: false, won: false } as const;

/** What a move's about. A game on one matchup is named for it ("Pick'em · Pistons at Thunder, Tue, Dec 22"): on that matchup's own channel
 *  it's the Pick'em; anywhere else it's the matchup, or "Who wins?" would be asked of whatever's on the page. */
export const aboutOf = (name: string, here: boolean) => (here ? name.split(" · ")[0] : (name.split(" · ")[1]?.split(",")[0] ?? name));

function moveAct(moves: Move[], x: SportCtx, match: Match | null): Act | null {
  const m = moves[0];
  if (!m) return null;
  const at = m.deadline ? Date.parse(m.deadline) : null;
  const { title, by, href } = x.say(m);
  return { kind: "move", due: true, at, soon: at != null && at > x.now && at - x.now < HOUR, title, line: `${aboutOf(m.leagueName, x.on(m, match))}, ${moves.length > 1 && !/^locks/.test(by) ? `then ${moves.length - 1} more` : by}`, href };
}

const owesOf = (moves: Move[], x: SportCtx, match: Match | null): Base["owes"] => (moves[0] ? (({ title, by, href }) => ({ title, under: `${aboutOf(moves[0].leagueName, x.on(moves[0], match))}, ${by}`, href }))(x.say(moves[0])) : null);

/** Whose line is in points; another's is a price, which says who, not by how much. */
const BY_POINTS = new Set(["football", "basketball"]);

const teamId = (t: Team) => `team:${t.league}:${t.id}`;

function teamChannel(t: Team, l: League | undefined, match: Match | null, next: Match | null, moves: Move[], x: SportCtx): TeamChannel {
  const { now } = x;
  const said = { ...base, moves, owes: owesOf(moves, x, match), kind: "team", id: teamId(t), name: t.name, league: t.league, leagueName: l?.name ?? "", since: t.since, team: t, standing: x.standing(t.league), fans: t.fans } as const;
  if (!match) return { ...said, full: t.name, match, next: null, head: "", under: null, act: moveAct(moves, x, null), live: false, calls: moves.length > 0, lit: moves.length > 0, tag: "", watchers: [] };
  const m = match;
  const on = m.moment === "on";
  const begun = m.moment !== "pre";
  const near = dayDiff(m.at, now);
  const watchers = x.here.filter((y) => y.game === m.id).map((y) => y.p);
  const the = (name: string) => theTeam(m.league, name);
  const [own, other] = m.home.id === t.id ? [m.home, m.away] : [m.away, m.home];
  const won = (own.score ?? 0) - (other.score ?? 0);
  const nextHome = next?.home.id === t.id;
  // (In the playoffs that there's a next one is the result: not while it's held.)
  const nextLine = next && (m.told || l?.post === false) ? `Next: ${nextHome ? "home to" : "at"} ${the(nextHome ? next.away.name : next.home.name)}, ${longDay(next.at, now).replace(/^(Today|Tomorrow|Tonight)/, (d) => d.toLowerCase())}` : null;
  const records = own.record && other.record ? `${own.name} ${own.record}, ${other.name} ${other.record}` : null;
  const favoured = /^(\S+) by ([\d.]+)$/.exec(m.odds ?? "");
  const odds = favoured && [m.away, m.home].find((s) => s.abbr === favoured[1]);
  const hidden = m.behind ? `You’re at ${m.behind}` : "The score’s hidden till you ask";
  const head =
    m.moment === "pre" ? [longDay(m.at, now), m.place && `in ${m.place}`, m.network && !m.tbd && `on ${m.network}`, m.tbd && "time still to be set"].filter(Boolean).join(", ")
    : on ? (m.old ? "Catching up" : (m.clock ?? "On now"))
    : m.moment === "since" ? `Started at ${hourOf(m.at)}`
    : m.told ? (won ? `${cap(the(own.name))} ${won > 0 ? "won" : "lost"}` : "It ended in a tie")
    : "It’s over";
  const under =
    m.moment === "pre" ? (records ?? (odds ? `${odds.name} favored${BY_POINTS.has(sportOf(m.league)) ? ` by ${favoured[2]}` : ""}` : null))
    : m.moment === "over" ? (nextLine ?? (m.told ? "Final" : hidden))
    : m.told ? (m.network ? `On ${m.network}` : "Live")
    : m.waiting ? (m.network ? `On ${m.network}` : "Live")
    : hidden;
  const act: Act | null =
    m.moment === "over" ? moveAct(moves, x, m)
    : begun ? { kind: "join", due: on, title: "Watch along", faces: watchers, line: watchers.length ? `${names(watchers)} ${watchers.length > 1 ? "are" : "is"} in` : "The plays, with the couch’s chat", href: x.hrefs.matchup(m.league, m.id) }
    : (moveAct(moves, x, m) ?? { kind: "matchup", due: false, title: "See the matchup", line: "Both teams, side by side", href: x.hrefs.matchup(m.league, m.id) });
  // (One that's over and still held: how it went is waiting for me. Not one I may be told, its score on its way.)
  const calls = on || moves.length > 0 || near === 0 || near === 1 || (m.moment === "over" && !m.told && !m.waiting);
  return {
    ...said, calls, full: versus(m), match: m, next: nextLine,
    head, under, act, live: on, lit: calls || watchers.length > 0,
    tag: on ? "On now" : m.moment === "since" ? `Since ${hourOf(m.at)}` : m.moment === "over" ? "Final" : soonTag(m, now),
    watchers,
  };
}

/** A league's games as its line and its channel count them: its week's (the next one's, once this one has nothing left), or, one that plays
 *  every day, today's (else the next day's). `week`: which that is; `more`: one of `skip`'s
 *  is among them; `alsoOn`: and it's on. */
function gamesOf(l: League, s: Sports, skip: Set<string>): { week: string | null; more: boolean; alsoOn: boolean; on: Match[]; since: Match[]; pre: Match[] } {
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA");
  const all = s.matches.filter((m) => m.league === l.league && m.moment !== "over").sort((a, b) => a.at - b.at);
  // (Its week by all of its games, mine too: on the night only mine is left, it's still this week.)
  const w = all[0] && l.weeks.find((x) => day(all[0].at) >= x.from && day(all[0].at) <= x.to);
  const day1 = all.find((m) => m.moment === "pre" && !skip.has(m.id));
  const within = (m: Match) => (w ? day(m.at) >= w.from && day(m.at) <= w.to : m.moment !== "pre" || (!!day1 && day(m.at) === day(day1.at)));
  const rest = all.filter((m) => !skip.has(m.id) && within(m));
  const of = (k: Moment) => rest.filter((m) => m.moment === k);
  return { week: l.weeks.length ? (w?.label ?? l.week) : null, more: all.some((m) => skip.has(m.id) && within(m)), alsoOn: all.some((m) => skip.has(m.id) && m.moment === "on"), on: of("on"), since: of("since"), pre: of("pre") };
}
const count = (n: number, more: boolean) => `${n} ${more ? "more " : ""}${n === 1 ? "game" : "games"}`;
/** "13 games, from Thursday", "9 games tonight", "1 game, Monday at 8:15 PM". */
function toCome(pre: Match[], weekly: boolean, more: boolean, now: number): string {
  const [a, z] = [pre[0], pre[pre.length - 1]];
  const d = dayDiff(a.at, now);
  const day = d < 2 ? longDay(a.at, now).toLowerCase() : longDay(a.at, now);
  if (pre.length === 1) return `${count(1, more)}, ${day}${a.tbd ? "" : ` at ${hourOf(a.at)}`}`;
  if (!weekly || dayDiff(z.at, now) === d) return `${count(pre.length, more)}${d < 2 ? " " : ", "}${day}`;
  return `${count(pre.length, more)}, from ${d === 0 ? hourOf(a.at) : day}`;
}

/** The week's picks here: mine before one of the couch's I'm not in, then (a week's and a day's) the one that's over first. */
const picksOn = (league: string, s: Sports): Picks | null => ((xs) => xs.find((p) => p.mine) ?? xs[0] ?? null)((s.picks ?? []).filter((p) => p.league === league));

const inWords = ({ in: n, of }: Picks) => (n < of ? `${n} of ${of} in` : of === 1 ? "it’s in" : of === 2 ? "both in" : `all ${of} in`);

function leagueChannel(l: League, s: Sports, moves: Move[], x: SportCtx): LeagueChannel | null {
  const { now } = x;
  const picks = picksOn(l.league, s);
  const others = picks?.who.flatMap((id) => x.person(id) ?? []) ?? [];
  const { week, on, since, pre } = gamesOf(l, s, new Set());
  const weekly = l.weeks.length > 0;
  const told = toldOf(l.league, s, new Set(), now);
  const coming = !!s.coming?.has(l.league);
  if (!moves.length && (!l.on || !(on.length || since.length || pre.length || told.length || coming))) return null;
  const watchers = x.here.filter((y) => y.game && s.matches.some((m) => m.id === y.game && m.league === l.league)).map((y) => y.p);
  const soon = pre[0] && dayDiff(pre[0].at, now) === 0;
  const calls = moves.length > 0 || on.length > 0 || !!soon;
  return {
    ...base, moves, owes: owesOf(moves, x, null), calls, kind: "league", id: `league:${l.league}`, name: l.name, title: null, full: week ? `${l.name}, ${week}` : l.name, league: l.league, leagueName: l.name, since: null, art: l.art, games: (on.length || told.length ? [...on, ...told.filter((m) => m.moment === "over")] : pre).slice(0, 3), held: on.filter((m) => !m.told && !m.waiting && !m.behind).map((m) => m.id),
    // (A week isn't counted till all of its days are here.)
    head: on.length ? `${count(on.length, false)} on now` : pre.length && !(coming && weekly) ? cap(toCome(pre, weekly, false, now)) : since.length ? `${count(since.length, false)} started earlier` : told.length ? "All over for now" : (week ?? "In season"),
    under: coming && weekly ? null : on.length && pre.length ? toCome(pre, weekly, true, now) : (week ?? (pre.length > 1 && !pre[0].tbd ? `The first at ${hourOf(pre[0].at)}` : null)),
    pickers: picks && others.length ? { who: others, mine: picks.in > 0, label: picks.label, href: picks.href } : null,
    // (Every one that can be is in: the way back to them, never the yellow. One tapped by itself is nothing begun, so it isn't said.)
    act: moveAct(moves, x, null) ?? (picks?.in && !picks.few ? { kind: "matchup", due: false, title: `See your ${picks.of === 1 ? "pick" : "picks"}`, line: `${picks.label}, ${inWords(picks)}`, href: picks.href } : null) ?? { kind: "matchup", due: false, title: "See the games", line: watchers.length ? `${names(watchers)} ${watchers.length > 1 ? "are" : "is"} watching one` : on.length ? "Who’s playing now, and what’s next" : "Who plays who, and when", href: x.hrefs.league(l.league) },
    live: false, lit: calls || watchers.length > 0,
    tag: on.length ? `${on.length} on now` : pre.length ? soonTag({ ...pre[0], tbd: true }, now) : week ?? "In season",
    standing: x.standing(l.league), fans: l.fans, watchers,
  };
}

/**
 * The one game somebody's here for, where its league has nothing on (docs/PLAN-hub.md, "The first page"): the page it is in season, called by the game, my side of it
 * lit, what I've said of it and the way in. `mine`: the side I've said; `said`: what I've said that isn't a side, in its own words; `move`: one of mine that's due on it.
 */
export function oneGameChannel(o: { league: string; name: string; match: Match; mine: string | null; said: string | null; move: Act | null; game: string; href: string; who: Person[]; now: number }): LeagueChannel {
  const { match: m, now } = o;
  const side = [m.away, m.home].find((t) => t.id === o.mine);
  const title = versus(m);
  const [pre, over] = [m.moment === "pre", m.moment === "over"];
  const day = ((d) => (dayDiff(m.at, now) < 2 ? d.toLowerCase() : d))(longDay(m.at, now));
  const scored = over && m.told && m.away.score !== null && m.home.score !== null;
  const won = !scored || m.away.score === m.home.score ? null : m.away.score! > m.home.score! ? m.away : m.home;
  const yours = side ? `You said ${side.name}` : null;
  const head =
    won ? (!side ? `${won.name} won` : won === side ? `${won.name} won, as you said` : `${won.name} won. ${yours}`)
    : scored ? "It ended level"
    : over ? "It’s over"
    : pre ? (yours ? `${yours} ${day}` : m.tbd ? cap(day) : `${cap(day)} at ${hourOf(m.at)}`)
    : (yours ?? "On now");
  return {
    ...base, moves: [], owes: null, calls: true, kind: "league", id: `league:${o.league}`, name: o.name, title, full: title, league: o.league, leagueName: o.name, since: null, art: null, live: false, lit: true, standing: null, fans: [], watchers: [],
    games: [{ ...m, yours: side?.id ?? null }],
    held: !pre && !m.told && !m.waiting && !m.behind ? [m.id] : [],
    tag: pre ? soonTag({ ...m, tbd: true }, now) : over ? "Final" : m.moment === "on" ? "On now" : `Since ${hourOf(m.at)}`,
    head,
    under: o.said ?? (over && !scored ? yours : null),
    act: o.move ?? {
      kind: "matchup", due: false, href: o.href,
      ...(!side ? { title: "See your game", line: o.game }
        : scored ? { title: "See how it ended", line: "Who called it, and who didn’t" }
        : { title: "See your pick", line: pre ? (m.tbd ? "Who took who" : `Change it until ${hourOf(m.at)}`) : over ? "Who took who" : "How it’s going, and who took who" }),
    },
    pickers: o.who.length ? { who: o.who, mine: !!side, label: title, href: o.href, all: o.who.length + 1 } : null,
  };
}

/**
 * My sport's channels, in no order. A team I follow, while it has a game in the days ahead or has just had one, or its league's days are still
 * on their way (in the playoffs a team with none found is out of them, near enough); two of mine in one game are one channel. A league I follow, or play in, that no team of mine is in. A move of mine is on the team its game is on, else on my first
 * team of its league, else on the league.
 */
export function sportChannels(s: Sports, x: SportCtx): SportChannel[] {
  const league = (k: string) => s.leagues.find((l) => l.league === k);
  const on: { t: Team; match: Match | null; next: Match | null }[] = [];
  for (const t of [...s.teams].sort((a, b) => Number(b.first) - Number(a.first))) {
    const g = gameOf(t, s, x.now);
    const l = league(t.league);
    const coming = !g && !!l?.on && !l.post && !!s.coming && (s.coming.has(t.league) || s.coming.has(`${t.league}|${t.id}`));
    if (g ? !on.some((o) => o.match?.id === g.match.id) : coming) on.push({ t, ...(g ?? { match: null, next: null }) });
  }
  const homeOf = (m: Move): string | null => {
    const p = s.plays.get(m.leagueId);
    if (!p) return null;
    const mine = on.filter((o) => o.t.league === p.league);
    const t = (p.events.length === 1 ? mine.find((o) => o.match?.id === p.events[0]) : undefined) ?? mine[0];
    return t ? teamId(t.t) : `league:${p.league}`;
  };
  const movesOn = (id: string) => x.moves.filter((m) => homeOf(m) === id);
  return [
    ...on.map(({ t, match, next }) => teamChannel(t, league(t.league), match, next, movesOn(teamId(t)), x)),
    ...s.leagues.filter((l) => !on.some((o) => o.t.league === l.league)).flatMap((l) => leagueChannel(l, s, movesOn(`league:${l.league}`), x) ?? []),
  ];
}

/** What can't wait, as a rank in time (channels.ts hubOf): a game that's on leads everything (a show keeps till I'm ready, a game doesn't);
 *  one today is up four hours before it. A league I follow, with no team of mine in it, leads a day it plays on once nothing of a show's waits on me
 *  (a move, results, one I haven't seen): before a season that's over, which has nothing left to do. */
export function rankOf(c: SportChannel, now: number): number | null {
  if (c.live) return -1;
  if (c.act?.kind === "move") return c.act.at != null ? Math.max(now, c.act.at) : now + DAY;
  if (c.kind === "team" && c.match?.moment === "pre" && dayDiff(c.match.at, now) === 0) return c.match.at - 4 * HOUR;
  if (c.kind === "league" && c.games.some((m) => m.moment === "on" || (m.moment === "pre" && dayDiff(m.at, now) === 0))) return now + 5 * DAY;
  return null;
}
/** When it next starts, for a page with nothing up. */
export const startsAt = (c: SportChannel) => (c.kind === "team" && c.match?.moment === "pre" ? c.match.at : null);

// ---------- each league in one line ----------

export interface LeagueLine {
  league: string;
  /** "NFL Week 6", and what's left of it: "6 more on now", "13 more games, from Thursday". */
  title: string;
  line: string;
  /** On now, or just over: those I'm told; and the held ones on now. My own team's game is its channel's. */
  told: Match[];
  held: string[];
}

/** Told, and on: then those just over (one asked for as "on now", by the clock, can turn out to be). */
const toldOf = (league: string, s: Sports, skip: Set<string>, now: number) =>
  s.matches.filter((m) => m.league === league && !skip.has(m.id) && m.told && (m.moment === "on" || now - m.at < runsFor(league) + STILL)).sort((a, b) => Number(a.moment === "over") - Number(b.moment === "over") || a.at - b.at || a.id.localeCompare(b.id));

export function leagueLines(s: Sports, channels: SportChannel[], now: number): LeagueLine[] {
  const own = new Set(channels.flatMap((c) => (c.kind === "team" && c.match ? [c.match.id] : [])));
  // A league that is a channel says it there; it has its line while its games are on, for their scores.
  const said = new Set(channels.flatMap((c) => (c.kind === "league" ? [c.league] : [])));
  return s.leagues
    .flatMap((l) => {
      const { week, more, alsoOn, on, since, pre } = gamesOf(l, s, own);
      const weekly = l.weeks.length > 0;
      if (said.has(l.league) && !on.length) return [];
      const line = !l.on
        ? l.back ? `Back ${new Date(`${l.back}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" })}` : "Off-season"
        : on.length ? `${on.length} ${alsoOn ? "more " : ""}on now`
        : s.coming?.has(l.league) ? ""
        : pre.length ? toCome(pre, weekly, more, now)
        : since.length ? `${since.length} ${more ? "more " : ""}started earlier`
        : weekly ? "That’s the week" : "Nothing on for now";
      const at = on.length ? 0 : (pre[0]?.at ?? (l.on ? 8e15 : 9e15));
      return [{ at, league: l.league, title: week && l.on ? `${l.name} ${week}` : l.name, line, told: toldOf(l.league, s, own, now), held: on.filter((m) => !m.told && !m.waiting && !m.behind).map((m) => m.id) }];
    })
    .sort((a, b) => a.at - b.at || a.title.localeCompare(b.title))
    .map(({ league, title, line, told, held }) => ({ league, title, line, told, held }));
}

// ---------- a score that's just gone up ----------

/** What it was, where the points say it; null where nothing's worth stopping for (a basket, an extra point). */
export function scoredWords(league: string, by: number): string | null {
  const sport = sportOf(league);
  if (by < 1) return null;
  if (sport === "football") return by >= 6 && by <= 8 ? "Touchdown" : by === 3 ? "Field goal" : by === 2 ? "Two points" : null;
  if (sport === "hockey" || sport === "soccer") return by === 1 ? "Goal" : `${by} goals`;
  if (sport === "baseball") return by === 1 ? "A run scores" : `${by} runs score`;
  return null;
}
