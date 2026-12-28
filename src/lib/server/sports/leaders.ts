import { sportOf } from "@/lib/sports";
import { zonedToUtc } from "@/lib/game/air-schedule";
import { RATE_GAMES } from "@/lib/sports/leaders";
import type { LeagueCalendar } from "@/lib/sports/slate";
import type { StatsTable, TableChip, TableRow } from "@/lib/stats/table";
import { HttpError, pool } from "../db";
import { matchSleeper } from "@/lib/sports/projections";
import { projects, sleeperWeek } from "./projections";
import { leadersBefore } from "./cache";
import { saveFinals, type EventRef } from "./finals";
import { storeEvents } from "./matchup";
import { surname } from "@/lib/sports/matchup-game";
import { SportsUnavailable, type LeagueLeaders, type LoggedLine, type SportsProvider } from "./types";

// A league's players by the numbers (docs/PLAN-player-stats.md 1.1, 1.2, 1.5): every player's regular season from the provider's
// leaders (cache.ts: 3 hours, the answer before kept), as the stats table's rows (src/lib/stats/table.ts) with the sport's chips
// (src/lib/sports/leaders.ts), for the league's Players tab and a pick's Stats side; and one player's games (their game log, the
// league's kept finals in place of its own where we have them), for the person's page. Read when a screen opens, never polled.
//
// Held: whether a game's numbers may be told is the phone's rule (src/lib/sports/hide.ts: Hide sports scores, a score shown this
// visit, a game seen), so the phone says when the first game it holds began (`hideFrom`) and the numbers come from an answer the
// provider gave before then (now's, else the one kept before it); with neither, the rows come without numbers and say why.
//
// A stretch (Last 4 weeks, Last 15 days: the provider's leaders are the season's only) is counted from the league's own kept finals
// (sports_events.lines, finals.ts): its games are stored, the ones without a box score kept yet are read after the answer
// (`onMissing`: the route's after(), at most finals.ts's 60 a run, once each for everyone), and the table says how many are in while
// they come. A held game: the stretch ends when it began.

/** A stretch of the season the table can count instead of the whole of it: "Last 4 weeks", "Last 15 days". */
export interface TableSpan {
  id: string;
  label: string;
}

/** A league's table, its season named, and when its numbers were asked of the provider. */
export interface LeagueTable extends StatsTable {
  league: string;
  /** The season's name ("2026", "2026-27"). */
  season: string;
  /** When the provider was asked (ISO), or null with nothing to show. */
  at: string | null;
  /** The stretches it can count besides the season (a calendar of weeks: weeks; of days: days), and the one it counts (null: the season). */
  spans: TableSpan[];
  span: string | null;
  /** What a span of the phone's own can run over (rangeOf), or null when the league has no calendar for one. */
  range: SpanRange | null;
  /** Nobody has played yet, so these are last season's: its name ("2025"), for the table to say so over its list. */
  lastSeason?: string;
  /** A stretch's games still being read (their box scores, once each, kept for everyone): how many are in of how many. */
  filling?: { have: number; of: number } | null;
}

const WEEK_SPANS = [
  { id: "w1", label: "Last week", n: 1 },
  { id: "w4", label: "Last 4 weeks", n: 4 },
];
const DAY_SPANS = [
  { id: "d7", label: "Last 7 days", n: 7 },
  { id: "d15", label: "Last 15 days", n: 15 },
  { id: "d30", label: "Last 30 days", n: 30 },
];
/** A stretch's fill asks for at most this many box scores a run (a span of most of a season: two or three runs, the phone asking
 *  again meanwhile; each a summary call, ~0.4 s, inside the route's 300 s). */
const FILL_A_RUN = 120;
/** A final whose box score has failed this often is left out of a stretch's count (finals.ts keeps asking on its own clock). */
const READ_TRIES = 3;

/** The stretches a league's calendar has: football's weeks, a daily sport's days, else none. */
export function spansOf(cal: LeagueCalendar | null): (TableSpan & { n: number; unit: "week" | "day" })[] {
  if (regularWeeks(cal).length) return WEEK_SPANS.map((s) => ({ ...s, unit: "week" as const }));
  if (cal?.days?.length) return DAY_SPANS.map((s) => ({ ...s, unit: "day" as const }));
  return [];
}

