// What the page keeps on the phone (docs/PLAN-guests.md, slice 1): you, and each game you're in. Its own names, none of them the app's, and
// never needed: with nothing kept (a private window), a game lasts as long as the page does.
import type { GameOn } from "../../rooms/src/protocol";
import { faceUri } from "../new/ui/face-art";
import { faceFrom } from "../lib/faces";
import { readHere, readTonight, writeTonight } from "../lib/party";
import { isPaletteColour } from "../lib/people";
import type { Saved } from "./alone";
import { fansOf, type Fans } from "./room/fans";
import type { Mine } from "./room/together";

const PRE = "gys-play:";
const GAMES = 8;

export interface Me {
  /** Their face, by its code (src/lib/faces.ts). */
  face: string;
  colour: string;
  name: string;
}

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(PRE + key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(PRE + key, JSON.stringify(v));
  } catch {
    // Full, or a private window.
  }
}

/** Whose fans you hear on Reddit in a public lobby, and how often (room/fans.ts): both teams' best till you say otherwise. */
export const readFans = () => fansOf(read<unknown>("reddit"));
export const writeFans = (x: Fans) => write("reddit", x);
/** The emoji you've said lately, the last first. */
export const readLately = () => ((x) => (Array.isArray(x) ? x.filter((e): e is string => typeof e === "string") : []))(read<unknown>("emoji"));
export const writeLately = (x: string[]) => write("emoji", x);

/** Whether you've asked for the numbers (room/numbers-parts.tsx): once tapped they're there for the night. */
export const readChart = (now: number) => now - (read<number>("chart") ?? 0) < 12 * 3_600_000;
export const writeChart = (on: boolean, now: number) => write("chart", on ? now : 0);

/** Who you are here: signed in, yourself as the app has you (src/lib/party.ts), or as you've changed it for tonight; else whoever this phone's was. One from when they
 *  were animals keeps their name and their color, and is dealt a face. */
export function readMe(): Me | null {
  const here = readHere();
  if (here) return readTonight(here) ?? { name: here.name, face: here.face, colour: here.colour };
  const m = read<Partial<Me> & { animal?: string }>("me");
  if (!m || typeof m !== "object") return null;
  return { face: faceFrom(m), colour: isPaletteColour(m.colour) ? m.colour : "#5089c9", name: typeof m.name === "string" ? m.name.slice(0, 15) : "" };
}
/** Signed in, it's for tonight, and never the next person's on this phone. `drawn`: the face as a picture, for the front page's line (src/front2/yours/line.js), which hasn't
 *  the drawing. `animal`: for a page from before, still open or come back to. */
export function writeMe(me: Me) {
  const here = readHere();
  if (here) writeTonight(here, me);
  else write("me", { ...me, drawn: faceUri(me.face, me.colour, 60), animal: "owl" });
}

/** Whether they've been asked what they're called, and went in: with no name, that's how they'd have it (who.tsx). */
export const readNamed = () => !!read<number>("named");
export const writeNamed = () => write("named", 1);

export const keyOf = (event: string, mode: Saved["mode"]) => `game:${event}:${mode}`;
export function readGame(event: string, mode: Saved["mode"]): Saved | null {
  const s = read<Saved>(keyOf(event, mode));
  return s?.v === 1 && Array.isArray(s.asked) ? { ...s, joined: s.joined ?? NaN } : null;
}
/** The other tab's news of the same game: whichever is further on has the plays, and an answer given in either counts. */
export function merge(mine: Saved, theirs: Saved | null): boolean {
  if (!theirs) return false;
  let changed = false;
  for (const a of theirs.asked) {
    const had = mine.asked.find((x) => x.q.id === a.q.id);
    if (!had) mine.asked.push(a);
    else if ((a.mine && !had.mine) || (a.gone && !had.gone) || (a.told && !had.told)) Object.assign(had, { mine: had.mine ?? a.mine, gone: had.gone || a.gone, told: had.told || a.told, seen: had.seen || a.seen });
    else continue;
    changed = true;
  }
  if (changed) mine.asked.sort((a, b) => a.q.at - b.q.at);
  if (theirs.upTo > mine.upTo) [mine.upTo, changed] = [theirs.upTo, true];
  if (!mine.first && theirs.first) [mine.first, changed] = [theirs.first, true];
  if (theirs.done && !mine.done) [mine.done, changed] = [true, true];
  return changed;
}
export function writeGame(s: Saved) {
  const key = keyOf(s.event, s.mode);
  write(key, s);
  // The oldest go: a few games is all anyone comes back to.
  const list = [key, ...(read<string[]>("games") ?? []).filter((k) => k !== key)];
  for (const k of list.slice(GAMES))
    try {
      localStorage.removeItem(PRE + k);
    } catch {}
  write("games", list.slice(0, GAMES));
}
/** The game you were last in, while it isn't over. */
export function lastGame(): Saved | null {
  const s = read<Saved>((read<string[]>("games") ?? [])[0] ?? "");
  return s?.v === 1 && !s.done && s.asked.some((a) => a.seen) ? s : null;
}
/** Played to the end already: not the next one offered. */
export const played = () => new Set((read<string[]>("games") ?? []).filter((k) => read<Saved>(k)?.done).map((k) => k.split(":")[1]));
export const onKept = (key: string, fn: () => void) => {
  const l = (e: StorageEvent) => e.key === PRE + key && fn();
  addEventListener("storage", l);
  return () => removeEventListener("storage", l);
};

