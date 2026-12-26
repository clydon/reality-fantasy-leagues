// The way in's small pure parts (docs/PLAN-new-design.md step 9 part 2), shared by the landing, first run, sign-in and
// a signed-out invite, and checked by tests/way-in.test.js: first run's picks held on this device until there's an
// account to save them to, and the words for where someone is in a season.

import { epName, type GameLabel } from "@/lib/game/show-words";

/** First run's picks: the seasons, and where you are in each. Kept on the device through making an account (a
 *  Google sign-in and an emailed link both leave the page), then saved (POST /api/me/first-run) and cleared. A pick is a
 *  season's id, or (step 10) a show from the TV listings (`tv:<TVmaze id>`) or one added by name (`name:<name>`), with
 *  what to show for it in `extra` until the account makes it. */
export interface FirstRunPicks {
  picked: string[];
  where: Record<string, number>;
  extra?: Record<string, ExtraPick>;
  /** Teams and leagues picked (docs/PLAN-sports-couch.md B3: first run finds them too), by `team:<league>/<id>` or `league:<league>`;
   *  followed once there's an account. Not in `picked`: Where are you is a show's. */
  teams?: Record<string, SportPick>;
  /** Picked, and how far they are hasn't been said yet: asked before going on. */
  unsaid?: string[];
  /** When they were last changed: picks a week old are let go. */
  at: number;
}

/** A pick that isn't a season here yet: its name and art, from the listing (or the name typed). */
export interface ExtraPick {
  name: string;
  artUrl: string | null;
}

/** A team or league first run picked: enough to draw its tile until it's followed. */
export interface SportPick {
  league: string;
  team?: string;
  name: string;
  abbr?: string | null;
  color?: string | null;
}

/** A pick's key for a show from the TV listings, or one added by name. */
export const listingKey = (tvmazeId: number) => `tv:${tvmazeId}`;
export const nameKeyOf = (name: string) => `name:${name.trim().replace(/\s+/g, " ")}`;
const isExtra = (key: string) => /^tv:\d+$/.test(key) || /^name:.{2,80}$/.test(key);

const KEY = "gys.firstRun";
const KEEP_MS = 7 * 24 * 3600 * 1000;
const EMPTY = (): FirstRunPicks => ({ picked: [], where: {}, at: Date.now() });

/** The stored picks, or none (unreadable, or a week old). */
export function parseFirstRun(raw: string | null, now = Date.now()): FirstRunPicks {
  if (!raw) return EMPTY();
  try {
    const p = JSON.parse(raw) as Partial<FirstRunPicks>;
    if (!Array.isArray(p.picked) || typeof p.at !== "number" || now - p.at > KEEP_MS) return EMPTY();
    const ids = p.picked.filter((id): id is string => typeof id === "string");
    // A listing or a name needs its name kept to show it; one without is let go.
    const extra: Record<string, ExtraPick> = {};
    for (const id of ids.filter(isExtra)) {
      const e = p.extra?.[id];
      if (e && typeof e.name === "string" && e.name.trim()) extra[id] = { name: e.name.slice(0, 120), artUrl: typeof e.artUrl === "string" ? e.artUrl : null };
    }
    const picked = ids.filter((id) => (/^(tv|name):/.test(id) ? !!extra[id] : true)).slice(0, 40);
    const where: Record<string, number> = {};
    for (const id of picked) {
      const n = p.where?.[id];
      where[id] = Number.isInteger(n) && (n as number) >= 0 ? (n as number) : 0;
    }
    // Teams and leagues: a league's path, a name to show, a team's id when it's a team.
    const teams: Record<string, SportPick> = {};
    for (const [k, t] of Object.entries(p.teams ?? {}).slice(0, 20)) {
      if (!/^(team|league):[a-z0-9-]+\/[a-z0-9.-]+(\/[A-Za-z0-9-]+)?$/.test(k) || !t || typeof t.league !== "string" || typeof t.name !== "string") continue;
      teams[k] = { league: t.league, name: t.name.slice(0, 80), ...(typeof t.team === "string" ? { team: t.team } : {}), abbr: typeof t.abbr === "string" ? t.abbr.slice(0, 5) : null, color: typeof t.color === "string" ? t.color.slice(0, 8) : null };
    }
    const unsaid = Array.isArray(p.unsaid) ? picked.filter((id) => p.unsaid!.includes(id)) : [];
    return { picked, where, ...(unsaid.length ? { unsaid } : {}), ...(Object.keys(extra).length ? { extra } : {}), ...(Object.keys(teams).length ? { teams } : {}), at: p.at };
  } catch {
    return EMPTY();
  }
}

