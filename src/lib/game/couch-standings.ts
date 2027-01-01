// The couch's standings across every game it plays (docs/PLAN-new-design.md step 8; the mock's couchpages.js and
// hubplus.js): who joins in, your own numbers and what stands out. Built from each game's table as the viewer may see it
// (couch-hub.ts reads them at the viewer's mark on each season, guard.ts), so a place here is never past where they are.
// Pure, for the tests. Who's won what, and who's beaten whom, are whos-won.ts's, from the same tables.
//
// Who joins in is Couch points since 2026-10-31 (the user): how much each person joins in on the couch (COUCH_POINTS, counted by
// couch-points.ts), not where they placed, which had everyone tied. Your best show stays the games' results: each game a person
// plays is worth points by where they placed in it, normalised to how many played (placePoints), so a Survival Pool and an Outlast
// weigh the same. A game counts once an episode of it has scored as far as you've seen.

import type { MatchIn, ModuleId } from "./modules";
import type { Split } from "./level-split";
import type { CutStand } from "./cut-stand";

/** A game's first cut rule (rank.cut), as its lead keeps it. */
export interface CutRule {
  at: { every: number | null; episode: number | null; phase: string | null };
  out: number | "half";
}

export interface StandingRow {
  /** Null for a computer player or anyone without an account: they take up places but aren't ranked. */
  userId: string | null;
  name: string;
  place: number;
  /** "1", "T2". */
  rank: string;
  total: number;
  /** Survival Pool: the best streak (what it ranks by) and the one running now. */
  best?: number;
  streak?: number;
  /** Predictions called right, as far as you've seen. */
  called?: number;
  /** A10 part 4b: the seat (its player id) the row is for. A team two people share is one row a person, each credited with the
   *  team's place, and one team in the field (fieldOf). */
  seat?: string;
  /** A11 part 5: the team of players the row's seat plays for. Its members are one team in the field (fieldOf), each credited with
   *  the team's place, and never in each other's head to head (they played on the same side). */
  side?: string;
  /** Its team's points (lane 2 part 3: the glance's "1 point ahead of Riley and Sam"); absent on a card made before it was kept. */
  sidePoints?: number;
  /** A game won by episodes won: how many the seat has won (lane 2 part 3: the glance said its points as weeks); absent otherwise. */
  weeks?: number;
  /** For a game's words at a glance (modules.ts leadWords: the Games sheet's row): out of a pool or a race, a pool's lives left, head
   *  to head's record. Absent on a card made before they were kept. */
  out?: boolean;
  lives?: number | null;
  record?: { wins: number; losses: number; ties: number } | null;
  /** Level with the next row down, and what put this one above it (level-split.ts). */
  split?: Split;
  /** Nobody else in the game: its yardstick (alone.ts), null for none. */
  alone?: string | null;
  /** A computer player; somebody who's left. Neither has an account here, and both keep what they won (whos-won.ts). */
  bot?: true;
  left?: true;
}

