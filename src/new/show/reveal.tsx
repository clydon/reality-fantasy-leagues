"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ElementType, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useParams, useSearchParams } from "next/navigation";
import { ChevronRight, Eye, Send, X } from "lucide-react";
import { gifGoes } from "@/lib/game/told-night";
import { useGameDrill } from "./game-sheets";
import { chatCouch, postToCouch, revealEpisode, useAfterReveal, useAiredEpisodes, useEndedGames, useEpisodeBingo, useEpisodeGifs, useSpaceKept, type CatchUpReveal, type PaceNight, type PickToMake, type SeasonReveal } from "../data";
import { ordinal } from "../games";
import type { ShowData } from "../screens/show-space";
import type { GameView } from "@/lib/game/game-view";
import { Avatar } from "../ui/bars";
import { FitLine, FitName } from "../ui/fit-line";
import { useFinalLine } from "../final-words";
import { usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { keepPlace, keptPlace, useSheetHistory } from "../ui/sheet-history";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { first } from "./moves";
import { EpisodeGifButton, GifsAction, GifsBeat, showLabel, type GifTarget } from "./react";
import { Face } from "./parts";
import { lacksResults, openEpisodeAsk } from "./episode-ask";
import { RevealEnd } from "./reveal-end";
import { dropKeptReveal, inTurn, keepInTurn, keptReveal, readInTurn, turnOver } from "./reveal-prefetch";
import { WatchedSheet } from "./reveal-ask";
import { SeenTeamsFirst, teamsFirst } from "./pace-plate";
import { useNav } from "../nav";
import { paths } from "../routes";
import { epName, epTitle, isOneNight } from "@/lib/game/show-words";
import { FateTag, Wedge } from "../ui/plate-parts";
import { CaptainTag } from "../ui/captain";
import { useStepEnd } from "./step-through";
import { boxTitle } from "./tonight/words";
import { nightOf as tellNight } from "@/lib/game/reveal-cards";
import { gameMark } from "../ui/fold";
import { NightPages } from "./night/night";
import { duelSaid } from "./matchup/reveal-card";
import { secondTap } from "../ui/busy";
import { sentencesOf } from "@/lib/game/recap-text";
import { resultWords, WinnerFaces } from "./whats-on";
import { Tally } from "../ui/tally";
import { usePeopleLook } from "./people-look";
import { locksUnset, stripState, useStripGo } from "./strip";
import { endingWords, waitingWords } from "./waiting-words";
import { GameSlide, hasSlides, podiumsOf, Tight, WinnerSlide, YourSeasonSlide, type Podium } from "./reveal-slides";
import { whoAt } from "@/lib/game/next-up";
import { finishWords, howWonWords, poolSeatsOf } from "@/lib/game/pool-words";
import { endsOf, exitTag, finishedAs, wasA, whoWon } from "@/lib/game/finished";
import { arePairs } from "@/lib/game/pairs";
import { PairTile } from "./pair-tile";
import { BackToYou } from "./cap/cost";
import { alike } from "./crowd";
import { onTeamWords } from "@/lib/game/out-words";
import { rowsShown, someNamed } from "@/lib/game/people-named";
import { nightsHead } from "@/lib/game/night-words";
import { nightLines, runLines } from "@/lib/game/your-night";
import { YourNight } from "./your-night";
import { PickBeat, PickBeatFoot } from "./replace/pick-beat";
import { onlyStory, openStory } from "./story/open";
import { saidOn, stillToCome } from "./story/reveal";
import { seasonTail, seasonWord } from "@/lib/game/season-name.js";
import { useSay } from "./say";

// The one reveal (the mock's episode.js revealPlay, stages.js, share.js; docs/PLAN-new-design.md step 2): one
// broadcast per episode for every game you play on the show. Tapping Reveal asks the server to reveal it in all of
// them at once (POST /api/seasons/[id]/reveal: your progress moves, the chat hears it), and plays what comes back a
// beat at a time: the episode, what happened, who went home, the couch's GIFs for it (React with a GIF; react.tsx GifsBeat,
// on a couch with someone else on it), your Weekly Lineup, your other games, the table moving. At the early stage (who went home only) the lineup reads "so far" and the pool's streaks move instead.
// The last beat offers Share your night: a post to the couch, or a card for outside it that leaves out who went home
// unless you say so. It's in the history (?page=reveal), so back closes it.
//
// The design round's step 4 (docs/design-round/step4-episodes-spec.md, "The reveal, beat by beat"): it opens on the show's art,
// "Last time on" the show, with every game it covers named before the first result; the couch's GIFs are a beat only once
// someone has added one (else the end offers yours); each game is a beat of its own, a lineup drawn as signed bars on one scale;
// the end has one yellow, back to the show, or the move that's due before it (reveal-end.tsx). A game at your own pace plays the same screen (PaceRevealScreen), from its catch-up reveal.
//
// Several in turn (the user, 2026-12-22, catching up on Below Deck: "it'd make more sense to tap thru instead of tapping the button to get
// to the next episode"): one story a tap at a time. The tap after an episode's last slide opens the next one's title card, a tap at the
// left goes back, across episodes too, and Skip all leaves the lot. Every slide says which episode it's for. After the last one said to be
// seen comes the next one to watch, which shows nothing and starts nothing (the user's yes to the drawing, 2027-01-01).
//
// The page loaded again partway (a pull down, a phone that put the app away) opens on the card you were on, and the phone's Back goes on from
// there a card at a time. Its place is kept on the history's own entry (`Place`, ui/sheet-history.ts keepPlace).
//
// The morning update (step 8; the mock's stages.js finalUpdate) is a sheet, not the reveal again: once an episode you
// revealed early has its final scores, "So far last night +14 > Final +22", who added what this morning, and the table
// moving from where it stood that night (show_follows.early_night). Nothing new to spoil: who went home was seen already.

/** Several episodes in turn: the first and the last of them. */
export type Run = { from: number; to: number };
/** The reveal asked for, on the show it was asked on (`season`: one show's never answers another's): by a tap; by a link's ask answered
 *  Yes here (`yes`, until the reveal closes: a link after that asks again); or by its end's next (`over`, the episode of the link it
 *  moves on from: askNext). `run`: one of several in turn; `end`: opened on its last slide (going back to it from the one after). */
type Asked = { season: string; n: number; replay: boolean; over?: number; yes?: true; run?: Run; end?: true; /** Read back from a page loaded again. */ kept?: true };

/** A card, by its name; `i` for one that's gone since (somebody picked for); `opened`: the quiet game Your night's line opened. */
export type Card = { key: string; i: number; opened: string | null };
/** The episode on screen and the card of it (none on the first), with what was asked for where the address doesn't say. */
type Place = { season: string; n: number; replay: boolean; card: Card | null; asked: Asked | null };
const loadedOn = typeof window !== "undefined" && new URL(window.location.href).searchParams.get("page") === "reveal" ? keptPlace<Place>() : null;
let here: Place | null = loadedOn;
let asked: Asked | null = loadedOn?.asked ? { ...loadedOn.asked, kept: true } : null;

// A reveal left before its end (the phone's back, a closed page: BACKLOG 291): kept in this browser so Tonight can offer it again
// (LeftRevealRow), until it's watched or set aside; one of several, with the last of them ("6-7"), so what's left of the run is offered.
// Skip isn't leaving: it goes to the end, or says the run was enough. A per-viewer convenience: lost, nothing breaks (the Episodes tab
// replays any reveal).
const leftKey = (seasonId: string) => `gys.reveal-left:${seasonId}`;
const readLeft = (kept: string | null): Run | null => {
  const [from, to = from] = (kept ?? "").split("-").map(Number);
  return Number.isInteger(from) && from > 0 ? { from, to: Number.isInteger(to) && to > from ? to : from } : null;
};
const keptLeft = (seasonId: string): string | null => {
  try {
    return localStorage.getItem(leftKey(seasonId));
  } catch {
    return null;
  }
};
export const leftReveal = (seasonId: string): number | null => readLeft(keptLeft(seasonId))?.from ?? null;
function setLeftReveal(seasonId: string, n: number | null, to = n) {
  try {
    if (n) localStorage.setItem(leftKey(seasonId), to && to > n ? `${n}-${to}` : String(n));
    else localStorage.removeItem(leftKey(seasonId));
  } catch {
    /* storage off: Tonight just won't offer it */
  }
  leftListeners.forEach((l) => l());
}
const leftListeners = new Set<() => void>();
export function useLeftReveal(seasonId: string): [Run | null, () => void] {
  const kept = useSyncExternalStore(
    (l) => {
      leftListeners.add(l);
      return () => leftListeners.delete(l);
    },
    () => keptLeft(seasonId),
    () => null
  );
  return [readLeft(kept), () => setLeftReveal(seasonId, null)];
}
const listeners = new Set<() => void>();
/** The page's reads, on their way since the last reveal that moved something. */
let settling: Promise<unknown> = Promise.resolve();

function ask(season: string, n: number, o: Partial<Omit<Asked, "season" | "n">> = {}) {
  here = null;
  asked = { season, n, ...o, replay: !!o.replay };
  listeners.forEach((l) => l());
}

/** The next one, in the same place (the reveal's end, or the run's next or last): over the episode of a link that opened it, which otherwise
 *  comes first (a reveal opened by a link stayed on its episode when the next was tapped). Kept here, not in the address: Next writes its own
 *  address back over one changed under it as the reveal's reads come in. */
function askNext(season: string, n: number, o: { run?: Run; end?: true } = {}) {
  ask(season, n, { ...o, over: Number(new URL(window.location.href).searchParams.get("ep")) || undefined });
}

/** Opens the reveal of episode `n`, and with `through` each one after it in turn up to there; `replay` (Episodes' Replay the reveal: the
 *  user, 2026-11-02) plays one you've seen again and writes nothing. A link opens one too: ?page=reveal&ep=N (the "Final results are in"
 *  push's Watch the final results, for an episode you've revealed: the reveal answers it as it is now). */
export function useOpenReveal() {
  const page = usePushedPage("reveal", ["ep", "watched"]);
  const season = useParams<{ seasonId?: string }>()?.seasonId ?? "";
  return (n: number, o: { replay?: boolean; through?: number } = {}) => {
    ask(season, n, { replay: o.replay, run: o.through && o.through > n ? { from: n, to: o.through } : undefined });
    page.show();
  };
}

/**
 * Every Reveal asks first (the user, 2026-12-18; BACKLOG 524): a Reveal anywhere opens the airing reveal's ask (reveal-ask.tsx
 * WatchedSheet), and only its Yes plays the reveal (which writes as it opens): `go` where the show's reveal is mounted (openReveal), else
 * Tonight's by its link, answered; `before` runs first (the moves sheet closing). `node` holds the ask; `ask(n)` opens it, `ask(n,
 * notYet)` with a Not yet that does something (the started gate's locks you in, BACKLOG 537).
 */
export function useRevealAsk(show: ShowData, { go, before }: { go?: (n: number) => void; before?: () => void } = {}) {
  const nav = useNav();
  const [asking, setAsking] = useState<{ n: number; notYet?: { label: string; run: () => void } } | null>(null);
  const seasonId = show.header?.seasonId ?? "";
  const yes = (n: number) => {
    before?.();
    if (go) return go(n);
    nav.push(paths.reveal(seasonId, n, true));
  };
  const node =
    asking != null && seasonId ? (
      <WatchedSheet open onOpenChange={(o) => !o && setAsking(null)} show={show} seasonId={seasonId} n={asking.n} play onReveal={() => yes(asking.n)} notYet={asking.notYet} />
    ) : null;
  return { ask: (n: number, notYet?: { label: string; run: () => void }) => setAsking({ n, notYet }), node };
}

function useAsked() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => asked,
    () => null
  );
}

let morningAsked: number | null = null;
const morningListeners = new Set<() => void>();

function askMorning(n: number | null) {
  morningAsked = n;
  morningListeners.forEach((l) => l());
}

/** Opens the morning update for episode `n`: its final scores, after you revealed it early. */
export function useOpenMorning() {
  return (n: number) => askMorning(n);
}

/** An episode's names for the end slides' pictures: "Ep 9", "the finale"; a sport's week by its own. */
const endWords = (show: ShowData) => ({
  ep: (n: number) => epName(show.words, n, "short"),
  last: show.header?.sportsLeague || isOneNight(show.words) ? null : "the finale",
  each: show.words.episode.toLowerCase(),
  ...(show.header?.sportsLeague ? { final: "the championship" } : {}),
});

const noop = () => () => {};
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

/** "Up to 1st", "Down to 3rd", "Still T2". */
export function headline(r: SeasonReveal, show: ShowData): string {
  const me = r.table?.rows.find((x) => x.you);
  if (!me) return r.lineup ? `${signed(r.lineup.total)} in ${r.lineup.gameName}` : epTitle(show.words, r.episode);
  const place = me.after.rank.startsWith("T") ? me.after.rank : ordinal(me.after.place);
  return me.after.place < me.before.place ? `Up to ${place}` : me.after.place > me.before.place ? `Down to ${place}` : `Still ${place}`;
}

export function RevealScreen({ show, seasonId }: { show: ShowData; seasonId: string }) {
  const page = usePushedPage("reveal", ["ep", "watched"]);
  const params = useSearchParams();
  const mine = useAsked();
  const tapped = mine?.season === seasonId ? mine : null;
  // A link's episode, unless a tap since moved on from it (askNext).
  const linkEp = Number(params.get("ep")) || null;
  const linked = linkEp != null && tapped?.over === linkEp ? null : linkEp;
  // Closed, a link to that episode is a link to it again, asked again (a push later, Home's plate, after a watcher's Undo), and a run is over.
  useEffect(() => {
    if (page.open) return;
    // (Another page up over it, its Watch: Back from there is the card you left.)
    if (!new URL(window.location.href).searchParams.get("page")) here = null;
    if (asked) asked = { ...asked, over: undefined, yes: undefined, run: undefined, end: undefined };
    turnOver();
  }, [page.open]);
  // A link's episode first: an earlier tap's is still in `asked`. Only ever what was asked for: with nothing it played the next one whose
  // results were in, and a reveal writes as it opens, so a reload revealed an episode nobody had said they'd seen, then the next, to the
  // season's end. A page loaded again has the one it was on, and only once the show's read says you're past it: never another account's.
  const n = linked ?? tapped?.n ?? null;
  const replay = !linked && !!tapped?.replay;
  const run = linked == null ? (tapped?.run ?? null) : null;
  // Every Reveal asks first (BACKLOG 524), and the reveal writes as it opens: a link straight to an episode you haven't seen (Home's
  // plate, a push, anything that didn't ask) asks here before it plays; one whose Reveal asked already (its link says `watched`, or a
  // tap through openReveal, which leaves no `ep` in the address; this ask's own Yes, on this show, until the reveal closes) plays.
  // Nothing plays until the show's read says where you are.
  const yes = (a: typeof asked) => a?.season === seasonId && !!a.yes && a.n === linked;
  const fromLink = page.open && linked != null && !replay && params.get("watched") !== "1" && !yes(tapped);
  const whereKnown = show.known && (!!show.space || !!show.error);
  const unasked = fromLink && (!whereKnown || linked > (show.seenThrough ?? 0));
  const keptAsk = page.open && linked == null && !!tapped?.kept;
  const past = whereKnown && n != null && n <= (show.seenThrough ?? 0);
  // Until it's answered the reveal isn't up: Tonight under it, then the ask over Tonight.
  const up = page.open && !unasked && (!keptAsk || past);
  // At your own pace with no team yet, nothing can be shown: that's asked for first, and this goes on once there is one.
  const held = unasked && whereKnown && linked != null ? teamsFirst(show, linked) : null;
  // Nothing to play: back to the show under it, never a black screen with no way out. (Not on the server's own draw, which can't know what was
  // asked for: a page loaded again closed on that.)
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  // (What this phone kept of the show may be from just before you opened this: it closes on the server's word only.)
  const keptYet = useSpaceKept(keptAsk ? seasonId : null);
  const lost = mounted && page.open && (n == null || (keptAsk && whereKnown && !past && !keptYet));
  useEffect(() => {
    if (lost) page.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `page` is made anew each time it's drawn
  }, [lost]);
  if (!mounted) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-hidden={!up}
      aria-label="The reveal"
      // Over everything: the reveal is the broadcast's own moment.
      className={`dark nd-fixed-x fixed inset-y-0 z-[75] isolate flex flex-col bg-[#0b0a10] text-foreground transition-[opacity,visibility] duration-300 motion-reduce:transition-none ${
        up ? "visible opacity-100" : "invisible opacity-0"
      }`}
    >
      {up && n != null && (
        <Broadcast
          key={`${n}${replay ? "-again" : ""}`}
          show={show}
          seasonId={seasonId}
          n={n}
          replay={replay}
          run={run}
          atEnd={run != null && !!tapped?.end}
          onPlace={(card) => {
            here = { season: seasonId, n, replay, card, asked: linked == null ? asked : null };
            keepPlace(here);
          }}
          onClose={() => {
            here = null;
            page.close();
          }}
        />
      )}
      {/* Its Yes plays it (the address says so before the ask closes); Not yet, or Back, closes the reveal with nothing written. */}
      {held && <SeenTeamsFirst show={show} g={held} onClose={page.close} />}
      {unasked && whereKnown && linked != null && !held && (
        <WatchedSheet
          open
          onOpenChange={(o) => !o && !yes(asked) && page.close()}
          show={show}
          seasonId={seasonId}
          n={linked}
          play={show.plays}
          onReveal={() => ask(seasonId, linked, { yes: true })}
        />
      )}
    </div>,
    document.body
  );
}

