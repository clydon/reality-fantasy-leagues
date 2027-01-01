// The ways into a public lobby from inside the app (the user, 2026-12-25: "As a signed in user it should be easy to find these public lobbies"): which
// games stand on Home, a league's page and Games, in what order, and what's said of who's in. The lobbies themselves are gameyourshow.com/play's, and how
// many are in each is one small answer for everybody (GET /api/sports/lobbies: docs/PLAN-guests.md, "The ways into one from inside the app"). Pure:
// tests/lobbies-ways.test.js.

/** What that answer is. */
export interface LobbiesNow {
  /** There are lobbies tonight, for any game of these leagues' that's on or to come today, whether or not anybody's in its yet. False: nothing's shown anywhere. */
  open: boolean;
  /** Those with somebody in them, fullest first. `here`: people, never computers. */
  games: { league: string; event: string; here: number; href: string }[];
}

/** The leagues a lobby can be for, those the party's own page plays (src/play/sports.ts), in the order they're put anywhere. */
export const WITH_LOBBIES = ["football/nfl", "basketball/nba", "hockey/nhl"];
export const hasLobbies = (league: string) => WITH_LOBBIES.includes(league);

/** Asked for from this long before a kickoff. */
const ABOUT_TO_MS = 45 * 60_000;
/** Whether it's worth asking: a game a lobby could be for is on, or about to be. (`moment`: hub/sports.ts Match, by the clock where its score's held.) */
export const worthAsking = (games: readonly { league: string; at: number; moment: string }[], now: number) =>
  games.some((g) => hasLobbies(g.league) && (g.moment === "on" || (g.moment === "pre" && g.at - now < ABOUT_TO_MS)));

export interface OnNow<G, P> {
  game: G;
  /** Who on your couch is in its watch along. */
  couch: P[];
  /** How many are in its lobby; null: nobody yet. */
  here: number | null;
  /** Straight into its lobby. */
  href: string;
}

/**
 * The games on now, the first of them first: the one you were just in the lobby of (`back`), then the one your couch is in, then your team's, then the fullest, then whichever began first; the ones already up
 * (`up`) keep their places among themselves, so one doesn't change under a thumb as the numbers do. Each is there
 * while the lobbies are open, somebody in it or not (the first one in makes it); closed, none are, nor is there any word of them.
 */
export function onNow<G extends { id: string; league: string; at: number; moment: string; away: { id: string }; home: { id: string } }, P>(
  games: readonly G[],
  o: { lobbies: LobbiesNow | null | undefined; couchIn: (league: string, event: string) => P[]; mine?: ReadonlySet<string>; up?: readonly string[]; back?: ReadonlySet<string> }
): OnNow<G, P>[] {
  if (!o.lobbies?.open) return [];
  const listed = new Map(o.lobbies.games.map((g) => [`${g.league}|${g.event}`, g]));
  const yours = (g: G) => [g.away, g.home].some((t) => !!o.mine?.has(`${g.league}|${t.id}`));
  const place = (g: G) => (o.up?.indexOf(g.id) ?? -1) + 1 || 1e6;
  return games
    .filter((g) => g.moment === "on" && hasLobbies(g.league))
    .map((game) => {
      const l = listed.get(`${game.league}|${game.id}`);
      return { game, couch: o.couchIn(game.league, game.id), here: l && l.here > 0 ? l.here : null, href: l?.href ?? `/play#join-${game.id}` };
    })
    .sort((a, b) => Number(!!o.back?.has(b.game.id)) - Number(!!o.back?.has(a.game.id)) || Number(b.couch.length > 0) - Number(a.couch.length > 0) || Number(yours(b.game)) - Number(yours(a.game)) || place(a.game) - place(b.game) || (b.here ?? 0) - (a.here ?? 0) || a.game.at - b.game.at || a.game.id.localeCompare(b.game.id));
}

/** The one that stands on Home, whichever show you're on, if any does. Football's whoever's in it: it's an evening or two a week. Basketball and hockey are on every night, so one of theirs only with
 *  somebody in it, or where it's your team's or one you were just in. */
export const bandOf = <G extends { id: string; league: string; away: { id: string }; home: { id: string } }, P>(on: readonly OnNow<G, P>[], o: { mine?: ReadonlySet<string>; back?: ReadonlySet<string> } = {}): OnNow<G, P> | null =>
  on.find((x) => alwaysUp(x.game.league) || x.couch.length > 0 || x.here != null || !!o.back?.has(x.game.id) || [x.game.away, x.game.home].some((t) => !!o.mine?.has(`${x.game.league}|${t.id}`))) ?? null;
export const alwaysUp = (league: string) => league.startsWith("football/");

const listed = (names: string[], most = 2) => (names.length <= 1 ? (names[0] ?? "") : names.length <= most ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : `${names.slice(0, most - 1).join(", ")} and ${names.length - most + 1} more`);
/** Your couch's door: "Rose and Mo are in", "Rose is in", or that they can come. */
export const couchLine = (names: string[]) => (names.length ? `${listed(names, 3)} ${names.length === 1 ? "is" : "are"} in` : "Nobody’s in yet");