export interface GameStanding {
  /** An award show's: one night, so its words say the show and never an episode or a finale. */
  oneNight?: true;
  /** The episode it starts counting with, or null while it waits for its phase (couch-hub.ts: no place before it). */
  from?: number | null;
  leagueId: string;
  /** The game's own name ("Couch Cup") and its kind's ("Outlast"). */
  name: string;
  gameName: string;
  gameType: string;
  seasonId: string;
  showId: string;
  showName: string;
  /** "Survivor 50". */
  label: string;
  /** A sport's one game's when ("Week 12"; BACKLOG 305). */
  when?: string | null;
  /** A game over a span (docs/PLAN-sports-data.md step 6): its episodes, and how the show says them ("Games 4–6"). */
  span?: { from: number; to: number; name: string } | null;
  artUrl: string | null;
  /** The year the season premiered, for "This year". */
  year: number | null;
  /** The last episode with results, as far as you've seen. 0: nothing yet (the game doesn't count). */
  through: number;
  /** The season has ended, as far as you've seen. */
  ended: boolean;
  /** A game at your own pace (docs/PLAN-own-pace-games.md, settings.ownPace): its season stays watched at your own pace. */
  ownPace: boolean;
  /** Step R1: a pool (a pick each episode, the spec's get.by): its table ranks by streak or who's standing, not by points. */
  pool?: boolean;
  /** The table now (at your mark). */
  rows: StandingRow[];
  /** The table one episode earlier, for who moved; null when there wasn't one. */
  before: StandingRow[] | null;
  /** Step A11 part 3: a co-op game (the couch together against the show, its lives everyone's): its result, won or lost by all
   *  (null while it plays), and its lives left of how many. Everyone shares one place in it, so it isn't a finish against each
   *  other: it's in nobody's wins, and Who's won says it was played together (whos-won.ts). What it shows is U1's (A11 part 3's
   *  Noticed). */
  coop?: { result: "won" | "lost" | null; lives: number; of: number } | null;
  /** Step A11 part 4: a head-to-head game: its places are its playoffs' and its record's, not its points; its winner is the playoffs'
   *  champion (first in its table). */
  matchups?: boolean;
  /** How it's won, for its words at a glance (modules.ts leadOf, from its compiled page: the game-type plan's lead), its race's finish
   *  and the unit its values count in. Absent on a card made before it was kept: the read falls back to its flags. */
  lead?: { module: ModuleId; raceTo: number | null; unit: "points" | "lines" | "worth" | "bank" | "calls"; /** Lane 7 part 6: what its night asks
    (first-night.ts asksWords: "pick 2 a night", "4 questions"), for the Games row before the start; absent where it asks nothing of its
    own or on a card kept before it. */ asks?: string | null; /** Lane 7 part 13: a game in stages, whose places are the overall's. */ stages?: boolean; /** Its first cut rule (rank.cut), for your side of the next cut (lane 3 part 4: "At risk" on the Games row as on the page). Absent on a card kept before it. */ cut?: CutRule | null; /** Lane 4, A19: what the finale's points multiply by, when it isn't 1 (the card's "Finale counts double"). */ finaleTimes?: number | null } | null;
  /** What its next cut goes by, seat by seat (cut-stand.ts), as far as the reader's seen: a guillotine's, for "At risk" and what the next one
   *  takes. Absent without a cut to come, or on a card kept before it. */
  cut?: CutStand;
  /** Lane 7 part 17: the next episode when its points count more than usual, by the game's own rule: which, and by how much ("Ep 6 counts
   *  double" on Home and the Games row). Absent otherwise, or on a card kept before it. */
  counts?: { episode: number; times: number } | null;
  /** Step A11 part 5: a game played in teams of players: its places are its teams' (every member shares their team's), and its winners are the
   *  winning team's members, each credited. */
  teams?: boolean;
  /** Lane 2: head to head as the reader's seat stands (modules.ts matchOf): who's next or the episode they sit out, the playoffs'
   *  round, out of them, the last game. Absent on a card made before it was kept (the row says the record then). */
  match?: MatchIn | null;
  /** A sport's word for one of its episodes, one and many ("week", "weeks"), for its words at a glance ("Beat Sam in Wk 12", "3 weeks
   *  won"); absent for a show, whose word is "episode". */
  part?: [string, string];
  /** Lane 7 part 6: a turn-based draft on now, whose turn it is (that seat's name) and whether it's the reader's, for the Games row
   *  ("Alex's turn in the draft"). Absent once it's done, before it starts, or on a card kept before it. */
  draft?: { turn: string; yours: boolean; /** Lane 7 part 15: one made in secret (a blind draft's picks, an auction's bids): `yours` is
    whether your sheet is still to come, and `waiting` whose else aren't in. */ sealed?: { of: "bids" | "picks"; waiting: string[] } } | null;
  /** Lane 7 part 13: the reader's own call for who wins the season, in a game with one asked once, as far as they've seen: who (and what
   *  they go by: cast-name.js), and whether they've gone home. Absent with no such question or no call. */
  winner?: { name: string; goesBy?: string; out: boolean } | null;
  /** Lane 7 part 15: a game that is one over or under, asked once: the reader's side, the line, what it counts ("Idols played") and the
   *  count as far as they've seen. Absent for any other game, or with no answer. */
  line?: { side: "over" | "under"; line: number; n: number; what: string | null } | null;
  /** Over for the reader: the seats whose watching could still move it (still-to-watch.ts openSeats), each with the last episode it could
   *  play and, for a late joiner, how far it has watched (else its people's marks say). Absent when it's decided for everyone. */
  open?: Record<string, { to: number; at?: number }>;
  /** Those of them who still have to watch: their names (couch-hub.ts stillWatching). Absent when nobody has. */
  waiting?: string[];
  /** Put away, and it went further than the reader has seen: it's over where it stood, and they aren't there yet (whos-won.ts: still on for them). */
  further?: true;
}