// ---- a room ----

/** What this phone has of a room: its own key to its seat, made for that room alone, and what it's answered there. */
export interface KeptRoom {
  key: string;
  at: number;
  mine: Mine;
  game?: GameOn;
  /** Whose it is, as the door said. */
  host?: string;
  /** It's let this phone in: only then is there a place to go back to. */
  was?: boolean;
  /** They pressed Leave, or it's closed, or they were put out: it isn't brought up again (lib/rejoin.ts). Going back in is still their seat, and takes this off. */
  left?: boolean;
  /** Whoever's been muted here: a page that's opened again hasn't forgotten. */
  muted?: string[];
  /** Said whether its television's behind. */
  asked?: boolean;
  /** And whether the wait for it's right. */
  matched?: boolean;
  /** A public lobby. */
  open?: boolean;
  /** Its four letters, once it's said them: what its address is, and which one it is where a game has two. */
  letters?: string;
  /** This phone started it: what its game's own link comes back to (`ownRoom`). */
  own?: boolean;
}
const ROOMS = 6;
export const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (x) => x.toString(36).padStart(2, "0")).join("").slice(0, 32);
/** With storage shut (a private window), a room lasts as long as the page does. */
const held = new Map<string, KeptRoom>();
/** Whether this phone's been in it. */
export const wasIn = (code: string) => !!(held.get(code) ?? read<KeptRoom>(`room:${code}`))?.was;
/** Whether it was in it tonight, though the room's shut since: its letters find nobody, and this phone's still got its place, or what came of it. */
export const wasInTonight = (code: string, now: number) => ((k) => !!k?.was && now - k.at < 12 * 3_600_000)(held.get(code) ?? read<KeptRoom>(`room:${code}`));
/** The room this phone was in tonight: whoever closes the page and opens /play again has no letters to hand. */
export function lastRoom(now: number): string {
  const code = (read<string[]>("rooms") ?? []).find((c) => c.length === 4) ?? "";
  const k = code ? read<KeptRoom>(`room:${code}`) : null;
  return k?.was && !k.left && now - k.at < 5 * 3_600_000 ? code : "";
}
/** The public lobbies this phone's been in tonight, the last one it was in first; any it's left, after those. */
function lobbiesIn(now: number): [id: string, KeptRoom][] {
  const all = [...new Set([...held.keys(), ...(read<string[]>("rooms") ?? [])])].flatMap((id): [string, KeptRoom][] => ((k) => (k?.open && k.was && now - k.at < 8 * 3_600_000 ? [[id, k]] : []))(held.get(id) ?? read<KeptRoom>(`room:${id}`)));
  return all.sort((a, b) => Number(!!a[1].left) - Number(!!b[1].left) || b[1].at - a[1].at);
}
/** The public lobby this phone's in for a game: closed and opened again, it's the same one, with the same points. With two of them (a friend's letters), whichever it was in last. */
export const lobbyFor = (event: string, now: number): string => lobbiesIn(now).find(([, k]) => k.game?.event === event)?.[0] ?? "";
/** The one with these letters. */
export const lobbyWith = (letters: string, now: number): string => lobbiesIn(now).find(([, k]) => k.letters === letters)?.[0] ?? "";
/** The room of its own this phone has for a game that's on, so far as it knows: whether it's still open is the room's to say (room/start-this.tsx). */
export function ownRoom(event: string, now: number): string {
  const all = [...new Set([...(read<string[]>("rooms") ?? []), ...held.keys()])];
  return all.find((c) => c.length === 4 && ((k) => !!k?.own && k.game?.event === event && k.game.mode === "live" && now - k.at < 8 * 3_600_000)(held.get(c) ?? read<KeptRoom>(`room:${c}`))) ?? "";
}
/** That one's over. */
export function dropRoom(code: string) {
  held.delete(code);
  try {
    localStorage.removeItem(`${PRE}room:${code}`);
  } catch {}
}
/** Out of it for good, so far as they've said (`left`). One this phone was never in, or has let go of, has nothing to say it on. */
export const leftRoom = (code: string) => void (wasIn(code) && writeRoom(code, { left: true }));
export function readRoom(code: string): KeptRoom {
  const had = held.get(code) ?? read<KeptRoom>(`room:${code}`);
  if (had?.key) return (held.set(code, had), had);
  return { key: newKey(), at: Date.now(), mine: { answers: {}, told: [], behind: 0 } };
}
export function writeRoom(code: string, x: Partial<KeptRoom>) {
  const k = { ...readRoom(code), ...x, at: Date.now() };
  held.set(code, k);
  write(`room:${code}`, k);
  const list = [code, ...(read<string[]>("rooms") ?? []).filter((c) => c !== code)];
  for (const c of list.slice(ROOMS))
    try {
      localStorage.removeItem(`${PRE}room:${c}`);
    } catch {}
  write("rooms", list.slice(0, ROOMS));
}