/** The season's games as a reveal's end reads them: the running list, and each game of the reveal that has just left it. A game with an
 *  end of its own goes to the archive the moment your mark passes it, so its end slide, the season's best moment, never came (lane 6
 *  part 61: a sport's season league, and a show's game that ends before the finale). Each read alone, as its page reads it, never the
 *  running list again (100 queries on a couch with ten games). */
function useRevealPlay(show: ShowData, seasonId: string, ids: string[]): GameView[] {
  const running = show.play;
  const left = useEndedGames(seasonId, running ? ids.filter((id) => !running.some((g) => g.leagueId === id)) : []);
  return [...(running ?? []), ...left];
}

function Broadcast({ show, seasonId, n, replay, run, atEnd, onPlace, onClose }: { show: ShowData; seasonId: string; n: number; replay: boolean; /** One of several in turn. */ run: Run | null; /** Come back to from the one after: its last slide. */ atEnd: boolean; /** The card it's on, each time that changes (none: its first). */ onPlace: (card: Card | null) => void; onClose: () => void }) {
  // Where it was, for a page loaded again or come back to.
  const [from] = useState(() => (here?.season === seasonId && here.n === n && here.replay === replay ? here : null));
  // Written already by its ask's Yes, or here already from the run (reveal-prefetch.ts): its first card at once, no loading frame (the
  // user, 2026-12-19).
  const [r, setR] = useState<SeasonReveal | null>(() => (replay ? null : (run && inTurn(seasonId, n)) || keptReveal(seasonId, n)));
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [sharing, setSharing] = useState(false);
  const after = useAfterReveal();
  const openReveal = useOpenReveal();
  const began = useRef(-1);
  const name = (show.header?.show.name ?? "The show").replace(/^The /, "");
  const couchId = show.couch?.id ?? null;
  // The run's one after this, a tap past its last slide. On a show you play it's the next whose results are in (the server says), and
  // revealing it locks what's still yours to set for it, so a move due for it stops the run here. Whether one is, the page's reads say once
  // they've caught up with this episode (`caught`): a tap before that waits for them.
  const next = run && n < run.to && (!show.plays || r?.next === n + 1) ? n + 1 : null;
  const [caught, setCaught] = useState(!show.plays);
  const [waiting, setWaiting] = useState(false);
  const tapped = useRef(false);
  // The couch's GIFs for it (yours alone, solo): every reveal offers yours (the user, 2026-11-02). Read once the reveal has moved
  // where you are (the server sends them only to someone who's seen it).
  const label = showLabel(show);
  // A sport's week by its own name ("Add your GIF for Week 4"), never the episode word's code ("G 4": lane 6 part 39's noticed).
  const gifTarget: GifTarget = { seasonId, couchId: show.couch?.id ?? null, episode: n, label, solo: show.solo, goes: gifGoes(show), ...(show.header?.sportsLeague ? { name: epTitle(show.words, n, "long") } : {}) };
  const gifRead = useEpisodeGifs(seasonId, couchId, n, !!r);
  // A watcher's next one is read while this one's on screen (it writes nothing), its GIFs with it.
  const ahead = show.plays || !r ? null : next;
  useEpisodeGifs(seasonId, couchId, ahead, ahead != null);
  useEffect(() => {
    if (ahead != null) void readInTurn(seasonId, couchId, ahead).catch(() => {});
  }, [seasonId, couchId, ahead]);
  // The couch's GIFs are a beat once someone has added one (yours, on a replay, counts); an empty slide is no beat (the end offers yours).
  const hasGifs = !!gifRead.data && (gifRead.data.people.length > 0 || !!gifRead.data.mine);
  // No games in it (a show you only watch): nothing to share or reveal next, the end goes back.
  const games = !!r && !!(r.lineup || r.games.length || r.predictions.length || r.table);
  const stepEnd = useStepEnd(seasonId);
  // The move due next, as Tonight's strip has it (round e3f: the reveal ended on "Reveal Episode 11" with that lineup short, and
  // revealing it locks it): the end's primary, before anything that would lock it. Never in a replay (nothing's new there).
  const stripGo = useStripGo(show);
  const due0 = !replay ? stripState(show) : null;
  // Between two of a run it's only what revealing the next would lock that stops it (once the reads have caught up: before, they're still
  // the last episode's); anything later keeps for the run's end (offered sooner, it shows who's still in before the episode that says so).
  const stops = caught && show.plays && next != null && locksUnset(show, next);
  const goesOn = show.plays && next != null && !stops;
  const due1 = !goesOn && due0 && due0.tone === "due" && due0.tag !== "Draft" ? due0 : null;
  const goOn = () => {
    if (next == null) return;
    if (!caught) {
      tapped.current = true;
      setWaiting(true);
    } else if (!stops) askNext(seasonId, next, { run: run ?? undefined });
  };
  useEffect(() => {
    if (!caught || !tapped.current) return;
    tapped.current = false;
    if (!stops && next != null) askNext(seasonId, next, { run: run ?? undefined });
  }, [caught, stops, next, run, seasonId]);
  // The table's game at its end: who's still to play, or how it ended for you (never "You're 1st" after the last episode).
  // A sport's one game goes back to that game, where its Show was tapped, never to its season's page ("Week 6 airs Mon": lane 6 part 61).
  const nav = useNav();
  const sportGame = show.header?.sportsLeague && r?.slides?.length === 1 ? r.slides[0].leagueId : null;
  // Several of a sport's games go back to its league's games; and Skip goes where Back does (lane 6 part 62: it left you on "Where
  // everyone is").
  const sportsLeague = show.header?.sportsLeague ?? null;
  const leave = () => (sportGame ? nav.back(paths.gamePage(seasonId, sportGame)) : sportsLeague && r ? nav.back(paths.league(sportsLeague, "games")) : onClose());
  // (A sport's games of one week have one beat between them, who won each, and no slide of their own; a show's of one episode have theirs.)
  const play = useRevealPlay(show, seasonId, (r?.slides ?? []).map((x) => x.leagueId).filter((id) => !sportsLeague || !r?.nights?.some((g) => g.leagueId === id)));
  // "What happens next?" (docs/PLAN-story-games.md): the games of it with nothing in yet. The last thing you said something in ends the reveal, and its answers are what's next: any move that's
  // due is on Tonight.
  const asksIt = new Set(play.filter(onlyStory).map((g) => g.leagueId));
  const open = (r?.slides ?? []).filter((s) => asksIt.has(s.leagueId) && stillToCome(s));
  const toGet = replay || goesOn ? null : (open.filter((s) => saidOn(s).length).at(-1)?.leagueId ?? null);
  const dueMove = toGet ? null : due1;
  // Nothing's come of any of it yet: there's no night to share.
  const quiet = open.length > 0 && open.length === (r?.slides ?? []).length;
  const tableGame = r?.table ? (play.find((g) => g.leagueId === r.table!.leagueId) ?? null) : null;
  const waits = tableGame ? waitingWords(show.words, tableGame) : null;
  // Who still plays which episodes, by player: the table's "1 to play" beside a total that can still move.
  const toPlay = tableGame ? Object.fromEntries(tableGame.table.filter((x) => x.toPlay?.length).map((x) => [x.playerId, x.toPlay!.length])) : {};
  // A pool with lives ends in its own terms (pool-words: who lasted, never a points gap; the e3-fast merge's check).
  const pool = tableGame ? poolSeatsOf(tableGame) : null;
  const poolMe = pool?.find((z) => z.you) ?? null;
  const poolWon = pool ? howWonWords(pool, tableGame!.over) : null;
  const poolEnd = pool ? (poolMe && poolWon && tableGame!.over ? `${finishWords(poolMe, pool, poolWon.winners)}.` : null) : undefined;
  const ending = waits ? `${waits.lead}${waits.rest ? ` · ${waits.rest}` : ""}.` : poolEnd !== undefined ? poolEnd : tableGame ? ((e) => (e ? `${e}.` : null))(endingWords(tableGame)) : null;
  // Its own Reveal Episode N asks first, as every Reveal does (BACKLOG 524): Yes plays it in the same place.
  const [nextAsk, setNextAsk] = useState(false);
  // Offered, and asked first: its results are in, and you haven't said you've seen it (or a move of yours comes before it).
  const offers = !!r?.next && !replay && !goesOn;
  // The next one to watch: aired, and not one they've said they've seen (the rest of a run a move stopped is to reveal; so is a sport's week).
  const isShow = !sportsLeague && show.header?.show.kind !== "sport";
  const after1 = r?.next ?? (n < show.latestAired && n + 1 > (show.seenThrough ?? 0) ? n + 1 : null);
  const toWatch = r && isShow && !replay && !goesOn && after1 != null && !(run && after1 <= run.to) ? after1 : null;
  // Back when you passed on the next one: Not yet, so Tonight doesn't ask again under your thumb.
  const backPassing = () => {
    stepEnd.later(show.latestAired);
    leave();
  };

  useEffect(() => {
    // Once per episode (a second ask would only say "again"), and once more for each Try again.
    if (began.current === tries) return;
    began.current = tries;
    // The page's reads read again behind it: a reveal has moved where you are in every game. (A watcher's writes nothing; whatever moved
    // their mark first read them again itself.)
    const settle = () => {
      if (show.plays) settling = after();
    };
    // Here already, from its ask or the run: drawn from the first render (the state's start).
    const had = tries || replay ? null : keptReveal(seasonId, n);
    if (had) {
      dropKeptReveal(seasonId, n);
      if (run) keepInTurn(seasonId, n, had);
      settle();
      return;
    }
    if (!replay && run && inTurn(seasonId, n)) return;
    (run && !replay ? readInTurn(seasonId, couchId, n) : revealEpisode(seasonId, couchId, n, { replay }))
      .then((res) => {
        setR(res);
        settle();
      })
      .catch((e: Error) => {
        // Its results never came: the way to get them, then this reveal again.
        if (show.plays && lacksResults(e)) {
          onClose();
          openEpisodeAsk(n, { then: { label: `Reveal ${epName(show.words, n, "short")}`, go: () => openReveal(n) } });
          return;
        }
        // In plain words, with Try again under it: the server's own where it has some, never its number.
        setError(e instanceof TypeError || /\(\d{3}\)$/.test(e.message) ? "This one didn’t load. Check your connection, then try again." : e.message);
      });
  }, [seasonId, couchId, n, replay, run, tries, after, show.plays, onClose, openReveal, show.words]);
  useEffect(() => {
    if (!show.plays || !r) return;
    let on = true;
    // (A moment after: what the reads brought is drawn before anything is decided from it.)
    void settling.then(() => setTimeout(() => on && setCaught(true), 60));
    return () => {
      on = false;
    };
  }, [show.plays, r]);
  // The day it aired, for its first card before its own answer is in.
  const days = useAiredEpisodes(r || show.header?.sportsLeague ? null : seasonId);
  const airAt = r?.airAt ?? days.data?.episodes.find((e) => e.number === n)?.airAt ?? null;

  const moving = () => asked?.season === seasonId && asked.n !== n;
  return (
    <>
      <Beats
        name={name}
        season={seasonWord(show.header) || null}
        n={n}
        airAt={airAt}
        // Its games, from the one before it in the run while its own are on the way: they come in where they stand.
        covers={r || !run || n <= run.from ? [] : gamesOf(inTurn(seasonId, n - 1))}
        run={run ? { at: n - run.from + 1, of: run.to - run.from + 1, first: n === run.from } : null}
        // The last of several told in a row ends on what they came to together.
        together={run && n === run.to && n > run.from && r ? { from: run.from, nights: [...Array.from({ length: n - run.from }, (_, i) => inTurn(seasonId, run.from + i)?.slides), r.slides] } : null}
        atEnd={atEnd}
        from={from}
        onPlace={onPlace}
        onNext={next != null && !stops ? goOn : undefined}
        onPrev={run && n > run.from ? () => askNext(seasonId, n - 1, { run, end: true }) : undefined}
        // A watcher's: the next one by name, beside the marks on every slide (on a show you play it's on the end, with what's yours to do).
        nextUp={!show.plays && next != null ? epTitle(show.words, next, "long") : null}
        onSkipAll={!show.plays && next != null ? leave : undefined}
        episodeName={show.header?.sportsLeague ? epTitle(show.words, n, "long") : null}
        league={show.header?.sportsLeague ?? null}
        cards={cardsOf(show, play)}
        stories={{ all: [...asksIt], open: open.map((s) => s.leagueId) }}
        r={r}
        error={error}
        onRetry={() => {
          setError(null);
          setTries((x) => x + 1);
        }}
        replay={replay}
        endings={endingsOf(play, n)}
        podiums={podiumsOf(play, n, endWords(show))}
        gifs={hasGifs ? { node: <GifsBeat target={gifTarget} />, action: <GifsAction target={gifTarget} /> } : undefined}
        art={show.header ? { seasonId, artUrl: show.header.show.backdropUrl || show.header.show.artUrl } : null}
        ending={ending}
        toPlay={toPlay}
        onClose={leave}
        // (Going on or back within a run isn't leaving it.) A run left between two of them: what's left is the next.
        onLeft={replay ? undefined : (seen) => !moving() && (!seen || (next != null && !show.plays)) && setLeftReveal(seasonId, seen ? next : n, show.plays ? undefined : run?.to)}
        onEnd={() => leftReveal(seasonId) === n && setLeftReveal(seasonId, null)}
        picking={show.readOnly ? null : { seasonId, words: show.words }}
        end={
          r && (
            <>
              <RevealEnd
                move={
                  toGet
                    ? {
                        label: "Get the answers",
                        data: { "data-reveal-get": toGet },
                        go: () => {
                          onClose();
                          openStory({ seasonId, leagueId: toGet, episode: n, get: true });
                        },
                      }
                    : dueMove
                      ? {
                          label: dueMove.act ?? `${dueMove.tag} · ${dueMove.title}`,
                          data: { "data-reveal-move": dueMove.tag },
                          go: () => {
                            onClose();
                            stripGo(dueMove);
                          },
                        }
                      : null
                }
                watch={
                  toWatch == null
                    ? null
                    : {
                        label: `Watch ${epName(show.words, toWatch, "long")}`,
                        data: { "data-watch-next": toWatch },
                        go: () => {
                          stepEnd.later(show.latestAired);
                          nav.push(paths.watch(seasonId, toWatch));
                        },
                      }
                }
                reveal={
                  // One of several you've said you've seen: on to the next, with nothing asked again (a tap on the slide does the same). Else a sport's, or
                  // the rest of a run a move stopped: asked first.
                  goesOn
                    ? { label: waiting && !caught ? "One moment…" : `Reveal ${epName(show.words, next!, "long")}`, data: { "data-reveal-next": next! }, busy: waiting && !caught, go: goOn }
                    : offers && toWatch == null
                      ? { label: `Reveal ${epName(show.words, r.next!, "long")}`, data: { "data-reveal-next": r.next! }, go: () => setNextAsk(true) }
                      : null
                }
                going={goesOn}
                gif={show.readOnly ? null : <EpisodeGifButton target={gifTarget} />}
                onShare={games && !quiet ? () => setSharing(true) : null}
                // (A watcher's, between two of a run: Skip all, at the top, is the way out.)
                back={!show.plays && next != null ? null : { label: `Back to ${sportGame ? "the game" : name}`, go: offers ? backPassing : leave }}
              />
              {offers && <WatchedSheet open={nextAsk} onOpenChange={setNextAsk} show={show} seasonId={seasonId} n={r.next!} play onReveal={() => askNext(seasonId, r.next!, { run: run && r.next! <= run.to ? run : undefined })} />}
            </>
          )
        }
      />
      {r && <ShareSheet open={sharing} onOpenChange={setSharing} r={r} show={show} />}
    </>
  );
}

