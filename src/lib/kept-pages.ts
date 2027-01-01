// A show's pages kept on this phone (docs/PLAN-speed.md step 2; src/new/kept-reads.tsx keeps and shows them, src/new/kept-store.ts holds
// them): which reads, in which shape, and when what's kept may still be shown. Pure, so tests/kept-pages.test.js can check it.

/**
 * The reads kept, each with the number of its answer's shape. **When a read's answer changes so that the screens can't draw an old one
 * (a field gone or renamed, one they now need, one that means something else), its number here goes up by one: what phones kept of that
 * read under the old number is dropped, and the rest still shows.** A new field the screens treat as optional needs nothing. One that's
 * forgotten doesn't break a page for long: a page that fails drawing what was kept drops all of it and draws again from the server
 * (KeptReads' boundary).
 *
 * A show's five tabs and a game's page: every read they wait for (ui/loaded.tsx holds a page while one of its reads is on its first
 * load, so one left out holds the page as if nothing were kept: check-kept-pages.js says so). Never a draft's room, a research run,
 * what's typed or tapped (settings, putting results in), or the night's (who's on now).
 */
export const PAGE_READS: Readonly<Record<string, number>> = {
  space: 1,
  // 4: your captain, whoever it comes to (who you chose, who it can be, the order you picked in), in place of a captain that could be nobody (game-twists.ts).
  // 5: head to head, worked out on the server; and somebody else's starters, which one kept from before could hold.
  games: 5,
  game: 5,
  "games-others": 5,
  episodes: 1,
  // 2: who's won each of a season's games, by the one rule (whos-won.ts), in place of your record and the kinds.
  archive: 2,
  // 3: an episode's questions have choices of their own, and more than one of them can be right (story-shapes.ts).
  answers: 3,
  // 2: a game that replaces as you go has no week, and somebody's turn to pick in its place (pick-view.ts). 3: and who goes first there.
  waivers: 3,
  // "If you like" over the games (likes.ts).
  likes: 1,
  // 2: a story's people aren't counted by what recaps can't be trusted with.
  stats: 2,
  // Castaways' Stats, its pages and Tonight's boards (data.ts useEveryStat, under the stats' own key: pageRead).
  // 2: the same; a story's are told in words (`story`).
  "every-stat": 2,
  // A show's Episodes tab: the season's results, the episode's shapes, what was said on it and its fixes; then what its foot reads, an episode each (its changes, a
  // moment the couch added, a change in the show).
  // 2: the same.
  record: 2,
  shapes: 1,
  "episode-talk": 1,
  fixes: 1,
  results: 1,
  "couch-moments": 1,
  "show-change": 1,
  how: 2,
  aired: 1,
  calls: 1,
  bingo: 1,
  trivia: 1,
  "episode-gifs": 1,
  "watch-card": 2,
  "moment-votes": 1,
  // A watcher's Games tab holds for it (the couch's polls on the next episode).
  polls: 1,
  backstage: 1,
  recaps: 1,
  scoring: 1,
  // The one Chat, whole (its group the couch's) or a show's.
  "one-chat": 1,
  "chat-badge": 1,
  "couch-games": 1,
  // A sport's game page: which of its week's games a season is on, then the game's card (sport-game-page.tsx).
  "episode-games": 1,
  fill: 2,
  // 2: the word for still being in it, whether anybody leaves, a start where you are (Start a game's first card).
  start: 2,
};

/** Home's reads, numbered the same way (kept apart, in localStorage, so Home is there before the first paint). */
export const HOME_READS: Readonly<Record<string, number>> = {
  // 4: a move no longer carries the older design's address.
  home: 4,
  // 4: who's won (`won`: whos-won.ts), in place of the trophy shelf, the games behind it and head to head.
  "couch-hub": 4,
  "on-now": 1,
  "couch-teams": 1,
  "your-teams": 1,
  "my-sports-games": 1,
  "sports-held": 2,
  "sports-recordings": 1,
  "sports-results": 2,
  "sports-week": 3,
  "sports-schedule": 3,
  "league-now": 1,
  // A pick's own numbers, live, on Home's rows (sports/results.tsx useLiveYards).
  "matchup-game": 1,
  "league-art": 1,
  // 2: what's worth a place in a day's row (`pick`), and what's trending.
  "listings-week": 2,
  // 2: a league's, a season's or a game's own switch for its scores (hide.ts OwnSwitches): one kept from before would draw what that hides.
  // 3: the color you are drawn in (`wears`), which the page that makes your face opens on.
  profile: 3,
  "team-pictures": 1,
};