const dayWords = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
/** "2026-11-01" for the Eastern day an instant falls on. */
const eastDay = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const NY = "America/New_York";

/** The regular season's weeks, in order (their numbers are their place: 1 is the first). */
function regularWeeks(cal: LeagueCalendar | null) {
  return (cal?.weeks ?? []).filter((w) => w.type === 2).sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}

/**
 * What a span of the phone's own can run over (the user, 2026-11-30: "adjustable time frames"): a calendar of weeks, the regular
 * season's weeks that are over by `end` (each its number and label); of days, the regular season's first day to the day before
 * `end` (Eastern). Null with nothing over yet.
 */
export type SpanRange = { unit: "week"; weeks: { n: number; label: string }[] } | { unit: "day"; first: string; last: string };
export function rangeOf(cal: LeagueCalendar | null, end: number): SpanRange | null {
  const reg = regularWeeks(cal);
  if (reg.length) {
    const weeks = reg.map((w, i) => ({ n: i + 1, label: w.label, to: Date.parse(w.to) })).filter((w) => w.to <= end);
    return weeks.length ? { unit: "week", weeks: weeks.map(({ n, label }) => ({ n, label })) } : null;
  }
  if (!cal?.days?.length) return null;
  const stage = cal.stages?.find((s) => s.type === 2);
  const first = stage?.from ? eastDay(Date.parse(stage.from)) : [...cal.days].sort()[0];
  const last = eastDay(end - 1);
  return first <= last ? { unit: "day", first, last } : null;
}

/**
 * A span's bounds and words, ending no later than `end`: a preset (w1, w4; d7, d15, d30), weeks `w<a>-<b>` (their numbers: "Weeks
 * 3–9", only weeks that are over), or days `d<YYYYMMDD>-<YYYYMMDD>` (Eastern, both counted: "Nov 2 – Nov 20"). Null for one that
 * doesn't read or holds nothing over yet.
 */
export function windowOf(id: string, cal: LeagueCalendar | null, end: number): { from: number; to: number; words: string } | null {
  const preset = spansOf(cal).find((s) => s.id === id);
  if (preset) return spanWindow(preset, cal, end);
  const w = /^w(\d{1,2})-(\d{1,2})$/.exec(id);
  if (w && regularWeeks(cal).length) {
    const reg = regularWeeks(cal);
    const a = Math.max(1, Number(w[1]));
    const b = Math.min(Number(w[2]), reg.filter((x) => Date.parse(x.to) <= end).length);
    if (a > b) return null;
    const [x, y] = [reg[a - 1], reg[b - 1]];
    const num = (l: string) => /^Week (\d+)$/.exec(l)?.[1] ?? null;
    const words = a === b ? x.label : num(x.label) && num(y.label) ? `Weeks ${num(x.label)}–${num(y.label)}` : `${x.label} – ${y.label}`;
    return { from: Date.parse(x.from), to: Date.parse(y.to), words };
  }
  const d = /^d(\d{4})(\d\d)(\d\d)-(\d{4})(\d\d)(\d\d)$/.exec(id);
  if (d && cal?.days?.length) {
    const from = zonedToUtc(`${d[1]}-${d[2]}-${d[3]}`, "00:00", NY).getTime();
    const next = new Date(Date.UTC(Number(d[4]), Number(d[5]) - 1, Number(d[6]) + 1)).toISOString().slice(0, 10);
    const to = Math.min(end, zonedToUtc(next, "00:00", NY).getTime());
    if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to) return null;
    const words = eastDay(from) === eastDay(to - 1) ? dayWords(from) : `${dayWords(from)} – ${dayWords(to - 1)}`;
    return { from, to, words };
  }
  return null;
}

/**
 * A stretch's bounds (ms) and its words, ending at `end`: the last `n` regular-season weeks that are over ("Weeks 9–12"), or the
 * last `n` days ("Nov 16 – Nov 29"). Null when no week is over yet.
 */