const stay = () => {};

/** A tap this far across the slide from its left goes back one; anywhere else goes on (the stories people know). */
const BACK_ZONE = 0.28;

/**
 * A reveal's beats, a tap at a time, under its bar (the show and the episode it's for, on every one; Skip, then Close) and over its
 * progress, and what the last beat offers (`end`): the show's own reveal (Broadcast) and a game's at your own pace (PaceRevealScreen).
 * `gifs`: the couch's GIFs slide and its action (the show's own, on a couch), after who went home. `run`: which of how many episodes in turn
 * this is; then a tap past its last slide goes on to the next (`onNext`), and one back from its first to the one before (`onPrev`).
 */
function Beats({
  name,
  season,
  n,
  airAt = null,
  covers = [],
  run = null,
  together = null,
  atEnd = false,
  from = null,
  onPlace,
  onNext,
  onPrev,
  nextUp = null,
  onSkipAll,
  r,
  error,
  onRetry,
  replay,
  gifs,
  art,
  ending = null,
  toPlay = {},
  endings = [],
  podiums = [],
  episodeName = null,
  league = null,
  cards = null,
  stories = null,
  picking = null,
  end,
  onClose,
  onLeft,
  onEnd,
}: {
  name: string;
  /** "Season 51", or what its network calls it. */
  season: string | null;
  n: number;
  /** When it aired, and the games it covers, for its first card while its answer is on the way. */
  airAt?: string | null;
  covers?: string[];
  run?: { at: number; of: number; first: boolean } | null;
  /** On the last of several told in a row: the first of them, and each one's slides in order. */
  together?: { from: number; nights: (SeasonReveal["slides"] | undefined)[] } | null;
  /** It opens on its last beat (come back to from the episode after). */
  atEnd?: boolean;
  /** It was up before, on this card: a page loaded again, or come back to. */
  from?: { card: Card | null } | null;
  onPlace?: (card: Card | null) => void;
  onNext?: () => void;
  onPrev?: () => void;
  /** The next episode by name, beside the marks: what a tap past the last slide brings, and a way past the rest of this one's. */
  nextUp?: string | null;
  /** Leave the whole run. */
  onSkipAll?: () => void;
  r: SeasonReveal | null;
  error: string | null;
  onRetry?: () => void;
  replay?: boolean;
  gifs?: { node: ReactNode; action: ReactNode };
  /** The show's art, under the first beat (step 4: "Last time on" opens on the show, not on black). */
  art?: { seasonId: string; artUrl: string | null } | null;
  /** The table beat's line at the game's end (round e3f: waitingWords, endingWords), in place of "You're 1st, …". */
  ending?: string | null;
  /** Round e3f: episodes each player still has to play at their own pace, beside their total. */
  toPlay?: Record<string, number>;
  /** The games that ended with this episode (the finale), how each ended for you: the table beat's last words (BACKLOG 464). */
  endings?: Ending[];
  /** The same games as the winner's slides draw them (reveal-slides.tsx podiumsOf). */
  podiums?: Podium[];
  /** A sport's own name for the episode ("Week 4"), for the opener's kicker in place of "Episode 4". */
  episodeName?: string | null;
  /** A sport's league ("basketball/nba"), for its slides' words (a categories strip's names). */
  league?: string | null;
  /** The games here won on a bingo card: their slide is your card (bingo.tsx CardReveal), read as the reveal opens so it's there at its slide. */
  cards?: { seasonId: string; couchId: string | null; leagues: Set<string> } | null;
  /** The games of "What happens next?" (story/reveal.ts): each has its own slide, a game of one episode too, since what it asked is the news. The `open` ones have nothing in yet: last, what you
   *  said in each; one you said nothing in has no slide. */
  stories?: { all: string[]; open: string[] } | null;
  /** Whoever it emptied a place of yours of is replaced on its last slides (replace/pick-beat.tsx). */
  picking?: { seasonId: string; words: ShowData["words"] } | null;
  end: ReactNode;
  onClose: () => void;
  /** Closed, its last beat reached (`seen`) or not (BACKLOG 291: Tonight offers what's left again). Never on Skip all. */
  onLeft?: (seen: boolean) => void;
  /** Its last beat reached: an earlier left-early note for it goes. */
  onEnd?: () => void;
}) {
  const say = useSay();
  // The card to go back to, until what it's made from is here.
  const [going, setGoing] = useState(from?.card ?? null);
  const [k, setK] = useState(atEnd && !from?.card ? Infinity : 0);
  const [allGames, setAllGames] = useState(false);
  // Your night's line tapped (your-night.tsx): that game's slide, a quiet one's too; the left edge goes back to the lines.
  const [opened, setOpened] = useState<string | null>(from?.card?.opened ?? null);
  // The couch's GIFs come in on their own: once you're past where their slide goes, or on the last one, they stay in the end's strip, never
  // a slide pushed in under a thumb.
  const [noGifs, setNoGifs] = useState(false);
  // A swipe sideways (the user, 2026-11-02: "swipe backwards"): right goes back a beat, left on, like a story; a tap still goes on.
  // The tap a swipe ends in is the swipe's, not a Next.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  // (A reveal that carries its games' cards has your squares in them.)
  useEpisodeBingo(cards?.seasonId ?? null, cards?.couchId ?? null, r?.episode ?? null, !!cards?.leagues.size && !r?.cards);
  const nights = (r?.nights ?? []).filter((a) => !stories?.all.includes(a.leagueId));
  const nightIds = new Set(nights.map((a) => a.leagueId));
  const open = stories?.open ?? [];
  const episode = episodeName ?? say.Ep(n);
  // (Nothing yet on the way back to another card; and its first card, come back to, is as it was: never "Final scores are in".)
  const opener = going && !error ? null : <Opener n={n} r={r} name={name} airAt={airAt} covers={covers} replay={replay || !!from} episode={episode} sport={!!league} next={!!run && !run.first} error={error} />;
  // The picks it ends on, and the ones done with: picked, or left for later.
  const [came] = useState(() => Date.now());
  const [picked, setPicked] = useState<string[]>([]);
  type Beat = { key: string; node: ReactNode; action?: ReactNode; pick?: PickToMake; duel?: boolean; /** One of the night's own pages (night/night.tsx): "list", "guesses", or a game's. */ page?: string };
  const finale = !!r?.out.some((o) => finishedAs(o));
  const night: Beat[] = r
    ? [
        { key: "open", node: opener },
        // In this episode: first when nobody left, but after the vote cards when someone did, since a write-up says who went home
        // and would give the boot away a beat early (the user, 2026-11-23: "Summary after the vote").
        // A stage of the season that begins tonight comes before what depends on it (docs/design-round/every-show.md, R4).
        ...(r.night?.began ? [{ key: "began", node: <NewStage b={r.night.began} /> }] : []),
        // What the show sprang on everybody in it, and what that means for your games (docs/SHOW-GAPS.md row 26): before what comes of it.
        ...(r.night?.sprung ? [{ key: "sprung", node: <Sprung s={r.night.sprung} /> }] : []),
        ...(r.summary && !r.out.length && !r.back?.length ? [{ key: "recap", node: <Recap r={r} episode={episodeName} /> }] : []),
        ...(r.happened.length || (r.night?.boards && !finale) ? [{ key: "happened", node: <Challenges r={r} boards={finale ? [] : r.night?.boards} /> }] : []),
        // Somebody back in the game (docs/PLAN-returns.md): the night's own news, before who went home.
        ...(r.back?.length ? [{ key: "back", node: <BackCards r={r} /> }] : []),
        // Who went home: always in a game's reveal ("Nobody went home" is news there); on a show you only watch, only when someone did.
        // A sport's week has nobody going home: said only when someone left (a knockout's), never "Nobody went home" (lane 6 part 39).
        // Nor on a show people hardly ever leave ("Nobody went home", every week of Below Deck).
        ...(r.out.length || (!league && r.night?.leaves !== false && !r.back?.length && (r.lineup || r.games.length || r.predictions.length || r.table)) ? [{ key: "out", node: <VoteCards r={r} /> }] : []),
        // A finale's order gives away who won it, so it's told after.
        ...(finale && r.night?.boards ? [{ key: "boards", node: <Challenges r={{ ...r, happened: [] }} boards={r.night.boards} /> }] : []),
        ...(r.summary && (r.out.length || r.back?.length) ? [{ key: "recap", node: <Recap r={r} episode={episodeName} /> }] : []),
      ]
    : // Its first card stands while its answer is on the way: which episode, and when it aired, are known already.
      [{ key: "open", node: opener }];
  // "Your night" before the games' own slides, with two of them or more (a sport's week has its own order). At a season's end each game's
  // winner slide says how it ended and the last one adds them up, so it's there only while some game goes on.
  const over = new Set(podiums.map((p) => p.leagueId));
  // (With more than one of them, one nobody scored in is a row at the end and no page of its own.)
  const winners = podiums.length > 1 ? podiums.filter((p) => !p.none) : podiums;
  const slides = !r || !hasSlides(r) ? [] : r.slides!.filter((s) => !nightIds.has(s.leagueId) && !open.includes(s.leagueId) && (s.table || s.lineup || s.game));
  const asked = (r?.slides ?? []).filter((s) => open.includes(s.leagueId) && saidOn(s).length > 0);
  const lines = league ? [] : nightLines(slides);
  const yourNight = lines.length > 0 && !lines.every((x) => over.has(x.leagueId));
  // The slides a tap goes through: not one that would only say its line again, nor an ended game's where its winner's slide says it all. A
  // line tapped lets its own in.
  const told = (open: string | null) =>
    slides.filter((s) => {
      if (s.leagueId === open || league) return true;
      if (yourNight && lines.find((x) => x.leagueId === s.leagueId)?.quiet) return false;
      return !over.has(s.leagueId) || !!s.lineup?.starters.length || !!s.goals || !!s.stages || (s.game?.answers ?? s.answers ?? []).length > 0;
    });
  const inAll = together && !league && !podiums.length ? runLines(together.nights) : [];
  // Where the lines are, and a tap on one.
  const linesAt = night.length + (r && gifs && !noGifs ? 1 : 0) + (nights.length ? 1 : 0);
  // A show's: a list of your games, each one's card where something happened in it, and your guesses in one place (docs/design-round/reveal-and-bets-spec.md; the user's yes, 2027-01-01). A sport's keeps its slides.
  const facts = league ? [] : (r?.cards ?? []).filter((c) => !nightIds.has(c.leagueId) && !open.includes(c.leagueId));
  const duels = new Map(facts.length ? (r?.slides ?? []).flatMap((s) => (s.duel ? [[s.leagueId, duelSaid(s.duel)] as const] : [])) : []);
  const tale = facts.length ? tellNight(facts, { n, episode, colour: (id, name) => gameMark(id, name).color, said: Object.fromEntries(duels), calls: r?.calls }) : null;
  const games = tale && tale.cards.length > 1;
  const turns: Beat[] = !tale
    ? []
    : [...(games ? ["list"] : []), ...tale.cards.filter((c) => c.news || !games || c.id === opened).map((c) => c.id)].map((page) => ({ key: page === "list" ? "list" : `card-${page}`, page, node: null }));
  // (A game with a picture of its own: head to head's two sides.)
  const own = Object.fromEntries(
    (tale ? (r?.slides ?? []) : [])
      .filter((s) => duels.has(s.leagueId))
      .map((s) => [s.leagueId, <GameSlide key={s.leagueId} s={s} n={n} ends={over.has(s.leagueId)} />])
  );
  const openLine = (id: string) => {
    if (swiped.current || secondTap()) return;
    setOpened(id);
    setK(linesAt + 1 + told(id).findIndex((s) => s.leagueId === id));
  };
  const yours: Beat[] = !r
    ? []
    : tale
      ? [
          ...(nights.length ? [{ key: "nights", node: <NightBeat r={{ ...r, nights }} episode={episodeName} /> }] : []),
          ...turns,
          ...winners.map((p) => ({ key: `winner-${p.leagueId}`, node: <WinnerSlide p={p} /> })),
          ...(inAll.length ? [{ key: "together", node: <YourNight run lines={inAll} title={`Episodes ${together!.from} to ${n}`} onOpen={null} /> }] : []),
          ...(podiums.length > 1 ? [{ key: "season", node: <YourSeasonSlide podiums={podiums} ended={podiums[0].ep(n)} all={allGames} /> }] : []),
          ...asked.map((s) => ({ key: `asked-${s.leagueId}`, node: <GameSlide s={s} n={r.episode} open /> })),
        ]
    : hasSlides(r)
          ? [
              // Round 3: the night's one-episode games, ended tonight, one beat between them.
              ...(nights.length ? [{ key: "nights", node: <NightBeat r={{ ...r, nights }} episode={episodeName} /> }] : []),
              // A slide a game, every game in the page's order, each with its own lineup and table (l1-views-shape.md §6).
              ...(yourNight ? [{ key: "yours", node: <YourNight lines={lines} title={`Your night · ${lines.length} games`} onOpen={(id) => openLine(id)} /> }] : []),
              ...told(opened).map((s, i, all) => {
                // A lineup shared across games shows its rows once; a later slide names the first (the check's cold read).
                const key = (x: typeof s) => x.lineup?.starters.map((y) => `${y.name}:${y.points}`).join("|") ?? "";
                const first = key(s) ? all.slice(0, i).find((x) => key(x) === key(s) && x.night) : undefined;
                const same = first && s.night ? (first.name ?? first.lineup?.gameName ?? null) : null;
                return { key: `slide-${s.leagueId}`, duel: !!s.duel, node: <GameSlide s={s} n={r.episode} same={same} league={league} episode={episodeName} ends={podiums.some((p) => p.leagueId === s.leagueId)} card={cards?.leagues.has(s.leagueId) ? { seasonId: cards.seasonId, couchId: cards.couchId } : null} /> };
              }),
              ...onceEach(r.predictions).map((g) => ({ key: `game-${g.leagueId}-${g.gameType}`, node: <GameBeat g={g} /> })),
              // Games that end here: a winner's slide a game (every kind), then all of them in one when there's more than one.
              ...winners.map((p) => ({ key: `winner-${p.leagueId}`, node: <WinnerSlide p={p} /> })),
              ...(inAll.length ? [{ key: "together", node: <YourNight run lines={inAll} title={`Episodes ${together!.from} to ${n}`} onOpen={null} /> }] : []),
              ...(podiums.length > 1 ? [{ key: "season", node: <YourSeasonSlide podiums={podiums} ended={podiums[0].ep(n)} all={allGames} /> }] : []),
              ...asked.map((s) => ({ key: `asked-${s.leagueId}`, node: <GameSlide s={s} n={r.episode} open /> })),
            ]
          : [
              ...(r.lineup ? [{ key: "lineup", node: <LineupBeat r={r} /> }] : []),
              // Round 3: the night's one-episode games, ended tonight, one beat between them.
              ...(nights.length ? [{ key: "nights", node: <NightBeat r={{ ...r, nights }} episode={episodeName} /> }] : []),
              // Each other game a beat of its own, in its own measure (never one list of everything else).
              ...[...r.games, ...onceEach(r.predictions)].filter((g) => !nightIds.has(g.leagueId)).map((g) => ({ key: `game-${g.leagueId}-${g.gameType}`, node: <GameBeat g={g} /> })),
              ...(r.table ? [{ key: "table", node: <TableBeat r={r} ending={ending} toPlay={toPlay} endings={endings} /> }] : []),
            ];
  const picks: Beat[] = !picking
    ? []
    : (r?.picks ?? []).map((p) => ({ key: `pick-${p.leagueId}`, pick: p, node: <PickBeat p={p} read={came} {...picking} tail={episode} done={atEnd || picked.includes(p.leagueId)} /> }));
  const before: Beat[] = [...night, ...(r && gifs && !noGifs ? [{ key: "gifs", node: gifs.node, action: gifs.action }] : []), ...yours, ...picks];
  // It ends on your guesses; with none, on the list again, or on your one game's own card.
  const beats: Beat[] = !tale ? before : tale.guesses.length && (games || tale.called) ? [...before, { key: "guesses", page: "guesses", node: null }] : before.at(-1)?.page && games ? [...before, { key: "list-end", page: "list", node: null }] : before;
  const named = (b: Beat | undefined): string | null =>
    !b ? null : b.page === "list" ? "All games" : b.page === "guesses" ? "Your guesses" : b.page ? (tale?.cards.find((c) => c.id === b.page)?.game ?? null) : b.pick ? "Somebody new" : b.key.startsWith("winner") ? "Who won" : b.key === "season" ? "Your season" : b.key === "together" ? `Episodes ${together!.from} to ${n}` : "What you said";
  const last = k >= beats.length - 1;
  const at = Math.min(k, beats.length - 1);
  if (going && r) {
    // One that isn't there any more (the GIFs, not in yet; somebody picked for): the one before it.
    const i = beats.findIndex((b) => b.key === going.key);
    setGoing(null);
    setK(i >= 0 ? i : Math.max(0, Math.min(going.i, beats.length) - 1));
  }
  // Somebody to pick: its faces are what's tapped, so a tap beside them goes nowhere; Done or Later goes on.
  const pick = beats[at].pick && !atEnd && !picked.includes(beats[at].pick.leagueId) ? beats[at].pick : null;
  const pickDone = () => {
    if (!pick) return;
    setPicked([...picked, pick.leagueId]);
    if (!last) setK(at + 1);
  };
  const back = () => {
    if (going) return setGoing(null);
    // From one of the night's pages, back to the list of them.
    const list = beats.findIndex((b) => b.key === "list");
    if (beats[at].page && beats[at].page !== "list" && list >= 0) {
      setOpened(null);
      setK(list);
    }
    // From a slide its line opened, back to the lines.
    else if (opened && beats[at].key === `slide-${opened}`) {
      setOpened(null);
      setK(linesAt);
    } else if (at > 0) setK(at - 1);
    else onPrev?.();
  };
  // The phone's Back is this one, a card at a time, until there's none before it: then it leaves.
  useSheetHistory(at > 0 || !!onPrev || !!going, stay, back);
  // Said on the history's entry, once that step is there (after it, so its effect runs after that one's).
  const placing = useRef(onPlace);
  useEffect(() => void (placing.current = onPlace));
  const beatKey = beats[at].key;
  useEffect(() => {
    if (!going) placing.current?.(at > 0 ? { key: beatKey, i: at, opened } : null);
  }, [going, at, beatKey, opened]);
  const on = () => {
    // (Nothing to go on to until it's here: taps while it loaded used to skip the slides they never saw.)
    if (!r) return;
    if (pick) pickDone();
    // (A quiet game opened from the list goes back there.)
    else if (opened && beats[at].page === opened && !tale?.cards.find((c) => c.id === opened)?.news) back();
    else if (!last) setK(at + 1);
    else if (onNext) onNext();
    // The end's tap opens the rest of your games where the list was cut to the screen.
    else setAllGames(true);
  };
  // Whether its end was ever reached, read when it closes: left before it, Tonight offers it again.
  const ended = useRef(false);
  const ready = useRef(false);
  const skipped = useRef(false);
  const leftRef = useRef(onLeft);
  const endRef = useRef(onEnd);
  useEffect(() => {
    leftRef.current = onLeft;
    endRef.current = onEnd;
    ready.current = !!r;
    if (r && last && !ended.current) {
      ended.current = true;
      endRef.current?.();
    }
  });
  if (r && !gifs && !noGifs && (last || at >= night.length)) setNoGifs(true);
  useEffect(
    () => () => {
      if (ready.current && !skipped.current) leftRef.current?.(ended.current);
    },
    []
  );
  // The keys carry on from one episode of a run to the next.
  const stage = useRef<HTMLElement>(null);
  const [cameOn] = useState(!!run && (!run.first || atEnd));
  useEffect(() => {
    if (cameOn) stage.current?.focus({ preventScroll: true });
  }, [cameOn]);

  // One of the night's own pages: it has the whole screen, and its own way back and on.
  const page = beats[at].page ?? null;
  const openCard = (id: string) => {
    if (secondTap()) return;
    if (id === "guesses") return setK(beats.findIndex((b) => b.key === "guesses"));
    const quiet = !tale?.cards.find((c) => c.id === id)?.news;
    // (Its turn, or a place made for it among them: where they stand in the night is where they stand in `cards`.)
    setOpened(quiet ? id : null);
    setK(beats.findIndex((b) => b.key === "list") + 1 + (tale?.cards ?? []).filter((c) => c.news || c.id === id).findIndex((c) => c.id === id));
  };
  const opening = beats[at].key === "open" && !going && !!art?.artUrl;
  // (A head to head's slide is longer than a screen and has its own to open, so it scrolls; a tap anywhere else on it still goes on.)
  const duel = !!beats[at].duel;
  const lined = beats[at].key === "yours" || !!pick || duel;
  const Stage = (lined ? "div" : "button") as ElementType;
  // Your night's stage is another element: the keys carry on across it.
  const keyed = useRef(false);
  useEffect(() => {
    if (keyed.current) stage.current?.focus({ preventScroll: true });
  }, [lined]);
  // Each from its top, whatever the one before it was scrolled to.
  useEffect(() => {
    if (stage.current) stage.current.scrollTop = 0;
  }, [at]);
  if (page && tale)
    return (
      <div
        data-beat={beats[at].key}
        className="nd-beat min-h-0 flex-1"
        onClickCapture={(e) => (e.target as Element).closest("[data-next], [data-back], [data-skip], [data-row-of], [data-end]") && secondTap() && (e.preventDefault(), e.stopPropagation())}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          if (e.key === "ArrowLeft") back();
          else if (!last || onNext) on();
        }}
      >
        <NightPages
          // (Which episode this is, on every page, and which of how many in turn.)
          night={run && run.of > 1 ? { ...tale, episode: `${tale.episode}, ${run.at} of ${run.of}` } : tale}
          at={page}
          own={own}
          next={(p) => named(beats[beats.findIndex((b) => b.page === p) + 1])}
          before={at > 0 || !!onPrev}
          end={last ? <div data-end data-toast-floor className="flex flex-none flex-col gap-2.5 bg-background px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-3">{end}</div> : null}
          onOpen={openCard}
          onNext={on}
          onBack={back}
          onSkip={() => setK(beats.length - 1)}
        />
      </div>
    );
  return (
    <>
      {art?.artUrl && (
        <span
          aria-hidden
          data-reveal-art
          // (An episode's card after another's last slide: its picture comes up, never a cut from black.)
          className={`pointer-events-none absolute inset-0 -z-[1] transition-opacity duration-500 motion-reduce:transition-none ${opening ? "opacity-100" : "opacity-0"} ${run && !run.first ? "starting:opacity-0" : ""}`}
        >
          <ShowArt seasonId={art.seasonId} artUrl={art.artUrl} name={name} bare className="absolute inset-0 h-full w-full" />
          <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,10,16,.55)_0%,rgba(11,10,16,.2)_30%,rgba(11,10,16,.9)_56%,#0b0a10_72%)]" />
        </span>
      )}
      <div className="flex h-[calc(56px+env(safe-area-inset-top,0px))] flex-none items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top,0px)]">
        {/* Which episode this is, on every slide (the user, 2026-12-22: "so I'm not confused"), and which of how many in turn. */}
        <p data-reveal-head className="min-w-0 [text-shadow:0_1px_10px_rgba(0,0,0,.45)]">
          <span className={`type-caption block truncate text-detail tracking-[0.04em] ${opening ? "text-white/90" : "text-muted-foreground"}`}>{season && !league ? `${name} ${season}` : name}</span>
          <span className="mt-1 flex items-baseline gap-2.5">
            <span className="type-bar-title min-w-0 truncate">{episode}</span>
            {run && run.of > 1 && (
              <span data-reveal-run className={`type-small flex-none font-semibold ${opening ? "text-white/90" : "text-muted-foreground"}`}>
                {run.at} of {run.of}
              </span>
            )}
          </span>
        </p>
        {r && onSkipAll ? (
          <button
            type="button"
            data-reveal-skip-all
            onClick={() => {
              skipped.current = true;
              onSkipAll();
            }}
            className="-mr-2 h-11 flex-none px-2 text-row font-bold"
          >
            Skip all
          </button>
        ) : r && !last ? (
          <button type="button" onClick={() => setK(beats.length - 1)} className="-mr-2 h-11 flex-none px-2 text-row font-bold">
            Skip
          </button>
        ) : r && last ? (
          // The end's own way back is its last button (step 4's check: one way out, not Close and Back to the show).
          <span />
        ) : (
          <button type="button" onClick={onClose} className="-mr-2 h-11 flex-none px-2 text-row font-bold">
            Close
          </button>
        )}
      </div>
      <Stage
        ref={stage}
        // Your night's lines are buttons of their own, so its stage isn't one (the keys, and a tap anywhere else, still go on).
        {...(lined ? { role: "group", tabIndex: 0 } : { type: "button" as const })}
        data-stage
        data-taps-through
        aria-label={!r ? episode : !last ? `${episode}: next` : onNext ? "Next episode" : beats[at].key === "season" && !allGames ? "Show every game" : `${episode}: the last one`}
        aria-keyshortcuts="ArrowLeft ArrowRight"
        onPointerDown={(e: PointerEvent<HTMLElement>) => {
          keyed.current = false;
          swipe.current = { x: e.clientX, y: e.clientY };
          // Its end lands here even if the finger slides off the stage. (A line's tap is the line's.)
          if (!pick && !(e.target as Element).closest?.("[data-night-line], [data-reveal-duel] button")) e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerUp={(e: PointerEvent<HTMLElement>) => {
          const from = swipe.current;
          swipe.current = null;
          if (!from) return;
          const dx = e.clientX - from.x;
          const dy = e.clientY - from.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          swiped.current = true;
          if (dx > 0) back();
          else if (!last || onNext || pick) on();
        }}
        onPointerCancel={() => (swipe.current = null)}
        onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
          keyed.current = true;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            back();
          } else if ((e.key === "ArrowRight" && (!last || onNext)) || (lined && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget)) {
            e.preventDefault();
            on();
          }
        }}
        onClick={(e: MouseEvent<HTMLElement>) => {
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          if (pick || (e.target as Element).closest?.("button[data-night-line], [data-reveal-duel] button")) return;
          // At the left, back one; with nothing before it (or from the keyboard, which has no place), on, as anywhere else.
          const box = e.currentTarget.getBoundingClientRect();
          if (e.detail > 0 && e.clientX - box.left < box.width * BACK_ZONE && (at > 0 || onPrev)) back();
          else on();
        }}
        className={`flex min-h-0 flex-1 touch-pan-y flex-col px-4 text-left ${beats[at].pick || duel ? "overflow-y-auto" : "overflow-hidden"} ${beats[at].key === "open" ? "justify-end pb-6" : beats[at].key === "lineup" || /^(slide|winner|season|yours|together|pick)/.test(beats[at].key) ? "justify-start pt-6" : "justify-center"}`}
      >
        <div key={beats[at].key} data-beat={beats[at].key} aria-busy={(!r && !error) || undefined} className="nd-beat w-full">
          {beats[at].key.startsWith("slide-") && !duel ? <Fitted>{beats[at].node}</Fitted> : beats[at].node}
        </div>
      </Stage>
      {/* What's here comes up under a thumb that's tapping through: the second of a double tap isn't for it. */}
      <div data-toast-floor onClickCapture={(e) => secondTap() && (e.preventDefault(), e.stopPropagation())} className="flex flex-none flex-col gap-2.5 px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
        {(beats.length > 1 || nextUp) && (
          <div className={`relative flex items-center justify-center ${nextUp ? "min-h-11" : "my-2"}`}>
            <div className="flex gap-1.5" aria-hidden>
              {beats.map((b, i) => (
                <i key={b.key} className={`h-1 w-[22px] rounded-[2px] transition-colors ${i <= at ? "bg-foreground" : "bg-secondary"}`} />
              ))}
            </div>
            {nextUp && (
              <button type="button" data-run-next onClick={onNext} className="absolute right-0 flex h-11 items-center gap-0.5 text-row font-semibold">
                {nextUp}
                <ChevronRight className="-mr-1 size-[18px]" aria-hidden />
              </button>
            )}
          </div>
        )}
        {error && onRetry && (
          <Btn tone="must" wide data-reveal-retry onClick={onRetry}>
            Try again
          </Btn>
        )}
        {r && beats[at].action}
        {pick && picking && <PickBeatFoot p={pick} read={came} words={picking.words} onDone={pickDone} />}
        {last && r && !pick && end}
      </div>
    </>
  );
}