/** "Vikings at Lions", and where it is where its score may be said, from the hub's words for the clock ("4:12 left · 2nd"): ", 2nd quarter". */
export const gameLine = (name: string, clock: string | null, league = "football/nfl") => {
  const at = clock?.replace(/^.* left · /, "") ?? null;
  return at ? `${name}, ${/^\d\w\w$/.test(at) ? `${at} ${league.startsWith("hockey/") ? "period" : "quarter"}` : at.charAt(0).toLowerCase() + at.slice(1)}` : name;
};

/** Which of the three you chose for a game, so coming back goes straight in (`room`: a private room of your own; `all`: everybody). */
export type With = "couch" | "room" | "all";
const KEY = "gys.with";
const KEEP_MS = 36 * 3600_000;
type Kept = Record<string, [With, number]>;
const store = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};
const read = (now: number): Kept => {
  try {
    const all = JSON.parse(store()?.getItem(KEY) ?? "{}") as Kept;
    return Object.fromEntries(Object.entries(all).filter(([, v]) => Array.isArray(v) && (v[0] === "couch" || v[0] === "room" || v[0] === "all") && now - v[1] < KEEP_MS));
  } catch {
    return {};
  }
};
export const chosenWith = (event: string, now = Date.now()): With | null => read(now)[event]?.[0] ?? null;
/** They've gone over to their couch's since `at`: then that's where they are, and not the lobby they were in before it (lib/rejoin.ts). */
export const choseCouchSince = (event: string, at: number, now = Date.now()): boolean => ((x) => x?.[0] === "couch" && x[1] >= at)(read(now)[event]);
export function chooseWith(event: string, who: With, now = Date.now()): void {
  try {
    store()?.setItem(KEY, JSON.stringify({ ...read(now), [event]: [who, now] }));
  } catch {
    // Not kept: it asks again.
  }
}
/** Left, by their own hand: the next Watch along on it asks who with again (the user, 2026-12-27: "if your in a lobby you should be able to quit"; it went straight back in). */
export function forgetWith(event: string, now = Date.now()): void {
  try {
    const all = read(now);
    if (!all[event]) return;
    delete all[event];
    store()?.setItem(KEY, JSON.stringify(all));
  } catch {
    // Not kept, so there's nothing to forget.
  }
}

// ---- a private room for a game (gameyourshow.com/play#start-<event>: src/play/room/start-this.tsx) ----

/** Where your own room for a game is: the one this phone has open for it, or a new one. */
export const roomHref = (event: string) => `/play#start-${event}`;
/** That a room for this game was asked for here, by a tap of the person's own. The address alone opens nothing: on somebody else's page it would open rooms in a visitor's name, and one home
 *  has so many a day. This is on our own address's storage, where no other site can write, and it's good for one room, on that game, for as long as a slow phone takes to get there. */
const ASKED = "gys.start";
const ASKED_MS = 90_000;
export function askRoom(event: string, now = Date.now()): void {
  try {
    store()?.setItem(ASKED, JSON.stringify([event, now]));
  } catch {
    // Not kept: the page asks for the tap itself.
  }
}
export function askedRoom(event: string, now = Date.now()): boolean {
  try {
    const x = JSON.parse(store()?.getItem(ASKED) ?? "null") as unknown;
    return Array.isArray(x) && x[0] === event && typeof x[1] === "number" && now >= x[1] && now - x[1] < ASKED_MS;
  } catch {
    return false;
  }
}
/** Used: a reload, or a second page, opens nothing by itself. */
export function usedRoom(): void {
  try {
    store()?.removeItem(ASKED);
  } catch {
    // Nothing was kept.
  }
}

/** Whether there's anybody on a couch with them, for the rooms' own page, which asks our server nothing: with nobody there's no couch to offer.
 *  (Its own name: `gys.couch` is which couch the hub shows, data.ts.) */
const COUCH = "gys.with-couch";
export const keptCouch = (): boolean => {
  try {
    return store()?.getItem(COUCH) === "1";
  } catch {
    return false;
  }
};
export function keepCouch(is: boolean): void {
  try {
    if (is) store()?.setItem(COUCH, "1");
    else store()?.removeItem(COUCH);
  } catch {
    // Not kept.
  }
}

/** Whether they were open when this phone last heard, within the week: a page makes its room for them from the first, and nothing moves when the answer lands. */
const OPEN = "gys.lobbies";
export const keptOpen = (now = Date.now()): boolean => {
  const at = Number(store()?.getItem(OPEN) ?? 0);
  return at > 0 && now - at < 8 * 24 * 3600_000;
};
export function keepOpen(open: boolean, now = Date.now()): void {
  try {
    if (open) store()?.setItem(OPEN, String(now));
    else store()?.removeItem(OPEN);
  } catch {
    // Not kept.
  }
}