export function spanWindow(span: { n: number; unit: "week" | "day" }, cal: LeagueCalendar | null, end: number): { from: number; to: number; words: string } | null {
  if (span.unit === "day") {
    const from = end - span.n * 86_400_000;
    return { from, to: end, words: `${dayWords(from)} – ${dayWords(end - 1)}` };
  }
  const done = regularWeeks(cal).filter((w) => Date.parse(w.to) <= end);
  const weeks = done.slice(-span.n);
  if (!weeks.length) return null;
  const [a, b] = [weeks[0], weeks[weeks.length - 1]];
  const num = (l: string) => /^Week (\d+)$/.exec(l)?.[1] ?? null;
  const words = a === b ? a.label : num(a.label) && num(b.label) ? `Weeks ${num(a.label)}–${num(b.label)}` : `${a.label} – ${b.label}`;
  return { from: Date.parse(a.from), to: Date.parse(b.to), words };
}

/**
 * A chip as a stretch counts it: who's ranked scales with the stretch's games against the season's (10 catches over a season is
 * 3 over four weeks of twelve; under 2, anyone with a number ranks), and a number a game needs no more games than the stretch has.
 */
export function spanChip(chip: TableChip, ratio: number, games: number): TableChip {
  const cols = chip.cols.map((c) => (c.min && c.min > Math.max(1, games - 1) ? { ...c, min: Math.max(1, games - 1) } : c));
  const q = chip.qualify;
  if (!q) return { ...chip, cols };
  const n = q.n <= 1 ? q.n : Math.round(q.n * ratio);
  const min = cols.find((c) => c.min)?.min ?? null;
  let words = q.n <= 1 ? q.words : q.words.replace(new RegExp(`\\b${q.n}\\b`), String(n));
  words = words.replace(new RegExp(`\\b${RATE_GAMES}\\+ games`), min && min > 1 ? `${min}+ games` : "").replace(/,\s*$/, "");
  if (q.n > 1 && n < 2) return { ...chip, cols, qualify: undefined };
  return { ...chip, cols, qualify: { ...q, n, words } };
}

/**
 * A season's table in its first weeks (lane 6 part 62: "Nobody to show here yet." over "a touchdown, 3+ games", in the week most people
 * open it): under RATE_GAMES games in, it's ranked on what has been played, its games said ("2026, 2 games in"), never on a rule nobody
 * can meet yet. `last`: nobody has played, so these are last season's, said so.
 */
export function seasonShown(chips: TableChip[], people: { games: number }[], label: string, last: string | null = null): { chips: TableChip[]; through: string } {
  if (last) return { chips, through: last };
  const most = people.reduce((m, x) => Math.max(m, x.games), 0);
  if (!most || most >= RATE_GAMES) return { chips, through: label };
  return { chips: chips.map((c) => spanChip(c, most / RATE_GAMES, most)), through: `${label}, ${most} ${most === 1 ? "game" : "games"} in` };
}

const isLeague = (v: string) => /^[a-z0-9-]+\/[a-z0-9.-]+$/.test(v);

/** "through Week 11" (a calendar of weeks: the last week before `from`), "through Nov 22" (the day before), or null. */
export function throughWords(from: string, cal: LeagueCalendar | null): string | null {
  const t = Date.parse(from);
  if (!Number.isFinite(t)) return null;
  const weeks = (cal?.weeks ?? []).filter((w) => Date.parse(w.to) <= t || (Date.parse(w.from) < t && Date.parse(w.to) > t));
  const now = weeks.find((w) => Date.parse(w.from) < t && Date.parse(w.to) > t);
  const before = weeks.filter((w) => Date.parse(w.to) <= t).sort((a, b) => Date.parse(b.to) - Date.parse(a.to))[0];
  if (cal?.weeks?.length) {
    // The week the held game is in has begun: the numbers count the weeks before it.
    const last = now ? (cal.weeks.filter((w) => Date.parse(w.to) <= Date.parse(now.from)).sort((a, b) => Date.parse(b.to) - Date.parse(a.to))[0] ?? null) : before;
    if (last?.label) return `through ${last.label}`;
  }
  const day = new Date(t - 86_400_000);
  return `through ${day.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}`;
}

