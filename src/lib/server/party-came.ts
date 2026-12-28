import { createHash, timingSafeEqual } from "node:crypto";
import type { Came } from "../../../rooms/src/protocol";
import { partyWords, type PartyHere } from "@/lib/visits";
import { areaSaid } from "@/lib/whereabouts";
import { gatherFor, growEvery, tellAdmins } from "./visits";
import { placeFrom } from "./whereabouts";

// Somebody's in the party game (gameyourshow.com/play), told to the site's admins as somebody on the site is (visits.ts; the user, 2026-12-27: "I want that for on the party game too"). The rooms are at
// Cloudflare and say so themselves (rooms/src/lobbies.ts `came`), each person once an evening, with the key this server and they share: LOBBIES_KEY here, DESK_KEY there. Nobody else's word is taken.
//
// A public lobby's alert says who, and a tap goes to it by its letters; more of them in the quarter of an hour after are the same one, grown. A friends' room is one alert, once, that says there's one for
// that game and how many are in it. No score is in either, nor known here. Where somebody in a public lobby is, by its region alone, is in the alert and kept nowhere.

interface Night {
  tag: string;
  from: number;
  here: PartyHere;
  next: string;
  sent: number;
  told: Set<string>;
  timer: NodeJS.Timeout | null;
}
const nights = ((globalThis as { __gysPartyCame?: Map<string, Night> }).__gysPartyCame ??= new Map());
/** Most games and rooms kept at once; the oldest goes. And a room's not told of again for this long. */
const MOST = 500;
const EVENING_MS = 12 * 60 * 60_000;

const digest = (x: string) => createHash("sha256").update(x).digest();
/** Whether it's the rooms asking: only they and this server have the key. */
export function fromTheRooms(authorization: string | null): boolean {
  const key = process.env.LOBBIES_KEY;
  return !!key && key.length >= 24 && timingSafeEqual(digest(authorization ?? ""), digest(`Bearer ${key}`));
}

const TEAM = /^[A-Za-z0-9 .'&-]{2,24}$/;
/** What the rooms said, or null for anything that isn't it. */
export function cameFrom(x: unknown): Came | null {
  const c = x as Came;
  if (!c || !/^\d{6,12}$/.test(c.event ?? "") || !Array.isArray(c.teams) || c.teams.length !== 2 || !c.teams.every((t) => typeof t === "string" && TEAM.test(t))) return null;
  const what = { event: c.event, teams: [...c.teams], at: Date.now() };
  const p = placeFrom(c.area);
  if (c.open === true) return { ...what, open: true, name: typeof c.name === "string" && c.name.trim() ? c.name.trim().slice(0, 15) : null, ...(typeof c.letters === "string" && /^[A-Z]{4}$/.test(c.letters) && { letters: c.letters }), ...(p.country && { area: { ...(p.region && { region: p.region }), country: p.country } }) };
  return c.open === false && typeof c.room === "string" && /^[\w+/=-]{6,40}$/.test(c.room) && Number.isInteger(c.n) && c.n > 0 && c.n < 1000 ? { ...what, open: false, room: c.room, n: c.n } : null;
}

export function partyCame(c: Came): void {
  const key = c.open ? `${c.event}:${c.letters ?? ""}` : `room:${c.room}`;
  let g = nights.get(key);
  // A lobby's is over in a quarter of an hour, and the next one buzzes. A room's was told: it only grows, while it's new.
  const old = !!g && c.at - g.from >= gatherFor();
  if (g && old && !c.open && c.at - g.from < EVENING_MS) return;
  if (!g || old) {
    const game = `${c.teams[0]} at ${c.teams[1]}`;
    g = { tag: `party-${digest(`${key}:${c.at}`).toString("hex").slice(0, 12)}`, from: c.at, here: c.open ? { game, who: [] } : { game }, next: c.open ? (c.letters ? `/${c.letters}` : `/play#join-${c.event}`) : "/play", sent: 0, told: new Set(), timer: null };
    nights.delete(key);
    nights.set(key, g);
    if (nights.size > MOST) nights.delete(nights.keys().next().value!);
  }
  if (c.open) g.here.who!.push({ name: c.name ?? null, at: c.at, area: c.area ? areaSaid({ region: c.area.region ?? null, country: c.area.country ?? null }) : null });
  else g.here.room = { at: c.at, n: c.n };
  if (g.timer) return;
  const now = g;
  g.timer = setTimeout(() => {
    now.timer = null;
    now.sent = Date.now();
    void tellAdmins(now.tag, now.told, (_reader, tz) => ({ ...partyWords(now.here, tz), next: now.next }));
  }, Math.max(0, g.sent + growEvery() - Date.now()));
  g.timer.unref();
}
