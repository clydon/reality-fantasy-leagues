"use client";

import { dayOnly } from "@/lib/game/day-only";
import { gifGoes } from "@/lib/game/told-night";
import { called } from "@/lib/game/cast-name.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Lock, Pause, Play, Plus, Send, Tv, Undo2, Users, X, type LucideIcon } from "lucide-react";
import {
  adoptClock,
  airedWithAds,
  BEAT_MS,
  broadcastAt,
  changeLine,
  clockAt,
  copyAt,
  copyTooShort,
  COUNTDOWN_MS,
  guessCopyMs,
  lengthOn,
  LATE_MS,
  lagAt,
  liveClock,
  moveClock,
  moveLag,
  namesLine,
  NIGHT_ALONE_MS,
  NIGHT_ON_MS,
  NIGHT_OTHERS_MS,
  NIGHT_READ_MS,
  NO_LAG,
  offsetText,
  parseRuntime,
  PAUSED_BEAT_FOR_MS,
  placeAt,
  runClock,
  runtimeText,
  nightDue,
  START_EARLY_MS,
  stopClock,
  TEXT_MAX,
  TOGETHER_POLL_MS,
  TOGETHER_SLOW_AFTER_MS,
  TOGETHER_SLOW_MS,
  TOGETHER_STOP_AFTER_MS,
  watcherAt,
  type Clock,
  type Lag,
  type TogetherChange,
  type Dropped,
  type Watcher,
} from "@/lib/game/watch-along";
import { joinAt, nearFor, type Where } from "@/lib/game/two-copies";
import { airTime, comingTime, dayDiff } from "../clock";
import {
  lockIn as locks,
  nightApi,
  nightWatching,
  togetherApi,
  useAfterSave,
  useAfterWatching,
  readReddit,
  redditWindow,
  useKeepTalk,
  useRedditThread,
  useRedditAdded,
  useEpisodeBingo,
  useRefreshBingo,
  useRefreshChatBadge,
  useHome,
  useWatchCard,
  watchApi,
  watching,
  type Reaction,
  type Together,
  type TogetherAnswer,
  type WatchRead,
  scoreApi,
  showCallsApi,
  type CallsRead,
  type CallView,
  type LiveGames,
  type LiveLock,
  type LiveSeen,
  type OpenAt,
  type ScoreIt,
  useStoryCounts,
} from "../data";
import { paths } from "../routes";
import { episodeOf, useJustMe } from "../just-me";
import { useMe } from "../session";
import type { ShowData } from "../screens/show-space";
import { Avatar, useNow } from "../ui/bars";
import { Layer } from "../ui/live-layer";
import { useNameCover, useRedditText } from "../ui/reddit-words";
import { ChatCallLine, ChatNote, Seam, useStops, type CallLineStatus } from "../ui/live-chat";
import { ShelfPanels, UNDER, useShelf, useShelfLayout } from "../ui/shelf";
import { panelThreads, useAmount, useSilenced } from "../ui/reddit-panel";
import { useRedditPacer, useRedditTalk } from "../ui/reddit-pacer";
import { Begins, TakeDown, Talk, type TalkLine } from "../ui/talk";
import { useLobbyWatch, type FromLobby } from "../lobbies/watching";
import { Here, lastHeard, type InIt } from "../ui/here";
import { doneAndTells } from "@/lib/who-hears";
import { useEpisodeSwitch } from "../couch-sees";
import { couchDoor } from "../ui/couch-door";
import { JustYou } from "../ui/just-me";
import { REDDIT_DELAY } from "@/lib/sports/reddit-delay";
import { cameIn, firstOf, intoFor, type Stood } from "@/lib/talk";
import type { RedditComment } from "@/lib/server/reddit";
import type { NightNext, NightStart } from "@/lib/server/night";
import { Btn } from "../ui/parts";
import { kickerOf } from "../ui/title-card";
import { useShowColour } from "../tune-in";
import { colourField } from "../sports/team-field";
import { Backdrop } from "./game-page-parts";
import { Face } from "./parts";
import { WhoItReaches } from "./record/talk";
import { GifSheet } from "../ui/gif-sheet";
import { Sheet } from "../ui/sheet";
import { TimeBox } from "../ui/time-box";
import { toast } from "../ui/toast";
import { noSignal, orWaiting, outbox, takenOut, useOutbox } from "../outbox";
import { steady } from "@/lib/steady";
import type { Errand, Refused } from "@/lib/outbox";
import { winBack } from "@/lib/late-words";
import { secondTap } from "../ui/busy";
import { useWakeLock } from "../ui/keep-awake";
import { useUncover, useWatching } from "../last-page";
import { useWentBack } from "../ui/page";
import { EmojiButton } from "../ui/emoji-button";
import { useHand, useInHand, useLookInHand } from "../in-hand";
import { LiveStack } from "./live-cards";
import { fullLines } from "@/lib/game/bingo";
import { openBingo } from "./bingo";
import { DoorCount, DoorFaces, GameChips, MomentCard, TonightPanel, useChipChanges, YoursPanel, YoursRow, type ShelfDoor, type YourCall } from "./watch-overview";
import { castCount, CastPanel, momentsOf } from "./live-cast-card";
import { callLine } from "../ui/fold";
import { carriedOn, carryingOn, endWatching, reopened, writeWatching } from "./watch-return";
import { useGameDrill } from "./game-sheets";
import { catchingUpOn, lockedInEpisode, useLockIn, windowEpisode } from "./strip-night";
import { epName, epTitle } from "@/lib/game/show-words";
import { CountWall } from "./story/count";
import { ResultFeed, ScoreItSheet, ScorePill, whatOf, type ScoreActions, type ScoreOpen } from "./live-view";
import { StageSheet, type StageActions, type StageOpen } from "./score-stages";
import { ScoreTyped } from "./score-typed";
import type { Landing } from "@/lib/game/score-stages";
import type { ReadBody } from "@/lib/game/score-read";
import { ChatHeld, CoveredDivider } from "./covered";
import { heldFrom, nextStage, stagesOf } from "@/lib/game/score-stages";
import { CallPlate } from "./call-plate";
import { shutPolls, useNightPolls } from "./night-polls";
import { through } from "@/lib/game/night-polls";
import { CallsWaiting, GameButton, MakeCallSheet, ShowCallCard, scoreFor, waitingOf, type CardActs, type MakeCallBody } from "./show-calls";
import { CallTally } from "../sports/call-card";
import { openStartGame } from "../couch/start-game";
import { openGif, showLabel } from "./react";
import { useOpenReveal, useRevealAsk } from "./reveal";
import { movedIn, moveWordOf, paceReveal, TeamFirst, teamlessFor, usePaceReveal } from "./pace-plate";
import { SeenAlready, useSeenAlready } from "./seen-already";
import { buzz } from "./buzz";
import { SipFoot } from "../sip/foot";
import { SipEnd } from "../sip/end";
import { SipRow } from "../sip/door";
import { openSip } from "../sip/host";
import { heardSip, type SipPlace } from "../sip/table";
import { sayCopy, type MyCopy } from "./my-copy";
import { useSay } from "./say";

// Watch along (docs/PLAN-new-design.md step 13 part 1; the mock's index.html openWatch and watching.js's wrap of it): the one name
// for watching with the couch. A layer over the show space (`?page=watch&ep=N`, so the hub and a link open it too): start it when
// your episode starts (Streaming, or Live on TV with Ad break) and its clock follows the episode; what the couch said there, comments
// and GIFs, arrives 30 s after its moment as you reach it, never before (the server sends nothing nearer, and
// nothing about an episode past your next one: watch-along.ts). Say something and it's pinned to where your clock is, for whoever
// watches next. The screen stays on (wake lock). At the end, How was Episode N?: React with a GIF (marking
// a show you only watch seen), or Reveal your scores first on one you play (the reveal asks for your GIF). Polls only while its clock runs (docs/HOSTING.md).
// Who's on now (part 2): its clock is kept on the server for the couch (written when it starts, pauses, moves or closes; the running
// poll is its heartbeat, a paused one beats every 20 s for ten minutes), so who else on the couch is watching this episode along shows
// as a mark on the bar and "riley is watching now · 40s ahead" with Catch up, and while it's on air the start offers Join the live
// airing. Watching together (part 3): a planned night's watch along (`&plan=`) is one clock for everyone in it: opening it once it's
// due joins it, anyone in it starts it ("3, 2, 1" on every phone at once), pauses, moves it or starts an ad break for all ("riley
// paused for everyone · Resume for everyone"), what the people in it say shows up as you reach it (the same clock: no 30 s wait),
// their bingo ticks come to your card, and late arrivals join where it is or watch along from the start on their own. It asks
// whether the session moved every few seconds while it's open (with the reactions while it runs), slower once it's sat still a
// while (docs/HOSTING.md).
// The split (docs/PLAN-watch-along-split.md W1, the sports live view's layout): the night on top (calls, your games, Tonight's
// results), the couch and Reddit's episode thread in one chat under the seam, held to your moment, and the chat bar at the bottom
// with Score it at the thumb. The quick reactions and the room sheet went with it (text and GIFs carry the chat), and Bingo's door.

const isLine = (r: Reaction) => r.kind === "text" || r.kind === "gif" || r.kind === "note";
/** A line of the chat as it's kept here: `fresh` once it arrived after the chat opened (it rises in). */
type Line = Reaction & { fresh?: boolean };
/** The wall clock, read when something's said (a handler a sheet calls back, never while drawing). */
const wallClock = () => Date.now();
/** The furthest each episode's clock has been on this phone, for as long as the app's open. */
const been = new Map<string, number>();
const POLL_MS = 5000;
/** A result scored, or a line said, that isn't in yet, by the key it's waiting under. */
const UNSENT = "unsent:";
/** Whether this one had to wait, for how its no is said. */
const sayLate = (sent: { key: string; done: Promise<unknown> }) => {
  let waited = false;
  void orWaiting(sent).then((r) => (waited = r === "waiting"), () => {});
  return () => waited;
};
/** What you've said on this night that isn't in yet, as lines of yours. */
const unsaid = (all: Errand[], place: string, me: string, name: string): Line[] =>
  all
    .filter((e) => e.kind === "say" && e.note.place === place)
    .map((e) => {
      const b = e.body as { at: number; kind: Reaction["kind"]; text?: string; gif?: Reaction["gif"] };
      return { id: `${UNSENT}${e.key}`, runtimeMs: b.at, userId: me, name, mine: true, kind: b.kind, text: b.text ?? null, gif: b.gif ?? null, fresh: true };
    });
/** A call with your answer on it. */
const answered = (v: CallView, a: string | null): CallView => ({ ...v, yours: a, count: v.count + (a ? 1 : 0) - (v.yours ? 1 : 0) });
/** The calls with the answers that haven't been sent yet on them. */
const withUnsent = (r: CallsRead | null, unsent: Errand[]): CallsRead | null => {
  const mine = new Map(unsent.filter((e) => e.kind === "call" && e.slot).map((e) => [e.slot!, e.note.value as string | null]));
  return !r || !mine.size ? r : { ...r, calls: r.calls.map((v) => (mine.has(`call:${v.id}`) ? answered(v, mine.get(`call:${v.id}`)!) : v)) };
};
/** Your clock said to the couch again, when it didn't get through. */
const AGAIN_MS = 5000;
/** What was on its way to the couch as you turned its switch off has got there by now, so leaving is said once more, after it. */
const LANDED_MS = 2000;
const NO_COMMENTS: RedditComment[] = [];
/** Live, as far behind as this is still the newest's. */
const LAG_LIVE = 3 * 60_000;

// ---------- the layer ----------

/** Where you'd got to. `clock` (since 2026-12-02): the clock itself, so coming back carries on as if you'd never left (running on
 *  through the time away, or paused where you paused it); `ad`, in an ad break; `lagMs`, how far behind live (Live TV); `runtimeMs`, for knowing it's over before it reads. */
type Saved = { at: number; mode: Mode; clock?: Clock; ad?: boolean; runtimeMs?: number; savedAt?: number; lagMs?: number; /** Something about it has been shown here: starting it can't be taken back any more. */ told?: boolean };

/** Somebody on the airing itself: how long it's been on by now, ad breaks and all. */
const airedNow = (w: Watcher, sinceMs: number) => (w.aired == null ? {} : { aired: w.aired + (w.running || w.ad ? Math.max(0, sinceMs) : 0) });

/** Carrying on as if it had never stopped: a running clock runs on; a paused one (or an ad break) runs from when you left. */
function carryClock(s: Saved): Clock | null {
  if (s.clock && s.clock.since !== null && !s.ad) return s.clock;
  return s.savedAt ? { at: s.at, since: s.savedAt } : null;
}
type Mode = "stream" | "live";

/** How far back the pacer looks when you open or jump: past the minute the history was asked up to (useRedditThread), so nothing
 *  between it and your moment is skipped, however slow the first read was. */
const REDDIT_CATCH_UP = 150_000;

/** Whether your copy of this season has the ads, kept on this phone: you watch a show the same way each week. `lengths`: an
 *  episode's length as your player has it (ms), typed; without one it's guessed. `said`: they've answered, rather than left it as it stood. */
type Ads = { none: boolean; said?: boolean; lengths: Record<number, number> };
const adsKey = (seasonId: string) => `gys-watch-ads:${seasonId}`;

function readAds(seasonId: string): Ads {
  try {
    const v = JSON.parse(localStorage.getItem(adsKey(seasonId)) ?? "null");
    const lengths = Object.entries((v?.lengths ?? {}) as Record<string, unknown>).filter((e): e is [string, number] => Number.isFinite(e[1]));
    return { none: v?.none === true, said: typeof v?.none === "boolean", lengths: Object.fromEntries(lengths) };
  } catch {
    return { none: false, lengths: {} };
  }
}
const savedKey = (seasonId: string, n: number) => `gys-watch:${seasonId}:${n}`;

function readSaved(seasonId: string, n: number): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(savedKey(seasonId, n)) ?? "null");
    return v && Number.isFinite(v.at) && (v.mode === "stream" || v.mode === "live") ? v : null;
  } catch {
    return null;
  }
}

function writeSaved(seasonId: string, n: number, v: Saved | null) {
  try {
    if (v) localStorage.setItem(savedKey(seasonId, n), JSON.stringify(v));
    else localStorage.removeItem(savedKey(seasonId, n));
  } catch {
    /* private browsing: it just won't remember */
  }
}

/** Where a moment of the thread's sits in the talk: live, `liveOff` from the airing's time to your clock; else its place in your copy. */
const usePlace = (liveOff: number | null, airAt: number, runtimeMs: number, copyMs: number | null) =>
  // (What was said before it began is before it, in the order it was said.)
  useCallback((at: number) => (at < airAt ? at - airAt : Math.max(0, liveOff != null ? at + liveOff : copyAt(at - airAt, runtimeMs, copyMs))), [liveOff, airAt, runtimeMs, copyMs]);

/** Your clock, and how long there is to go before it starts (less than nothing), for somebody waiting. */
const waitedAt = (c: Clock, wall: number) => (c.since !== null && c.since > wall ? c.at - (c.since - wall) : clockAt(c, wall));

const isWords = (x: unknown) => typeof x === "string";
const isYes = (x: unknown) => x === true;

/** The watch along keeps the screen on for as long as it's open (ui/keep-awake.ts; no wait's cap: an episode runs for hours). */
const WATCHING = { maxMs: Infinity };
/** Once it's over for you. */
const AFTER = { maxMs: 30 * 60_000 };