/** A game's slide, whole on the stage it's given: measured before it's painted, it says less while it runs past the foot (reveal-slides.tsx
 *  Tight), and again if the stage gets shorter under it (the last slide's buttons coming in). Its ladder takes what's left under the rest, a row
 *  at a time, so what's over it is what gives way, first for all the ladder's rows and then for the ones around you. */
function Fitted({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [tight, setTight] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    const stage = el?.closest<HTMLElement>("[data-stage]");
    if (!el || !stage) return;
    const look = () => {
      const ladder = el.querySelector<HTMLElement>("[data-ladder-needs]");
      const tall = ladder ? ladder.getBoundingClientRect().top - el.getBoundingClientRect().top + Number(ladder.dataset.ladderNeeds!.split(" ")[tight]) : el.offsetHeight;
      if (tight < 2 && tall > stage.clientHeight - parseFloat(getComputedStyle(stage).paddingTop)) setTight(tight + 1);
    };
    look();
    const ro = new ResizeObserver(look);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [tight]);
  return (
    <div ref={box} data-tight={tight || undefined}>
      <Tight.Provider value={tight}>{children}</Tight.Provider>
    </div>
  );
}

/** What a game at your own pace's reveal returned (couches.catchUpAll), as the reveal's beats read it: the night across its games, the same
 *  slides Replay plays (who beat whom, why, each table: the first telling said "+10.5 points" and only the second that you'd lost by 4), or,
 *  from an answer without it, who left, your lineup and each game's result. */
export function paceBeats(reveals: CatchUpReveal[], across: PaceNight | null = null): SeasonReveal {
  const first = reveals[0];
  if (across) return { episode: first.episode, finalAt: null, again: false, next: null, soFar: null, ...across };
  return {
    episode: first.episode,
    stage: "final",
    finalAt: null,
    again: false,
    out: first.out,
    happened: [],
    lineup: reveals.find((x) => x.lineup)?.lineup ?? null,
    games: reveals.flatMap((x) => (x.game ? [x.game] : [])),
    predictions: [],
    table: null,
    // A slide a game, each with its own lineup (no table: the catch-up reveal doesn't carry one).
    slides: reveals.map((x) => ({ leagueId: x.leagueId, lineup: x.lineup, game: x.game, table: null })),
    next: null,
    soFar: null,
    summary: null,
  };
}

/**
 * A game at your own pace's reveal, full screen (step 4: one reveal, the same showcase, not a sheet): the beats of what each
 * game's catch-up reveal returned, and `end`, the way on (the next episode's move, Done for now, how you finished).
 */
export function PaceRevealScreen({ show, reveals, night = null, end, from = null, onPlace, onClose }: { show: ShowData; reveals: CatchUpReveal[] | null; night?: PaceNight | null; end: ReactNode; from?: { card: Card | null } | null; onPlace?: (card: Card | null) => void; onClose: () => void }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const play = useRevealPlay(show, show.header?.seasonId ?? "", show.header ? (reveals ?? []).map((x) => x.leagueId) : []);
  if (!mounted) return null;
  const name = (show.header?.show.name ?? "The show").replace(/^The /, "");
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-hidden={!reveals}
      aria-label="The reveal"
      data-pace-reveal-screen
      className={`dark nd-fixed-x fixed inset-y-0 z-[75] isolate flex flex-col bg-[#0b0a10] text-foreground transition-[opacity,visibility] duration-300 motion-reduce:transition-none ${
        reveals ? "visible opacity-100" : "invisible opacity-0"
      }`}
    >
      {/* (Before its cards, whose own Backs are over this one.) */}
      {reveals && reveals.length > 0 && <BackCloses onClose={onClose} />}
      {reveals && reveals.length > 0 && (
        <Beats
          key={reveals[0].episode}
          name={name}
          season={seasonWord(show.header) || null}
          n={reveals[0].episode}
          r={paceBeats(reveals, night)}
          airAt={night?.airAt ?? null}
          endings={endingsOf(play, Math.max(...reveals.map((x) => x.episode)))}
          podiums={podiumsOf(play, Math.max(...reveals.map((x) => x.episode)), endWords(show))}
          error={null}
          // (A sport's own word for its week, on every slide.)
          episodeName={show.header?.sportsLeague ? epTitle(show.words, reveals[0].episode, "long") : null}
          league={show.header?.sportsLeague ?? null}
          cards={cardsOf(show, play)}
          art={show.header ? { seasonId: show.header.seasonId, artUrl: show.header.show.backdropUrl || show.header.show.artUrl } : null}
          picking={show.header ? { seasonId: show.header.seasonId, words: show.words } : null}
          end={end}
          from={from}
          onPlace={onPlace}
          onClose={onClose}
        />
      )}
    </div>,
    document.body
  );
}