export interface Person {
  userId: string;
  name: string;
}

/** A place's points: 10 for first, 1 for last, evenly between, whatever the game and however many play it. */
export function placePoints(place: number, of: number): number {
  if (of < 2) return 0;
  return Math.round(1 + (9 * (of - Math.min(place, of))) / (of - 1));
}

/** "1", "T2" for each value, best first: ties share a place. */
function ranked<T>(items: T[], value: (x: T) => number): { item: T; place: number; rank: string }[] {
  const sorted = [...items].sort((a, b) => value(b) - value(a));
  return sorted.map((item) => {
    const first = sorted.findIndex((x) => value(x) === value(item));
    const tied = sorted.filter((x) => value(x) === value(item)).length > 1;
    return { item, place: first + 1, rank: `${tied ? "T" : ""}${first + 1}` };
  });
}

/**
 * What each thing someone does on the couch is worth in Couch points (the user, 2026-10-31), most first; the rankings page's How
 * you earn them reads it. `group` is the bar's colour and legend. couch-points.ts counts each kind: on the couch itself (joining
 * it, its games and their moves, its chats, polls, watch along plans and reactions) whenever it was, and on your own (shows you
 * follow openly, trivia, bingo, Call it, episode GIFs (and ratings, before), days you open the app) since you joined it.
 */
export const COUCH_POINTS = [
  { kind: "couch", points: 10, says: "Joining the couch", group: "here" },
  { kind: "started", points: 10, says: "Starting a game on it", group: "play" },
  { kind: "follow", points: 5, says: "Each show you follow", group: "watch" },
  { kind: "joined", points: 5, says: "Joining a game", group: "play" },
  { kind: "trivia", points: 5, says: "A round of trivia", group: "play" },
  { kind: "bingo", points: 5, says: "A bingo card you mark", group: "play" },
  { kind: "plan", points: 3, says: "Answering a watch along plan", group: "watch" },
  { kind: "move", points: 2, says: "Each move you set", group: "play" },
  { kind: "call", points: 2, says: "A Call it answer", group: "play" },
  { kind: "poll", points: 2, says: "A poll vote", group: "talk" },
  { kind: "rating", points: 2, says: "A GIF for an episode", group: "watch" },
  { kind: "chat", points: 1, says: "A chat message", cap: "10 a day", group: "talk" },
  { kind: "reaction", points: 1, says: "A watch along reaction", cap: "5 an episode", group: "watch" },
  { kind: "day", points: 1, says: "Each day you open the app", group: "here" },
] as const;
export type PointKind = (typeof COUCH_POINTS)[number]["kind"];
export type PointGroup = (typeof COUCH_POINTS)[number]["group"];
/** The bar's groups, in the order it draws them. */
export const POINT_GROUPS: { group: PointGroup; name: string }[] = [
  { group: "play", name: "Playing" },
  { group: "watch", name: "Watching" },
  { group: "talk", name: "Talking" },
  { group: "here", name: "Showing up" },
];
const WORTH = new Map<string, { points: number; group: PointGroup }>(COUCH_POINTS.map((p) => [p.kind, p]));

/** How many times someone did one kind of thing on the couch (couch-points.ts): ever, this calendar year, the last seven days. */
export interface PointCount {
  userId: string;
  kind: PointKind;
  all: number;
  year: number;
  week: number;
}

export interface RankRow {
  userId: string;
  name: string;
  place: number;
  rank: string;
  /** Couch points. */
  total: number;
  /** Where they came from, by kind (only kinds they have), most first; the bar adds them up by group. */
  byKind: { kind: PointKind; points: number }[];
  /** Points in the last seven days. */
  week: number;
  /** Their place against a week ago: up, down, or null. */
  move: "up" | "down" | null;
}

