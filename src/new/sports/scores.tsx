"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Eye } from "lucide-react";
import { useProfile, useSportsHeld, useSportsRecordings } from "../data";
import { toast } from "../ui/toast";
import { onBehind, useLeftPlaces, type Left } from "./place";

// Sports scores too (docs/PLAN-start-a-game-gpt.md, "Sports spoilers: Hide scores" and the user's calls of 2026-11-09): with it
// on, a game that has begun says only when it started (never live or final, its clock, period, overtime, score, winner or a team's
// record) until that person taps its Show the score, which shows that one game everywhere for the visit (this tab's session).
// Every sports screen goes through `useGameScore`; nothing draws a score, a result or a record without it. The tap also tells the
// server (POST /api/sports/shown), so a season you follow with that game moves its mark and its results come in.

const KEY = "gys-shown-scores";
const listeners = new Set<() => void>();
let shown: Set<string> | null = null;

function read(): Set<string> {
  if (shown) return shown;
  try {
    shown = new Set(JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as string[]);
  } catch {
    shown = new Set();
  }
  return shown;
}

/** BACKLOG 471: who asks before a score is shown (sports/show-ask.tsx, mounted with the shell): your games at your own pace that
 *  showing it would lock in. Null until it's mounted (a page without it shows at once). */
let asker: ((id: string, league: string, n?: number, week?: string | null) => Promise<"show" | "lock" | "no">) | null = null;
export function setShowAsker(f: typeof asker) {
  asker = f;
}

/** Lane 6 part 59: what a shown score changes is read again once the server has it, whoever showed it (the NHL live test: sam skipped to
 *  live and the header said 3-0 while his Squares card still hid the two periods' pays he'd passed). Mounted with the asker. */
let reread: (() => void) | null = null;
export function setShownReread(f: typeof reread) {
  reread = f;
}

/** Shown on this phone, for the visit: every screen that asks, at once. */
function showHere(ids: string[]) {
  const s = new Set(read());
  for (const id of ids) {
    dropped.delete(id);
    noteSeen(id);
    s.add(id);
  }
  shown = s;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* private mode: kept in memory for the visit */
  }
  listeners.forEach((l) => l());
}

/** The server told of one shown. Kept going if the page is left, and asked once more if it didn't get through: reaching the end shows it, which is
 *  just when people close the app, and this phone then had the score while the server still hid what it settled (the live test of 12-22). One taken back
 *  before its turn came isn't told. */
async function tellShown(id: string, league: string, lockIn = false): Promise<void> {
  const tell = async () => dropped.has(id) || (await fetch("/api/sports/shown", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ league, event: id, ...(lockIn ? { lockIn: true } : {}) }), keepalive: true }).then((r) => r.ok || r.status < 500, () => false));
  if (!(await tell())) await new Promise((r) => setTimeout(r, 2000)).then(tell);
}

/** Show this game's score for the visit (and tell the server, for the seasons you follow with it). Resolves once the server has it
 *  (a page counting the game from then on reads again after it: game-page.tsx). Asks first where it would lock in a game of yours at
 *  your own pace (the asker): "no" shows nothing (false); "lock" shows it and counts it watched there. */
export async function showScore(id: string, league?: string, o: { asked?: boolean; lockIn?: boolean } = {}): Promise<boolean> {
  if (!o.asked && asker && league) {
    const said = await asker(id, league).catch(() => "show" as const);
    if (said === "no") return false;
    return showScore(id, league, { asked: true, lockIn: said === "lock" });
  }
  showHere([id]);
  if (!league) return true;
  await tellShown(id, league, o.lockIn);
  reread?.();
  return true;
}

/** Several games' scores at once (a held row's Show: a week's hidden results, glance-words.tsx HeldShow; a league's Show all, held.tsx), asked once,
 *  on the first: "no" shows none; "lock" shows them all and counts them watched. All of them show here in one go (`here`: that moment); the server is told
 *  of each after that, and what they change is read again once, not once a game. */
