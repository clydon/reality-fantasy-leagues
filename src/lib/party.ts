import { sayFills } from "./apart";
import { dealtFace, faceFrom, faceSeed, partsOf } from "./faces";
import type { NextShow } from "./game/on-next";
import { colourOf, isPaletteColour } from "./people";

// What the party (gameyourshow.com/play: src/play) and the app leave each other on the phone (docs/PLAN-guests.md, "A night kept"). They're on one address,
// so they share its storage, and that's how the party knows somebody who's signed in without asking us: the app writes down who, as it opens. Nothing here
// asks for anything but `sendNight`, for somebody signed in or as they tap Keep this night, and `readPartyGames` and `readPartyPictures`, for somebody signed
// in (a GIF being looked for besides); and `readPartyShows`, for anybody, which says nothing of them. That's all a party's page ever says to our server. A phone with storage off (a private window) has none of it, and the party's as it was.

/** Who's signed in on this phone, as the app wrote it down. `id` stays on the phone and goes to our server: never to a room. */
export interface Here {
  id: string;
  name: string;
  /** Their face, by its code (faces.ts). */
  face: string;
  colour: string;
  /** What a party's page from before faces needs to find here to know they're signed in. */
  animal?: string;
}
export interface NightPerson {
  name: string;
  /** By its code. A night kept before faces has an animal in its place, and whoever draws it deals them one: `faceFrom`. */
  face: string;
  colour: string;
  points: number;
  /** Null: everybody level, or only watching. */
  place: number | null;
  you?: true;
}
/** A night as the last page had it. No talk. */
export interface Night {
  letters: string;
  /** When the room's game was started, by the room's clock: the same on every phone in it. */
  started: number;
  /** When this was so. */
  at: number;
  event: string;
  mode: "live" | "back";
  /** Kickoff. */
  starts: number;
  /** Away first. */
  teams: [name: string, colour: string][];
  score: [number, number];
  /** The game's end; the host's; the game was called off; or they'd left before any of those. */
  end: "final" | "early" | "off" | "left";
  /** They answered one at least; `right` of `of`, of those that were settled. */
  played: boolean;
  right: number;
  of: number;
  /** The longest shot they had right: what came of it, what they'd said, its chance and what it won. */
  best: { what: string; said: string; pc: number; win: number } | null;
  /** Everybody, as the table had them, you too. */
  people: NightPerson[];
}
export const isOver = (n: Pick<Night, "end">) => n.end !== "left";

/** A night on the phone: whose it is (null: nobody was signed in), and whether our server has it. */
export interface OnPhone {
  night: Night;
  for: string | null;
  saved?: { id: string; sig: string };
  /** It won't have it, however often it's asked. */
  no?: true;
  /** Why it isn't kept yet, in our server's words: a day has room for so many. */
  held?: string;
  /** "I have an account" was tapped for it, then. */
  asked?: number;
  /** Said with the tap that makes an account, so the same tap heard twice, or in two tabs, makes one. */
  once?: string;
}

const PRE = "gys-play:";
export const HERE = `${PRE}who`;
/** The party's own changes to who you are, for the night. */
export const FOR_TONIGHT = `${PRE}me-in`;
const LIST = `${PRE}nights`;
export const nightKey = (letters: string) => `${PRE}night:${letters}`;
/** As many as anybody comes back to. */
const MOST = 8;
/** Somebody who's been gone from a night this long isn't coming back to it. */
export const GONE_MS = 5 * 3_600_000;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    if (v == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // Off, or full.
  }
  if (typeof dispatchEvent === "function") dispatchEvent(new Event(SAID));
}
/** Something here's been written, in this tab. */
const SAID = "gys-party";
export function onParty(fn: () => void) {
  addEventListener(SAID, fn);
  addEventListener("storage", fn);
  return () => {
    removeEventListener(SAID, fn);
    removeEventListener("storage", fn);
  };
}

// ---- who's here ----

/** Somebody as a party has people: a first name, a face and a colour. Their initial, or a photo, is their face there: it's what everybody else in the
 *  room would see. */
export const asHere = (u: { id: string; name: string; face?: string | null; colour?: string | null }): Here => ({
  id: u.id,
  name: (u.name.trim().split(/\s+/)[0] ?? "").slice(0, 15),
  face: faceSeed(u.id, u.face ?? null) ?? dealtFace(u.id),
  colour: colourOf(u.id, u.colour),
  animal: "owl",
});
const isHere = (w: Here | null): w is Here => !!w && typeof w.id === "string" && !!w.id && typeof w.name === "string" && isPaletteColour(w.colour);
export const readHere = (): Here | null => ((w) => (isHere(w) ? (partsOf(w.face) ? w : { ...w, face: faceFrom(w) }) : null))(read<Here>(HERE));
/** Null: nobody is any more, and what they'd called themselves in the party goes with it. */
export function writeHere(w: Here | null) {
  const had = read<Here>(HERE);
  if (w && had && JSON.stringify(had) === JSON.stringify(w)) return;
  if (!w || had?.id !== w.id) write(FOR_TONIGHT, null);
  write(HERE, w);
}

