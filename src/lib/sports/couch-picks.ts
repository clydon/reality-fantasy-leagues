// The couch's picks on who wins, for a league's Games tab (docs/design-round/league-games-spec.md, 3 and 4), as one reader may be told
// them: the table a line a person (tableOf), and one round opened, everybody's picks and each game's result (roundOf). The database's side
// is src/lib/server/sports/couch-picks.ts, which reads it all in one go and hands it here whole; what may be said is decided here, so a test
// can take each rule away.
//
//   A friend's pick shows as it's made (the user, 2026-12-19: "Don't hide picks until kickoff"), a game nobody else joined's too. Never one from a game
//   they made just for themselves: the database's side keeps those.
//   A game whose score the reader is holding (hide.ts gameScoreFor, the phone's own rule) is `held` in every count and nothing else: not
//   right, not wrong, not a tie, not that it's over. The season's count too, and the order people stand in.
//   A football game counts once, a tie is in neither number, and two of somebody's picks that say different things count as neither (the
//   database's side settles those: the week's own sheet wins over a single).
//
// Pure: no clock of its own, no database. Tests: tests/sports-couch-picks.test.js.
import { fewPicked, namedDay } from "./big-days";
import { eastDay } from "./hold";
import { begun as hasBegun, gameScoreFor, isOver, scoreWaits, type ScoreSwitch } from "./hide";
import { weekAt, type LeagueNow } from "./league-now";
import { lineWords } from "./matchup";

/** A count of somebody's picks over some games, as far as the reader may be told. */
export interface Tally {
  right: number;
  /** Decided, right or wrong: a tie is in neither. */
  of: number;
  ties: number;
  /** On games whose score the reader is holding: that they're begun, and nothing of how they went. */
  held: number;
  /** Everything they picked, decided or not. */
  picked: number;
}

/** The league's own turn: a week of football, a night of anything played daily. */
export interface Round {
  /** Its first day in the East ("2026-12-16"): a week's, or the night's own. */
  key: string;
  /** "Week 15", "Wed, Dec 23". */
  label: string;
  /** What a friend calls it now: "This week", "Last week", "Today", "Last night"; else its label. */
  said: string;
  /** For a graph's foot: "15", "12/23". */
  short: string;
}

/** One of the table's columns: over these rounds, or the season (`rounds` null). */
export interface Col {
  key: "now" | "last" | "night" | "week" | "season";
  label: string;
  rounds: string[] | null;
}

/** A line of the table. */
export interface TablePerson {
  id: string;
  name: string;
  you?: true;
  /** One a column, in the columns' order. */
  cols: Tally[];
  /** One a round of `CouchTable.rounds`, in their order. */
  rounds: Tally[];
  /** Games of the round that's due they've still to pick, once they've begun on it. Null: not begun, or nothing's due. */
  left: number | null;
}

export interface CouchTable {
  /** How the league's played: by the week, or by the night. */
  unit: "week" | "night";
  cols: Col[];
  /** The season's rounds somebody here has a pick in, oldest first: weeks (a daily league's Monday to Sundays), for who won each and a graph. `open`: a game
   *  of it isn't over yet, so nobody's won it. */
  rounds: (Round & { open?: true })[];
  /** Everybody with a pick here this season, by the first column, then the next. */
  people: TablePerson[];
  /** The round with games still to start: how many it has to pick, how many of those the reader hasn't, and when the first of those starts (all picked, the next of any). `sheet`: the game
   *  that asks for them, the reader's own or one of the couch's they aren't in yet; null while nobody's started one. */
  due: { round: Round; games: number; left: number; begun: boolean; next: string; sheet: { leagueId: string; seasonId: string; mine: boolean } | null } | null;
  /** The couch's games over one turn, a week or a game, that are who wins, counted, and nothing more: what they ask is in the numbers above, so they're not
   *  said again as games of their own. */
  justPicks: string[];
}

/** How often somebody's right, by what they picked: the team that was favored, the one that wasn't, and any game their own team was in. */
export type SplitKey = "favorite" | "underdog" | "own";
export interface SeasonPicks {
  people: { id: string; name: string; you?: true; splits: Record<SplitKey, { right: number; of: number }> }[];
}

