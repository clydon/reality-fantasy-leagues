// One call per screen (docs/PLAN-settle-once.md step 2b): the routes a screen's parts may be read through together (/api/screen), one
// list for the server (src/app/api/screen/route.ts, which answers each by its route's own handler) and the phone (src/new/data.ts's
// get, which sends the reads a screen starts together as one call). A route not here is read on its own, as ever.

/** Each part's route, its dynamic segments in brackets as its folder names them. */
export const SCREEN_PARTS = [
  "/api/seasons/[seasonId]/fill",
  "/api/seasons/[seasonId]/backstage",
  "/api/seasons/[seasonId]/moment-votes",
  "/api/seasons/[seasonId]/waivers",
  "/api/seasons/[seasonId]/space",
  "/api/seasons/[seasonId]/games",
  "/api/seasons/[seasonId]/episodes",
  "/api/seasons/[seasonId]/archive",
  "/api/seasons/[seasonId]/answers",
  "/api/seasons/[seasonId]/aired",
  "/api/seasons/[seasonId]/start",
  "/api/seasons/[seasonId]/watch",
  "/api/seasons/[seasonId]/polls",
  "/api/seasons/[seasonId]/stats",
  "/api/seasons/[seasonId]/every-stat",
  "/api/seasons/[seasonId]/record",
  "/api/seasons/[seasonId]/record/[episode]",
  "/api/seasons/[seasonId]/fixes",
  "/api/seasons/[seasonId]/trivia",
  "/api/seasons/[seasonId]/how-it-works",
  "/api/seasons/[seasonId]/chat/unread",
  "/api/seasons/[seasonId]/bingo/[n]",
  "/api/seasons/[seasonId]/gifs/[n]",
  "/api/seasons/[seasonId]/talk/[n]",
  "/api/seasons/[seasonId]/watch/[n]/calls",
  "/api/couches/[couchId]/games",
  "/api/couches/[couchId]/now",
  "/api/couches/[couchId]/hub",
  "/api/me/home",
  "/api/me/profile",
  "/api/sports/places",
  "/api/sports/couch",
  "/api/sports/held",
  "/api/sports/recordings",
  "/api/sports/mine",
] as const;

export type ScreenPart = (typeof SCREEN_PARTS)[number];

/** At most this many parts in one call: a screen asking for more sends two. */
export const MAX_SCREEN_PARTS = 30;

const compiled = SCREEN_PARTS.map((pattern) => ({
  pattern,
  names: [...pattern.matchAll(/\[(\w+)\]/g)].map((m) => m[1]),
  re: new RegExp(`^${pattern.replace(/\[\w+\]/g, "([^/]+)")}$`),
}));

/** The part a path is, with its segments (decoded), or null when it isn't one. */
export function screenPartOf(pathname: string): { pattern: ScreenPart; params: Record<string, string> } | null {
  for (const c of compiled) {
    const m = c.re.exec(pathname);
    if (m) return { pattern: c.pattern, params: Object.fromEntries(c.names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}
