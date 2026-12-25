// Who's won our games, and where everybody came in every one (docs/design-round/whos-won.md): the one rule for what a win is, and the one set of sums for
// every screen that says how many somebody has won (Who's won, your record, Who joins in, the couch's own sheet, a season's Games tab). It's made from each
// game's table as whoever's reading may see it (server/couch-hub.ts; season-games.ts for somebody on no couch), so nothing here is past where they are.
//
//   A win          a finished game that ran longer than one episode or one week, to whoever came first in it.
//   Shared         a win for each of them, and said to be shared; a team's is each of its people's.
//   One at a time  a game over in one episode or one week is never among those: a season's are one row, with a count of their own. A couch that has
//                  finished nothing else counts them.
//   Together       a game everybody plays against the show is nobody's win over the rest.
//   Nobody         a game nobody scored in is nobody's.
//   Gone           somebody who's left, and a computer player, keep what they won, by name, so the games still add up. So does somebody who's only in a
//                  game with you and not on the couch ("Just this game": docs/PLAN-ways-in.md): there in that game, and nowhere else.
//   Over           only once it is for whoever's reading: while it's on for them, or waits on somebody who can still move it, nobody has won it.
//
// Pure, for tests/whos-won.test.js. The sentences are whos-won-words.ts's.

/** Somebody with a place in a game. A column is only for somebody on the couch: `gone` is everybody else (`guest`: only in a game with them, as themselves). */
export interface WonPerson {
  /** Their account; for a computer player or somebody who's left, a key of this read's own. */
  id: string;
  name: string;
  gone?: "bot" | "left" | "guest";
}

/** Where games stand together in the table: a show's season, or a sport's league for a year. */
export interface WonBand {
  id: string;
  name: string;
  art: string | null;
  /** Its wide picture, for its own page. */
  wide?: string | null;
  /** A sport's league ("football/nfl"). */
  league?: string;
}

export interface WonGame {
  id: string;
  seasonId: string;
  band: string;
  name: string;
  /** What it was on, where its band doesn't say ("Episodes 4–6", "Every Eagles game"). */
  on?: string;
  /** Everybody's place, in `people`'s order; null: they weren't in it. */
  at: (number | null)[];
  /** Who was on one side (a couch team, a seat two share), in `people`'s order: level with each other, and never against each other. */
  side?: (number | null)[];
  /** When it ended. Absent: it's still on for whoever's reading, and `at` is how it stands. */
  ended?: string;
  /** How far it's counted, by its episode's name ("Episode 9"). */
  through: string;
  /** How it was won, after who won it ("by 4 points", "level on 52 points"). */
  how?: string;
  /** Everybody against the show: what came of it. */
  together?: "won" | "lost" | "open";
  /** Nobody has scored in it. */
  nobody?: true;
  /** Whoever won it had won the one before it too. */
  twice?: true;
}

/** A band's games of one episode or one week, as the one thing they are. */
export interface WonRun {
  id: string;
  band: string;
  name: string;
  /** What each of them is, one and many: "week", "episode", or "game" where there were more games than weeks. */
  part: [string, string];
  /** How many of them each was in, in `people`'s order. */
  played: number[];
  /** Each, the first first: what kind it was, when ("Week 3"), and who won it, in `people`'s numbers (several who shared it; nobody, none). */
  games: { id: string; seasonId: string; name: string; when: string; who: number[]; ended: string }[];
}

export interface Won {
  people: WonPerson[];
  bands: WonBand[];
  /** Finished, the newest first. */
  games: WonGame[];
  runs: WonRun[];
  /** Still on, for whoever's reading: how each stands where they are. */
  on: WonGame[];
}

// ---------- made from games as they're read ----------

export interface WonRowIn {
  userId: string | null;
  name: string;
  place: number;
  bot?: boolean;
  /** Out of the game, their seat going by the name they played under. */
  left?: boolean;
  seat?: string;
  side?: string;
  /** Something of theirs has counted in it: points, a win, an episode won. */
  scored: boolean;
}

export interface WonIn {
  id: string;
  seasonId: string;
  name: string;
  /** What kind of game it is, by its name (spans.ts kindOf): what a season's one-week games are called, where they're all one kind. */
  kind: string;
  on: string | null;
  band: WonBand;
  rows: WonRowIn[];
  over: boolean;
  /** The one episode, week or game it was on, by its name ("Episode 4", "Week 3", "Cowboys at Eagles"); null: it ran longer. */
  one: string | null;
  /** Its episode's word, one and many ("week", "weeks"). */
  part: [string, string];
  through: string;
  /** When it ended (ms). */
  at: number;
  how: string | null;
  coop: "won" | "lost" | "open" | null;
  twice?: boolean;
}