export async function showScores(ids: string[], league?: string, o: { later?: string[]; week?: string | null; here?: () => void } = {}): Promise<boolean> {
  if (!ids.length) return false;
  // How many it shows, for the ask's words (lane 6 part 8: a week's Show named one of its games); a week's, by its name.
  const said = asker && league ? await asker(ids[0], league, ids.length, o.week ?? null).catch(() => "show" as const) : "show";
  if (said === "no") return false;
  showHere([...ids, ...(o.later ?? [])]);
  o.here?.();
  if (!league) return true;
  // (One after another: each moves a season's mark as far as what's been shown before it lets it.)
  for (const id of ids) await tellShown(id, league, said === "lock");
  // Lane 6 part 9 (the main session's call): a week's Show covers its games still to kick off, shown as they play (never locked in
  // ahead: the lock-in goes with a game begun).
  for (const id of o.later ?? []) await tellShown(id, league);
  reread?.();
  return true;
}

// The games you've shown, from your account (the spoiler shield, BACKLOG 427: GET /api/sports/held), into this visit's: a reveal on
// another phone, or before today, holds here too. One taken back this visit (Hide again) stays taken back whatever the read said.
const dropped = new Set<string>();
function seedShown(ids: string[]) {
  const s = new Set(read());
  let grew = false;
  for (const id of ids)
    if (!dropped.has(id) && !s.has(id)) {
      s.add(id);
      grew = true;
    }
  if (!grew) return;
  shown = s;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* private mode: kept in memory for the visit */
  }
  listeners.forEach((l) => l());
}

/** Take a just-shown game back (the spoiler shield's Hide again, a mis-hold's undo): held again for this visit and the next. Only
 *  this phone's record: a season you follow already told by showScore keeps its mark. */
export function unshowScore(id: string, league?: string) {
  dropped.add(id);
  if (league) void fetch("/api/sports/shown", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ league, event: id }), keepalive: true }).then(() => reread?.(), () => {});
  const s = new Set(read());
  if (!s.delete(id)) return;
  shown = s;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* private mode: kept in memory for the visit */
  }
  try {
    const kept = seenStore();
    if (id in kept) {
      delete kept[id];
      localStorage.setItem(SEEN, JSON.stringify(kept));
    }
  } catch {
    /* storage off: it stays held for this visit */
  }
  // A new set, so a hook reading it sees the change.
  if (seenAtLoad?.has(id)) seenAtLoad = new Set([...seenAtLoad].filter((x) => x !== id));
  listeners.forEach((l) => l());
}

// The games you've seen on an earlier visit (docs/PLAN-sports-couch.md A1: a final stays on the hub's scores strip until you've
// seen it): this phone's, kept a few days. A per-phone convenience, so localStorage: lost, a final shows again for its 36 hours.
const SEEN = "gys-seen-games";
const SEEN_KEEP_MS = 4 * 86_400_000;
let seenAtLoad: Set<string> | null = null;

function seenStore(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

/** You've seen this game's score (shown it, or watched it live on the strip): for this visit, and so a later visit drops its final. */
export function noteSeen(id: string) {
  const s = new Set(read());
  if (!s.has(id)) {
    s.add(id);
    shown = s;
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...s]));
    } catch {
      /* private mode: kept in memory for the visit */
    }
    listeners.forEach((l) => l());
  }
  try {
    const now = Date.now();
    const kept = Object.fromEntries(Object.entries(seenStore()).filter(([, at]) => now - at < SEEN_KEEP_MS));
    if (!kept[id]) localStorage.setItem(SEEN, JSON.stringify({ ...kept, [id]: now }));
  } catch {
    /* storage off: a final shows again next visit, for its 36 hours */
  }
}

/** Whether you saw this game on an earlier visit (seen, and not shown again this one): the strip is done with its final. */
export function seenBefore(id: string): boolean {
  if (typeof window === "undefined") return false;
  seenAtLoad ??= new Set(Object.keys(seenStore()));
  return seenAtLoad.has(id) && !read().has(id);
}

