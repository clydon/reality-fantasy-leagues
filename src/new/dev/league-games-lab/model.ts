// The league Games tab's round (docs/design-round/league-games-spec.md): what the tab is given, and every number on it worked out from that.
// Plain data in the shapes the server would answer; the spec says which read gives each. Pure: no React, no clock of its own.

/** A team of the league, as the league's list has it. */
export interface Team {
  id: string;
  abbr: string;
  short: string;
  color: string | null;
}

/** Somebody on the couch who's played here. You're first in every list. */
export interface Person {
  id: string;
  name: string;
  face: string;
  colour: string;
  you?: true;
  /** The team they follow here, if they do. */
  team?: string | null;
}

/** The league's own turn: a week of football, a night of anything played daily. */
export interface Round {
  key: string;
  /** "Week 15", "Wed, Dec 23". */
  label: string;
  /** What a friend calls it now: "Last week", "This week", "Last night". Its label where they'd say no more than that. */
  said: string;
  /** For a graph's foot: "15". */
  short: string;
}

/** A real game: its teams, its time, how it ended, and the line it closed at. */
export interface RealGame {
  id: string;
  round: string;
  at: string;
  away: string;
  home: string;
  /** Points, once it's final. */
  score: [number, number] | null;
  /** Who was favored, and by how many; null for even or none. */
  fav: { team: string; by: number } | null;
  net?: string | null;
}

/** What somebody said about who wins one real game: one a game, however many of our games asked it (the week's own picks count over any other). */
export interface Pick {
  who: string;
  game: string;
  side: string;
}

/** One of our games here that isn't who wins: Squares on a night, a one-week draft, a drafted season. */
export interface Playing {
  id: string;
  /** Its picture (gallery-bold/icons.tsx). */
  icon: string;
  name: string;
  length: "night" | "week" | "season";
  /** The real game it's on, for one of a night. */
  on?: string;
  /** Who's in it, by id. */
  who: string[];
  /** Where it stands for you, as a friend would say it: "You're ahead of Riley, 31 to 22". */
  says: string;
  /** Something of yours is due in it. */
  due?: string;
  /** Yours to join. */
  join?: true;
}

/** One of our games that's done: the week it was in, and how it went, in words. */
export interface Ended {
  id: string;
  icon: string;
  name: string;
  round: string;
  says: string;
}

/** A night we watch together: the watch along, and the points everybody bets as it goes. */
export interface Night {
  id: string;
  /** The game it's on. */
  game: string;
  /** What people call the day, where it has a name: "Super Bowl", "Thanksgiving". */
  occasion?: string;
  /** "8:15 PM tonight", "Sunday 6:30 PM". */
  when: string;
  state: "before" | "on" | "over";
  /** Who's said they're in, or is watching now. */
  in: string[];
  /** Everybody's points tonight, once it's on. Friends who came with the four letters are here by name. */
  points?: { who: string; name: string; n: number }[];
  /** The score at your moment, and the clock. */
  score?: [number, number];
  clock?: string;
  /** The four letters a friend types to join. */
  code?: string;
  /** One of a series, a game a night: who's won each so far (null: to come), how it stands, and who each of you took to win it. */
  series?: { won: (string | null)[]; says: string; took: { who: string; side: string }[] };
}

export interface Col {
  key: string;
  label: string;
  rounds: string[] | null;
}

export interface World {
  key: string;
  league: { id: string; name: string; sub: string; art: string; /** What its turns are. */ unit: "week" | "night"; /** The last of its season: "Week 18". */ end?: string };
  now: string;
  you: string;
  people: Person[];
  /** On the couch, and not playing here. */
  watching: Person[];
  teams: Record<string, Team>;
  rounds: Round[];
  games: RealGame[];
  picks: Pick[];
  /** The table's columns: the round that's going first, from the moment one of its games is over, then the one before, then the season (`rounds` null). */
  cols: Col[];
  /** What was counted before the games here (a daily league's earlier weeks). */
  before?: Record<string, { right: number; of: number }>;
  /** Your picks still to make: which round, and by when. */
  due: { round: string; by: string } | null;
  /** Nothing due: what's next, in words. */
  quiet?: string;
  nights: Night[];
  playing: Playing[];
  /** Our finished games, each on its week's page. */
  ended: Ended[];
  /** Scores held from you: these games' ids. */
  held: string[];
  /** Out of season: nothing can be started. */
  shut?: true;
  /** The season's last game, or its last few: a game started now is for it alone. */
  last?: true;
}