export type RoundGameState = "to come" | "on" | "final" | "held" | "off";
/** A real game of a round. */
export interface RoundGame {
  id: string;
  at: string | null;
  away: string;
  home: string;
  state: RoundGameState;
  /** Points, away first, once it's final and the reader isn't holding it. */
  score: [number, number] | null;
  /** Who won, once that may be said: a side's id, or "tie". */
  winner: string | null;
  /** Who was favored as it closed, and by how many (`by` null: a moneyline, hockey's and baseball's, says who alone); null for even, none, or a
   *  game held. */
  fav: { team: string; by: number | null } | null;
}
export interface RoundPick {
  who: string;
  game: string;
  side: string;
}
/** One of the couch's own games that belongs to a round, besides its picks: Squares, a prop sheet, a one-week draft. */
export interface RoundOurs {
  id: string;
  season: string;
  name: string;
  /** settings.leagueTypeId. */
  type: string;
  who: string[];
  /** Whether it's over, a held game's by the clock alone (hide.ts isOver). */
  over: boolean;
}
export interface CouchRound {
  unit: "week" | "night";
  round: Round;
  /** The round before with somebody's pick in it, and the one after. */
  before: string | null;
  after: string | null;
  people: { id: string; name: string; you?: true; count: Tally }[];
  teams: Record<string, { id: string; name: string; abbr: string }>;
  games: RoundGame[];
  picks: RoundPick[];
  ours: RoundOurs[];
}

// ---------- what the database says, before any of it is cut ----------

export interface RawSide {
  id: string;
  name?: string | null;
  abbreviation?: string | null;
  home?: boolean | null;
  score?: number | string | null;
  winner?: boolean | null;
}
export interface RawGame {
  id: string;
  at: string | null;
  state: "pre" | "in" | "post" | null;
  final: boolean;
  called: string | null;
  sides: RawSide[];
  /** The closing line in the book's words ("TB -6.5"), where the round's opened, or the season. */
  line?: string | null;
}
export interface RawPicks {
  people: { id: string; name: string }[];
  /** One a person a game. `side` null: two of theirs say different things. `draws`: the question took a draw as an answer. */
  picks: { who: string; game: string; side: string | null; draws?: boolean }[];
  games: RawGame[];
  /** The league's own games about now, whoever picked them (its slate's: slate.ts); null while nobody's ever made one, and then nothing here
   *  can say what a week has in it. */
  slate: string[] | null;
  reader: {
    /** When scores show for them: their account's switch, and any of their own on the league, a team's season or a game (sports/score-switch.ts). */
    switches: ScoreSwitch;
    /** Games they've shown, ones they're watching as if live, ones they're behind live on with their own clock. */
    shown: string[];
    taped: string[];
    behind: string[];
  };
  /** The couch's other games whose last game is about this round; and when every other game of theirs has its last. */
  ours?: { id: string; season: string; name: string; type: string; who: string[]; games: string[]; first: string; last: string }[];
  lasts?: string[];
  /** The couch's games that are the picks themselves, the reader's and those they could join: whether they're in each, whether it's over one turn, its
   *  games still to start in the next nine days, and who came for the game itself (game/types.ts Player). */
  plain?: { id: string; season: string; mine: boolean; once: boolean; games: string[]; came?: string[] | null }[];
  /** The season opened: each person's own team in the league, by who they are. */
  own?: Record<string, string[] | null>;
}
export interface Ctx {
  league: string;
  /** The server's clock. */
  now: number;
  me: string;
  /** The league's season today, by its own calendar; null while that can't be read. */
  lnow: LeagueNow | null;
  /** When the league's hold window starts (held.ts holdWindows); null while that can't be read: every begun game is held. */
  windowFrom: number | null;
}

// ---------- one game, for one reader ----------

const off = (g: RawGame) => g.called === "postponed" || g.called === "canceled";
/** Whether a game has begun: by the server's clock, or by the provider where it started early. One called off never has. */
const begunNow = (g: RawGame, now: number) => !off(g) && (g.final || hasBegun({ state: g.state ?? "pre", at: g.at }, now));

/** Whether the reader is holding this game's score: the phone's own rule (scores.tsx useGameScores), asked here so a count made from it
 *  never leaves the server. */
function holds(g: RawGame, raw: RawPicks, c: Ctx): boolean {
  if (!begunNow(g, c.now)) return false;
  const r = raw.reader;
  return !gameScoreFor(
    { id: g.id, league: c.league, at: g.at, state: g.state ?? "pre", final: g.final, called: g.called },
    { hidden: scoreWaits(r.switches, { id: g.id, league: c.league }), shown: r.shown.includes(g.id), recording: r.taped.includes(g.id), place: r.behind.includes(g.id) ? { mode: "synced" } : null, windowFrom: c.windowFrom },
    c.now
  ).open;
}