/** Behind on it now, on your own clock: seen by watching it live no longer counts, nor a score you'd asked for, which your account takes back
 *  with your place (server/sports/places.ts setPlace), as Hide again does: held for this visit, whatever the last read said. */
function forgetSeen(id: string) {
  dropped.add(id);
  const s = new Set(read());
  if (s.delete(id)) {
    shown = s;
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...s]));
    } catch {
      /* private mode: kept in memory for the visit */
    }
  }
  try {
    const kept = seenStore();
    if (id in kept) {
      delete kept[id];
      localStorage.setItem(SEEN, JSON.stringify(kept));
    }
  } catch {
    /* storage off */
  }
  if (seenAtLoad?.has(id)) seenAtLoad = new Set([...seenAtLoad].filter((x) => x !== id));
  listeners.forEach((l) => l());
}
onBehind(forgetSeen);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const NONE = new Set<string>();

/** The clock the sports screens are drawn at, moved on each minute (a game begins while you look). */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

// When a score shows for you: your switches (Settings' Hide sports scores, and a league's, a team's season's or one game's own, which go first), by
// one rule (lib/sports/hide.ts scoreWaits), read here and nowhere else on the phone. What a screen asks:
//   one game's score        useGameScore, useGameScores (whether it's held now: shown, aged out, as if live and your own clock too), or, where only
//                           the switches count, useScoreWaits
//   what adds games up      useHideSports(league), useSumsWait: a record, a table, a season's numbers. A team's own page counts the games it may tell
//                           (each by useGameScores) and covers the rest, so it asks nothing more
//   a season alone          useSeasonWaits (the guide's cards, which don't know their game)
//   the switch in Settings  useAccountHides, for the row that says it
// tests/score-switch.test.js lists who asks which: a screen that draws a score, or a sum of them, belongs on it.

/** Until the profile read answers, or if it fails: every score waits. Reading it as off for that moment drew a result someone hides on every sports
 *  screen (the hub's strip, the team sheet, a league's page; BACKLOG 254 k), so the safe side is the default and a shown result arrives a moment later. */
const UNKNOWN: ScoreSwitch = { hides: true, own: NO_OWN };
function useScoreSwitch(enabled = true): ScoreSwitch {
  const p = useProfile(enabled);
  return useMemo(() => (p.isFetched && p.data ? { hides: p.data.hideSportsScores, own: p.data.ownScores ?? NO_OWN } : UNKNOWN), [p.isFetched, p.data]);
}

/** Whether Settings' Hide sports scores is on: only for saying so. */
export const useAccountHides = (): boolean => useScoreSwitch().hides;

/** Whether a game's score waits for you by your switches alone, before what you've shown or seen (`id` null: a league's games in general). */
export function useScoreWaits(enabled = true): (g: { id: string | null; league: string | null }) => boolean {
  const s = useScoreSwitch(enabled);
  return useCallback((g) => scoreWaits(s, g), [s]);
}

/** Whether a sport's season's scores wait for you, where the season is all that's known. */
export function useSeasonWaits(enabled = true): (x: { seasonId: string; league: string | null }) => boolean {
  const s = useScoreSwitch(enabled);
  return useCallback((x) => seasonWaits(s, x), [s]);
}

/** Whether what adds a league's games up waits for you (a record, a table), asked of several leagues. The games you've shown and each league's window
 *  are only asked for where a game has a switch of its own. */
export function useSumsWait(enabled = true): (league: string | null) => boolean {
  const s = useScoreSwitch(enabled);
  const some = enabled && Object.values(s.own.leagues).some((l) => Object.values(l.games).some((g) => g.waits));
  const shown = useShownScores(some);
  const windows = useSportsHeld(some).data?.windows;
  return useCallback((league) => sumsWait(s, league, { shown, windowFrom: league && windows?.[league] ? Date.parse(windows[league]) : null }), [s, shown, windows]);
}
/** The same, of one league. */
export const useHideSports = (league: string | null, enabled = true): boolean => useSumsWait(enabled)(league);

