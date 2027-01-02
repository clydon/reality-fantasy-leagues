// Watch along's rules (docs/PLAN-new-design.md step 13 part 1; the mock's index.html openWatch and watching.js), kept pure so
// tests/watch-along.test.js can check them: which episode a watch along is for, what of the couch's reactions someone at a moment
// may be sent (30 seconds late and never early), the clock, and what a reaction may carry. The server (src/lib/server/watch-along.ts)
// and the screen (src/new/show/watch-along.tsx) both read these.

import { someNamed } from "./people-named";

/** Others' reactions arrive this long after their moment, never before it (the mock's SAFETY). */
export const LATE_MS = 30_000;
export type ReactionKind = "text" | "note" | "gif";
export const TEXT_MAX = 200;
/** No episode runs longer than six hours (the column's check). */
export const MAX_RUNTIME_MS = 6 * 3600_000;

export interface Gif {
  id: string;
  url: string;
  w: number;
  h: number;
  title: string;
}

/** A GIF's picture only from KLIPY's own media hosts (what /api/gifs hands out since 2026-10-31; server/gifs.ts), or GIPHY's for
 *  one sent before, so nothing else is put in front of the couch. */
export function gifUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length > 500) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (/^([a-z0-9-]+\.)*klipy\.com$/.test(u.hostname) || /^(media\d*|i)\.giphy\.com$/.test(u.hostname));
  } catch {
    return false;
  }
}

/** A GIF as it may be kept, or null for anything else. */
export function cleanGif(g: unknown): Gif | null {
  if (!g || typeof g !== "object") return null;
  const o = g as Record<string, unknown>;
  const id = typeof o.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(o.id) ? o.id : null;
  const dim = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) <= 2000 ? (v as number) : null);
  const w = dim(o.w);
  const h = dim(o.h);
  if (!id || !gifUrl(o.url) || !w || !h) return null;
  const title = typeof o.title === "string" ? o.title.replace(/\s+/g, " ").trim().slice(0, 100) : "";
  return { id, url: o.url, w, h, title };
}

/** A comment as it's kept: one line, tidied; null when there's nothing to it. */
export function cleanText(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const t = s.replace(/\s+/g, " ").trim();
  return t ? t : null;
}

/**
 * Which episode a watch along is for, from where you are (`mark`: the last episode you've seen; Infinity when you see
 * everything straight away), the latest episode that's started airing, the next one to air and the one on now: your next
 * episode once it's aired (on now: "live"), or the next to air when you're caught up ("soon": it opens at airtime). Null when
 * there's nothing to watch (the season's over and you've seen it, or nothing has a time).
 */
export function watchEpisode(o: { mark: number; latestAired: number; next: number | null; live: number | null }): { episode: number; status: "aired" | "live" | "soon" } | null {
  const status = (n: number) => (o.live === n ? "live" : "aired") as "aired" | "live";
  if (!Number.isFinite(o.mark)) {
    if (o.live) return { episode: o.live, status: "live" };
    if (o.next) return { episode: o.next, status: "soon" };
    return o.latestAired ? { episode: o.latestAired, status: "aired" } : null;
  }
  const n = Math.max(0, o.mark) + 1;
  if (n <= o.latestAired) return { episode: n, status: status(n) };
  if (o.next === n) return { episode: n, status: "soon" };
  return null;
}

/**
 * Whether someone may watch along episode `n`, and how it stands: one they've seen or their next one, once it's aired (or the next
 * to air, before its airtime: "soon"). A refusal says why, for the server's 403 or 409.
 */
export function mayWatch(n: number, o: { mark: number; latestAired: number; next: number | null; live: number | null }):
  | { ok: true; status: "aired" | "live" | "soon" }
  | { ok: false; status: 403 | 409; error: string } {
  if (Number.isFinite(o.mark) && n > Math.max(0, o.mark) + 1) return { ok: false, status: 403, error: `You're on Episode ${Math.max(0, o.mark) + 1}: watch along that one first` };
  if (n <= o.latestAired) return { ok: true, status: o.live === n ? "live" : "aired" };
  if (o.next === n) return { ok: true, status: "soon" };
  return { ok: false, status: 409, error: `Episode ${n} has no air time yet` };
}