/**
 * Each of a league's players' jersey numbers by the provider's athlete id, as the app's seasons on the league keep them from their
 * rosters (season_cast.jersey, migration 0476; a season's newest first); none for a league nobody has a season of. A read that fails
 * gives none: the table shows without them.
 */
async function jerseysOf(provider: string, league: string): Promise<Map<string, string> & { lasts: Map<string, string> }> {
  const none = Object.assign(new Map<string, string>(), { lasts: new Map<string, string>() });
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (c.provider_ids->>$1) c.provider_ids->>$1 AS id, c.jersey, c.last_name
         FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id
        WHERE s.sports_league LIKE '%' || $1 || ':' || $2 AND (c.jersey IS NOT NULL OR c.last_name IS NOT NULL) AND c.provider_ids ? $1
        ORDER BY c.provider_ids->>$1, ss.created_at DESC`,
      [provider, league]
    );
    // Each one's number, and (lane 6 part 56) the roster's last name for the row's surname (matchup-game.ts surname).
    return Object.assign(new Map(rows.filter((r) => r.jersey).map((r) => [String(r.id), String(r.jersey)])), {
      lasts: new Map(rows.filter((r) => r.last_name).map((r) => [String(r.id), String(r.last_name)])),
    });
  } catch {
    return none;
  }
}

/** A league's players and their season, as the stats table's rows; `hideFrom`: the first held game's start (ISO). */
export async function leagueTable(
  league: string,
  providers: SportsProvider[],
  o: { hideFrom?: string | null; span?: string | null; last?: boolean; now?: number; onMissing?: (refs: EventRef[]) => void } = {}
): Promise<LeagueTable> {
  const sport = sportOf(league);
  if (!isLeague(league) || !sport) throw new HttpError(400, "Say which league");
  const chips = sport.leaders?.chips ?? [];
  const p = providers[0];
  const empty = (through: string, held: StatsTable["held"] = null): LeagueTable => ({ league, season: through, at: null, chips, rows: [], through, word: "player", held, source: null, spans: [], span: null, range: null });
  if (!p?.leaders || !sport.leaders) return empty("");
  let got: LeagueLeaders | null;
  let teams: { id: string; name: string; also: string[]; abbreviation: string | null; color?: string | null; alt?: string | null }[] = [];
  let cal: LeagueCalendar | null;
  try {
    [got, teams, cal] = await Promise.all([p.leaders(league), p.teams(league).then((t) => t?.teams ?? []).catch(() => []), p.calendar(league).catch(() => null)]);
  } catch (e) {
    if (e instanceof SportsUnavailable) return { ...empty("", { line: "The numbers can't be read right now. Try again in a while." }), source: p.name };
    throw e;
  }
  // Nobody has played yet: last season's, which hides nothing; only for a table that says so (`last`: the Players tab, never a pick's).
  const played = (l: LeagueLeaders | null) => !!l?.people.some((x) => x.games > 0);
  let last: string | null = null;
  const year = cal?.season ?? got?.season ?? null;
  if (o.last && !played(got) && year) {
    const before = await p.leaders(league, year - 1).catch(() => null);
    if (played(before)) {
      last = before!.label;
      got = { ...before!, label: got?.label ?? cal?.label.split(" ")[0] ?? String(year) };
    }
  }
  if (!got) return empty("");
  const now = o.now ?? Date.now();
  // BACKLOG 472 (the user, 2026-12-13: "scroll thru projected individual stats, then toggle actual"; Yahoo's): a league with projections
  // (the NFL's, Sleeper's) offers this week's: "Projected · Wk 15" (p15), the week to play or being played.
  const projWeek = projects(league) && regularWeeks(cal).length ? regularWeeks(cal).findIndex((w) => Date.parse(w.to) > now) + 1 : 0;
  const spans = [...spansOf(cal), ...(projWeek > 0 ? [{ id: `p${projWeek}`, label: `Projected · Wk ${projWeek}`, n: 1, unit: "week" as const }] : [])];
  const end = o.hideFrom && Number.isFinite(Date.parse(o.hideFrom)) ? Math.min(now, Date.parse(o.hideFrom)) : now;
  const range = spans.length ? rangeOf(cal, end) : null;
  const span = o.span && /^[wd][\d-]{1,20}$/.test(o.span) ? o.span : null;
  const proj = o.span ? /^p(\d{1,2})$/.exec(o.span) : null;
  let held: StatsTable["held"] = null;
  const hideFrom = o.hideFrom && Number.isFinite(Date.parse(o.hideFrom)) ? o.hideFrom : null;
  const colour = new Map(teams.map((t) => [t.id, t.color ? `#${t.color}` : null]));
  const named = new Map(teams.map((t) => [t.id, t.also[0] ?? t.name]));
  const abbr = new Map(teams.map((t) => [t.id, t.abbreviation]));
  const names = Object.fromEntries(sport.stats.map((s) => [s.key, { short: s.short, label: s.label }]));
  const base = { league, season: got.label, at: got.at, word: "player", source: p.name, names, spans: spans.map(({ id, label }) => ({ id, label })), range };
  if (proj && projects(league)) {
    // Projected: the league's people with the week's projected lines (Sleeper's, by name and team), each one game; nobody projected,
    // left out. Never a spoiler: nothing held.
    const week = Number(proj[1]);
    const lines = await sleeperWeek(got.label, week, league);
    const matched = lines ? matchSleeper(lines, got.people.map((x) => ({ id: x.id, name: x.name, team: x.abbr ?? null, dst: false }))) : new Map();
    const numbers = await jerseysOf(p.id, league);
    const rows: TableRow[] = got.people.filter((x) => matched.has(x.id)).map((x) => ({
      id: x.id,
      name: x.name,
      short: surname(x.name, numbers.lasts.get(x.id)),
      photo: x.headshot,
      tag: x.abbr ? { label: x.abbr, colour: (x.team && colour.get(x.team)) ?? null, name: (x.team && named.get(x.team)) ?? null } : null,
      sub: x.position,
      number: numbers.get(x.id) ?? null,
      team: x.team,
      games: 1,
      stats: { ...sport.full(matched.get(x.id)!), GP: 1 },
    }));
    // One game projected: each stat once (a number a game is the number), to a tenth (a projection is a fraction), nobody set apart for
    // too little (a ranking rule counts real games), no games-played column; credited to whom it's from.
    const same = (a: Record<string, number>, b: Record<string, number>) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
    const projChips = chips.map((c) => ({
      ...c,
      qualify: undefined,
      cols: c.cols
        .filter((x) => !("GP" in x.of) && !(x.per === "game" && c.cols.some((y) => !y.per && same(y.of, x.of))))
        .map((x) => ({ ...x, per: x.per === "game" ? undefined : x.per, short: x.short.replace(/\/G$/, ""), digits: Math.max(1, x.digits), min: undefined })),
    }));
    return { ...base, source: "Sleeper", chips: projChips, rows, through: lines ? `Projected for Week ${week}` : "No projections for that week yet", held: null, span: o.span! };
  }
  if (span && spans.length) {
    // A stretch: the season's people (who they are) with the stretch's games' counts, from the league's kept finals.
    if (hideFrom && Date.parse(hideFrom) < now) held = { line: "You're hiding a game's score, so these stop before it.", show: true };
    const win = windowOf(span, cal, end);
    if (!win) return { ...base, chips, rows: [], through: range ? "Nothing in those games yet" : "No full week yet", held, span };
    const counted = await spanCounts(p, league, win, o.onMissing);
    const who = new Map(got.people.map((x) => [x.id, x]));
    const numbers = await jerseysOf(p.id, league);
    const rows: TableRow[] = [];
    for (const [id, c] of counted.people) {
      const x = who.get(id);
      if (!x) continue;
      const team = c.team ?? x.team;
      rows.push({
        id,
        name: x.name,
        short: surname(x.name, numbers.lasts.get(id)),
        photo: x.headshot,
        tag: team ? { label: abbr.get(team) ?? x.abbr ?? "", colour: colour.get(team) ?? null, name: named.get(team) ?? null } : null,
        sub: x.position,
        number: numbers.get(id) ?? null,
        team,
        games: c.games,
        stats: { ...sport.full(c.stats), GP: c.games },
      });
    }
    const most = (rs: { games: number }[]) => rs.reduce((m, r) => Math.max(m, r.games), 0);
    const spanMost = most(rows);
    const ratio = spanMost / Math.max(1, most(got.people));
    return {
      ...base,
      chips: chips.map((c) => spanChip(c, Math.min(1, ratio), spanMost)),
      rows,
      through: win.words,
      held,
      span,
      filling: counted.of > counted.have ? { have: counted.have, of: counted.of } : null,
    };
  }
  if (!last && hideFrom && Date.parse(got.at) > Date.parse(hideFrom)) {
    // Asked since a game you're holding began: the answer before it, if that one's older than the game.
    const before = await leadersBefore<LeagueLeaders>(p.id, league, { db: pool });
    const words = throughWords(hideFrom, cal);
    if (before && Date.parse(before.at) <= Date.parse(hideFrom)) {
      got = before;
      held = { line: `You're hiding a game's score, so these count ${words ?? "from before it"}.`, show: true };
    } else {
      held = { line: "You're hiding a game's score, so the numbers wait until you've seen it.", show: true };
      got = { ...got, people: got.people.map((x) => ({ ...x, games: 0, stats: {} })) };
    }
  }
  const numbers = await jerseysOf(p.id, league);
  const rows: TableRow[] = got.people.map((x) => ({
    id: x.id,
    name: x.name,
    short: surname(x.name, numbers.lasts.get(x.id)),
    photo: x.headshot,
    tag: x.abbr ? { label: x.abbr, colour: (x.team && colour.get(x.team)) ?? null, name: (x.team && named.get(x.team)) ?? null } : null,
    sub: x.position,
    number: numbers.get(x.id) ?? null,
    team: x.team,
    games: x.games,
    stats: { ...x.stats, GP: x.games },
  }));
  // The answer's own season and time: a held game's swap to the one before it reads as that one (362: `at` was the newer read's).
  const shown = seasonShown(chips, got.people, got.label, last);
  return { ...base, season: last ?? got.label, at: got.at, chips: shown.chips, rows, through: shown.through, held, span: null, ...(last ? { lastSeason: last } : {}) };
}

