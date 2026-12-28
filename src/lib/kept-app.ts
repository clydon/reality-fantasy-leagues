// The app opened with no signal (docs/RELEASE-OFFLINE.md): one page of ours, /kept-app, is kept on the phone with all the code it runs on (public/sw.js), and handed over only when the page
// somebody asked for couldn't be had. It has nothing about anybody in it; what it shows is what the phone keeps already (new/kept-reads.tsx), by the same rules. What's here is what's pure:
// which address is which screen, and what's written down of who's signed in. tests/kept-app.test.js, which holds public/sw.js to the same words.

export const KEPT_APP = "/kept-app";
/** Asked by the service worker and by a page with no signal: whether phones keep the app at all, and which release this is. */
export const KEPT_APP_SAYS = "/api/kept-app";
/** The signed-in app's own addresses, by their first part. Any other (signing in, an invite, the front page) is never answered with the kept app. */
export const APP_PAGES = ["home", "games", "chat", "show", "league", "settings", "parties", "desk"] as const;
/** The caches it's in: one for each release kept, and what's noted of them. */
export const APP_CACHE = "gys-app-";
export const APP_NOTE = `${APP_CACHE}note`;

const TABS = ["tonight", "episodes", "games", "cast", "chat"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Which screen an address is, with no server to say. "none": one that's nothing without a signal. `to`: the address it's sent on to. */
export type Place =
  | { page: "home"; to?: string }
  | { page: "chat" }
  | { page: "games" }
  | { page: "tab"; seasonId: string; tab: string; to?: string }
  | { page: "game"; seasonId: string; leagueId: string }
  | { page: "none" };

export function placeOf(pathname: string): Place {
  const p = pathname.split("/").filter(Boolean);
  // The icon's own address, and this page's.
  if (!p.length || pathname === KEPT_APP) return { page: "home", to: "/home" };
  if (p.length === 1 && p[0] === "home") return { page: "home" };
  if (p.length === 1 && p[0] === "chat") return { page: "chat" };
  if (p.length === 1 && p[0] === "games") return { page: "games" };
  if (p[0] === "show" && UUID.test(p[1] ?? "")) {
    const seasonId = p[1];
    if (p.length === 2) return { page: "tab", seasonId, tab: "tonight", to: `/show/${seasonId}/tonight` };
    if (p.length === 3 && TABS.includes(p[2])) return { page: "tab", seasonId, tab: p[2] };
    if (p[2] === "cast") return { page: "tab", seasonId, tab: "cast" };
    if (p.length === 4 && p[2] === "game" && UUID.test(p[3])) return { page: "game", seasonId, leagueId: p[3] };
  }
  return { page: "none" };
}

/**
 * Who's signed in on this phone, as the signed-in layout last said it, for the kept app: `who` and `hidden` are what the kept reads are held to (new/kept-reads.tsx), `me` what the screens draw
 * you with. Written on every page load and gone on signing out; an admin's hour as somebody takes it away, and it's back with their own next page.
 */
export interface KeptMe<M = unknown> {
  v: 1;
  who: string;
  hidden: number | null;
  me: M;
}
export const KEPT_ME = "gys.me";
/** What's written down, read back; null for anything else. */
export function readKeptMe<M>(raw: string | null): KeptMe<M> | null {
  try {
    const x = JSON.parse(raw ?? "null") as KeptMe<M> | null;
    return x && x.v === 1 && typeof x.who === "string" && !!x.who && !!x.me && (x.hidden === null || typeof x.hidden === "number") ? x : null;
  } catch {
    return null;
  }
}