/** Everybody level and nothing counted: nobody has won it, or leads it. */
export const nobodyScored = (rows: { place: number; scored: boolean }[]): boolean => rows.every((r) => r.place === 1 && !r.scored);

const iso = (ms: number) => new Date(ms).toISOString();
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** The page's one read: every game with a place in it, `people` the couch's (their names as the couch has them). */
export function wonOf(games: WonIn[], people: { userId: string; name: string }[]): Won {
  const member = new Map(people.map((p) => [p.userId, p.name]));
  const ids = new Map<string, number>();
  const who: WonPerson[] = [];
  const of = (r: WonRowIn): number => {
    const here = r.userId !== null && member.has(r.userId);
    const guest = !here && r.userId !== null && !r.bot && !r.left;
    // Ada the computer player is one Ada, whichever games she was in; so is somebody who's left.
    const id = here || guest ? (r.userId as string) : `${r.bot ? "bot" : "left"}:${r.name}`;
    const at = ids.get(id);
    if (at !== undefined) return at;
    ids.set(id, who.length);
    who.push({ id, name: here ? member.get(id)! : r.name, ...(here ? {} : { gone: r.bot ? ("bot" as const) : guest ? ("guest" as const) : ("left" as const) }) });
    return who.length - 1;
  };
  const byDay = [...games].sort((a, b) => b.at - a.at || b.rows.length - a.rows.length || a.name.localeCompare(b.name));
  // The couch's people first, so nobody who's gone stands before them.
  for (const g of byDay) for (const r of g.rows) if (r.userId !== null && member.has(r.userId)) of(r);
  const made = byDay.map((g) => {
    const rows = g.rows.map((r) => ({ i: of(r), r }));
    return { g, rows, places: new Map(rows.map(({ i, r }) => [i, r.place])), none: !g.coop && nobodyScored(g.rows) };
  });
  const each = <T>(f: (i: number) => T) => who.map((_, i) => f(i));
  const gameOf = ({ g, rows, places, none }: (typeof made)[number]): WonGame => {
    const sides = new Map<string, number[]>();
    for (const { i, r } of rows) {
      const k = r.side ? `side:${r.side}` : r.seat ? `seat:${r.seat}` : null;
      if (k) sides.set(k, [...(sides.get(k) ?? []), i]);
    }
    const teams = [...sides.values()].filter((xs) => xs.length > 1);
    return {
      id: g.id,
      seasonId: g.seasonId,
      band: g.band.id,
      name: g.name,
      ...(g.on ? { on: g.on } : {}),
      at: each((i) => places.get(i) ?? null),
      ...(teams.length ? { side: each((i) => ((t) => (t < 0 ? null : t))(teams.findIndex((xs) => xs.includes(i)))) } : {}),
      ...(g.over ? { ended: iso(g.at) } : {}),
      through: g.through,
      ...(g.how ? { how: g.how } : {}),
      ...(g.coop ? { together: g.coop } : {}),
      ...(none ? { nobody: true as const } : {}),
      ...(g.twice && g.over ? { twice: true as const } : {}),
    };
  };
  const long = made.filter((x) => x.g.one === null);
  const short = made.filter((x) => x.g.one !== null && x.g.over);
  const runs = [...new Set(short.map((x) => x.g.band.id))].map((band): WonRun => {
    const all = short.filter((x) => x.g.band.id === band).reverse();
    const kinds = [...new Set(all.map((x) => x.g.kind))];
    // A game a week is so many weeks; two in one of them, or each on a different team's season, is so many games.
    const weekly = new Set(all.map((x) => x.g.one)).size === all.length && new Set(all.map((x) => x.g.seasonId)).size === 1;
    const part = all[0].g.part;
    return {
      id: `run:${band}`,
      band,
      name: kinds.length === 1 ? kinds[0] : weekly || !all[0].g.band.league ? `One-${part[0]} games` : "Single games",
      part: weekly ? part : ["game", "games"],
      played: each((i) => all.filter((x) => x.places.has(i)).length),
      games: all.map((x) => ({
        id: x.g.id,
        seasonId: x.g.seasonId,
        name: x.g.kind,
        when: cap(x.g.one!),
        who: x.g.coop || x.none ? [] : [...x.places].flatMap(([i, p]) => (p === 1 ? [i] : [])),
        ended: iso(x.g.at),
      })),
    };
  });
  const shown = [...long, ...short];
  const bands = [...new Map([...shown].sort((a, b) => Number(b.g.over) - Number(a.g.over) || b.g.at - a.g.at).map((x) => [x.g.band.id, x.g.band])).values()];
  return { people: who, bands, games: long.filter((x) => x.g.over).map(gameOf), runs, on: long.filter((x) => !x.g.over).map(gameOf) };
}