/**
 * How far into an episode the couch's reactions may be sent to someone at `atMs`: LATE_MS behind them, and never past what has
 * aired (`airedForMs`: how long ago it first aired; null before then). -1 when nothing may be.
 */
export function othersThrough(atMs: number, airedForMs: number | null): number {
  if (airedForMs === null || airedForMs < 0 || !Number.isFinite(atMs)) return -1;
  const through = Math.min(Math.max(0, atMs), airedForMs, MAX_RUNTIME_MS) - LATE_MS;
  return through >= 0 ? through : -1;
}

/** "12:03", or "1:02:03" past an hour. */
export function runtimeText(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** A time typed as digits alone, its colons put in as it's typed ("2825" is 28:25, "10215" 1:02:15): a number pad has no colon. One pasted with them comes out the same. */
export function typedTime(v: string, most = 6): string {
  const d = v.replace(/\D/g, "").slice(0, most);
  return d.length <= 2 ? d : d.length <= 4 ? `${d.slice(0, -2)}:${d.slice(-2)}` : `${d.slice(0, -4)}:${d.slice(-4, -2)}:${d.slice(-2)}`;
}

/** "12:03" (or "12", "1:02:03") read back as milliseconds; null for anything else. */
export function parseRuntime(s: string): number | null {
  const parts = s.trim().split(":");
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.slice(1).some((n) => n > 59)) return null;
  const secs = nums.length === 1 ? nums[0] * 60 : nums.reduce((acc, n) => acc * 60 + n, 0);
  const ms = secs * 1000;
  return ms <= MAX_RUNTIME_MS ? ms : null;
}

/**
 * A watch along's clock: where it stood (`at`, ms into the episode), and since when it's been running (`since`, the wall clock
 * in ms; null while paused or in an ad break). Read at `now`.
 */
export interface Clock {
  at: number;
  since: number | null;
  /** A second of the night, on it (tv-clock.ts): none kept, and it's one. */
  pace?: number;
}

export function clockAt(c: Clock, now: number): number {
  return Math.min(MAX_RUNTIME_MS, c.since === null ? c.at : c.at + Math.round(Math.max(0, now - c.since) * (c.pace ?? 1)));
}

/** The place everything that comes by the clock is read, said and scored at. Past the end of somebody's own copy (`lengthMs`) that's past the end of the airing too
 *  (`slotMs`): a copy without the ads ends sooner, and what was timed to the show's last minutes has reached them all the same. */
export const placeAt = (at: number, lengthMs: number, slotMs: number): number => (at >= lengthMs ? at + Math.max(0, slotMs - lengthMs) : at);

export const runClock = (c: Clock, now: number): Clock => (c.since === null ? { ...c, since: now } : c);
export const stopClock = (c: Clock, now: number): Clock => ({ ...c, at: clockAt(c, now), since: null });
/** At another pace from now on. */
export const paceClock = (c: Clock, now: number, pace: number): Clock => ({ at: clockAt(c, now), since: c.since === null ? null : now, ...(pace !== 1 && { pace }) });
/** When it went out, as a read of its thread last said, and when that read came in. */
export type AirSaid = { at: number; of: number };
/** ...and another read's word on it: the later of the two holds. The reads are kept by the time they were asked around, which is itself worked out from this, so after the time's been corrected two of
 *  them can each send a phone back to the other; an older one never does. */
export const airSaid = (was: AirSaid | null, at: number | null | undefined, of: number): AirSaid | null => (at == null || at === was?.at || (was && of <= was.of) ? was : { at, of });
/** Moved by `byMs` (−10 s, +10 s) or set to `toMs`, running on if it was. */
export const moveClock = (c: Clock, now: number, to: { byMs: number } | { toMs: number }): Clock => {
  const at = Math.min(MAX_RUNTIME_MS, Math.max(0, "toMs" in to ? to.toMs : clockAt(c, now) + to.byMs));
  return { ...c, at, since: c.since === null ? null : now };
};

/**
 * How far behind the live airing someone on Live TV has fallen (they paused it, the user, 2026-12-16): `ms` so far, and since when
 * they've been paused (the wall clock; null while it plays). An ad break isn't behind: the airing goes on through it.
 */