export interface Rankings {
  /** Couch points this calendar year; null until the couch has done something before it (till then it's all time again). */
  year: RankRow[] | null;
  all: RankRow[];
}

/** How many teams a game's rows are: a team two people share counts once (its rows share a `seat`), and so does a team of players
 *  (step A11 part 5: its rows share a `side`). */
export function fieldOf(rows: StandingRow[]): number {
  const seats = new Set<string>();
  let lone = 0;
  for (const r of rows) {
    if (r.side) seats.add(`side:${r.side}`);
    else if (r.seat) seats.add(r.seat);
    else lone++;
  }
  return seats.size + lone;
}

const counts = (g: GameStanding) => g.through > 0 && fieldOf(g.rows) >= 2;
/** A game the couch played against each other (step A11 part 3: not a co-op one, where everyone shares one place). */
const versus = (g: GameStanding) => counts(g) && !g.coop;
/** The seasons you've played on the couch (finished or not), co-op games too. */
const seasonsOf = (games: GameStanding[], me: string) => new Set(games.filter((g) => counts(g) && g.rows.some((r) => r.userId === me)).map((g) => g.seasonId)).size;

/** One Couch points table: everyone on the couch (nobody's left off for having none), ranked, each with where a week ago left
 *  them when `moves` (among those with points then: someone who wasn't on the table a week ago hasn't moved on it). */
function table(counts: PointCount[], people: Person[], count: (c: PointCount) => number, moves: boolean): RankRow[] {
  const by = new Map(people.map((p) => [p.userId, { ...p, total: 0, week: 0, kinds: new Map<PointKind, number>() }]));
  for (const c of counts) {
    const t = by.get(c.userId);
    const worth = WORTH.get(c.kind);
    if (!t || !worth || !count(c)) continue;
    t.total += count(c) * worth.points;
    t.week += c.week * worth.points;
    t.kinds.set(c.kind, (t.kinds.get(c.kind) ?? 0) + count(c) * worth.points);
  }
  const now = ranked([...by.values()], (t) => t.total);
  const was = moves ? ranked([...by.values()].filter((t) => t.total > t.week), (t) => t.total - t.week) : [];
  return now
    .map(({ item, place, rank }) => {
      const then = was.find((w) => w.item.userId === item.userId);
      return {
        userId: item.userId,
        name: item.name,
        place,
        rank,
        total: item.total,
        byKind: [...item.kinds].map(([kind, points]) => ({ kind, points })).sort((a, b) => b.points - a.points),
        week: item.week,
        move: then && then.place !== place ? (then.place > place ? ("up" as const) : ("down" as const)) : null,
      };
    })
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
}

/**
 * Who joins in: Couch points all time, and this calendar year once the couch has done something before it; null for a couch of nobody.
 * `counts`: what everyone did (couch-points.ts); `weekInYear`: the last seven days are all this year (so a week ago is in the year's
 * table too, and it can say who moved).
 */
export function rankingsOf(people: Person[], counts: PointCount[], weekInYear: boolean): Rankings | null {
  if (!people.length) return null;
  const before = counts.some((c) => c.all > c.year);
  return {
    year: before ? table(counts, people, (c) => c.year, weekInYear).map((r) => (weekInYear ? r : { ...r, week: 0 })) : null,
    all: table(counts, people, (c) => c.all, true),
  };
}

// ---------- won it again ----------

/** Newest first: by year, then the season's label (Survivor 50 before Survivor 49), then the span that ended later. */
const newest = (a: GameStanding, b: GameStanding) => (b.year ?? 0) - (a.year ?? 0) || b.label.localeCompare(a.label, undefined, { numeric: true }) || (b.span?.to ?? 0) - (a.span?.to ?? 0);
/** `x` came before `g` on the couch: an earlier season of the show (a sport's by its year: its seasons are named for teams and matchups), or an
 *  earlier span of the same season. */
const earlier = (x: GameStanding, g: GameStanding) =>
  x.seasonId !== g.seasonId
    ? g.part
      ? (x.year ?? 0) < (g.year ?? 0)
      : (x.year ?? 0) <= (g.year ?? 0) && x.label.localeCompare(g.label, undefined, { numeric: true }) < 0
    : !!x.span && !!g.span && x.span.to < g.span.from;