/** A page's read by its query key: its name and whose it is (a season, or a couch's games), or null when it isn't kept. A slider's, a
 *  chat's read back in or another episode's own copy isn't: only the page as it opens. */
export function pageRead(key: readonly unknown[]): { name: string; group: string } | null {
  if (key[0] !== "new-design") return null;
  if (key[1] === "couch") return key[3] === "games" && key.length === 4 && key[2] ? { name: "couch-games", group: `couch:${key[2]}` } : null;
  if (key[1] === "one-chat") return key[2] && key[4] == null ? { name: "one-chat", group: key[3] ? String(key[3]) : `couch:${key[2]}` } : null;
  const name = String(key[1]);
  if (!(name in PAGE_READS) || typeof key[2] !== "string" || !key[2]) return null;
  if (name === "stats" && key[4] === "every") return { name: "every-stat", group: key[2] };
  if (name === "stats" && (key[4] != null || key[5] != null)) return null;
  if (name === "start" && (key[4] != null || key[5] || key[6] != null)) return null;
  if (name === "backstage" && (key[4] != null || key[5])) return null;
  return { name, group: key[2] };
}

const HOUR = 3_600_000;
/** How long after something starts what was kept meanwhile ("On air") is taken for past. */
const ON_AIR_MS = 4 * HOUR;
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const STARTS = /air|lock|clos|start|drop|due|deadline|live/i;

/**
 * Until when a kept answer is still true, by its own times: the first moment it names that's still to come (an airing, a lock, a game's
 * start: after it, "Set your lineup by Wed 8 PM" is wrong and so is what it offers), and, kept while something was on air, a few hours
 * after that began. Null: it names none.
 */
export function trueUntil(data: unknown, now: number): number | null {
  let until = Infinity;
  const walk = (x: unknown, key: string) => {
    if (typeof x === "string") {
      if (x.length < 16 || x.length > 32 || !MOMENT.test(x)) return;
      const t = Date.parse(x);
      if (t > now) until = Math.min(until, t);
      else if (t > now - ON_AIR_MS && STARTS.test(key)) until = Math.min(until, t + ON_AIR_MS);
    } else if (Array.isArray(x)) for (const y of x) walk(y, key);
    else if (x && typeof x === "object") for (const k in x) walk((x as Record<string, unknown>)[k], k);
  };
  walk(data, "");
  return until === Infinity ? null : until;
}

/** One kept read. `json`: its answer, as text (a quarter of the phone's work of storing the object itself, and read back only when it's
 *  shown). `hidden`: how many times something had been hidden from them again when it was kept (migration 0493). */
export interface KeptRead {
  who: string;
  group: string;
  name: string;
  shape: number;
  key: unknown[];
  json: string;
  at: number;
  until: number | null;
  hidden: number;
}

export const KEEP_MS = 7 * 24 * HOUR;
/** The shows (each sports week is one) and couches put back as the app opens, newest first. */
export const KEEP_GROUPS = 6;
/** Those kept at all: a page of an older one opens from what's kept by itself, and with no signal they're all there is (kept-app/app.tsx). Six in all were too few for that: Home reads every sports week
 *  somebody plays, so a few of those a week pushed the shows they'd opened off the phone. */
export const KEPT_GROUPS_MOST = 24;
/** One read past this many characters isn't kept. */
export const MAX_READ = 1_000_000;

/**
 * Which of what's kept may be shown now. Another person's, or anything from before something was hidden from them again: none of it
 * (`forget`: the store is emptied). A group holding a moment that's come since it was last kept: none of that group (an episode has
 * aired: its page would say what's no longer so, and most of it is about to change). A read left from an earlier visit whose moment had
 * come by the last one, one in a shape this build doesn't draw, or too old: that read alone.
 */
export function usable(kept: KeptRead[], me: { who: string; hidden: number }, now: number): { show: KeptRead[]; forget: boolean } {
  if (kept.some((r) => r.who !== me.who || r.hidden !== me.hidden)) return { show: [], forget: true };
  const newest = new Map<string, number>();
  for (const r of kept) newest.set(r.group, Math.max(newest.get(r.group) ?? 0, r.at));
  const ended = (r: KeptRead) => r.until != null && r.until <= now;
  const past = new Set(kept.filter((r) => ended(r) && r.until! > newest.get(r.group)!).map((r) => r.group));
  return { show: kept.filter((r) => !past.has(r.group) && !ended(r) && r.at <= now + HOUR && now - r.at < KEEP_MS && PAGE_READS[r.name] === r.shape), forget: false };
}