/** Whether your switches are known yet (the profile read has answered, or failed). Until then a screen can't tell whether to
 *  hide, so it must neither show a result nor count one as seen (a live row's "watching it here is seeing it" would otherwise mark
 *  a hidden game seen in the moment before the setting arrives: the Scores tab's check, 2026-11-22). */
export function useHideSportsKnown(): boolean {
  return useProfile().isFetched;
}

/** And whether what you've shown is known too: with it, a game's score is held from you or it isn't. */
export function useHeldKnown(): boolean {
  const switches = useHideSportsKnown();
  return useSportsHeld(true).isFetched && switches;
}

/** The games shown: this visit's, and your account's (seeded once its read answers), wherever they're asked for. */
export function useShownScores(enabled = true): Set<string> {
  const ids = useSportsHeld(enabled).data?.shown;
  useEffect(() => {
    if (ids) seedShown(ids);
  }, [ids]);
  return useSyncExternalStore(subscribe, read, () => NONE);
}

export { begun, clockOf, dayOf, gameWords, isOn, isOver, type GameMoment } from "@/lib/sports/hide";
import { gameScoreFor, NO_OWN, scoreWaits, seasonWaits, sumsWait, type GameMoment, type GameScore as Score, type ScoreSwitch } from "@/lib/sports/hide";

/**
 * A game's words for you, with its Show the score. Held (not `open`) when: you hide sports scores; you're watching it as if live
 * (`recording`); or you're behind on your own clock in its watch along (`place`: "You're at Q2 0:00"). With holding off nothing
 * else is held, a final you haven't seen included (the user, 2026-12-20, ending BACKLOG 306's "Final · not seen" for anyone who
 * shows scores). Every held game opens the same sheet: Watch along, or Show the score.
 */
export function useGameScore(g: GameMoment | null): GameScore {
  return gameScoreOf(g, useScoreRules());
}

/** useGameScore for a list of games: one read of the rules, then each game's words by the same test (a list of your results holds
 *  each one exactly where its game's score is held: sports/results.tsx). */
export function useGameScores(enabled = true): (g: GameMoment | null) => GameScore {
  const rules = useScoreRules(enabled);
  return (g) => gameScoreOf(g, rules);
}

type GameScore = Score<Left>;
type ScoreRules = {
  switches: ScoreSwitch;
  shownSet: Set<string>;
  places: ReturnType<typeof useLeftPlaces>;
  recordings: { game: string }[] | undefined;
  /** Each league's hold window (ISO): a game that began before it counts as seen. Null until read: then every begun game is held. */
  windows: Record<string, string> | null;
};

/** What decides whether a game's score is held for you (useGameScore's), read once for a list of games. */
function useScoreRules(enabled = true): ScoreRules {
  // A game you're watching as if live (the design round's step 7) says only when it started, everywhere, whatever else is on,
  // until you've watched it. `enabled` false (nothing of yours a sport: the hub's league cards): none of its reads asked.
  const held = useSportsHeld(enabled);
  return { switches: useScoreSwitch(enabled), shownSet: useShownScores(enabled), places: useLeftPlaces(), recordings: useSportsRecordings(enabled).data?.recordings, windows: held.data?.windows ?? null };
}

/** Whether any of a league's games could be held from you now: its scores wait for you, or one of its games is being watched as if live, or you're behind on
 *  one. Where none could, nothing needs its week's games to be read first. (Until your recordings are known, one could.) */
export function useMayHold(league: string, enabled = true): boolean {
  const waits = useHideSports(league, enabled);
  const { data, isFetched } = useSportsRecordings(enabled);
  const places = useLeftPlaces();
  return waits || !isFetched || !!data?.recordings.some((r) => r.league === league) || Object.values(places).some((p) => p.mode === "synced");
}

/**
 * When the first of these games that's held for you began (ISO), or null when none is. `known`: false until Hide sports scores is known
 * (then nothing should be read yet). A league's own is held.tsx useHeldFrom, which knows which of its games to ask about.
 */