export interface Lag {
  ms: number;
  since: number | null;
}
export const NO_LAG: Lag = { ms: 0, since: null };
export const lagAt = (l: Lag, now: number): number => l.ms + (l.since === null ? 0 : Math.max(0, now - l.since));
/** The clock moved by `byMs`: back is further behind, on catches up (never past live). */
export const moveLag = (l: Lag, now: number, byMs: number): Lag => ({ ms: Math.max(0, lagAt(l, now) - byMs), since: l.since === null ? null : now });

/** Starting an episode locks your picks for it; how long after they can be opened again (the lock-in route). Said by mistake, a minute whatever's happened since.
 *  Later than that it's only for somebody nothing about the episode has reached: its results aren't theirs yet (`mark`), and their phone has shown them nothing
 *  from it (`unseen`: no result, no friend's line, nothing of Reddit's from inside it). */
export const UNDO_LOCK_MS = 60_000;
export const undoLockFor = (o: { mark: number | null; episode: number; unseen: boolean }): number => (o.unseen && o.mark === o.episode - 1 ? Infinity : UNDO_LOCK_MS);

// ---------- who's on now (step 13 part 2) ----------

/** Someone is watching now while their open watch along's heartbeat is this recent (it sends one at least every BEAT_MS). */
export const PRESENT_MS = 45_000;
/** Not heard from for longer than that and never closed it: they've dropped off, and the couch is told so for this long. */
export const GONE_MS = 5 * 60_000;
/** Longer than that, for an evening: they're away, since the minute they were last heard from at. */
export const AWAY_FOR_MS = 3 * 3600_000;
/** A running watch along's poll is its heartbeat; a paused one (or in an ad break) says it's still open this often... */
export const BEAT_MS = 20_000;
/** ...for this long after it stopped, then it drops out of who's on now until its clock runs again. */
export const PAUSED_BEAT_FOR_MS = 10 * 60_000;
/** The running poll writes its heartbeat only when the last is older than this (a read otherwise). */
export const BEAT_WRITE_MS = 15_000;

// ---------- live nights (docs/PLAN-settle-once.md step 4a; src/lib/server/night.ts) ----------

/** The night's ask: how often while someone else on the couch is watching the episode along (or a together session's 3 s)... */
export const NIGHT_OTHERS_MS = 5000;
/** ...and running alone: what's new then is only what someone not watching along writes (a chat line, research's results). */
export const NIGHT_ALONE_MS = 15_000;
/** Read the night again at least this often while the clock runs, whatever the version says (a moment the reads didn't name). */
export const NIGHT_READ_MS = 60_000;
/** Who's on rides along with the ask this often (someone's heartbeat running out moves no version). */
export const NIGHT_ON_MS = 30_000;

// ---------- a copy without the ads (2026-12-16) ----------
// Reddit's comments are stamped with the broadcast's time, ads and all. Someone on a copy without the ads is that much further into
// the broadcast than their own clock says, so their place in it is estimated: the ads spread evenly over the episode, less a hold.
// The hold is what keeps it safe: just before a break none of that break's ads have been passed, so an even spread alone runs up to
// 7 minutes ahead. Over 20,000 made-up break patterns (scripts/dev-test/ads-hold.js) 6 minutes for a slot of up to 90 minutes, and 8
// past it, left a comment early in under 1 episode in 100. It's never less than your own clock.

/** A guess at a slot's show without its ads: 47 minutes of each 60, the long end, so the guess errs to fewer ads (behind, never ahead). */
export const guessCopyMs = (slotMs: number): number => Math.floor((slotMs / 60_000) * (47 / 60)) * 60_000;
export const holdMs = (slotMs: number) => (slotMs > 90 * 60_000 ? 8 : 6) * 60_000;
/** The shortest a copy can be of its slot (40% ads): a length typed under this is a slip. */
export const COPY_LEAST = 0.6;
export const copyTooShort = (copyMs: number, slotMs: number): boolean => copyMs < slotMs * COPY_LEAST;
/** A length that says something about the ads: under the slot, and not a slip. */
const stretches = (slotMs: number, copyMs: number | null): copyMs is number => copyMs != null && copyMs < slotMs && !copyTooShort(copyMs, slotMs);

