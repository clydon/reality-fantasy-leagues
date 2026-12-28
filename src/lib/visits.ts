import { showWords } from "@/lib/game/show-words";

// Somebody's visits, for the desk (docs/RELEASE-ARRIVALS.md): which place an address is, what a place is called, the runs of them that make
// a visit, and an arrival's words. Pure: server/visits.ts notices, server/desk-visits.ts reads, tests/visits.test.js checks.
//
// Whoever reads these plays in the same games and may be behind on the same shows: nothing here says what a pick was, what happened in an
// episode, or what anybody wrote.

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABS = new Set(["tonight", "episodes", "games", "cast", "chat", "draft", "blind", "waivers", "scoring", "backstage"]);
const LEAGUE_TABS = new Set(["schedule", "games", "players", "chat", "game"]);
const ALONE = new Set(["home", "games", "chat", "settings", "start", "join", "desk", "about"]);

/** The place an address is, by its kind and ids alone: null for one that isn't a page of ours. Never the address itself: a search, an invite's
 *  code or whose page it was stays out. "/show/<id>/episodes?page=ep9" is "/show/<id>/episodes/9". */
export function placeOf(href: string | null | undefined): string | null {
  if (!href) return null;
  let u: URL;
  try {
    u = new URL(href, "http://x");
  } catch {
    return null;
  }
  const p = u.pathname.split("/").filter(Boolean);
  if (p[0] === "show") {
    if (!ID.test(p[1] ?? "")) return null;
    const show = `/show/${p[1].toLowerCase()}`;
    if (p[2] === "game" && ID.test(p[3] ?? "")) return `${show}/game/${p[3].toLowerCase()}`;
    const page = u.searchParams.get("page") ?? "";
    const own = /^ep([1-9]\d{0,2})$/.exec(page)?.[1];
    if (own) return `${show}/episodes/${own}`;
    const ep = /^[1-9]\d{0,2}$/.exec(u.searchParams.get("ep") ?? "")?.[0];
    if (page === "watch" || page === "reveal") return `${show}/${page}${ep ? `/${ep}` : ""}`;
    return `${show}/${TABS.has(p[2]) ? p[2] : "tonight"}`;
  }
  if (p[0] === "league") {
    if (!/^[a-z0-9-]{1,30}$/.test(p[1] ?? "") || !/^[a-z0-9.-]{1,40}$/.test(p[2] ?? "")) return null;
    return `/league/${p[1]}/${p[2]}/${LEAGUE_TABS.has(p[3]) ? p[3] : "schedule"}`;
  }
  return ALONE.has(p[0]) ? `/${p[0]}` : null;
}

export interface SeasonNamed {
  name: string;
  castaway?: string | null;
  people?: string | null;
  episode?: string | null;
}
export interface Names {
  seasons: Map<string, SeasonNamed>;
  games: Map<string, string>;
}

const ALONE_SAID: Record<string, string> = { home: "Home", games: "Games", chat: "Chat", settings: "Settings", start: "Getting started", join: "An invite", desk: "Admin", about: "About" };
const SHOW_SAID: Record<string, string> = { tonight: "Tonight", games: "Games", chat: "Chat", draft: "the draft", blind: "the draft", waivers: "Waivers", scoring: "Scoring", backstage: "running its games" };
const LEAGUE_SAID: Record<string, string> = { schedule: "Schedule", games: "Games", players: "Players", chat: "Chat", game: "a matchup" };
const GONE_GAME = "a game that's gone";

/** A league by the letters people know it by; any other by its code. */
const leagueSaid = (code: string) => (code.length <= 4 ? code.toUpperCase() : code.replace(/[-.]/g, " ").replace(/^./, (c) => c.toUpperCase()));

/** Where Just me is chosen: a game's page, and an episode's watch along on its first screen. */
export const isDoor = (step: string): boolean => /^\/show\/[^/]+\/watch(\/|$)|^\/league\/[^/]+\/[^/]+\/game$/.test(step);