/** The phone's Back on its first card: back to the page it opened over. */
function BackCloses({ onClose }: { onClose: () => void }) {
  useSheetHistory(true, onClose);
  return null;
}

// ---------- the beats ----------

/** The season's games won on a bingo card, for their slides. */
const cardsOf = (show: ShowData, play: GameView[]) =>
  show.header ? { seasonId: show.header.seasonId, couchId: show.solo ? null : (show.couch?.id ?? null), leagues: new Set(play.filter((g) => g.page.main === "card").map((g) => g.leagueId)) } : null;

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function Kicker({ children }: { children: ReactNode }) {
  return <span className="type-kicker mb-3 block text-muted-foreground">{children}</span>;
}

/** Every game an episode's reveal covers, once each, in the order its beats play: a slide a game says them all (a second game with a lineup, or one
 *  by its table alone, isn't in the lists apart). */
export function gamesIn(r: SeasonReveal): string[] {
  const names = hasSlides(r)
    ? [...(r.nights ?? []).map((g) => g.name), ...r.slides!.map((s) => s.name ?? s.table?.gameName ?? s.lineup?.gameName ?? s.game?.gameName), ...r.predictions.map((g) => g.gameName)]
    : [r.lineup?.gameName, ...r.games.map((g) => g.gameName), ...r.predictions.map((g) => g.gameName), r.table?.gameName];
  return [...new Set(names.filter((x): x is string => !!x))];
}

const gamesOf = (r: SeasonReveal | null) => (r ? gamesIn(r) : []);

/** "Mon, Nov 16": the night it aired. */
const nightOf = (at: string | null | undefined) => (at ? new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : null);

/**
 * The first beat, over the show's art: "Last time on" the show, which episode (its title now that you've seen it, and its night), and
 * every game it covers, named before the first result (Phase 0's R5: the consequence said, not small print). An early reveal's final
 * scores: "Final scores are in". `next`: one after another in turn, whose card is the episode itself. It stands from the first frame,
 * before its answer is in (`r` null), and says so when it can't be had. `episode`: by the show's or the sport's own name for it ("Week 4").
 */
function Opener({ n, r, name, airAt, covers, replay, episode, sport, next, error }: { n: number; r: SeasonReveal | null; name: string; airAt: string | null; covers: string[]; replay?: boolean; episode: string; sport: boolean; next: boolean; error: string | null }) {
  const finalWords = useFinalLine(r?.stage, r?.finalAt);
  const games = r ? gamesIn(r) : covers;
  const title = sport ? null : boxTitle(r?.title);
  const say = useSay();
  const finale = !sport && !say.one && !!r?.out.some((o) => finishedAs(o));
  const night = sport ? null : nightOf(airAt);
  const about = [finale ? "The finale" : null, title, night].filter(Boolean).join(" · ");
  const early = r?.stage === "early" ? `Early results: who went home. ${finalWords ? `${finalWords}.` : `${r.lineup?.gameName ?? "The game"}'s full scores come later.`}` : null;
  // (One after another says it beside its night, a line it has either way: nothing moves as the rest comes in.)
  const loading = !r && !error;
  const hint = !r ? (next ? null : "Loading…") : [early, next ? null : "Tap anywhere to go on"].filter(Boolean).join(" ");
  const pulse = "animate-pulse motion-reduce:animate-none";
  return (
    // The toast rises above these words, never over them (Undo on "You're through Episode 7" hid the show's name).
    <div data-reveal-opener={n} data-toast-floor className="mt-auto pb-2 [text-shadow:0_2px_18px_rgba(0,0,0,.55)]">
      {r?.again && r.stage === "final" && !replay ? (
        <h2 className="type-caption italic leading-[.92]">
          <span className="block text-[56px]">
            Final scores
            <br />
            are in
          </span>
          <span className="mt-2 block text-headline-card leading-none text-white/90">{episode}</span>
        </h2>
      ) : (
        <h2 className="type-caption italic leading-[.92] [overflow-wrap:anywhere]">
          {/* "Last time on" is a show's (TV's) idiom; a sport's week says its results (lane 6 part 46: sports aren't shows), and so does a show that's one night. */}
          {!next && <span className="mb-1.5 block text-headline-card leading-none text-white/85">{sport || say.one ? "Results from" : "Last time on"}</span>}
          <span className="block text-[60px]">{next ? episode : name}</span>
          {!next && !say.one && <span className="mt-2 block text-headline-card leading-none text-white/90">{episode}</span>}
        </h2>
      )}
      {(about || (next && loading)) && (
        <p data-reveal-about className="type-head mt-2.5 [text-wrap:balance]">
          {about}{" "}
          {next && loading && <span className={`${about ? "ml-2.5" : ""} text-row font-normal text-white/80 ${pulse}`}>Loading…</span>}
        </p>
      )}
      {games.length > 0 && (
        <p data-reveal-covers className="mt-3 text-body leading-snug text-white/90">
          {games.length === 1 ? games[0] : `Every game: ${games.join(" · ")}`}
        </p>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-body font-semibold leading-snug">
          {error}
        </p>
      ) : (
        hint && <p className={`mt-3 text-row text-white/80 ${r ? "" : pulse}`}>{hint}</p>
      )}
    </div>
  );
}

/**
 * In this episode: the episode's write-up (Fill in what happened), what a show with nobody going home still has to reveal. Read
 * as the show's own "previously on" (the user, 2026-11-02: bolder, a little delight, still minimal): its first sentence the lede,
 * big and bold, then the rest landing a sentence at a time, at a voiceover's pace (new.css nd-recap-line; all at once under
 * reduced motion). No new colour: the lede in the foreground, the rest muted. `episode`: a sport's own name for its week ("In Week 14").
 */