export const personOf = (w: World, id: string) => w.people.find((p) => p.id === id) ?? w.watching.find((p) => p.id === id) ?? { id, name: id, face: "robot", colour: "#6b778f" };
export const gameOf = (w: World, id: string) => w.games.find((g) => g.id === id)!;
export const begun = (w: World, g: RealGame) => Date.parse(g.at) <= Date.parse(w.now);

/** Who won: a team's id, "tie", or null while it's to come, on, or held from you. */
export function winnerOf(w: World, g: RealGame): string | "tie" | null {
  if (!g.score || !begun(w, g) || w.held.includes(g.id)) return null;
  const [a, h] = g.score;
  return a === h ? "tie" : a > h ? g.away : g.home;
}
export type Came = "right" | "wrong" | "tie" | "held" | "waiting";
export function cameOf(w: World, p: Pick): Came {
  const g = gameOf(w, p.game);
  const won = winnerOf(w, g);
  if (won === "tie") return "tie";
  if (won) return won === p.side ? "right" : "wrong";
  return begun(w, g) && w.held.includes(g.id) ? "held" : "waiting";
}

export interface Tally {
  right: number;
  /** Decided, right or wrong: a tie counts for nobody. */
  of: number;
  ties: number;
  held: number;
  /** Everything they picked, decided or not. */
  picked: number;
}
/** Somebody's count over some rounds, or the season (null). */
export function tally(w: World, who: string, rounds: string[] | null): Tally {
  const was = rounds ? undefined : w.before?.[who];
  const t: Tally = { right: was?.right ?? 0, of: was?.of ?? 0, ties: 0, held: 0, picked: 0 };
  for (const p of w.picks) {
    if (p.who !== who) continue;
    const g = gameOf(w, p.game);
    if (rounds && !rounds.includes(g.round)) continue;
    t.picked++;
    const c = cameOf(w, p);
    if (c === "right" || c === "wrong") t.of++;
    if (c === "right") t.right++;
    if (c === "tie") t.ties++;
    if (c === "held") t.held++;
  }
  return t;
}
/** Best first: the most right, then the fewest wrong, then by name; you stay where your count puts you. */
export function ranked(w: World, rounds: string[] | null): { p: Person; t: Tally }[] {
  return w.people
    .map((p) => ({ p, t: tally(w, p.id, rounds) }))
    .sort((a, b) => b.t.right - a.t.right || a.t.of - a.t.right - (b.t.of - b.t.right) || a.p.name.localeCompare(b.p.name));
}
/** The table's order: by its first column, and where two of you are level there, by the next. What's held from you counts for nobody, so it says nothing. */
export const inOrder = (w: World) =>
  w.people
    .map((p) => ({ p, ts: w.cols.map((c) => tally(w, p.id, c.rounds)) }))
    .sort((a, b) => {
      for (const [i, t] of a.ts.entries()) {
        const by = b.ts[i].right - t.right || t.of - t.right - (b.ts[i].of - b.ts[i].right);
        if (by) return by;
      }
      return a.p.name.localeCompare(b.p.name);
    })
    .map((x) => x.p);
/** Every game of a round has begun: whoever hasn't picked won't. */
export const gone = (w: World, rounds: string[]) => w.games.every((g) => !rounds.includes(g.round) || begun(w, g));
/** The most right over some rounds, for the one number that stays bright. */
export const bestOf = (w: World, rounds: string[] | null) => Math.max(0, ...w.people.map((p) => tally(w, p.id, rounds).right));

export const pickOf = (w: World, who: string, game: string) => w.picks.find((p) => p.who === who && p.game === game) ?? null;
/** A friend's pick shows once its game has started; yours always. */
export const mayShow = (w: World, p: Pick) => p.who === w.you || begun(w, gameOf(w, p.game));

/** The games of a round, as they're played; only those somebody picked, where the league has too many to list. */
export const gamesOf = (w: World, round: string, picked = false) =>
  w.games.filter((g) => g.round === round && (!picked || w.picks.some((p) => p.game === g.id))).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

export interface Pair {
  differ: RealGame[];
  same: RealGame[];
  onlyThem: RealGame[];
  onlyYou: RealGame[];
  /** How many of the games you differed on each of you won. */
  won: [you: number, them: number];
}
/** You against somebody, game by game. Before a game starts their pick isn't known, so the game isn't here. */
export function pairOf(w: World, them: string, round?: string | null): Pair {
  const out: Pair = { differ: [], same: [], onlyThem: [], onlyYou: [], won: [0, 0] };
  const games = [...w.games].filter((g) => !round || g.round === round).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  for (const g of games) {
    const [m, t] = [pickOf(w, w.you, g.id), pickOf(w, them, g.id)];
    if (!begun(w, g) || (!m && !t)) continue;
    if (m && t) {
      (m.side === t.side ? out.same : out.differ).push(g);
      if (m.side !== t.side) {
        if (cameOf(w, m) === "right") out.won[0]++;
        if (cameOf(w, t) === "right") out.won[1]++;
      }
    } else (t ? out.onlyThem : out.onlyYou).push(g);
  }
  return out;
}