/** What a step says: "Survivor 51, Castaways", "Saved a pick in Pool Party". */
export function stepSaid(step: string, names: Names): string {
  if (step.startsWith("move:")) return `Saved a pick in ${names.games.get(step.slice(5)) ?? GONE_GAME}`;
  const [kind, id, at, n] = step.split("/").filter(Boolean);
  if (kind === "league") return `${leagueSaid(at)}, ${LEAGUE_SAID[n] ?? "Schedule"}`;
  if (kind !== "show") return ALONE_SAID[kind] ?? "A page";
  const s = names.seasons.get(id);
  if (!s) return "A show that's gone";
  const w = showWords({ castaway: s.castaway, people: s.people, episode: s.episode });
  const nth = n ? `${w.episode} ${n}` : null;
  const where =
    at === "game"
      ? (names.games.get(n) ?? GONE_GAME)
      : at === "reveal"
        ? nth
          ? `${nth}'s results`
          : "Results"
        : at === "watch"
          ? nth
            ? `watching ${nth}`
            : "watching along"
          : at === "episodes"
            ? (nth ?? w.episodesTab)
            : at === "cast"
              ? w.peopleTab
              : (SHOW_SAID[at] ?? "Tonight");
  return `${s.name}, ${where}`;
}

// ---------- visits ----------

export interface Did {
  at: number;
  /** A page's: when they were last on it. */
  until?: number;
  text: string;
  device?: string | null;
  /** Something somebody else could have done for them (a show or a seat added): said inside a visit, and never makes one. */
  maybe?: boolean;
}
export interface Visit {
  from: number;
  to: number;
  /** "Android phone", each once. */
  devices: string[];
  /** Newest first. */
  lines: { at: number; text: string }[];
}

/** A visit ends when nothing's heard for this long. */
export const VISIT_GAP_MS = 30 * 60_000;

/** "Android phone", from "Android phone · Chrome". */
export const deviceKind = (name: string) => name.split(" · ")[0];

/** Runs with less than half an hour between, newest first. The same thing again and again is one line, at its first. */
export function visitsOf(did: Did[]): Visit[] {
  const out: (Visit & { sure: boolean })[] = [];
  for (const d of [...did].sort((a, b) => a.at - b.at)) {
    const end = Math.max(d.at, d.until ?? d.at);
    let v = out[out.length - 1];
    if (!v || d.at - v.to >= VISIT_GAP_MS) out.push((v = { from: d.at, to: end, devices: [], lines: [], sure: false }));
    v.to = Math.max(v.to, end);
    if (!d.maybe) v.sure = true;
    const device = d.device ? deviceKind(d.device) : null;
    if (device && !v.devices.includes(device)) v.devices.push(device);
    if (v.lines[v.lines.length - 1]?.text !== d.text) v.lines.push({ at: d.at, text: d.text });
  }
  return out
    .filter((v) => v.sure)
    .reverse()
    .map(({ from, to, devices, lines }) => ({ from, to, devices, lines: lines.reverse() }));
}

// ---------- an arrival's words ----------

/** Away this long, coming back is an arrival. */
export const AWAY_MS = 60 * 60_000;

export interface Arrived {
  userId: string;
  name: string;
  at: number;
  /** When they were here last; null: never, as far as we know. */
  last: number | null;
  /** back: here again. new: their account's first visit. device: signed in on something they hadn't. */
  how: "back" | "new" | "device";
  /** device's: what it is ("iPhone"). */
  device?: string | null;
  /** new's: how they came (new-account.ts cameSaid), and whether they're still to be let in. */
  came?: string;
  waiting?: boolean;
  /** new's: they've walked into a public lobby and made no account (server/guests.ts): it's said without a sound. */
  guest?: boolean;
}

const part = (at: number, tz: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: tz, ...o }).format(new Date(at)).replace(/ /g, " ");
/** "11:24 AM", in `tz`. */
const timeIn = (at: number, tz: string) => part(at, tz, { hour: "numeric", minute: "2-digit" });
/** The day `at` is in `tz`, as a number: two of them subtract, whatever the clocks did between. */
const dayIn = (at: number, tz: string) => Math.round(Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(at))) / 86_400_000);