/** Who won, as its sides say: the winner's id, "tie" where neither did and they're level, null while it isn't known. */
function wonBy(g: RawGame): string | null {
  if (!g.final || off(g)) return null;
  const won = g.sides.find((s) => s.winner === true);
  if (won) return won.id;
  const [a, b] = g.sides;
  if (g.sides.length !== 2 || a.score == null || b.score == null) return null;
  const by = Number(a.score) - Number(b.score);
  return by === 0 ? "tie" : by > 0 ? a.id : b.id;
}

interface Told extends RawGame {
  begun: boolean;
  held: boolean;
  /** Its winner, once that may be said to this reader. */
  won: string | null;
  /** The round it's in; and the week the season's told by (the same, but for a daily league's nights). */
  round: Round | null;
  week: Round | null;
}
const tell = (raw: RawPicks, c: Ctx, k: ReturnType<typeof clock>): Map<string, Told> =>
  new Map(
    raw.games.map((g) => {
      const held = holds(g, raw, c);
      return [g.id, { ...g, begun: begunNow(g, c.now), held, won: held ? null : wonBy(g), ...k.of(g.at) }];
    })
  );

const NONE = (): Tally => ({ right: 0, of: 0, ties: 0, held: 0, picked: 0 });
/** One pick more in a count, as far as its game may be told. */
function add(t: Tally, p: RawPicks["picks"][number], g: Told): void {
  t.picked++;
  if (p.side === null) return;
  if (g.held) t.held++;
  else if (g.won === "tie" && !p.draws) t.ties++;
  else if (g.won) {
    t.of++;
    // (A question that takes a draw has it right on a tie, and a side wrong: answers.js standingIn.)
    if (p.side === (g.won === "tie" ? "draw" : g.won)) t.right++;
  }
}

// ---------- the league's rounds ----------