/** What somebody's like as a picker: each a question somebody asks out loud, and the games behind it. */
export const SPLITS: { id: string; name: string; is: (w: World, who: string, g: RealGame, p: Pick) => boolean }[] = [
  { id: "fav", name: "Picking the favorite", is: (_w, _who, g, p) => g.fav?.team === p.side },
  { id: "dog", name: "Picking the underdog", is: (_w, _who, g, p) => !!g.fav && g.fav.team !== p.side },
  { id: "own", name: "When your team plays", is: (w, who, g) => [g.away, g.home].includes(personOf(w, who).team ?? "none") },
];
export function splitOf(w: World, who: string, id: string): { right: number; of: number } {
  const s = SPLITS.find((x) => x.id === id)!;
  let [right, of] = [0, 0];
  for (const p of w.picks) {
    if (p.who !== who) continue;
    const g = gameOf(w, p.game);
    const won = winnerOf(w, g);
    if (!won || won === "tie" || !s.is(w, who, g, p)) continue;
    of++;
    if (won === p.side) right++;
  }
  return { right, of };
}
/** Which of these is clearly ahead: enough picks each, and a lead that isn't one game's luck. Null: nobody is, so nothing's lit. */
export function aheadOf(xs: { id: string; right: number; of: number }[]): string | null {
  if (xs.length < 2 || xs.some((x) => x.of < 5)) return null;
  const [a, b] = [...xs].sort((x, y) => y.right / y.of - x.right / x.of);
  return a.right / a.of - b.right / b.of >= 0.05 ? a.id : null;
}
/** Whoever got the most right in a round: more than one where they're level, nobody where nobody got any. */
export function wonBy(w: World, round: string): Person[] {
  const xs = ranked(w, [round]);
  return xs[0]?.t.right ? xs.filter((x) => x.t.right === xs[0].t.right).map((x) => x.p) : [];
}

/** The season as a race: everybody's right picks added up, round by round, over the rounds with something decided. */
export function raceOf(w: World): { rounds: Round[]; lines: { p: Person; at: number[]; each: Tally[]; /** The round before their first picks: where their line starts. */ from: number }[] } {
  const rounds = w.rounds.filter((r) => w.people.some((p) => tally(w, p.id, [r.key]).of > 0));
  return {
    rounds,
    lines: w.people.map((p) => {
      let n = 0;
      const each = rounds.map((r) => tally(w, p.id, [r.key]));
      return { p, each, at: each.map((t) => (n += t.right)), from: Math.max(0, each.findIndex((t) => t.picked > 0) - 1) };
    }),
  };
}

export const share = (x: { right: number; of: number }) => (x.of ? Math.round((x.right / x.of) * 100) : 0);
export const listed = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** Names, you first: "You, Riley and Mo". */
export const whoWords = (w: World, ids: string[]) => listed([...ids.filter((id) => id === w.you), ...ids.filter((id) => id !== w.you)].map((id) => personOf(w, id).name));
/** You, then the others as they come: how people stand side by side, on every page. */
export const youFirst = (w: World, ids: string[]) => [...ids.filter((id) => id === w.you), ...ids.filter((id) => id !== w.you)];

const at = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", ...o });
export const clockOf = (iso: string) => at(iso, { hour: "numeric", minute: "2-digit" });
export const dayOf = (iso: string) => at(iso, { weekday: "long", month: "short", day: "numeric" });
export const shortDay = (iso: string) => at(iso, { weekday: "short" });
/** When a game is, in one word for a tab or a head: "Tonight", "Today", "Tomorrow", "Thursday". */
export function whenWord(iso: string, now: string) {
  const days = Math.round((Date.parse(dayKey(iso)) - Date.parse(dayKey(now))) / 86400000);
  return days === 0 ? (Number(at(iso, { hour: "numeric", hourCycle: "h23" })) >= 17 ? "Tonight" : "Today") : days === 1 ? "Tomorrow" : at(iso, { weekday: "long" });
}
export const dayKey = (iso: string) => at(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