/**
 * A stretch's counts: its regular-season finals (the month scoreboards), stored as the league's events, each player's lines added
 * up over the ones kept, with how many games and how many are kept. The ones with no box score kept yet go to `onMissing`.
 */
async function spanCounts(
  p: SportsProvider,
  league: string,
  win: { from: number; to: number },
  onMissing?: (refs: EventRef[]) => void
): Promise<{ people: Map<string, { stats: Record<string, number>; games: number; team: string | null }>; have: number; of: number }> {
  const months: string[] = [];
  for (const d = new Date(win.from); d.getTime() < win.to; d.setUTCMonth(d.getUTCMonth() + 1, 1)) months.push(d.toISOString().slice(0, 7));
  const all = (await Promise.all(months.map((m) => p.eventsIn(league, m).catch(() => [])))).flat();
  const games = all.filter((e) => e.final && !e.called && e.at && Date.parse(e.at) >= win.from && Date.parse(e.at) < win.to && (e.stage === "regular" || e.stage == null));
  const people = new Map<string, { stats: Record<string, number>; games: number; team: string | null }>();
  if (!games.length) return { people, have: 0, of: 0 };
  await storeEvents(p.id, league, games);
  const { rows } = await pool.query(
    "SELECT event_id, lines, people, read_tries FROM sports_events WHERE provider = $1 AND league = $2 AND event_id = ANY($3)",
    [p.id, league, games.map((g) => g.id)]
  );
  const missing: EventRef[] = [];
  let have = 0;
  let of = 0;
  for (const r of rows) {
    if (!r.lines) {
      if ((r.read_tries ?? 0) >= READ_TRIES) continue;
      of++;
      missing.push({ provider: p.id, league, event: String(r.event_id) });
      continue;
    }
    of++;
    have++;
    const who = (r.people ?? {}) as Record<string, { team: string | null }>;
    for (const [id, line] of Object.entries(r.lines as Record<string, Record<string, number>>)) {
      if (!who[id]) continue; // a team's own line (football's defense), not a person's
      const cur = people.get(id) ?? { stats: {}, games: 0, team: who[id].team ?? null };
      for (const k in line) if (typeof line[k] === "number") cur.stats[k] = (cur.stats[k] ?? 0) + line[k];
      cur.games++;
      cur.team = who[id].team ?? cur.team;
      people.set(id, cur);
    }
  }
  if (missing.length) onMissing?.(missing);
  return { people, have, of };
}