// ---------- the rule ----------

/** Whoever won a game, or leads one that's on, in `people`'s numbers: none where nobody has, or everybody played it together. */
export const winnersOf = (g: WonGame): number[] => (g.nobody || g.together ? [] : g.at.flatMap((p, i) => (p === 1 ? [i] : [])));
const sideOf = (g: WonGame, i: number) => g.side?.[i] ?? null;
/** Two of them level at a place (never two on one team). */
export const tiedIn = (g: WonGame, i: number): boolean => g.at[i] !== null && g.at.some((p, j) => j !== i && p === g.at[i] && (sideOf(g, i) === null || sideOf(g, i) !== sideOf(g, j)));
/** Won by more than one of them, on different sides. */
export const sharedIn = (g: WonGame): boolean => ((w) => w.length > 1 && tiedIn(g, w[0]))(winnersOf(g));
/** How many were in it, a team for one. */
export const fieldIn = (g: WonGame): number => new Set(g.at.flatMap((p, i) => (p === null ? [] : [sideOf(g, i) === null ? `p${i}` : `s${sideOf(g, i)}`]))).size;
/** Whether places in it say anything of one person against another. */
const ranked = (g: WonGame) => !g.nobody && !g.together;

export interface WinRow {
  /** In `people`'s numbers. */
  i: number;
  id: string;
  name: string;
  won: number;
  of: number;
  /** Where they came in each that has places, the best first. */
  places: number[];
  best: number | null;
  /** The place they come in more than any other, and in at least half of three games or more: what "usually" may say. */
  usual: number | null;
  average: number | null;
}

export interface Wins {
  /** One-week games are what's counted, for a couch that has finished nothing longer. */
  short: boolean;
  total: number;
  /** Everybody on the couch who has finished one, most won first; level on that, the better finishes. */
  rows: WinRow[];
  /** What somebody with no column won, most first. */
  gone: { name: string; gone: NonNullable<WonPerson["gone"]>; won: number }[];
  /** Of the ones counted: shared, won by a team, played together, and nobody's. */
  shared: number;
  teams: number;
  together: number;
  nobody: number;
}

/** How many each has won: every number of games won in the app is this one. */
export function winsIn(w: Won): Wins {
  const short = !w.games.length && w.runs.length > 0;
  const week = w.runs.flatMap((r) => r.games);
  const rows = w.people.map((p, i): WinRow & { gone?: WonPerson["gone"] } => {
    const mine = w.games.filter((g) => g.at[i] !== null);
    const places = mine.filter(ranked).map((g) => g.at[i] as number).sort((a, b) => a - b);
    const many = (n: number) => places.filter((x) => x === n).length;
    const [most, next] = [...new Set(places)].sort((a, b) => many(b) - many(a));
    return {
      i,
      id: p.id,
      name: p.name,
      won: short ? week.filter((g) => g.who.includes(i)).length : mine.filter((g) => winnersOf(g).includes(i)).length,
      of: short ? w.runs.reduce((n, r) => n + r.played[i], 0) : mine.length,
      places,
      best: places[0] ?? null,
      usual: places.length > 2 && many(most) * 2 >= places.length && many(most) > many(next) ? most : null,
      average: places.length ? places.reduce((a, b) => a + b, 0) / places.length : null,
      ...(p.gone ? { gone: p.gone } : {}),
    };
  });
  const order = (a: WinRow, b: WinRow) => b.won - a.won || (a.average ?? Infinity) - (b.average ?? Infinity) || a.name.localeCompare(b.name);
  return {
    short,
    total: short ? week.length : w.games.length,
    rows: rows.filter((r) => !r.gone && r.of > 0).sort(order),
    gone: rows.flatMap((r) => (r.gone && r.won ? [{ name: r.name, gone: r.gone, won: r.won }] : [])).sort((a, b) => b.won - a.won || a.name.localeCompare(b.name)),
    shared: short ? week.filter((g) => g.who.length > 1).length : w.games.filter(sharedIn).length,
    teams: short ? 0 : w.games.filter((g) => winnersOf(g).length > 1 && !sharedIn(g)).length,
    together: short ? 0 : w.games.filter((g) => g.together).length,
    nobody: short ? week.filter((g) => !g.who.length).length : w.games.filter((g) => g.nobody).length,
  };
}

