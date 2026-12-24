// The couch's standings across every game it plays (docs/PLAN-new-design.md step 8; the mock's couchpages.js and
// hubplus.js): power rankings, head to head, the trophy shelf and its records, and your own numbers. Built from each
// game's table as the viewer may see it (couch-hub.ts reads them at the viewer's mark on each season, guard.ts), so a
// place here is never past where they are. Pure, for the tests.
//
// Power rankings are Couch points since 2026-10-31 (the user): how much each person joins in on the couch (COUCH_POINTS,
// counted by couch-points.ts), not where they placed, which had everyone tied. Head to head, the trophy shelf and your best
// show stay the games' results: each game a person plays is worth points by where they placed in it, normalised to how many
// played (placePoints), so a Survival Pool and an Outlast weigh the same. A game counts once an episode of it has scored as far
// as you've seen; a running game counts where it stands, a finished one where it ended.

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
}

export interface GameStanding {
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
  /** Step R1: a pool (a pick each episode, the spec's get.by): its table ranks by streak or who's standing, not by points, so its
   *  plaque gives no margin. */
  pool?: boolean;
  /** The table now (at your mark). */
  rows: StandingRow[];
  /** The table one episode earlier, for who moved; null when there wasn't one. */
  before: StandingRow[] | null;
  /** Step A11 part 3: a co-op game (the couch together against the show, its lives everyone's): its result, won or lost by all
   *  (null while it plays), and its lives left of how many. Everyone shares one place in it, so it isn't a finish against each
   *  other: power rankings, head to head, titles and finishes leave it out; the trophy shelf keeps it, everyone winning it or
   *  nobody. What it shows is U1's (A11 part 3's Noticed). */
  coop?: { result: "won" | "lost" | null; lives: number; of: number } | null;
  /** Step A11 part 4: a head-to-head game: its places are its playoffs' and its record's, not its points, so its plaque gives no
   *  margin in points (`by`); its winner is the playoffs' champion (first in its table). */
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
  /** Step A11 part 5: a game played in teams of players: its places are its teams' (every member shares their team's), so its plaque
   *  gives no margin in anyone's own points; its winners are the winning team's members, each credited. */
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

export interface HeadToHead {
  userId: string;
  name: string;
  /** Games you both play, and how often you finished above them, below them, level. */
  games: number;
  won: number;
  lost: number;
  tied: number;
}

export interface Rankings {
  /** Couch points this calendar year; null until the couch has done something before it (till then it's all time again). */
  year: RankRow[] | null;
  all: RankRow[];
  /** Head to head stays the games' results. */
  h2h: HeadToHead[];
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
 * Power rankings for `me`: Couch points all time, and this calendar year once the couch has done something before it; null for
 * a couch of nobody. `counts`: what everyone did (couch-points.ts); `weekInYear`: the last seven days are all this year (so a
 * week ago is in the year's table too, and it can say who moved). Head to head from the games everyone has played.
 */
export function rankingsOf(games: GameStanding[], people: Person[], me: string, counts: PointCount[], weekInYear: boolean): Rankings | null {
  if (!people.length) return null;
  const before = counts.some((c) => c.all > c.year);
  return {
    year: before ? table(counts, people, (c) => c.year, weekInYear).map((r) => (weekInYear ? r : { ...r, week: 0 })) : null,
    all: table(counts, people, (c) => c.all, true),
    h2h: headToHead(games, people, me),
  };
}

/** `me` against everyone else on the couch: every game you've both played against each other, how often you finished above. */
export function headToHead(games: GameStanding[], people: Person[], me: string): HeadToHead[] {
  const all = games.filter(versus);
  return people
    .filter((p) => p.userId !== me)
    .map((p) => {
      const out = { userId: p.userId, name: p.name, games: 0, won: 0, lost: 0, tied: 0 };
      for (const g of all) {
        const mine = g.rows.find((r) => r.userId === me);
        const theirs = g.rows.find((r) => r.userId === p.userId);
        // Two on one team (step A10 part 4b), or on one team of players (A11 part 5), didn't play each other.
        if (!mine || !theirs || (mine.seat && mine.seat === theirs.seat) || (mine.side && mine.side === theirs.side)) continue;
        out.games++;
        if (mine.place < theirs.place) out.won++;
        else if (mine.place > theirs.place) out.lost++;
        else out.tied++;
      }
      return out;
    })
    .filter((h) => h.games > 0)
    .sort((a, b) => b.won - b.lost - (a.won - a.lost) || b.games - a.games || a.name.localeCompare(b.name));
}

// ---------- who's won what, and the games behind it ----------

/** A game the couch played against each other, with everybody's place in it as far as you've seen: what's behind a win, a usual finish and a
 *  head to head (docs/design-round/look-couch-spec.md). A co-op game isn't one: everyone shares its place. */
export interface PlayedGame {
  leagueId: string;
  seasonId: string;
  name: string;
  /** "Survivor 50"; a game over a span says which under it. */
  label: string;
  span: string | null;
  ended: boolean;
  /** Each person's place, by their account. */
  at: Record<string, number>;
  /** Who played on whose side, where a team was more than one of them: never each other's head to head. */
  sides?: Record<string, string>;
}

/** Newest first: by year, then the season's label (Survivor 50 before Survivor 49), then the span that ended later. */
const newest = (a: GameStanding, b: GameStanding) => (b.year ?? 0) - (a.year ?? 0) || b.label.localeCompare(a.label, undefined, { numeric: true }) || (b.span?.to ?? 0) - (a.span?.to ?? 0);

export function playedOf(games: GameStanding[], people: Person[]): PlayedGame[] {
  const on = new Set(people.map((p) => p.userId));
  return [...games]
    .filter(versus)
    .sort(newest)
    .map((g) => {
      const mine = g.rows.filter((r): r is StandingRow & { userId: string } => !!r.userId && on.has(r.userId));
      const side = (r: StandingRow) => (r.side ? `side:${r.side}` : r.seat && mine.filter((x) => x.seat === r.seat).length > 1 ? `seat:${r.seat}` : null);
      const sides = Object.fromEntries(mine.flatMap((r) => ((s) => (s ? [[r.userId, s]] : []))(side(r))));
      return {
        leagueId: g.leagueId,
        seasonId: g.seasonId,
        name: g.name || g.gameName,
        label: g.label,
        span: g.span?.name ?? null,
        ended: g.ended,
        at: Object.fromEntries(mine.map((r) => [r.userId, r.place])),
        ...(Object.keys(sides).length ? { sides } : {}),
      };
    })
    .filter((g) => Object.keys(g.at).length > 0);
}

/** Somebody's finished games: how many they won, of how many they played, and where they come. */
export interface WinRow extends Person {
  /** 1 for whoever has won most; level on wins, level on the place. */
  place: number;
  won: number;
  of: number;
  /** The place they come in at least half their games: what "usually" may say (an average called somebody with four wins in five "usually 2nd").
   *  Null when no place is; then it's their average, said as one. */
  usual: number | null;
  best: number | null;
  worst: number | null;
  /** Where they finish on average, for whoever has no usual place. */
  average: number | null;
}

/** Everybody by finished games won: level on wins, the better finishes on average first, then by name; whoever has finished none last. Empty until one
 *  has ended. */
export function winsOf(played: PlayedGame[], people: Person[]): WinRow[] {
  const over = played.filter((g) => g.ended);
  if (!over.length) return [];
  const rows = people.map((p) => {
    const places = over.flatMap((g) => g.at[p.userId] ?? []);
    const many = (n: number) => places.filter((x) => x === n).length;
    const most = [...new Set(places)].sort((a, b) => many(b) - many(a) || a - b)[0];
    const average = places.length ? places.reduce((a, b) => a + b, 0) / places.length : null;
    const row = { userId: p.userId, name: p.name, average, won: many(1), of: places.length, usual: places.length && many(most) * 2 >= places.length ? most : null, best: places.length ? Math.min(...places) : null, worst: places.length ? Math.max(...places) : null };
    return { row, average: average ?? Infinity };
  });
  const order = rows.sort((a, b) => b.row.won - a.row.won || a.average - b.average || a.row.name.localeCompare(b.row.name)).map((r) => r.row);
  return order.map((r) => ({ ...r, place: order.findIndex((x) => x.won === r.won) + 1 }));
}

/** You against somebody in the games that are over: finished higher, lower, level; `going`: the ones you're still in together, which nobody has won. */
export interface Against extends Person {
  games: number;
  won: number;
  lost: number;
  tied: number;
  going: number;
}

/**
 * `me` against everyone they've played, by finished games: a game still going is counted beside the score, never in it ("beat" and "finished" were said of
 * games half way through). Best record first. Before any of them has ended, how it stands so far (`soFar`), so the page isn't empty all season.
 */
export function againstEach(played: PlayedGame[], people: Person[], me: string): { rows: Against[]; soFar: boolean } {
  const between = people.filter((p) => p.userId !== me).map((p) => ({ p, all: gamesBetween(played, me, p.userId) }));
  const soFar = !between.some((x) => x.all.some((g) => g.game.ended));
  const rows = between.flatMap(({ p, all }) => {
    const counted = all.filter((g) => soFar || g.game.ended);
    if (!all.length) return [];
    return [{ userId: p.userId, name: p.name, games: counted.length, won: counted.filter((g) => g.mine < g.theirs).length, lost: counted.filter((g) => g.mine > g.theirs).length, tied: counted.filter((g) => g.mine === g.theirs).length, going: soFar ? 0 : all.length - counted.length }];
  });
  return { soFar, rows: rows.sort((a, b) => Number(b.games > 0) - Number(a.games > 0) || b.won - b.lost - (a.won - a.lost) || b.games - a.games || a.name.localeCompare(b.name)) };
}

/** What a head to head comes to, in a sentence and a line. "The most" is only ever said of one or two: where more are level on it, how many of them you're
 *  ahead of says it instead ("You beat Maximilian the most" stood over three people at 4 to 1). */
export function againstSaid({ rows, soFar }: { rows: Against[]; soFar: boolean }): { head: string; line: string } {
  const counted = rows.filter((r) => r.games > 0);
  if (!counted.length) return { head: "Nobody to beat yet", line: "Finish a game with somebody and it’s counted here." };
  const times = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;
  const two = (xs: Against[]) => (xs.length < 3 ? xs.map((r) => r.name).join(" and ") : null);
  const ahead = counted.filter((r) => r.won > r.lost);
  const behind = counted.filter((r) => r.lost > r.won);
  const none = "Nothing in it so far";
  if (soFar) {
    const line = "Nothing’s finished yet.";
    if (!ahead.length) return { head: behind.length === 1 ? `${behind[0].name} is ahead of you` : behind.length ? "You’re behind so far" : none, line };
    const all = ahead.length === counted.length;
    return { head: ahead.length < 3 && !(all && ahead.length > 1) ? `You’re ahead of ${two(ahead)}` : all ? "You’re ahead of everybody" : `You’re ahead of ${ahead.length} of ${counted.length}`, line: behind.length === 1 ? `${behind[0].name} is ahead of you. ${line}` : line };
  }
  if (counted.length === 1) {
    const [r] = counted;
    const of = `of the ${r.games} ${r.games === 1 ? "game" : "games"} you’ve both finished`;
    if (r.won === r.lost) return { head: `You and ${r.name} are level`, line: r.won ? `Ahead ${times(r.won)} each, ${of}.` : "You’ve finished level every time." };
    return r.won > r.lost ? { head: `You’re beating ${r.name}`, line: `Ahead in ${r.won} ${of}.` } : { head: `${r.name} is beating you`, line: `Ahead in ${r.lost} ${of}.` };
  }
  if (!ahead.length && !behind.length) return { head: none, line: "As many games won as lost, against everybody." };
  const won = Math.max(...counted.map((r) => r.won));
  const lost = Math.max(...counted.map((r) => r.lost));
  const beaten = counted.filter((r) => r.won === won && r.won > r.lost);
  const beats = counted.filter((r) => r.lost === lost && r.lost > r.won);
  const verb = beats.length > 1 ? "beat" : "beats";
  // Beat you at what, and how often: "in 4 of 5 games", where that's the same for whoever's named.
  const often = beats.length && beats.every((r) => r.games === beats[0].games) ? `in ${lost} of ${beats[0].games} ${beats[0].games === 1 ? "game" : "games"}` : `in ${lost} ${lost === 1 ? "game" : "games"}`;
  // Who gets the better of you, in the line under how you do: one or two by name.
  const sum = (of: (r: Against) => number) => counted.reduce((n, r) => n + of(r), 0);
  const total = ` Against everybody, ${sum((r) => r.won)}–${sum((r) => r.lost)}.`;
  const theirs = beats.length && two(beats) ? `${two(beats)} ${verb} you the most, ${often}.` : behind.length ? `${behind.length} of them are ahead of you.` : "Nobody beats you more than you beat them.";
  if (beaten.length && won >= lost) return { head: two(beaten) ? `You beat ${two(beaten)} the most` : `You’re ahead of ${ahead.length} of ${counted.length}`, line: theirs + total };
  if (beats.length && two(beats)) return { head: `${two(beats)} ${verb} you the most`, line: `${often.replace(/^i/, "I")}.${total}` };
  return { head: `You’re ahead of ${ahead.length} of ${counted.length}`, line: theirs + total };
}

/** The games two people both played against each other, newest first: how each finished. What a head to head's numbers are made of. */
export function gamesBetween(played: PlayedGame[], me: string, them: string): { game: PlayedGame; mine: number; theirs: number }[] {
  return played.flatMap((g) => (g.at[me] && g.at[them] && !(g.sides?.[me] && g.sides[me] === g.sides[them]) ? [{ game: g, mine: g.at[me], theirs: g.at[them] }] : []));
}

// ---------- the trophy shelf ----------

export interface Plaque {
  leagueId: string;
  seasonId: string;
  label: string;
  /** A game over a span: which ("Games 4–6"), under the season's label. */
  span: string | null;
  /** Its own name ("Couch Cup": one name a game); `gameName` is its kind's, for matching runs. */
  name: string;
  gameName: string;
  artUrl: string | null;
  /** Your place, when you played it. */
  you: { place: number; rank: string } | null;
  /** Who won it (a tie: everyone sharing first), and by how much when one did on points. */
  winners: { userId: string | null; name: string }[];
  by: number | null;
  /** That margin is in points (never a bank's or a portfolio's). */
  inPoints?: boolean;
  /** The winner also won this show's previous season of this game on the couch. */
  ranItBack: boolean;
  /** Step A11 part 3: a co-op game's result (everyone its winners when it was won, nobody when it was lost; null when it ended
   *  undecided: archived while it played, or its last night still to settle), absent otherwise. Its `you` is the shared place. */
  coop?: { result: "won" | "lost" | null };
}

export interface CouchRecord {
  key: "titles" | "ranItBack" | "streak" | "average";
  title: string;
  line: string;
  /** The game it was in, where it's one game's ("Couch Cup" won two seasons running). */
  game?: string;
  who: Person;
}

export interface TrophyShelf {
  /** Your titles, the seasons you've played on the couch (finished or not), and how you usually finish. */
  titles: number;
  seasons: number;
  average: number | null;
  /** Who holds the most titles, when it isn't only you. */
  leader: { who: Person; titles: number } | null;
  plaques: Plaque[];
  records: CouchRecord[];
}

const pointsGame = (g: GameStanding) => !g.pool;

/** `x` came before `g` on the couch: an earlier season of the show, or an earlier span of the same season. */
const earlier = (x: GameStanding, g: GameStanding) =>
  x.seasonId !== g.seasonId
    ? (x.year ?? 0) <= (g.year ?? 0) && x.label.localeCompare(g.label, undefined, { numeric: true }) < 0
    : !!x.span && !!g.span && x.span.to < g.span.from;

/** The trophy shelf, or null until a season the couch played has ended (as far as you've seen). */
export function trophiesOf(games: GameStanding[], people: Person[], me: string): TrophyShelf | null {
  const ended = games.filter((g) => g.ended && counts(g));
  if (!ended.length) return null;
  const member = new Map(people.map((p) => [p.userId, p]));
  const order = [...ended].sort(newest);
  // Step A11 part 3: a co-op game's winners are everyone when it was won, nobody when it was lost.
  const winnersOf = (g: GameStanding) => (g.coop ? (g.coop.result === "won" ? g.rows : []) : g.rows.filter((r) => r.place === 1));
  const plaques: Plaque[] = order.map((g) => {
    const top = winnersOf(g);
    // One winner: one team, though two people sharing it are a row each (step A10 part 4b).
    const one = fieldOf(top) === 1;
    const second = g.rows.find((r) => r.place === 2);
    // The same game's previous run on the couch (the show's previous season, or this season's previous span), if it had ended too.
    // Step A11 part 3: never a co-op game (its winners are everyone, not someone who beat the couch).
    const prev = order.filter((x) => x.showId === g.showId && x.gameType === g.gameType && x.leagueId !== g.leagueId && !x.coop && earlier(x, g))[0];
    const prevWinners = prev ? new Set(winnersOf(prev).map((r) => r.userId).filter(Boolean)) : new Set();
    const mine = g.rows.find((r) => r.userId === me);
    return {
      leagueId: g.leagueId,
      seasonId: g.seasonId,
      label: g.label,
      span: g.span?.name ?? null,
      name: g.name,
      gameName: g.gameName,
      artUrl: g.artUrl,
      you: mine ? { place: mine.place, rank: mine.rank } : null,
      winners: top.map((r) => ({ userId: r.userId, name: r.userId ? (member.get(r.userId)?.name ?? r.name) : r.name })),
      by: one && second && pointsGame(g) && !g.coop && !g.matchups && !g.teams ? Math.round((top[0].total - second.total) * 10) / 10 : null,
      ranItBack: one && !g.coop && top.some((r) => !!r.userId && prevWinners.has(r.userId)),
      ...((g.lead?.unit ?? "points") === "points" ? { inPoints: true } : {}),
      ...(g.coop ? { coop: { result: g.coop.result } } : {}),
    };
  });

  // Titles and finishes are against each other: a co-op game's (step A11 part 3) is the couch's, not anyone's over the rest.
  const titles = new Map<string, number>();
  for (const g of ended.filter((x) => !x.coop)) for (const r of winnersOf(g)) if (r.userId && member.has(r.userId)) titles.set(r.userId, (titles.get(r.userId) ?? 0) + 1);
  const finishes = new Map<string, number[]>();
  for (const g of ended.filter((x) => !x.coop)) for (const r of g.rows) if (r.userId && member.has(r.userId)) finishes.set(r.userId, [...(finishes.get(r.userId) ?? []), r.place]);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const mostTitles = [...titles].sort((a, b) => b[1] - a[1])[0];

  const records: CouchRecord[] = [];
  if (mostTitles) records.push({ key: "titles", title: "Most titles", line: `${mostTitles[1]} ${mostTitles[1] === 1 ? "title" : "titles"}`, who: member.get(mostTitles[0])! });
  const back = plaques.find((p) => p.ranItBack);
  if (back) {
    const standing = new Map(ended.map((g) => [g.leagueId, g]));
    const before = (p: Plaque, userId: string | null) => p.leagueId !== back.leagueId && !p.coop && p.gameName === back.gameName && p.winners.some((w) => w.userId === userId) && earlier(standing.get(p.leagueId)!, standing.get(back.leagueId)!);
    // Of a shared team that won, whichever of them won it before too.
    const winner = back.winners.find((w) => plaques.some((p) => before(p, w.userId))) ?? back.winners[0];
    const prev = plaques.find((p) => before(p, winner.userId));
    // "Survivor 49 and 50"; two spans of one season, "Survivor 51 · Episodes 6–7 and Episodes 8–9".
    const line = !prev ? back.label : prev.seasonId === back.seasonId ? `${back.label} · ${prev.span} and ${back.span}` : `${prev.label} and ${back.label.replace(/^.*?(\d+)$/, "$1")}`;
    records.push({ key: "ranItBack", title: "Won it again", line, game: back.name || back.gameName, who: member.get(winner.userId!)! });
  }
  let streak: { who: string; n: number; label: string } | null = null;
  for (const g of games.filter(counts)) for (const r of g.rows) if (r.userId && member.has(r.userId) && (r.best ?? 0) > (streak?.n ?? 1)) streak = { who: r.userId, n: r.best!, label: g.label };
  if (streak) records.push({ key: "streak", title: "Longest run of right picks", line: `${streak.n} in a row · ${streak.label}`, who: member.get(streak.who)! });
  const steady = [...finishes].filter(([, xs]) => xs.length >= 2).sort((a, b) => avg(a[1]) - avg(b[1]))[0];
  if (steady) records.push({ key: "average", title: "Best average finish", line: `${Math.round(avg(steady[1]) * 10) / 10} across ${steady[1].length} games`, who: member.get(steady[0])! });

  const mine = finishes.get(me) ?? [];
  return {
    titles: titles.get(me) ?? 0,
    seasons: seasonsOf(games, me),
    average: mine.length ? Math.round(avg(mine)) : null,
    leader: mostTitles && (mostTitles[0] !== me || [...titles.values()].filter((n) => n === mostTitles[1]).length > 1) ? { who: member.get(mostTitles[0])!, titles: mostTitles[1] } : null,
    plaques,
    records,
  };
}

// ---------- your numbers (the profile) ----------

export interface YourNumbers {
  titles: number;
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
  /** Your best finish in a season that's over, and its game (the profile's row opens it). */
  bestFinish: { rank: string; label: string; /** Its own name (one name a game). */ name: string; gameName: string; seasonId: string; leagueId: string } | null;
}

export function yourNumbers(games: GameStanding[], rankings: Rankings | null, trophies: TrophyShelf | null, me: string): YourNumbers {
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
  const finishes = games.filter((g) => g.ended && versus(g)).flatMap((g) => g.rows.filter((r) => r.userId === me).map((r) => ({ r, g })));
  const top = finishes.sort((a, b) => a.r.place - b.r.place)[0];
  const row = (rankings?.year ?? rankings?.all)?.find((r) => r.userId === me);
  return {
    titles: trophies?.titles ?? 0,
    points: row?.total ?? 0,
    place: row ? row.rank : null,
    thisYear: !!rankings?.year,
    seasons: seasonsOf(games, me),
    bestShow: best ? { showId: best.g.showId, name: best.g.showName, seasonId: best.g.seasonId, artUrl: best.g.artUrl } : null,
    called: games.reduce((n, g) => n + (g.rows.find((r) => r.userId === me)?.called ?? 0), 0),
    bestFinish: top ? { rank: top.r.rank.replace(/^T/, ""), label: top.g.label, name: top.g.name, gameName: top.g.gameName, seasonId: top.g.seasonId, leagueId: top.g.leagueId } : null,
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