/** How long the episode is on somebody's own clock, for its bar and its end: what they've said their player shows (`typedMs`), a slip aside; else as long as it was on TV. Never
 *  our guess: called over too soon it's wrong, a little late it isn't. */
export const lengthOn = (slotMs: number, typedMs: number | null): number => (typedMs != null && !copyTooShort(typedMs, slotMs) ? typedMs : slotMs);

// What the crowd says is held back by less than what friends do (holdMs): what's written in a break is about what came before it, so it's early only when it's of the show they haven't seen, and typing it
// took somebody most of a minute. Five and a half minutes, and a minute more on a long night, leaves over a minute of the show early in under 1 episode in 100 (scripts/dev-test/ads-hold.js).
const crowdHoldMs = (slotMs: number) => (slotMs > 90 * 60_000 ? 6.5 : 5.5) * 60_000;
// And near the end there's less to guess: what's left of theirs says how much of the ads has to have gone by. A hold alone kept everybody seven minutes short as it ended, and what the crowd said of who'd been
// voted out never came at all. How a night ends is measured (277 of Survivor's, January 2027, and two of them timed by hand against their threads): somebody's out with two minutes of it left, a last break of one
// to three minutes comes half a minute after, and then the goodbyes, under a minute of them. So with more than a minute left that break can still be to come, and it's the one that matters most: counted as gone
// by, the crowd names who it is before they've seen it. It names them most of a minute after. Before that, no more than a long break to every five minutes. Only of a length that's known: a guess doesn't know where the end is.
const [GOODBYES, LAST, NO_OTHER, APART, LONGEST, SPARE, STEP] = [60_000, 3 * 60_000, 4 * 60_000, 5 * 60_000, 4.5 * 60_000, 60_000, 30_000];
/** A length's in whole minutes, and there can be most of another one after it ("1:04" of 1:04:43). */
const AND_SOME = 40_000;
/** How long theirs is, as it's reckoned with: that, or our guess as it stands. */
const longOf = (slotMs: number, copyMs: number): number => (copyMs === guessCopyMs(slotMs) ? copyMs : Math.min(slotMs, copyMs + AND_SOME));
/** The ads still to come with `left` of the show to go, at the most. (Half a minute over each step, so what comes with it comes quickly and not all at once.) */
function adsToCome(left: number): number {
  const over = (x: number) => Math.min(1, Math.max(0, x) / STEP);
  const many = Math.max(0, left - GOODBYES - NO_OTHER) / APART, whole = Math.floor(many);
  return SPARE + (LAST - SPARE) * over(left - GOODBYES) + (whole + over((many - whole) * APART)) * LONGEST;
}

/** What they've told us of the ads by Too late? (tv-clock.ts): at this minute of theirs, at least this many had been by (ms). */
export interface AdsBy {
  at: number;
  ads: number;
}
/** From there on that many are behind them, and the rest are spread over what's left of it, held back again: there can be a quarter of an hour to the next break. As safe as the whole hold is (ads-hold.js): what they gave,
 *  kept whole for the rest of the evening, was over a minute early in half of them. */
const restHoldMs = (slotMs: number) => crowdHoldMs(slotMs) - (slotMs > 90 * 60_000 ? 1 : 2) * 60_000;
/** The rest of them, to a minute of what's left of it. */
const restOf = (slotMs: number, copyMs: number, by: AdsBy) => Math.max(0, slotMs - copyMs - by.ads) / Math.max(1, copyMs - by.at);

/** How far into the broadcast (ads and all) someone `at` ms into their copy surely is; `copyMs` null: their copy has the ads. */
export function broadcastAt(at: number, slotMs: number, copyMs: number | null, by: AdsBy | null = null): number {
  if (!stretches(slotMs, copyMs)) return at;
  const long = longOf(slotMs, copyMs), even = Math.floor((at * slotMs) / long - crowdHoldMs(slotMs));
  const told = by && at >= by.at ? at + by.ads + Math.max(0, Math.floor((at - by.at) * restOf(slotMs, long, by) - restHoldMs(slotMs))) : at;
  if (copyMs === guessCopyMs(slotMs)) return Math.max(at, even, told);
  // (Past their end is past the airing's.)
  return Math.max(at, even, told, Math.floor(at + (slotMs - long) - adsToCome(long - at)));
}