export function writeFirstRun(p: Omit<FirstRunPicks, "at">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, at: Date.now() }));
  } catch {
    /* not kept: first run starts over on the next visit */
  }
}

export function clearFirstRun() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
}

/** Starts first run with these seasons picked (the landing's show tiles). */
export function startWith(seasonIds: string[]) {
  writeFirstRun({ picked: seasonIds, where: Object.fromEntries(seasonIds.map((id) => [id, 0])), unsaid: seasonIds });
}

/** What first run saves: each pick with where you are in it (never past what's aired; the server caps a listing's). */
export function followsOf(
  p: FirstRunPicks,
  aired: (key: string) => number | null | undefined
): (({ seasonId: string } | { listing: number } | { name: string }) & { seenThrough: number })[] {
  return p.picked.map((key) => {
    const cap = aired(key);
    const seen = p.where[key] ?? 0;
    const seenThrough = cap == null ? seen : Math.min(seen, cap);
    if (key.startsWith("tv:")) return { listing: Number(key.slice(3)), seenThrough };
    if (key.startsWith("name:")) return { name: key.slice(5), seenThrough };
    return { seasonId: key, seenThrough };
  });
}

const DATE = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * Where you are in a season, in words: "Haven't started", "Seen through Episode 3 of 5", "Caught up through Episode 5";
 * a season that hasn't started has "Premieres Oct 30" (no stepper). `aired` null: a finished season whose length isn't
 * listed ("Seen through Episode 3").
 */
export function whereLabel(s: { aired: number | null; status: string; premiere: string | null; episodeWord?: string; names?: Record<number, GameLabel> | null }, seen: number): string {
  // A team's game by its name ("Chiefs at Bills, Week 12"), else "Episode 4".
  const at = (n: number) => epName({ episode: s.episodeWord ?? "Episode", names: s.names }, n);
  if (s.aired === 0) return s.premiere ? `Premieres ${DATE(s.premiere)}` : "Premieres soon";
  if (seen <= 0) return "Haven't started";
  if (s.aired == null) return `Seen through ${at(seen)}`;
  return seen >= s.aired ? `Caught up through ${at(s.aired)}` : `Seen through ${at(seen)} of ${s.aired}`;
}

/** The stepper's top: what's aired (a finished season of unknown length goes to 99). */
export const whereCap = (aired: number | null) => (aired == null ? 99 : aired);

/** Whether there's anything in a name to call somebody by: a letter of any alphabet, a number or an emoji. One's enough (Mo, J, 李): what they sign in with
 *  is made up for them (usernamesFor). */
export const isName = (name: string): boolean => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(name);
export const NO_NAME = "Your name needs at least one letter.";

/** The usernames to try for somebody by the name they gave and their color's name, the best first; the sign-in takes 3 to 30 plain letters, digits,
 *  underscores and dots. Sam is sam, then sam_rose and sam_rose2 where somebody has it. One too short is made up to three (mo1, j11), and one with nothing in it
 *  the sign-in takes (李, an emoji) is the color's (rose, rose2). The last is anybody's guess, so nobody runs out. */
export function usernamesFor(name: string, colour: string, any: () => number = Math.random): string[] {
  const own = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9_.]+/g, "").replace(/^[_.]+$/, "");
  const tint = colour.toLowerCase().replace(/[^a-z]/g, "") || "lake";
  const fit = (a: string, b: string) => a.slice(0, 30 - b.length) + b;
  const beside = (n: string) => (own ? fit(own, `_${tint}${n}`) : fit(tint, n));
  return [...new Set([(own || tint).slice(0, 30).padEnd(3, "1"), beside(""), beside("2"), beside("3"), beside("4"), beside(String(100 + Math.floor(any() * 900)))])];
}