function Recap({ r, episode = null }: { r: SeasonReveal; episode?: string | null }) {
  const say = useSay();
  const [lede = "", ...rest] = sentencesOf(r.summary ?? "");
  return (
    <div data-reveal-recap>
      <Kicker>{episode ? `In ${episode}` : say.one ? "What happened" : "In this episode"}</Kicker>
      <p
        className={`nd-recap-line line-clamp-5 font-bold leading-[1.15] tracking-[-0.01em] [text-wrap:balance] ${lede.length > 110 ? "text-[23px]" : "text-[28px]"}`}
        style={{ ["--i" as string]: 0 }}
      >
        {lede}
      </p>
      {rest.length > 0 && (
        <div className="mt-4 line-clamp-[9] text-[17px] leading-relaxed text-muted-foreground">
          {rest.map((t, i) => (
            <span key={i} className="nd-recap-line mt-1.5 block" style={{ ["--i" as string]: i + 1 }}>
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- the plates (the user, 2026-11-19: "Missing some name plates that would go well here") ----------
// Everyone the reveal names is a plate: their face over a caption strip, their tribe's colour on its angled end (the merge's once
// merged: one colour across the row says it). It builds like a broadcast lower third: the photo comes up, the strip wipes across,
// the colour lands last; a fate (Out, Survived) wipes onto the photo once the plate is up (new.css nd-plate, nd-strip, nd-fate-*).

type Plated = { name: string; photo: string | null; tribe?: { name: string; colour: string } | null };
type Fate = "in" | "out" | "gone" | "won";

// Wedge and FateTag: the plate's parts, shared with any player plate (ui/plate-parts.tsx).

/** A beat's section tag (Reward, Immunity): the quiet angled tag, wiped in. */
function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="nd-wipe inline-flex">
      <span className="type-caption flex h-7 items-center bg-quiet-tag pl-2.5 pr-5 text-body-small tracking-[0.04em] text-quiet-tag-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_10px)_100%,0_100%)]">
        {children}
      </span>
    </span>
  );
}

/** When a plate's fate lands: once the plate is up, an exit a beat later than old news (the photo greys with it). */
const fateAt = (i: number, fate?: Fate) => `${Math.min(i, 9) * 70 + 120 + (fate === "out" ? 820 : 380)}ms`;

/** One face in a row of them: the photo, the strip with the first name, the colour; greyed with its episode once gone. */
function PlateTile({ f, i, fate, tag, dense }: { f: Plated; i: number; fate?: Fate; tag?: string; dense?: boolean }) {
  const gone = fate === "gone";
  return (
    <div
      data-plate={first(f.name)}
      data-fate={fate}
      className={`nd-plate min-w-0 ${fate === "out" ? "nd-fate-out" : ""}`}
      style={{ ["--i" as string]: i, ["--fate" as string]: fateAt(i, fate) }}
    >
      <div className="relative overflow-hidden rounded-t-[3px] bg-secondary">
        <Face src={f.photo} name={f.name} out={gone} className={`aspect-[4/5] w-full text-[28px] ${gone ? "opacity-55" : ""}`} />
        {tag && <FateTag tone={fate === "out" ? "live" : fate === "won" ? "good" : "quiet"}>{tag}</FateTag>}
      </div>
      <div className={`nd-strip relative flex h-[26px] items-center overflow-hidden rounded-b-[3px] bg-plate text-plate-foreground [container-type:inline-size] ${dense ? "pl-1.5 pr-[15px]" : "pl-2 pr-[17px]"}`}>
        {/* Whole, never "Sharon…": a long name steps down to the plate's own width (the container's), to 10 px, then takes two lines. */}
        <b className={`type-caption name-gap min-w-0 leading-none ${dense ? "text-detail" : "text-row"} ${gone ? "text-plate-muted" : ""}`} style={first(f.name).length > 6 ? { fontSize: `clamp(10px, calc(100cqw / ${(first(f.name).length * 0.6).toFixed(1)}), ${dense ? 13 : 16}px)` } : undefined}>
          {first(f.name)}
        </b>
        <Wedge colour={f.tribe?.colour} />
      </div>
    </div>
  );
}

/** One winner on their own: a lower third, the face beside a plate with their name big and their tribe under it. */
function PlateHero({ f, i, n }: { f: Plated; i: number; /** What they scored, or where they came. */ n?: string }) {
  return (
    <div data-plate={first(f.name)} className="nd-plate flex h-[112px] items-stretch shadow-plate" style={{ ["--i" as string]: i }}>
      <Face src={f.photo} name={f.name} className="aspect-[4/5] h-full flex-none rounded-l-[3px] text-[40px]" />
      <div className={`nd-strip relative flex min-w-0 flex-1 justify-center overflow-hidden rounded-r-[3px] bg-plate pl-4 text-plate-foreground ${n ? "items-center gap-3 pr-4" : "flex-col pr-9"}`}>
        <span className={n ? "min-w-0 flex-1" : "contents"}>
          <b className="type-caption block text-[44px] leading-[.9]">
            {/* (Beside a number a pair takes two lines, never a name smaller than whoever came second's.) */}
            <FitLine two className="name-gap" sizes={[44, 38, 32, 28]} {...(n ? { least: 21, leading: 0.95 } : {})}>{first(f.name)}</FitLine>
          </b>
          {f.tribe && <small className="mt-1.5 block truncate text-body-small font-semibold text-plate-muted">{f.tribe.name}</small>}
        </span>
        {n ? <b data-hero-n className="type-num flex-none text-headline leading-none">{n}</b> : <Wedge colour={f.tribe?.colour} wide />}
      </div>
    </div>
  );
}

/** A tribe that won as one: its name on the plate, who won it as a stack of faces, its colour on the end. */
function TribePlate({ name, colour, members, i }: { name: string; colour: string | null; members: Plated[]; i: number }) {
  const shown = members.slice(0, 5);
  return (
    <div data-plate-tribe={name} className="nd-plate" style={{ ["--i" as string]: i }}>
      <div className="nd-strip relative flex h-[60px] items-center gap-3 overflow-hidden rounded-[3px] bg-plate pl-4 pr-9 text-plate-foreground shadow-plate">
        <b className="type-caption min-w-0 flex-1 leading-none"><FitLine two sizes={[30, 26, 23, 20, 18]} least={14} leading={0.95}>{name}</FitLine></b>
        {shown.length > 0 && (
          <span className="flex flex-none items-center -space-x-2.5">
            {shown.map((m) => (
              <Face key={m.name} src={m.photo} name={m.name} className="size-9 rounded-[3px] text-row ring-2 ring-plate" />
            ))}
            {members.length > shown.length && (
              <span className="type-caption grid size-9 place-items-center rounded-[3px] bg-plate-foreground text-body-small text-plate ring-2 ring-plate">+{members.length - shown.length}</span>
            )}
          </span>
        )}
        <Wedge colour={colour} wide />
      </div>
    </div>
  );
}

/** What the show sprang on everybody in this episode: what changed, as big as a stage's name, then what it means for each of your games it touches. */
function Sprung({ s }: { s: NonNullable<NonNullable<SeasonReveal["night"]>["sprung"]> }) {
  return (
    <div data-reveal-sprung>
      <h2 className="nd-recap-line type-caption text-headline italic leading-[.95] [text-wrap:balance]" style={{ ["--i" as string]: 0 }}>
        {s.says}
      </h2>
      {s.means.length > 0 && (
        <ul className="mt-6 flex flex-col gap-4">
          {s.means.map((m, i) => (
            <li key={m.game} data-sprung-game={m.game} className="nd-recap-line" style={{ ["--i" as string]: i + 1 }}>
              <b className="type-row block">{m.game}</b>
              <span className="mt-0.5 block text-body leading-snug text-foreground/90">{m.line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A stage of the season that begins with this episode: its own name, big, and one line on what's different from tonight (lib/game/stage-line.ts), then
 *  who's with whom from it on, pairs as the tiles they are everywhere, teams as plates. */
function NewStage({ b }: { b: NonNullable<NonNullable<SeasonReveal["night"]>["began"]> }) {
  const pairs = arePairs(b.groups);
  return (
    <div data-reveal-began={b.name}>
      <h2 className="nd-recap-line type-caption italic leading-[.92]" style={{ ["--i" as string]: 0 }}>
        <span className="block">
          <FitLine two sizes={[60, 52, 44, 38]}>{b.name}</FitLine>
        </span>
      </h2>
      {b.about && (
        <p className="nd-recap-line type-head mt-3 leading-snug text-foreground/90 [text-wrap:balance]" style={{ ["--i" as string]: 1 }}>
          {b.about}
        </p>
      )}
      {pairs ? (
        <div data-pairs={b.groups.length} className="mt-5 grid grid-cols-3 gap-x-2.5 gap-y-3">
          {b.groups.map((g) => (
            <PairTile key={g.name} px={12} pair={{ name: g.name, people: g.people.map((p) => ({ name: p.name, first: first(p.name), photo: p.photo })) }} />
          ))}
        </div>
      ) : (
        b.groups.length > 0 && (
          <div className="mt-5 flex flex-col gap-2.5">
            {b.groups.map((g, i) =>
              g.people.length > 2 ? (
                <TribePlate key={g.name} name={g.name} colour={g.colour} members={g.people} i={i} />
              ) : (
                // One or two moved over: who, and to where ("Ramsay moves a chef to the other kitchen").
                g.people.map((p) => (
                  <div key={p.name} data-moved={p.name} className="nd-plate flex items-center gap-3" style={{ ["--i" as string]: i }}>
                    <Face src={p.photo} name={p.name} className="size-14 flex-none rounded-[3px] text-num" />
                    <span className="min-w-0">
                      <b className="type-row block">{first(p.name)}</b>
                      <small className="type-small block text-muted-foreground">Now on {g.name}</small>
                    </span>
                  </div>
                ))
              )
            )}
          </div>
        )
      )}
    </div>
  );
}

/** Whoever led something everybody's put in order by: the one in front as a win's lower third, with the score or their place, the next two in a row
 *  under it. Three level at the top are a row each. */
function BoardTop({ b, i }: { b: NonNullable<NonNullable<SeasonReveal["night"]>["boards"]>[number]; i: number }) {
  const said = (r: (typeof b.top)[number]) => (b.kind === "score" ? String(Math.round(r.n * 10) / 10) : ordinal(r.place));
  const led = b.top.filter((r) => r.place === 1);
  const big = led.length < 3 ? led : [];
  return (
    <section data-reveal-board={b.label} className="flex flex-col gap-2">
      <div>
        <Tag>{b.label}</Tag>
      </div>
      {big.map((r, at) => (
        <PlateHero key={r.face.name} f={r.face} i={i + at} n={said(r)} />
      ))}
      <ul className="flex flex-col gap-2">
        {b.top.slice(big.length).map((r, at) => (
          <li key={r.face.name} data-plate={first(r.face.name)} className="nd-plate" style={{ ["--i" as string]: i + big.length + at }}>
            <span className="nd-strip relative flex h-[60px] items-center gap-3 overflow-hidden rounded-[3px] bg-plate pr-4 text-plate-foreground shadow-plate">
              <Face src={r.face.photo} name={r.face.name} className="aspect-square h-full flex-none text-num" />
              <b className="type-caption min-w-0 flex-1 text-num-lead leading-none">
                <FitLine className="name-gap" sizes={[26, 24, 22, 20, 18, 16]}>{first(r.face.name)}</FitLine>
              </b>
              <b className="type-num flex-none text-num-lead">{said(r)}</b>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What happened: each headline win under its tag, its winners as plates (one alone a lower third; a tribe a plate of its own), then whoever led what
 *  puts everybody in order that night (`boards`). */
function Challenges({ r, boards = [] }: { r: SeasonReveal; boards?: NonNullable<SeasonReveal["night"]>["boards"] }) {
  const people = (h: SeasonReveal["happened"][number]): Plated[] =>
    h.winners.filter((w) => !w.members && !w.colour).map((w) => w.face ?? { name: w.name, photo: null, tribe: null });
  let i = 0;
  return (
    <div data-reveal-happened>
      <Kicker>What happened</Kicker>
      <div className="flex flex-col gap-5">
        {r.happened.map((h) => {
          const tribes = h.winners.filter((w) => w.members || w.colour);
          const who = people(h);
          // One colour across the row (after the merge, everyone's) is said once, beside the tag.
          const shared = who.length > 1 && who.every((p) => p.tribe && p.tribe.name === who[0].tribe?.name) ? who[0].tribe! : null;
          // Four across, two rows at most; a bigger win (a big team challenge) packs five across.
          const many = who.length > 8;
          const cap = many ? 10 : 8;
          const shown = who.length > cap ? who.slice(0, cap - 1) : who;
          return (
            <section key={h.label} data-happened={h.label} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <Tag>{h.label}</Tag>
                {shared && (
                  <span className="nd-wipe flex min-w-0 items-center gap-1.5 text-detail font-semibold text-muted-foreground" data-shared-tribe={shared.name}>
                    <i aria-hidden className="h-3 w-4 flex-none [clip-path:polygon(5px_0,100%_0,calc(100%_-_5px)_100%,0_100%)]" style={{ background: shared.colour }} />
                    <span className="truncate">{shared.name}</span>
                  </span>
                )}
              </div>
              {tribes.map((t) => (
                <TribePlate key={t.name} name={t.name} colour={t.colour} members={t.members ?? []} i={i++} />
              ))}
              {who.length === 1 ? (
                <PlateHero f={who[0]} i={i++} />
              ) : (
                who.length > 1 && (
                  <div className={`grid gap-2 ${many ? "grid-cols-5" : "grid-cols-4"}`}>
                    {shown.map((p) => (
                      <PlateTile key={p.name} f={p} i={i++} dense={many} />
                    ))}
                    {who.length > shown.length && (
                      <span className="type-caption grid aspect-[4/5] place-items-center rounded-[3px] bg-secondary text-[22px] text-muted-foreground">+{who.length - shown.length}</span>
                    )}
                  </div>
                )
              )}
            </section>
          );
        })}
        {boards.map((b) => (
          <BoardTop key={b.label} b={b} i={i++} />
        ))}
      </div>
    </div>
  );
}

/** One face the night turned on, a slide's own size (two or more: half each), with how it went for them on it and what's to say under their name. */
function NightPlate({ c, two, tag, data, children }: { c: { name: string; photo: string | null; tribe?: { colour?: string | null } | null }; two: boolean; tag: ReactNode; data: Record<string, string>; children?: ReactNode }) {
  return (
    <div {...data} className="nd-vote overflow-hidden rounded-[4px] bg-plate text-plate-foreground shadow-plate">
      <div className="relative">
        <Face src={c.photo} name={c.name} className={`w-full ${two ? "aspect-[3/4] text-[48px]" : "aspect-square max-h-[48dvh] text-[80px]"}`} />
        {tag}
      </div>
      <div className="relative px-3 pb-3 pr-9 pt-2">
        <b className={`type-caption name-gap block leading-none ${two ? "text-[22px]" : "text-[34px]"}`}>{c.name}</b>
        {children}
        <Wedge colour={c.tribe?.colour} wide />
      </div>
    </div>
  );
}

/** Whoever came back into the game that night: their plate in colour, as who went home has theirs, and how long they were gone. */
function BackCards({ r }: { r: SeasonReveal }) {
  const say = useSay();
  const back = r.back!;
  const two = back.length > 1;
  return (
    <div className={two ? "grid grid-cols-2 gap-2.5" : ""}>
      {back.map((c) => (
        <NightPlate key={c.id} c={c} two={two} data={{ "data-back": c.name }} tag={<FateTag tone="good" big>Back in the game</FateTag>}>
          <small className="mt-1 block text-sm text-plate-muted">{c.left === r.episode ? "Left and came back tonight" : `Out since ${say.ep(c.left)}`}</small>
          {c.mine && <small data-back-mine className="mt-1 block text-sm font-semibold">Still on your team</small>}
        </NightPlate>
      ))}
    </div>
  );
}

/** Whose team they were on, under their name: your bench's cost you nothing, and with several games, which. */
function OnTeam({ c, many, className }: { c: SeasonReveal["out"][number]; many: boolean; className: string }) {
  return onTeamWords(c.on, many).map((x) => (
    <small key={x} data-out-mine className={className}>
      {x}
    </small>
  ));
}

function VoteCards({ r }: { r: SeasonReveal }) {
  const say = useSay();
  const many = gamesIn(r).length > 1;
  if (!r.out.length) {
    return (
      <div>
        <Kicker>{say.Ep(r.episode)}</Kicker>
        <h2 className="type-caption text-[48px] italic leading-[.95]">Nobody went home</h2>
      </div>
    );
  }
  // The finale (round e3r §6; E3: the show's winner was cropped off the slide): the winner first, as the hero card, everyone else
  // under it in smaller cards, all of it inside the phone's screen. Two who share it (The Traitors) stand side by side.
  // The winner by the format's end (lib/game/finished.ts), not by a place: a final of two has its winner too (the release 1.2 finale fix).
  const winners = whoWon(r.out);
  if (winners.length) {
    const rest = r.out.filter((c) => !winners.includes(c)).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
    // "On your team" marks something only when some aren't (round e3r check: all five said it).
    const mixed = r.out.some((c) => c.mine) && r.out.some((c) => !c.mine);
    const cols = rest.length === 4 ? "grid-cols-2" : rest.length >= 3 ? "grid-cols-3" : "grid-cols-2";
    return (
      <div data-out-finale className="flex flex-col gap-2.5">
        <div className={winners.length > 1 ? "grid grid-cols-2 gap-2.5" : ""}>
          {winners.map((winner) => (
            <div key={winner.id} data-out={winner.name} data-out-winner className="nd-vote overflow-hidden rounded-[4px] bg-plate text-plate-foreground shadow-plate">
              <div className="relative">
                <Face src={winner.photo} name={winner.name} className={`max-h-[30dvh] w-full ${winners.length > 1 ? "aspect-[4/5] text-headline" : "aspect-[16/10] text-[64px]"}`} />
                <span className="type-caption absolute bottom-0 left-0 bg-good py-1.5 pl-3 pr-6 text-row tracking-[0.04em] text-good-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_12px)_100%,0_100%)]">
                  Won{winners.length === 1 && winner.method && !/^won\b|\bwinners?$/i.test(winner.method) ? ` · ${winner.method}` : ""}
                </span>
              </div>
              <div className="relative px-3 pb-3 pr-9 pt-2">
                <b className={`type-caption name-gap block leading-none ${winners.length > 1 ? "text-num" : "text-[34px]"}`}>{winner.name}</b>
                {wasA(winner.role, winner.method) && <small data-was={winner.role} className="mt-1 block text-sm font-semibold">{upper(wasA(winner.role, winner.method)!)}</small>}
                {winner.mine && mixed && <small className="mt-1 block text-sm font-semibold text-plate-foreground">On your team</small>}
                <Wedge colour={winner.tribe?.colour} wide />
              </div>
            </div>
          ))}
        </div>
        <div className={`grid gap-2 ${cols}`}>
          {rest.map((c) => (
            <div key={c.id} data-out={c.name} className="nd-vote overflow-hidden rounded-[4px] bg-plate text-plate-foreground shadow-plate">
              <div className="relative">
                <Face src={c.photo} name={c.name} className={`w-full text-[32px] ${cols === "grid-cols-2" ? "aspect-[4/3]" : "aspect-square"}`} />
                {/* Reaching the end isn't going home (finish.ts): a finalist's place on the quiet tag, red only for who was knocked out. */}
                <span className={`type-kicker absolute bottom-0 left-0 py-0.5 pl-2 pr-4 [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)] ${c.knocked ? "bg-live text-live-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>
                  {c.place ? ordinal(c.place) : "Out"}
                </span>
              </div>
              <div className="px-2 pb-2 pt-1.5">
                <b className="type-caption block text-body leading-none">
                  <FitName px={16}>{first(c.name)}</FitName>
                </b>
                <small className="mt-0.5 block text-[11.5px] leading-tight text-plate-muted">{[c.mine && mixed ? "On your team" : (c.method ?? "Out").replace(/,.*$/, ""), wasA(c.role, c.method)].filter(Boolean).join(" · ")}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  // A season nobody wins, over: whoever was there at the end of it, then anyone who left that night. Nobody here "went home".
  const ends = endsOf(r.out);
  if (ends.length) {
    const left = r.out.filter((c) => finishedAs(c) !== "end");
    return (
      <div data-out-ends={ends.length} className="flex flex-col gap-5">
        {ends.map((x) => (
          <section key={x.how}>
            <h2 className="type-caption text-headline italic leading-[.95]">{x.said}</h2>
            <ul className="mt-3 grid grid-cols-4 gap-2">
              {[...x.people].sort((a, b) => Number(!!b.mine) - Number(!!a.mine)).slice(0, 16).map((c) => (
                <li key={c.id} data-out={c.name} className="min-w-0">
                  <Face src={c.photo} name={c.name} className="aspect-square w-full rounded-[3px] text-num" />
                  <b className="mt-1 block text-detail font-semibold leading-tight">
                    <FitName px={13}>{first(c.name)}</FitName>
                  </b>
                  {c.mine && <small className="block text-badge font-semibold leading-tight text-muted-foreground">On your team</small>}
                </li>
              ))}
            </ul>
            {x.people.length > 16 && <p className="mt-2 text-body-small text-muted-foreground">And {x.people.length - 16} more</p>}
          </section>
        ))}
        {left.length > 0 && <VoteCards r={{ ...r, out: left }} />}
      </div>
    );
  }
  // A night dozens go (Beast Games): how many, then who, yours first. Fourteen screens of plates say nothing.
  if (r.out.length > 8) {
    const how = alike(r.out);
    const sorted = [...r.out].sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || a.name.localeCompare(b.name));
    const shown = sorted.length > 32 ? sorted.slice(0, 30) : sorted;
    return (
      <div data-out-crowd={r.out.length}>
        <Kicker>{say.Ep(r.episode)}</Kicker>
        <h2 className="type-caption text-headline italic leading-[.95]">{r.out.length} went home</h2>
        {how && <p className="mt-1.5 text-body text-muted-foreground">{how}</p>}
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1">
          {shown.map((c) => (
            <li key={c.id} data-out={c.name} className={`min-w-0 text-body-small leading-snug ${c.mine ? "font-extrabold" : "text-foreground/85"}`}>
              {c.name}
              {c.mine && <OnTeam c={c} many={many} className="block text-detail font-semibold text-muted-foreground" />}
            </li>
          ))}
        </ul>
        {shown.length < sorted.length && <p className="mt-2 text-body-small text-muted-foreground">And {sorted.length - shown.length} more</p>}
      </div>
    );
  }
  const two = r.out.length > 1;
  return (
    <div className={two ? "grid grid-cols-2 gap-2.5" : ""}>
      {r.out.map((c) => (
        <NightPlate
          key={c.id}
          c={c}
          two={two}
          data={{ "data-out": c.name }}
          tag={
            // Red only for someone knocked out (lib/game/exits.ts): a finalist leaving keeps the quiet tag.
            <span className={`type-caption absolute bottom-0 left-0 py-1.5 pl-3 pr-6 text-row tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_12px)_100%,0_100%)] ${c.knocked ? "bg-live text-live-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>
              {c.method ?? exitTag(c).word}
            </span>
          }
        >
          {wasA(c.role, c.method) && <small data-was={c.role} className="mt-1 block text-sm font-semibold">{upper(wasA(c.role, c.method)!)}</small>}
          {c.place && <small className="mt-1 block text-sm text-plate-muted">Finished {ordinal(c.place)}</small>}
          {c.mine && <OnTeam c={c} many={many} className="mt-1 block text-sm font-semibold leading-snug" />}
        </NightPlate>
      ))}
    </div>
  );
}

/** Your lineup's night as data (data round 3's ledger): each starter's points as a bar on one signed scale (negatives to the left
 *  of zero, zero a dot, at least four points wide so one small week doesn't fill it), what they did under the name, the total big. */
function LineupBeat({ r }: { r: SeasonReveal }) {
  const say = useSay();
  const l = r.lineup!;
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const pts = l.starters.map((s) => s.points);
  const lo = Math.min(0, ...pts);
  const hi = Math.max(0, ...pts);
  const span = Math.max(4, hi - lo);
  const zero = (-lo / span) * 100;
  // The episode's total is the headline, at the top, the rows under it (round e3r §6; E3: the top 40% of the slide was empty black).
  return (
    <div data-reveal-lineup>
      <Kicker>{l.gameName}</Kicker>
      <div data-reveal-total className="mb-4 flex items-end gap-3">
        <b className="type-num text-[96px] leading-[0.78]">{signed(l.total)}</b>
        <small className="pb-1 text-row leading-tight text-muted-foreground">{l.soFar ? "so far · full scores to come" : `in ${say.ep(r.episode)}`}</small>
      </div>
      <div className="flex flex-col gap-2">
        {l.starters.map((s, i) => {
          const w = (Math.abs(s.points) / span) * 100;
          return (
            <div key={s.name} style={{ ["--i" as string]: i }} className="nd-beat-row grid grid-cols-[48px_1fr_112px] items-center gap-3 rounded-[4px] bg-card p-2">
              {/* Their tribe's colour on the face's corner, the plates' angled end at a row's size (the merge's once merged). */}
              <span className="relative size-12 flex-none overflow-hidden rounded-[3px]">
                <Face src={s.photo} name={s.name} className="size-12" />
                {s.captain && <CaptainTag times={s.captain} />}
                {s.tribe && (
                  <i
                    aria-hidden
                    data-wedge={s.tribe.colour}
                    className="absolute bottom-0 right-0 h-3 w-[18px] [clip-path:polygon(6px_0,100%_0,100%_100%,0_100%)]"
                    style={{ background: s.tribe.colour }}
                  />
                )}
              </span>
              <span className="min-w-0">
                <b className="block truncate text-body">{first(s.name)}</b>
                {/* The reason whole, on two lines; the biggest thing first (going home leads); a backup who came in says whom for. */}
                <small className="line-clamp-2 text-detail leading-snug text-muted-foreground">
                  {s.captain ? `Captain ×${s.captain} · ` : ""}
                  {s.cameInFor ? `In for ${first(s.cameInFor.name)}${s.cameInFor.episode ? `, gone ${say.ep(s.cameInFor.episode, "short")}` : ""} · ` : ""}
                  {(() => {
                    const gone = r.out.find((o) => o.name === s.name);
                    // Each reason once: a label another one already says more of goes ("Finalist" beside "Finalist with no jury votes").
                    const parts = (s.why || "").split(" · ").filter(Boolean);
                    const why = parts.filter((p, i) => !parts.some((q, j) => j !== i && q.length > p.length && q.startsWith(p))).join(" · ") || "Nothing scored";
                    return gone && !/(voted out|went home|eliminated|evacuated|quit)/i.test(why) ? `${gone.method ?? "Went home"} · ${why}` : why;
                  })()}
                </small>
                {/* Three people for $100: what was paid for them is theirs to spend again. */}
                {s.back !== undefined && <BackToYou n={s.back} />}
              </span>
              <span className="flex flex-col items-end gap-1">
                {/* Points lost are muted, never red: red is for leaving (round e3r check). */}
                <b className={`type-num text-num leading-none ${s.points > 0 ? "text-good" : "text-muted-foreground"}`}>{signed(s.points)}</b>
                <span className="relative block h-2 w-full" aria-hidden data-bar={s.points}>
                  <i className="absolute inset-y-[-2px] w-px bg-foreground/35" style={{ left: `${zero}%` }} />
                  {s.points === 0 ? (
                    <i className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground" style={{ left: `${zero}%` }} />
                  ) : (
                    <i
                      className={`absolute inset-y-0 rounded-[1px] transition-[width] duration-500 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${s.points > 0 ? "bg-good" : "bg-muted-foreground"}`}
                      style={{ ...(s.points > 0 ? { left: `${zero}%` } : { right: `${100 - zero}%` }), width: drawn ? `${w}%` : "0%", transitionDelay: `${120 + i * 70}ms` }}
                    />
                  )}
                </span>
              </span>
            </div>
          );
        })}
        {!l.starters.length && <p className="text-row text-muted-foreground">Nobody started this episode.</p>}
        {/* Set without spoilers, every backup gone too (E3): the spot it left, said. */}
        {(l.empty ?? []).map((e) => (
          <p key={e.name} data-empty-spot className="rounded-[4px] bg-card px-3 py-2.5 text-detail text-muted-foreground">
            {first(e.name)} went home{e.episode ? ` in ${say.ep(e.episode, "short")}` : ""}, and no backup was left: an empty spot.
          </p>
        ))}
      </div>
    </div>
  );
}

/** Round 3: the night's games in one beat (docs/design-round/round3-short-games-spec.md): what the night came to first, then a row each,
 *  its winners' faces and the result in words, your place at the right (teal when you came first), rising in one after another. */
function NightBeat({ r, episode = null }: { r: SeasonReveal; episode?: string | null }) {
  const say = useSay();
  const nights = r.nights ?? [];
  // One game alone says its own outcome by name (lane 6 part 54: night-words.ts).
  const sum = nightsHead(nights);
  return (
    <div data-reveal-nights>
      {/* A sport's own word for its week (lane 6 part 52: "Episode 12's games" on a football week). */}
      <Kicker>{`${episode ?? `${say.Ep(r.episode)}`}'s games`}</Kicker>
      <b className="type-caption block text-[30px] leading-[.95]">{sum}</b>
      <div className="mt-4 flex flex-col">
        {nights.slice(0, 5).map((a, i) => {
          const won = !!a.you && a.you.place === 1 && !a.level && !a.nobody;
          return (
            <div key={a.leagueId} data-reveal-night={a.leagueId} className="nd-rise flex min-h-[72px] items-center gap-3 border-t border-border py-2.5" style={{ animationDelay: `${160 + i * 160}ms` }}>
              <span className="flex w-[66px] flex-none">
                <WinnerFaces a={a} size={40} />
              </span>
              <span className="min-w-0 flex-1">
                <small className="type-label block truncate text-muted-foreground">{a.kind}</small>
                <b className="type-caption block truncate text-[24px] leading-none">{resultWords(a)}</b>
              </span>
              {a.you && !a.nobody && <b className={`type-num flex-none text-[30px] leading-none ${won ? "text-good" : ""}`}>{a.you.rank.startsWith("T") ? a.you.rank : ordinal(a.you.place)}</b>}
            </div>
          );
        })}
        {nights.length > 5 && <p className="border-t border-border pt-2 text-row text-muted-foreground">and {nights.length - 5} more on the Games tab</p>}
      </div>
    </div>
  );
}

/** The couch's predictions, asked in every game of a season it plays: said once where they went the same in each, with how many games they're in. */
function onceEach(all: SeasonReveal["predictions"]): SeasonReveal["predictions"] {
  const said = new Map<string, SeasonReveal["predictions"]>();
  for (const g of all) said.set(`${g.title}|${g.line}`, [...(said.get(`${g.title}|${g.line}`) ?? []), g]);
  return [...said.values()].map((same) => (same.length > 1 ? { ...same[0], gameName: `${same[0].gameName} · in ${same.length} games` } : same[0]));
}

/** One of your other games, its own beat: its name, its result big, a streak as numbers that move. A pick or a team comes as plates
 *  (PoolBeat, TeamBeat); a game with no one to show (a sheet, predictions) as words. */
function GameBeat({ g }: { g: SeasonReveal["games"][number] }) {
  if (g.streak && g.faces?.length === 1) return <PoolBeat g={g} f={g.faces[0]} />;
  if (g.faces?.length) return <TeamBeat g={g} />;
  return (
    <div data-reveal-game={g.leagueId}>
      <Kicker>{g.gameName}</Kicker>
      <b className="type-caption block text-[44px] leading-[.95]">{g.title}</b>
      {g.streak && g.streak.to > 0 ? (
        <span className="mt-3 flex items-baseline gap-2 text-[17px]">
          {g.streak.from !== g.streak.to && <s className="type-num text-num-lead text-muted-foreground">{g.streak.from}</s>}
          <b className="type-num text-[48px] leading-none text-good">{g.streak.to}</b>
          in a row
        </span>
      ) : (
        g.line && <p className="mt-3 text-[17px] text-muted-foreground">{g.line}</p>
      )}
    </div>
  );
}

type FacedGame = SeasonReveal["games"][number];
type GameFace = NonNullable<FacedGame["faces"]>[number];

/**
 * A pool's pick: their plate big, Survived (or Went home) wiped onto the photo, and the streak as data: the number rolls from the
 * last one to this one, and a pip a pick, the new one landing teal (or, the streak ended, every pip going out from the last).
 */
function PoolBeat({ g, f }: { g: FacedGame; f: GameFace }) {
  const s = g.streak!;
  const ended = f.fate === "out";
  const n = ended ? s.from : s.to;
  return (
    <div data-reveal-game={g.leagueId} data-pool-pick={first(f.name)} data-fate={f.fate}>
      <Kicker>{g.gameName}</Kicker>
      <h2 className="sr-only">{g.title}</h2>
      <div className="grid grid-cols-[minmax(0,172px)_1fr] items-end gap-4">
        <div className={`nd-plate ${ended ? "nd-fate-out" : ""}`} style={{ ["--fate" as string]: ended ? "900ms" : "560ms" }}>
          <div className="relative overflow-hidden rounded-t-[4px] bg-secondary">
            <Face src={f.photo} name={f.name} className="aspect-[4/5] w-full text-[64px]" />
            <FateTag tone={ended ? "live" : "good"} big>
              {ended ? "Went home" : g.safe ? "Safe" : "Survived"}
            </FateTag>
          </div>
          <div className="nd-strip relative flex h-[40px] items-center overflow-hidden rounded-b-[4px] bg-plate pl-3 pr-8 text-plate-foreground">
            <b className="type-caption min-w-0 flex-1 text-[26px] leading-none">
              <FitLine className="name-gap" sizes={[26, 23, 20, 18, 16]}>{first(f.name)}</FitLine>
            </b>
            <Wedge colour={f.tribe?.colour} wide />
          </div>
        </div>
        <div className="min-w-0 pb-1" data-streak={`${s.from}-${s.to}`}>
          {ended && !s.from ? (
            <p className="text-[17px] leading-snug text-muted-foreground">{g.line}</p>
          ) : (
            <>
              {ended ? (
                <span className="relative inline-block">
                  <b className="type-num block text-[120px] leading-[104px] text-muted-foreground">{s.from}</b>
                  <i aria-hidden className="nd-strike absolute -inset-x-2 top-[calc(50%_-_4px)] h-2 rounded-[1px] bg-live" />
                </span>
              ) : s.from !== s.to ? (
                <span className="block h-[104px] overflow-hidden">
                  <span className="nd-streak-roll flex flex-col gap-8" style={{ transform: "translateY(calc(-100% + 104px))" }}>
                    <b aria-hidden className="type-num block text-[120px] leading-[104px] text-muted-foreground">
                      {s.from}
                    </b>
                    <b className="type-num block text-[120px] leading-[104px] text-good">{s.to}</b>
                  </span>
                </span>
              ) : (
                <b className="type-num block text-[120px] leading-[104px] text-good">{s.to}</b>
              )}
              <span className="type-caption mt-4 block text-[22px] leading-none">{ended ? "Streak over" : "In a row"}</span>
            </>
          )}
        </div>
      </div>
      {/* docs/PLAN-at-risk.md: right, and gone a way this pool doesn't count. */}
      {g.safe && (
        <p data-pool-safe className="mt-4 text-[17px] leading-snug text-muted-foreground">
          <b className="font-semibold text-foreground">{g.safe}</b>, which doesn&rsquo;t count here
        </p>
      )}
      {/* Lives (round e3p, BACKLOG 455's tally): the night's real news, a heart breaking, how many are left, still in or out. */}
      {g.lives && (
        <div data-pool-lives={`${g.lives.from}-${g.lives.to}`} className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Tally items={[{ kind: "lives", have: Math.max(0, g.lives.to), of: Math.max(g.lives.of, g.lives.from), lost: Math.max(0, g.lives.from - g.lives.to) }]} size="lg" />
          <span className="type-caption text-[20px] leading-none">
            {g.lives.out ? (g.pool?.won ? (g.pool.out.length ? "Tied for the win" : "You won") : "Out of lives") : g.lives.back ? "Bought back in · 1 life" : g.lives.to < g.lives.from ? `−1 life · ${g.lives.to} left` : `${g.lives.to} ${g.lives.to === 1 ? "life" : "lives"} left`}
          </span>
        </div>
      )}
      {g.pool && (g.pool.out.length > 0 || g.lives?.out) && (
        <p data-pool-news className="mt-2 type-body text-muted-foreground">
          {g.pool.won
            ? `Everyone's out · ${g.pool.out.length ? `you and ${g.pool.out.join(" and ")}` : "you"} went out last`
            : [g.pool.out.length ? `${g.pool.out.join(" and ")} ${g.pool.out.length === 1 ? "is" : "are"} out too` : null, `${g.pool.standing} still standing`].filter(Boolean).join(" · ")}
        </p>
      )}
      {n > 0 && n <= 24 && !ended && (
        <div aria-hidden data-pips={n} className="mt-5 flex gap-[3px]">
          {Array.from({ length: n }, (_, j) => (
            <i
              key={j}
              className={`h-3.5 max-w-[22px] flex-1 rounded-[1px] ${ended ? "nd-pip-drain bg-secondary" : j === n - 1 && s.from !== s.to ? "nd-pip-new bg-good" : "bg-foreground/75"}`}
              style={{ ["--j" as string]: n - 1 - j }}
            />
          ))}
        </div>
      )}
      {/* A backup stood in for the pick made without spoilers (E3's pool): said, whole. */}
      {/^In for /.test(g.line ?? "") && (
        <p data-pool-stood className="mt-4 text-[17px] leading-snug text-muted-foreground">
          {(g.line ?? "").split(" · ")[0]}
        </p>
      )}
    </div>
  );
}

/** Outlast's team: the headline, then everyone you've had as plates (who went tonight first, greying as Out wipes on; who went
 *  before dim with their episode), then who else lost someone, with their faces. */
function TeamBeat({ g }: { g: FacedGame }) {
  const say = useSay();
  const faces = g.faces!;
  const shown = faces.slice(0, 10);
  const after = { ["--i" as string]: Math.min(shown.length, 6) };
  return (
    <div data-reveal-game={g.leagueId} data-team={faces.length}>
      <Kicker>{g.gameName}</Kicker>
      <b className="type-caption block text-[44px] leading-[.95]">{g.title}</b>
      <div className={`mt-4 grid gap-2 ${faces.length > 8 ? "grid-cols-5" : "grid-cols-4"}`}>
        {shown.map((f, i) => (
          // The finale (BACKLOG 464): the winner tagged Won, the other finalists by their place in colour, the rest out by theirs. A finalist
          // is the format's (lib/game/exits.ts: `final`), not a place of 3rd or better.
          <PlateTile
            key={f.id}
            f={f}
            i={i}
            dense={faces.length > 8}
            fate={f.fate === "final" ? "in" : f.fate}
            tag={f.fate === "won" ? "Won" : f.place != null ? ordinal(f.place) : f.fate === "out" ? "Out" : f.fate === "gone" && f.outEp ? `${say.Ep(f.outEp, "short")}` : f.back ? "Back" : undefined}
          />
        ))}
      </div>
      {/* The finale's call (round e3o): how the season's one move after the draft went for you. */}
      {g.call && (
        <p data-reveal-call className="nd-beat-row mt-4 text-[17px] font-semibold" style={after}>
          {g.call}
        </p>
      )}
      {g.others?.length ? (
        <ul className="mt-4 flex flex-col gap-2">
          {g.others.map((o) => (
            <li key={o.name} className="nd-beat-row flex flex-wrap items-center gap-x-2 gap-y-1 text-row" style={after}>
              <b className="font-semibold">{o.name}</b>
              <span className="text-muted-foreground">lost</span>
              {o.lost.map((l) => (
                <span key={l.id} className="inline-flex items-center gap-1.5">
                  <Face src={l.photo} name={l.name} out className="size-7 rounded-[2px] text-[12px]" />
                  <b className="font-semibold">{first(l.name)}</b>
                </span>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        g.line && (
          <p className="nd-beat-row mt-4 text-row text-muted-foreground" style={after}>
            {g.line}
          </p>
        )
      )}
    </div>
  );
}

/** "You're 1st, 2 ahead of riley." "You're 3rd, 4 behind jordan." "You're tied 2nd with riley." */
function standingNote(r: SeasonReveal): string | null {
  const rows = [...(r.table?.rows ?? [])].sort((a, b) => a.after.place - b.after.place);
  const i = rows.findIndex((x) => x.you);
  if (i < 0) return null;
  const me = rows[i];
  const tied = rows.filter((x) => !x.you && x.after.place === me.after.place);
  if (tied.length) return `You're tied ${ordinal(me.after.place)} with ${someNamed(tied.map((x) => x.name))}.`;
  const gap = (a: number, b: number) => Math.round(Math.abs(a - b) * 10) / 10;
  if (i === 0) return rows[1] ? `You're 1st, ${gap(me.after.total, rows[1].after.total)} ahead of ${rows[1].name}.` : "You're 1st.";
  const above = rows.filter((x) => x.after.place === rows[i - 1].after.place);
  return `You're ${ordinal(me.after.place)}, ${gap(above[0].after.total, me.after.total)} behind ${whoAt(above.map((x) => x.name), above[0].after.place)}.`;
}

/** How a game that ended tonight ended for you, as its Final line says it: "You won", "Conor won · you 2nd of 3". */
interface Ending {
  leagueId: string;
  name: string;
  words: string;
  won: boolean;
}
function endingsOf(play: GameView[] | null | undefined, n: number): Ending[] {
  const out: Ending[] = [];
  for (const g of play ?? []) {
    if (!g.over || g.through !== n || !g.you || g.table.length < 2) continue;
    const champs = g.table.filter((x) => x.place === 1);
    const won = champs.some((x) => x.you);
    const tied = g.table.filter((x) => x.place === g.you!.place).length > 1;
    const who = champs.map((x) => first(x.name));
    const names = someNamed(who);
    const words = won ? (champs.length > 1 ? "You won · a tie" : "You won") : `${names} won · you ${tied ? "tied " : ""}${ordinal(g.you.place)} of ${g.table.length}`;
    out.push({ leagueId: g.leagueId, name: g.name, words, won });
  }
  // A game you won first: the night's news for you, never under a loss (BACKLOG 464: Joanna's win went untold).
  return out.sort((a, b) => Number(b.won) - Number(a.won));
}

function TableBeat({ r, ending = null, toPlay = {}, endings = [] }: { r: SeasonReveal; ending?: string | null; toPlay?: Record<string, number>; endings?: Ending[] }) {
  const t = r.table!;
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMoved(true), 700);
    return () => clearTimeout(id);
  }, []);
  const sorted = (key: "before" | "after") => [...t.rows].sort((a, b) => a[key].place - b[key].place || a.name.localeCompare(b.name));
  // Six rows, you always one of them, the same six before and after (l7-p18-twelve-shape.md T2).
  const keep = new Set(rowsShown(sorted("after"), (x) => x.you).map((x) => x.playerId));
  const order = sorted(moved ? "after" : "before").filter((x) => keep.has(x.playerId)).map((x) => x.playerId);
  // Each seat in the colour it has on every page (usePeopleLook: two whose ids land on one colour get two; the e3-fast review found
  // the Fan and the Forgetter both orange here and apart everywhere else).
  const look = usePeopleLook(t.rows.map((x) => ({ id: x.userId ?? x.playerId, name: x.name })));
  const ROW = 54;
  const shown = t.rows.slice(0, 6);
  return (
    <div>
      <Kicker>{t.gameName} standings</Kicker>
      <div data-table-move={moved ? "after" : "before"} className="relative" style={{ height: Math.min(shown.length, 6) * ROW }}>
        {t.rows.map((x) => {
          const idx = order.indexOf(x.playerId);
          if (idx < 0) return null;
          const s = moved ? x.after : x.before;
          return (
            <div
              key={x.playerId}
              className={`absolute inset-x-0 flex h-[48px] items-center gap-3 rounded-[3px] px-3 transition-transform duration-700 ease-[cubic-bezier(.34,1.2,.64,1)] motion-reduce:transition-none ${
                x.you ? "z-[1] bg-plate text-plate-foreground" : "bg-card"
              }`}
              style={{ transform: `translateY(${idx * ROW}px)` }}
            >
              <span className="type-num w-8 text-num">{s.rank}</span>
              <Avatar id={x.userId ?? x.playerId} name={x.name} size={28} colour={look.colour(x.userId ?? x.playerId)} />
              <b className="min-w-0 flex-1 truncate text-body">{x.name}</b>
              {toPlay[x.playerId] ? (
                <small data-to-play={toPlay[x.playerId]} className={`flex-none text-detail ${x.you ? "text-plate-muted" : "text-muted-foreground"}`}>
                  {toPlay[x.playerId]} to play
                </small>
              ) : null}
              <span className="type-num text-num">{s.total}</span>
            </div>
          );
        })}
      </div>
      {endings.length ? (
        // The finale: every game that ended tonight, how it ended for you, the one you won first (BACKLOG 464).
        <ul data-finale-endings className={`mt-4 flex flex-col gap-2.5 transition-opacity duration-500 ${moved ? "opacity-100" : "opacity-0"}`}>
          {endings.map((e) => (
            <li key={e.leagueId} data-ending={e.won ? "won" : "lost"} className="flex flex-col">
              <span className="type-label text-muted-foreground">{e.name}</span>
              <b className={`text-[18px] leading-tight ${e.won ? "text-foreground" : "font-semibold text-muted-foreground"}`}>{e.words}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`mt-4 text-row text-muted-foreground transition-opacity duration-500 ${moved ? "opacity-100" : "opacity-0"}`}>{ending ? <b data-ending className="type-caption block text-[22px] leading-tight tracking-[0.01em] text-foreground">{ending}</b> : standingNote(r)}</p>
      )}
    </div>
  );
}

// ---------- share your night ----------

/** The card's words: who it's from, the headline, and its line. */
function cardWords(r: SeasonReveal, show: ShowData, withOut: boolean) {
  const showName = `${(show.header?.show.name ?? "").replace(/^The /, "")}${seasonTail(show.header)}`;
  const line = [r.lineup ? `${signed(r.lineup.total)}${r.lineup.soFar ? " so far" : ""} in ${r.lineup.gameName}` : r.games[0]?.title, `${showName}, ${show.header?.sportsLeague ? epName(show.words, r.episode, "long") : epName({ ...show.words, names: null }, r.episode)}`]
    .filter(Boolean)
    .join(" · ");
  const out = withOut && r.out.length ? `${r.out.map((c) => c.name).join(" and ")} ${r.out.length > 1 ? "went home" : (r.out[0].method ?? "went home").toLowerCase()}` : null;
  return { tag: show.couch?.name ?? "On the couch", head: headline(r, show), line, out };
}

function ShareSheet({ open, onOpenChange, r, show }: { open: boolean; onOpenChange: (o: boolean) => void; r: SeasonReveal; show: ShowData }) {
  const [withOut, setWithOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const words = cardWords(r, show, withOut);
  // The couch's chat about this show (none on your own: then only the image).
  const couchId = chatCouch(show);
  const seasonId = show.header?.seasonId ?? null;
  const post = async () => {
    if (!couchId || !seasonId) return;
    setBusy(true);
    try {
      await postToCouch(seasonId, couchId, [words.head, words.line, words.out].filter(Boolean).join(" · "));
      onOpenChange(false);
      toast("Posted to the couch chat");
    } catch (e) {
      toast.quiet(`Not posted: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  const image = async () => {
    try {
      const file = await cardImage(show, words);
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare?.({ files: [file] })) await nav.share({ files: [file], title: words.head });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        toast("Saved the card");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.quiet(`Couldn't make the card: ${(e as Error).message}`);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Share your night" subtitle={words.line.split(" · ").slice(-1)[0]}>
      <div data-share-card className="relative isolate mt-2 flex aspect-[4/5] max-h-[46dvh] w-full flex-col justify-between overflow-hidden rounded-[4px] p-3">
        {show.header && <ShowArt seasonId={show.header.seasonId} artUrl={show.header.show.artUrl} name={show.header.show.name} className="absolute inset-0 -z-[2] size-full" />}
        <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(16,14,21,.1),rgba(16,14,21,.55))]" />
        <span className="type-caption flex items-center text-row text-white">
          Game
          <span className="mx-1 bg-white px-1.5 text-[#121018]">Your</span>
          Show
        </span>
        <div className="rounded-[3px] bg-plate p-3 text-plate-foreground shadow-plate">
          <span className="type-kicker inline-block bg-plate-foreground py-[3px] pl-1.5 pr-3 text-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
            {words.tag}
          </span>
          <b className="type-caption mt-1 block text-[34px] leading-none">{words.head}</b>
          <small className="mt-1 block text-detail text-plate-muted">{words.line}</small>
          {words.out && <small data-share-out className="mt-0.5 block text-detail font-semibold text-live">{words.out}</small>}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={withOut}
        onClick={() => setWithOut((x) => !x)}
        className="mt-3 flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <b className="block text-row font-semibold">Say who went home</b>
          <small className="block text-detail text-muted-foreground">{withOut ? "On: anyone who sees it is spoiled" : "Off, so you don't spoil anyone who hasn't watched"}</small>
        </span>
        <span className={`relative h-7 w-12 flex-none rounded-full transition-colors ${withOut ? "bg-good" : "bg-input"}`}>
          <i className={`absolute top-1 size-5 rounded-full bg-white transition-transform ${withOut ? "translate-x-6" : "translate-x-1"}`} />
        </span>
      </button>
      <div className={`mt-2 grid gap-2 pb-1 ${couchId ? "grid-cols-2" : ""}`}>
        <Btn onClick={image}>
          <Send className="size-[18px]" aria-hidden />
          Share image
        </Btn>
        {couchId && (
          <Btn tone="must" onClick={post} disabled={busy}>
            Post to the couch
          </Btn>
        )}
      </div>
    </Sheet>
  );
}

/** The card as an image (a 1080 × 1350 PNG): the show's art, the wordmark, the plate. Drawn on a canvas. */
async function cardImage(show: ShowData, w: { tag: string; head: string; line: string; out: string | null }): Promise<File> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0b0e15";
  ctx.fillRect(0, 0, W, H);
  const art = show.header?.show.artUrl;
  if (art) {
    const img = new Image();
    img.src = art;
    await img.decode().catch(() => {});
    if (img.naturalWidth) {
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
  }
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(16,14,21,.1)");
  shade.addColorStop(1, "rgba(16,14,21,.6)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  // The caption face the page uses, if it's loaded.
  const probe = document.createElement("span");
  probe.className = "type-caption";
  document.body.appendChild(probe);
  const caption = getComputedStyle(probe).fontFamily || "sans-serif";
  probe.remove();
  const body = getComputedStyle(document.body).fontFamily || "sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 44px ${caption}`;
  ctx.fillText("GAME YOUR SHOW", 56, 96);
  const plateH = w.out ? 360 : 310;
  const y = H - 56 - plateH;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(56, y, W - 112, plateH);
  ctx.fillStyle = "#121018";
  ctx.fillRect(88, y + 32, Math.min(W - 176, ctx.measureText(w.tag.toUpperCase()).width + 48), 52);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 34px ${caption}`;
  ctx.fillText(w.tag.toUpperCase(), 104, y + 70);
  ctx.fillStyle = "#121018";
  ctx.font = `800 104px ${caption}`;
  ctx.fillText(w.head.toUpperCase(), 88, y + 188, W - 176);
  ctx.fillStyle = "#4a4558";
  ctx.font = `500 34px ${body}`;
  ctx.fillText(w.line, 88, y + 250, W - 176);
  if (w.out) {
    ctx.fillStyle = "#d63a4f";
    ctx.font = `600 34px ${body}`;
    ctx.fillText(w.out, 88, y + 302, W - 176);
  }
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no image"))), "image/png"));
  return new File([blob], "my-night.png", { type: "image/png" });
}

// ---------- the morning update ----------

/**
 * The morning update's sheet: opening it is seeing the final scores (it asks the reveal again, which clears the morning
 * update everywhere). So far last night against the final, the starters whose points went up this morning, and the table
 * from where it stood that night to where it ends.
 */
export function MorningSheet({ show, seasonId }: { show: ShowData; seasonId: string }) {
  const say = useSay();
  // Its people and castaways open their sheets over it (the drill pass, 2026-11-17), through the one drill.
  const drill = useGameDrill(show);
  const n = useSyncExternalStore(
    (l) => {
      morningListeners.add(l);
      return () => morningListeners.delete(l);
    },
    () => morningAsked,
    () => null
  );
  const [read, setRead] = useState<{ n: number; r: SeasonReveal | null; error: string | null } | null>(null);
  const after = useAfterReveal();
  const couchId = show.couch?.id ?? null;
  useEffect(() => {
    if (n == null) return;
    let live = true;
    revealEpisode(seasonId, couchId, n)
      .then((r) => {
        if (!live) return;
        setRead({ n, r, error: null });
        after();
      })
      .catch((e: Error) => live && setRead({ n, r: null, error: e.message }));
    return () => {
      live = false;
    };
  }, [n, seasonId, couchId, after]);
  const r = read && read.n === n ? read.r : null;
  const error = read && read.n === n ? read.error : null;
  const openReveal = useOpenReveal();
  const lineup = r?.lineup ?? null;
  const soFar = r?.soFar ?? null;
  const before = new Map((soFar?.starters ?? []).map((s) => [s.name, s.points]));
  const added = lineup ? lineup.starters.filter((s) => s.points !== (before.get(s.name) ?? s.points)) : [];
  const rows = [...(r?.table?.rows ?? [])].sort((a, b) => a.after.place - b.after.place || a.name.localeCompare(b.name));
  const look = usePeopleLook(rows.map((x) => ({ id: x.userId ?? x.playerId, name: x.name })));
  return (
    <Sheet
      open={n != null}
      onOpenChange={(o) => !o && askMorning(null)}
      title="Final results"
      subtitle={n != null ? `${say.Ep(n)}${lineup ? ` · ${lineup.gameName}` : ""} · every point counted` : undefined}
    >
      <div data-morning-sheet={n ?? undefined} className="pb-2">
        {error ? (
          <p className="py-4 text-sm text-muted-foreground">{error}</p>
        ) : !r ? (
          <div aria-busy className="h-40 animate-pulse rounded-[4px] bg-secondary" />
        ) : (
          <>
            {lineup && soFar ? (
              <div data-so-far={soFar.total} data-final-total={lineup.total} className="mt-1 flex items-center gap-3 rounded-[4px] bg-secondary px-3.5 py-3">
                <span className="flex flex-col">
                  <small className="text-xs text-muted-foreground">So far last night</small>
                  <b className="type-num text-[34px] leading-none text-muted-foreground">{signed(soFar.total)}</b>
                </span>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
                <span className="flex flex-col">
                  <small className="text-xs text-muted-foreground">Final</small>
                  <b className="type-num text-[34px] leading-none">{signed(lineup.total)}</b>
                </span>
              </div>
            ) : lineup ? (
              <div data-final-total={lineup.total} className="mt-1 flex items-baseline gap-3 rounded-[4px] bg-secondary px-3.5 py-3">
                <b className="type-num text-[34px] leading-none">{signed(lineup.total)}</b>
                <small className="text-sm text-muted-foreground">{lineup.gameName}, final</small>
              </div>
            ) : (
              <p className="mt-1 text-row text-muted-foreground">Every game is final for {say.ep(r.episode)}.</p>
            )}
            {lineup && soFar && (
              <div className="mt-3">
                <p className="type-label mb-1.5 text-muted-foreground">{added.length ? "Added this morning" : "Nothing changed overnight"}</p>
                {added.map((s) => {
                  const gain = s.points - (before.get(s.name) ?? 0);
                  return (
                    <div key={s.name} data-added={s.name} className="flex items-center gap-3 border-t border-border py-2 first:border-t-0">
                      <Face src={s.photo} name={s.name} className="size-10 flex-none rounded-[3px]" />
                      <span className="min-w-0 flex-1">
                        <b className="block text-row">{first(s.name)}</b>
                        <small className="block truncate text-detail text-muted-foreground">{s.why || "Nothing scored"}</small>
                      </span>
                      <b className={`type-num text-num ${gain > 0 ? "text-good" : "text-live"}`}>{signed(gain)}</b>
                    </div>
                  );
                })}
              </div>
            )}
            {rows.length > 0 && (
              <div className="mt-4">
                <p className="type-label mb-1.5 text-muted-foreground">{r.table!.gameName} standings</p>
                {rows.map((x) => {
                  const moved = x.after.place < x.before.place ? "up" : x.after.place > x.before.place ? "down" : null;
                  return (
                    <button
                      key={x.playerId}
                      type="button"
                      data-morning-row={x.name}
                      data-door-person={x.playerId}
                      onClick={() => drill.open({ kind: "person", playerId: x.playerId, episode: n, game: r!.table!.leagueId })}
                      className={`nd-press flex h-12 w-full items-center gap-3 rounded-[3px] px-2 text-left ${x.you ? "bg-plate text-plate-foreground" : ""}`}
                    >
                      <span className="type-num w-8 text-num">{x.after.rank}</span>
                      <Avatar id={x.userId ?? x.playerId} name={x.name} size={26} colour={look.colour(x.userId ?? x.playerId)} />
                      <b className="min-w-0 flex-1 truncate text-row">{x.name}</b>
                      {moved && (
                        <span
                          data-moved={moved}
                          className={`text-xs ${moved === "up" ? "text-good" : x.you ? "text-plate-muted" : "text-muted-foreground"}`}
                          aria-label={moved === "up" ? "Moved up" : "Moved down"}
                        >
                          {moved === "up" ? "▲" : "▼"}
                        </span>
                      )}
                      <span className="type-num text-num">{x.after.total}</span>
                      <ChevronRight className={`size-4 flex-none ${x.you ? "text-plate-muted" : "text-muted-foreground"}`} aria-hidden />
                    </button>
                  );
                })}
              </div>
            )}
            {/* The reveal again, with the final results (the user, 2026-10-29: "Last Time On"), only ever by a tap. */}
            <Btn
              wide
              data-watch-final
              className="mt-4"
              onClick={() => {
                const ep = n!;
                askMorning(null);
                setTimeout(() => openReveal(ep), 250);
              }}
            >
              <Eye className="size-5" aria-hidden />
              Watch the final results
            </Btn>
            <Btn tone="ink" wide className="mt-2" onClick={() => askMorning(null)}>
              Done
            </Btn>
          </>
        )}
      </div>
      {drill.sheets}
    </Sheet>
  );
}

/**
 * A reveal you left before its end (BACKLOG 291: Back on its first slide, and Tonight had moved on to the next episode with no way
 * back to it): one quiet row under Tonight's card, its reveal again (a replay: it writes nothing) or set aside.
 */
export function LeftRevealRow({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId ?? "";
  const [left, forget] = useLeftReveal(seasonId);
  const open = useOpenReveal();
  if (!seasonId || !left) return null;
  const { from: n, to } = left;
  const w = show.words;
  return (
    <div data-left-reveal={n} data-left-through={to} className="mx-4 mt-3 flex items-center gap-2 rounded-[4px] bg-card py-1.5 pl-3.5 pr-1.5">
      <p className="min-w-0 flex-1 text-body-small leading-snug">
        <b className="font-semibold">{to > n ? `${w.ep} ${n} to ${to}` : `${epTitle(w, n, "long")}’s ${show.plays ? "reveal" : "recap"}`}</b> <span className="text-muted-foreground">· you left {to > n ? "them" : "it"} early</span>
      </p>
      <button
        type="button"
        data-left-reveal-watch
        onClick={() => {
          forget();
          // (A watcher's recap writes nothing either way: played as itself, so left again it's offered again.)
          open(n, show.plays ? { replay: true } : { through: to });
        }}
        className="nd-press h-11 flex-none rounded-[3px] px-3 text-body-small font-bold outline-1 -outline-offset-1 outline-edge"
      >
        Watch {to > n ? "them" : "it"}
      </button>
      <button type="button" aria-label="Not now" onClick={forget} className="grid size-11 flex-none place-items-center text-muted-foreground">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