/** The other way: where in their copy a broadcast moment falls (never past where broadcastAt let it in). */
export function copyAt(aired: number, slotMs: number, copyMs: number | null, by: AdsBy | null = null): number {
  if (!stretches(slotMs, copyMs)) return aired;
  // (Before the ads they've told us of: as if those had been spread evenly up to there, so what was said first is first, and a minute of it is still most of a minute.)
  if (by && aired <= by.at + by.ads) return Math.min(copyAt(aired, slotMs, copyMs), Math.floor((aired * by.at) / (by.at + by.ads)));
  const even = Math.min(aired, Math.floor(((aired + crowdHoldMs(slotMs)) * longOf(slotMs, copyMs)) / slotMs));
  if ((copyMs === guessCopyMs(slotMs) && !by) || even <= 0) return even;
  // The first moment of theirs that's as far on: broadcastAt only ever goes up.
  let [low, high] = [0, Math.ceil(even) + 1];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (broadcastAt(mid, slotMs, copyMs, by) >= aired) high = mid;
    else low = mid + 1;
  }
  return Math.min(even, low);
}

/** Channels with no ads of their own, and streaming services: what's said there runs with the show, so there's nothing to spread. */
const AD_FREE = /^(bbc|cbbc|cbeebies|pbs|hbo|showtime|starz|cinemax|max$|abc tv|abc iview|netflix|prime video|amazon|apple tv|disney\+|hulu|stan$|binge$|shudder|svt|nrk|dr ?\d|yle|npo|peacock$)|\+$|iplayer|\.com$/i;
/** Whether its airing had ads: true or false as its channel is known for, null when its channel isn't known (nothing's guessed then). */
export const airedWithAds = (network: string | null | undefined): boolean | null => (network?.trim() ? !AD_FREE.test(network.trim()) : null);

export type WatchMode = "stream" | "live";

/** Someone else's open watch along, as the server read it: where their clock was (`at`, ms into the episode) and how it runs. */
export interface Watcher {
  userId: string;
  name: string;
  episode: number;
  mode: WatchMode;
  at: number;
  running: boolean;
  ad: boolean;
  /** What's known of their copy, where anything is: how long it is, or, on the airing itself, how long that had been on as this was read (two-copies.ts: how far
   *  apart two people are goes by the airing). */
  copy?: number | null;
  aired?: number | null;
  /** The most of the show itself they can have seen (tv-clock.ts shownBy): of somebody who skips the ads. */
  show?: number | null;
  /** A second of ours, on theirs. */
  pace?: number;
}
/** Away: left it a while ago and not come back. `at`: where their clock was. */
export interface LeftAt {
  userId: string;
  name: string;
  at: number;
}

/** Someone who was on it a moment ago and never closed it: heard from `agoMs` ago. `pausedAt`: their clock stood there (a paused watch
 *  along stops saying it's open after ten minutes, so they may only be out of the room); null, it was running and the phone went. */
export interface Dropped {
  userId: string;
  name: string;
  agoMs: number;
  pausedAt: number | null;
}

/** Where a watcher's clock is `sinceMs` after it was read. */
export const watcherAt = (w: { at: number; running: boolean; pace?: number }, sinceMs: number): number => Math.min(MAX_RUNTIME_MS, w.running ? w.at + Math.round(Math.max(0, sinceMs) * (w.pace ?? 1)) : w.at);

/** How far someone's clock is from yours: "40s ahead", "1:20 behind", or "with you" within a few seconds. */
export function offsetText(diffMs: number): string {
  const s = Math.round(Math.abs(diffMs) / 1000);
  if (s <= 3) return "with you";
  return `${s < 60 ? `${s}s` : runtimeText(s * 1000)} ${diffMs > 0 ? "ahead" : "behind"}`;
}

/** Watching it live, the clock's the airing's own: how long it's been on, less how far behind theirs runs. Null before it's aired. */
export const liveAt = (airedForMs: number | null, behindMs = 0): number | null => (airedForMs === null || airedForMs < 0 ? null : Math.max(0, Math.min(airedForMs, MAX_RUNTIME_MS) - behindMs));