/** What somebody signed in has changed about themselves for tonight, on this page alone: tomorrow they're themselves again. */
export function readTonight(me: Here, now = Date.now()): { name: string; face: string; colour: string } | null {
  const x = read<{ of: string; at: number; me: { name: string; face?: string; colour: string } }>(FOR_TONIGHT);
  // (Changed on a page from when they were animals: the name and the color stand, and the face is their own.)
  return x?.of === me.id && now - x.at < 12 * 3_600_000 ? { name: x.me.name, face: partsOf(x.me.face) ? x.me.face! : me.face, colour: x.me.colour } : null;
}
export const writeTonight = (me: Here, x: { name: string; face: string; colour: string }, now = Date.now()) =>
  write(FOR_TONIGHT, x.name === me.name && x.face === me.face && x.colour === me.colour ? null : { of: me.id, at: now, me: { name: x.name, face: x.face, colour: x.colour, animal: "owl" } });

// ---- the nights ----

export const readNight = (letters: string) => read<OnPhone>(nightKey(letters));
export const nights = (): OnPhone[] => (read<string[]>(LIST) ?? []).flatMap((l) => readNight(l) ?? []);
/** The last one that's over and hasn't been kept, for whoever has this phone now: the way back to it from the door. */
export const lastNight = (me: string | null): Night | null => ((x) => (x && isOver(x.night) && !x.saved && !x.no && (x.for === null || x.for === me) ? x.night : null))(nights()[0]);
/** What the server's been told of it, or would be. */
export const sigOf = (n: Night) => JSON.stringify([n.end, n.score, n.people.map((p) => [p.name, p.points, p.place])]);
export const isSaved = (x: OnPhone) => x.saved?.sig === sigOf(x.night);
function put(x: OnPhone) {
  const l = x.night.letters;
  write(nightKey(l), x);
  const list = [l, ...(read<string[]>(LIST) ?? []).filter((y) => y !== l)];
  for (const old of list.slice(MOST)) write(nightKey(old), null);
  write(LIST, list.slice(0, MOST));
}
/** The night as it stands. It's whoever's it was as it began: somebody who signs in on this phone after doesn't have it without saying so. */
export function noteNight(night: Night): OnPhone {
  const had = readNight(night.letters);
  const same = had?.night.started === night.started ? had : null;
  // Left, and come back to since it was over: the end of it stands.
  if (same && isOver(same.night) && !isOver(night)) return same;
  const x: OnPhone = same ? { ...same, night } : { night, for: readHere()?.id ?? null };
  if (!same || sigOf(same.night) !== sigOf(night)) put(x);
  return x;
}
export const change = (letters: string, more: Partial<OnPhone>) => ((x) => x && put({ ...x, ...more }))(readNight(letters));

/** Whether our server should have this one by now, for whoever's signed in. */
export const isDue = (x: OnPhone, me: string, now = Date.now()) => x.for === me && !x.no && !isSaved(x) && (isOver(x.night) || now - x.night.at > GONE_MS);

/** What a tap has to say besides: it's theirs after all, and where there's no account, who to make one for. */
export interface Tap {
  make?: { name: string; face: string; colour: string };
}
export type Sent = { ok: true; made: boolean } | { ok: false; why: "signal" | "out" | "full" | "no"; say?: string };
/** Our server's told of it. The only thing the party ever asks of it but your own games, your couch's pictures and a GIF you're looking for (below). */
export async function sendNight(letters: string, tap?: Tap): Promise<Sent> {
  const x = readNight(letters);
  if (!x) return { ok: false, why: "no" };
  const once = tap?.make ? (x.once ?? Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join("")) : undefined;
  if (once && !x.once) change(letters, { once });
  let r: Response;
  let m: { id?: string; here?: Here; fills?: boolean; made?: boolean; error?: string; why?: string };
  try {
    // keepalive: it goes though the page is closed under it.
    r = await fetch("/api/party/nights", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ night: x.night, for: x.for, ...(tap && { tap: true, ...(tap.make && { make: tap.make, once }) }) }) });
    m = await r.json();
  } catch {
    return { ok: false, why: "signal" };
  }
  if (r.ok && m.id && isHere(m.here ?? null)) {
    writeHere(m.here!);
    sayFills(m.fills);
    change(letters, { for: m.here!.id, saved: { id: m.id, sig: sigOf(x.night) }, once: undefined, asked: undefined, held: undefined });
    return { ok: true, made: !!m.made };
  }
  // Signed out, or somebody else is in: what the phone had written down isn't so.
  if (r.status === 401 || m.why === "other") return writeHere(null), { ok: false, why: "out" };
  if (r.status === 400 || r.status === 413) return change(letters, { no: true }), { ok: false, why: "no", say: m.error };
  if (r.status === 429 || r.status === 403 || r.status === 409) {
    if (!tap) change(letters, { held: m.error });
    return { ok: false, why: "full", say: m.error };
  }
  return { ok: false, why: "signal" };
}
/** Whatever's waiting goes, one at a time: nights that ended with no signal, or were left for good. */
export async function sendWaiting(me: string) {
  for (const x of nights()) if (isDue(x, me)) if (!(await sendNight(x.night.letters)).ok) return;
}