export function WatchAlong({ show, episode: n, planId: planAsked, make: makeAsked = false, lobby = null, onClose }: { show: ShowData; episode: number; planId: string | null; make?: boolean; /** Come to from a lobby: the clock and everybody's comments, with nothing of a couch's (../lobbies/watching.tsx). */ lobby?: FromLobby | null; onClose: () => void }) {
  const named = useSay();
  // What was in your hands when the phone closed the app in the middle, there again as it's opened on it (in-hand.ts): the line half typed, Score it's words, the
  // stages or a sheet open, a door's look.
  useHand();
  const header = show.header!;
  const seasonId = header.seasonId;
  // The show's own colour (sampled from its art, tune-in.tsx), a field from the head's leading edge as every tab's bar wears it.
  const showColour = useShowColour(seasonId, header.show.backdropUrl || header.show.artUrl);
  // Watching together (part 3): a planned night's session, one clock for everyone in it. No plan: your own watch along.
  const theirs = show.couch?.id ?? null;
  const [planId, setPlanId] = useState(theirs ? planAsked : null);
  const together = !!planId;
  // Just me (just-me.ts), by the couch's switch or at the door: open on no couch, so nobody's told and what's said, scored and answered in it is yours, as for
  // anybody on none. A night planned with the couch is with them, whatever this episode was before.
  const just = (useJustMe(episodeOf(seasonId, n)) || !!lobby) && !together;
  const couchId = just ? null : theirs;
  const label = showLabel(show);
  const lockIn = useLockIn(header.seasonId);
  const card = useWatchCard(seasonId, couchId);
  const { id: me, name: myName } = useMe();
  const refreshBingo = useRefreshBingo();
  const [saved, setSaved] = useState(() => readSaved(seasonId, n));
  const [told, setTold] = useState(() => !!saved && saved.told !== false);
  // Seen already as it's put on (everything is, for someone who sees results as they come): said with the way back into it, so saying
  // you've seen it is only ever the end of one you hadn't.
  const [again] = useState(() => show.seenThrough == null || show.seenThrough >= n);
  // Back in from the return bar (watch-return.tsx; the user, 2026-12-02: "the most likely thing is to continue as if the show never
  // paused"): no Start, its clock as you left it, running on through the time away. Opened any other way, the Start asks (Carry on
  // first). Together, the night's session has the clock.
  const back = saved?.clock && !(couchId && planAsked) && carryingOn(seasonId, n) ? saved : null;
  // The app opened again on a night together the phone had closed it in the middle of: back in with everybody (below).
  const [rejoining, setRejoining] = useState<"asks" | "joins" | null>(() => (couchId && planAsked && reopened(seasonId, n) ? "asks" : null));
  const [phase, setPhase] = useState<"start" | "on" | "end">(back ? "on" : "start");
  const [mode, setMode] = useState<Mode>(saved?.mode ?? "stream");
  const [clock, setClock] = useState<Clock>(back?.clock ?? { at: 0, since: null });
  const [ad, setAd] = useState(back?.ad ?? false);
  // Live TV, paused: how far behind the airing you are, for Reddit's comments (they keep the airing's time).
  const [lag, setLag] = useState<Lag>(back ? { ms: back.lagMs ?? 0, since: back.clock?.since === null && !back.ad ? (back.savedAt ?? null) : null } : NO_LAG);
  const [info, setInfo] = useState<WatchRead | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  // The moments comments were said at (the old bar's pins; the live view's bar shows results): kept for the reads that set them.
  const [, setPins] = useState<number[]>([]);
  const [text, setText] = useInHand("draft", "", isWords);
  const [sheet, setSheet] = useInHand<"gif" | "time" | null>("sheet", null, (x) => x === "gif" || x === "time");
  // The split and the talk (W1; docs/PLAN-watch-along-talk.md): the top's share, the talk's two boxes, how much of Reddit.
  const talkPane = useRef<HTMLDivElement>(null);
  const talkList = useRef<HTMLOListElement>(null);
  const [amount] = useAmount();
  const [silenced] = useSilenced();
  const redditOff = amount === "off";
  const sp = useStops("show", useMe().id ?? null);
  // The overview (docs/design-round/wa-overview-shape.md): the chosen chip, kept per season; the pinned overview and its people row,
  // measured for the split's stops; a door's look into the top (the part it opened, and a game's card to open there).
  // Bingo for everyone watching (the gallery pass, part 3): the episode's card, dealt when the watch along opens, no game to start.
  const bingoQ = useEpisodeBingo(seasonId, couchId, n, show.ready && !lobby);
  const topRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const shelfOf = useShelf(seasonId, String(n));
  const [deep, setDeep] = useState<{ part: string; focus: string | null } | null>(null);
  // Community scoring (docs/PLAN-community-scoring.md slice 3): the season's Score it, the couch's results as they reach you (the
  // poll's `rv` keeps them: nothing new while their version holds), where Score it is open, and the reactions you haven't seen.
  const [sc, setSc] = useState<ScoreIt | null>(null);
  // On a story, what's counted by eye.
  const counts = useStoryCounts(seasonId, couchId, !!sc?.story);
  const [scTried, setScTried] = useState(0);
  // The first answer about it is in: until then its place is held, and after it a show with nothing to score has none.
  const [scAsked, setScAsked] = useState(false);
  const [results, setResults] = useState<LiveSeen[]>([]);
  const [games, setGames] = useState<LiveGames | null>(null);
  // The overview's chips: each game's change for 8 s (watch-overview.tsx).
  const chipChanges = useChipChanges(games?.games ?? [], sc);
  useLookInHand({ ready: phase === "on" && scAsked, look: sp.looking ? deep : null, top: topRef, open: (part, focus) => (setDeep({ part, focus }), sp.widen(0.8)) });
  // The cast card's faces open the app's cast sheet (game-sheets.tsx, the Cast tab's drill) over the live view.
  const drill = useGameDrill(show);
  const rvRef = useRef("");
  const scoring = useRef(false);
  const [scoreOpen, setScoreOpen] = useState<ScoreOpen | null>(null);
  // Score it by stage (docs/PLAN-watch-along-split.md W4): the pill opens the stages above the bar, a stage its sheet; what saves
  // is where your clock was when you opened them.
  const [stagesOpen, setStagesOpen] = useInHand("stages", false, isYes);
  const [stageOpen, setStageOpen] = useState<StageOpen | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  // Score it, typed: its words, kept while it's closed until they're saved.
  const [typed, setTyped] = useInHand("scored", "", isWords);
  // Covered until you say (W5): the covered line in Tonight opened to its second level (from its tap, or the chat's line).
  const [coverOpen, setCoverOpen] = useState<string | null>(null);
  // Show calls (docs/PLAN-show-calls.md step 5): what's offered at your point and the episode's calls, read while it's on.
  const [callsRead, setCalls] = useState<CallsRead | null>(null);
  // An answer still to send stands on its call as yours (a read meanwhile hasn't heard of it).
  const { waiting: unsent, all: unanswered } = useOutbox();
  const calls = useMemo(() => withUnsent(callsRead, unanswered), [callsRead, unanswered]);
  const [makeOpen, setMakeOpen] = useInHand("make", false, isYes);
  // Take a sip (src/new/sip): the calls' read brings it.
  const sipPlace = useMemo<SipPlace>(() => ({ seasonId, n, couchId }), [seasonId, n, couchId]);
  useEffect(() => heardSip(sipPlace, callsRead?.sip), [sipPlace, callsRead]);
  const [typing, setTyping] = useState(false);
  /** Reddit's panel is open over the talk. */
  const [talkPanel, setTalkPanel] = useState(false);
  const sayBox = useRef<HTMLInputElement>(null);
  const [emojiUp, setEmojiUp] = useState(false);
  const [undone, setUndone] = useState(0);
  const [callBusy, setCallBusy] = useState(false);
  // Opened from a Make a game door (Tonight, the Games tab): the sheet opens once you're watching (the Start sheet first if you
  // hadn't started), once.
  const makeDone = useRef(false);
  // A result scored from a call (its shortcut, its card): its landed plate says the call's decided, not Score it's draft.
  const [fromCall, setFromCall] = useState<string | null>(null);
  // The one you just scored (Round 2g: the line lit, the toast at the thumb with Undo), for a few seconds.
  const [landed, setLanded] = useState<string | null>(null);
  // What the save did, said on its toast (BACKLOG 569: "2nd immunity tonight", "Replaced Cristian"), and yours it replaced (Undo
  // puts it back).
  const [landing, setLanding] = useState<Landing | null>(null);
  const landedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Who else on the couch is watching this episode along now, as last read (`at`: when, on this phone's clock).
  // `gone`: whoever's dropped off it without closing it, for a few minutes.
  const [watchers, setWatchers] = useState<{ list: Watcher[]; gone: Dropped[]; at: number }>({ list: [], gone: [], at: 0 });
  const running = phase === "on" && clock.since !== null;
  // The clock's face moves on every quarter second while it runs (the interval below); paused, it stands still.
  const [now, setNow] = useState(() => Date.now());
  const clockPos = clockAt(clock, now);
  // Until the episode's own reads: the length kept with where you'd got to, so a clock carried on isn't ended at an hour.
  const runMin = info?.runtimeMin ?? card.data?.runtimeMin ?? null;
  const runtimeMs = runMin ? runMin * 60_000 : (saved?.runtimeMs ?? 60 * 60_000);
  // Reddit for shows (docs/PLAN-live-view.md): the show's subreddit's live thread for the episode, a comment at a time at your place
  // in it (its time less the airtime), sharing the line above the thumb with the couch's (whichever said something later there).
  // Behind live (your own clock), the kept copy around your place (whole minutes, from the airtime the first read gave); live, the newest.
  const [redditAir, setRedditAir] = useState<number | null>(null);
  // On a copy without the ads (the user, 2026-12-16), you're further into the airing than your clock says: the estimate
  // (lib/game/watch-along.ts broadcastAt), for Reddit's comments; and for what the couch says and scores, what's said of your copy goes with every read and write
  // (my-copy.ts), so each thing comes at its minute of yours (lib/game/two-copies.ts).
  const [ads, setAds] = useState(() => readAds(seasonId));
  const withAds = airedWithAds(header.show.network);
  const copyGuess = withAds ? guessCopyMs(runtimeMs) : null;
  const ownClock = mode !== "live" || together;
  const noAds = ownClock && withAds !== false && ads.none;
  const copyMs = noAds ? (ads.lengths[n] ?? copyGuess) : null;
  // How long it is for them (1158): the length they've typed is their clock's, its bar's and its end's. What it was on TV (`runtimeMs`) places only what's timed by the airing.
  const lengthMs = lengthOn(runtimeMs, noAds ? (ads.lengths[n] ?? null) : null);
  // What's known of it: the airing's own length once they've said it has the ads; nothing till they've answered.
  const typedMs = ads.lengths[n] ?? null;
  const copySaid = withAds === false ? null : ads.none ? (typedMs != null && !copyTooShort(typedMs, runtimeMs) ? Math.min(typedMs, runtimeMs) : copyGuess) : ads.said ? runtimeMs : null;
  // Everything that comes by the clock goes by `pos`; what the clock and its bar say stops at the end.
  const pos = placeAt(clockPos, lengthMs, runtimeMs);
  const redditWin = redditAir != null && ownClock ? redditWindow(redditAir + broadcastAt(clockPos, runtimeMs, copyMs)) : lagAt(lag, now) > LAG_LIVE ? redditWindow(now - lagAt(lag, now)) : null;
  const redditPlace = { season: seasonId, n };
  const redditAdded = useRedditAdded(redditPlace, theirs, phase !== "end", just);
  // The thread up to your mark (the user, 2026-12-20: "the previous comments to show up from my starting time"), all of it asked at once as you open the watch along or jump, and
  // from the Start on already, for where you'd most likely go in, so it's there as it opens (1199). `off`: live, how far your clock was from the airing's then, so each sits that
  // far before it.
  const [mark, setMark] = useState<{ at: OpenAt; off: number } | null>(null);
  const [firstAt] = useState<OpenAt>(() => {
    const c = back?.clock ?? (saved && saved.at > 5000 ? carryClock(saved) : null);
    return { into: intoFor(c ? broadcastAt(clockAt(c, Date.now()), runtimeMs, copyMs) : 0, REDDIT_DELAY) };
  });
  const thread = useRedditThread(redditPlace, { at: phase === "end" ? null : phase === "on" && mark ? mark.at : firstAt, on: phase === "on", win: redditWin, every: 20_000, added: redditAdded });
  const reddit = thread.read;
  if (reddit?.airAt != null && reddit.airAt !== redditAir) setRedditAir(reddit.airAt);
  const fromLobby = useLobbyWatch(lobby, seasonId, n, phase);
  // (Over, half an hour more of it lit, then the phone sleeps as usual: a sport's own rule.)
  const overHere = phase === "end" || (phase === "on" && clockPos >= lengthMs);
  const heldOn = useWakeLock(phase !== "start" && !overHere, WATCHING);
  const heldAfter = useWakeLock(overHere, AFTER);
  const held = heldOn || heldAfter;
  // What's left of it on your clock: till then, the app opened again comes back to it (last-page.tsx).
  useWatching(phase === "on" ? now + Math.max(0, lengthMs - clockPos) : null, `${header.show.name} · ${epTitle(show.words, n, "tag")}`);
  useUncover(!rejoining);
  const seen = useRef(new Set<string>());
  const since = useRef(-1);
  /** What had been said of your copy as the whole of it was last read: said since, everything's somewhere else on your clock. */
  const readAs = useRef<string | null>(null);
  /** The server's time as of the last read (its `asOf`). */
  const heard = useRef<number | null>(null);
  const loads = useRef(0);
  const opening = useRef(0);
  // The buzz (buzz.ts): what's reached you already, so only what's new buzzes; a jump of the clock (or opening it) reads a stretch
  // at once, and that settles quietly first.
  const buzzedResults = useRef<Set<string> | null>(null);
  const buzzedCalls = useRef<Set<string> | null>(null);
  const quietUntil = useRef(0);
  const clockRef = useRef(clock);
  const phaseRef = useRef(phase);
  const lengthRef = useRef(lengthMs);
  const slotRef = useRef(runtimeMs);
  /** Where you are at a moment of the wall's, for the server and for what you say (placeAt). */
  const placeNow = useCallback((wall: number, c: Clock = clockRef.current) => placeAt(clockAt(c, wall), lengthRef.current, slotRef.current), []);
  const adRef = useRef(ad);
  const lagRef = useRef(lag);
  const toldRef = useRef(told);
  useEffect(() => {
    toldRef.current = told;
    clockRef.current = clock;
    phaseRef.current = phase;
    lengthRef.current = lengthMs;
    slotRef.current = runtimeMs;
    adRef.current = ad;
    lagRef.current = lag;
  });

  const [tg, setTg] = useState<Together | null>(null);
  const [night, setNight] = useState<TogetherAnswer["night"]>(null);
  // Someone else's start, resume, move or end of an ad break, said for a few seconds.
  const [flash, setFlash] = useState<{ line: string; key: string } | null>(null);
  const tgRef = useRef<Together | null>(null);
  // On the night's one clock, whose copy it is isn't any one person's to say: with them it goes by the minute, and with anybody else by what you've said.
  const copyRef = useRef<{ kind: string; of: () => MyCopy }>({ kind: "", of: () => ({}) });
  useEffect(() => {
    const copy = copySaid != null ? { copy: copySaid } : {};
    copyRef.current = { kind: `${mode}:${together}:${copySaid}`, of: () => (together ? { ...(tgRef.current?.you ? { mate: tgRef.current.id } : {}), ...(mode === "live" ? { live: 1 as const } : copy) } : mode === "live" ? { lag: Math.round(lagAt(lagRef.current, Date.now())) } : copy) };
  });
  useEffect(() => sayCopy(seasonId, n, () => copyRef.current.of()), [seasonId, n]);
  // A tap on its way to the server: polls' answers wait for it (else a stale one would undo the tap).
  const writing = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The last tap, version move or return to the tab: the poll slows, then stops, once the session's sat still a while.
  const active = useRef(0);
  const loadRef = useRef<(at: number, open: boolean) => Promise<void>>(async () => {});
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const joinedId = tg?.you ? tg.id : null;

  // Live nights (docs/PLAN-settle-once.md step 4a; night.ts): one cheap ask in place of the polls, once the reads hand out a ticket.
  // The ticket and the room's version as the last read had them; the version the reads (reactions, calls, the badge) were last
  // all brought up to; when each read's answer next changes on its own; when each was last read, and the heartbeat and who's on
  // last sent and asked. Off for good once the server says the ask is (NIGHT_ASK=off): back to the polls.
  const nightRef = useRef<NightStart | null>(null);
  const knownV = useRef<string | null>(null);
  const watchNext = useRef<NightNext | null>(null);
  const callsNext = useRef<NightNext | null>(null);
  const lastRead = useRef(0);
  const lastCalls = useRef(0);
  const lastBeat = useRef(0);
  /** The couch has your clock as it stands. Till then there's no heartbeat: it would say you'd run on, past where you paused. */
  const clockIn = useRef(true);
  /** How far your clock's been on this phone, before now: noted each time it's stopped, set or left. */
  const beenKey = `${seasonId}:${n}`;
  useEffect(() => {
    if (phase !== "on") return;
    const note = () => void been.set(beenKey, Math.max(been.get(beenKey) ?? 0, clockAt(clock, wallClock())));
    note();
    return note;
  }, [beenKey, clock, phase]);
  const lastOn = useRef(0);
  const [nightOn, setNightOn] = useState(false);
  const [nightOff, setNightOff] = useState(false);
  const nightMode = nightOn && !nightOff;
  const nightModeRef = useRef(nightMode);
  const watchersRef = useRef(watchers);
  useEffect(() => {
    nightModeRef.current = nightMode;
    watchersRef.current = watchers;
  });
  const nightTickRef = useRef<(session: string | null, runs: boolean, readWatch: () => Promise<void>) => Promise<void>>(async () => {});
  /** How long until a read's next moment comes (your clock reaching it while it runs, or the wall's), or null for none. */
  const nightSoon = (runs: boolean): number | null => {
    const wall = Date.now();
    const at = placeNow(wall);
    const waits = [watchNext.current, callsNext.current].flatMap((x) => (x ? [runs && x.ms !== null ? x.ms - at : null, x.wall !== null ? x.wall - wall : null] : []));
    const ok = waits.filter((d): d is number => d !== null);
    // A little past it, so the clock has reached it when the tick reads.
    return ok.length ? Math.max(50, Math.min(...ok) + 25) : null;
  };
  const nightSoonRef = useRef(nightSoon);
  /** The own watch along's loop, rescheduled when a read outside it brings a sooner next moment (a jump, a write, the open). */
  const nightRearm = useRef<() => void>(() => {});
  const loadCallsRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    nightSoonRef.current = nightSoon;
  });
  const refreshBadge = useRefreshChatBadge();

  const seeWatchers = useCallback(
    (r: { now?: Watcher[] | null; gone?: Dropped[] } | null) => {
      if (r?.now) setWatchers({ list: r.now.filter((w) => w.episode === n), gone: r.gone ?? [], at: Date.now() });
    },
    [n]
  );

  /** A together session as the server has it: its clock becomes yours (unless yours is within a beat of it), its change is said. */
  const adopt = useCallback(
    (t: Together | null, fresh: boolean) => {
      if (!t) return;
      const was = tgRef.current;
      if (was && t.version < was.version) return;
      if (!fresh && writing.current) return;
      tgRef.current = t;
      setTg(t);
      const at = Date.now();
      if (!was || t.version !== was.version) active.current = at;
      if (!was) setMode(t.mode);
      const before = clockAt(clockRef.current, at);
      const c = adoptClock(phaseRef.current === "on" ? clockRef.current : null, t, at);
      clockRef.current = c;
      adRef.current = t.ad;
      setClock(c);
      setAd(t.ad);
      setNow(at);
      if (was && t.ticks !== was.ticks) refreshBingo(seasonId, couchId, n);
      const ch = t.change;
      if (was && ch && ch.at !== was.change?.at && ch.userId !== me && ch.by && !(ch.what === "pause" || ch.what === "ad")) {
        const key = ch.at;
        setFlash({ line: changeLine({ what: ch.what, by: ch.by, mine: false, at: t.at }), key });
        setTimeout(() => setFlash((f) => (f?.key === key ? null : f)), 6000);
      }
      // Someone started the "3, 2, 1": everyone here is pulled in.
      if (phaseRef.current === "start" && t.you && t.started && t.startsInMs > 0) {
        phaseRef.current = "on";
        setPhase("on");
        void loadRef.current(c.at, true);
      } else if (phaseRef.current === "on" && Math.abs(clockAt(c, at) - before) > 3000) void loadRef.current(placeNow(at, c), true);
    },
    [me, refreshBingo, seasonId, couchId, n, placeNow]
  );

  /** Read what's been said up to the clock: from the start on a jump (`open`: the chat holds the episode so far), else what's new
   *  since the last read. */
  const load = useCallback(
    async (at: number, open: boolean) => {
      // A jump's read brings everything up to there: a poll that starts while it's out would take its place, and call it all new.
      if (!open && opening.current) return;
      const id = ++loads.current;
      if (open) {
        opening.current = id;
        readAs.current = copyRef.current.kind;
      }
      const from = open ? -1 : since.current;
      try {
        // The running poll is also the watch along's heartbeat for the couch (who's on now); watching together, it asks whether the
        // session moved too, and what its people said comes without the wait.
        const s = tgRef.current?.you ? tgRef.current : null;
        const r = await watchApi.read(seasonId, couchId, n, at, from, open, !open && !!couchId && clockIn.current, s ? { id: s.id, version: open ? null : s.version } : null, open ? "" : rvRef.current, open ? null : heard.current, theirs);
        if (id !== loads.current) return;
        heard.current = r.asOf ?? null;
        if (open) quietUntil.current = Date.now() + 4000;
        // The night's ask (step 4a): a fresh ticket each read, the version the first read saw, when this one next changes.
        if (r.night) {
          nightRef.current = r.night;
          if (knownV.current === null) knownV.current = r.night.v;
          setNightOn(true);
        }
        watchNext.current = r.next ?? null;
        lastRead.current = Date.now();
        nightRearm.current();
        if (r.results !== undefined) {
          if (r.results !== null) setResults(r.results);
          if (r.games) setGames(r.games);
          rvRef.current = r.rv ?? "";
        }
        seeWatchers(r);
        if (r.together?.state) adopt(r.together.state, false);
        setInfo((was) => (open || !was ? r : { ...was, through: r.through, at: r.at }));
        if (open) {
          // A jump: your calls as they are there too (the first read of them is their own).
          if (callsNext.current) void loadCallsRef.current();
          seen.current = new Set(r.reactions.map((x) => x.id));
          setLines(r.reactions.filter(isLine));
          setPins(r.pins ?? []);
        } else {
          // Text and GIFs only: a quick reaction from before they went (W1) stays in its row, unshown.
          const added = r.reactions.filter((x) => !seen.current.has(x.id) && isLine(x));
          for (const x of r.reactions) seen.current.add(x.id);
          // One from a moment you'd passed (a slow signal, a friend behind you) goes in at it, quietly: there's nothing new at the foot.
          // Nor is what came while there was no signal: it's all there at once.
          const news = (x: Reaction) => x.runtimeMs > from && !outbox.justBack();
          if (added.some((x) => !x.mine && news(x)) && Date.now() > quietUntil.current) buzz("chat");
          if (added.length) {
            setLines((l) => [...l, ...added.filter((x) => !l.some((y) => y.id === x.id)).map((x) => ({ ...x, fresh: news(x) }))].sort((a, b) => a.runtimeMs - b.runtimeMs));
            setPins((p) => [...p, ...added.map((x) => x.runtimeMs)]);
          }
        }
        since.current = Math.max(from, r.through >= 0 ? r.through : r.at - LATE_MS);
      } catch (e) {
        // (No signal is said on the talk's edge.)
        if (id === loads.current && open && !noSignal(e)) toast.quiet((e as Error).message);
      } finally {
        if (opening.current === id) opening.current = 0;
      }
    },
    [seasonId, couchId, theirs, n, seeWatchers, adopt]
  );
  useEffect(() => {
    loadRef.current = load;
  });

  // Back in (the clock restored as you left it): what's been said up to it, read as a start reads it; running, the toast says it
  // carried on, with Change for a TV that didn't (the time sheet).
  const backRef = useRef(back);
  useEffect(() => {
    carriedOn();
    const b = backRef.current;
    if (!b?.clock) return;
    backRef.current = null;
    const at = clockAt(b.clock, Date.now());
    void loadRef.current(at, true);
    if (b.clock.since !== null && !b.ad) toast(`Carried on at ${runtimeText(at)}, as if you'd kept watching`, { undo: () => setSheet("time"), label: "Change" });
  }, [setSheet]);

  // You've said your copy has the ads, or hasn't, or how long it is: what's been said is at other minutes of your clock, so all of it's read again. And live, as
  // an ad break ends: your clock stood still while the airing ran on.
  const copyKind = `${mode}:${together}:${copySaid}`;
  const adWas = useRef(ad);
  useEffect(() => {
    const back = adWas.current && !ad && mode === "live" && !together;
    adWas.current = ad;
    if (phase === "on" && (back || (readAs.current !== null && readAs.current !== copyKind))) void loadRef.current(placeNow(Date.now()), true);
  }, [phase, copyKind, ad, mode, together, placeNow]);

  // While the clock runs (and the tab's in front): what's new, every few seconds. (Together, the session's own loop asks; with the
  // night's ask, its loop below.)
  useEffect(() => {
    if (!running || together || nightMode) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load(placeNow(Date.now()), false);
    }, POLL_MS);
    return () => clearInterval(t);
  }, [running, load, together, nightMode, placeNow]);

  // Remember where you are, so closing and coming back carries on there: the clock itself (running, it runs on while you're away),
  // and, for the app's return bar (watch-return.tsx), that this one's going.
  const letGo = useRef(false);
  const [lobbyId, lobbyOnly] = [lobby?.id ?? null, !!lobby?.only];
  const artUrl = header.show.artUrl;
  const showName = header.show.name;
  const tag = epName(show.words, n, "tag");
  useEffect(() => {
    if (phase !== "on") return;
    // Once it's ended there's nothing to pick up: End takes it away.
    const keep = () => {
      if (phaseRef.current !== "on" || letGo.current) return;
      const c = clockRef.current;
      const t = Date.now();
      writeSaved(seasonId, n, { at: clockAt(c, t), mode, clock: c, ad: adRef.current, runtimeMs: lengthRef.current, savedAt: t, lagMs: lagAt(lagRef.current, t), told: toldRef.current });
      writeWatching({ seasonId, episode: n, planId, clock: c, ad: adRef.current, runtimeMs: lengthRef.current, tag, show: { name: showName, artUrl }, savedAt: t, again, ...(lobbyId ? { lobby: { id: lobbyId, only: lobbyOnly } } : {}) });
    };
    keep();
    const t = setInterval(keep, 10_000);
    return () => {
      clearInterval(t);
      keep();
    };
  }, [phase, mode, seasonId, n, clock, ad, lag, lengthMs, planId, tag, showName, artUrl, again, lobbyId, lobbyOnly]);

  // Your clock, kept for the couch (who's on now): written whenever it starts, pauses, goes to an ad break or moves, a moment after
  // (so a few taps of +10s are one write). Alone, nothing's kept.
  useEffect(() => {
    if (!couchId || phase !== "on" || together) return;
    // Counting down to airtime: nothing to keep until it starts.
    if (clock.since !== null && clock.since > Date.now()) return;
    clockIn.current = false;
    // One that didn't get through is said again till it has, as the clock is by then: a pause lost on the way had the couch see them running on,
    // minutes ahead of where they'd stopped.
    let gone = false;
    let t = setTimeout(function put() {
      const c = clockRef.current;
      watchApi.session(seasonId, couchId, n, { at: clockAt(c, Date.now()), mode, running: c.since !== null, ad }).then(
        (r) => {
          if (!gone) clockIn.current = true;
          seeWatchers(r);
        },
        (e) => {
          const status = (e as { status?: number }).status ?? 0;
          if (gone) return;
          if (!status || status === 429 || status >= 500) t = setTimeout(put, AGAIN_MS);
          else clockIn.current = true;
        }
      );
    }, 300);
    return () => {
      gone = true;
      clockIn.current = true;
      clearTimeout(t);
    };
  }, [couchId, phase, clock, ad, mode, seasonId, n, seeWatchers, together]);

  // Paused (or in an ad break), it says it's still open every 20 s for ten minutes, then drops out of who's on now until it runs.
  // Coming back to the tab (or the page back from the browser's cache, after closing it sent you off) says so at once.
  useEffect(() => {
    if (!couchId || phase !== "on" || together || nightMode) return;
    const beat = () => clockIn.current && watchApi.session(seasonId, couchId, n, { beat: true }).then(seeWatchers, () => {});
    const onVisible = () => {
      if (document.visibilityState === "visible") void beat();
    };
    const listen = (on: boolean) => {
      document[on ? "addEventListener" : "removeEventListener"]("visibilitychange", onVisible);
      window[on ? "addEventListener" : "removeEventListener"]("pageshow", onVisible);
    };
    listen(true);
    if (clock.since !== null) return () => listen(false);
    const stoppedAt = Date.now();
    const t = setInterval(() => {
      if (Date.now() - stoppedAt > PAUSED_BEAT_FOR_MS) clearInterval(t);
      else if (document.visibilityState === "visible") void beat();
    }, BEAT_MS);
    return () => {
      clearInterval(t);
      listen(false);
    };
  }, [couchId, phase, clock.since, seasonId, n, seeWatchers, together, nightMode]);

  // Closing it, or the page going away, takes you out of who's on now (else you'd drop out by your last heartbeat); together, out
  // of the session (its clock carries on for the rest).
  useEffect(() => {
    if (!couchId) return;
    const bye = () => {
      if (together) {
        if (joinedId) togetherApi.leave(seasonId, couchId, n, joinedId);
      } else if (phaseRef.current === "on") watchApi.leave(seasonId, couchId, n, clockAt(clockRef.current, Date.now()));
    };
    window.addEventListener("pagehide", bye);
    return () => {
      window.removeEventListener("pagehide", bye);
      bye();
    };
  }, [couchId, seasonId, n, together, joinedId]);

  // The couch's switch turned while it's open: as far as anybody else goes that's one closed (the effect above has said so) and another opened, and here it's the
  // same one at the same second. What was read with them goes, and what there is without is read, or the other way about.
  const onCouch = useRef(couchId);
  useEffect(() => {
    const was = onCouch.current;
    if (was === couchId) return;
    onCouch.current = couchId;
    nightRef.current = null;
    knownV.current = null;
    if (phaseRef.current !== "on") return;
    setWatchers({ list: [], gone: [], at: Date.now() });
    setCalls(null);
    setResults((x) => x.filter((r) => r.mine));
    setLines((x) => x.filter((l) => l.mine));
    const at = () => placeNow(Date.now());
    void loadRef.current(at(), true);
    if (!was || couchId) return;
    const t = setTimeout(() => watchApi.leave(seasonId, was, n, at()), LANDED_MS);
    return () => clearTimeout(t);
  }, [couchId, seasonId, n, placeNow]);

  // ---- watching together ----

  /** Into the night's session (making it if nobody has): the answer's clock is yours. */
  const join = useCallback(async (): Promise<Together | null> => {
    if (!planId || !couchId) return null;
    try {
      const r = await togetherApi.join(seasonId, couchId, n, planId);
      setNight(r.night);
      seeWatchers(r);
      adopt(r.together, true);
      return r.together;
    } catch (e) {
      toast.quiet((e as Error).message);
      return null;
    }
  }, [planId, couchId, seasonId, n, seeWatchers, adopt]);

  // Opening a night's watch along: the night, and its session if anyone's opened it; once it's due, opening it is joining it.
  useEffect(() => {
    if (!planId || !couchId) return;
    let gone = false;
    togetherApi.read(seasonId, couchId, n, planId, null).then(
      (r) => {
        if (gone) return;
        setNight(r.night);
        seeWatchers(r);
        adopt(r.together, true);
        if (r.night && nightDue(r.night, Date.now())) void join();
      },
      (e) => {
        if (gone) return;
        toast.quiet((e as Error).message);
        closeRef.current();
      }
    );
    return () => {
      gone = true;
    };
  }, [planId, couchId, seasonId, n, seeWatchers, adopt, join]);

  // Open before it's due (a shared start's 15 minutes, the live airing's airtime): in it once it is.
  const youIn = !!tg?.you;
  useEffect(() => {
    if (!night || youIn || phase !== "start") return;
    const wait = Date.parse(night.startsAt) - (night.how === "live" ? 0 : START_EARLY_MS) - Date.now();
    if (wait <= 0) return;
    const t = setTimeout(() => void join(), Math.min(wait + 500, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [night, youIn, phase, join]);

  // While you're in it: has the session moved? Every few seconds while it's open and in front (with the reactions while its clock
  // runs), every 30 s once it's sat still ten minutes, and not at all after an hour, until you tap something or come back to it.
  useEffect(() => {
    if (!planId || !couchId || !joinedId) return;
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const s = tgRef.current;
      const c = clockRef.current;
      if (!s) return;
      if (phaseRef.current === "on" && c.since !== null && c.since <= Date.now()) await loadRef.current(placeNow(Date.now(), c), false);
      else {
        const r = await togetherApi.read(seasonId, couchId, n, planId, s.version, true).catch(() => null);
        seeWatchers(r);
        if (r?.night) setNight(r.night);
        if (r?.together) adopt(r.together, false);
      }
    };
    const tick = async () => {
      if (stop) return;
      const quiet = Date.now() - active.current;
      const runs = phaseRef.current === "on" && clockRef.current.since !== null;
      if (document.visibilityState === "visible" && (runs || quiet < TOGETHER_STOP_AFTER_MS)) {
        if (nightModeRef.current && nightRef.current) await nightTickRef.current(joinedId, runs, ask).catch(() => {});
        else await ask();
      }
      const every = runs || quiet < TOGETHER_SLOW_AFTER_MS ? TOGETHER_POLL_MS : TOGETHER_SLOW_MS;
      // With the night's ask, no later than the moment a read said something's due (a line, a call's moment).
      const soon = nightModeRef.current ? nightSoonRef.current(runs) : null;
      if (!stop) t = setTimeout(tick, soon === null ? every : Math.min(every, soon));
    };
    t = setTimeout(tick, TOGETHER_POLL_MS);
    // Back in front (or the page back from the browser's cache): still here, at once.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      active.current = Date.now();
      togetherApi.beat(seasonId, couchId, n, joinedId).then((r) => adopt(r.together, false), () => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      stop = true;
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, [planId, couchId, joinedId, seasonId, n, seeWatchers, adopt, placeNow]);

  /**
   * Your tap, for everyone in it: written a moment after the last tap (a few +10s are one write), the kind the last tap's; a start
   * at once. Polls' answers wait until it's written.
   */
  const forAll = useCallback(
    (change: TogetherChange, clockNow?: { at: number; running: boolean; ad: boolean }) => {
      const s = tgRef.current;
      if (!s || !couchId) return;
      active.current = Date.now();
      // No signal: this phone's alone. Minutes late it would stop everybody else's television; back, the shared clock is theirs again.
      const hereOnly = () => {
        tgRef.current = { ...s, version: -1 };
        toast.quiet(change === "pause" ? "Paused here only, no signal" : "Here only, no signal");
      };
      if (outbox.lost()) return hereOnly();
      writing.current = true;
      if (pending.current) clearTimeout(pending.current);
      pending.current = setTimeout(
        async () => {
          pending.current = null;
          const c = clockRef.current;
          const at = Date.now();
          const body = clockNow ?? { at: clockAt(c, at), running: c.since !== null, ad: adRef.current };
          try {
            const r = await togetherApi.move(seasonId, couchId, n, s.id, { change, mode: s.mode, ...body });
            writing.current = pending.current !== null;
            adopt(r.together, true);
          } catch (e) {
            writing.current = false;
            if (noSignal(e)) hereOnly();
            else toast.quiet((e as Error).message);
          }
        },
        change === "start" ? 0 : 300
      );
    },
    [couchId, seasonId, n, adopt]
  );

  // End: the clock stops and asks how it was (and there's nothing to pick up any more).
  const finish = useCallback(() => {
    if (couchId && together) {
      // Out of the session (its clock carries on for the rest).
      const s = tgRef.current;
      if (s?.you) togetherApi.leave(seasonId, couchId, n, s.id);
      if (s) {
        tgRef.current = { ...s, you: false };
        setTg(tgRef.current);
      }
    } else if (couchId && phaseRef.current === "on") watchApi.leave(seasonId, couchId, n, clockAt(clockRef.current, Date.now()));
    setClock((c) => stopClock(c, Date.now()));
    setAd(false);
    phaseRef.current = "end";
    setPhase("end");
    writeSaved(seasonId, n, null);
    endWatching(seasonId, n);
  }, [seasonId, couchId, n, together]);

  // While it runs (or someone else's does): the face and their marks move on. At the end of the episode nobody's thrown out (the user, 1149): the top says it's
  // over and has the way on, and the talk and Score it stay as long as they do, the clock running on under it so what the others say still comes; left open
  // half an hour, it rests. (A lobby's end is its own page, with its talk on it: it ends by itself.)
  const inLobby = !!lobby;
  const rested = useRef(false);
  const othersRun = phase === "on" && watchers.list.some((w) => w.running);
  useEffect(() => {
    if (!running && !othersRun) return;
    const t = setInterval(() => {
      const at = Date.now();
      const past = phaseRef.current === "on" ? clockAt(clockRef.current, at) - lengthRef.current : -1;
      if (past >= 0 && inLobby) return finish();
      setNow(at);
      if (past < AFTER.maxMs || clockRef.current.since === null || tgRef.current?.you) return;
      rested.current = true;
      setClock(stopClock(clockRef.current, at));
    }, 250);
    return () => clearInterval(t);
  }, [running, othersRun, finish, inLobby]);

  // Started by mistake: as if it never had been. Picks it locked open again (first, so a refusal leaves everything as it is), nobody's told you're on it, and it's
  // back to its start with nothing to carry on with. `soon`: the toast's Undo, a moment after; later, only while nothing about the episode has been shown here.
  const locking = useRef(false);
  const lockTried = useRef<number | null>(null);
  const rereadFor = useRef<number | null>(null);
  const reread = useAfterSave();
  const unstart = async (soon = false) => {
    if (locking.current) return toast.quiet("Still locking your picks. Try again in a moment");
    if (soon || lockedInEpisode(show) === n) {
      try {
        await locks.undo(seasonId, n, !toldRef.current);
      } catch (e) {
        return toast.quiet(noSignal(e) ? "No signal. Try again in a moment" : (e as Error).message);
      }
    }
    if (couchId && phaseRef.current === "on") watchApi.leave(seasonId, couchId, n, clockAt(clockRef.current, Date.now()));
    phaseRef.current = "start";
    setPhase("start");
    setSheet(null);
    setClock({ at: 0, since: null });
    setAd(false);
    setLag(NO_LAG);
    setSaved(null);
    setTold(false);
    writeSaved(seasonId, n, null);
    endWatching(seasonId, n);
    lockTried.current = null;
    rereadFor.current = null;
    await reread();
    toast(soon || lockedInEpisode(show) === n ? "Not started. Your picks are open" : "Not started");
  };
  const unstartRef = useRef(unstart);
  useEffect(() => {
    unstartRef.current = unstart;
  });

  const start = (m: Mode, at: number, adOn = false, since: number | null = null, lagMs = 0) => {
    setMode(m);
    setLag({ ms: lagMs, since: null });
    setAd(adOn);
    const t = Date.now();
    // Starting is watching: your moves lock as the episode runs (the lock's effect below).
    // Before it airs (Round 2k): the clock waits at 0 and starts itself at airtime.
    const c = since && since > t ? { at, since } : adOn ? { at, since: null } : runClock({ at, since: null }, t);
    setNow(t);
    setClock(c);
    setPhase("on");
    void load(at, true);
  };

  /** Carry on (the Start's first choice, back in one you'd started): its clock as if it never stopped. */
  const carryOn = (c: Clock, m: Mode) => {
    const t = Date.now();
    setMode(m);
    setLag({ ms: saved?.lagMs ?? 0, since: null });
    setAd(false);
    setNow(t);
    setClock(c);
    setPhase("on");
    void load(placeNow(t, c), true);
  };

  // Start's been pressed already, in a lobby (../lobbies/pick.tsx): the clock's running as this opens, from the top or from where it had got to.
  const startsItself = !!lobby?.go && !back;
  const startedItself = useRef(false);
  useEffect(() => {
    if (!startsItself || startedItself.current) return;
    startedItself.current = true;
    const was = saved && saved.at > 5000 ? carryClock(saved) : null;
    if (was && clockAt(was, wallClock()) < (saved!.runtimeMs ?? 0)) carryOn(was, saved!.mode);
    else start("stream", 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, [startsItself]);

  // Watching is starting (Round 2k's start sheet: "These lock when you start"): once the episode runs here, your moves for it close
  // in every game, on the server's lock, with the toast's Undo for a mis-tap. Whenever it runs: a Start before airtime (its clock
  // starts itself at airtime), Carry on, back in from the return bar, a night watched together (the user, 2026-12-09: "I was
  // watching episode 12 via watch along. Why aren't my picks locked at this point"; a Start before airtime and a Carry on locked
  // nothing). Only while a game's window is still open on it (the strip's Lock in may have closed it), and tried once an episode.
  // Then the card reads again: a game you're catching up in has its computer players' lineups from the lock (lock-in/route.ts).
  const watchingNow = phase === "on" && !(clock.since != null && clock.since > now) && (clock.since != null || clock.at > 0 || ad);
  const lockDue = watchingNow && (windowEpisode(show) === n || catchingUpOn(show, n));
  useEffect(() => {
    if (!lockDue || lockTried.current === n) return;
    lockTried.current = n;
    // (With no team in any game it closes, there's nothing of yours in: it isn't called locked in.)
    const closing = (show.play ?? []).filter((g) => !g.archived && !g.stageOf && (g.late?.episode === n || (g.catchingUp && g.catchUp?.week === n && g.watching == null)));
    const nobody = closing.length > 0 && closing.every((g) => !!(g.pace?.team || g.pace?.draft));
    locking.current = true;
    // (Its Undo takes the start back whole; together, only your own picks: the start was everybody's.)
    void lockIn(n, nobody ? `Enjoy ${epName(show.words, n)}.` : `Locked in for ${epName(show.words, n)}. Enjoy it.`, true, together ? undefined : () => void unstartRef.current(true)).then(async (ok) => {
      locking.current = false;
      if (!ok) return;
      rvRef.current = "";
      await loadRef.current(placeNow(wallClock()), false);
    });
  }, [lockDue, n, lockIn, show.words, show.play, together, placeNow]);
  // Your games as read before airtime have no window open yet: once it runs, they're read again (once), so the lock sees it.
  useEffect(() => {
    if (!watchingNow || lockDue || rereadFor.current === n) return;
    rereadFor.current = n;
    void reread();
  }, [watchingNow, lockDue, n, reread]);

  const jump = (to: { byMs: number } | { toMs: number }) => {
    const t = Date.now();
    // Past the end, back from the end itself: ten seconds back is ten seconds of the episode.
    const from = Math.min(clockAt(clock, t), lengthMs);
    const moved = moveClock(clock, t, "byMs" in to ? { toMs: Math.max(0, Math.min(lengthMs, from + to.byMs)) } : to);
    const c = rested.current ? runClock(moved, t) : moved;
    rested.current = false;
    setLag(moveLag(lag, t, c.at - clockAt(clock, t)));
    setNow(t);
    setClock(c);
    void load(c.at, true);
    if (together) forAll("move");
  };

  const pause = () => {
    const t = Date.now();
    setNow(t);
    const resuming = clock.since === null && !ad;
    setLag({ ms: lagAt(lag, t), since: resuming ? null : t });
    if (resuming) setClock(runClock(clock, t));
    else {
      setAd(false);
      setClock(stopClock(clock, t));
    }
    if (together) forAll(resuming ? "resume" : "pause");
  };

  const adBreak = () => {
    const t = Date.now();
    setNow(t);
    setLag({ ms: lagAt(lag, t), since: null });
    if (ad) {
      setAd(false);
      setClock(runClock(clock, t));
    } else {
      setAd(true);
      setClock(stopClock(clock, t));
    }
    if (together) forAll(ad ? "show" : "ad");
  };

  // The start, together: "3, 2, 1" for everyone in it; joining them where it is; or from the start on your own.
  const startTogether = async (how: "start" | "join" | "own") => {
    if (how === "own") {
      const s = tgRef.current;
      if (couchId && s?.you) togetherApi.leave(seasonId, couchId, n, s.id);
      tgRef.current = null;
      setTg(null);
      setPlanId(null);
      start("stream", 0);
      return;
    }
    const s = tgRef.current?.you ? tgRef.current : await join();
    if (!s) return;
    if (how === "start" && !s.started) {
      const t = Date.now();
      const c = { at: 0, since: t + COUNTDOWN_MS };
      clockRef.current = c;
      setNow(t);
      setClock(c);
      setAd(false);
      phaseRef.current = "on";
      setPhase("on");
      forAll("start", { at: 0, running: true, ad: false });
      void load(0, true);
      return;
    }
    const t = Date.now();
    const c = adoptClock(null, s, t);
    clockRef.current = c;
    setNow(t);
    setClock(c);
    phaseRef.current = "on";
    setPhase("on");
    void load(placeNow(t, c), true);
  };
  // The app closed by the phone in the middle of a night together, and opened again on it: back in with everybody, nothing to tap (one who'd joined it; after a
  // minute gone the couch has them as not here, which a phone closing the app is). Not started yet, or never joined, its start is what was there.
  const joins = useRef(startTogether);
  useEffect(() => {
    joins.current = startTogether;
  });
  const wasIn = !!tg?.started && tg.people.some((p) => p.userId === me);
  const asked = rejoining === "asks" && night !== null;
  useEffect(() => {
    if (!asked) return;
    setRejoining(wasIn ? "joins" : null);
    if (wasIn) void joins.current("join").finally(() => setRejoining(null));
  }, [asked, wasIn]);

  // Waiting for it to air, and gone: it's let go of, clock and all, so nothing starts without you and there's no way back in but Watch along's own. (Once it's on, the clock's kept, and the
  // bar over the tabs is the way back to it: watch-return.tsx.)
  const wentOut = () => {
    const c = clockRef.current;
    if (together || phaseRef.current !== "on" || c.since === null || c.since - wallClock() <= COUNTDOWN_MS) return;
    letGo.current = true;
    writeSaved(seasonId, n, null);
    endWatching(seasonId, n);
  };
  useWentBack(wentOut);
  const close = () => (wentOut(), onClose());

  /** One of yours, in: where it was drawn as it went, now as the server has it. */
  const hear = (r: Reaction) => {
    seen.current.add(r.id);
    if (!isLine(r)) return;
    setLines((l) => [...l.filter((x) => x.id !== r.id), r].sort((x, y) => x.runtimeMs - y.runtimeMs));
    setPins((p) => [...p, r.runtimeMs]);
  };
  const forget = (r: Reaction) => {
    setLines((l) => l.filter((x) => x.id !== r.id));
    setPins((p) => {
      const i = p.indexOf(r.runtimeMs);
      return i < 0 ? p : [...p.slice(0, i), ...p.slice(i + 1)];
    });
  };

  /** What each you've scored or said here became, by the key it was sent under. */
  const scoredAs = useRef(new Map<string, string>());
  const saidAs = useRef(new Map<string, Reaction>());
  /** Said at your moment: it's in the talk as you send it (`unsaid`), and goes when it can. */
  const say = (kind: "text" | "gif" | "note", extra: { text?: string; gif?: Reaction["gif"]; at?: number } = {}): boolean => {
    const at = extra.at ?? placeNow(wallClock(), clock);
    const g = extra.gif;
    const sent = watchApi.say(seasonId, couchId, n, { at, kind, text: extra.text, gif: g ? { id: g.id, url: g.url, w: g.w, h: g.h, title: g.title } : undefined });
    const done = sent.done.then((r) => {
      const { reaction } = r as { reaction?: Reaction };
      if (reaction) {
        saidAs.current.set(sent.key, reaction);
        hear(reaction);
      }
      return reaction ?? null;
    });
    done.catch((e: Error) => {
      if (takenOut(e)) return;
      toast.quiet(e.message || "That didn't go through");
      // Typed: back in the box, unless there's something else in it.
      if (kind === "text") setText((x) => x || (extra.text ?? ""));
    });
    if (kind !== "note") return true;
    // A note (Score it, typed) is a one-tap save: its Undo takes it back whole.
    const undo = () => {
      if (outbox.takeOut(sent.key)) return;
      void done.then((r) => r && gone(r), () => {});
    };
    toast(toYourself ? "Noted" : "Noted for the couch", { undo });
    void orWaiting(sent).then((r) => r === "waiting" && toast(toYourself ? "Noted. Goes when you’re back" : "Noted. Goes to the couch when you’re back", { undo }), () => {});
    return true;
  };

  /** Taken back: gone from here at once, and from everybody's when that's in. */
  const gone = (r: Reaction) => {
    forget(r);
    watchApi.unsay(seasonId, n, r.id).done.catch((e: Error) => {
      if (takenOut(e)) return;
      toast.quiet(e.message || "That didn't go through");
      hear(r);
    });
  };

  // Score it, typed: each save a read makes, timed at the moment the panel opened; the last one lands as today's do (Undo).
  const scoreTyped = async (bodies: ReadBody[], how?: Landing) => {
    let ok = false;
    for (const b of bodies) {
      const id = await scoreAct.add({ ...b, at: startedAt }, how);
      if (!id) break;
      ok = true;
    }
    return ok;
  };

  const send = () => {
    const t = text.replace(/\s+/g, " ").trim();
    if (!t) return;
    setText("");
    say("text", { text: t });
  };

  const takeBack = (r: Reaction) => {
    // One that may have got in is taken back by its key; one that has since this was drawn is a line like any.
    const { id } = r;
    const [key, inAlready] = id.startsWith(UNSENT) ? [id.slice(UNSENT.length), saidAs.current.get(id.slice(UNSENT.length))] : [null, r];
    if (inAlready) gone(inAlready);
    else if (key) outbox.takeOut(key);
    // A mis-tap on the X is undone: it goes back at its own moment (human guards).
    toast("Taken back", { undo: () => void say(r.kind as "text" | "gif" | "note", { text: r.text ?? undefined, gif: r.gif, at: r.runtimeMs }) });
  };

  // Score it's shapes once the episode's on (409 before it airs, or a show with no rulebook: tried again each minute).
  useEffect(() => {
    if (phase !== "on" || sc) return;
    // Before it airs (Round 2k's countdown) Score it isn't open yet: ask once it starts.
    const wait = clock.since !== null ? clock.since - Date.now() : 0;
    if (wait > 0) {
      const t = setTimeout(() => setScTried((k) => k + 1), wait + 1000);
      return () => clearTimeout(t);
    }
    let live = true;
    scoreApi.shapes(seasonId, couchId, n).then(
      (x) => {
        if (!live) return;
        setSc(x);
        setScAsked(true);
      },
      () => {
        if (live) setScAsked(true);
        const t = setTimeout(() => live && setScTried((k) => k + 1), 60_000);
        return () => clearTimeout(t);
      }
    );
    return () => {
      live = false;
    };
  }, [phase, sc, scTried, seasonId, couchId, n, clock.since]);

  // Show calls: read at your point every 8 s while it's on (and the page is seen), and after every write.
  // Someone else's result reaching you, or their call opening at your point: a buzz (buzz.ts). The first read, and what a jump
  // brings in, settle quietly.
  useEffect(() => {
    const ids = results.filter((r) => !r.mine).map((r) => r.id);
    const was = buzzedResults.current;
    buzzedResults.current = new Set([...(was ?? []), ...ids]);
    if (was && Date.now() > quietUntil.current && ids.some((id) => !was.has(id))) buzz("result");
  }, [results]);
  useEffect(() => {
    if (!calls) return;
    const ids = calls.calls.filter((v) => !v.maker.you && v.openness === "open").map((v) => v.id);
    const was = buzzedCalls.current;
    buzzedCalls.current = new Set([...(was ?? []), ...calls.calls.map((v) => v.id)]);
    if (was && Date.now() > quietUntil.current && ids.some((id) => !was.has(id))) buzz("call");
  }, [calls]);

  const loadCalls = useCallback(async () => {
    try {
      const r = await showCallsApi.read(seasonId, couchId, n, placeNow(wallClock()), shutPolls(seasonId, n));
      if (onCouch.current !== couchId) return;
      setCalls(r);
      callsNext.current = r.next ?? null;
      nightRearm.current();
    } catch {
      // A show with no rulebook yet, or a moment out of reach: no calls this time.
    }
    lastCalls.current = Date.now();
  }, [seasonId, couchId, n, placeNow]);
  useEffect(() => {
    loadCallsRef.current = loadCalls;
  });
  useEffect(() => {
    if (!makeAsked || makeDone.current || phase !== "on" || !sc) return;
    makeDone.current = true;
    setMakeOpen(true);
  }, [makeAsked, phase, sc, setMakeOpen]);
  useEffect(() => {
    if (phase === "on") void loadCalls();
  }, [phase, loadCalls]);
  useEffect(() => {
    if (phase !== "on" || nightMode) return;
    const t = setInterval(() => document.visibilityState === "visible" && void loadCalls(), 8000);
    return () => clearInterval(t);
  }, [phase, loadCalls, nightMode]);

  // Live nights (step 4a): one tick of the night's ask. The room's version (with the heartbeat every 20 s and who's on every 30 s);
  // moved, everything read again (the reactions and results, the calls, the badge); else a read whose next moment has come (your
  // clock reaching something already said, a call's moments, a call's Undo passing) or that's a minute old while the clock runs.
  // A ticket to renew (401) or an ask that didn't get through: the night read again. Off (404): back to the polls.
  const nightTick = async (session: string | null, runs: boolean, readWatch: () => Promise<void>) => {
    const nt = nightRef.current;
    if (!nt) return;
    const wall = Date.now();
    const at = placeNow(wall);
    const due = (x: NightNext | null) => !!x && ((x.ms !== null && at >= x.ms) || (x.wall !== null && wall >= x.wall));
    let watchDue = due(watchNext.current) || (runs && wall - lastRead.current >= NIGHT_READ_MS);
    const callsDue = due(callsNext.current) || (runs && wall - lastCalls.current >= NIGHT_READ_MS);
    const beat = !!couchId && clockIn.current && wall - lastBeat.current >= BEAT_MS;
    const on = !!couchId && wall - lastOn.current >= NIGHT_ON_MS;
    let moved = false;
    try {
      const a = await nightApi.ask(seasonId, n, { t: nt.ticket, beat, on, together: session });
      if (beat) lastBeat.current = wall;
      if (on) lastOn.current = wall;
      seeWatchers(a);
      moved = a.v !== knownV.current;
    } catch (e) {
      if ((e as { status?: number }).status === 404) {
        setNightOff(true);
        return;
      }
      watchDue = true;
    }
    if (moved || watchDue) await readWatch();
    if (moved || callsDue) await loadCalls();
    if (moved) {
      refreshBadge(seasonId, couchId);
      knownV.current = nightRef.current?.v ?? null;
    }
  };
  useEffect(() => {
    nightTickRef.current = nightTick;
  });

  // Your own watch along (together, the session's loop above asks): the room's version every 5 s while someone else on the couch
  // is watching this episode along, every 15 s running alone, every 20 s paused alone for ten minutes (its heartbeat) and then
  // not at all until the clock runs; back in front, at once.
  useEffect(() => {
    if (!nightMode || phase !== "on" || together) return;
    let stop = false;
    let busy = false;
    let t: ReturnType<typeof setTimeout> | undefined;
    const stoppedAt = clock.since === null ? Date.now() : null;
    // The next tick: the ask's own pace, and no later than the moment a read said something's due (a line said ahead of you
    // reaches you then, not at the next ask). `first`: a beat after opening (or the clock's start, stop or move), for the ask.
    const schedule = (first = false) => {
      if (stop) return;
      const runs = clockRef.current.since !== null;
      const others = watchersRef.current.list.some((w) => w.userId !== me);
      const every = first ? NIGHT_OTHERS_MS : others ? NIGHT_OTHERS_MS : runs ? NIGHT_ALONE_MS : stoppedAt !== null && Date.now() - stoppedAt < PAUSED_BEAT_FOR_MS ? BEAT_MS : null;
      const soon = nightSoonRef.current(runs);
      const wait = every === null ? soon : soon === null ? every : Math.min(every, soon);
      if (t) clearTimeout(t);
      t = wait === null ? undefined : setTimeout(tick, wait);
    };
    const tick = async () => {
      if (stop || busy) return;
      busy = true;
      const runs = clockRef.current.since !== null;
      try {
        if (document.visibilityState === "visible") await nightTickRef.current(null, runs, () => loadRef.current(placeNow(Date.now()), false));
      } catch {
        // The next tick tries again.
      } finally {
        busy = false;
      }
      schedule();
    };
    schedule(true);
    // A read outside the loop with a sooner next moment: the tick moves up (never while one's reading: it schedules after).
    nightRearm.current = () => {
      if (!stop && !busy) schedule();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      stop = true;
      nightRearm.current = () => {};
      if (t) clearTimeout(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, [nightMode, phase, together, clock.since, me, placeNow]);

  // The chat's badge stands down while the night's ask brings it (a chat line moves the version); closing reads it again.
  useEffect(() => {
    if (!nightMode || phase !== "on") return;
    nightWatching.add(seasonId);
    return () => {
      nightWatching.delete(seasonId);
      refreshBadge(seasonId, couchId);
    };
  }, [nightMode, phase, seasonId, couchId, refreshBadge]);
  /** A call write, then a fresh read; a refusal said quietly. */
  const callWrite = async (f: () => Promise<unknown>) => {
    if (callBusy) return false;
    setCallBusy(true);
    try {
      await f();
      await loadCalls();
      return true;
    } catch (e) {
      toast.quiet((e as Error).message);
      return false;
    } finally {
      setCallBusy(false);
    }
  };
  const makeCall = async (b: MakeCallBody) => {
    // Never sent late: friends would get a question whose moment has gone. The set-up stays.
    if (outbox.lost()) {
      toast.quiet("No signal. Make it when you're back");
      return false;
    }
    let made: { id: string; tells?: string[] } | null = null;
    const ok = await callWrite(async () => {
      made = await showCallsApi.make(seasonId, couchId, n, { ...b, at: placeNow(wallClock()), mode });
    });
    if (ok && made) {
      const { id, tells = [] } = made as { id: string; tells?: string[] };
      // Undo takes it back and opens its setup again, as it was (docs/PLAN-create-a-game.md B4; the journey's path 6).
      toast(doneAndTells("Made", tells, 10_000), {
        ms: 10_000,
        undo: () =>
          void callWrite(() => showCallsApi.undo(seasonId, couchId, n, id)).then((back) => {
            if (!back) return;
            setUndone((x) => x + 1);
            setMakeOpen(true);
          }),
      });
    }
    return ok;
  };
  /** Sent, or kept till it can be: the calls read again once it's in, or once it's a no. `kept`: what's said if it has to wait. */
  const tapped = (sent: { key: string; done: Promise<unknown> }, kept?: string) => {
    if (kept) void orWaiting(sent).then((r) => r === "waiting" && toast(`${kept}. Goes to the couch when you’re back`), () => {});
    const late = sayLate(sent);
    sent.done.then(
      () => loadCalls(),
      (e: Error) => {
        if (takenOut(e)) return;
        toast.quiet(winBack(e.message, late(), null, (e as Refused).stands));
        return loadCalls();
      }
    );
  };
  const cardActs: CardActs = {
    answer: (v, a) => {
      // A double tap is one answer: its second never takes it back.
      if (a === null && secondTap()) return;
      // Yours as you tap; what the server says of it is read after.
      setCalls((r) => r && { ...r, calls: r.calls.map((x) => (x.id === v.id ? answered(x, a) : x)) });
      const at = placeNow(wallClock());
      // Open where you are, and the couch can't have heard where that is: your clock's stopped, or it was set with no signal. Never one it's been past here.
      const unheard = clockRef.current.since === null || !clockIn.current || tgRef.current?.version === -1;
      tapped(showCallsApi.tap(seasonId, couchId, n, v.id, { answer: a, at, stopped: unheard && Math.max(been.get(beenKey) ?? 0, at) < v.closesAtMs }, !!v.yours));
    },
    say: (v, a) => tapped(showCallsApi.tap(seasonId, couchId, n, v.id, { said: a, at: placeNow(wallClock()) }), a),
    score: (v, a) => {
      const body = scoreFor(v, a);
      if (body)
        void scoreAct.add(body).then((id) => {
          setFromCall(id);
          return loadCalls();
        });
    },
    end: (v) => void callWrite(() => showCallsApi.act(seasonId, couchId, n, v.id, { end: true })),
    remove: (v) =>
      void callWrite(async () => {
        await showCallsApi.undo(seasonId, couchId, n, v.id, placeNow(wallClock()));
        toast(couchId ? "Deleted · gone for everyone" : "Deleted");
      }),
    carry: (v) =>
      void callWrite(async () => {
        await showCallsApi.act(seasonId, couchId, n, v.id, { carry: true });
        toast("Carried to the next episode · the couch is told", { undo: () => void callWrite(() => showCallsApi.act(seasonId, couchId, n, v.id, { uncarry: true })) });
      }),
    letGo: (v) => void callWrite(() => showCallsApi.act(seasonId, couchId, n, v.id, { letGo: true })),
  };

  /** After a write: what reaches you now, at once (the version moved). */
  const refresh = async () => {
    rvRef.current = "";
    await load(placeNow(wallClock()), false);
  };
  const scoreAct: ScoreActions = {
    add: async (body, how) => {
      if (scoring.current) return null;
      scoring.current = true;
      try {
        const sent = scoreApi.add(seasonId, couchId, n, { ...body, at: body.at ?? placeNow(wallClock()), mode });
        const got = await orWaiting<{ id: string }>(sent);
        if (got === "waiting") {
          void sent.done.then(
            (r) => {
              scoredAs.current.set(sent.key, (r as { id: string }).id);
              return refresh();
            },
            (e: Error) => takenOut(e) || toast.quiet(e.message || "That result didn't go through")
          );
          toast("Scored. Goes to the couch when you’re back", { undo: () => void scoreAct.takeBack(`${UNSENT}${sent.key}`) });
          return `${UNSENT}${sent.key}`;
        }
        const r = got.body;
        await refresh();
        // Votes read land as one toast, when who's out does (Round 2e); every other result at once.
        if (body.votes != null) return r.id;
        if (landedTimer.current) clearTimeout(landedTimer.current);
        setLanded(r.id);
        setLanding(how ?? null);
        landedTimer.current = setTimeout(() => setLanded(null), 3500);
        return r.id;
      } catch (e) {
        toast.quiet((e as Error).message);
        return null;
      } finally {
        scoring.current = false;
      }
    },
    takeBack: async (id) => {
      try {
        if (id.startsWith(UNSENT)) {
          const key = id.slice(UNSENT.length);
          const inAs = scoredAs.current.get(key);
          return inAs ? scoreAct.takeBack(inAs) : void outbox.takeOut(key);
        }
        const sent = scoreApi.takeBack(seasonId, couchId, n, id);
        if ((await orWaiting(sent)) === "waiting") {
          void sent.done.then(refresh, () => {});
          toast("Taken back. Goes to the couch when you’re back");
          return;
        }
        await refresh();
      } catch (e) {
        toast.quiet((e as Error).message);
      }
    },
    hide: async (id) => {
      try {
        const sent = scoreApi.act(seasonId, couchId, n, id, { action: "hide" });
        if ((await orWaiting(sent)) === "waiting") {
          setResults((l) => l.filter((x) => x.id !== id));
          void sent.done.then(refresh, () => {});
          return;
        }
        await refresh();
      } catch (e) {
        toast.quiet((e as Error).message);
      }
    },
  };
  /** That's how it went, too: whether it's still waiting to be sent. */
  const confirmed = async (id: string, at: number): Promise<boolean> => {
    const sent = scoreApi.act(seasonId, couchId, n, id, { action: "confirm", at });
    if ((await orWaiting(sent)) === "waiting") {
      void sent.done.then(refresh, () => {});
      toast("Got it. Goes to the couch when you’re back");
      return true;
    }
    await refresh();
    return false;
  };
  const stageAct: StageActions = {
    read: async (entry, at) => {
      try {
        return await scoreApi.stage(seasonId, couchId, n, entry, at);
      } catch (e) {
        toast.quiet((e as Error).message);
        return null;
      }
    },
    add: (body, how) => scoreAct.add(body, how),
    confirm: async (id, at) => {
      try {
        if (await confirmed(id, at)) return true;
        if (landedTimer.current) clearTimeout(landedTimer.current);
        setLanded(id);
        setLanding(null);
        landedTimer.current = setTimeout(() => setLanded(null), 3500);
        return true;
      } catch (e) {
        toast.quiet((e as Error).message);
        return false;
      }
    },
    reveal: async (id) => {
      try {
        await scoreApi.reveal(seasonId, couchId, n, id);
        void refresh();
        return true;
      } catch (e) {
        toast.quiet(noSignal(e) ? "No signal. It opens when you're back" : (e as Error).message);
        return false;
      }
    },
    full: (segment) => {
      setStageOpen(null);
      setScoreOpen({ k: "what", seg: segment });
    },
    say: (words) => toast.quiet(words),
  };
  const reveal = async (rs: LiveSeen[]) => {
    try {
      await Promise.all(rs.map((r) => scoreApi.reveal(seasonId, couchId, n, r.id)));
      await refresh();
      setCoverOpen(null);
      return true;
    } catch (e) {
      toast.quiet(noSignal(e) ? "No signal. It opens when you're back" : (e as Error).message);
      return false;
    }
  };
  const side = async (r: LiveSeen) => {
    try {
      await confirmed(r.id, placeNow(wallClock()));
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  const paused = phase === "on" && clock.since === null;
  // A "3, 2, 1" counting down: the clock starts for everyone in it at the same moment.
  const counting = phase === "on" && clock.since !== null && clock.since > now;
  // Who can join you (ui/here.tsx): your friends, by the switch, which also lets them into a show you keep to yourself or haven't on your shows. On a night of the
  // couch's they're all asked, and there's none.
  const home = useHome().data;
  const turnDoor = useEpisodeSwitch(seasonId, n, { name: show.header?.show.name ?? "this show", following: show.following, watchingPrivately: show.watchingPrivately });
  const door = together ? null : couchDoor({ couch: show.couch, many: (home?.couches.length ?? 0) > 1, me, told: home?.user.shareWhere !== false, just, kept: show.watchingPrivately || !show.following, turn: turnDoor });
  /** What you say goes to nobody else here. */
  const toYourself = !couchId || show.watchingPrivately || !show.following;
  const pct = (ms: number) => `${Math.min(100, (ms / lengthMs) * 100)}%`;
  // Who else is on it, each where their clock has got to since it was read; said on the talk's edge. Together, the people in it
  // are with you (they're on its clock).
  const inIt = new Set((tg?.people ?? []).map((p) => p.userId));
  const others = phase === "start" || !couchId ? [] : watchers.list.filter((w) => !together || !inIt.has(w.userId)).map((w) => ({ ...w, pos: watcherAt(w, Math.max(0, now - watchers.at)), ...airedNow(w, now - watchers.at) }));
  // How far apart goes by the airing, between two kinds of copy; the minute anybody's said to be at is their own.
  const airFrom = info?.airAt ? Date.parse(info.airAt) : null;
  const yours: Where = { at: clockPos, slot: runtimeMs, copy: mode === "live" ? null : copySaid, aired: mode === "live" && !together && airFrom != null ? Math.max(0, now - airFrom - lagAt(lag, now)) : null };
  // Together: who's here with you, and what the last change to the clock says (a pause or an ad break stays until it's undone).
  const here = (tg?.people ?? []).filter((p) => p.here && p.userId !== me).map((p) => p.name);
  const nightIn = (night?.in ?? []).filter((p) => p.userId !== me).map((p) => p.name);
  const inHere: InIt[] = [
    ...(tg?.people ?? []).filter((p) => p.here && p.userId !== me).map((p): InIt => ({ id: p.userId, name: p.name, where: "with you", state: "with" })),
    ...others.map((o): InIt => {
      const apart = nearFor({ at: o.pos, copy: o.copy, aired: o.aired }, yours) - clockPos;
      const state = o.ad ? "ad" : !o.running ? "paused" : Math.abs(apart) > 3000 ? "apart" : "with";
      return { id: o.userId, name: o.name, state, where: o.ad ? "in an ad break" : state === "paused" ? `paused at ${runtimeText(o.pos)}` : offsetText(apart), ahead: together ? 0 : apart };
    }),
    ...(phase === "start" || !couchId ? [] : watchers.gone).map((g): InIt => ({ id: g.userId, name: g.name, ...(g.pausedAt != null ? { state: "paused" as const, where: `paused at ${runtimeText(g.pausedAt)}` } : { state: "lost" as const, where: lastHeard(g.agoMs + Math.max(0, now - watchers.at)) }) })),
  ];
  const withLine = here.length ? namesLine(here) : nightIn.length ? namesLine(nightIn) : "";
  const hold = tg?.change && (paused || ad) && (tg.change.what === "pause" || tg.change.what === "ad") ? tg.change : null;
  const holdLine = hold ? changeLine({ what: hold.what, by: hold.by, mine: hold.userId === me, at: pos }) : null;

  // Before it airs (Round 2k): the clock waits for airtime, not a together "3, 2, 1".
  const preAir = counting && !together && clock.since! - now > COUNTDOWN_MS;
  const ended = phase === "on" && !lobby && !preAir && !counting && clockPos >= lengthMs;
  const behindMin = Math.floor(lagAt(lag, now) / 60_000);
  const stateWord = preAir ? "Starts soon" : counting ? "Starting" : ad ? "Ad break" : paused ? "Paused" : together ? "Together" : mode === "live" ? (behindMin ? `${behindMin} min behind` : "Live") : "Your clock";
  const shown = results.filter((r) => r.at <= pos);
  // The episode's stages from its rulebook (W4): the pill opens them; its "next:" names the first you've seen nothing in.
  const stages = sc ? stagesOf(sc) : [];
  const upNext = stages.length ? nextStage(stages, shown) : null;

  // ---- the night's polls (night-polls.tsx; docs/PLAN-show-nights.md) ----
  // They come with the calls' read. When each is due is this phone's to know: on live television by how long it's been on, less whatever you've fallen behind; else by your own clock.
  // (An advert stops your clock and not the airing's, and nothing else here ticks then.)
  // (Together on a live night, a pause for everybody is the adverts: there's no other button for them. So the airing's gone on, and a break's the best time to be asked. Somebody who'd really
  // stopped the television has one that much sooner, and none of them says anything's happened.)
  const wall = useNow(phase === "on" && mode === "live");
  const live = mode === "live" && info?.airAt ? Math.max(wall, now) - Date.parse(info.airAt) - (together ? 0 : lagAt(lag, Math.max(wall, now))) : null;
  // Yours as you tap it, till the server's said it back.
  const [saying, setSaying] = useState<Record<string, { answer: string; asked: number }>>({});
  const pollsNow = useMemo(() => {
    const r = callsRead?.polls ?? null;
    if (!r || !Object.keys(saying).length) return r;
    const mine = (p: (typeof r.polls)[number], s: { answer: string; asked: number }) => ({ ...p, yours: s, given: [...(p.given ?? []).filter((g) => !g.you), { userId: me, name: myName, you: true, answer: s.answer }] });
    return { ...r, polls: r.polls.map((p) => (saying[p.key] && saying[p.key].answer !== p.yours?.answer ? mine(p, saying[p.key]) : p)) };
  }, [callsRead, saying, me, myName]);
  const nightAsks = useNightPolls({
    seasonId,
    n,
    episode: epTitle(show.words, n),
    me: { id: me ?? "you", name: myName ?? "You" },
    read: pollsNow,
    ready: !!info,
    at: pos,
    through: through({ at: clockPos, slotMs: runtimeMs, airing: live, copyMs: copyMs, whole: withAds === false }),
    slotMs: runtimeMs,
    playing: phase === "on" && !preAir && !counting && (running || (mode === "live" && (ad || together))),
    over: phase === "end",
    // A friend's call goes first, while it's coming down.
    quiet: talkPanel || emojiUp || makeOpen || stagesOpen || !!stageOpen || !!scoreOpen || !!sheet || !!landed || sp.looking || (calls?.calls ?? []).some((v) => !v.maker.you && !v.yours && v.openness === "open" && pos - v.madeAtMs < 30_000),
    here: inHere.filter((h) => h.state === "with" || h.state === "ad" || (h.state === "apart" && Math.abs(h.ahead ?? 0) < 120_000)).map((h) => ({ id: h.id, name: h.name })),
    colour: showColour,
    onSay: (key, answer, asked) => {
      setSaying((x) => ({ ...x, [key]: { answer, asked } }));
      const sent = showCallsApi.poll(seasonId, couchId, n, { poll: key, answer, at: placeNow(wallClock()), asked, shut: shutPolls(seasonId, n) });
      const forget = () => setSaying((x) => (x[key]?.answer === answer ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== key)) : x));
      sent.done.then(
        (r) => {
          const polls = r as unknown as NonNullable<CallsRead["polls"]>;
          if (onCouch.current === couchId) setCalls((c) => c && { ...c, polls: { polls: polls.polls, people: polls.people } });
          forget();
        },
        (e: Error) => {
          if (takenOut(e)) return;
          forget();
          toast.quiet(e.message || "That didn't go through");
        }
      );
    },
    onShut: () => void loadCalls(),
  });
  // At its end the night's own asking has stopped: what the others say to the last of them is read as the page comes, and twice more in its first minute.
  useEffect(() => {
    if (phase !== "end") return;
    const ts = [0, 20_000, 60_000].map((ms) => setTimeout(() => document.visibilityState === "visible" && void loadCallsRef.current(), ms));
    return () => ts.forEach(clearTimeout);
  }, [phase]);

  // ---- the chat (W1) ----
  // One timeline in the episode's time, oldest first, newest by the bar, nothing past your moment: what the couch said (yours on
  // the right), Reddit's episode thread as it's paced in, tonight's results as dividers, and each call where it was made.
  const redditLive = mode === "live" && !together;
  const upTo = pos + 1000;
  type Moment = { at: number; line: Line } | { at: number; result: LiveSeen } | { at: number; call: CallView } | { at: number; covered: LiveSeen } | { at: number; poll: { key: string; node: React.ReactNode } };
  // Covered until you say (W5; the user, 2026-12-04, round 5: whoever timed it): the earliest covered result that has reached you
  // is a line in the chat at its moment, and everything after it but your own waits behind one line until you've seen it.
  const heldAt = sc ? heldFrom(shown, pos) : null;
  const firstCovered = heldAt == null ? null : (shown.find((r) => r.covered && r.at === heldAt) ?? null);
  const allTalk: Moment[] = [
    ...lines.filter((r) => r.runtimeMs <= upTo).map((line) => ({ at: line.runtimeMs, line })),
    // Yours still on their way: there as you send them.
    ...unsaid(unanswered, `watch:${seasonId}:${n}:${couchId}`, me, myName).filter((r) => r.runtimeMs <= upTo && !lines.some((l) => l.mine && l.runtimeMs === r.runtimeMs && l.text === r.text)).map((line) => ({ at: line.runtimeMs, line })),
    ...(sc ? shown.filter((r) => !r.covered && r.result).map((result) => ({ at: result.at, result })) : []),
    ...(calls?.calls ?? []).filter((v) => v.openness !== "notYet" && v.madeAtMs <= upTo).map((call) => ({ at: call.madeAtMs, call })),
    ...nightAsks.lines.map((l) => ({ at: l.at, poll: l })),
    ...(firstCovered ? [{ at: firstCovered.at, covered: firstCovered }] : []),
  ].sort((a, b) => a.at - b.at || ("covered" in a ? -1 : "covered" in b ? 1 : 0));
  const yoursToSay = (t: Moment) => ("line" in t && t.line.mine) || ("result" in t && t.result.mine) || ("call" in t && t.call.maker.you) || "covered" in t || "poll" in t;
  // Anything at its very moment is held too: it may be about it.
  const talk = heldAt == null ? allTalk : allTalk.filter((t) => t.at < heldAt || yoursToSay(t));
  const redditText = useRedditText();
  // Hide names (Settings): the season's cast (everyone it's had, read with the thread) covered in Reddit's comments.
  const nameCover = useNameCover(reddit?.names ?? thread.opened?.names ?? []);
  // Reddit's episode thread, each comment a minute after its moment and never past yours (ui/reddit-pacer.ts).
  const airAt = reddit?.airAt ?? 0;
  const came = useRedditPacer({
    pool: !reddit || reddit.airAt == null || redditOff || phase !== "on" ? NO_COMMENTS : reddit.comments,
    live: redditLive && lagAt(lag, now) === 0 && !(paused && !ad),
    held: paused && !(ad && redditLive),
    // Live, a comment's time is the airing's (ads and all), so your moment is now, less what you've paused; on your own clock,
    // the airtime plus where you are in the episode.
    moment: (_, wall) => (redditLive ? wall - lagAt(lagRef.current, wall) : airAt + broadcastAt(waitedAt(clockRef.current, wall), runtimeMs, copyMs)),
    // (Waiting for it to start, there's nothing anybody could be ahead of.)
    delay: preAir ? 0 : REDDIT_DELAY,
    catchUp: REDDIT_CATCH_UP,
    // Live, where your clock was when its minute was up (a comment's own time is the airing's, ads and all, so it would read ahead of
    // you); on your own clock its place in your copy, worked out as it's drawn.
    stamp: (c, wall) => (redditLive && c.at >= airAt ? Math.max(0, clockAt(clockRef.current, wall) - Math.max(0, wall - lagAt(lagRef.current, wall) - REDDIT_DELAY - c.at)) : null),
  });
  const liveOff = redditLive ? (mark?.off ?? 0) : null;
  const placeOf = usePlace(liveOff, airAt, runtimeMs, copyMs);
  // How far of it has reached you: on your own clock, a minute short of your moment, those that came before you went back too.
  // (And all that was said before it began: that waits for nothing.)
  const redditTo = redditLive ? upTo : Math.min(upTo, Math.max(0, placeOf(airAt + broadcastAt(clockPos, runtimeMs, copyMs) - REDDIT_DELAY) + 1000));
  const redditEnd = heldAt == null ? redditTo : Math.min(heldAt, redditTo);
  const reached = useRedditTalk({ came, before: redditOff ? null : thread.opened, placeOf, end: redditEnd, off: silenced, threads: [...(reddit?.threads ?? []), ...(thread.opened?.before ?? [])].map((t) => t.id) });
  // (Less whatever they've taken down.)
  const redditSaid = fromLobby.hidden.size ? reached.said.filter((c) => !fromLobby.hidden.has(c.id)) : reached.said;
  // Something about the episode has been shown here: somebody else's result, or their word or Reddit's from inside it. (What Reddit says before it's on is about nothing in it.)
  if (!told && phase === "on" && (shown.some((r) => !r.mine) || lines.some((l) => !l.mine && l.runtimeMs <= upTo && l.runtimeMs > 0) || redditSaid.some((c) => c.place > 60_000))) setTold(true);
  const heldCount = heldAt == null ? 0 : allTalk.length - talk.length + (redditOff ? 0 : reached.count(heldAt, redditTo).n);
  // What stands here is kept for the next time in.
  useKeepTalk(redditPlace, redditAdded.ids, reddit, thread.opened?.before, redditSaid, phase === "on" && !redditOff && thread.answered);
  // None yet, from the episode itself: when the first is, if it's known (a minute after it was said, as each is).
  const redditFirst = firstOf({ next: thread.opened?.next ?? [], pool: reddit?.comments ?? NO_COMMENTS, begins: airAt, off: silenced });
  const firstPlace = redditFirst == null ? null : liveOff != null ? placeOf(redditFirst) : placeOf(redditFirst + REDDIT_DELAY);
  const redditWait = !thread.answered || thread.coming || thread.filling || thread.failed || !reddit?.threads.length || redditSaid.some((c) => c.at >= airAt) ? undefined : firstPlace != null && firstPlace > pos ? `at ${runtimeText(firstPlace)}` : redditSaid.length ? undefined : null;
  // Opened, or your moment jumped: the thread for where you are now. (Your own clock, how far into the airing; live, the thread's own time.)
  const momentRef = useRef<(wall: number) => number>(() => 0);
  useEffect(() => {
    momentRef.current = (wall) => (redditLive ? wall - lagAt(lagRef.current, wall) : broadcastAt(waitedAt(clockRef.current, wall), runtimeMs, copyMs));
  });
  const airAtRef = useRef(reddit?.airAt);
  useEffect(() => {
    airAtRef.current = reddit?.airAt;
  });
  const marks = phase === "on" && !redditOff;
  useEffect(() => {
    if (!marks) return;
    let last: Stood | null = null;
    const tick = () => {
      const wall = Date.now();
      const moment = momentRef.current(wall);
      if (cameIn(last, { moment, wall })) {
        const cut = moment - REDDIT_DELAY;
        // (Live, and only just on or not yet: everything from before it, up to now.)
        const all = Math.min(wall, airAtRef.current ?? 0);
        setMark({ at: redditLive ? { upto: Math.max(Math.floor(all / 60_000) * 60_000, Math.min(wall, Math.ceil(cut / 60_000) * 60_000)), live: lagAt(lagRef.current, wall) <= LAG_LIVE } : { into: intoFor(moment, REDDIT_DELAY) }, off: clockAt(clockRef.current, wall) - cut });
      }
      last = { moment, wall };
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [marks, redditLive]);
  // Where it starts, under what people said before it (1200).
  const begins: TalkLine | null = !preAir && !counting && redditSaid.length > 0 && redditSaid[0].place < 0 ? { key: "begins", place: 0, when: "", fresh: false, node: <Begins>{epTitle(show.words, n)} starts</Begins> } : null;
  // On a channel with ads, for an episode that aired in a slot. Thread or not: one can be pasted once you're in (hidden until then,
  // the user couldn't find it: 2026-12-16). Once its slot's length has read: the guess comes from it.
  // Until it has, the question stands without its numbers, so nothing on the clock's sheet moves up as they come (BACKLOG 859).
  const slotUnread = runMin == null && !info && card.isPending;
  const adsChoice =
    (runMin || slotUnread) && withAds !== false && header.release !== "binge" ? (
      <AdsChoice
        waiting={slotUnread}
        ads={ads}
        typed={ads.lengths[n] ?? null}
        guess={copyGuess}
        slotMs={runtimeMs}
        onChange={(a) => {
          const lengths = { ...ads.lengths };
          if (a.length === null) delete lengths[n];
          else if (a.length !== undefined) lengths[n] = a.length;
          const next = { none: a.none ?? ads.none, said: true, lengths };
          setAds(next);
          try {
            localStorage.setItem(adsKey(seasonId), JSON.stringify(next));
          } catch {
            /* private browsing: it lasts the visit */
          }
        }}
      />
    ) : null;
  const callStatus = (v: CallView): CallLineStatus => {
    const d = v.decision;
    if (d?.answer && !d.covered) return v.yours === d.answer ? { text: d.answer, mark: "won" } : { text: v.yours ? `${d.answer} · you missed` : d.answer, mark: null };
    if (d?.covered) return { text: "Decided", mark: null };
    if (v.yours) return { text: v.yours, mark: "mine" };
    return v.openness === "open" ? { text: "Answer", mark: "ask" } : { text: "See it", mark: null };
  };
  // A call's line opens its card and brings it into view in the top, opened to at least half if the chat had been dragged up over it.
  const [callAsk, setCallAsk] = useState<{ id: string; n: number } | null>(null);
  const showCallCard = (id: string) => {
    lookInto("stack", null);
    // The stack opens it (folded, it's a line) and brings it into view.
    setCallAsk((x) => ({ id, n: (x?.n ?? 0) + 1 }));
  };
  // The night's parts, drawn where the layout puts them (today: the top pane; A and B: a sheet; C: a tab).
  const gamesShown = games?.games ?? [];
  // A door's look into the top (a row's door, the cast's Stats, a call): the split opened for that one look (never
  // kept), the shelf folded over it, the part scrolled into view under the pinned overview; the same door again, or a drag, puts the kept stop back.
  const lookInto = (part: string, focus: string | null) => {
    if (deep?.part === part && deep.focus === focus && sp.looking) {
      setDeep(null);
      sp.unwiden();
      return;
    }
    setDeep({ part, focus });
    sp.widen(0.8);
    window.setTimeout(() => {
      const t = topRef.current;
      const el = t?.querySelector<HTMLElement>(focus ? `[data-fold="${CSS.escape(focus)}"]` : `[data-wa-part="${part}"]`);
      if (t && el) t.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top - t.getBoundingClientRect().top + t.scrollTop - (overRef.current?.offsetHeight ?? 0) - 6), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 60);
  };
  const stackEl = (focus: string | null = null, lead: string | null = null, tail: React.ReactNode = null) => (
    <>
        {/* The stack (W2): the cast card pinned first, the calls, your games, each a fold line unless it waits on you or just changed
            (live-cards.tsx LiveStack, src/new/ui/fold.tsx). */}
        {!preAir && (games || sc || calls?.calls.length) ? (
          <LiveStack
            night={`${seasonId}:${n}`}
            n={n}
            games={gamesShown}
            sc={sc}
            cast={{ results: shown, onOpen: (name: string) => drill.open({ kind: "cast", name }), seasonId, couchId, at: runtimeText(Math.min(clockPos, lengthMs)) }}
            calls={[...(calls?.calls ?? [])].reverse().map((v) => {
              const status = callStatus(v);
              const d = v.decision;
              return {
                id: v.id,
                waiting: v.openness === "open" && !v.yours,
                // A call you just made shows as its card, "Just now", for the stack's 8 s, then folds (decision 36; c-card).
                change: d?.answer && !d.covered ? { key: `d:${d.answer}` } : v.maker.you && v.undoUntil ? { key: `made:${v.id}`, arrived: true } : null,
                line: callLine({ by: { name: v.maker.name, mine: v.maker.you }, ask: v.question, status: status.mark === "won" ? { ...status, text: "+1" } : status, said: v.yours, state: v.openness === "open" ? "Open" : "Closed" }),
                card: (f) => <ShowCallCard v={v} sc={sc} at={pos} acts={cardActs} busy={callBusy} fold={f} unsent={unsent.some((e) => e.slot === `call:${v.id}`)} />,
              };
            })}
            after={calls?.calls.some((v) => v.decision?.answer) ? <CallTally rows={calls.tally} /> : null}
            show={callAsk}
            focus={focus}
            lead={lead}
            flat={!!lead}
            deeper={overviewOn}
            tail={tail}
          />
        ) : null}
    </>
  );
  /** One of the night's stages, tapped before anything's scored there. */
  const scoreStage = (id: string) => {
    const st = stages.find((s) => s.id === id);
    if (!st) return;
    setStartedAt(Math.floor(placeNow(wallClock()) / 1000) * 1000);
    if (st.outcome) setStageOpen({ k: "stage", stage: st });
    else setScoreOpen({ k: "what", seg: st.id });
  };
  const feedEl = (
    <>
        {sc && shown.length ? (
          <ResultFeed
            results={shown}
            sc={sc}
            fresh={landed}
            yours={games?.yours ?? {}}
            onAnother={(r) => setScoreOpen({ k: "edit", r, adding: true })}
            onTap={(r) => !r.research && setScoreOpen({ k: "edit", r })}
            cover={{
              pos,
              open: coverOpen,
              onOpen: setCoverOpen,
              ask: (id) => scoreApi.covered(seasonId, couchId, n, id, placeNow(wallClock())).catch(() => null),
              reveal: (r) => reveal([r]),
            }}
            onSide={(r) => void side(r)}
          />
        ) : sc && phase === "on" && !preAir && stages.length ? (
          // Nothing scored yet: the night's stages as quiet slots, each its own door to scoring it (show, don't explain: the main
          // session's catch, 2026-12-19). A slot's time is a dash until something's scored there.
          <ul data-result-empty className="mx-4 mt-2 flex flex-wrap gap-1.5">
            {stages.map((st) => (
              <li key={st.id}>
                <button
                  type="button"
                  data-result-slot={st.id}
                  onClick={() => scoreStage(st.id)}
                  className="nd-press relative flex h-9 items-center gap-2 rounded-[2px] px-2.5 text-detail font-bold uppercase tracking-[0.04em] text-muted-foreground outline-1 -outline-offset-1 outline-border after:absolute after:-inset-1"
                >
                  <Plus className="size-3.5" aria-hidden />
                  {st.name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
    </>
  );
  const waiting = calls?.calls.find((v) => v.openness === "open" && !v.yours) ?? null;
  /** A line of the talk: what someone said, or a moment of the night (a result covered or told, a call, a note). */
  const asLine = (t: Moment): TalkLine => {
    const when = runtimeText(Math.min(t.at, lengthMs));
    if ("covered" in t)
      return {
        key: `h:${t.covered.id}`,
        place: t.at,
        when,
        fresh: false,
        // Its line opens it in Tonight (the top widened to half if the chat had been dragged up over it; the line brings itself into view).
        node: (
          <>
            <CoveredDivider
              at={t.at}
              onOpen={() => {
                setCoverOpen(t.covered.id);
                lookInto("tonight", null);
              }}
            />
            <ChatHeld count={heldCount} />
          </>
        ),
      };
    if ("result" in t) {
      // A scored moment as a card at its time (wa-overview-shape.md): what happened, who scored it, each of your games it moved.
      const moved = Object.entries(games?.moved?.[t.result.id] ?? {})
        .map(([id, plus]) => ({ id, plus, name: gamesShown.find((g) => g.leagueId === id)?.name ?? "" }))
        .filter((m) => m.name && m.plus > 0);
      return { key: `d:${t.result.id}`, place: t.at, when, fresh: false, node: <MomentCard r={t.result} sc={sc!} when={when} moved={moved} onTap={t.result.research ? undefined : () => setScoreOpen({ k: "edit", r: t.result })} /> };
    }
    if ("poll" in t) return { key: t.poll.key, place: t.at, when, fresh: false, node: t.poll.node };
    if ("call" in t)
      return {
        key: `c:${t.call.id}`,
        place: t.at,
        when,
        fresh: false,
        node: (
          <li data-chat-call>
            <ChatCallLine
              by={{ userId: t.call.maker.userId, name: t.call.maker.name, mine: t.call.maker.you }}
              ask={t.call.question}
              status={callStatus(t.call)}
              attrs={{ "data-call-chat-line": t.call.id }}
              onClick={() => showCallCard(t.call.id)}
            />
          </li>
        ),
      };
    const r = t.line;
    const line = { key: `l:${r.id}`, place: t.at, when: r.id.startsWith(UNSENT) && unsent.some((e) => e.key === r.id.slice(UNSENT.length)) ? "Waiting to send" : when, fresh: !!r.fresh };
    if (r.kind === "note")
      return {
        ...line,
        node: (
          <ChatNote data-chat-note={r.id} when={line.when} name={r.name} mine={r.mine}>
            {r.text}
          </ChatNote>
        ),
      };
    const body =
      r.kind === "gif" && r.gif ? (
        // eslint-disable-next-line @next/next/no-img-element -- a GIF from its own hosts
        <img src={r.gif.url} alt={r.gif.title || "GIF"} className="mt-0.5 block max-h-[120px] w-[150px] max-w-full rounded-[4px] object-cover" style={{ aspectRatio: `${r.gif.w} / ${r.gif.h}` }} />
      ) : (
        r.text
      );
    // One you said by yourself, with the couch on again: still yours alone, and it says so.
    return { ...line, when: r.alone ? `${line.when} · only you` : line.when, person: { id: r.userId, name: r.name, mine: r.mine, body, onTakeBack: r.mine ? () => takeBack(r) : undefined } };
  };
  // The overview (wa-overview-shape.md): the shelf, pinned at the top's head while you watch; the deeper parts scroll under it once the
  // split's open.
  const overviewOn = phase === "on" && !preAir;
  const settle = useShelfLayout({ top: topRef, pane: talkPane, over: overRef, panel: shelfRef, stop: sp.stop, nonce: sp.nonce, pad: 6, on: overviewOn && !lobby });
  const yourCalls: YourCall[] = (calls?.calls ?? []).map((v) => ({ id: v.id, question: v.question, yours: v.yours, openness: v.openness, segmentName: v.segmentName, decision: v.decision ? { answer: v.decision.answer, covered: v.decision.covered } : null }));
  const callsDecided = yourCalls.filter((c) => c.yours && c.decision?.answer && !c.decision.covered);
  // A Bingo Night game already has the card on its own chip; otherwise the card is pinned last when the show has squares.
  const bingoCard = bingoQ.data && bingoQ.data.status !== "none" && bingoQ.data.squares.length && !gamesShown.some((g) => g.picture?.kind === "card") ? bingoQ.data : null;
  // The shelf (ui/shelf.tsx): your games, Tonight and the cast, one open at a time over the talk. While a door's look has the top further
  // open, that's the one thing open, and the shelf's folded over it.
  // Nobody scores a story: its night has a door only once there's something in it (a call, a bingo card, something somebody put in), and the yellow button to put things in is there for a game
  // that counts them, or something somebody's added of their own to count.
  const counted = !sc?.story || sc.story === "own" || gamesShown.some((g) => !!g.picture && ["lineup", "team", "picks"].includes(g.picture.kind));
  const nightDoor = !!sc && (!sc.story || yourCalls.length > 0 || shown.length > 0 || !!bingoCard);
  const doorIds = [...gamesShown.map((g) => g.leagueId), ...(sc ? (nightDoor ? ["cast", "tonight"] : ["cast"]) : [])];
  const shelf = shelfOf({ ids: doorIds, ask: waiting ? "tonight" : null, ready: !!info && scAsked && !!calls });
  const shelfOpen = sp.looking ? null : shelf.open;
  const closeShelf = () => {
    setDeep(null);
    sp.keep("reference");
    shelf.close();
  };
  const openShelf = (id?: string) => {
    if (sp.looking) {
      setDeep(null);
      sp.unwiden();
    }
    shelf.show(id);
  };
  const row = { sc, n, night: { seasonId, couchId, ...momentsOf(shown, sc) }, onFace: (name: string) => drill.open({ kind: "cast", name }), onAnswer: showCallCard };
  const panels: Record<string, React.ReactNode> = {};
  for (const g of gamesShown) panels[g.leagueId] = <YoursRow {...row} game={g} calls={null} onDoor={() => lookInto("stack", `g:${g.leagueId}`)} />;
  const doors: ShelfDoor[] = [];
  if (sc) {
    const right = callsDecided.filter((c) => c.decision!.answer === c.yours).length;
    const lines = bingoCard ? (bingoCard.calls ? bingoCard.called.length : fullLines(bingoCard.squares, new Set(bingoCard.ticked)).length) : 0;
    const cast = castCount(sc, shown, n);
    if (nightDoor)
      doors.push({
        id: "tonight",
        label: "Tonight",
        width: 64,
        // What it counts, in words: your calls once they've come in, else what's happened.
        value: callsDecided.length ? <DoorCount n={right} unit="right" /> : shown.length ? <DoorCount n={shown.length} unit={shown.length === 1 ? "result" : "results"} /> : sc.story ? <DoorCount n={bingoCard?.ticked.length ?? yourCalls.length} unit={bingoCard ? "ticked" : yourCalls.length === 1 ? "call" : "calls"} /> : <small className="self-center whitespace-nowrap text-badge font-semibold text-muted-foreground">Not scored</small>,
        aria: `Tonight, ${callsDecided.length ? `${right} of ${callsDecided.length} right` : shown.length ? `${shown.length} ${shown.length === 1 ? "result" : "results"}` : "nothing scored yet"}${waiting ? ", one waits for your answer" : ""}`,
        news: `${shown.length}|${callsDecided.length}|${lines}`,
        waiting: !!waiting,
      });
    doors.push(
      { id: "cast", label: sc.story ? show.words.people : "Cast", width: sc.story ? 72 : 52, value: <DoorCount {...cast} />, aria: `The ${sc.words.people}, ${cast.n}${cast.unit ? " still in" : ""}`, news: String(cast.n), alone: <DoorFaces people={sc.cast} /> }
    );
    panels.tonight = (
      <TonightPanel
        calls={yourCalls.length ? <YoursRow {...row} game={null} calls={yourCalls} onDoor={() => lookInto("stack", null)} /> : null}
        bingo={bingoCard ? <YoursRow {...row} game={null} calls={null} bingo onDoor={() => openBingo({ seasonId, couchId, episode: n, label, solo: show.solo })} /> : null}
        results={shown}
        sc={sc}
        stages={stages}
        onStage={scoreStage}
        onCovered={(id) => {
          setCoverOpen(id);
          lookInto("tonight", null);
        }}
        onFace={(name) => drill.open({ kind: "cast", name })}
        onAll={() => lookInto("tonight", null)}
      />
    );
    // On a story it's who you tap as they do it, where there's anything to count (story/count.tsx).
    const eye = sc.story ? counts.data : null;
    if (eye?.watch.length) panels.cast = <CountWall seasonId={seasonId} couchId={couchId} ep={n} people={sc.cast.map((c) => ({ name: c.name, first: called(c.name), photo: c.photo }))} now className="px-2.5 pb-3 pt-2.5" />;
    else panels.cast = <CastPanel sc={sc} results={shown} n={n} onOpen={(name) => drill.open({ kind: "cast", name })} onStats={sc.story ? undefined : () => lookInto("stack", "cast")} />;
  }
  const stopText = typeof sp.stop === "number" ? "Overview open" : shelf.open ? "Overview" : "Chat largest";
  const sipOn = { seasonId, art: header.show.backdropUrl || header.show.artUrl, name: showName };
  const openDeal = () => {
    setMakeOpen(false);
    openSip({
      place: sipPlace,
      name: showName,
      when: epTitle(show.words, n),
      on: sipOn,
      couch: (show.couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })),
      at: () => placeNow(wallClock()),
      onWatch: () => void loadCallsRef.current(),
    });
  };

  // Whether its results are there to be told, in the games this person plays.
  const resultsWait = show.plays && !(info?.you.seen ?? (show.seenThrough ?? 0) >= n) && (show.episodes?.reveal?.episode === n || paceReveal(show)?.n === n);

  return (
    <Layer className={paused || ad ? "nd-wa-paused" : ""}>
      {/* The top (Round 2b): the episode and one word for the clock you're on, the clock as a chip you fix, and pause. */}
      <header
        data-watch-head
        // The screen's held on for as long as it's open: said to nobody (it always is), read by the checks.
        data-wake-lock={held || undefined}
        style={{ background: `linear-gradient(90deg, ${colourField(showColour, "rest")} 0%, color-mix(in oklab, ${colourField(showColour, "rest")} 45%, transparent) 38%, transparent 72%)` }}
        className="grid grid-cols-[44px_1fr_auto_44px] items-center gap-2.5 px-4 pb-2 pt-2.5"
      >
        <button type="button" aria-label="Close" onClick={close} className="grid size-11 place-items-center rounded-full bg-card">
          <X className="size-5" aria-hidden />
        </button>
        {ended ? (
          <>
            <button type="button" data-watch-nudge="time" data-watch-clock={Math.floor(lengthMs / 1000)} data-watch-ended onClick={() => setSheet("time")} aria-label={`${named.Ep(n)} ended. Not over yet? Set the time`} className="nd-press min-h-11 min-w-0 text-left">
              <b className="type-caption block text-[19px] leading-[1.05]">{named.Ep(n)} ended</b>
              <small className="block truncate text-detail text-muted-foreground">Not over yet?</small>
            </button>
            {/* The way on, for when they're ready: not yellow, the results never are. */}
            <button type="button" data-watch-finish onClick={finish} className="nd-press col-span-2 h-11 whitespace-nowrap rounded-[4px] bg-secondary px-3.5 text-sm font-bold">
              {resultsWait ? "See the results" : "Finish"}
            </button>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <b className="type-caption block truncate text-[19px]" title={label}>
                {named.Ep(n)}
              </b>
              <small data-watch-top className="flex items-center gap-1.5 truncate text-detail text-muted-foreground">
                <i className={`size-2 flex-none rounded-full ${ad || paused || counting ? "bg-muted-foreground" : mode === "live" || together ? "bg-live" : "bg-good"}`} aria-hidden />
                {stateWord}
                {together && withLine ? <span className="font-medium text-muted-foreground"> · {withLine}</span> : null}
              </small>
            </div>
            <button
              type="button"
              data-watch-nudge="time"
              data-watch-clock={Math.floor(clockPos / 1000)}
              {...(counting ? { "data-watch-countdown": Math.ceil((clock.since! - now) / 1000) } : {})}
              onClick={() => setSheet("time")}
              aria-label={`Your clock, ${runtimeText(clockPos)}. Set the time`}
              className={`type-num h-11 px-1 text-[34px] leading-none tabular-nums ${preAir ? "text-muted-foreground" : counting ? "text-chyron" : paused || ad ? "opacity-45" : ""}`}
            >
              {preAir ? hourOf(clock.since!) : counting ? Math.ceil((clock.since! - now) / 1000) : runtimeText(clockPos)}
            </button>
            {/* One button to hold the clock: an ad break on live TV, pause on your own clock (the other's in the clock's sheet), and the way back
                from either. */}
            {mode === "live" && !together && !paused ? (
              <button type="button" data-watch-ad onClick={adBreak} disabled={counting} className="type-caption grid size-11 place-items-center rounded-full text-center text-badge leading-[12px] outline-1 -outline-offset-1 outline-border disabled:opacity-50">
                <span>
                  Ad
                  <br />
                  break
                </span>
              </button>
            ) : (
              <button type="button" data-watch-pause onClick={ad && redditLive ? adBreak : pause} disabled={counting} aria-label={paused || ad ? `Resume${together ? " for everyone" : ""}` : `Pause${together ? " for everyone" : ""}`} className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border disabled:opacity-50">
                {paused || ad ? <Play className="size-5" aria-hidden /> : <Pause className="size-5" aria-hidden />}
              </button>
            )}
          </>
        )}
      </header>

      {/* The bar: how far in, and tonight's results where they happened (yours, the couch's, and covered ones). */}
      <div className={`relative mx-4 h-4 ${overviewOn ? "my-1" : "mt-3"}`} aria-hidden data-watch-bar>
        <span className="absolute inset-x-0 top-[7px] h-[3px] rounded-sm bg-card" />
        <span className="absolute left-0 top-[7px] h-[3px] rounded-sm bg-edge" style={{ width: pct(pos) }} />
        {shown.map((r) => (
          <span key={r.id} data-pin className={`absolute top-[4.5px] -ml-1 size-2 rounded-full ${r.covered ? "bg-background outline-[1.5px] -outline-offset-[1.5px] outline-muted-foreground" : r.mine ? "bg-foreground" : "bg-muted-foreground"}`} style={{ left: pct(r.at) }} />
        ))}
        {/* Your place: white, as everything yours is (Prime Time); yellow is only the move. */}
        <span data-watch-you className="absolute top-0 h-[17px] w-[3px] -ml-px rounded-[1px] bg-foreground" style={{ left: pct(pos) }} />
      </div>
      {together && phase === "on" && (holdLine || flash) && (
        <div data-watch-together-bar={hold ? hold.what : "said"} className="mx-4 mt-2 flex min-h-11 items-center gap-2 rounded-[3px] bg-plate py-1.5 pl-3 pr-1.5 text-detail font-bold text-plate-foreground">
          {hold?.what === "ad" ? <Tv className="size-4 flex-none" aria-hidden /> : hold ? <Pause className="size-4 flex-none" aria-hidden /> : <Users className="size-4 flex-none" aria-hidden />}
          <span className="min-w-0 flex-1">{holdLine ?? flash?.line}</span>
          {hold && hold.userId !== me && (
            <button type="button" data-watch-resume-all onClick={hold.what === "ad" ? adBreak : pause} className="h-8 flex-none rounded-[2px] bg-plate-foreground px-2.5 text-xs font-bold text-plate">
              {hold.what === "ad" ? "Back to the show" : "Resume for everyone"}
            </button>
          )}
        </div>
      )}
      {/* The night's polls come down from under the bar, over the overview and the talk's oldest lines, and nothing under them moves. */}
      {overviewOn && nightAsks.card && <div className="relative z-[15] h-0">{nightAsks.card}</div>}
      {/* The split (W1; the overview round, wa-overview-shape.md): on top the overview, pinned (Yours, then the cast rail), at its own
          height so the seam never cuts a row; the deeper parts (a waiting call, the games' cards, Tonight, the cast card) scroll under it
          once the split's open; the chat under the seam with about two thirds of the phone. */}
      {/* (From a lobby there's none of it: the talk has the phone.) */}
      {!(lobby && phase !== "start" && !preAir) && (
      <div
        ref={topRef}
        data-live-top
        data-watch-pane
        className={`relative min-h-0 ${overviewOn ? "pt-1.5" : `mt-2 overflow-y-auto ${phase === "on" ? "flex-1 pb-7 [mask-image:linear-gradient(#000_calc(100%-28px),transparent)]" : "flex-1"}`}`}
      >
        {overviewOn && (
          <div ref={overRef} data-wa-overview className="sticky top-0 z-[3] flex flex-col gap-1.5 bg-background pb-1.5 before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-background">
            {/* Its ground reaches up over the pane's top padding (lane 7 part 4: a card's words showed through above the chips). */}
            {/* What isn't read yet holds its place, without a word, so nothing on the screen changes what it is. */}
            {!info || !scAsked ? (
              <div aria-busy data-wa-waiting="yours" className={`mx-4 animate-pulse rounded-[4px] bg-card motion-reduce:animate-none ${shelf.open === null && doorIds.length ? "h-12" : "h-[107px]"}`} />
            ) : (
              doorIds.length > 0 && (
                <YoursPanel
                  chips={<GameChips games={gamesShown} doors={doors} chosen={sp.looking && deep ? (deep.focus?.startsWith("g:") ? deep.focus.slice(2) : deep.focus === "cast" ? "cast" : "tonight") : shelfOpen} onChoose={(id) => (id === shelfOpen ? closeShelf() : openShelf(id))} fresh={chipChanges.fresh} />}
                  row={<ShelfPanels open={shelfOpen} panels={panels} moved={shelf.moved} boxRef={shelfRef} tall={sc?.story && counts.data?.watch.length ? "cast" : null} />}
                  said={chipChanges.line}
                />
              )
            )}
          </div>
        )}
        {preAir && (
          <div data-watch-early className="mx-4 mt-3 flex flex-col items-center gap-2 rounded-[4px] bg-card px-4 py-7">
            <span className="type-num text-[88px] leading-[.9]">{runtimeText(clock.since! - now)}</span>
            <span className="text-row text-muted-foreground">until {named.ep(n)} airs</span>
            {watchers.list.length > 0 && (
              <span className="mt-2 flex items-center gap-2 text-row">
                <span className="flex">{watchers.list.slice(0, 3).map((w) => <span key={w.userId} className="-mr-1.5"><Avatar id={w.userId} name={w.name} size={22} /></span>)}</span>
                <span className="ml-1.5"><b>{namesLine(watchers.list.map((w) => w.name))}</b> <span className="text-muted-foreground">{watchers.list.length === 1 ? "is" : "are"} in</span></span>
              </span>
            )}
          </div>
        )}
        {/* Under the overview: a waiting call, the games' cards, Tonight, then the cast card (the cold read: the cast card came first). */}
        {(() => {
          const tonight = (
            <div data-wa-part="tonight" className={overviewOn ? `-mx-4 pb-2 ${UNDER}` : "pb-4"}>
              {sc && phase === "on" && !preAir && <h2 className="mx-4 mt-4 type-label text-muted-foreground">Tonight</h2>}
              {feedEl}
            </div>
          );
          const stack = stackEl(deep?.focus ?? null, null, overviewOn ? tonight : null);
          return (
            <>
              {/* A door's look (lane 7 part 4): room under the last card, so the game it opened can come up under the overview (the last
                  games' doors showed the bottom of the game before them). Only while looking; it goes with the look. */}
              <div data-wa-part="stack" className={`pb-4 ${overviewOn ? UNDER : ""}`} style={deep?.focus ? { paddingBottom: "70dvh" } : undefined}>
                {stack}
              </div>
              {(!overviewOn || !stack) && tonight}
            </>
          );
        })()}
      </div>
      )}

      {phase === "on" && (
        <>
          {overviewOn && !lobby && (
            <Seam
              split={typeof sp.stop === "number" ? sp.stop : 0.3}
              onKeep={(v, px) => {
                const to = settle(v, px);
                if (to === "closed") return closeShelf();
                setDeep(null);
                sp.keep(to === "open" ? "reference" : to);
                if (to === "open") shelf.show();
              }}
              chat={{ pane: talkPane, list: talkList }}
              stops={{
                text: stopText,
                reset: () => (sp.keep("reference"), shelf.show()),
                step: (dir) => (typeof sp.stop === "number" ? dir < 0 && sp.keep("reference") : dir < 0 ? closeShelf() : shelf.open ? sp.keep(0.6) : shelf.show()),
                home: closeShelf,
                end: () => sp.keep(0.8),
              }}
            />
          )}
          <TakeDown.Provider value={fromLobby.down}>
          <Talk
            pane={talkPane}
            list={talkList}
            text={redditText}
            cover={nameCover}
            here={pos}
            still={paused && !(ad && redditLive)}
            attrs={{ "data-watch-chat": true }}
            onPanel={setTalkPanel}
            over={
              <CallPlate meId={me ?? "you"}
                // (Never one the talk's holding behind something covered.)
                calls={talk.flatMap((t) => ("call" in t ? [t.call] : []))}
                sc={sc}
                at={pos}
                quiet={talkPanel || emojiUp || makeOpen || stagesOpen || !!stageOpen || !!scoreOpen || !!sheet || !!landed || sp.looking}
                unsent={(id) => unsent.some((e) => e.slot === `call:${id}`)}
                onAnswer={(v, a) => cardActs.answer(v, a)}
                onCard={showCallCard}
              />
            }
            lines={begins ? [begins, ...talk.map(asLine)] : talk.map(asLine)}
            reddit={{
              said: redditSaid,
              count: reached.count,
              end: redditEnd,
              threads: panelThreads(reddit?.threads ?? [], redditAdded.added, { behind: !redditLive, takeOut: redditAdded.takeOut }),
              ready: thread.answered && !thread.coming,
              failed: thread.failed,
              coming: thread.coming,
              earlier: thread.filling,
              wait: redditWait,
              momentOf: (place) => (place < 0 ? airAt + place : liveOff != null ? place - liveOff : airAt + broadcastAt(place, runtimeMs, copyMs)),
              placeOf,
              read: (win) => readReddit({ season: seasonId, n }, redditAdded.ids, win).then((cs) => cs.filter((c) => !fromLobby.hidden.has(c.id))),
            }}
            finder={lobby ? null : {
              subs: reddit?.subs ?? [],
              at: reddit?.airAt ?? null,
              couch: !!couchId,
              behind: !redditLive,
              look: (ask) => redditAdded.look(ask, redditLive ? null : airAt + broadcastAt(clockPos, runtimeMs, copyMs)),
              add: (t) => redditAdded.add(t.url),
            }}
            left={lobby ? fromLobby.left :
              <Here
                on="show"
                missed={(from, to) => {
                  // Between those two times, by where your clock was then.
                  if (clock.since === null) return 0;
                  const [a, z] = [from, to].map((t) => clockPos - (steady() - t));
                  return (calls?.calls ?? []).filter((v) => !v.yours && !v.maker.you && v.madeAtMs > a && v.closesAtMs < z).length;
                }}
                here={inHere}
                door={door}
                coming={together && nightIn.length ? `${namesLine(nightIn)} ${nightIn.length === 1 ? "is" : "are"} in` : null}
                known={!couchId || !!watchers.at || !!tg}
                onCatchUp={(h) => {
                  jump({ toMs: clockPos + (h.ahead ?? 0) });
                  toast(`Caught up with ${h.name}`);
                }}
              />
            }
            empty={
              (
                <li data-watch-chat-empty className="pb-1 text-detail leading-snug text-muted-foreground">
                  {named.as(lobby ? (redditOff ? "Everybody’s comments land here, each at its moment." : "No comments found for this episode.") : toYourself && theirs ? "What you say here stays yours." : couchId ? "What your friends say shows here as the episode reaches you." : "Say something: it's kept at its moment in the episode.")}
                </li>
              )
            }
          />
          </TakeDown.Provider>
          {lobby && fromLobby.foot}
        </>
      )}

      {/* Your result, just scored (Round 2g): what landed and Undo, at the thumb for a few seconds. */}
      {sc && landed && shown.find((r) => r.id === landed)?.result && (
        <div data-landed data-toast-floor className="mx-4 mb-2 flex flex-none items-center gap-2.5 rounded-[4px] bg-plate py-3 pl-4 pr-2.5 text-plate-foreground shadow-[0_10px_28px_rgba(0,0,0,.45)]">
          <span className="min-w-0 flex-1">
            <b className="block text-row leading-snug">
              {(() => {
                const x = shown.find((r) => r.id === landed)!.result!;
                const w = whatOf(x, sc);
                return x.group ? `${w.who} ${w.what}` : w.who;
              })()}
            </b>
            <small className="block truncate text-detail text-plate-muted">{fromCall === landed ? "The call's decided · research confirms by noon" : landing?.note ? `${landing.note} · couch draft` : "Couch draft · research confirms by noon"}</small>
          </span>
          <button
            type="button"
            data-landed-undo
            onClick={() => {
              const id = landed;
              const back = landing?.restore ?? null;
              setLanded(null);
              void scoreAct.takeBack(id).then(async () => {
                // A fix of yours: yours stands again.
                if (!back) return;
                const was = shown.find((r) => r.id === back);
                await confirmed(back, was?.at ?? placeNow(wallClock())).catch(() => null);
              });
            }}
            className="flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-edge"
          >
            <Undo2 className="size-4" aria-hidden />
            {landing?.restore ? "Put it back" : "Undo"}
          </button>
        </div>
      )}

      {/* The bar (W1): Score it at the thumb (the screen's one yellow), the chat's input with its emoji and GIFs, which give way to
          Send as you type, and the game button. A show with nothing to score has the chat's filter at its left, as on sports. The start and
          the end are panels of their own. */}
      {phase === "on" && !preAir && !lobby && <SipFoot place={sipPlace} at={pos} hidden={typing || stagesOpen} onUp={() => !sp.looking && shelf.open && closeShelf()} />}
      {/* One you're past, said to friends who may not be: the same warning its page gives. (That nobody hears you is said on the talk's edge.) */}
      {phase === "on" && !toYourself && info?.scope === "couch" && show.seenThrough != null && show.seenThrough > n && <WhoItReaches show={show} n={n} mark={show.seenThrough} className="relative z-20 flex-none border-t border-border bg-background px-4 pt-2" />}
      {phase === "on" && !lobby && (
      <form
        data-toast-floor
        data-watch-bar
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="relative z-20 flex flex-none items-center gap-2 border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 [[data-behind]+&]:border-t-0 [[data-sip-foot]+&]:border-t-0"
      >
        {sc && !counted ? null : sc || preAir ? (
          <ScorePill
            sc={sc}
            results={shown}
            next={stages.length ? (upNext?.name ?? null) : undefined}
            expanded={stages.length ? stagesOpen : undefined}
            opensAt={preAir ? hourOf(clock.since!) : null}
            onScore={() => {
              // Score it, typed (way in B): the panel over the bar, timed from now; a tap on the pill again closes it.
              if (!stagesOpen) setStartedAt(Math.floor(placeNow(wallClock()) / 1000) * 1000);
              setStagesOpen((o) => !o);
            }}
            waiting={calls ? waitingOf(calls.calls).length : 0}
          />
        ) : !scAsked ? (
          <i aria-hidden data-wa-waiting="score" className="h-11 w-[98px] flex-none rounded-[4px] bg-card" />
        ) : null}
        <span className="flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full bg-card pl-4 pr-1.5 max-[359px]:pl-3 has-[input:focus]:outline-1 has-[input:focus]:outline-foreground">
          <input
            ref={sayBox}
            data-watch-say
            value={text}
            maxLength={TEXT_MAX}
            onChange={(e) => setText(e.target.value)}
            disabled={phase !== "on"}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            placeholder={toYourself ? "Say something…" : "Tell your friends…"}
            aria-label="Chat at this moment"
            enterKeyHint="send"
            className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground max-[359px]:placeholder:text-detail disabled:opacity-60"
          />
          {/* The emoji and the GIFs behind one button, till there's something typed to send: as in a room and on a game. */}
          {!text.trim() ? (
            <EmojiButton input={sayBox} disabled={phase !== "on"} onSay={(x) => say("text", { text: x })} onGif={info?.gifs ? () => setSheet("gif") : undefined} onOpen={setEmojiUp} />
          ) : (
            <button type="submit" data-watch-send aria-label="Send" disabled={phase !== "on"} className="nd-press relative grid size-8 flex-none place-items-center rounded-full bg-plate text-plate-foreground before:absolute before:-inset-1.5 before:content-[''] disabled:bg-transparent disabled:text-muted-foreground">
              <Send className="size-4" aria-hidden />
            </button>
          )}
        </span>
        {!sc && !scAsked && !preAir && <i aria-hidden className="size-11 flex-none rounded-full bg-card" />}
        {(sc || scAsked) && !preAir && (
          <GameButton
            bar
            onClick={() => {
              // (With no rulebook there's nothing to call: only this.)
              if (!sc) return openDeal();
              setMakeOpen(true);
              void loadCalls();
            }}
            left={(() => {
              const o = calls?.calls.find((v) => v.openness === "open");
              return o ? Math.max(0, o.closesAtMs - pos) : null;
            })()}
            of={(() => {
              const o = calls?.calls.find((v) => v.openness === "open");
              return o ? o.closesAtMs - o.madeAtMs : 1;
            })()}
          />
        )}
      </form>
      )}

      {stagesOpen && sc && phase === "on" && (
        <ScoreTyped
          sc={sc}
          stages={stages}
          results={shown}
          next={upNext}
          waiting={calls ? waitingOf(calls.calls).length : 0}
          at={startedAt}
          text={typed}
          onText={setTyped}
          onPick={(st, add) => {
            setStagesOpen(false);
            if (st.outcome) setStageOpen({ k: "stage", stage: st, add });
            else setScoreOpen({ k: "what", seg: st.id });
          }}
          onOther={() => {
            setStagesOpen(false);
            if (stages.length) setStageOpen({ k: "other" });
            else setScoreOpen({ k: "what" });
          }}
          onWaiting={() => {
            setStagesOpen(false);
            setScoreOpen({ k: "what" });
          }}
          onClose={() => setStagesOpen(false)}
          onScore={scoreTyped}
          onConfirm={(id) => stageAct.confirm(id, startedAt)}
          onRead={(entry) => scoreApi.stage(seasonId, couchId, n, entry, startedAt).catch(() => null)}
          onReveal={(id) => stageAct.reveal(id)}
          onNote={async (words) => say("note", { text: words, at: startedAt })}
          onChat={(words) => setText(words)}
        />
      )}
      {sc && <StageSheet sc={sc} open={stageOpen} startedAt={startedAt} results={shown} act={stageAct} onClose={() => setStageOpen(null)} />}
      {sc && (
        <ScoreItSheet
          sc={sc}
          open={scoreOpen}
          results={shown}
          onClose={() => setScoreOpen(null)}
          act={scoreAct}
          top={
            calls ? (
              <CallsWaiting
                calls={waitingOf(calls.calls)}
                sc={sc}
                onScore={(v, a) => {
                  const body = scoreFor(v, a);
                  if (!body) return;
                  setScoreOpen(null);
                  void scoreAct.add(body).then((id) => {
                    setFromCall(id);
                    return loadCalls();
                  });
                }}
              />
            ) : null
          }
        />
      )}
      <MakeCallSheet
        open={makeOpen}
        onClose={() => setMakeOpen(false)}
        read={calls}
        sc={sc}
        episode={n}
        at={pos}
        onStart={makeCall}
        solo={!couchId}
        undone={undone}
        top={<SipRow place={sipPlace} onOpen={openDeal} />}
        onEvery={() => {
          setMakeOpen(false);
          openStartGame({ seasonId, couchId, length: "next" });
        }}
      />

      {phase === "start" && !startsItself &&
        (together ? (
          <TogetherStart show={show} episode={n} night={night} tg={tg} me={me} onStart={startTogether} onClose={close} />
        ) : (
          <StartPanel plain={!!lobby} show={show} episode={n} saved={saved} runtimeMs={lengthMs} onStart={start} onCarry={carryOn} onMistake={!told && !together && !lobby && lockedInEpisode(show) === n ? () => unstart() : null} onClose={close} ads={adsChoice} copy={copySaid} slotMs={runtimeMs} alone={door ? { just: !door.on, choose: () => door.turn(false) } : null} />
        ))}
      {/* A game with no team of yours yet: asked for once, before the episode that would go by without one. */}
      {phase === "start" && !lobby && <TeamFirst show={show} n={n} />}
      {phase === "end" && lobby && fromLobby.over}
      {phase === "end" && !lobby && (
        <EndPanel
          show={show}
          episode={n}
          info={info}
          polls={nightAsks.end}
          how={nightAsks.how}
          onBack={close}
          onKeepWatching={() => (together ? void startTogether("join") : setPhase("on"))}
        />
      )}

      <SipEnd place={sipPlace} over={phase === "end"} name={`${showName} · ${epTitle(show.words, n)}`} on={sipOn} />
      {drill.sheets}
      <GifSheet
        open={sheet === "gif"}
        subtitle={toYourself ? `At ${runtimeText(Math.min(clockPos, lengthMs))} · only you see it` : `At ${runtimeText(Math.min(clockPos, lengthMs))} · the couch sees it when they reach this moment`}
        onOpenChange={(o) => !o && setSheet(null)}
        onPick={(g) => {
          setSheet(null);
          say("gif", { gif: g });
        }}
      />
      <SetTimeSheet
        open={sheet === "time"}
        at={Math.min(clockPos, lengthMs)}
        mode={mode}
        together={together}
        paused={paused || ad}
        onOpenChange={(o) => !o && setSheet(null)}
        onSet={(ms) => {
          setSheet(null);
          jump({ toMs: ms });
        }}
        onNudge={(by) => jump({ byMs: by })}
        onMode={(m) => {
          setMode(m);
          if (m === "stream" && ad) adBreak();
          // Live TV tapped, again too: live as of now.
          setLag({ ms: 0, since: paused && !ad ? Date.now() : null });
        }}
        onPause={pause}
        ads={ownClock ? adsChoice : null}
        onMistake={!told && !together && !lobby ? () => unstart() : null}
        onEnd={() => {
          setSheet(null);
          finish();
        }}
      />
    </Layer>
  );
}

/** An airtime as the live view says it before it starts: "8:00 PM". */
const hourOf = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

// ---------- the start ----------

/**
 * Every start's frame (Prime Time; docs/design-round/watch-show-shape.md): the show's key art in full colour over the top, washed to
 * the ground (the game page's Backdrop), a glass Close, and the title card the game page uses: the show and season, EPISODE N, and the
 * state as one tag cut on the slant (PFD R3: the same place in every start). The ways in stand at the phone's foot (`foot`), in their
 * place from the first paint: what arrives a moment late (what locks, the ads question) goes in over them, in `children`, and never moves a
 * button from under a thumb (BACKLOG 859). What can change late in the foot itself goes at its top. With nothing over them, the art fills.
 */
function StartFrame({ show, n, tag, live = false, onClose, foot, children, ...rest }: { show: ShowData; n: number; tag: string | null; live?: boolean; onClose: () => void; foot: React.ReactNode; children?: React.ReactNode } & Record<`data-${string}`, string | undefined>) {
  const named = useSay();
  const header = show.header!;
  const art = header.show.backdropUrl || header.show.artUrl;
  const colour = useShowColour(header.seasonId, art);
  return (
    <div {...rest} className="dark absolute inset-0 z-[2] flex flex-col overflow-y-auto overscroll-contain bg-background text-foreground">
      <div data-start-over className="flex min-h-[220px] flex-1 flex-col overflow-y-auto overscroll-contain">
      <div className={`relative flex min-h-[220px] flex-col justify-end ${children ? "flex-[0_0_36dvh]" : "flex-1"}`}>
        <Backdrop art={art} colour={colour} />
        <button type="button" aria-label="Close" onClick={onClose} className="absolute right-4 z-[1] grid size-11 place-items-center rounded-full bg-background/70" style={{ top: "calc(12px + env(safe-area-inset-top, 0px))" }}>
          <X className="size-5" aria-hidden />
        </button>
        <hgroup className="relative px-4">
          <p data-start-kicker className="type-kicker truncate ">
            {kickerOf(header.show.name, header)}
          </p>
          <h3 className="type-caption mt-1 text-[48px] font-black italic leading-[0.86] [word-spacing:0.14em]">{named.Ep(n)}</h3>
          {/* The tag's place is held before it's known, so nothing under it moves when it comes (the slow filmstrip's rule). */}
          <p className="mt-3 flex h-7">
            {tag && (
              <span data-start-tag={live ? "live" : "quiet"} className={`tag-cut inline-flex items-center gap-1.5 pl-2.5 pr-[22px] text-[12px] font-bold uppercase tracking-[0.06em] ${live ? "bg-live text-live-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>
                {live && <i className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden />}
                {tag}
              </span>
            )}
          </p>
        </hgroup>
      </div>
      {children && <div className="relative flex flex-col gap-5 px-4 pb-5 pt-4">{children}</div>}
      </div>
      <div data-start-foot data-toast-floor className="relative flex flex-none flex-col bg-background px-4 pt-3" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
        {foot}
      </div>
    </div>
  );
}

/** Who on the couch is on it now, faces with names; nothing when nobody is (PFD's gap: a line saying "nobody" spends a chunk). */
function OnItLine({ people, live }: { people: { userId: string; name: string; at: number }[]; live: boolean }) {
  if (!people.length) return null;
  return (
    <p data-start-who className="mb-3 flex min-h-7 items-center gap-2 text-body-small">
      <span className="flex flex-none">
        {people.slice(0, 3).map((w) => (
          <span key={w.userId} className="-mr-1.5 rounded-[3px] ring-2 ring-background">
            <Avatar id={w.userId} name={w.name} size={22} />
          </span>
        ))}
      </span>
      <span className="ml-1.5 line-clamp-2 min-w-0 leading-snug">
        <b className="font-semibold">{namesLine(people.map((w) => w.name))}</b>{" "}
        <span className="text-muted-foreground">{people.length === 1 ? "is" : "are"} {live ? "on the live airing" : "watching it"}</span>
      </span>
    </p>
  );
}

function StartPanel({ plain = false, show, episode: n, saved, runtimeMs, onStart, onCarry, onMistake, onClose, ads, copy, slotMs, alone }: { /** From a lobby: only its ways to start. */ plain?: boolean; show: ShowData; episode: number; saved: Saved | null; runtimeMs: number; /** What's known of your copy, and how long the airing was (two-copies.ts). */ copy: number | null; slotMs: number; ads: React.ReactNode; /** Just me beside the ways in, where there's a couch to be told: chosen already, or to choose. */ alone: { just: boolean; choose: () => void } | null; onStart: (m: Mode, at: number, ad?: boolean, since?: number | null, lagMs?: number) => void; onCarry: (c: Clock, m: Mode) => void; /** Take back a start made by mistake; null when there's none to, or it's too late. */ onMistake: (() => unknown) | null; onClose: () => void }) {
  const header = show.header!;
  const card = useWatchCard(header.seasonId, show.couch?.id ?? null, true, true);
  const c = card.data?.episode === n ? card.data : null;
  const airAt = c?.airAt ? Date.parse(c.airAt) : null;
  const resumable = saved && saved.at > 5000 ? saved : null;
  // Back in one you'd started (the user, 2026-12-02): Carry on, its clock running; Pick up at, where you left off; the live airing.
  const now = useNow(airAt != null || !!resumable);
  const soon = airAt != null && airAt > now;
  const resume = soon ? null : resumable;
  // Who's on it now (read as it opened), each where their clock has got to since; and while it's on air, the live airing's clock.
  const onIt = (card.data?.now ?? []).filter((w) => w.episode === n).map((w) => ({ ...w, at: watcherAt(w, Math.max(0, now - card.dataUpdatedAt)), ...airedNow(w, now - card.dataUpdatedAt) }));
  const live = c?.status === "live" && airAt != null && !soon ? liveClock(now - airAt, onIt) : null;
  // Round 2k: what locks when you start (your games with a move for this episode, and what you've set). Only when starting locks
  // something (the user, 2026-12-02: locked already, "it doesn't need to be shown"): start()'s own test, and never back in one
  // you'd started (starting it locked them).
  const locking = !resume && (windowEpisode(show) === n || catchingUpOn(show, n));
  const [locks, setLocks] = useState<LiveLock[] | null>(null);
  useEffect(() => {
    if (!locking) return;
    let on = true;
    scoreApi.locks(header.seasonId, show.couch?.id ?? null, n).then((r) => on && setLocks(r.locks), () => on && setLocks([]));
    return () => {
      on = false;
    };
  }, [locking, header.seasonId, show.couch?.id, n]);
  const shownLocks = locking ? (locks ?? []) : [];
  // At your own pace a move not made for it (bets, answers, a pick), said here too: this is the last screen before the episode, and the way
  // in on Tonight is right beside it.
  const paceOn = resume ? null : paceReveal(show);
  const unmade = paceOn?.n === n && (!locking || locks) ? paceOn.games.filter((g) => !movedIn(g) && !g.pace?.team && !g.pace?.draft && !shownLocks.some((l) => l.leagueId === g.leagueId)) : [];
  // (Three people for $100, with a place empty: it's filled for you once you start, so this is the last it's yours to pick.)
  const empty = resume ? [] : show.moves.flatMap((m) => {
    const g = m.kind === "pickup" && m.episode === n ? show.play?.find((x) => x.leagueId === m.leagueId && x.cap && !x.archived) : undefined;
    const left = g ? namesLine((m.drops ?? []).flatMap((id) => g.cast.find((x) => x.id === id) ?? []).map((c) => called(c.name))) : "";
    return g ? [{ id: g.leagueId, name: g.name, what: m.first ? (g.cap?.turn?.team.length ? `${g.cap.turn.owed} still to pick` : "Nobody picked yet") : `Nobody in for ${left || "who left"}` }] : [];
  });
  // No team yet in a game of yours: asked for as this opened (TeamFirst), so only a way back to it here, never the yellow over Start.
  const teamless = resume ? [] : teamlessFor(show, n);
  // Joining somebody is going to where they are on your own copy, which is another minute of it where theirs has the ads and yours hasn't.
  const ahead = onIt.map((w) => ({ ...w, at: joinAt(w, { at: 0, copy, slot: slotMs }) })).filter((w) => w.at > 5000).sort((a, b) => b.at - a.at)[0] ?? null;
  // Seen it already, or here by mistake: said as plainly as Start. (Nothing on this screen writes: the X leaves it all as it was.)
  const seen = useSeenAlready(show, n, onClose);
  // Part way through: where they are is asked first, and nothing's started (or locked) till they've said it.
  const [asking, setAsking] = useState(false);
  // Out that day, and nobody has said when: there's no moment to start with the TV at.
  const noHour = soon && airAt != null && dayOnly(airAt);
  const go = () => (soon && airAt != null ? onStart("live", 0, false, airAt) : live ? onStart("live", live.at, live.ad) : onStart("stream", 0));
  // Until the episode's own read is in, which way in fits isn't known (still to air, on now, aired): a wordless place, never a guess
  // that changes when it comes (the slow filmstrip's finding: "Start from 0:00" then "Start at 8:00 PM").
  // The same for an answer kept from before it went on air: it says "aired" for the moment until it's read again.
  const turned = airAt != null && !soon && c?.status !== "live" && now - airAt < 6 * 3600_000 && !card.isFetchedAfterMount && card.fetchStatus === "fetching";
  const known = (card.data !== undefined && !turned) || card.isError;
  // The state, said once as the tag (PFD R3): when it airs, that it's on now, or where you left it.
  const tag = resume
    ? `You left ${minIn(resume.at)}${resume.savedAt ? ` · ${awayText(now - resume.savedAt)} ago` : ""}`
    : soon && airAt != null
      ? `${dayOnly(airAt) ? "Out" : "Airs"} ${dayOnly(airAt) ? comingTime(airAt, now) : airTime(airAt)}`
      : live
        ? `On air · ${minIn(live.at)}`
        : airAt != null
          ? dayOnly(airAt) && dayDiff(airAt, now) === 0
            ? "Out today"
          : now - airAt < 24 * 3600_000
            ? `Aired ${now - airAt < 3600_000 ? awayText(now - airAt) : `${Math.floor((now - airAt) / 3600_000)} h`} ago`
            : `Aired ${new Date(airAt).toLocaleDateString([], { month: "short", day: "numeric" })}`
          : null;
  const locksPanel = (
        <section data-start-locks>
          <p className="flex items-center gap-1.5 type-label text-muted-foreground">
            <Lock className="size-3.5" aria-hidden />
            Locks when you start
          </p>
          <ul className="mt-2 divide-y divide-border rounded-[4px] bg-card">
            {shownLocks.map((l) => (
              <li key={l.leagueId} data-lock={l.name} className="flex min-h-[64px] items-center gap-3 py-2 pl-3 pr-2">
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-row font-semibold">{l.name}</b>
                  {l.faces?.length ? (
                    <span className="mt-1.5 flex gap-1" aria-label={l.set.join(", ")}>
                      {l.faces.slice(0, 6).map((f) => (
                        <span key={f.name} className="relative block size-8 flex-none overflow-hidden rounded-[3px] bg-secondary" title={f.name}>
                          <Face src={f.photo} name={f.name} className="size-full text-detail" />
                          {f.color && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: f.color }} />}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span data-lock-unset className="mt-0.5 flex items-center gap-1.5 text-body-small text-foreground">
                      <i aria-hidden className="size-2 flex-none rounded-full bg-chyron-line" />
                      Nothing set yet
                    </span>
                  )}
                </span>
                <a
                  href={paths.gamePage(header.seasonId, l.leagueId)}
                  data-lock-change
                  className="nd-press relative inline-flex h-8 flex-none items-center rounded-[2px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5"
                >
                  {l.set.length ? "Change" : "Set it"}
                </a>
              </li>
            ))}
          </ul>
        </section>
  );
  // Over the ways in: what locks, then the question about ads (your own clock only: the live airing has its ads), each once what goes above
  // it is in, so neither moves the other's buttons. Room's kept for them till they're in; with nothing to say after all, the art takes it.
  const asked = !soon && (resume ? resume.mode !== "live" : !live) && ads;
  const over = (locking && (!locks || locks.length > 0)) || unmade.length + empty.length > 0 || teamless.length > 0 || !!asked;
  return (
    <StartFrame
      data-watch-start={resume ? "back" : "start"}
      show={show}
      n={n}
      tag={tag}
      live={!!live && !resume}
      onClose={onClose}
      foot={
        <>
          {/* Who's on it and joining them come and go as it's read again: at the top, where they move nothing. */}
          <OnItLine people={onIt} live={!!live} />
          {alone?.just && <JustYou />}
          {!known && !resume ? (
            <div aria-busy data-start-wait className="mb-[110px] h-[52px] animate-pulse rounded-[3px] bg-card motion-reduce:animate-none" />
          ) : resume ? (
            <>
              <BackChoices n={n} saved={resume} now={now} runtimeMs={runtimeMs} live={live} known={known} onCarry={onCarry} onStart={onStart} />
              {/* Left part way, and finished on the TV. (Its place is kept while it's on air: that's known a moment late.) */}
              {!known || live ? seen.one && <div aria-hidden className="h-[62px]" /> : !plain && <SeenAlready show={show} n={n} seen={seen} />}
              {onMistake && <Mistake onTake={onMistake} />}
            </>
          ) : (
            <>
              {/* (Where the live airing is, is where joining it takes you: said once.) */}
              {ahead && !soon && !(live && Math.abs(ahead.at - live.at) < 90_000) && (
                <Btn tone="optional" wide data-start="join" onClick={() => onStart("stream", ahead.at)} className="mb-2.5 gap-2.5">
                  <Avatar id={ahead.userId} name={ahead.name} size={24} />
                  Join {ahead.name} · {minIn(ahead.at)}
                </Btn>
              )}
              {/* Each way in says its outcome (PFD R3), never one "Start" for three things. */}
              <Btn tone={unmade.length + empty.length ? "ink" : "must"} wide data-start={soon ? "soon" : live ? "join-live" : "stream"} onClick={go} disabled={noHour}>
                {noHour ? "Start once it’s out" : soon && airAt != null ? `Start with your TV at ${hourOf(airAt)}` : live ? `Join live · ${minIn(live.at)}` : "Start with your TV"}
              </Btn>
              {!soon && !live && !plain && <SeenAlready show={show} n={n} seen={seen} />}
              {/* The same row before airtime and after it: at 8:00 the button above stays where it was. */}
              <div className="mt-1 flex min-h-11 items-stretch">
                {alone && !alone.just && (
                  <button
                    type="button"
                    data-start="just-me"
                    onClick={() => {
                      alone.choose();
                      go();
                    }}
                    className="nd-press flex-1 border-r border-border text-row font-bold text-muted-foreground"
                  >
                    Just me
                  </button>
                )}
                {soon ? (
                  <p className="flex flex-[2] items-center justify-center text-body-small text-muted-foreground">It starts by itself then</p>
                ) : (
                  <button type="button" data-start="set" onClick={() => setAsking(true)} className="nd-press flex-[2] text-row font-bold text-muted-foreground">
                    I&rsquo;m part way through
                  </button>
                )}
              </div>
            </>
          )}
          {seen.node}
          <WhereSheet
            open={asking}
            onOpenChange={setAsking}
            n={n}
            locks={locking && (!locks || locks.length > 0)}
            onStart={(ms) => {
              setAsking(false);
              onStart("stream", ms);
            }}
          />
        </>
      }
    >
      {over && (
        <>
          {!!shownLocks.length && locksPanel}
      {teamless.length > 0 && (
        <section data-start-teamless={teamless.length}>
          <ul className="divide-y divide-border rounded-[4px] bg-card">
            {teamless.map((g) => (
              <li key={g.leagueId} className="flex min-h-[56px] items-center gap-3 py-2 pl-3 pr-2">
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-row font-semibold">No team yet</b>
                  <small className="block truncate text-body-small text-muted-foreground">{g.name}</small>
                </span>
                <a href={paths.gamePage(header.seasonId, g.leagueId)} className="nd-press relative inline-flex h-8 flex-none items-center rounded-[2px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5">
                  {g.pace?.team ? "Pick it" : "See it"}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {unmade.length + empty.length > 0 && (
        <section data-start-unmade={unmade.length + empty.length}>
          <p className="type-label text-muted-foreground">Before you start</p>
          <ul className="mt-2 divide-y divide-border rounded-[4px] bg-card">
            {empty.map((g) => (
              <li key={g.id} className="flex min-h-[56px] items-center gap-3 py-2 pl-3 pr-2">
                <span className="min-w-0 flex-1">
                  <b className="block text-row font-semibold">{g.what}</b>
                  <small className="block truncate text-body-small text-muted-foreground">{g.name}</small>
                </span>
                <a href={paths.gamePage(header.seasonId, g.id)} data-lock-change className="nd-press relative inline-flex h-10 flex-none items-center rounded-[3px] bg-chyron px-4 text-row font-bold text-chyron-foreground">
                  Pick
                </a>
              </li>
            ))}
            {unmade.slice(0, 3).map((g) => (
              <li key={g.leagueId} className="flex min-h-[56px] items-center gap-3 py-2 pl-3 pr-2">
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-row font-semibold">{moveWordOf(g) === "bets" ? "Your bets aren't in" : moveWordOf(g) === "answers" ? "Your answers aren't in" : moveWordOf(g) === "lineup" ? "Your lineup isn't set" : moveWordOf(g) === "calls" ? "Your calls aren't in" : "Your pick isn't in"}</b>
                  <small className="block truncate text-body-small text-muted-foreground">{[g.name, g.sheet?.bank?.bonus ? `${g.sheet.bank.bonus} free chips to bet on it` : null].filter(Boolean).join(" · ")}</small>
                </span>
                <a href={paths.gamePage(header.seasonId, g.leagueId)} data-lock-change className="nd-press relative inline-flex h-10 flex-none items-center rounded-[3px] bg-chyron px-4 text-row font-bold text-chyron-foreground">
                  {moveWordOf(g) === "bets" ? "Bet" : moveWordOf(g) === "answers" ? "Answer" : moveWordOf(g) === "lineup" ? "Set it" : moveWordOf(g) === "calls" ? "Call" : "Pick"}
                </a>
              </li>
            ))}
          </ul>
          {unmade.length > 3 && <p className="mt-1.5 text-body-small text-muted-foreground">And {unmade.length - 3} more</p>}
        </section>
      )}
          {known && asked && (!locking || locks) && <div>{ads}</div>}
        </>
      )}
    </StartFrame>
  );
}

/** I'm part way through: the time on their TV, then one button that says what it does. Closed, nothing's happened. */
function WhereSheet({ open, onOpenChange, n, locks, onStart }: { open: boolean; onOpenChange: (o: boolean) => void; n: number; /** Starting closes picks of theirs. */ locks: boolean; onStart: (ms: number) => void }) {
  const named = useSay();
  const [text, setText] = useState("");
  const ms = parseRuntime(text);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Where are you in it?" subtitle="Type the time on your TV or player">
      <form
        data-start-where
        className="pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (ms !== null) onStart(ms);
        }}
      >
        <TimeBox
          data-start-where-time
          value={text}
          onChange={setText}
          placeholder="0:00"
          aria-label={`The time on your TV, in ${named.ep(n)}`}
          style={{ fontSize: 40 }}
          className="type-num h-[76px] w-full rounded-[4px] bg-background text-center outline-[1.5px] -outline-offset-[1.5px] outline-edge focus:outline-foreground"
        />
        {locks && (
          <p data-start-where-locks className="mt-3 flex items-center gap-2 text-body font-semibold leading-snug">
            <Lock className="size-[18px] flex-none" aria-hidden />
            Starting locks your picks for {named.ep(n)}
          </p>
        )}
        <Btn tone="must" wide type="submit" data-start-where-go disabled={ms === null} className="mt-3">
          {ms === null ? "Start" : `Start at ${runtimeText(ms)}`}
        </Btn>
      </form>
    </Sheet>
  );
}

/** A start made by mistake, while nothing about the episode has been shown here: taken back, picks open again. */
const Mistake = ({ onTake }: { onTake: () => unknown }) => (
  <Btn wide action={onTake} data-watch-mistake className="mt-1 !min-h-11 !bg-transparent !outline-0 text-muted-foreground">
    I started by mistake
  </Btn>
);

/** How far into the episode, in words: "7 min in" (the cold read took "7:26 in" for a time of day). */
const minIn = (ms: number) => (ms < 60_000 ? "just started" : `${Math.round(ms / 60_000)} min in`);

const awayText = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m} min` : m < 24 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${Math.floor(m / 1440)} d`;
};

/**
 * Back in one you'd started, three ways in (the user, 2026-12-02): Carry on, as if it never paused, its clock running in the
 * button; Pick up at, where it thinks you left off, the time yours to change; and the live airing while it's on (else From the
 * start). Carry on isn't offered once its clock would be past the episode's end, or for a spot kept before it knew when you left.
 */
function BackChoices({ n, saved, now, runtimeMs, live, known, onCarry, onStart }: { n: number; saved: Saved; now: number; runtimeMs: number; live: { at: number; ad: boolean; with?: string | null } | null; known: boolean; onCarry: (c: Clock, m: Mode) => void; onStart: (m: Mode, at: number, ad?: boolean, since?: number | null, lagMs?: number) => void }) {
  const named = useSay();
  const carry = carryClock(saved);
  const carryAt = carry ? clockAt(carry, now) : null;
  const canCarry = carry != null && carryAt != null && carryAt < runtimeMs;
  const [text, setText] = useState(() => runtimeText(saved.at));
  const ms = parseRuntime(text);
  return (
    <div className="flex flex-col gap-2.5">
      {canCarry && (
        <button type="button" data-start="carry" onClick={() => onCarry(carry, saved.mode)} className="nd-press flex h-[68px] w-full items-center gap-3 rounded-[3px] bg-chyron pl-4 pr-4 text-left text-chyron-foreground">
          <Play className="size-5 flex-none fill-current" aria-hidden />
          <span className="min-w-0 flex-1">
            <b className="block text-[17px] font-extrabold leading-tight">Carry on</b>
            <small className="block text-detail font-semibold opacity-75">As if you never paused</small>
          </span>
          <span data-start-carry-clock className="type-num flex-none text-[30px] leading-none tabular-nums">
            {runtimeText(carryAt)}
          </span>
        </button>
      )}
      <form
        data-start="pick"
        onSubmit={(e) => {
          e.preventDefault();
          // Live TV picked up where you left it: behind by the time away, less what you moved on.
          if (ms !== null) onStart(saved.mode, ms, false, null, saved.mode === "live" && saved.savedAt ? Math.max(0, (saved.lagMs ?? 0) + (Date.now() - saved.savedAt) - (ms - saved.at)) : 0);
        }}
        className="flex min-h-[68px] items-center gap-2.5 rounded-[4px] bg-card py-2 pl-4 pr-2"
      >
        <span className="min-w-0 flex-1">
          <b className="block text-body leading-tight">Pick up at</b>
          <small className="block text-detail leading-snug text-muted-foreground">Where you left off, or the time on your TV</small>
        </span>
        <TimeBox
          data-start-pick-time
          value={text}
          onChange={setText}
          aria-label="Where to pick up, minutes and seconds"
          className="type-num h-12 w-[96px] flex-none rounded-[3px] bg-background text-center outline-[1.5px] -outline-offset-[1.5px] outline-edge focus:outline-foreground"
        />
        <button type="submit" disabled={ms === null} className="nd-press h-12 flex-none rounded-[3px] bg-plate px-3.5 text-row font-bold text-plate-foreground disabled:opacity-40">
          Go
        </button>
      </form>
      {/* Which it is isn't known until the episode's read: never the one and then the other under the same thumb. */}
      {!known ? (
        <div aria-busy data-start-wait className="h-14 animate-pulse rounded-[3px] bg-card motion-reduce:animate-none" />
      ) : (
      <button
        type="button"
        data-start={live ? "join-live" : "from-start"}
        onClick={() => (live ? onStart("live", live.at, live.ad) : onStart("stream", 0))}
        className="nd-press flex min-h-14 w-full items-center gap-3 rounded-[3px] px-4 py-2 text-left outline-1 -outline-offset-1 outline-edge"
      >
        {live ? <i className="size-2 flex-none rounded-full bg-live" aria-hidden /> : <Undo2 className="size-4 flex-none text-muted-foreground" aria-hidden />}
        <span className="min-w-0 flex-1">
          <b className="block text-row leading-tight">{live ? "Join the live airing" : "From the start"}</b>
          <small className="block text-detail text-muted-foreground">{live ? `On air now, ${runtimeText(live.at)} in${live.with ? ` · with ${live.with}` : ""}` : `${named.Ep(n)} from 0:00`}</small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
      )}
    </div>
  );
}

function Choice({ first, icon: Icon, title, line, disabled, onClick, ...rest }: { first?: boolean; icon: LucideIcon; title: string; line: string; disabled?: boolean; onClick: () => void; "data-start": string }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      onClick={onClick}
      className={`nd-press flex min-h-[64px] w-full items-center gap-3 rounded-[3px] px-3.5 text-left text-[17px] font-bold disabled:opacity-50 ${first ? "bg-chyron text-chyron-foreground" : "bg-card"}`}
    >
      <Icon className={`size-5 flex-none ${first ? "fill-current" : "text-muted-foreground"}`} aria-hidden />
      <span>
        {title}
        <small className={`mt-[3px] block text-detail font-medium ${first ? "opacity-75" : "text-muted-foreground"}`}>{line}</small>
      </span>
    </button>
  );
}

// ---------- the start, together ----------

/**
 * A planned night's start (the mock's "Watching together"), in the start's frame: who's in, then one choice: Join the live airing, or
 * Start at the same time ("3, 2, 1 for everyone in it"); once it's going, Join them where it is, or watch along from the start on your
 * own. Before it's due, when it opens.
 */
function TogetherStart({ show, episode: n, night, tg, me, onStart, onClose }: { show: ShowData; episode: number; night: TogetherAnswer["night"]; tg: Together | null; me: string; onStart: (how: "start" | "join" | "own") => void; onClose: () => void }) {
  const at = night ? Date.parse(night.startsAt) : null;
  const now = useNow(at != null);
  const due = night ? nightDue(night, now) : false;
  const live = night?.how === "live";
  const opensAt = at != null ? at - (live ? 0 : START_EARLY_MS) : null;
  const ins = (night?.in ?? []).filter((p) => p.userId !== me);
  const here = (tg?.people ?? []).filter((p) => p.here && p.userId !== me);
  const going = !!tg?.started;
  // Where it's got to (the session's clock, read when it came).
  const [readAt] = useState(() => Date.now());
  const pos = tg ? (tg.running && tg.startsInMs <= 0 ? tg.at + Math.max(0, now - readAt) : tg.at) : 0;
  const faces = here.length ? here : ins;
  const tag = night ? `Together · ${going ? "on now" : live ? `the live airing ${airTime(at!)}` : `starts ${airTime(at!)}`}` : null;
  return (
    <StartFrame data-watch-start="together" data-together-start={night ? (due ? (going ? "going" : "ready") : "early") : "loading"} show={show} n={n} tag={tag} onClose={onClose} foot={
      <>
      {night && (
        <div data-watch-here className="mb-3 flex min-h-7 items-center gap-2.5 text-body-small">
          {!!faces.length && (
            <span className="flex">
              {faces.slice(0, 4).map((p) => (
                <span key={p.userId} className="-mr-1.5 rounded-[3px] ring-2 ring-background">
                  <Avatar id={p.userId} name={p.name} size={22} />
                </span>
              ))}
            </span>
          )}
          <span className={`min-w-0 ${faces.length ? "ml-1.5" : ""}`}>
            {here.length ? (
              <>
                <b className="font-semibold">{namesLine(here.map((p) => p.name))}</b> <span className="text-muted-foreground">{here.length === 1 ? "is" : "are"} here</span>
              </>
            ) : ins.length ? (
              <>
                <b className="font-semibold">{namesLine(ins.map((p) => p.name))}</b> <span className="text-muted-foreground">{ins.length === 1 ? "is" : "are"} in{due ? " · nobody’s here yet" : ""}</span>
              </>
            ) : (
              <span className="text-muted-foreground">Just you so far</span>
            )}
          </span>
        </div>
      )}
      <div className="flex flex-col gap-2.5">
        {!night ? (
          <div aria-busy className="h-16 animate-pulse rounded-[3px] bg-card" />
        ) : live ? (
          <Choice
            first
            data-start="together-live"
            icon={Tv}
            title="Join the live airing"
            line={!due && at != null ? `Opens ${airTime(at)}` : going ? `In step with the couch · ${minIn(pos)}` : "Tap Ad break when the ads start"}
            disabled={!due}
            onClick={() => onStart("join")}
          />
        ) : going ? (
          <>
            <Choice first data-start="together-join" icon={Users} title={`Join them · ${minIn(pos)}`} line="In step with everyone in it" onClick={() => onStart("join")} />
            <Choice data-start="together-own" icon={Play} title="From the start, on your own" line="What they said shows up as you reach it" onClick={() => onStart("own")} />
          </>
        ) : (
          <Choice
            first
            data-start="together-start"
            icon={Play}
            title="Start at the same time"
            line={!due && opensAt != null ? `Opens ${airTime(opensAt)}` : "3, 2, 1 for everyone in it"}
            disabled={!due}
            onClick={() => onStart("start")}
          />
        )}
      </div>
      {night && <p className="mt-3 text-detail text-muted-foreground">Anyone can pause for everyone</p>}
      </>
    } />
  );
}

// ---------- the end ----------

function EndPanel({ show, episode: n, info, polls, how, onBack, onKeepWatching }: { show: ShowData; episode: number; info: WatchRead | null; /** What's left to ask of the night, and what it came to (night-polls.tsx). */ polls: React.ReactNode; /** One of them asks how it was. */ how: boolean; onBack: () => void; onKeepWatching: () => void }) {
  const named = useSay();
  const header = show.header!;
  const couchId = show.couch?.id ?? null;
  const art = header.show.backdropUrl || header.show.artUrl;
  const colour = useShowColour(header.seasonId, art);
  const afterWatching = useAfterWatching();
  const openReveal = useOpenReveal();
  // Its Reveal asks first, as every Reveal does (BACKLOG 524): the end of the watch along isn't the end of the episode for everyone.
  const revealAsk = useRevealAsk(show, { go: openReveal });
  const [busy, setBusy] = useState(false);
  const seen = info?.you.seen ?? (show.seenThrough ?? 0) >= n;
  const toReveal = show.plays && !seen && show.episodes?.reveal?.episode === n;
  // Your games at your own pace on this episode: its reveal, here and now, as Tonight's I've seen it plays it (back on Tonight, the
  // biggest button was the episode they'd just watched).
  const pace = paceReveal(show);
  const paced = show.plays && !seen && pace?.n === n;
  const paceRun = usePaceReveal(show, paced ? pace : null);
  const waiting = show.plays && !seen && !toReveal && !paced;
  const react = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // A show you only watch: watching it along to the end and reacting is seeing it (where you are moves to it).
      if (!seen) {
        await watching.follow(header.seasonId, { seenThrough: n });
        await afterWatching();
      }
      openGif({ seasonId: header.seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, goes: gifGoes(show), just: !seen });
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-watch-end className="dark absolute inset-0 z-[3] flex flex-col overflow-y-auto overscroll-contain bg-background text-foreground" style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}>
      <div className="relative flex min-h-[200px] flex-none flex-col justify-end">
        <Backdrop art={art} colour={colour} />
        <hgroup className="relative px-4">
          <p className="type-kicker truncate ">
            {kickerOf(header.show.name, header)} · {named.Ep(n)}
          </p>
          <h3 className="type-caption mt-1 text-[44px] font-black italic leading-[0.86] text-balance [word-spacing:0.14em]">{how ? `${named.Ep(n)}` : `How was ${named.ep(n)}?`}</h3>
        </hgroup>
      </div>
      <div className="px-4 pt-4">
        <p data-watch-end-line className="text-row leading-normal text-muted-foreground">
          {paced
            ? "The results next, then how your games did."
            : waiting
              ? "Your scores come with the results. Reveal them on Tonight once they're in."
              : toReveal
                ? "Results are in. Reveal your scores, then react with a GIF."
                : seen
                  ? show.solo || !show.following || show.watchingPrivately
                    ? `Any GIF you like: ${gifGoes(show)}.`
                    : "Any GIF you like, then see the couch's."
                  : `Any GIF you like. It marks ${named.ep(n)} watched.`}
        </p>
        {polls}
      </div>
      {/* Held at the foot: ten games' lines pushed the reveal off the phone. */}
      <div className={`sticky mt-auto grid gap-2.5 bg-background px-4 pt-4 ${!waiting && !toReveal ? "grid-cols-[1fr_auto]" : ""}`} style={{ bottom: "calc(-16px - env(safe-area-inset-bottom, 0px))", paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}>
        {paced ? (
          <Btn tone="must" wide data-watch-reveal-pace disabled={paceRun.busy} onClick={paceRun.start}>
            Reveal {named.ep(n)}
          </Btn>
        ) : toReveal ? (
          <Btn tone="must" wide data-watch-reveal onClick={() => revealAsk.ask(n)}>
            Reveal {named.ep(n)}
          </Btn>
        ) : (
          <Btn tone="must" wide data-watch-done onClick={onBack}>
            Back to Tonight
          </Btn>
        )}
        {/* Reveal first, where results wait (BACKLOG 489): the reveal asks for your GIF on its own slide, so one ask, not two. */}
        {!waiting && !toReveal && (
          <Btn tone="optional" data-watch-gif disabled={busy} onClick={react} className="px-4">
            Pick a GIF
          </Btn>
        )}
      </div>
      <button type="button" data-watch-keep onClick={onKeepWatching} className="mx-4 -mt-2 h-11 flex-none text-body-small font-semibold text-muted-foreground">
        Keep watching
      </button>
      {revealAsk.node}
      {paceRun.node}
    </div>
  );
}

/**
 * Whether your copy has the ads (the user, 2026-12-16), on the Start and the clock's sheet: without them, Reddit's comments are
 * placed by the episode's length as your player has it, guessed until you type it. Someone skipping a recording's ads says Yes: their
 * player's time counts them, so their clock set from it is already the airing's (stretched too, comments would come early). So does
 * someone whose stream plays ads: the clock here runs on through them. Only a copy with none at all says No, and its length comes.
 */
function AdsChoice({ ads, typed, guess: guessed, slotMs, waiting = false, onChange }: { ads: Ads; typed: number | null; guess: number | null; slotMs: number; waiting?: boolean; onChange: (a: { none?: boolean; length?: number | null }) => void }) {
  // `waiting`: how long it was on TV isn't read yet, so nothing's guessed or held against it.
  const guess = waiting ? null : guessed;
  const shown = typed ?? guess;
  // What's being typed; null, the length as it stands.
  const [draft, setDraft] = useState<string | null>(null);
  const ms = draft?.trim() ? parseRuntime(draft) : shown;
  const short = !waiting && ms != null && copyTooShort(ms, slotMs);
  const tvMin = Math.round(slotMs / 60_000);
  const keep = () => {
    if (draft === null) return;
    const v = draft.trim() ? parseRuntime(draft) : null;
    if (v !== null && !waiting && copyTooShort(v, slotMs)) return;
    if (v !== shown) onChange({ length: v });
    setDraft(null);
  };
  return (
    <div data-watch-ads={ads.none ? "none" : "with"} className={`rounded-[4px] bg-card px-3 ${ads.none ? "" : "pb-1 flow-root"}`}>
      <b id="watch-ads-ask" className="block pt-3 text-row font-semibold leading-tight text-muted-foreground">
        Watching a live recording with ads?
      </b>
      <div role="radiogroup" aria-labelledby="watch-ads-ask" className="mb-2 mt-2 grid grid-cols-2 gap-0.5 rounded-[3px] bg-background p-[3px]">
        {([false, true] as const).map((none) => (
          <button key={String(none)} type="button" role="radio" aria-checked={ads.none === none} data-ads={none ? "none" : "with"} onClick={() => onChange({ none })} className={`nd-press h-[52px] rounded-[2px] text-[15.5px] font-bold leading-tight ${ads.none === none ? "chosen" : "text-muted-foreground"}`}>
            {none ? "No" : "Yes"}
            <small className="block text-detail font-medium leading-tight">{none ? "no ads at all" : "watched or skipped"}</small>
          </button>
        ))}
      </div>
      {ads.none && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
          }}
          className="flex min-h-[64px] items-center gap-3 border-t border-border py-2"
        >
          <label htmlFor="watch-copy-length" className="min-w-0 flex-1">
            <b className="block text-body leading-tight">How long is it?</b>
            <small data-ads-line role={short ? "alert" : undefined} className={`block text-detail leading-snug ${short ? "text-foreground" : "text-muted-foreground"}`}>
              {short ? `Too short: it was ${tvMin} min on TV` : typed != null && !waiting ? `It was ${tvMin} min on TV` : guess != null ? "Our guess. Check your player" : "Your player shows it"}
            </small>
          </label>
          <TimeBox
            id="watch-copy-length"
            data-ads-length
            value={draft ?? (shown != null ? runtimeText(shown) : "")}
            onChange={setDraft}
            onBlur={keep}
            placeholder="0:00"
            aria-invalid={short || undefined}
            className={`type-num h-12 w-[112px] flex-none rounded-[6px] bg-background text-center outline-[1.5px] -outline-offset-[1.5px] focus:outline-foreground ${short ? "outline-foreground" : "outline-edge"} ${typed == null && draft === null ? "text-muted-foreground" : ""}`}
          />
        </form>
      )}
    </div>
  );
}

// ---------- the sheets ----------

function SetTimeSheet({ open, at, mode, together, paused, ads, onOpenChange, onSet, onNudge, onMode, onPause, onMistake, onEnd }: {
  open: boolean;
  at: number;
  mode: Mode;
  together: boolean;
  paused: boolean;
  /** Whether your copy has the ads; null where it doesn't matter. */
  ads: React.ReactNode;
  onOpenChange: (o: boolean) => void;
  onSet: (ms: number) => void;
  onNudge: (byMs: number) => void;
  onMode: (m: Mode) => void;
  onPause: () => void;
  onMistake: (() => unknown) | null;
  onEnd: () => void;
}) {
  const [v, setV] = useState("");
  const ms = parseRuntime(v);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Your clock" subtitle="Type the number on your player's bar: everything follows it">
      <form
        className="flex gap-2 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (ms !== null) {
            onSet(ms);
            setV("");
          }
        }}
      >
        <TimeBox
          data-watch-time
          value={v}
          onChange={setV}
          placeholder={runtimeText(at)}
          aria-label="Minutes and seconds, like 23:10"
          className="type-num h-[52px] min-w-0 flex-1 rounded-[3px] border border-input bg-background px-3 text-num outline-0 focus:border-chyron"
        />
        <Btn tone="ink" type="submit" disabled={ms === null}>
          Set
        </Btn>
      </form>
      <p className="mt-2 text-detail text-muted-foreground">Minutes and seconds, like 23:10. Going back is fine: anything from after that time is hidden again till you get there.</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        <button type="button" data-watch-back="60" onClick={() => onNudge(-60_000)} className="nd-press h-12 rounded-[4px] bg-secondary text-sm font-bold">
          −1 min
        </button>
        <button type="button" data-watch-back="10" onClick={() => onNudge(-10_000)} className="nd-press h-12 rounded-[4px] bg-secondary text-sm font-bold">
          −10 sec
        </button>
        <button type="button" data-watch-nudge="fwd" onClick={() => onNudge(10_000)} className="nd-press h-12 rounded-[4px] bg-secondary text-sm font-bold">
          +10 sec
        </button>
        <button type="button" data-watch-nudge="on" onClick={() => onNudge(60_000)} className="nd-press h-12 rounded-[4px] bg-secondary text-sm font-bold">
          +1 min
        </button>
        {mode === "live" && !together && (
          <button type="button" data-watch-pause onClick={onPause} className="nd-press col-span-4 h-12 rounded-[4px] bg-secondary text-sm font-bold">
            {paused ? "Resume" : "Pause"}
          </button>
        )}
      </div>
      {!together && (
        <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-[4px] bg-background" role="radiogroup" aria-label="How you're watching">
          {(["stream", "live"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} data-mode={m} onClick={() => onMode(m)} className={`nd-press h-12 text-row font-bold ${mode === m ? "chosen" : "text-muted-foreground"}`}>
              {m === "stream" ? "Streaming" : "Live TV"}
            </button>
          ))}
        </div>
      )}
      {ads && <div className="mt-3">{ads}</div>}
      <button type="button" data-watch-nudge="end" onClick={onEnd} className="mt-3 h-11 w-full text-body-small font-bold text-muted-foreground">
        End the episode ›
      </button>
      {onMistake && <Mistake onTake={onMistake} />}
    </Sheet>
  );
}