/** "9:10 AM", "yesterday", "Sunday", "Dec 2": when, as it's said at `now`. */
function sinceSaid(last: number, now: number, tz: string): string {
  const days = dayIn(now, tz) - dayIn(last, tz);
  if (days <= 0) return timeIn(last, tz);
  if (days === 1) return "yesterday";
  if (days < 7) return part(last, tz, { weekday: "long" });
  return part(last, tz, { month: "short", day: "numeric", ...(days > 300 ? { year: "numeric" } : {}) });
}

const deviceSaid = (device: string | null | undefined) => {
  const d = device ?? "";
  return /phone/i.test(d) ? "phone" : /tablet|iPad/i.test(d) ? "tablet" : /computer|Mac|Chromebook/i.test(d) ? "computer" : "device";
};

/** The alert: who, then when, in the reader's own zone. Several in a few minutes are one. */
export function arrivalWords(who: Arrived[], tz: string): { title: string; body: string } {
  if (who.length === 1) {
    const [a] = who;
    const at = timeIn(a.at, tz);
    if (a.guest) return { title: `${a.name}'s new here`, body: [at, a.came].filter(Boolean).join(". ") };
    if (a.how === "new") return { title: `${a.name} made an account`, body: [at, a.came, a.waiting && "Waiting for you to let them in"].filter(Boolean).join(". ") };
    if (a.how === "device") return { title: `${a.name}'s here`, body: `${at}, signed in on a new ${deviceSaid(a.device)}` };
    return { title: `${a.name}'s here`, body: a.last === null ? at : `${at}. First time since ${sinceSaid(a.last, a.at, tz)}` };
  }
  // (Dealt names say nothing of who they are: how many is the news.)
  if (who.every((a) => a.guest)) return { title: `${who.length} new people in public lobbies`, body: `${timeIn(who[0].at, tz)} to ${timeIn(who[who.length - 1].at, tz)}, with no account` };
  const shown = who.length > 4 ? who.slice(0, 3) : who;
  const more = who.length - shown.length;
  const names = shown.map((a) => a.name);
  const what = who.every((a) => a.how === "new" && !a.guest) ? "made accounts" : "are here";
  return {
    title: `${more ? `${names.join(", ")} and ${more} more` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`} ${what}`,
    body: shown.map((a) => `${a.name} ${timeIn(a.at, tz)}${a.how === "new" ? " (new)" : ""}`).join(", "),
  };
}

// ---------- somebody in the party game ----------

/** One game's public lobby, or one friends' room, as the alert has it (server/party-came.ts). */
export interface PartyHere {
  /** "Patriots at Jets". */
  game: string;
  /** Who's come into a public lobby, the first first; null, a name that isn't said. */
  who?: { name: string | null; at: number; /** "Ohio". */ area?: string | null }[];
  /** A friends' room: when it was last heard of, and how many are in it. Nobody's name. */
  room?: { at: number; n: number };
}

/** "Riley's in Patriots at Jets", and how many more as they come; a friends' room by how many are in it. Never how the game's going: whoever reads it may be saving it. */
export function partyWords({ game, who = [], room }: PartyHere, tz: string): { title: string; body: string } {
  if (room) return { title: `A friends' room is open for ${game}`, body: `${timeIn(room.at, tz)}. ${room.n === 1 ? "One person's in it" : `${room.n} are in it`}` };
  const name = (w: { name: string | null }) => w.name ?? "Somebody";
  if (who.length === 1) return { title: `${name(who[0])}'s in ${game}${who[0].area ? `, from ${who[0].area}` : ""}`, body: `${timeIn(who[0].at, tz)}, in the party game` };
  const shown = who.slice(0, 4);
  return {
    title: `${name(who[0])} and ${who.length === 2 ? name(who[1]) : `${who.length - 1} more`} are in ${game}`,
    body: `${shown.map((w) => `${name(w)}${w.area ? ` (${w.area})` : ""} ${timeIn(w.at, tz)}`).join(", ")}${who.length > shown.length ? ` and ${who.length - shown.length} more` : ""}`,
  };
}
