"use client";

import { dayOnly } from "@/lib/game/day-only";
import { gifGoes } from "@/lib/game/told-night";
import { called } from "@/lib/game/cast-name.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, ImageIcon, Play, Plus, Send, Tv, Undo2, Users, X, type LucideIcon } from "lucide-react";
import {
  airSaid,
  adoptClock,
  airedWithAds,
  BEAT_MS,
  broadcastAt,
  changeLine,
  clockAt,
  copyAt,
  COUNTDOWN_MS,
  LATE_MS,
  liveAt,
  MAX_RUNTIME_MS,
  namesLine,
  NIGHT_ALONE_MS,
  NIGHT_ON_MS,
  NIGHT_OTHERS_MS,
  NIGHT_READ_MS,
  nightDue,
  paceClock,
  PAUSED_BEAT_FOR_MS,
  placeAt,
  runClock,
  runtimeText,
  seenSince,
  START_EARLY_MS,
  stopClock,
  TEXT_MAX,
  TOGETHER_POLL_MS,
  TOGETHER_SLOW_AFTER_MS,
  TOGETHER_SLOW_MS,
  TOGETHER_STOP_AFTER_MS,
  watcherAt,
  type AdsBy,
  type Clock,
  type Dropped,
  type LeftAt,
  type TogetherChange,
  type Watcher,
  type AirSaid,
} from "@/lib/game/watch-along";
import { carry, copyMsOf, furtherBy, holdOf, lateBy, laterAgain, lengthFor, reading, shownBy, skipAds, slip, SOON, span, spotAt, tooLate, tooSoon, putAt, type Copy, type Length, type Spot } from "@/lib/game/tv-clock";
import { AWAY_MS, backAfter, liveSince, unsaid as notSaid, type Answer } from "@/lib/game/watch-saved";
import { joinAt, nearFor, type Where } from "@/lib/game/two-copies";
import { airTime, comingTime } from "../clock";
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
import { useSignalLine } from "../ui/signal";
import { keepBehind, readAnswer, readSaved, usualBehind, writeAnswer, writeSaved } from "../watch/kept";
import { Away, Ended, Gone, Head, Late, RING, Stopped, With, type Moved } from "../watch/parts";
import { Copies, GUESS_LINE, YourTv, type Told } from "../watch/sheets";
import { FitLine } from "../ui/fit-line";
import { useTouched } from "../watch/touch";
import { WithLine, WithYou, type Beside } from "../watch/with-you";
import { doneAndTells } from "@/lib/who-hears";
import { useEpisodeSwitch } from "../couch-sees";
import { ALONE, couchDoor, JOIN } from "../ui/couch-door";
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
import { movedIn, moveWordOf, paceReveal, TeamFirst, teamlessFor } from "./pace-plate";
import { useSeenAlready } from "./seen-already";
import { buzz } from "./buzz";
import { SipRow } from "../sip/door";
import { openSip } from "../sip/host";
import { heardSip, type SipPlace } from "../sip/table";
import { sayCopy, type MyCopy } from "./my-copy";
import { useSay } from "./say";
// (Its motion, and a game's: here and in sports/live-view.tsx, which are only loaded as they're opened, and not in watch/, whose parts are in pages that are always there.)
import "@/play/motion.css";
import "../watch/watch.css";

// Watch along, the one name for watching with the couch. A layer over the show space (`?page=watch&ep=N`, so the hub and a link open it too), and one screen (docs/design-round/watch-along-one-spec.md;
// the drawing: src/new/dev/watch-lab). What the couch said there comes 30 s after its moment as you reach it, never before: the server sends nothing nearer, and nothing about an episode past
// your next one (lib/server/watch-along.ts). Say something and it's pinned to where your clock is, for whoever watches next.
//
// Where you are (src/new/watch: its parts; lib/game/tv-clock.ts: the rules). Our clock is a guess at somebody's television: late is safe and early is a spoiler, so whenever we can't be sure it
// waits or goes back, and only something the person does moves it on. One thing is asked, before it starts: any ads in it. The top has the number, Pause and who's with you, and is yellow, and
// all of it the way back in, while it's stopped. Under it, one line: Too soon?, and Skipped ads for somebody who can. Twenty minutes without a touch covers everything (their games too) and lets the
// phone go dark; left for two minutes or more, the talk waits where they left it. Otherwise the screen stays on. At the end, one button: its results.
//
// Who's on now: its clock is kept on the server for the couch (written as it starts, pauses, moves, is covered or closes; the running poll is its heartbeat, a paused one beats every 20 s for ten
// minutes), so who else is watching this episode shows at the top and behind a tap there. Polls only while its clock runs (docs/HOSTING.md). Watching together: a planned night's (`&plan=`) is one clock
// for everyone in it. Opening it once it's due joins it, anyone in it starts it ("3, 2, 1" on every phone at once), pauses or moves it for all, what they say shows up as you reach it (the same
// clock: no 30 s wait), and late arrivals join where it is or watch from the start on their own. It asks whether the session moved every few seconds while it's open, slower once it's sat still a while.
//
// Under that line, the night on top (calls, your games, Tonight's results), the couch and Reddit's episode thread in one chat under the seam, held to your moment, and the chat bar at the bottom
// with Score it at the thumb (docs/PLAN-watch-along-split.md W1).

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
/** How far our guess at how long an episode is could be out. */
const GUESS_OUT_MS = 4 * 60_000;
/** Live, as far behind as this is still the newest's. */
const LAG_LIVE = 3 * 60_000;

// ---------- the layer ----------

/** Somebody on the airing itself: how long it's been on by now, ad breaks and all. */
const airedNow = (w: Watcher, sinceMs: number) => ({ ...(w.aired != null && { aired: w.aired + (w.running || w.ad ? Math.max(0, sinceMs) : 0) }), ...(w.show != null && { show: w.show + (w.running ? Math.max(0, sinceMs) : 0) }) });

type Mode = "stream" | "live";

/** How far back the pacer looks when you open or jump: past the minute the history was asked up to (useRedditThread), so nothing
 *  between it and your moment is skipped, however slow the first read was. */
const REDDIT_CATCH_UP = 150_000;

/** A tap that moved the clock: by how much, and what it was before, for the way back. Null where nothing moved. `says`: in place of how far. */
/** `talk`: how much sooner what the airing's watchers say comes for it (ms), where it's that that was moved and not the clock. */
type Step = { on: number; talk?: number; was: { spot: Spot; answer: Answer } | null; says?: string };
/** Covered, since nobody's touched it for twenty minutes or it was left and come back to; asked where they are where the talk would go on; or stopped till their television's put where they were. */
type Stand = "away" | "gone" | "put" | null;

/** Where a moment of the thread's sits in the talk: its place in your copy, that much later where what you've said of yours leaves it unsure. */
const usePlace = (airAt: number, runtimeMs: number, copyMs: number | null, hold: number, adsBy: AdsBy | null) =>
  // (What was said before it began is before it, in the order it was said.)
  useCallback((at: number) => (at < airAt ? at - airAt : Math.max(0, copyAt(at - airAt, runtimeMs, copyMs, adsBy)) + hold), [airAt, runtimeMs, copyMs, hold, adsBy]);

/** Your clock, and how long there is to go before it starts (less than nothing), for somebody waiting. */
const waitedAt = (c: Clock, wall: number) => (c.since !== null && c.since > wall ? c.at - (c.since - wall) : clockAt(c, wall));

const isWords = (x: unknown) => typeof x === "string";
const isYes = (x: unknown) => x === true;

/** The watch along keeps the screen on for as long as it's open (ui/keep-awake.ts; no wait's cap: an episode runs for hours). */
const WATCHING = { maxMs: Infinity };
/** Once it's over for you. */
const AFTER = { maxMs: 30 * 60_000 };