/** "riley and sam", "riley, sam and 2 more". */
export const namesLine = (names: string[]): string => someNamed(names);

/** "riley is watching now", "riley and sam are watching now" (who on the couch has this episode's watch along open). */
export function nowLine(names: string[]): string {
  return names.length ? `${namesLine(names)} ${names.length === 1 ? "is" : "are"} watching now` : "";
}

// ---------- watching together (step 13 part 3) ----------

/** An open together watch along asks whether its clock moved this often (with the reactions, while it runs). */
export const TOGETHER_POLL_MS = 3000;
/** Stopped and unchanged this long (everyone's gone for snacks), it asks only every TOGETHER_SLOW_MS... */
export const TOGETHER_SLOW_AFTER_MS = 10 * 60_000;
export const TOGETHER_SLOW_MS = 30_000;
/** ...and after this long, not at all (you drop out of who's on now) until you tap something or come back to the tab. */
export const TOGETHER_STOP_AFTER_MS = 60 * 60_000;
/** "3, 2, 1": a shared start's clock begins this long after the tap, the same moment on every phone in it. */
export const COUNTDOWN_MS = 5000;
/** A shared start can be started this long before its planned time (and the live airing at its airtime). */
export const START_EARLY_MS = 15 * 60_000;
/** Whether a planned night's watch along is open: the live airing has started, or a shared start is 15 minutes off (or past). */
export const nightDue = (night: { how: string; startsAt: string }, now: number) => Date.parse(night.startsAt) - (night.how === "live" ? 0 : START_EARLY_MS) <= now;

export type TogetherChange = "start" | "pause" | "resume" | "ad" | "show" | "move";
export const TOGETHER_CHANGES: readonly TogetherChange[] = ["start", "pause", "resume", "ad", "show", "move"];

/**
 * What the last change to a together session's clock says (the mock's pause bar): "riley paused for everyone", "You started an ad
 * break for everyone". `by` null: nobody did, it stopped when everyone had left.
 */
export function changeLine(c: { what: TogetherChange; by: string | null; mine: boolean; at: number }): string {
  const who = c.mine ? "You" : (c.by ?? "");
  if (!c.mine && !c.by) return c.what === "pause" ? "It stopped when everyone left" : "";
  switch (c.what) {
    case "start":
      return `${who} started it for everyone`;
    case "pause":
      return `${who} paused for everyone`;
    case "resume":
      return `${who} resumed it for everyone`;
    case "ad":
      return `${who} started an ad break for everyone`;
    case "show":
      return `${who} ended the ad break for everyone`;
    case "move":
      return `${who} moved everyone to ${runtimeText(c.at)}`;
  }
}

/**
 * A together session's clock (read by the server at `at`, running or not, starting in `startsInMs` for a "3, 2, 1") as this phone's
 * Clock, read `now`. Kept as the phone has it when both run within `slackMs` of each other, so a poll doesn't nudge it for nothing.
 */
export function adoptClock(local: Clock | null, remote: { at: number; running: boolean; startsInMs: number }, now: number, slackMs = 1500): Clock {
  if (!remote.running) return { at: remote.at, since: null };
  if (remote.startsInMs > 0) return { at: remote.at, since: now + remote.startsInMs };
  if (local && local.since !== null && local.since <= now && Math.abs(clockAt(local, now) - remote.at) <= slackMs) return local;
  return { at: remote.at, since: now };
}

/**
 * Whether you've said you've seen an episode since its watch along began (`mine`: the show as your home has it): then it's over, however
 * its clock stands. Never one put on again (`again`: seen already as it began), nor on a show whose mark moves by itself as it airs (you
 * may be watching that one now). One kept from before `again` was doesn't say: a running clock is taken for someone watching.
 */
export function seenSince(v: { episode: number; clock: Clock; again?: boolean }, mine: { seenThrough: number | null; keepUp: string } | null | undefined): boolean {
  if (!mine || mine.keepUp === "auto" || mine.seenThrough == null || mine.seenThrough < v.episode) return false;
  return !(v.again ?? v.clock.since !== null);
}