// ---- the couch line ----

/** A game of yours on the match-up the party's on, as far as this phone's got (src/lib/server/party-games.ts). */
export interface PartyGame {
  id: string;
  /** Your couch's name; null for a game of nobody's couch, or of one you're a guest in. */
  couch: string | null;
  name: string;
  /** "2nd", "Tied 2nd"; null where it can't be said yet. */
  place: string | null;
  points: string | null;
  /** Yours who are playing in it, and what each has. */
  people: { name: string; points: string | null; bench?: true; /** ESPN's id for them, which their picture's found by; null for anybody it hasn't got. */ athlete: string | null }[];
  /** Who you said would win. */
  pick: string | null;
  table: { place: number; name: string; points: string | null; you?: true; /** What their face is drawn from (lib/faces.ts faceSeed); null: their initial. */ face: string | null; colour: string }[];
  /** Its own page, in the app. */
  href: string;
}
/** Asked by somebody signed in, never by anybody else. "out": they aren't, after all. */
export async function readPartyGames(me: Here, o: { league: string; event: string; at: number; over: boolean }): Promise<PartyGame[] | "out" | null> {
  try {
    const r = await fetch(`/api/party/games?${new URLSearchParams({ league: o.league, event: o.event, at: String(Math.floor(o.at)), ...(o.over && { over: "1" }) })}`, { headers: { "x-gys-as": me.id } });
    if (r.status === 401) return "out";
    if (!r.ok) return null;
    const { games, fills } = (await r.json()) as { games: PartyGame[]; fills?: boolean };
    // Turned off on another phone, and the app not opened on this one since.
    sayFills(fills);
    return games;
  } catch {
    return null;
  }
}

// ---- a GIF, for a private room ----

/** KLIPY's, by way of our server, whose key it is: its strictest search, by somebody signed in, as they look for one. "out": they aren't, after all. */
export async function findGifs(me: Here, q: string): Promise<{ id: string; url: string; w: number; h: number; title: string; preview: string }[] | "out" | null> {
  try {
    const r = await fetch(`/api/party/gifs?${new URLSearchParams(q.trim() ? { q: q.trim() } : {})}`, { headers: { "x-gys-as": me.id } });
    if (r.status === 401) return "out";
    return r.ok ? ((await r.json()) as { gifs: { id: string; url: string; w: number; h: number; title: string; preview: string }[] }).gifs : null;
  } catch {
    return null;
  }
}

// ---- your couch's pictures for the teams ----

/** Your own couch's pictures for these teams (src/lib/server/couch-pictures.ts partyPictures), by the team's id: none for one it hasn't set. Asked by somebody
 *  signed in, never by anybody else, and never written down here: the next person on this phone isn't them. "out": they aren't signed in, after all. */
export async function readPartyPictures(me: Here, league: string, teams: string[]): Promise<Record<string, string> | "out" | null> {
  try {
    const r = await fetch(`/api/party/pictures?${new URLSearchParams([["league", league], ...teams.map((t) => ["team", t])])}`, { headers: { "x-gys-as": me.id } });
    if (r.status === 401) return "out";
    return r.ok ? ((await r.json()) as { pictures: Record<string, string> }).pictures : null;
  } catch {
    return null;
  }
}

// ---- what's coming up ----

/** What's coming up on TV, for the door (src/lib/server/party-shows.ts): the same for everybody, asked by anybody, with nothing said of who's asking. None if it can't be had. */
export async function readPartyShows(): Promise<NextShow[]> {
  try {
    const r = await fetch("/api/party/shows", { credentials: "omit" });
    const { shows } = r.ok ? ((await r.json()) as { shows?: NextShow[] }) : {};
    return Array.isArray(shows) ? shows : [];
  } catch {
    return [];
  }
}