export function useFirstHeld(games: GameMoment[]): { from: string | null; known: boolean } {
  const rules = useScoreRules();
  const known = useHideSportsKnown();
  let from: string | null = null;
  for (const g of games) {
    const s = gameScoreOf(g, rules);
    if (s.started && !s.open && g.at && (!from || g.at < from)) from = g.at;
  }
  return { from, known };
}

/** The shield's rule (hide.ts gameScoreFor): held only inside its league's hold window (hold.ts: a weekly league's current week, a
 *  daily league's latest day), and with holding off, nothing held but your own clock's. */
function gameScoreOf(g: GameMoment | null, { switches, shownSet, places, recordings, windows }: ScoreRules): GameScore {
  const w = g?.league ? windows?.[g.league] : undefined;
  return gameScoreFor(g, { hidden: scoreWaits(switches, g ?? { id: null, league: null }), shown: !!g && shownSet.has(g.id), recording: !!g && !!recordings?.some((r) => r.game === g.id), place: g ? (places[g.id] ?? null) : null, windowFrom: w ? Date.parse(w) : null });
}

/**
 * Show (lane 6 part 5: one form everywhere a score is held, l6-p4-critique.md's "one act, four forms"): the eye and its outcome in
 * words, "Show score" for one game and "Show all" for several (how many is the row's or the head's to say: the check read a
 * number on the button as rows), a 36 px outline in a 44 px target. Asked first where it would lock
 * a game of yours in (showScores), then a toast with Hide again (a mis-tap has an easy undo: the user's rule). `name`: the game's,
 * for the toast ("Bills at Chiefs shown"). What's hidden wears the crossed eye (the Scores strip's tile, a card); the open eye is this button's alone.
 */
export function ShowButton({ ids, league, name, className = "", data, week = null, later = [], what = null, bare = false }: { ids: string[]; league?: string; name?: string | null; className?: string; data?: Record<string, string>; /** The eye alone, on a line with no room for its words (a week's games, each with everybody's picks). */ bare?: boolean; /** A week's Show (lane 6 part 9): its name ("Wk 10") on the button, the ask and the toast; `later`, its games still to kick off. */ week?: string | null; later?: string[]; /** The button's words when they name what's held ("Show Broncos D/ST": lane 6 part 10). */ what?: string | null }) {
  const [busy, setBusy] = useState(false);
  if (!ids.length) return null;
  const many = ids.length > 1;
  return (
    <button
      type="button"
      {...data}
      data-show-button={ids.length}
      aria-label={bare ? `Show ${name ?? "the score"}` : undefined}
      disabled={busy}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        setBusy(true);
        void showScores(ids, league, { later, week })
          .then((shown) => {
            if (!shown) return;
            toast(week ? `${week} shown, games to come too` : many ? `${ids.length} scores shown` : `${name ?? "Score"} shown`, { undo: () => [...ids, ...later].forEach((id) => unshowScore(id, league)), label: "Hide again" });
          })
          .finally(() => setBusy(false));
      }}
      className={`nd-press group inline-flex h-11 flex-none items-center disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-foreground ${className}`}
    >
      {bare ? (
        <Eye className="size-[18px] text-muted-foreground" aria-hidden />
      ) : (
        <span className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2.5 text-[13.5px] font-bold outline-1 -outline-offset-1 outline-edge">
          <Eye className="size-4" aria-hidden />
          {/* A week's says which (the part 8 check: "Show all" read as every score on the account). */}
          {what ?? (week ? `Show ${week}` : many ? "Show all" : "Show score")}
        </span>
      )}
    </button>
  );
}

/** Show the score on a game's own row (the team's schedule, a day's games): the one ShowButton for one game. */
export function ShowScore({ id, league, name, className = "" }: { id: string; league?: string; name?: string | null; className?: string }) {
  return <ShowButton ids={[id]} league={league} name={name} className={className} data={{ "data-show-score": id }} />;
}