/** The finished games won by whoever had won the one before it too: the same game on the show's last season here, or on this season's last
 *  span. One winner, though two people sharing a seat are a row each (step A10 part 4b), and never the couch's own (everybody wins it). */
export function wonAgain(ended: GameStanding[]): Set<string> {
  const order = ended.filter((g) => versus(g)).sort(newest);
  const top = (g: GameStanding) => g.rows.filter((r) => r.place === 1);
  return new Set(
    order.flatMap((g) => {
      const prev = order.find((x) => x.showId === g.showId && x.gameType === g.gameType && x.leagueId !== g.leagueId && earlier(x, g));
      const before = new Set((prev ? top(prev) : []).flatMap((r) => r.userId ?? []));
      return fieldOf(top(g)) === 1 && top(g).some((r) => !!r.userId && before.has(r.userId)) ? [g.leagueId] : [];
    })
  );
}

// ---------- your numbers (the profile) ----------

export interface YourNumbers {
  /** Your Couch points and place, in the table the rankings open on: this year's once there is one (`thisYear`), else all time. */
  points: number;
  place: string | null;
  thisYear: boolean;
  seasons: number;
  /** The show you do best at: the most points per game. */
  bestShow: { showId: string; name: string; seasonId: string; artUrl: string | null } | null;
  called: number;
  /** Lines you've called on bingo cards, every show (the gallery pass, part 3; the server adds it: couch-hub.ts). */
  bingos?: number;
}

/** Your own numbers but for the games you've won, which are Who's won's (whos-won.ts winsIn). */
export function yourNumbers(games: GameStanding[], rankings: Rankings | null, me: string): YourNumbers {
  // Places against each other (step A11 part 3: a co-op game's shared place says nothing of how you did against the couch).
  const played = games.filter((g) => versus(g) && g.rows.some((r) => r.userId === me));
  const perShow = new Map<string, { pts: number; n: number; g: GameStanding }>();
  for (const g of played) {
    const r = g.rows.find((x) => x.userId === me)!;
    const s = perShow.get(g.showId) ?? { pts: 0, n: 0, g };
    s.pts += placePoints(r.place, fieldOf(g.rows));
    s.n++;
    if ((g.year ?? 0) >= (s.g.year ?? 0)) s.g = g;
    perShow.set(g.showId, s);
  }
  const best = [...perShow.values()].sort((a, b) => b.pts / b.n - a.pts / a.n)[0];
  const row = (rankings?.year ?? rankings?.all)?.find((r) => r.userId === me);
  return {
    points: row?.total ?? 0,
    place: row ? row.rank : null,
    thisYear: !!rankings?.year,
    seasons: seasonsOf(games, me),
    bestShow: best ? { showId: best.g.showId, name: best.g.showName, seasonId: best.g.seasonId, artUrl: best.g.artUrl } : null,
    called: games.reduce((n, g) => n + (g.rows.find((r) => r.userId === me)?.called ?? 0), 0),
  };
}

// ---------- couch accolades (By the numbers) ----------

export interface Accolade {
  key: string;
  stat: string;
  /** A person, the two sharing it ("alex and riley"), or (Most-watched show) a show's name. */
  who: string;
  /** The person's, or the first of those sharing it. */
  userId: string | null;
  /** The two sharing it, when two do: neither leads alone. */
  tied?: Person[];
  line: string;
  /** The number it's about, and what's left of the line beside it ("5", "in a row"); absent where it isn't a number (first to finish). */
  n?: number;
  rest?: string;
  /** Everybody's own number at it, most first: what's behind the lead. Absent where it isn't a person's to count. */
  board?: (Person & { n: number })[];
}

/**
 * Whether a lead says something worth naming (the user, 2026-10-31: too many sharing first said nothing). `leaders`: how many share
 * the top count; `top`: that count; `field`: how many could have it (a season's counted cast, a couch's people). One leader alone
 * always does. A shared lead only between two (three or more never), when it's more than once (a count of one is "did it", not a
 * lead) and it singles them out: a quarter of the field or fewer share it, so a field of eight or more.
 *
 *   named  ⇔  leaders = 1  ∨  (leaders = 2 ∧ top ≥ 2 ∧ leaders ≤ field / 4)
 */