/**
 * Read a stretch's finals that have no box score kept yet (finals.ts, at most its 60 a run), once at a time across the app: a
 * sports_cache row holds the league's turn for three minutes, so two people opening the same stretch read each game once.
 */
export async function fillFinals(league: string, providers: SportsProvider[], refs: EventRef[]): Promise<void> {
  const key = `filling:${refs[0]?.provider ?? "espn"}:${league}`;
  const { rows } = await pool.query(
    `INSERT INTO sports_cache (key, value, expires_at) VALUES ($1, 'true'::jsonb, now() + interval '3 minutes')
     ON CONFLICT (key) DO UPDATE SET fetched_at = now(), expires_at = EXCLUDED.expires_at WHERE sports_cache.expires_at < now()
     RETURNING key`,
    [key]
  );
  if (!rows.length) return;
  try {
    await saveFinals({ providers, only: refs, max: FILL_A_RUN });
  } finally {
    await pool.query("DELETE FROM sports_cache WHERE key = $1", [key]).catch(() => {});
  }
}

/** One game of a player's log as the person's page shows it. */
export interface PlayerGame extends LoggedLine {
  /** Counted from the league's own kept final (exact, corrections taken), else the provider's log. */
  kept: boolean;
}

/**
 * A player's games this regular season, oldest first: the provider's log, with each game the league keeps a final of (sports_events,
 * by the provider's event id) read from that instead. `hideFrom`: nothing from a game that began then or later (a held game).
 */