export function WatchAlong({ show, episode: n, planId: planAsked, make: makeAsked = false, lobby = null, onClose }: { show: ShowData; episode: number; planId: string | null; make?: boolean; /** Come to from a lobby: the clock and everybody's comments, with nothing of a couch's (../lobbies/watching.tsx). */ lobby?: FromLobby | null; onClose: () => void }) {
  const words = useSay();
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
  // Where they'd got to, on any way back in: there's one way in to an episode they're part way through, and it's where they left it. (One they've since said they've seen is over.)
  const [saved, setSaved] = useState(() => {
    const s = readSaved(seasonId, n);
    return s && !seenSince({ episode: n, clock: s.clock, again: s.again ?? false }, { seenThrough: show.seenThrough, keepUp: show.keepUp }) ? s : null;
  });
  const [told, setTold] = useState(() => !!saved?.told);
  // Seen already as it's put on (everything is, for someone who sees results as they come): said with the way back into it, so saying
  // you've seen it is only ever the end of one you hadn't.
  const [again] = useState(() => show.seenThrough == null || show.seenThrough >= n);
  const back = saved && !(couchId && planAsked) && (saved.at > 5000 || carryingOn(seasonId, n)) ? saved : null;
  // The app opened again on a night together the phone had closed it in the middle of: back in with everybody (below).
  const [rejoining, setRejoining] = useState<"asks" | "joins" | null>(() => (couchId && planAsked && reopened(seasonId, n) ? "asks" : null));
  const [phase, setPhase] = useState<"start" | "on" | "end">(back ? "on" : "start");
  const [mode, setMode] = useState<Mode>(back?.mode ?? "stream");
  const [clock, setClock] = useState<Clock>(back?.clock ?? { at: 0, since: null });
  // What's known of where their television is beside the number, and what they've said of their copy of this show (lib/game/tv-clock.ts).
  const [spot, setSpot] = useState<Spot>(back?.spot ?? spotAt(0));
  const [answer, setAnswer] = useState<Answer>(() => readAnswer(seasonId));
  // Untouched for twenty minutes, or left and come back to (docs/design-round/watch-along-one-spec.md, "Asleep"): where they were, and when, till they say where they are. Stopped, they're where they stopped.
  const [opens] = useState(() => (back ? backAfter(Date.now() - back.savedAt, back.clock.since !== null && back.clock.since <= Date.now()) : "on"));
  const [stand, setStand] = useState<Stand>(opens === "on" ? null : opens);
  const [left, setLeft] = useState<{ at: number; wall: number } | null>(back && opens !== "on" ? { at: back.at, wall: back.savedAt } : null);
  // Just moved on past ads: what people say comes along a moment later, so a tap by mistake can be taken back before anything's read.
  const [wait, setWait] = useState<number | null>(null);
  // What's been tapped in the last few seconds, each with its way back.
  const [steps, setSteps] = useState<Step[]>([]);
  const [jumps, setJumps] = useState(0);
  /** Everything read again, from where the clock's been put. */
  const [reads, setReads] = useState(0);
  const [who, setWho] = useState(false);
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
  const [scoreWords, setScoreWords] = useInHand("scored", "", isWords);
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
  const [watchers, setWatchers] = useState<{ list: Watcher[]; gone: Dropped[]; away: LeftAt[]; at: number }>({ list: [], gone: [], away: [], at: 0 });
  const running = phase === "on" && clock.since !== null;
  // The clock's face moves on every quarter second while it runs (the interval below); paused, it stands still.
  const [now, setNow] = useState(() => Date.now());
  const clockPos = clockAt(clock, now);
  // Until the episode's own reads: the length kept with where you'd got to, so a clock carried on isn't ended at an hour.
  const runMin = info?.runtimeMin ?? card.data?.runtimeMin ?? null;
  const runtimeMs = runMin ? runMin * 60_000 : (saved?.slot ?? saved?.runtimeMs ?? 60 * 60_000);
  /** How long it was on for is read: till then nothing's over. */
  const sized = !!runMin || !!info || card.isError;
  const airsAt = info?.airAt ?? (card.data?.episode === n ? card.data.airAt : null);
  const airFrom = airsAt ? Date.parse(airsAt) : null;
  // Live from before the clock was the airing's own (January 2027): put on it, once that's known.
  const [oldLive, setOldLive] = useState(back?.behind !== undefined ? back : null);
  if (oldLive && airFrom !== null) {
    const s = liveSince(oldLive, airFrom);
    setOldLive(null);
    setClock(s.clock);
    setSpot(s.spot);
    if (left) setLeft({ ...left, at: s.at });
  }
  // What the number on their television counts, and what stops it: the answer, and how long it says it is. On a night's one clock it's everybody's, and it stops for nobody's ads.
  const withAds = header.release === "binge" ? false : airedWithAds(header.show.network);
  const showMin = info?.showMin ?? (card.data?.episode === n ? card.data.showMin : null) ?? null;
  const ep = useMemo<Length>(() => lengthFor(runtimeMs, header.release === "binge" ? "Netflix" : header.show.network, showMin && showMin * 60_000), [runtimeMs, header.release, header.show.network, showMin]);
  const own = answer.copy ?? notSaid(withAds);
  const copy: Copy = mode === "live" ? "live" : own;
  const typed = ((ms) => (ms != null && !slip(ms, ep) ? ms : null))(answer.lengths[n] ?? null);
  const how = useMemo(() => {
    const r = reading(copy, typed, ep, together || answer.counts);
    return together ? { ...r, pace: 1, box: false } : r;
  }, [copy, typed, ep, together, answer.counts]);
  const pace = mode === "live" ? 1 : how.pace;
  if (phase === "on" && (clock.pace ?? 1) !== pace) setClock(paceClock(clock, now, pace));
  /** The number on their television when it's over, and where everything timed to the end has reached them: typed, it may be a minute short. Our guess at it opens nothing. */
  const end = how.end;
  const cutAt = typed !== null && how.ads < 1 ? typed + 60_000 : runtimeMs;
  // What's read goes no further than where they left it, or where they were as they tapped Skipped ads.
  const heldTo = left ? left.at : wait;
  const heldAt = Math.min(clockPos, heldTo ?? Infinity);
  // Everything that comes by the clock goes by `pos`; what the clock and its bar say stops at the end.
  const pos = placeAt(heldAt, cutAt, runtimeMs);
  const hold = pos >= runtimeMs ? 0 : holdOf(how, spot);
  // A "3, 2, 1" counting down, the clock starting for everyone in it at the same moment; or before it airs (Round 2k), when it waits for airtime.
  const counting = phase === "on" && clock.since !== null && clock.since > now;
  const preAir = counting && !together && clock.since! - now > COUNTDOWN_MS;
  /** When it airs, and as the clock says it: the hour, and its day where that isn't today or tonight. */
  const outAt = airFrom ?? clock.since ?? now, daysOff = outAt - now > A_DAY, outWords = daysOff ? airTime(outAt) : hourOf(outAt);
  const ended = phase === "on" && sized && !counting && clockPos >= end;
  // What's known of their copy, for everything that goes by the airing: what the couch says and scores goes with it, each at its own minute of theirs (my-copy.ts, lib/game/two-copies.ts), and Reddit's comments are placed by it
  // (lib/game/watch-along.ts broadcastAt). Live, the clock is the airing's own.
  const copySaid = copyMsOf(how, ep, typed);
  const copyMs = copySaid !== null && copySaid < runtimeMs ? copySaid : null;
  /** And how many of the airing's ads are behind them, where theirs has none and they've told us by Too late?. */
  const adsBy = mode === "live" ? null : (spot.by ?? null);
  /** Live, how far behind the airing theirs is (ms). */
  const behind = mode === "live" && airFrom !== null ? Math.max(0, now - airFrom - clockPos) : 0;
  const lag = mode === "live" && airFrom !== null ? Math.max(0, now - airFrom - heldAt) : 0;
  // Nobody's touched it for twenty minutes: nothing's read, and nothing but the question's on it.
  const covered = phase === "on" && stand === "away";
  // Reddit for shows (docs/PLAN-live-view.md): the show's subreddit's live thread for the episode, a comment at a time at your place
  // in it (its time less the airtime), sharing the line above the thumb with the couch's (whichever said something later there).
  // Behind live (your own clock), the kept copy around your place (whole minutes, from the airtime the first read gave); live, the newest.
  const [airHeard, setAirHeard] = useState<AirSaid | null>(null);
  const redditAir = airHeard?.at ?? null;
  const redditLive = mode === "live";
  const redditWin = redditAir != null && !redditLive ? redditWindow(redditAir + broadcastAt(Math.max(0, heldAt - hold), runtimeMs, copyMs, adsBy)) : lag > LAG_LIVE ? redditWindow(now - lag) : null;
  const redditPlace = { season: seasonId, n };
  const redditAdded = useRedditAdded(redditPlace, theirs, phase !== "end", just);
  // The thread up to your mark (the user, 2026-12-20: "the previous comments to show up from my starting time"), all of it asked at once as you open the watch along or jump, and
  // from the Start on already, for where you'd most likely go in, so it's there as it opens (1199).
  const [mark, setMark] = useState<OpenAt | null>(null);
  const [firstAt] = useState<OpenAt>(() => ({ into: intoFor(saved ? broadcastAt(left?.at ?? clockAt(saved.clock, Date.now()), runtimeMs, copyMs, adsBy) : 0, REDDIT_DELAY) }));
  const thread = useRedditThread(redditPlace, { at: phase === "end" ? null : phase === "on" && mark ? mark : firstAt, on: phase === "on" && !covered, win: redditWin, every: 20_000, added: redditAdded });
  const reddit = thread.read;
  const aired = airSaid(airHeard, reddit?.airAt, thread.readAt);
  if (aired !== airHeard) setAirHeard(aired);
  const fromLobby = useLobbyWatch(lobby, seasonId, n, phase);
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
  const at0 = { spot, left, heldTo, cutAt, end, slot: runtimeMs, airFrom, how, answer };
  const atRef = useRef(at0);
  const toldRef = useRef(told);
  useEffect(() => {
    toldRef.current = told;
    clockRef.current = clock;
    phaseRef.current = phase;
    atRef.current = at0;
  });
  /** Where you are at a moment of the wall's, for the server and for what you say (placeAt). */
  const placeNow = useCallback((wall: number, c: Clock = clockRef.current) => placeAt(clockAt(c, wall), atRef.current.cutAt, atRef.current.slot), []);
  /** Where what's read goes up to: the same, and no further than where they left it. */
  const heldNow = useCallback((wall: number) => Math.min(clockAt(clockRef.current, wall), atRef.current.heldTo ?? Infinity), []);
  const seenNow = useCallback(() => placeAt(heldNow(Date.now()), atRef.current.cutAt, atRef.current.slot), [heldNow]);
  /** How long it's been running since then (ms), by the wall: none where it isn't. */
  const ranFrom = (since: number) => {
    const from = clockRef.current.since, wall = Date.now();
    return from === null || from > wall ? 0 : wall - Math.max(since, from);
  };
  const cover = (how: "away" | "gone", since: number) => {
    const c = clockRef.current;
    // (Where it stood then; or where it had stopped, if it's only been running again since.)
    setLeft((x) => x ?? { at: c.since !== null && c.since > since ? c.at : clockAt(c, since), wall: since });
    setStand(how);
    setSheet(null);
    setWho(false);
    setSteps([]);
  };
  // Untouched for twenty minutes, or out of sight for two or more and back: asked where they are (docs/design-round/watch-along-one-spec.md, "Asleep"). Stopped, they're where they stopped; and one that only began since has only run since.
  const { idle, touch } = useTouched({
    on: phase === "on" && stand !== "away",
    onIdle: (since) => (ranFrom(since) >= AWAY_MS ? (cover("away", since), true) : false),
    onBack: (since) => {
      const gone = ranFrom(since);
      const how = backAfter(gone, gone > 0);
      // (On a night's one clock it's only ever covered: there's nowhere of their own to go back to without leaving it.)
      if (how === "on" || (how === "gone" && together)) return false;
      cover(how, since);
      return true;
    },
  });
  // (Over, half an hour more of it lit, then the phone sleeps as usual: a sport's own rule. And with nobody's touched it for twenty minutes, it may.)
  const overHere = phase === "end" || (phase === "on" && clockPos >= end);
  const heldOn = useWakeLock(phase !== "start" && !overHere && !idle && !covered, WATCHING);
  const heldAfter = useWakeLock(overHere && !covered, AFTER);
  const held = heldOn || heldAfter;
  // What's left of it on your clock: till then, the app opened again comes back to it (last-page.tsx).
  useWatching(phase === "on" ? now + Math.max(0, end - heldAt) : null, `${header.show.name} · ${epTitle(show.words, n, "tag")}`);
  useUncover(!rejoining);

  const [tg, setTg] = useState<Together | null>(null);
  const [night, setNight] = useState<TogetherAnswer["night"]>(null);
  // Someone else's start, resume, move or end of an ad break, said for a few seconds.
  const [flash, setFlash] = useState<{ line: string; key: string } | null>(null);
  const tgRef = useRef<Together | null>(null);
  // On the night's one clock, whose copy it is isn't any one person's to say: with them it goes by the minute, and with anybody else by what you've said.
  const copyKind = `${mode}:${together}:${copySaid}:${hold}:${adsBy ? `${adsBy.at}-${adsBy.ads}` : ""}:${reads}:${pos >= runtimeMs}`;
  const copyRef = useRef<{ kind: string; of: () => MyCopy }>({ kind: "", of: () => ({}) });
  useEffect(() => {
    copyRef.current = {
      kind: copyKind,
      of: () => {
        const wall = Date.now(), at = clockAt(clockRef.current, wall), heldBy = at - heldNow(wall), { airFrom: from } = atRef.current;
        const late = Math.round(furtherBy(how, spot, at) + heldBy), seen = mode === "live" || together ? null : shownBy(how, spot, at, ep);
        return {
          ...(mode !== "live" ? (copySaid !== null ? { copy: copySaid } : {}) : from === null ? { live: 1 as const } : { lag: Math.round(Math.max(0, wall - from - at + heldBy)) }),
          ...(together && tgRef.current?.you ? { mate: tgRef.current.id } : {}),
          ...(hold > 0 && { hold: Math.round(hold) }),
          ...(adsBy && { by: `${Math.round(adsBy.at)}-${Math.round(adsBy.ads)}` }),
          ...(late > 0 && { late }),
          ...(seen !== null && { show: Math.round(seen) }),
        };
      },
    };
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
    const note = () => void been.set(beenKey, Math.max(been.get(beenKey) ?? 0, Math.min(clockAt(clock, wallClock()), left?.at ?? Infinity)));
    note();
    return note;
  }, [beenKey, clock, phase, left]);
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
    const at = seenNow();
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
    (r: { now?: Watcher[] | null; gone?: Dropped[]; away?: LeftAt[] } | null) => {
      if (r?.now) setWatchers({ list: r.now.filter((w) => w.episode === n), gone: r.gone ?? [], away: r.away ?? [], at: Date.now() });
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
      setClock(c);
      setSpot(spotAt(c.at));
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
      } else if (phaseRef.current === "on" && Math.abs(clockAt(c, at) - before) > 3000) {
        setReads((x) => x + 1);
        setJumps((x) => x + 1);
      }
    },
    [me, refreshBingo, seasonId, couchId, n]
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

  useEffect(() => carriedOn(), []);

  // What's been said and scored up to where they are, all of it: as it opens, as the clock's moved, and as they say their copy has ads, or hasn't, or how long it is (what's been said is at other minutes of their clock then).
  const reading1 = phase === "on" && !covered && wait === null;
  useEffect(() => {
    if (reading1 && readAs.current !== copyKind) void loadRef.current(seenNow(), true);
  }, [reading1, copyKind, seenNow]);
  // (A tap on Skipped ads: what people say comes along a moment later, so one by mistake can be taken back before anything's read.)
  useEffect(() => {
    if (wait === null) return;
    const t = setTimeout(() => setWait(null), 4000);
    return () => clearTimeout(t);
  }, [wait]);
  // What was just done is said for a quarter of a minute, then the line's itself again.
  useEffect(() => {
    if (!steps.length) return;
    const t = setTimeout(() => setSteps([]), 15_000);
    return () => clearTimeout(t);
  }, [steps]);

  // While the clock runs (and the tab's in front): what's new, every few seconds. (Together, the session's own loop asks; with the
  // night's ask, its loop below.)
  useEffect(() => {
    if (!running || together || nightMode || covered) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load(seenNow(), false);
    }, POLL_MS);
    return () => clearInterval(t);
  }, [running, load, together, nightMode, covered, seenNow]);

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
    const keep = (going = false) => {
      // (Out of sight, where they were as it went is what's kept: nobody's looking at it now.)
      if (phaseRef.current !== "on" || letGo.current || (!going && document.visibilityState === "hidden")) return;
      const c = clockRef.current, t = Date.now(), { left: was, spot: known, end: over, slot, airFrom: from } = atRef.current;
      const [at, savedAt] = was ? [was.at, was.wall] : [clockAt(c, t), t];
      writeSaved(seasonId, n, { at, savedAt, mode, clock: c, spot: known, runtimeMs: over, slot, told: toldRef.current, ...(again && { again }) }, from);
      writeWatching({ seasonId, episode: n, planId, clock: c, at, runtimeMs: over, tag, show: { name: showName, artUrl }, savedAt, again, ...(lobbyId ? { lobby: { id: lobbyId, only: lobbyOnly } } : {}) });
    };
    keep();
    const t = setInterval(() => keep(), 10_000);
    const hid = () => document.visibilityState === "hidden" && keep(true);
    document.addEventListener("visibilitychange", hid);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", hid);
      keep();
    };
  }, [phase, mode, seasonId, n, clock, spot, left, end, planId, tag, showName, artUrl, again, lobbyId, lobbyOnly]);

  // Your clock, kept for the couch (who's on now): written whenever it starts, pauses or moves, a moment after (so a few taps are one write). Alone, nothing's kept. Covered, they're away since they were last there; and while
  // it's asked where they are, nothing's said of it at all.
  useEffect(() => {
    if (!couchId || phase !== "on" || together) return;
    // Counting down to airtime: nothing to keep until it starts.
    if (clock.since !== null && clock.since > Date.now()) return;
    clockIn.current = false;
    if (stand === "gone") return () => void (clockIn.current = true);
    const gone1 = stand === "away" ? left : null;
    // One that didn't get through is said again till it has, as the clock is by then: a pause lost on the way had the couch see them running on,
    // minutes ahead of where they'd stopped.
    let gone = false;
    let t = setTimeout(function put() {
      const c = clockRef.current;
      const t1 = Date.now();
      watchApi.session(seasonId, couchId, n, gone1 ? { at: gone1.at, mode, running: false, away: t1 - gone1.wall } : { at: clockAt(c, t1), mode, running: c.since !== null, ...(c.pace && { pace: c.pace }) }).then(
        (r) => {
          if (!gone) clockIn.current = !gone1;
          seeWatchers(r);
        },
        (e) => {
          const status = (e as { status?: number }).status ?? 0;
          if (gone) return;
          if (!status || status === 429 || status >= 500) t = setTimeout(put, AGAIN_MS);
          else clockIn.current = !gone1;
        }
      );
    }, 300);
    return () => {
      gone = true;
      clockIn.current = true;
      clearTimeout(t);
    };
  }, [couchId, phase, clock, mode, stand, left, seasonId, n, seeWatchers, together]);

  // Paused, it says it's still open every 20 s for ten minutes, then drops out of who's on now until it runs.
  // Coming back to the tab (or the page back from the browser's cache, after closing it sent you off) says so at once.
  useEffect(() => {
    if (!couchId || phase !== "on" || together || nightMode || covered) return;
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
  }, [couchId, phase, clock.since, seasonId, n, seeWatchers, together, nightMode, covered]);

  // Closing it, or the page going away, takes you out of who's on now (else you'd drop out by your last heartbeat); together, out
  // of the session (its clock carries on for the rest).
  useEffect(() => {
    if (!couchId) return;
    const bye = () => {
      if (together) {
        if (joinedId) togetherApi.leave(seasonId, couchId, n, joinedId);
      } else if (phaseRef.current === "on") watchApi.leave(seasonId, couchId, n, heldNow(Date.now()));
    };
    window.addEventListener("pagehide", bye);
    return () => {
      window.removeEventListener("pagehide", bye);
      bye();
    };
  }, [couchId, seasonId, n, together, joinedId, heldNow]);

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
    setWatchers({ list: [], gone: [], away: [], at: Date.now() });
    setCalls(null);
    setResults((x) => x.filter((r) => r.mine));
    setLines((x) => x.filter((l) => l.mine));
    setReads((x) => x + 1);
    if (!was || couchId) return;
    const t = setTimeout(() => watchApi.leave(seasonId, was, n, seenNow()), LANDED_MS);
    return () => clearTimeout(t);
  }, [couchId, seasonId, n, seenNow]);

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

  const wasCovered = useRef(false);
  useEffect(() => {
    if (covered) wasCovered.current = true;
  }, [covered]);
  // While you're in it: has the session moved? Every few seconds while it's open and in front (with the reactions while its clock
  // runs), every 30 s once it's sat still ten minutes, and not at all after an hour, until you tap something or come back to it.
  useEffect(() => {
    if (!planId || !couchId || !joinedId || covered) return;
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const s = tgRef.current;
      const c = clockRef.current;
      if (!s) return;
      if (phaseRef.current === "on" && c.since !== null && c.since <= Date.now()) await loadRef.current(seenNow(), false);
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
    // (Just uncovered: the night may have moved on, and this phone's been out of it.)
    if (wasCovered.current) onVisible();
    wasCovered.current = false;
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      stop = true;
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, [planId, couchId, joinedId, seasonId, n, seeWatchers, adopt, seenNow, covered]);

  /**
   * Your tap, for everyone in it: written a moment after the last tap (a few +10s are one write), the kind the last tap's; a start
   * at once. Polls' answers wait until it's written.
   */
  const forAll = useCallback(
    (change: TogetherChange, clockNow?: { at: number; running: boolean }) => {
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
          const body = { ad: false, ...(clockNow ?? { at: clockAt(c, at), running: c.since !== null }) };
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
    } else if (couchId && phaseRef.current === "on") watchApi.leave(seasonId, couchId, n, heldNow(Date.now()));
    setClock((c) => stopClock(c, Date.now()));
    setLeft(null);
    setStand(null);
    phaseRef.current = "end";
    setPhase("end");
    writeSaved(seasonId, n, null);
    endWatching(seasonId, n);
  }, [seasonId, couchId, n, together, heldNow]);

  // While it runs (or someone else's does): the face and their marks move on. At the end of the episode nobody's thrown out (the user, 1149): the top says it's over and has the way on, and the talk and Score it stay as long as
  // they do, the clock running on under it so what the others say still comes; left open half an hour, it rests.
  const rested = useRef(false);
  const othersRun = phase === "on" && watchers.list.some((w) => w.running);
  useEffect(() => {
    if (!running && !othersRun) return;
    const t = setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (phaseRef.current !== "on" || clockAt(clockRef.current, at) - atRef.current.end < AFTER.maxMs || clockRef.current.since === null || tgRef.current?.you) return;
      rested.current = true;
      setClock(stopClock(clockRef.current, at));
    }, 250);
    return () => clearInterval(t);
  }, [running, othersRun]);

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
    if (couchId && phaseRef.current === "on") watchApi.leave(seasonId, couchId, n, heldNow(Date.now()));
    phaseRef.current = "start";
    setPhase("start");
    setSheet(null);
    setClock({ at: 0, since: null });
    setSpot(spotAt(0));
    setStand(null);
    setLeft(null);
    setSteps([]);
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

  /** On, from a number on their television. `since`: when it starts by itself. `put`: stopped there, till theirs is there too. */
  const start = (m: Mode, at: number, { since = null, put = false }: { since?: number | null; put?: boolean } = {}) => {
    const t = Date.now();
    // Starting is watching: your moves lock as the episode runs (the lock's effect below).
    // Before it airs (Round 2k): the clock waits at 0 and starts itself at airtime.
    const c = since && since > t ? { at, since } : put ? { at, since: null } : runClock({ at, since: null }, t);
    clockRef.current = c;
    setMode(m);
    setSpot(spotAt(at));
    setStand(put ? "put" : null);
    setLeft(null);
    setWait(null);
    setSteps([]);
    setNow(t);
    setClock(c);
    setReads((x) => x + 1);
    setPhase("on");
  };

  // Start's been pressed already, in a lobby (../lobbies/pick.tsx): the clock's running as this opens. (Part way through it, it opens where they were.)
  const startsItself = !!lobby?.go && !back;
  const startedItself = useRef(false);
  useEffect(() => {
    if (!startsItself || startedItself.current) return;
    startedItself.current = true;
    start("stream", 0);
  }, [startsItself]);

  // Watching is starting (Round 2k's start sheet: "These lock when you start"): once the episode runs here, your moves for it close
  // in every game, on the server's lock, with the toast's Undo for a mis-tap. Whenever it runs: a Start before airtime (its clock
  // starts itself at airtime), Carry on, back in from the return bar, a night watched together (the user, 2026-12-09: "I was
  // watching episode 12 via watch along. Why aren't my picks locked at this point"; a Start before airtime and a Carry on locked
  // nothing). Only while a game's window is still open on it (the strip's Lock in may have closed it), and tried once an episode.
  // Then the card reads again: a game you're catching up in has its computer players' lineups from the lock (lock-in/route.ts).
  const watchingNow = phase === "on" && !(clock.since != null && clock.since > now) && (clock.since != null || clock.at > 0);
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
      await loadRef.current(seenNow(), false);
    });
  }, [lockDue, n, lockIn, show.words, show.play, together, seenNow]);
  // Your games as read before airtime have no window open yet: once it runs, they're read again (once), so the lock sees it.
  useEffect(() => {
    if (!watchingNow || lockDue || rereadFor.current === n) return;
    rereadFor.current = n;
    void reread();
  }, [watchingNow, lockDue, n, reread]);

  // ---- where their television is (lib/game/tv-clock.ts; docs/design-round/watch-along-one-spec.md, "The clock") ----
  /** The clock put somewhere, running on if it was (`run`: whether it runs now). On a night's one clock, for everybody. */
  const moveTo = (at: number, known: Spot, { run = null, all = together }: { run?: boolean | null; all?: boolean } = {}) => {
    const t = Date.now(), was = clockRef.current;
    const goes = run ?? (was.since !== null || rested.current);
    const c: Clock = { ...was, at: Math.max(0, Math.min(MAX_RUNTIME_MS, Math.round(at))), since: goes ? t : null };
    rested.current = false;
    clockRef.current = c;
    setNow(t);
    setClock(c);
    setSpot(known);
    setJumps((x) => x + 1);
    setReads((x) => x + 1);
    if (all) forAll("move");
  };
  /** They're here, and this is where: nothing's covered or asked any more. */
  const here1 = (next: Stand = null) => {
    setLeft(null);
    setStand(next);
    setWait(null);
    touch();
  };
  const pause = () => {
    const t = Date.now();
    setNow(t);
    setClock(stopClock(clockRef.current, t));
    if (together) forAll("pause");
  };
  const go = () => {
    const t = Date.now();
    here1();
    setNow(t);
    setClock(runClock(clockRef.current, t));
    if (together) forAll("resume");
  };
  const keepAnswer = (a: Answer) => {
    setAnswer(a);
    writeAnswer(seasonId, a);
  };
  /** Something beat their television: back half a minute, as often as it's tapped. Live, they're that much further behind. */
  const soon = () => {
    const at = clockAt(clockRef.current, Date.now()), was = { spot, answer };
    setWait(null);
    if (mode === "live") {
      const by = Math.min(SOON, at);
      moveTo(at - by, spot);
      if (!together) keepBehind("show", behind + by);
      return setSteps((x) => [...x, { on: -by, was }]);
    }
    // (What Too late? brought closer goes back first: their clock was never what was wrong.)
    const less = laterAgain(spot, Math.max(0, at - hold), runtimeMs, copyMs);
    if (less) {
      setSpot(less);
      return setSteps((x) => [...x, { on: 0, talk: -60_000, was }]);
    }
    const r = tooSoon(how, spot, at);
    if (r.counts) keepAnswer({ ...answer, counts: true });
    moveTo(r.n, r.spot);
    // (Theirs plays every ad and has them in its time: it's where that one would be, which is further on.)
    setSteps((x) => (r.counts ? [{ on: r.n - at, was, says: `Now ${runtimeText(r.n)}` }] : [...x, { on: r.n - at, was }]));
  };
  /** They've been past a break our clock sat through. Tapped again for one that's been told, nothing moves, and it says so. */
  const skip = () => {
    const at = clockAt(clockRef.current, Date.now()), r = skipAds(how, spot, at);
    if (!r) return setSteps((x) => [...x, { on: 0, was: null }]);
    setWait((x) => x ?? at);
    moveTo(r.n, r.spot);
    setSteps((x) => [...x, { on: r.n - at, was: { spot, answer } }]);
  };
  /** None in theirs, and what comes by the airing's clock is held back for it: closer. Null: there's none of that to give, or it's as close as it goes. */
  const closer = () => {
    const at = Math.max(0, clockAt(clockRef.current, Date.now()) - hold), r = tooLate(spot, at, runtimeMs, copyMs);
    if (!r) return;
    setSpot(r);
    setSteps((x) => [...x, { on: 0, talk: broadcastAt(at, runtimeMs, copyMs, r.by) - broadcastAt(at, runtimeMs, copyMs, spot.by), was: { spot, answer } }]);
  };
  // Whose it is that's held: Reddit's, or what a friend says who's on a copy with the ads, or on the airing. Nobody's here, and there's nothing to bring closer.
  const crowd = reddit?.threads.length && !redditOff ? "Reddit" : null;
  const late = mode !== "live" && how.copy === "stream" && (crowd || watchers.list.some((w) => w.aired != null || (w.copy != null && w.copy >= runtimeMs))) ? lateBy(spot, Math.max(0, heldAt - hold), runtimeMs, copyMs) : null;
  const lateMin = Math.max(1, Math.round((late ?? 0) / 60_000)), lateWords = `about ${lateMin > 1 ? `${lateMin} min` : "a minute"} behind you`;
  const canCloser = late !== null && !!tooLate(spot, Math.max(0, heldAt - hold), runtimeMs, copyMs);
  const sizeOf = (x: Step) => x.talk ?? x.on;
  const did = steps.filter((x) => sizeOf(x) && x.was);
  const undo = () => {
    const last = did.at(-1);
    if (!last?.was) return;
    if (last.was.answer !== answer) keepAnswer(last.was.answer);
    setWait(null);
    if (last.talk) setSpot(last.was.spot);
    else moveTo(clockAt(clockRef.current, Date.now()) - last.on, last.was.spot);
    if (mode === "live" && !together) keepBehind("show", Math.max(0, behind + last.on));
    setSteps(did.slice(0, -1));
  };
  /** What the last few taps come to, said: those one way, since the last the other. */
  const moved = ((): Moved | null => {
    if (!steps.length) return null;
    const last = steps.at(-1)!, now = did.at(-1), way = Math.sign(now ? sizeOf(now) : 0);
    const by = did.slice(did.findLastIndex((x) => Math.sign(sizeOf(x)) !== way || !x.talk !== !now?.talk) + 1).reduce((x, y) => x + sizeOf(y), 0);
    if (last.talk) return { way, words: `${crowd ?? "Talk"} comes ${span(Math.abs(by))} ${way > 0 ? "sooner" : "later"}`, under: lateWords };
    return { way, words: last.says ?? (last.on ? `Moved ${way > 0 ? "on" : "back"} ${span(Math.abs(by))}` : "Already moved on") };
  })();
  /** Live, as of now, as far behind as theirs runs. */
  const goLive = (by: number) => {
    setMode("live");
    moveTo(liveAt(airFrom === null ? null : Date.now() - airFrom, by) ?? 0, spotAt(0), { run: true, all: false });
  };
  /** What their television says, as they put it (sheets.tsx YourTv): the number, how they're watching, and how long theirs is. */
  const setTv = (x: Told) => {
    setSheet(null);
    setSteps([]);
    const at = clockAt(clockRef.current, Date.now()), was = mode, { copy: to, typed: len } = x;
    // (On a night's one clock, somebody who's been away and is somewhere else goes on by themselves: everybody else stays where they are.)
    const apart = together && stand === "away";
    if (apart) onYourOwn();
    if (x.said && to !== "live") {
      const lengths = { ...answer.lengths };
      if (len === null) delete lengths[n];
      else lengths[n] = len;
      keepAnswer({ copy: to, lengths, counts: false });
    }
    if (to === "live") {
      keepBehind("show", x.behind);
      // (Done with nothing changed moves nothing.)
      if (was !== "live" || stand === "away" || Math.abs(x.behind - behind) > 1000) goLive(x.behind);
      return here1();
    }
    setMode("stream");
    const next = x.said || was === "live" ? reading(to, len, ep) : how;
    if (x.n === null) {
      const same = carry(at, how, next, ep);
      if (Math.abs(same - at) > 1000) moveTo(same, spotAt(same));
      return;
    }
    const r = next === how ? putAt(how, spot, at, x.n) : { spot: { ...spotAt(x.n), soon: spot.soon }, counts: false };
    if (r.counts) keepAnswer({ ...answer, counts: true });
    // Asleep, their television has to be put there. Over too soon, it's still going, and that's what it says.
    const put = stand === "away" && x.n < next.end;
    here1(put ? "put" : stand === "put" ? "put" : null);
    moveTo(x.n, r.spot, { run: put || stand === "put" ? false : ended ? true : null, all: together && !apart });
  };
  /** A night's one clock left for your own: back where you were is nobody else's. */
  const onYourOwn = () => {
    const s = tgRef.current;
    if (couchId && s?.you) togetherApi.leave(seasonId, couchId, n, s.id);
    tgRef.current = null;
    setTg(null);
    setPlanId(null);
  };
  /** Where they were: the clock waits there till their television does. */
  const backTo = () => {
    const at = left?.at ?? clockPos;
    if (together) onYourOwn();
    here1("put");
    moveTo(at, spotAt(at), { run: false, all: false });
  };
  /** They saw it all the while: on, where the clock's got to. */
  const stayed = () => {
    here1();
    if (mode === "live" && !together) return goLive(usualBehind("show"));
    setReads((x) => x + 1);
  };
  /** They've seen all of it: the clock's at its end, and its results are behind the one button there. */
  const [cutShort, setCutShort] = useState<{ at: number; spot: Spot } | null>(null);
  const sawAll = () => {
    const at = heldNow(Date.now());
    setCutShort({ at, spot });
    if (together) onYourOwn();
    here1();
    moveTo(Math.max(end, cutAt), spotAt(end), { run: true, all: false });
  };
  /** It isn't over: back where they were as they said it was; else what their television says. */
  const notOver = () => {
    if (!cutShort) return setSheet("time");
    setCutShort(null);
    moveTo(cutShort.at, cutShort.spot, { run: false });
  };

  // The start, together: "3, 2, 1" for everyone in it; joining them where it is; or from the start on your own.
  const startTogether = async (how: "start" | "join" | "own") => {
    if (how === "own") {
      onYourOwn();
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
      phaseRef.current = "on";
      setPhase("on");
      forAll("start", { at: 0, running: true });
      return;
    }
    const t = Date.now();
    const c = adoptClock(null, s, t);
    clockRef.current = c;
    setNow(t);
    setClock(c);
    phaseRef.current = "on";
    setPhase("on");
    setReads((x) => x + 1);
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
      const r = await showCallsApi.read(seasonId, couchId, n, seenNow(), shutPolls(seasonId, n));
      if (onCouch.current !== couchId) return;
      setCalls(r);
      callsNext.current = r.next ?? null;
      nightRearm.current();
    } catch {
      // A show with no rulebook yet, or a moment out of reach: no calls this time.
    }
    lastCalls.current = Date.now();
  }, [seasonId, couchId, n, seenNow]);
  useEffect(() => {
    loadCallsRef.current = loadCalls;
  });
  useEffect(() => {
    if (!makeAsked || makeDone.current || phase !== "on" || !sc) return;
    makeDone.current = true;
    setMakeOpen(true);
  }, [makeAsked, phase, sc, setMakeOpen]);
  useEffect(() => {
    if (phase === "on" && !covered) void loadCalls();
  }, [phase, loadCalls, covered]);
  useEffect(() => {
    if (phase !== "on" || nightMode || covered) return;
    const t = setInterval(() => document.visibilityState === "visible" && void loadCalls(), 8000);
    return () => clearInterval(t);
  }, [phase, loadCalls, nightMode, covered]);

  // Live nights (step 4a): one tick of the night's ask. The room's version (with the heartbeat every 20 s and who's on every 30 s);
  // moved, everything read again (the reactions and results, the calls, the badge); else a read whose next moment has come (your
  // clock reaching something already said, a call's moments, a call's Undo passing) or that's a minute old while the clock runs.
  // A ticket to renew (401) or an ask that didn't get through: the night read again. Off (404): back to the polls.
  const nightTick = async (session: string | null, runs: boolean, readWatch: () => Promise<void>) => {
    const nt = nightRef.current;
    if (!nt) return;
    const wall = Date.now();
    const at = seenNow();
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
    if (!nightMode || phase !== "on" || together || covered) return;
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
        if (document.visibilityState === "visible") await nightTickRef.current(null, runs, () => loadRef.current(seenNow(), false));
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
  }, [nightMode, phase, together, clock.since, me, seenNow, covered]);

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
    await load(seenNow(), false);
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
  // Who can join you (ui/here.tsx): your friends, by the switch, which also lets them into a show you keep to yourself or haven't on your shows. On a night of the
  // couch's they're all asked, and there's none.
  const home = useHome().data;
  const turnDoor = useEpisodeSwitch(seasonId, n, { name: show.header?.show.name ?? "this show", following: show.following, watchingPrivately: show.watchingPrivately });
  const door = together ? null : couchDoor({ couch: show.couch, many: (home?.couches.length ?? 0) > 1, me, told: home?.user.shareWhere !== false, just, kept: show.watchingPrivately || !show.following, turn: turnDoor });
  /** What you say goes to nobody else here. */
  const toYourself = !couchId || show.watchingPrivately || !show.following;
  // Who else is on it, each where their clock has got to since it was read. Together, the people in it are with you (they're on its clock).
  const inIt = new Set((tg?.people ?? []).map((p) => p.userId));
  const others = phase === "start" || !couchId ? [] : watchers.list.filter((w) => !together || !inIt.has(w.userId)).map((w) => ({ ...w, pos: watcherAt(w, Math.max(0, now - watchers.at)), ...airedNow(w, now - watchers.at) }));
  // How far apart goes by the airing, between two kinds of copy; the minute anybody's said to be at is the one your own television says there.
  const yours: Where = { at: clockPos, slot: runtimeMs, copy: mode === "live" ? null : copySaid, aired: mode === "live" ? clockPos : null, show: mode === "live" || together ? null : shownBy(how, spot, clockPos, ep) };
  const beside = (w: { userId: string; name: string }, at: number | null, state: Beside["state"]): Beside => ({ id: w.userId, name: w.name, at, ahead: at === null ? 0 : at - clockPos, state });
  const here: Beside[] = [
    ...(tg?.people ?? []).filter((p) => p.here && p.userId !== me).map((p) => beside(p, clockPos, "on")),
    ...others.map((o) => beside(o, nearFor({ at: o.pos, copy: o.copy, aired: o.aired, show: o.show }, yours), o.running || o.ad ? "on" : "paused")),
    ...(phase === "start" || !couchId ? [] : [...watchers.gone.map((g) => beside(g, g.pausedAt, g.pausedAt != null ? "paused" : "lost")), ...watchers.away.map((w) => beside(w, w.at, "away"))]),
  ];
  const nightIn = (night?.in ?? []).filter((p) => p.userId !== me).map((p) => p.name);
  // (No signal: who's here isn't known, so that's what's said in their place. Between those two times, by where your clock was then.)
  const signal = useSignalLine((from, to) => {
    if (clock.since === null) return 0;
    const [a, z] = [from, to].map((t) => clockPos - (steady() - t));
    return (calls?.calls ?? []).filter((v) => !v.yours && !v.maker.you && v.madeAtMs > a && v.closesAtMs < z).length;
  });
  // Together: who stopped it for everybody, where that wasn't you.
  const stopped = together && paused && tg?.change && (tg.change.what === "pause" || tg.change.what === "ad") && tg.change.by && tg.change.userId !== me ? tg.change.by : null;
  const shown = results.filter((r) => r.at <= pos);
  // The episode's stages from its rulebook (W4): the pill opens them; its "next:" names the first you've seen nothing in.
  const stages = sc ? stagesOf(sc) : [];
  const upNext = stages.length ? nextStage(stages, shown) : null;

  // ---- the night's polls (night-polls.tsx; docs/PLAN-show-nights.md) ----
  // They come with the calls' read. When each is due is this phone's to know: on live television by how long it's been on, which is what your clock is then; else by your own.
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
    through: through({ at: heldAt, slotMs: runtimeMs, airing: mode === "live" ? heldAt : null, copyMs: copySaid, whole: withAds === false }),
    slotMs: runtimeMs,
    playing: phase === "on" && !counting && (running || ended) && !left,
    // (Where how long theirs is is only our guess, a few minutes past it: how it came out isn't asked about while it may still be on.)
    over: ended && (copySaid !== null || clockPos >= end + GUESS_OUT_MS),
    // A friend's call goes first, while it's coming down.
    quiet: talkPanel || emojiUp || makeOpen || stagesOpen || !!stageOpen || !!scoreOpen || !!sheet || who || !!landed || sp.looking || (calls?.calls ?? []).some((v) => !v.maker.you && !v.yours && v.openness === "open" && pos - v.madeAtMs < 30_000),
    here: here.filter((h) => h.state === "on" && Math.abs(h.ahead) < 120_000).map((h) => ({ id: h.id, name: h.name })),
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
  // As it ends, what's asked about how it came out is due: read then, and what the others say to it twice more in the first minute.
  useEffect(() => {
    if (!ended) return;
    const ts = [0, 20_000, 60_000].map((ms) => setTimeout(() => document.visibilityState === "visible" && void loadCallsRef.current(), ms));
    return () => ts.forEach(clearTimeout);
  }, [ended]);

  // ---- the chat (W1) ----
  // One timeline in the episode's time, oldest first, newest by the bar, nothing past your moment: what the couch said (yours on
  // the right), Reddit's episode thread as it's paced in, tonight's results as dividers, and each call where it was made.
  const upTo = pos + 1000;
  type Moment = { at: number; line: Line } | { at: number; result: LiveSeen } | { at: number; call: CallView } | { at: number; covered: LiveSeen } | { at: number; poll: { key: string; node: React.ReactNode } };
  // Covered until you say (W5; the user, 2026-12-04, round 5: whoever timed it): the earliest covered result that has reached you
  // is a line in the chat at its moment, and everything after it but your own waits behind one line until you've seen it.
  const coverAt = sc ? heldFrom(shown, pos) : null;
  const firstCovered = coverAt == null ? null : (shown.find((r) => r.covered && r.at === coverAt) ?? null);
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
  const talk = coverAt == null ? allTalk : allTalk.filter((t) => t.at < coverAt || yoursToSay(t));
  const redditText = useRedditText();
  // Hide names (Settings): the season's cast (everyone it's had, read with the thread) covered in Reddit's comments.
  const nameCover = useNameCover(reddit?.names ?? thread.opened?.names ?? []);
  // Reddit's episode thread, each comment a minute after its moment and never past yours (ui/reddit-pacer.ts).
  const airAt = reddit?.airAt ?? 0;
  /** How far into the airing that is, by what's surely gone by on their copy; less than nothing while they wait for it to begin. */
  const momentAt = (wall: number) => {
    const at = Math.min(waitedAt(clockRef.current, wall), heldTo ?? Infinity);
    return at < 0 ? at : broadcastAt(Math.max(0, at - hold), runtimeMs, copyMs, adsBy);
  };
  const came = useRedditPacer({
    pool: !reddit || reddit.airAt == null || redditOff || phase !== "on" ? NO_COMMENTS : reddit.comments,
    live: false,
    held: paused || !!left,
    moment: (_, wall) => (redditLive && airFrom === null ? wall : airAt + momentAt(wall)),
    // (Waiting for it to start, there's nothing anybody could be ahead of.)
    delay: preAir ? 0 : REDDIT_DELAY,
    catchUp: REDDIT_CATCH_UP,
  });
  const placeOf = usePlace(airAt, runtimeMs, copyMs, hold, adsBy);
  // How far of it has reached you: a minute short of your moment, those that came before you went back too.
  // (And all that was said before it began: that waits for nothing.)
  const redditTo = Math.min(upTo, Math.max(0, placeOf(airAt + broadcastAt(Math.max(0, heldAt - hold), runtimeMs, copyMs, adsBy) - REDDIT_DELAY) + 1000));
  const redditEnd = coverAt == null ? redditTo : Math.min(coverAt, redditTo);
  const reached = useRedditTalk({ came, before: redditOff ? null : thread.opened, placeOf, end: redditEnd, off: silenced, threads: [...(reddit?.threads ?? []), ...(thread.opened?.before ?? [])].map((t) => t.id) });
  // (Less whatever they've taken down.)
  const redditSaid = fromLobby.hidden.size ? reached.said.filter((c) => !fromLobby.hidden.has(c.id)) : reached.said;
  // Something about the episode has been shown here: somebody else's result, or their word or Reddit's from inside it. (What Reddit says before it's on is about nothing in it.)
  if (!told && phase === "on" && (shown.some((r) => !r.mine) || lines.some((l) => !l.mine && l.runtimeMs <= upTo && l.runtimeMs > 0) || redditSaid.some((c) => c.place > 60_000))) setTold(true);
  const heldCount = coverAt == null ? 0 : allTalk.length - talk.length + (redditOff ? 0 : reached.count(coverAt, redditTo).n);
  // What stands here is kept for the next time in.
  useKeepTalk(redditPlace, redditAdded.ids, reddit, thread.opened?.before, redditSaid, phase === "on" && !redditOff && thread.answered);
  // None yet, from the episode itself: when the first is, if it's known (a minute after it was said, as each is).
  const redditFirst = firstOf({ next: thread.opened?.next ?? [], pool: reddit?.comments ?? NO_COMMENTS, begins: airAt, off: silenced });
  const firstPlace = redditFirst == null ? null : placeOf(redditFirst + REDDIT_DELAY);
  const redditWait = !thread.answered || thread.coming || thread.filling || thread.failed || !reddit?.threads.length || redditSaid.some((c) => c.at >= airAt) ? undefined : firstPlace != null && firstPlace > pos ? `at ${runtimeText(firstPlace)}` : redditSaid.length ? undefined : null;
  // Opened, or your moment jumped: the thread for where you are now. (Your own clock, how far into the airing; live, the thread's own time.)
  const momentRef = useRef<(wall: number) => number>(() => 0);
  useEffect(() => {
    momentRef.current = (wall) => (!redditLive ? momentAt(wall) : airFrom === null ? wall : airFrom + momentAt(wall));
  });
  const airAtRef = useRef(reddit?.airAt);
  useEffect(() => {
    airAtRef.current = reddit?.airAt;
  });
  const marking = phase === "on" && !redditOff && !covered;
  useEffect(() => {
    if (!marking) return;
    let last: Stood | null = null;
    const tick = () => {
      const wall = Date.now();
      const moment = momentRef.current(wall);
      if (cameIn(last, { moment, wall })) {
        const cut = moment - REDDIT_DELAY;
        // (Live, and only just on or not yet: everything from before it, up to now.)
        const all = Math.min(wall, airAtRef.current ?? 0);
        setMark(redditLive ? { upto: Math.max(Math.floor(all / 60_000) * 60_000, Math.min(wall, Math.ceil(cut / 60_000) * 60_000)), live: wall - moment <= LAG_LIVE } : { into: intoFor(moment, REDDIT_DELAY) });
      }
      last = { moment, wall };
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [marking, redditLive]);
  // Where it starts, under what people said before it (1200).
  const begins: TalkLine | null = !counting && redditSaid.length > 0 && redditSaid[0].place < 0 ? { key: "begins", place: 0, when: "", fresh: false, node: <Begins>{epTitle(show.words, n)} starts</Begins> } : null;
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
            cast={{ results: shown, onOpen: (name: string) => drill.open({ kind: "cast", name }), seasonId, couchId, at: runtimeText(Math.min(heldAt, end)) }}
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
    const when = runtimeText(Math.min(t.at, end));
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
  const openDeal = () => {
    setMakeOpen(false);
    openSip({
      place: sipPlace,
      name: showName,
      when: epTitle(show.words, n),
      on: { seasonId, art: header.show.backdropUrl || header.show.artUrl, name: showName },
    });
  };

  // ---- where you are, at the top (watch/parts.tsx) ----
  const seen1 = useSeenAlready(show, n, () => (finish(), onClose()));
  // Whether its results are there to be told, in the games this person plays.
  const resultsWait = show.plays && !(info?.you.seen ?? (show.seenThrough ?? 0) >= n) && (show.episodes?.reveal?.episode === n || paceReveal(show)?.n === n);
  /** Done with it: on to the results, where there are any, and out of it. */
  const results1 = () => {
    if (lobby) return finish();
    if (seen1.one) return seen1.one();
    finish();
    onClose();
  };
  const afterWatching = useAfterWatching();
  const rate = () => {
    // A show you only watch: watching it along to the end and reacting is seeing it (where you are moves to it).
    const unseen = !(info?.you.seen ?? (show.seenThrough ?? 0) >= n);
    void (unseen ? watching.follow(seasonId, { seenThrough: n }).then(afterWatching) : Promise.resolve()).then(
      () => openGif({ seasonId, couchId, episode: n, label, solo: show.solo, goes: gifGoes(show), just: unseen }),
      (e: Error) => toast.quiet(e.message)
    );
  };
  const named = epName(show.words, n), Named = epTitle(show.words, n);
  const title = <b data-watch-title className="type-caption block whitespace-nowrap text-num">{Named}</b>;
  const by = lobby && !signal ? fromLobby.by : <WithLine here={lobby ? [] : here} door={door} coming={together && nightIn.length ? `${namesLine(nightIn)} ${nightIn.length === 1 ? "is" : "are"} in` : null} signal={signal} />;
  const onAir = airFrom !== null && !dayOnly(airFrom) && now >= airFrom && now - airFrom < runtimeMs;
  const nowWords = clockPos >= end ? null : mode === "live" && !together ? "Go to live" : `I’m at ${runtimeText(clockPos)}`;
  const mistake = !told && !together && !lobby ? <Mistake onTake={() => unstart()} /> : null;
  const tvSheet =
    sheet === "time" ? (
      <YourTv
        n={Math.min(clockPos, end)}
        e={ep}
        copy={copy}
        typed={typed}
        counts={answer.counts}
        behind={mode === "live" ? behind : usualBehind("show")}
        left={left?.at ?? null}
        airing={!together && (mode === "live" || onAir)}
        fixed={together && mode === "live"}
        foot={mistake}
        onDone={setTv}
        onClose={() => setSheet(null)}
      />
    ) : null;
  const clockAttrs = { "data-watch-clock": Math.floor(clockPos / 1000), ...(counting ? { "data-watch-countdown": Math.ceil((clock.since! - now) / 1000) } : {}) };

  if (covered)
    return (
      <Layer>
        <div data-watch-head className="absolute inset-0">
          <Away title={title} by={by} at={runtimeText(left?.at ?? clockPos)} now={nowWords} unit={named} onBack={backTo} onNow={stayed} onAll={sawAll} onOther={() => setSheet("time")} onLeave={close} />
        </div>
        {tvSheet}
      </Layer>
    );
  return (
    <Layer>
      <div data-watch-head {...(phase === "on" ? clockAttrs : {})} data-wake-lock={held || undefined} data-stand={stand ?? undefined} className="relative z-[16] flex-none bg-background">
        {ended && stand !== "gone" ? (
          <Ended title={`${Named} ended`} by={by} results={lobby ? "Back to the lobby" : resultsWait ? "See the results" : "Finish"} over="Not over yet?" onResults={results1} onOver={notOver} onLeave={close} />
        ) : paused && phase === "on" ? (
          <Stopped title={Named} by={by} time={runtimeText(clockPos)} word={stand === "put" ? "Put your TV at" : stopped ? `${stopped} paused` : "Paused"} onSet={stand === "put" ? undefined : () => setSheet("time")} onGo={go} onLeave={close} onDone={sawAll} done={stand === "put" ? null : `finish ${named}`} />
        ) : (
          <Head
            title={title}
            by={by}
            time={preAir ? (daysOff ? "" : outWords) : counting ? String(Math.ceil((clock.since! - now) / 1000)) : mode === "live" ? `${Math.floor(clockPos / 60_000)} min in` : runtimeText(clockPos)}
            over={mode === "live" && !counting ? <b data-live-plate className="wl-down bg-live">Live</b> : null}
            far={phase === "on" && !counting ? Math.min(1, clockPos / end) : null}
            marks={shown.filter((r) => !r.covered).map((r) => Math.min(1, r.at / end))}
            ground={colourField(showColour, "rest")}
            onWho={!lobby && (here.length || door || nightIn.length) ? () => setWho(true) : null}
            onTime={phase === "on" && !counting ? () => setSheet("time") : null}
            onPause={phase === "on" && !counting ? pause : null}
            onLeave={close}
            jumps={jumps}
          />
        )}
        {ended && !lobby && !(show.plays && !(info?.you.seen ?? (show.seenThrough ?? 0) >= n)) && (
          <button type="button" data-watch-gif onClick={rate} className={`nd-press mx-3 mt-2.5 flex h-14 w-[calc(100%-24px)] items-center gap-3 rounded-[4px] bg-plate px-3.5 text-left text-plate-foreground ${RING}`}>
            <b className="type-caption min-w-0 flex-1 text-num">How was it?</b>
            <span className="flex items-center gap-2 text-row font-bold"><ImageIcon className="size-5" aria-hidden />Pick a GIF</span>
          </button>
        )}
      </div>
      {together && phase === "on" && flash && !paused && (
        <p data-watch-together-bar="said" className="mx-3 mt-2 flex min-h-11 flex-none items-center gap-2 rounded-[3px] bg-plate px-3 py-1.5 text-row font-bold text-plate-foreground">
          <Users className="size-4 flex-none" aria-hidden />
          {flash.line}
        </p>
      )}
      {/* The night's polls come down from under the bar, over the overview and the talk's oldest lines, and nothing under them moves. */}
      {overviewOn && stand !== "gone" && nightAsks.card && <div className="relative z-[15] h-0">{nightAsks.card}</div>}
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
            {/* (A day off and more, it's the day that says when: nobody counts eighty hours.) */}
            {daysOff ? (
              <>
                <span className="text-row text-muted-foreground">{words.ep(n)} airs</span>
                <b data-airs className="type-title whitespace-nowrap text-headline-card leading-none">{comingTime(outAt, now)}</b>
              </>
            ) : (
              <>
                {/* eslint-disable-next-line design-system/no-hand-typed-size -- a clock read from across the room while it counts down */}
                <span className="type-num text-[88px] leading-[.9]">{runtimeText(Math.max(0, outAt - now))}</span>
                <span className="text-row text-muted-foreground">until {words.ep(n)} airs</span>
              </>
            )}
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
          {running && !counting && !ended && !typing && stand !== "gone" && (
            <Late
              lines={late !== null ? [`${crowd ?? "Talk"} is about ${lateMin > 1 ? `${lateMin} min` : "a minute"}`, "behind you, on purpose"] : null}
              words={mode === "live" && behind >= 15_000 ? `${span(behind)} behind live, like your TV` : how.pace < 1 || how.hold ? "Talk is late, on purpose" : null}
              moved={moved}
              onSoon={soon}
              onUndo={did.length ? undo : null}
              onSet={() => setSheet("time")}
              skip={how.skips && !together ? { words: "Skipped ads", onTap: skip } : canCloser || (moved?.under && moved.way > 0) ? { words: "Too late?", closer: true, spent: !canCloser, onTap: closer } : null}
            />
          )}
          <TakeDown.Provider value={fromLobby.down}>
          <Talk
            pane={talkPane}
            list={talkList}
            text={redditText}
            cover={nameCover}
            here={pos}
            still={paused || !!left}
            attrs={{ "data-watch-chat": true }}
            onPanel={setTalkPanel}
            over={
              <CallPlate meId={me ?? "you"}
                // (Never one the talk's holding behind something covered.)
                calls={talk.flatMap((t) => ("call" in t ? [t.call] : []))}
                sc={sc}
                at={pos}
                quiet={talkPanel || emojiUp || makeOpen || stagesOpen || !!stageOpen || !!scoreOpen || !!sheet || who || !!landed || sp.looking}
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
              momentOf: (place) => airAt + (place < 0 ? place : broadcastAt(Math.max(0, place - hold), runtimeMs, copyMs, adsBy)),
              placeOf,
              read: (win) => readReddit({ season: seasonId, n }, redditAdded.ids, win).then((cs) => cs.filter((c) => !fromLobby.hidden.has(c.id))),
            }}
            finder={lobby ? null : {
              subs: reddit?.subs ?? [],
              at: reddit?.airAt ?? null,
              couch: !!couchId,
              behind: !redditLive,
              look: (ask) => redditAdded.look(ask, redditLive ? null : airAt + broadcastAt(Math.max(0, heldAt - hold), runtimeMs, copyMs, adsBy)),
              add: (t) => redditAdded.add(t.url),
            }}
            left={null}
            empty={
              (
                <li data-watch-chat-empty className="pb-1 text-detail leading-snug text-muted-foreground">
                  {words.as(lobby ? (redditOff ? "Everybody’s comments land here, each at its moment." : "No comments found for this episode.") : toYourself && theirs ? "What you say here stays yours." : couchId ? "What your friends say shows here as the episode reaches you." : "Say something: it's kept at its moment in the episode.")}
                </li>
              )
            }
          />
          </TakeDown.Provider>
          {stand === "gone" && left && <Gone at={runtimeText(left.at)} now={nowWords ?? "I saw it end"} onBack={backTo} onNow={() => (nowWords ? stayed() : sawAll())} />}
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
        className="relative z-20 flex flex-none items-center gap-2 border-t border-border bg-background px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 [[data-behind]+&]:border-t-0"
      >
        {sc && !counted ? null : sc || preAir ? (
          <ScorePill
            sc={sc}
            results={shown}
            next={stages.length ? (upNext?.name ?? null) : undefined}
            expanded={stages.length ? stagesOpen : undefined}
            opensAt={preAir ? outWords : null}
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
          text={scoreWords}
          onText={setScoreWords}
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
        top={<SipRow onOpen={openDeal} />}
        onEvery={() => {
          setMakeOpen(false);
          openStartGame({ seasonId, couchId, length: "next" });
        }}
      />

      {phase === "start" && !startsItself &&
        (together ? (
          <TogetherStart show={show} episode={n} night={night} tg={tg} me={me} onStart={startTogether} onClose={close} />
        ) : (
          <StartPanel plain={!!lobby} show={show} episode={n} e={ep} sized={sized} own={own} typed={typed} ask={withAds !== false && header.release !== "binge"} onAnswer={(x) => keepAnswer(x)} answer={answer} copy={copySaid} slotMs={runtimeMs} door={door} signal={signal} onWho={door ? () => setWho(true) : null} onStart={start} onClose={close} />
        ))}
      {/* A game with no team of yours yet: asked for once, before the episode that would go by without one. */}
      {phase === "start" && !lobby && <TeamFirst show={show} n={n} />}
      {phase === "end" && lobby && fromLobby.over}
      {seen1.node}
      {drill.sheets}
      <GifSheet
        open={sheet === "gif"}
        subtitle={toYourself ? `At ${runtimeText(Math.min(clockPos, end))} · only you see it` : `At ${runtimeText(Math.min(clockPos, end))} · the couch sees it when they reach this moment`}
        onOpenChange={(o) => !o && setSheet(null)}
        onPick={(g) => {
          setSheet(null);
          say("gif", { gif: g });
        }}
      />
      {tvSheet}
      {who && (
        <WithYou
          at={phase === "start" ? null : Math.min(clockPos, end)}
          on={named}
          here={here}
          door={door}
          onGo={together || phase === "start" ? null : (w) => {
            setWho(false);
            here1("put");
            moveTo(w.at!, spotAt(w.at!), { run: false });
          }}
          onClose={() => setWho(false)}
        />
      )}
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

/** One of your games, before you start: what's in for this episode, or the way to put it in. */
interface Cell {
  id: string;
  name: string;
  faces?: LiveLock["faces"];
  text?: string;
  /** Not in yet: what its tap says. */
  unset?: string;
}
const NOW_WORDS: Record<string, string> = { bets: "Bet now", answers: "Answer now", calls: "Call it now" };
const IN_WORDS: Record<string, string> = { bets: "Your bets are in", answers: "Your answers are in", calls: "Your calls are in" };

/**
 * Before you start (docs/design-round/watch-along-one-spec.md, "Before, and after"): your picks for it, each a tap from its game and the ones not in yet first; whether there are ads in it; and go. It fits a phone with ten games: on a smaller one
 * what's over the buttons slides, and the ways in stay. What comes a moment late has its place from the first paint, so nothing moves under a thumb (BACKLOG 859).
 */
function StartPanel({ plain = false, show, episode: n, e, sized, own, typed, answer, ask, onAnswer, copy: copySaid, slotMs, door, signal, onWho, onStart, onClose }: {
  /** From a lobby: only its ways to start. */
  plain?: boolean;
  show: ShowData;
  episode: number;
  e: Length;
  sized: boolean;
  own: Exclude<Copy, "live">;
  typed: number | null;
  answer: Answer;
  /** Whether there could be ads in it at all. */
  ask: boolean;
  onAnswer: (a: Answer) => void;
  /** What's known of your copy, and how long the airing was (two-copies.ts). */
  copy: number | null;
  slotMs: number;
  door: ReturnType<typeof couchDoor>;
  signal: string | null;
  onWho: (() => void) | null;
  onStart: (m: Mode, at: number, o?: { since?: number | null; put?: boolean }) => void;
  onClose: () => void;
}) {
  const header = show.header!;
  const card = useWatchCard(header.seasonId, show.couch?.id ?? null, true, true);
  const c = card.data?.episode === n ? card.data : null;
  const airAt = c?.airAt ? Date.parse(c.airAt) : null;
  const now = useNow(airAt != null);
  const soon = airAt != null && airAt > now;
  // Who's on it now (read as it opened), each where their clock has got to since.
  const onIt = (card.data?.now ?? []).filter((w) => w.episode === n).map((w) => ({ ...w, at: watcherAt(w, Math.max(0, now - card.dataUpdatedAt)), ...airedNow(w, now - card.dataUpdatedAt) }));
  const onAir = c?.status === "live" && airAt != null && !soon && !dayOnly(airAt);
  // On now, they're most likely watching it live; said otherwise, it's a copy of it.
  const [picked, setPicked] = useState<Copy | null>(null);
  const copy: Copy = picked ?? (onAir ? "live" : own);
  const live = onAir && copy === "live";
  // Round 2k: what locks when you start (your games with a move for this episode, and what you've set). Only when starting locks something (the user, 2026-12-02: locked already, "it doesn't need to be shown"): start()'s own test.
  const locking = windowEpisode(show) === n || catchingUpOn(show, n);
  const [locks, setLocks] = useState<LiveLock[] | null>(null);
  useEffect(() => {
    if (!locking) return;
    let on = true;
    scoreApi.locks(header.seasonId, show.couch?.id ?? null, n).then((r) => on && setLocks(r.locks), () => on && setLocks([]));
    return () => {
      on = false;
    };
  }, [locking, header.seasonId, show.couch?.id, n]);
  // At your own pace a move not made for it (bets, answers, a pick), said here too: this is the last screen before the episode, and the way in on Tonight is right beside it.
  const paceOn = paceReveal(show);
  const paced = paceOn?.n === n ? paceOn.games.filter((g) => !g.pace?.team && !g.pace?.draft && !(locking && locks?.some((l) => l.leagueId === g.leagueId))) : [];
  // Three people for $100, with a place empty: it's filled for them once they start, so this is the last it's theirs to pick.
  const empty = show.moves.flatMap((m): Cell[] => {
    const g = m.kind === "pickup" && m.episode === n ? show.play?.find((x) => x.leagueId === m.leagueId && x.cap && !x.archived) : undefined;
    return g ? [{ id: g.leagueId, name: g.name, unset: !m.first ? "Pick someone new" : g.cap?.turn?.team.length ? `Pick ${g.cap.turn.owed} more` : "Pick now" }] : [];
  });
  const empties = new Set(empty.map((x) => x.id));
  // No team yet in a game of yours: asked for as this opened (TeamFirst), so only a way back to it here.
  const cells: Cell[] = plain
    ? []
    : [
        ...empty,
        ...teamlessFor(show, n).map((g): Cell => ({ id: g.leagueId, name: g.name, unset: g.pace?.team ? "Pick a team" : "See it" })),
        ...paced.filter((g) => !empties.has(g.leagueId)).map((g): Cell => (movedIn(g) ? { id: g.leagueId, name: g.name, text: IN_WORDS[moveWordOf(g) ?? ""] ?? "You’re in" } : { id: g.leagueId, name: g.name, unset: NOW_WORDS[moveWordOf(g) ?? ""] ?? "Pick now" })),
        ...(locking ? (locks ?? []) : []).filter((l) => !empties.has(l.leagueId)).map((l): Cell => (l.faces?.length ? { id: l.leagueId, name: l.name, faces: l.faces } : { id: l.leagueId, name: l.name, unset: "Pick now" })),
      ].sort((a, b) => Number(!!b.unset) - Number(!!a.unset));
  const waits = locking && !locks && !plain;
  const places = waits ? (show.play ?? []).filter((g) => !g.archived && !g.stageOf).length : cells.length;
  const rows = Math.ceil(places / 2);
  // Joining somebody is going to where they are on your own copy, which is another minute of it where theirs has the ads and yours hasn't.
  const ahead = live ? null : (onIt.map((w) => ({ ...w, at: joinAt(w, { at: 0, copy: copySaid, slot: slotMs }) })).filter((w) => w.at > 5000).sort((a, b) => b.at - a.at)[0] ?? null);
  // Seen it already, or here by mistake: said as plainly as Start. (Nothing on this screen writes: the X leaves it all as it was.)
  const seen = useSeenAlready(show, n, onClose);
  // Part way through: where they are is asked first, and nothing's started (or locked) till they've said it.
  const [part, setPart] = useState(false);
  // Out that day, and nobody has said when: there's no moment to start with the TV at.
  const noHour = soon && airAt != null && dayOnly(airAt);
  const usual = usualBehind("show");
  const go = () => (soon && airAt != null ? onStart("live", 0, { since: airAt + usual }) : live ? onStart("live", liveAt(Date.now() - airAt!, usual) ?? 0) : onStart("stream", 0));
  // Until the episode's own read is in, which way in fits isn't known (still to air, on now, aired): a wordless place, never a guess
  // that changes when it comes (the slow filmstrip's finding: "Start from 0:00" then "Start at 8:00 PM").
  // The same for an answer kept from before it went on air: it says "aired" for the moment until it's read again.
  const turned = airAt != null && !soon && c?.status !== "live" && now - airAt < 6 * 3600_000 && !card.isFetchedAfterMount && card.fetchStatus === "fetching";
  const known = (card.data !== undefined && !turned) || card.isError;
  const art = header.show.backdropUrl || header.show.artUrl;
  const colour = useShowColour(header.seasonId, art);
  const keep = (to: Exclude<Copy, "live">, ms: number | null) => {
    const lengths = { ...answer.lengths };
    if (ms === null) delete lengths[n];
    else lengths[n] = ms;
    onAnswer({ copy: to, lengths, counts: false });
  };
  const small = `nd-press h-12 min-w-0 rounded-[3px] bg-card px-2 text-row font-bold ${RING}`;
  const who = (
    <>
      <b className="type-title block whitespace-nowrap text-headline-card leading-none">{epTitle(show.words, n)}</b>
      {!plain && <With who={signal ? [] : onIt.length ? onIt.map((w) => ({ id: w.userId, name: w.name })) : door?.on ? door.who.slice(0, 3) : []} words={signal ? [signal] : onIt.length ? [`${namesLine(onIt.map((w) => w.name))} ${onIt.length === 1 ? "is" : "are"} watching`, "Watching now"] : [!door ? "Just you" : door.on ? JOIN : ALONE]} />}
    </>
  );
  return (
    <div data-watch-start="start" className="absolute inset-0 z-[17] flex flex-col overflow-hidden bg-background text-foreground">
      <div data-start-over className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]">
        {/* (Nothing of theirs to put here, and the show has the room.) */}
        <div className={`relative flex flex-none flex-col ${places ? "" : "min-h-[200px] flex-1"}`}>
          {!places && <Backdrop art={art} colour={colour} />}
          <div className="relative flex h-[76px] flex-none items-center gap-3 px-3">
            <button type="button" aria-label="Close" onClick={onClose} className={`nd-press grid size-11 flex-none place-items-center rounded-full bg-card ${RING}`}>
              <X className="size-5" aria-hidden />
            </button>
            {onWho ? (
              <button type="button" data-who onClick={onWho} className={`nd-press min-w-0 flex-1 rounded-[3px] text-left ${RING}`}>{who}</button>
            ) : (
              <span className="min-w-0 flex-1">{who}</span>
            )}
          </div>
        </div>
        {places > 0 && (
          <>
            <b className="flex-none px-3 pb-2 pt-1 text-row font-bold">Your picks lock when you start</b>
            <div data-start-locks style={{ maxHeight: rows * 75 - 1, minHeight: rows * 54 - 1 }} className="mx-3 grid flex-1 auto-rows-fr grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
              {waits ? Array.from({ length: places }, (_, i) => <span key={i} aria-busy className="min-h-[53px] bg-card last:odd:col-span-2" />) : cells.map((x) => (
                <a key={x.id} href={paths.gamePage(header.seasonId, x.id)} data-lock={x.name} {...(x.unset ? { "data-lock-unset": "" } : {})} className={`nd-press flex min-h-[53px] min-w-0 flex-col justify-center bg-card pl-3 pr-2 text-left last:odd:col-span-2 ${RING}`}>
                  <b className={`block text-body-small font-bold leading-tight ${x.unset ? "" : "text-muted-foreground"}`}><FitLine sizes={[14, 13, 12, 11]}>{x.name}</FitLine></b>
                  <span className="mt-1 flex h-6 items-center gap-1 text-row font-semibold">
                    {x.unset ? (
                      <><i aria-hidden className="size-2 flex-none rounded-full bg-foreground" /><b className="ml-0.5 whitespace-nowrap font-bold">{x.unset}</b><ChevronRight className="size-4 flex-none" aria-hidden /></>
                    ) : x.faces ? (
                      <>
                        {x.faces.slice(0, x.faces.length > 5 ? 4 : 5).map((f) => <Face key={f.name} src={f.photo} name={f.name} className="size-6 flex-none rounded-[2px]" />)}
                        {x.faces.length > 5 && <b className="type-num ml-0.5 text-num-row text-muted-foreground">+{x.faces.length - 4}</b>}
                      </>
                    ) : <span className="whitespace-nowrap text-body-small">{x.text}</span>}
                  </span>
                </a>
              ))}
            </div>
          </>
        )}
        {/* (At the foot of what there is, over the way in: what's read a moment late is above it, and nothing under a thumb moves. Who's on it comes and goes as it's read again, so that's over all of it.) */}
        <div className="mx-3 mt-auto flex-none pt-3">
          {ahead && !soon && (
            <button type="button" data-start="join" onClick={() => onStart("stream", ahead.at)} className={`nd-press mb-3 flex h-[52px] w-full items-center justify-center gap-2.5 rounded-[3px] bg-secondary px-3 text-row font-bold outline-1 -outline-offset-1 outline-edge ${RING}`}>
              <Avatar id={ahead.userId} name={ahead.name} size={26} />
              Join {ahead.name}, {minIn(ahead.at)}
            </button>
          )}
          {ask && !(soon && known) && (
            <Copies
              copy={copy}
              e={sized ? e : null}
              airing={onAir}
              onCopy={(x) => {
                setPicked(x);
                if (x !== "live") keep(x, typed);
              }}
              typed={typed}
              counts={answer.counts}
              onTyped={(ms) => keep(own, ms)}
            />
          )}
          <p data-guess className="mb-1 pt-2 text-detail text-muted-foreground">{GUESS_LINE}</p>
        </div>
      </div>
      <div data-start-foot data-toast-floor className="flex-none px-3 pt-2.5" style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
        {!known ? (
          <div aria-busy data-start-wait className="h-[62px] animate-pulse rounded-[3px] bg-card motion-reduce:animate-none" />
        ) : (
          <button type="button" data-start={soon ? "soon" : live ? "join-live" : "stream"} disabled={noHour} onClick={go} className="nd-press flex h-[62px] w-full items-center justify-center gap-3 rounded-[3px] bg-chyron type-caption text-num text-chyron-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-60">
            {!noHour && <Play className="size-6 fill-current" strokeWidth={0} aria-hidden />}
            {noHour ? "Start once it’s out" : soon ? `Start with your TV at ${hourOf(airAt!)}` : live ? "Watch live" : "Start with your TV"}
          </button>
        )}
        {soon ? (
          <p className="mt-2 flex h-12 items-center justify-center text-row text-muted-foreground">{noHour ? `Out ${comingTime(airAt!, now)}` : airAt! - now > A_DAY ? `It starts by itself, ${airTime(airAt!)}` : "It starts by itself then"}</p>
        ) : !plain && !show.known && !show.stuck ? (
          // (Whether they can say they've seen it comes with their games: wordless till then, never one button that gives half its place away.)
          <div aria-busy className="mt-2 h-12 animate-pulse rounded-[3px] bg-card motion-reduce:animate-none" />
        ) : (
          <div className={`mt-2 grid gap-2 ${plain || !seen.one ? "" : "grid-cols-2"}`}>
            <button type="button" data-start="set" onClick={() => setPart(true)} className={small}>I’m part way through</button>
            {!plain && seen.one && <button type="button" data-start="seen" disabled={seen.busy} onClick={seen.one} className={small}>I’ve seen it</button>}
          </div>
        )}
      </div>
      {seen.node}
      {/* (Live is now: part way through it is a copy of it, and the one that's only ever late.) */}
      {part && (
        <YourTv
          n={0}
          e={e}
          copy={own}
          typed={typed}
          counts={answer.counts}
          behind={usual}
          left={null}
          fresh
          airing={false}
          fixed={!ask}
          onDone={(x) => {
            setPart(false);
            if (x.said && x.copy !== "live") keep(x.copy, x.typed);
            if (x.n) onStart("stream", x.n, { put: true });
          }}
          onClose={() => setPart(false)}
        />
      )}
    </div>
  );
}

/** A start made by mistake, while nothing about the episode has been shown here: taken back, picks open again. */
const Mistake = ({ onTake }: { onTake: () => unknown }) => (
  <Btn wide action={onTake} data-watch-mistake className="mt-1 !min-h-11 !bg-transparent !outline-0 text-muted-foreground">
    I started by mistake
  </Btn>
);

const A_DAY = 24 * 3600_000;
/** How far into the episode, in words: "7 min in" (the cold read took "7:26 in" for a time of day). */
const minIn = (ms: number) => (ms < 60_000 ? "just started" : `${Math.round(ms / 60_000)} min in`);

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
            line={!due && at != null ? `Opens ${airTime(at)}` : going ? `In step with the couch · ${minIn(pos)}` : "In step with everyone in it"}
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