export function leadWorthNaming(leaders: number, top: number, field: number): boolean {
  return leaders === 1 || (leaders === 2 && top >= 2 && leaders <= field / 4);
}

/** "ann", "ann and bo", "ann, bo and cy". */
export function joinNames(names: string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** A streaming season's first to finish on the couch (step 14 part 2), from show_follows.finished_at. */
export interface FirstFinish {
  userId: string;
  showName: string;
  /** When they reached its last episode (ms). */
  at: number;
  /** When it dropped (ms), or null when nothing says. */
  dropAt: number | null;
}

const DAY_MS = 24 * 3600 * 1000;

/**
 * The couch's own accolades: who follows the most shows (only what they share), the show the most people watch, who's
 * called the most predictions, who talks most this month, who reacts most in watch alongs and who watches along most this
 * month (step 13 part 3), who's on the longest Survival Pool run now, and who was first to finish a streaming season (step
 * 14 part 2: the newest such first). Each only when it says something (a count worth naming); a count shared at the top names
 * everyone sharing it (2026-10-31), never one of them as if they led alone, and only when the tie is worth naming (leadWorthNaming).
 */
export function accoladesOf(opts: {
  people: Person[];
  /** Each person's shared follows, by show. */
  follows: { userId: string; showId: string; showName: string }[];
  /** Messages in the couch's chats in the last 30 days, by person. */
  messages: Map<string, number>;
  games: GameStanding[];
  /** Watch along reactions said to the couch in the last 30 days, by person (on shows they follow openly). */
  reactions?: Map<string, number>;
  /** Episodes watched along on the couch in the last 30 days, by person (on shows they follow openly). */
  watchAlongs?: Map<string, number>;
  /** Each streaming season's first to finish, only seasons the viewer has finished (couch-hub.ts says who may be counted). */
  firstFinishes?: FirstFinish[];
}): Accolade[] {
  const { people, follows, messages, games } = opts;
  const member = new Map(people.map((p) => [p.userId, p]));
  const out: Accolade[] = [];
  /** The most anyone on the couch has, when it's at least `min`, and everyone who has it (by name): a tie names them all, when
   *  it's worth naming at all (leadWorthNaming, the couch the field). */
  const leader = (m: Map<string, number>, min: number) => {
    const on = [...m].filter(([id]) => member.has(id));
    const n = Math.max(0, ...on.map(([, x]) => x));
    if (!on.length || n < min) return null;
    const ids = on
      .filter(([, x]) => x === n)
      .map(([id]) => id)
      .sort((a, b) => member.get(a)!.name.localeCompare(member.get(b)!.name));
    if (!leadWorthNaming(ids.length, n, people.length)) return null;
    return { n, by: { who: joinNames(ids.map((id) => member.get(id)!.name)), userId: ids[0], ...(ids.length > 1 ? { tied: ids.map((id) => member.get(id)!) } : {}) } };
  };

  const board = (m: Map<string, number>) => [...m].filter(([id, n]) => member.has(id) && n > 0).map(([id, n]) => ({ ...member.get(id)!, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  const shows = new Map<string, Set<string>>();
  const watchers = new Map<string, { name: string; who: Set<string> }>();
  for (const f of follows) {
    if (!member.has(f.userId)) continue;
    shows.set(f.userId, (shows.get(f.userId) ?? new Set()).add(f.showId));
    const w = watchers.get(f.showId) ?? { name: f.showName, who: new Set() };
    w.who.add(f.userId);
    watchers.set(f.showId, w);
  }
  const lists = new Map([...shows].map(([id, s]) => [id, s.size]));
  const most = leader(lists, 2);
  if (most) {
    // Nobody else watching is one person's to say.
    const alone = most.by.tied ? 0 : [...shows.get(most.by.userId)!].filter((s) => watchers.get(s)!.who.size === 1).length;
    out.push({ key: "shows", stat: "Most shows on their list", ...most.by, line: `${most.n} shows${alone ? ` · ${alone} nobody else watches` : ""}`, n: most.n, rest: alone ? `${alone} nobody else watches` : undefined, board: board(lists) });
  }

  const called = new Map<string, number>();
  for (const g of games) for (const r of g.rows) if (r.userId && r.called) called.set(r.userId, (called.get(r.userId) ?? 0) + r.called);
  const caller = leader(called, 1);
  if (caller) out.push({ key: "called", stat: "Most predictions right", ...caller.by, line: `${caller.n} ${caller.n === 1 ? "prediction" : "predictions"} right`, n: caller.n, board: board(called) });

  // (Never how many, nor anybody's number behind it: a number that grows says more has been said, and some of it may be past the reader.)
  const talker = leader(messages, 3);
  if (talker) out.push({ key: "chat", stat: "Says the most", ...talker.by, line: "On the couch, this month" });

  const reactor = leader(opts.reactions ?? new Map(), 5);
  if (reactor) out.push({ key: "reactions", stat: "Most reactions this month", ...reactor.by, line: "In its watch alongs" });
  const along = leader(opts.watchAlongs ?? new Map(), 2);
  if (along) out.push({ key: "watch-alongs", stat: "Most watch alongs", ...along.by, line: `${along.n} this month`, n: along.n, rest: "this month", board: board(opts.watchAlongs!) });

  // The longest run going now, each person's best: one of you, or the two on it (it said one had it alone while another was level).
  const runs = new Map<string, number>();
  const runOn = new Map<string, string>();
  for (const g of games)
    if (!g.ended && g.through > 0)
      for (const r of g.rows)
        if (r.userId && member.has(r.userId) && (r.streak ?? 0) > (runs.get(r.userId) ?? 0)) {
          runs.set(r.userId, r.streak!);
          runOn.set(r.userId, g.label);
        }
  const going = board(runs);
  const best = going.filter((r) => r.n === going[0]?.n);
  if (best.length && best.length < 3 && best[0].n > 1) {
    const { n, userId } = best[0];
    const label = runOn.get(userId)!;
    out.push({ key: "streak", stat: "On a streak", who: joinNames(best.map((r) => r.name)), userId, ...(best.length > 1 ? { tied: best.map(({ userId: id, name }) => ({ userId: id, name })) } : {}), line: `${n} in a row · ${label} Survival Pool`, n, rest: `in a row, picking who stays on ${label}`, board: going });
  }

  // The longest there's been, where it isn't the one that's going now (it was a record on the trophy shelf).
  const longest = new Map<string, number>();
  const longestOn = new Map<string, string>();
  for (const g of games)
    if (g.through > 0)
      for (const r of g.rows)
        if (r.userId && member.has(r.userId) && (r.best ?? 0) > (longest.get(r.userId) ?? 0)) {
          longest.set(r.userId, r.best!);
          longestOn.set(r.userId, g.label);
        }
  const ever = board(longest);
  const far = ever.filter((r) => r.n === ever[0]?.n);
  if (far.length && far.length < 3 && far[0].n > 1 && far[0].n > (going[0]?.n ?? 0)) {
    const { n, userId } = far[0];
    const label = longestOn.get(userId)!;
    out.push({ key: "longest", stat: "Longest run of right picks", who: joinNames(far.map((r) => r.name)), userId, ...(far.length > 1 ? { tied: far.map(({ userId: id, name }) => ({ userId: id, name })) } : {}), line: `${n} in a row · ${label}`, n, rest: `right in a row on ${label}, the longest run yet`, board: ever });
  }

  // The mock's "First to finish · jordan · Severance, in 4 days": the newest first finish.
  const first = (opts.firstFinishes ?? []).filter((f) => member.has(f.userId)).sort((a, b) => b.at - a.at)[0];
  if (first) {
    const days = first.dropAt != null ? Math.max(1, Math.round((first.at - first.dropAt) / DAY_MS)) : null;
    out.push({
      key: "first-finish",
      stat: "First to finish",
      who: member.get(first.userId)!.name,
      userId: first.userId,
      line: days == null ? first.showName : `${first.showName}, in ${days === 1 ? "a day" : `${days} days`}`,
    });
  }
  // A show's, not a person's: after them.
  const watched = [...watchers].sort((a, b) => b[1].who.size - a[1].who.size)[0];
  if (watched && watched[1].who.size >= 2) out.push({ key: "watched", stat: "Most-watched show", who: watched[1].name, userId: null, line: `${watched[1].who.size} of ${people.length} watch it`, n: watched[1].who.size, rest: `of ${people.length} of you` });
  return out;
}