const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);
const HOW = { full: { weekday: "short", month: "short", day: "numeric" }, date: { month: "short", day: "numeric" }, short: { month: "numeric", day: "numeric" } } as const;
const kept = new Map<string, Intl.DateTimeFormat>();
/** A day in words: "Wed, Dec 23", "Dec 23", "12/23". */
function words(day: string, how: keyof typeof HOW): string {
  const f = kept.get(how) ?? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...HOW[how] });
  kept.set(how, f);
  return f.format(noon(day));
}
const monday = (day: string) => new Date(noon(day) - ((new Date(noon(day)).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
/** "Week 15" is 15; "Wild Card" is WC. */
const shortOf = (label: string) => /^Week (\d+)$/.exec(label)?.[1] ?? label.split(/\s+/).map((w) => w[0]).join("").toUpperCase();

/** The league's rounds, by its own calendar: the one going, the one before, and which one a game's in (each day worked out once). */
function clock(c: Ctx) {
  const weeks = c.lnow?.weeks ?? [];
  const unit: CouchTable["unit"] = weeks.length ? "week" : "night";
  const [today, yesterday] = [eastDay(c.now), eastDay(c.now, -1)];
  const at = c.lnow?.from ? weeks.findIndex((w) => w.from === c.lnow!.from) : -1;
  const weekly = (n: number): Round => ({ key: weeks[n].from, label: weeks[n].label, said: at >= 0 && n === at ? "This week" : at > 0 && n === at - 1 ? "Last week" : weeks[n].label, short: shortOf(weeks[n].label) });
  const night = (day: string): Round => {
    const label = namedDay(c.league, day) ?? words(day, "full");
    return { key: day, label, said: day === today ? "Today" : day === yesterday ? "Last night" : label, short: words(day, "short") };
  };
  /** A daily league's Monday to Sunday. */
  const stretch = (day: string): Round => {
    const key = monday(day);
    const label = `Week of ${words(key, "date")}`;
    return { key, label, said: key === monday(today) ? "This week" : label, short: words(key, "short") };
  };
  const days = new Map<string, { round: Round | null; week: Round | null }>();
  const of = (start: string | null): { round: Round | null; week: Round | null } => {
    if (!start || !c.lnow) return { round: null, week: null };
    const day = eastDay(Date.parse(start));
    let said = days.get(day);
    if (!said) {
      if (unit === "night") said = { round: night(day), week: stretch(day) };
      else {
        const w = weekAt(weeks, day);
        const round = w && weekly(weeks.indexOf(w));
        said = { round, week: round };
      }
      days.set(day, said);
    }
    return said;
  };
  return { unit, today, yesterday, of, now: unit === "week" && at >= 0 ? weekly(at) : null, last: unit === "week" && at > 0 ? weekly(at - 1) : null };
}

/** Whether something of these games is decided, as far as the reader may know: a final they can see, or, holding it, one the clock alone says
 *  is over (so a column never comes up as a held game ends). */
const decided = (g: Told, now: number) => g.begun && (g.held ? isOver({ at: g.at, state: g.state ?? "pre", final: false }, true, now) : !!g.won);

/** This season's first day, where the calendar says; else whatever was read. */
const seasonFrom = (c: Ctx) => (c.lnow?.regular && c.lnow.regular.from <= eastDay(c.now) ? c.lnow.regular.from : null);

/** Most right first, then fewest wrong: 0 where they're level. */
const better = (a: Tally, b: Tally) => b.right - a.right || a.of - a.right - (b.of - b.right);

// ---------- the table ----------

/** The columns: the round that's going from its first final, then the one before, then the season. */
function colsOf(picked: Told[], c: Ctx, k: ReturnType<typeof clock>): Col[] {
  const season: Col = { key: "season", label: "Season", rounds: null };
  // (Its calendar not read, nothing here knows one week from another: the season alone.)
  if (!picked.length || !c.lnow) return picked.length ? [season] : [];
  const on = (key: string) => picked.filter((g) => g.round?.key === key);
  const cols: Col[] = [];
  if (k.unit === "week") {
    if (k.now && on(k.now.key).some((g) => decided(g, c.now))) cols.push({ key: "now", label: "This week", rounds: [k.now.key] });
    if (k.last && on(k.last.key).length) cols.push({ key: "last", label: "Last week", rounds: [k.last.key] });
  } else {
    const nights = [...new Set(picked.filter((g) => g.begun).map((g) => g.round!.key))].sort();
    const night = nights.filter((d) => d >= k.yesterday && on(d).some((g) => decided(g, c.now))).pop();
    if (night) cols.push({ key: "night", label: night === k.today ? "Today" : "Last night", rounds: [night] });
    const week = nights.filter((d) => d >= monday(k.today) && d <= k.today);
    if (week.length > 1 || (week.length === 1 && week[0] !== night)) cols.push({ key: "week", label: "This week", rounds: week });
  }
  return [...cols, season];
}

export function tableOf(raw: RawPicks, c: Ctx): CouchTable {
  const k = clock(c);
  const told = tell(raw, c, k);
  const from = seasonFrom(c);
  const theirs = new Map<string, { p: RawPicks["picks"][number]; g: Told }[]>();
  const picked = new Map<string, Told>();
  for (const p of raw.picks) {
    const g = told.get(p.game);
    if (!g?.at || (from && eastDay(Date.parse(g.at)) < from)) continue;
    picked.set(g.id, g);
    if (!theirs.has(p.who)) theirs.set(p.who, []);
    theirs.get(p.who)!.push({ p, g });
  }
  const cols = colsOf([...picked.values()], c, k);
  const mine = new Set(theirs.get(c.me)?.map((x) => x.g.id));
  const seen = [...picked.values()].filter((g) => g.week).map((g) => g.week!);
  // (A held game's over by the clock alone, here as everywhere.)
  const open = new Set([...told.values()].filter((g) => !off(g) && !isOver({ at: g.at, state: g.state ?? "pre", final: g.final }, g.held, c.now)).map((g) => g.week?.key));
  const rounds = [...new Map(seen.map((r) => [r.key, r])).values()].sort((a, b) => a.key.localeCompare(b.key)).map((r) => (open.has(r.key) ? { ...r, open: true as const } : r));
  const nth = new Map(rounds.map((r, i) => [r.key, i]));
  const due = dueOf(raw, told, c, k);
  const came = new Set((raw.plain ?? []).filter((x) => due?.open.some((g) => x.games.includes(g.id))).flatMap((x) => x.came ?? []));

  const people = raw.people
    .map((p): TablePerson => {
      const line: TablePerson = { id: p.id, name: p.name, ...(p.id === c.me ? { you: true as const } : {}), cols: cols.map(NONE), rounds: rounds.map(NONE), left: null };
      const has = new Set<string>();
      for (const { p: pick, g } of theirs.get(p.id) ?? []) {
        has.add(g.id);
        cols.forEach((col, i) => (!col.rounds || col.rounds.includes(g.round?.key ?? "")) && add(line.cols[i], pick, g));
        const i = nth.get(g.week?.key ?? "");
        if (i !== undefined) add(line.rounds[i], pick, g);
      }
      // (One of a week's alone, or only Christmas's, isn't a week begun on, but for somebody who came for the week's picks; and nobody owes the rest of a night.)
      const its = due?.all.filter((g) => has.has(g.id)) ?? [];
      if (due && its.length && k.unit === "week" && (came.has(p.id) || !fewPicked(c.league, due.all.length, its.map((g) => g.at)))) line.left = due.open.filter((g) => !has.has(g.id)).length;
      return line;
    })
    .filter((p) => p.you || theirs.has(p.id))
    .sort((a, b) => cols.map((_, i) => better(a.cols[i], b.cols[i])).find((by) => by) ?? (a.name.localeCompare(b.name) || a.id.localeCompare(b.id)));
  return { unit: k.unit, cols, rounds, people, due: due && { round: due.round, games: due.open.length, left: due.open.filter((g) => !mine.has(g.id)).length, begun: due.all.some((g) => g.begun), next: (due.open.find((g) => !mine.has(g.id)) ?? due.open[0]).at!, sheet: sheetOf(raw, due.open) }, justPicks: (raw.plain ?? []).filter((x) => x.once).map((x) => x.id) };
}

/** The game that asks for these picks: the one with the most of them in it, one the reader's in before one they aren't. A game on one of them alone isn't a
 *  sheet, where there's more than one to pick. */
function sheetOf(raw: RawPicks, open: Told[]): NonNullable<CouchTable["due"]>["sheet"] {
  const has = (x: { games: string[] }) => open.filter((g) => x.games.includes(g.id)).length;
  const [best] = (raw.plain ?? []).filter((x) => has(x) >= Math.min(2, open.length)).sort((a, b) => Number(b.mine) - Number(a.mine) || has(b) - has(a) || a.id.localeCompare(b.id));
  return best ? { leagueId: best.id, seasonId: best.season, mine: best.mine } : null;
}

/** The round with games still to start: football's week now, a daily league's next day with a game. Null where nothing's left of it, or
 *  nobody's ever made the league's slate (then nothing here can say what a week has in it: the phone's own list can). */
function dueOf(raw: RawPicks, told: Map<string, Told>, c: Ctx, k: ReturnType<typeof clock>) {
  const slate = (raw.slate ?? []).map((id) => told.get(id)).filter((g): g is Told => !!g?.at && !!g.round && !off(g)).sort((a, b) => a.at!.localeCompare(b.at!));
  const round = k.unit === "week" ? k.now : (slate.find((g) => !g.begun)?.round ?? null);
  const all = slate.filter((g) => g.round!.key === round?.key);
  const open = all.filter((g) => !g.begun);
  return round && open.length ? { round, all, open } : null;
}

// ---------- the season, opened ----------

/** How often each of us is right, by what we picked: only games decided, as far as the reader may be told, and a tie in none of it. */
export function seasonOf(raw: RawPicks, c: Ctx): SeasonPicks {
  const k = clock(c);
  const told = tell(raw, c, k);
  const from = seasonFrom(c);
  const none = () => ({ right: 0, of: 0 });
  const by = new Map(raw.people.map((p) => [p.id, { favorite: none(), underdog: none(), own: none() } as Record<SplitKey, { right: number; of: number }>]));
  for (const p of raw.picks) {
    const [g, s] = [told.get(p.game), by.get(p.who)];
    if (!g?.at || !s || !p.side || p.side === "draw" || g.held || !g.won || g.won === "tie" || (from && eastDay(Date.parse(g.at)) < from)) continue;
    const add = (key: SplitKey) => {
      s[key].of++;
      if (p.side === g.won) s[key].right++;
    };
    const fav = favOf(g);
    if (fav) add(fav.team === p.side ? "favorite" : "underdog");
    if (raw.own?.[p.who]?.some((t) => g.sides.some((x) => x.id === t))) add("own");
  }
  return { people: raw.people.filter((p) => raw.picks.some((x) => x.who === p.id)).map((p) => ({ id: p.id, name: p.name, ...(p.id === c.me ? { you: true as const } : {}), splits: by.get(p.id)! })) };
}

// ---------- one round, opened ----------

/** The favorite and by how many, from the closing line in the app's words (matchup.ts lineWords: "TB by 6.5", "WSH favored", "Even"). */
function favOf(g: RawGame): RoundGame["fav"] {
  const m = /^(.+?) (?:by (\d+(?:\.\d+)?)|favored)$/.exec(lineWords(g.line) ?? "");
  const side = m && g.sides.find((s) => s.abbreviation?.toLowerCase() === m[1].toLowerCase());
  return side ? { team: side.id, by: m![2] ? Number(m![2]) : null } : null;
}
const gameOf = (g: Told): RoundGame => {
  // (Kept with nobody said to be at home, before the scoreboard has it: a season lists the home side first.)
  const [away, home] = g.sides.some((s) => s.home != null) ? [...g.sides].sort((a, b) => Number(a.home === true) - Number(b.home === true)) : [...g.sides].reverse();
  const known = !!g.won && away.score != null && home.score != null;
  return {
    id: g.id,
    at: g.at,
    away: away.id,
    home: home.id,
    state: off(g) ? "off" : !g.begun ? "to come" : g.held ? "held" : g.won ? "final" : "on",
    score: known ? [Number(away.score), Number(home.score)] : null,
    winner: g.won,
    // (One first read while its game was on is the line as it stood then: how it was going.)
    fav: g.held ? null : favOf(g),
  };
};

/** Everybody's picks in one round, or null where the league has none by that key, or its calendar can't be read. */
export function roundOf(raw: RawPicks, c: Ctx, key: string): CouchRound | null {
  const k = clock(c);
  const told = tell(raw, c, k);
  const here = new Map([...told].filter(([, g]) => g.round?.key === key));
  if (!here.size) return null;
  const picks = raw.picks.filter((p) => here.has(p.game));
  const [said, slate] = [new Set(picks.map((p) => p.game)), new Set(raw.slate ?? [])];
  // A game's here for being picked; one to come in a league by the week, for being the week's.
  const games = [...here.values()]
    .filter((g) => g.sides.length === 2 && (said.has(g.id) || (!g.begun && k.unit === "week" && slate.has(g.id))))
    .sort((a, b) => a.at!.localeCompare(b.at!) || a.id.localeCompare(b.id));
  const listed = new Set(games.map((g) => g.id));
  const people = raw.people
    .map((p) => {
      const n = NONE();
      for (const x of picks) if (x.who === p.id) add(n, x, here.get(x.game)!);
      return { id: p.id, name: p.name, ...(p.id === c.me ? { you: true as const } : {}), count: n };
    })
    .filter((p) => p.you || p.count.picked)
    .sort((a, b) => Number(!!b.you) - Number(!!a.you) || better(a.count, b.count) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  // The arrows: this season's rounds with a pick in them, the ones another game of ours ended in, and the week that's going.
  const from = seasonFrom(c);
  const begunIn = (raw.lasts ?? []).filter((at) => Date.parse(at) <= c.now).map((at) => k.of(at).round?.key);
  const pickedIn = raw.picks.map((p) => told.get(p.game)?.round?.key);
  const rounds = [...new Set([...begunIn, ...pickedIn, raw.slate ? k.now?.key : null])].filter((x): x is string => !!x && (!from || x >= from)).sort();
  return {
    unit: k.unit,
    round: [...here.values()][0].round!,
    before: rounds.filter((x) => x < key).pop() ?? null,
    after: rounds.find((x) => x > key) ?? null,
    people,
    teams: Object.fromEntries(games.flatMap((g) => g.sides).map((s) => [s.id, { id: s.id, name: s.name ?? "", abbr: s.abbreviation ?? "" }])),
    games: games.map(gameOf),
    picks: picks.filter((p) => p.side !== null && listed.has(p.game)).map((p) => ({ who: p.who, game: p.game, side: p.side! })),
    ours: (raw.ours ?? []).filter((o) => o.who.length).flatMap((o): RoundOurs[] => {
      const its = o.games.map((id) => told.get(id)).filter((g): g is Told => !!g);
      const over = its.length > 0 && its.every((g) => off(g) || isOver({ at: g.at, state: g.state ?? "pre", final: g.final }, g.held, c.now));
      // A game over several rounds (a season of fantasy) is the last one's, once it's over.
      return k.of(o.last).round?.key === key && (over || k.of(o.first).round?.key === key) ? [{ id: o.id, season: o.season, name: o.name, type: o.type, who: o.who, over }] : [];
    }),
  };
}