/** Before anything's over: how many each is ahead in, of the ones that are on. */
export function leadingIn(w: Won): { i: number; id: string; name: string; won: number }[] {
  return w.people
    .map((p, i) => ({ i, id: p.id, name: p.name, gone: p.gone, in: w.on.some((g) => g.at[i] !== null), won: w.on.filter((g) => !sameForAll(g) && winnersOf(g).includes(i)).length }))
    .filter((r) => r.in && !r.gone)
    .sort((a, b) => b.won - a.won || a.name.localeCompare(b.name))
    .map(({ i, id, name, won }) => ({ i, id, name, won }));
}
/** Everybody in it level: nobody's ahead. */
export const sameForAll = (g: WonGame): boolean => g.at.every((p) => p === null || p === 1);

/** One season's part of it, for that season's own page: a sport's team has a season inside its league's year (`played` is still the whole year's). */
export function seasonIn(w: Won, seasonId: string): Won {
  const games = w.games.filter((g) => g.seasonId === seasonId);
  const on = w.on.filter((g) => g.seasonId === seasonId);
  const runs = w.runs.flatMap((r) => ((xs) => (xs.length ? [{ ...r, games: xs }] : []))(r.games.filter((g) => g.seasonId === seasonId)));
  const bands = new Set([...games, ...on, ...runs].map((x) => x.band));
  return { people: w.people, bands: w.bands.filter((b) => bands.has(b.id)), games, runs, on };
}

/**
 * A couch's games with somebody's own that it hasn't got, for the page of one season: a game they're only in ("Just this game"), or one that's everybody's.
 * `own`: that season's own read (season-games.ts), which has all of theirs; `me`, whose. Whoever else is in those and not on the couch is there and nowhere else.
 */
export function withOwn(w: Won, own: Won, me: string): Won {
  const had = new Set([...w.games, ...w.on, ...w.runs.flatMap((r) => r.games)].map((g) => g.id));
  const games = own.games.filter((g) => !had.has(g.id));
  const runs = own.runs.flatMap((r) => ((xs) => (xs.length ? [{ ...r, id: `${r.id}:own`, games: xs }] : []))(r.games.filter((g) => !had.has(g.id))));
  if (!games.length && !runs.length) return w;
  const people = [...w.people];
  const at = own.people.map((p) => ((i) => (i < 0 ? people.push(p.id === me ? p : { ...p, gone: p.gone ?? "guest" }) - 1 : i))(people.findIndex((x) => x.id === p.id)));
  // A list by person: the couch's own goes on for whoever's new here, and theirs goes by where each of them is now.
  const on = <T>(xs: T[], none: T): T[] => people.map((_, i) => (i < xs.length ? xs[i] : none));
  const moved = <T>(xs: T[], none: T): T[] => people.map((_, i) => ((k) => (k < 0 ? none : xs[k]))(at.indexOf(i)));
  const game = (g: WonGame, by: <T>(xs: T[], none: T) => T[]): WonGame => ({ ...g, at: by(g.at, null), ...(g.side ? { side: by(g.side, null) } : {}) });
  return {
    people,
    bands: [...w.bands, ...own.bands.filter((b) => !w.bands.some((x) => x.id === b.id))],
    games: [...w.games.map((g) => game(g, on)), ...games.map((g) => game(g, moved))].sort((a, b) => b.ended!.localeCompare(a.ended!)),
    runs: [...w.runs.map((r) => ({ ...r, played: on(r.played, 0) })), ...runs.map((r) => ({ ...r, played: moved(r.played, 0), games: r.games.map((g) => ({ ...g, who: g.who.map((i) => at[i]) })) }))],
    on: w.on.map((g) => game(g, on)),
  };
}

export interface Between {
  /** Every finished game they were both in, against each other, the newest first. */
  games: { g: WonGame; mine: number; theirs: number }[];
  /** How often each finished ahead of the other, and level. */
  you: number;
  them: number;
  level: number;
  /** The same for one-week games, by how many each won. */
  weeks: { run: WonRun; you: number; them: number }[];
}

/** Two people, game by game: who finished ahead of whom. */
export function betweenIn(w: Won, me: number, them: number): Between {
  const games = w.games.flatMap((g) => {
    const mine = g.at[me];
    const theirs = g.at[them];
    const mates = sideOf(g, me) !== null && sideOf(g, me) === sideOf(g, them);
    return mine != null && theirs != null && ranked(g) && !mates ? [{ g, mine, theirs }] : [];
  });
  const won = (r: WonRun, i: number) => r.games.filter((g) => g.who.includes(i)).length;
  return {
    games,
    you: games.filter((x) => x.mine < x.theirs).length,
    them: games.filter((x) => x.theirs < x.mine).length,
    level: games.filter((x) => x.mine === x.theirs).length,
    weeks: w.runs.flatMap((run) => (run.played[me] && run.played[them] ? [{ run, you: won(run, me), them: won(run, them) }] : [])),
  };
}