export async function playerGames(league: string, athlete: string, providers: SportsProvider[], o: { hideFrom?: string | null } = {}): Promise<{ games: PlayerGame[]; held: boolean; source: string | null }> {
  if (!isLeague(league) || !sportOf(league)) throw new HttpError(400, "Say which league");
  if (!/^[\w.-]{1,40}$/.test(athlete)) throw new HttpError(400, "Say whose");
  const p = providers[0];
  if (!p?.gameLog) return { games: [], held: false, source: null };
  let log: LoggedLine[] | null;
  try {
    log = await p.gameLog(league, athlete);
  } catch (e) {
    if (e instanceof SportsUnavailable) return { games: [], held: false, source: p.name };
    throw e;
  }
  const ids = (log ?? []).map((g) => g.event);
  const kept = new Map<string, Record<string, number>>();
  if (ids.length) {
    const { rows } = await pool.query("SELECT event_id, lines->$3 AS line FROM sports_events WHERE provider = $1 AND league = $2 AND final AND lines ? $3 AND event_id = ANY($4)", [p.id, league, athlete, ids]);
    for (const r of rows) if (r.line && typeof r.line === "object") kept.set(String(r.event_id), r.line as Record<string, number>);
  }
  const cut = o.hideFrom && Number.isFinite(Date.parse(o.hideFrom)) ? Date.parse(o.hideFrom) : null;
  const all = (log ?? []).map((g) => ({ ...g, stats: kept.get(g.event) ?? g.stats, kept: kept.has(g.event) }));
  const games = cut === null ? all : all.filter((g) => g.at && Date.parse(g.at) < cut);
  return { games, held: games.length < all.length, source: p.name };
}
