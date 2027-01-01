"use client";

import { Peek } from "@/new/face/peek";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Check, ChevronDown, ChevronRight, Plus, RotateCcw, ShieldCheck, X } from "lucide-react";
import { lockOf, lockTime } from "../clock";
import { moves as write, setGroupSlot, useAfterSave, useLeaguesNow, useSeasonGameAhead, useSeasonStats, type GameView, type Move } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { Btn } from "../ui/parts";
import { CaptainPick, captainFaces, CaptainTag, scoresSay } from "../ui/captain";
import { FitName } from "../ui/fit-line";
import { BusyBits, secondTap, useAction } from "../ui/busy";
import { Sheet } from "../ui/sheet";
import { SwipePager, type PagerHandle } from "../ui/swipe-pager";
import { toast } from "../ui/toast";
import { ordinal } from "../games";
import { WatchOrSeen } from "./next-watch";
import { castName, closeMoves, faceIn, first, openMoves, sheetTabs, useMovesSheet, type MovesTab, type SheetTab } from "./moves";
import { openPick } from "./replace/open";
import { catchingUpIn, movedIn } from "./pace-plate";
import { backIn } from "@/lib/game/away";
import { captainAmong, restingOf, type CaptainRule } from "@/lib/game/captain";
import { called } from "@/lib/game/cast-name.js";
import { epName, epTitle } from "@/lib/game/show-words";
import { CrowdPick, isCrowd } from "./crowd";
import { dueTitle } from "@/lib/game/due-words.js";
import { Face, IconBox } from "./parts";
import { WhoMark } from "../face/card";
import { SeasonFace } from "../face/season-face";
import { ShowPick } from "../stats/show-pick";
import { headlinePoints, SportPick } from "../stats/sport-pick";
import { HurtTag } from "../stats/player-line";
import { LineupStats } from "../stats/lineup-stats";
import { TeamTag, TwoWay } from "../stats/stats-table";
import { StatTable } from "../stats/stat-table";
import { Spark } from "./people-look";
import { askAfterSave } from "./remind";
import { openAsk } from "./strip";
import { useRevealAsk } from "./reveal";
import { lockedInEpisode, useLockIn, windowEpisode } from "./strip-night";
import { gameMark } from "../ui/game-mark";
import { fitsWith, matchSlots } from "@/lib/lineup-slots";
import { hurtWord } from "@/lib/sports/lineup-words";
import { periodOf } from "../sports/scorebug";
import { useGameScores } from "../sports/scores";
import { useLeagueWeek } from "../sports/sheets";
import { slotWord } from "./slot-words";
import { Tally } from "../ui/tally";
import { fewerWords } from "@/lib/game/page-parts";
import { phaseWord } from "@/lib/game/waiver-sentences";
import { litPreset, nextToDo } from "./moves-pick";
import { RunBar, runNotYet, runSaved, runSteps, runStop, startRun } from "./moves-run-store";
import { useSay } from "./say";

// "Your moves": one sheet with a tab per game you play here (Weekly Lineup, Survival Pool, Outlast's team) and Predictions, which
// saves through the league routes the classic app uses (lineups, picks). The games swipe by as a Weekly Lineup
// player's weeks do (ui/swipe-pager.tsx; the user, 2026-10-31), the tabs' highlight sliding along with the finger. Saving never
// locks; airtime does. Opened from the strip under the show bar (strip.tsx) and the game page. The moves dock that used to sit
// above the tab bar (the mock's dock.js) went in the design round's step 3: the strip says what's yours to set on every tab.

// ---------- the "Your moves" sheet ----------

export function MovesSheet({ show, seasonId }: { show: ShowData; seasonId: string }) {
  const say = useSay();
  const { open, tab, leagueId, only } = useMovesSheet();
  const nav = useNav();
  // One game's move (openMove): its own sheet, titled by the move.
  const one = only ? ((show.play ?? []).find((g) => g.leagueId === leagueId) ?? null) : null;
  // A sport's week as the sheet's only move: titled by it ("Week 2 lineup": round e3n).
  const sportOne = sheetTabs(show.play ?? []).length === 1 ? ((show.play ?? []).find((g) => g.lineup?.games) ?? null) : null;
  // A sport's own week locked while a later one is open (behind; rule 2, lane 6 part 57): the sheet is that week's lineup, straight.
  const asked1 = one ?? sportOne ?? (show.play ?? []).find((g) => g.leagueId === leagueId) ?? null;
  const next = show.header?.show.kind === "sport" && tab === "lineup" && asked1?.lineup?.locked && asked1.ahead && !asked1.over ? asked1 : null;
  const closeRef = useRef<(() => void) | null>(null);
  // Opened from the address (`?moves=<tab>&game=<leagueId>`): the hub's next thing goes straight to its move, one tap (the design
  // round's step 7). Once the games are read, then the address drops it, so back and a reload don't open it again.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !show.play) return;
    const url = new URL(window.location.href);
    const want = url.searchParams.get("moves");
    if (!want) return;
    asked.current = true;
    const game = url.searchParams.get("game");
    url.searchParams.delete("moves");
    url.searchParams.delete("game");
    window.history.replaceState(window.history.state, "", url);
    // From a push or Home, a due move starts the run as the strip's does: its own sheet, then the next due one's, and "All set" where you
    // landed (the walk, 2026-12-23: it saved, said "Something's still open" and left you to find it).
    if (show.header?.show.kind !== "sport" && startRun(show, game)) return;
    // Something to answer that isn't a run's (the week's calls): its own sheet.
    if (want === "ask") return void (game && openAsk(show, game, nav.push));
    // Somebody new to pick (a push, an old link to a game's waivers), or who came in, to change.
    if (want === "replace") return void (game && openPick({ leagueId: game }));
    openMoves(want as MovesTab, game);
  }, [show, nav]);
  const up = show.upNext;
  // One lock time in one form on every surface (round e3r §8: clock.ts lockTime, as the strip and the game page say it).
  const until = up?.airAt ? lockTime(lockOf(up)!) : null;
  // At your own pace a move waits until you start watching it, never airtime (E3, BACKLOG 448); behind, the same moment.
  const ownAll = (show.play ?? []).some((g) => g.lineup || g.pick) && (show.play ?? []).filter((g) => g.lineup || g.pick).every((g) => g.ownPace);
  // Your episode, not the season's: someone catching up sets their own next episode's moves, open until they reveal it
  // (the game page's words). Games on different episodes are each named (the gameplay bench's behind-viewer case, 2026-11-12).
  const yours = [...new Set((show.play ?? []).flatMap((g) => [g.lineup?.episode, g.pick?.episode]).filter((n): n is number => Number.isInteger(n)))].sort((a, b) => a - b);
  // A lineup that locks game by game (a sport's week of several games) is open past the week's first game without anyone being
  // behind: each player locks when their own game starts (TEMP-UI, Designs needed item 38).
  // A sport's week you're on locks at each kickoff even before its games are listed (a preseason draft's Week 1: BACKLOG 469 f).
  const byGame = (show.play ?? []).some((g) => g.lineup?.eachGame || g.lineup?.sportLock === "kickoff");
  const behind = !byGame && !!up && yours.length > 0 && yours[yours.length - 1] < up.number;
  // A sport's week locks at each kickoff for everyone, behind or not (rule 2, 2026-12-20: byGame above); only a league going back over a
  // season as a whole shows its weeks' games without their locks (sportLock `results`).
  const sportBehind = " · change it until you show its results";
  // Nothing to set (knocked out, a team that only shows): no deadline to speak of.
  const settable = sheetTabs(show.play ?? []).length > 0;
  // Episode night (strip-night.ts): in the window your moves for the episode on or aired are open until you watch it, not until its
  // air time (which has passed); locked in (you said you're watching it), they're closed.
  // A sport's week has no night to start watching: its players lock at their own kickoffs (round e3n: the sheet asked "Have you
  // started watching Episode 1?" over a played week).
  const night = show.header?.show.kind === "sport" ? null : windowEpisode(show);
  const inWindow = night != null && yours.includes(night);
  const watching = lockedInEpisode(show);
  const lockedIn = !inWindow && watching != null && yours.includes(watching);
  // On air with nothing open (a game At airtime, or locked by hand): never a time already past (the check).
  const lockedNow = !inWindow && !lockedIn && !!up?.live && yours.includes(up.number);
  // Behind in a game played together, your own week locked at airtime and a later one open (BACKLOG 460: the sheet said "Episode 6 ·
  // change it until you start watching" for a locked week): the sheet leads with the open one, as the strip does.
  const moving = (show.play ?? []).filter((g) => g.lineup || g.pick);
  // A sport's sheet says its week ("Week 12"), never "Episode 12" (lane 6 part 58).
  const sport = show.header?.show.kind === "sport";
  const epWords = (n: number) => (sport ? epName(show.words, n) : say.Ep(n));
  const shut = (g: GameView) => (g.lineup ? g.lineup.locked : !g.pick?.open);
  const ahead = moving.length > 0 && moving.every(shut) ? (moving.find((g) => g.ahead && !g.over)?.ahead ?? null) : null;
  const subtitle = !settable
    ? undefined
    : inWindow
    ? `${say.Ep(night)} · ${up?.live && up.number === night ? "on now" : "aired"}`
    : lockedIn
      ? `${say.Ep(watching)} · locked in`
    : lockedNow && !byGame
      ? `${epWords(up!.number)} · ${sport ? "locked at the start" : "locked at airtime"}`
    : sportOne && byGame && yours.length === 1 && !ahead
      ? "Tap to change anyone until their game starts" // (its title has the week)
    : ahead
      ? epWords(ahead.episode) // (when it locks is the row's: said once, e3f's check)
      : yours.length > 1
      ? sport ? yours.map(epWords).join(" and ") : `Episodes ${yours.join(" and ")}`
      : yours.length === 1
        ? `${epName(show.words, yours[0])}${byGame ? " · each player locks when their game starts" : behind || ownAll ? (show.header?.show.kind === "sport" ? sportBehind : " · change it until you start watching") : until ? ` · change anything until ${until}` : ""}`
        : up
          ? // (A team that only has to last has nothing to change till anything: its season at their own pace said "change anything until Fri".)
            `${epWords(up.number)}${until && sheetTabs(show.play ?? []).some((t) => t.kind !== "outlast") ? ` · change anything until ${until}` : ""}`
          : undefined;
  if (next) return <AheadSheet show={show} seasonId={seasonId} game={next} open={open} onClose={closeMoves} />;
  return (
    // Closing it (its X, the phone's back, a tap outside) keeps what you chose: the body saves first when something changed (saving
    // locks nothing), and says so (docs/PLAN-sports-polish.md step 6, BACKLOG 281: a pick vanished on a back).
    // A way out of a run (its X, a swipe, Back) ends the run here, whatever the close saves (moves-run.tsx).
    <Sheet open={open} onOpenChange={(o) => !o && (runStop(), closeRef.current ? closeRef.current() : closeMoves())} title={one ? moveTitle(show, one) : sportOne ? moveTitle(show, sportOne) : "Your moves"} subtitle={one ? moveLine(one, inWindow, lockedIn) : subtitle} bar={<RunBar sheet="moves" />}>
      {show.play ? (
        // A fresh body each time it opens, at the tab it was opened for, from what's saved.
        <MovesBody key={`${open}-${tab}-${leagueId}-${only}`} show={show} play={one ? [one] : show.play} initial={tab} initialLeague={leagueId} seasonId={seasonId} until={until} inWindow={inWindow} closeRef={closeRef} lockSaid={/\buntil\b|\blocks?\b/.test((one ? moveLine(one, inWindow, lockedIn) : subtitle) ?? "")} />
      ) : (
        <div aria-busy className="mt-3 h-72 animate-pulse rounded-[4px] bg-background" />
      )}
    </Sheet>
  );
}

/** A move's own sheet, titled by the move: "Your lineup for Ep 9", "Your pick for Ep 9", "Your 3 picks for Ep 9". */
function moveTitle(show: ShowData, g: GameView): string {
  const ep = g.lineup?.episode ?? g.pick?.episode ?? show.upNext?.number ?? null;
  const at = ep != null ? ` for ${epName(show.words, ep, "short")}` : "";
  // A sport's week: "Week 2 lineup" (round e3n).
  if (g.lineup?.games && ep != null) return `${epName(show.words, ep, "long")} lineup`;
  // Not made yet: the move, in the words that led here, and its episode; made, it's yours to look over or change.
  if (g.lineup && !g.lineup.locked && !g.lineup.set) return `Set your lineup${at}`;
  if (g.pick?.open && !g.pick.pick) return `${dueTitle(show.moves.find((m) => m.kind === "pick" && m.leagueId === g.leagueId)?.text ?? "Pick who stays")}${at.replace(" for ", " in ")}`;
  if (g.lineup) return `Your lineup${at}`;
  if (g.pick) return g.pick.each > 1 ? `Your ${g.pick.each} picks${at}` : `Your pick${at}`;
  return g.name;
}

/** Under it, the game and when the move locks: at its time, when you reveal it (your own pace), when you start watching (the window). */
function moveLine(g: GameView, inWindow: boolean, lockedIn: boolean): string {
  const locks = g.lineup ? (g.lineup.locksAt ?? g.lineup.airsAt) : (g.pick?.airsAt ?? null);
  const shut = g.lineup ? g.lineup.locked : g.pick ? !g.pick.open : false;
  const when = shut || lockedIn ? "locked" : inWindow ? "until you start watching" : catchingUpIn(g) ? "until you start watching" : g.ownPace ? "until you start watching" : locks ? `by ${lockTime(Date.parse(locks))}` : null;
  return [g.name, when].filter(Boolean).join(" · ");
}

/**
 * One game's moves made in place on its league page (docs/design-round/show-games-build.md, Moves: "a pick or an answer is chosen
 * right on the tab"), with everything today's Your moves sheet does for it: the episode night's gate, "Not started Ep N", locked in,
 * Reveal Ep N first, a pool's second pick, lives, mulligans and buy-backs, the finale's Who wins?, Pick · Stats. Saved by its own button
 * in the move's words ("Pick Linnea"), never "Lock in" (the strip's word for closing all your moves); saving never locks.
 */
export function MovesInPlace({ show, seasonId, game }: { show: ShowData; seasonId: string; game: GameView }) {
  const up = show.upNext;
  const until = up?.airAt ? lockTime(lockOf(up)!) : null;
  const night = show.header?.show.kind === "sport" ? null : windowEpisode(show);
  const ep = game.lineup?.episode ?? game.pick?.episode ?? null;
  const inWindow = night != null && ep === night;
  return <MovesBody key={`${game.leagueId}:${JSON.stringify(game.pick?.picks ?? game.pick?.pick ?? null)}:${game.lineup?.starters.join(",") ?? ""}`} show={show} play={[game]} initial={game.pick ? "pool" : "lineup"} initialLeague={game.leagueId} seasonId={seasonId} until={until} inWindow={inWindow} place="page" />;
}

/**
 * The lineup open ahead of a week that's locked for you (E3, BACKLOG 448; the user, 2026-12-08). A seat behind in a game played together
 * sees its own week locked ("Ep 6 · Locked") while a later episode's lineup is still open: one row says which and when it locks, and
 * that the last lineup carries over (or that nothing is set). "Set Ep 8" opens that lineup without spoilers: the team as the seat has
 * seen it, anyone who went home since still shown (their spot then scores nothing: the bench only fills a carried lineup). There's no
 * "show me" way: setting it from who's really left would mean watching ahead, which a seat behind doesn't mean to do (the user). Its
 * mark never moves; closing it unchanged saves nothing.
 */
export function AheadRow({ show, seasonId, game }: { show: ShowData; seasonId: string; game: GameView }) {
  const a = game.ahead!;
  const [open, setOpen] = useState(false);
  const ep = epName(show.words, a.episode, "short");
  const when = a.locksAt ? lockTime(Date.parse(a.locksAt)) : null;
  // A pool's pick the same way (E3's pool, the user 2026-12-09): no pick is a miss, which costs a life where there are lives.
  const isPick = !game.lineup && !!game.pick;
  const lives = !!game.twists?.pool?.livesOf;
  const state = isPick ? (a.has ? "your pick is in" : lives ? "no pick yet: a miss costs a life" : "no pick yet: it counts as a miss") : a.has ? "your lineup carries over" : "nothing set: it scores nothing";
  return (
    <>
      <div data-ahead={a.episode} className="mt-2.5 flex items-center gap-3 rounded-[10px] bg-secondary px-3 py-2.5">
        <p className="min-w-0 flex-1 text-body-small leading-snug">
          <b className="text-foreground">
            {ep} locks{when ? ` ${when}` : " when it airs"}
          </b>
          <span className="text-muted-foreground"> · {state}</span>
        </p>
        <button type="button" data-ahead-set onClick={() => setOpen(true)} className="nd-press h-9 flex-none rounded-full bg-card px-3.5 text-[13.5px] font-extrabold">
          {isPick ? "Pick" : "Set"} {ep}
        </button>
      </div>
      <AheadSheet show={show} seasonId={seasonId} game={game} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** That lineup (or pick) in its sheet: AheadRow's button, and for a sport the moves sheet itself. A sport's says no word about spoilers:
 *  nobody goes home there, so it's the week's lineup as it stands (game-view.ts `aheadBlind`). */
function AheadSheet({ show, seasonId, game, open, onClose }: { show: ShowData; seasonId: string; game: GameView; open: boolean; onClose: () => void }) {
  const a = game.ahead!;
  const closeRef = useRef<(() => void) | null>(null);
  const data = useSeasonGameAhead(seasonId, show.couch?.id ?? null, game.leagueId, open);
  const g = data.data?.games[0] ?? null;
  const ep = epName(show.words, a.episode, "short");
  const when = a.locksAt ? lockTime(Date.parse(a.locksAt)) : null;
  const isPick = !game.lineup && !!game.pick;
  const sport = show.header?.show.kind === "sport";
  const note = isPick
    ? <>Who&rsquo;s still in as you&rsquo;ve seen it, so nothing&rsquo;s spoiled. If your pick has gone home since, your first backup still in stands instead.</>
    : <>Your team as you&rsquo;ve seen it, so nothing&rsquo;s spoiled. If someone you start has gone home since, your first backup still in plays instead.</>;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && (closeRef.current ? closeRef.current() : onClose())} title={g ? moveTitle(show, g) : `Your ${isPick ? "pick" : "lineup"} for ${ep}`} subtitle={g ? moveLine(g, false, false) : undefined}>
      {!sport && (
        <p data-ahead-blind-note className="mt-1 text-detail leading-snug text-muted-foreground">
          {note}
        </p>
      )}
      {g && (g.lineup || g.pick?.blind) ? (
        <MovesBody key={`ahead-${g.leagueId}-${g.lineup?.episode ?? g.pick?.episode}`} show={show} play={[g]} initial={g.lineup ? "lineup" : "pool"} initialLeague={g.leagueId} seasonId={seasonId} until={when} inWindow={false} closeRef={closeRef} onDone={onClose} />
      ) : (
        <div aria-busy className="mt-3 h-72 animate-pulse rounded-[4px] bg-background" />
      )}
    </Sheet>
  );
}

/** Whether a game's lineup can be set right now (not behind on results, not locked). */
const lineupOpen = (g: GameView) => !g.revealFirst && !!g.lineup && !g.lineup.locked;
/** Whether a game's pick can be made right now. */
const pickOpen = (g: GameView) => !g.revealFirst && !!g.pick?.open && g.pick.available.length > 0;
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function MovesBody({
  show,
  play,
  initial,
  initialLeague,
  seasonId,
  until,
  inWindow = false,
  closeRef,
  onDone,
  place = "sheet",
  lockSaid = false,
}: {
  show: ShowData;
  play: GameView[];
  initial: MovesTab;
  initialLeague: string | null;
  seasonId: string;
  until: string | null;
  /** Where the sheet's close asks first: this body's save (it closes the sheet itself, saving first when something changed). */
  closeRef?: { current: (() => void) | null };
  /** Closing a sheet of its own (AheadRow's): in place of the moves sheet's. */
  onDone?: () => void;
  /** Episode night (strip-night.ts): the sheet is open in the window (moves open until you start watching). */
  inWindow?: boolean;
  /** "page": one game's moves drawn in place on its league page (MovesInPlace): no sheet to close, its button in the move's words. */
  place?: "sheet" | "page";
  /** The sheet's subtitle already says when the moves lock ("change anything until Wed 8:00 PM"): the foot under Save doesn't say it
   *  again (the sports lane's part 27, for shows and sports alike). */
  lockSaid?: boolean;
}) {
  const say = useSay();
  const tabs = sheetTabs(play);
  // Every Reveal asks first (BACKLOG 524): the started gate's Yes with results in, and Reveal Episode N first, ask as the airing reveal
  // does; Yes closes the sheet and plays it on Tonight (from a game's own page too, which has no reveal of its own).
  const revealAsk = useRevealAsk(show, { before: closeMoves });
  const [seg, setSeg] = useState(
    () => (tabs.find((t) => t.kind === initial && (!initialLeague || !t.leagueId || t.leagueId === initialLeague)) ?? tabs.find((t) => t.kind === initial) ?? tabs[0])?.key
  );
  // A show's lineup (the lineup sheet, game-glance.md): when someone who started went home and the bench can cover, the best still in
  // already fills the spot ("filled for you"), shown and changeable; never a sport's, never inside an episode night's window.
  const sport = show.header?.show.kind === "sport";
  const [fills] = useState<Record<string, string[]>>(() => (sport ? {} : Object.fromEntries(play.filter((g) => g.lineup && !g.late && lineupOpen(g)).map((g) => [g.leagueId, fillFor(g)]))));
  // Backups for a lineup set without spoilers (the user, 2026-12-08): the bench in the order they'd come in, preset to the whole bench in
  // draft order (the view's default), changed by tapping.
  const [backups, setBackups] = useState<Record<string, string[]>>(() => Object.fromEntries(play.filter((g) => g.lineup?.blind).map((g) => [g.leagueId, g.lineup!.backups ?? []])));
  // A pick made without spoilers (E3's pool, the user 2026-12-09): its backups in order, as chosen before, changed by tapping.
  const [pickBackups, setPickBackups] = useState<Record<string, string[]>>(() => Object.fromEntries(play.filter((g) => g.pick?.blind).map((g) => [g.leagueId, g.pick!.backups ?? []])));
  const [lineups, setLineups] = useState<Record<string, string[]>>(() => Object.fromEntries(play.filter((g) => g.lineup).map((g) => [g.leagueId, [...g.lineup!.starters.filter((id) => !(fills[g.leagueId] ?? []).length || !faceIn(g, id)?.left), ...(fills[g.leagueId] ?? [])]])));
  // Each game's whole pick, in order: one for a pool, up to `each` for a game that picks several.
  const [picks, setPicks] = useState<Record<string, string[]>>(() => Object.fromEntries(play.filter((g) => g.pick).map((g) => [g.leagueId, g.pick!.picks.length ? g.pick!.picks : g.pick!.pick ? [g.pick!.pick] : []])));
  // Round 5 (B2): each lineup's captain tapped here (until one is, the game's own: whoever was named, else the first pick who starts), its group slots changed here, each pool's second pick.
  const [captains, setCaptains] = useState<Record<string, string>>({});
  const [slotPicks, setSlotPicks] = useState<Record<string, Record<number, string>>>({});
  const [seconds, setSeconds] = useState<Record<string, string | null>>(() => Object.fromEntries(play.filter((g) => g.pick?.second).map((g) => [g.leagueId, g.pick!.second!.id])));
  const [saving, setSaving] = useState(false);
  // Episode night: in the window the sheet first asks whether you've started watching (the user, 2026-11-18: nobody watching live
  // may read the window as theirs). Not yet opens the moves; Yes locks them in every game (the server's lock: strip-night.ts).
  // (Said once a run: the next move's sheet doesn't ask it again.)
  const [notYet, setNotYetHere] = useState(runNotYet);
  const setNotYet = (yes: boolean) => {
    if (yes) runNotYet(true);
    setNotYetHere(yes);
  };
  // On a game's own page with your move in, nothing's asked until you go to change it: it's read as it stands.
  const [changing, setChanging] = useState(false);
  const lateEp = play.find((g) => g.late && (g.lineup?.episode === g.late.episode || g.pick?.episode === g.late.episode))?.late?.episode ?? null;
  // Locked in already (GameView.watching): the moves read, closed.
  const inEp = lateEp == null ? (play.find((g) => g.watching != null && (g.lineup?.episode === g.watching || g.pick?.episode === g.watching))?.watching ?? null) : null;
  const lock = useLockIn(seasonId);
  const after = useAfterSave();
  const game = (id: string | null) => play.find((g) => g.leagueId === id);
  // Somebody of yours to replace in a game (the home's move).
  const pickup = (leagueId: string) => show.moves.find((m) => m.kind === "pickup" && m.leagueId === leagueId);

  // Whether a tab still has something for you to do (its dot).
  const open = (t: SheetTab): boolean => {
    const g = game(t.leagueId);
    if (g && pickup(g.leagueId)) return true;
    if (t.kind === "lineup") return !!g && lineupOpen(g) && ((lineups[g.leagueId]?.length ?? 0) < g.lineup!.need);
    if (t.kind === "pool") return !!g && pickOpen(g) && (picks[g.leagueId]?.length ?? 0) < (g.pick?.each ?? 1);
    return false;
  };

  // The game's page: a face tapped is the pick, saved at once, and the toast's Undo puts back what was there (piece 6, games-intent.md).
  async function pickNow(g: GameView, id: string) {
    const p = g.pick!;
    const was = p.picks[0] ?? p.pick ?? null;
    if (id === was || saving) return;
    const name = (cid: string) => castName(faceIn(g, cid), g);
    const ep = epName(show.words, p.episode, "short");
    setSaving(true);
    setPicks((x) => ({ ...x, [g.leagueId]: [id] }));
    try {
      await write.pick(g.leagueId, p.epId, g.playerId, id);
      await after();
      // With another game's move about to rise over the page, the game it's in is said too (the cold read: "did my pick not count?").
      const next = !was && !sport && runSteps(show).some((s) => s.leagueId !== g.leagueId);
      toast(next && g.name ? `${g.name}: ${name(id)}'s your pick` : `${name(id)}'s your ${ep} pick`, {
        label: was ? `Back to ${name(was)}` : "Take it back",
        undo: () => void (was ? write.pick(g.leagueId, p.epId, g.playerId, was) : write.unpick(g.leagueId, p.epId, g.playerId)).then(after, (e) => toast.quiet(`Not undone: ${(e as Error).message}`)),
      });
      // "Want a nudge?" waits till nothing's left to do: the next game's move comes first (moves-run.tsx usePageRun).
      if (!runSteps(show).some((s) => s.leagueId !== g.leagueId)) askAfterSave(["pick"], `All set for ${ep}`);
    } catch (e) {
      setPicks((x) => ({ ...x, [g.leagueId]: was ? [was] : [] }));
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  // A pool's second pick saved on the tap too (lane 4, part 3: the page's "Choose who stays" button goes), Undo in the toast.
  async function secondNow(g: GameView, id: string | null) {
    const p = g.pick!;
    const was = seconds[g.leagueId] ?? p.second?.id ?? null;
    if (id === was || saving) return;
    const name = (cid: string) => castName(faceIn(g, cid), g);
    setSaving(true);
    setSeconds((x) => ({ ...x, [g.leagueId]: id }));
    try {
      await write.second(g.leagueId, p.epId, g.playerId, id);
      await after();
      toast(id ? `${name(id)} also stays · ${epTitle(show.words, p.episode, "short")}` : "Second pick taken out", {
        label: "Undo",
        undo: () => {
          setSeconds((x) => ({ ...x, [g.leagueId]: was }));
          void write.second(g.leagueId, p.epId, g.playerId, was).then(after, (e) => toast.quiet(`Not undone: ${(e as Error).message}`));
        },
      });
    } catch (e) {
      setSeconds((x) => ({ ...x, [g.leagueId]: was }));
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    const jobs: (() => Promise<void>)[] = [];
    const kinds = new Set<string>();
    for (const g of play) {
      const l = g.lineup;
      // The captain, where one was tapped and starts (sent with the lineup, as the route takes it).
      const cap = l && g.twists?.captain ? captains[g.leagueId] : undefined;
      const capChanged = !!cap && cap !== g.twists?.captain?.named && (lineups[g.leagueId] ?? []).includes(cap);
      const order = l?.blind ? backupOrder(l.backups ?? [], backups[g.leagueId] ?? [], lineups[g.leagueId] ?? []) : null;
      const backupsChanged = !!order && order.join() !== backupOrder(l!.backups ?? [], l!.backups ?? [], l!.starters).join();
      if (l && lineupOpen(g) && (!sameSet(lineups[g.leagueId] ?? [], l.starters) || capChanged || backupsChanged)) {
        kinds.add("lineup");
        jobs.push(() => write.lineup(g.leagueId, l.epId, g.playerId, lineups[g.leagueId], capChanged ? cap : undefined, l.blind, order ?? undefined));
      }
      const offered = g.twists?.offered;
      for (const [slot, groupId] of Object.entries(l && lineupOpen(g) && offered ? (slotPicks[g.leagueId] ?? {}) : {})) {
        kinds.add("lineup");
        jobs.push(() => setGroupSlot(g.leagueId, offered!.epId, g.playerId, Number(slot), groupId).then(() => undefined));
      }
      const p = g.pick;
      const chosen = picks[g.leagueId];
      const pickOrder = p?.blind && chosen?.length ? pickBackupOrder(g, chosen[0], pickBackups[g.leagueId] ?? []) : null;
      const pickBackupsChanged = !!pickOrder && pickOrder.join() !== pickBackupOrder(g, p!.pick ?? "", p!.backups ?? []).join();
      if (p && pickOpen(g) && chosen?.length && (!sameSet(chosen, p.picks.length ? p.picks : p.pick ? [p.pick] : []) || pickBackupsChanged)) {
        kinds.add("pick");
        jobs.push(() => (p.blind ? write.pickBlind(g.leagueId, p.epId, g.playerId, chosen[0], pickOrder ?? []) : write.pick(g.leagueId, p.epId, g.playerId, p.each > 1 ? chosen : chosen[0])));
      }
      // The second pick after the first (it stands beside one); changing the first to the second's person drops it server-side.
      const second = p?.second ? (seconds[g.leagueId] ?? null) : undefined;
      if (p && pickOpen(g) && second !== undefined && second !== p.second?.id && (chosen?.length || p.pick)) {
        kinds.add("pick");
        jobs.push(() => write.second(g.leagueId, p.epId, g.playerId, second));
      }
    }
    // Nothing changed: Save is still a yes in a run (the move as it stands), and the next one opens; a close ends the run before this.
    if (!jobs.length) return place === "sheet" ? (runSaved(tabs.some(open)), (onDone ?? closeMoves)()) : undefined;
    setSaving(true);
    try {
      for (const job of jobs) await job();
      await after();
      // In a run (moves-run.tsx) the run says "Saved" and what's next, and opens it.
      const ran = place === "sheet" && runSaved(tabs.some(open));
      if (place === "sheet") (onDone ?? closeMoves)();
      if (ran) return;
      const still = tabs.some((t) => t.kind !== "outlast" && open(t));
      // On the game's own page with another game's move due: that one's about to rise, so nothing here says "All set".
      if (place === "page" && !still && !sport && runSteps(show).some((s) => !play.some((g) => g.leagueId === s.leagueId))) return void toast("Saved");
      // In the window: what's left, by name, and when it locks (the check: "Something's still open" didn't say what).
      const left = tabs.find((t) => t.kind !== "outlast" && open(t));
      const leftWords = left ? (left.kind === "pool" ? "Pick who stays" : "Fill your lineup") : null;
      // At your own pace nothing locks at airtime: the move waits until you start watching (E3, BACKLOG 448).
      const ownAll = play.length > 0 && play.every((g) => g.ownPace);
      // A sport's week locks each player at his own kickoff, at any pace (round e3n: the toast said "when you start watching"; rule 2,
      // 2026-12-20: behind on it too). Only a league going back over a season as a whole waits for its results (its games shown, not locked).
      const kicks = (g: GameView) => !!g.lineup?.eachGame || g.lineup?.sportLock === "kickoff";
      const byKickoff = play.some(kicks) && play.filter((g) => g.lineup || g.pick).every(kicks);
      const sportOwn = !byKickoff && ownAll && play.some((g) => g.lineup?.sportLock === "results");
      toast(byKickoff ? (still ? "Saved. Something's still open." : "Lineup saved · each player locks when their game starts") : sportOwn ? (still ? "Saved. Something's still open." : "Lineup saved · change it until you show its results") : still ? ((inWindow || ownAll) && leftWords ? `Saved. ${leftWords} before you start watching.` : "Saved. Something's still open.") : inWindow || ownAll ? "All set. It locks when you start watching." : until ? `All set. Change anything until ${until}.` : "All set.");
      // The first save is when a reminder makes sense: ask about notifications, once (remind.tsx says when it doesn't).
      if (!still) askAfterSave([...kinds]);
    } catch (e) {
      await after();
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  // The sheet's close goes through save (with nothing changed it just closes).
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    if (!closeRef) return;
    closeRef.current = () => void saveRef.current();
    return () => {
      closeRef.current = null;
    };
  }, [closeRef]);

  const index = Math.max(0, tabs.findIndex((t) => t.key === seg));
  // Another game still needing you: the yellow goes to it, and saving is the quiet one beside it.
  const onTo = nextToDo(tabs.map(open), index);
  const panel = (t: SheetTab) => {
    const g = game(t.leagueId);
    // Behind in a game played together, your week locked and a later one open (BACKLOG 460): that one's row under it, as on the game page.
    const aheadRow = g?.ahead && !g.over && place === "sheet" ? <AheadRow show={show} seasonId={seasonId} game={g} /> : null;
    if (t.kind === "lineup" && g)
      return (
        <>
        <LineupPanel
          g={g}
          starters={lineups[g.leagueId] ?? []}
          onStarters={(s) => setLineups((x) => ({ ...x, [g.leagueId]: s }))}
          pickup={pickup(g.leagueId)}
          seasonId={seasonId}
          backups={g.lineup?.blind ? backupOrder(g.lineup.backups ?? [], backups[g.leagueId] ?? [], lineups[g.leagueId] ?? []) : null}
          onBackups={(b) => setBackups((x) => ({ ...x, [g.leagueId]: b }))}
          rows={!sport}
          league={sport ? (show.header?.sportsLeague ?? null) : null}
          filled={fills[g.leagueId] ?? []}
          couchId={show.couch?.id ?? null}
          pieces={{ captain: g.twists?.captain ? captainAmong(lineups[g.leagueId] ?? [], g.twists.captain, captains[g.leagueId] ?? g.twists.captain.named) : null, onCaptain: (id) => setCaptains((x) => ({ ...x, [g.leagueId]: id })), slots: slotPicks[g.leagueId] ?? {}, onSlot: (slot, id) => setSlotPicks((x) => ({ ...x, [g.leagueId]: { ...(x[g.leagueId] ?? {}), [slot]: id } })) }}
        />
        {aheadRow}
        </>
      );
    if (t.kind === "pool" && g)
      return (
        <>
        <PoolPanel
          g={g}
          where={place}
          chosen={picks[g.leagueId] ?? []}
          pieces={{ second: seconds[g.leagueId] ?? null, onSecond: (id) => (place === "page" && !sport && tapSaves(g) ? void secondNow(g, id) : setSeconds((x) => ({ ...x, [g.leagueId]: id }))) }}
          seasonId={seasonId}
          couchId={show.couch?.id ?? null}
          league={sport ? (show.header?.sportsLeague ?? null) : null}
          onPick={(id) =>
            place === "page" && !sport && tapSaves(g)
              ? void pickNow(g, id)
              : setPicks((x) => {
              const now = x[g.leagueId] ?? [], each = g.pick?.each ?? 1;
              if (each === 1) return { ...x, [g.leagueId]: [id] };
              if (now.includes(id)) return { ...x, [g.leagueId]: now.filter((c) => c !== id) };
              if (now.length >= each) {
                toast.quiet(`${each} at most: take one off first`);
                return x;
              }
              return { ...x, [g.leagueId]: [...now, id] };
            })
          }
        />
        {g.pick?.blind && (picks[g.leagueId] ?? [])[0] && (
          <PickBackupRows seasonId={seasonId} g={g} pick={(picks[g.leagueId] ?? [])[0]} order={pickBackupOrder(g, (picks[g.leagueId] ?? [])[0], pickBackups[g.leagueId] ?? [])} onOrder={(b) => setPickBackups((x) => ({ ...x, [g.leagueId]: b }))} />
        )}
        {aheadRow}
        </>
      );
    if (t.kind === "outlast" && g) return <OutlastPanel g={g} pickup={pickup(g.leagueId)} />;
    return null;
  };

  // The tabs' highlight follows the games, finger and all: between two tabs it's between their places and their widths.
  const pager = useRef<PagerHandle>(null);
  const bar = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLSpanElement>(null);
  const light = (at: number, ms = 0, easing = "linear") => {
    const b = bar.current;
    const hl = lit.current;
    const tabEls = Array.from(b?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []);
    if (!b || !hl || !tabEls.length) return;
    const c = Math.max(0, Math.min(tabEls.length - 1, at));
    const i = Math.floor(c);
    const a = tabEls[i];
    const z = tabEls[Math.min(tabEls.length - 1, i + 1)];
    const f = c - i;
    hl.style.transition = ms ? `transform ${ms}ms ${easing}, width ${ms}ms ${easing}` : "none";
    hl.style.transform = `translateX(${a.offsetLeft + (z.offsetLeft - a.offsetLeft) * f}px)`;
    hl.style.width = `${a.offsetWidth + (z.offsetWidth - a.offsetWidth) * f}px`;
    const near = Math.round(c);
    tabEls.forEach((el, k) => (el.dataset.lit = String(k === near)));
  };
  useLayoutEffect(() => {
    light(index);
    // A bar wider than the sheet keeps the game you're on in view.
    const b = bar.current;
    if (b && b.scrollWidth > b.clientWidth) b.querySelectorAll<HTMLElement>('[role="tab"]')[index]?.scrollIntoView({ inline: "nearest", block: "nearest" });
    // (Placed again whenever the game changes.)
  }, [index]);
  // The tabs' widths settle once the fonts are in.
  useEffect(() => {
    const b = bar.current;
    if (!b || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => light(index));
    ro.observe(b);
    return () => ro.disconnect();
    // (Observed again with each game, so it places the one you're on.)
  }, [index]);

  if (!tabs.length) return <p className="mt-3 text-sm text-muted-foreground">Nothing to set here.</p>;
  // Moves still open after their episode aired (a live game's, while you haven't started watching it): asked about once for the
  // sheet, since watching an episode is across all your games.
  const lateMoves = play.filter((g) => g.late && (g.lineup?.episode === g.late.episode || g.pick?.episode === g.late.episode));
  const quiet = lateEp != null && !notYet && !changing && place === "page" && play.length === 1 && movedIn(play[0]);
  const gated = lateEp != null && !notYet && !quiet;
  // Nothing here can change (every game locked at airtime): the sheet reads, it doesn't offer a Save (the check).
  const editable = play.some((g) => lineupOpen(g) || pickOpen(g));
  const lockedIn = inEp != null;
  // A sport's lineup that's full and untouched has nothing to save: the button's the way out, and turns yellow with the first change.
  // (The only thing in the sheet, whatever else of yours is on this league.)
  const solo = sport && tabs.length === 1 && tabs[0].kind === "lineup" ? (game(tabs[0].leagueId) ?? null) : null;
  const own = solo?.lineup ?? null;
  const asIs = !!solo && !!own?.games && own.set && !pickup(solo.leagueId) && sameSet(lineups[solo.leagueId] ?? [], own.starters);
  const onAir = !!show.upNext?.live && show.upNext.number === lateEp;
  const resultsIn = lateEp != null && show.episodes?.reveal?.episode === lateEp;
  return (
    <RevealFirstAsk.Provider value={{ show, ask: revealAsk.ask }}>
      {lockedIn ? (
        <Note>Locked in for {say.ep(inEp)}. You said you&rsquo;re watching it.</Note>
      ) : gated ? (
        <StartedGate
          episode={lateEp}
          resultsIn={resultsIn}
          // Not yet there locks them in, never reveals: they said they've started (the user, 2026-12-18, BACKLOG 537).
          onResults={() =>
            revealAsk.ask(lateEp, {
              label: "Not yet, lock in my moves",
              run: () => {
                closeMoves();
                void lock(lateEp, `Locked in for ${say.ep(lateEp)}. Enjoy the rest of it.`);
              },
            })
          }
          onNotYet={() => setNotYet(true)}
          onWatching={() => {
            closeMoves();
            void lock(lateEp, `Locked in for ${say.ep(lateEp)}. ${onAir ? say.as("Enjoy the episode.") : "Results when they're in."}`);
          }}
        />
      ) : (
        lateEp != null && !quiet && (
          <p data-not-started className="mb-3 text-detail leading-snug text-muted-foreground">
            Not started {say.ep(lateEp)} · change anything until you do.
          </p>
        )
      )}
      <div
        inert={gated || lockedIn}
        data-moves-gated={gated || lockedIn || undefined}
        data-moves-quiet={quiet || undefined}
        className={gated || lockedIn ? "opacity-50 saturate-[.7]" : undefined}
        onClickCapture={(e) => {
          if (!quiet || !(e.target as HTMLElement).closest("button")) return;
          e.preventDefault();
          e.stopPropagation();
          setChanging(true);
        }}
      >
      {tabs.length > 1 && (
        <div ref={bar} className="relative mb-3.5 flex gap-[3px] overflow-x-auto rounded-[3px] bg-background p-[3px] [scrollbar-width:none]" role="tablist">
          <span ref={lit} data-tabs-lit aria-hidden className="pointer-events-none absolute left-0 top-[3px] h-9 rounded-[2px] chosen" />
          {tabs.map((t, i) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={seg === t.key}
              data-lit={i === index}
              onClick={() => pager.current?.go(i)}
              className="relative z-[1] h-9 flex-[1_0_auto] whitespace-nowrap rounded-[2px] px-2.5 text-detail font-bold text-muted-foreground transition-colors duration-200 data-[lit=true]:text-foreground"
            >
              {game(t.leagueId) && <i aria-hidden className="mr-1.5 inline-block size-1.5 rounded-full align-middle" style={{ background: gameMark(t.leagueId!, "").color }} />}
              {t.label}
              {open(t) && <i className="absolute right-1 top-1.5 size-1.5 rounded-full bg-chyron-line" aria-label="To do" />}
            </button>
          ))}
        </div>
      )}

      <SwipePager
        ref={pager}
        count={tabs.length}
        index={index}
        onIndex={(i) => setSeg(tabs[i].key)}
        page={(i) => panel(tabs[i])}
        onMove={light}
        label="Your games: swipe between them, or use the arrow keys"
        peek={tabs.length > 1 ? "gys.moves-games.peeked" : undefined}
        className={place === "page" ? "-mx-3.5" : "-mx-4"}
        paneClass={place === "page" ? "px-3.5" : "px-4"}
        attrs={{ "data-moves-games": true }}
      />
      </div>

      {/* The started gate up, the moves locked in, or nothing here that can change: no Save. */}
      {!(gated || quiet || lockedIn || !editable) && place === "page" && !(play.length === 1 && show.header?.show.kind !== "sport" && tapSaves(play[0])) && <PlaceSave play={play} picks={picks} seconds={seconds} saving={saving} onSave={save} />}
      {!(gated || lockedIn || !editable) && place === "sheet" && (
      <div data-moves-save data-toast-floor className="sticky bottom-0 z-[2] -mx-4 mt-1.5 bg-card px-4 pb-1 pt-2 shadow-[0_24px_0_0_var(--card)] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-gradient-to-t before:from-card before:to-transparent">
      {tabs.some((t) => t.kind !== "outlast" || (t.leagueId && pickup(t.leagueId))) && (
        <div className="flex gap-2">
        {/* (Save takes Next's place on the last game: the second of a double tap on Next isn't for it.) */}
        <Btn tone={asIs || onTo != null ? "optional" : "must"} wide={onTo == null} disabled={saving} action={save} busyLabel="Saving…" onClick={(e) => secondTap() && e.preventDefault()} className={onTo == null ? "" : "flex-none px-4"} data-moves-save-go={asIs ? "as-is" : ""}>
          {(() => {
            if (asIs) return "Done";
            if (onTo != null) return "Save and close";
            // A running count when a spot someone could fill is empty (E3: solo saved 2 of 3 with nothing saying a slot was empty).
            const lg = play.filter((x) => x.lineup && !x.lineup.locked);
            // On the lineup's own tab alone: beside a pick it was another game's news (the walk, 2026-12-23).
            const g1 = lg.length === 1 && tabs[index]?.leagueId === lg[0].leagueId ? lg[0] : null;
            if (!g1) return "Save";
            const l1 = g1.lineup!;
            const n = (lineups[g1.leagueId] ?? []).length;
            const can = Math.min(l1.slots, l1.roster.filter((id) => !faceIn(g1, id)?.left).length);
            return n < can ? `Save · ${n} of ${l1.slots} starting` : "Save";
          })()}
        </Btn>
        {onTo != null && (
          <Btn tone="must" className="min-w-0 flex-1" disabled={saving} data-moves-next={tabs[onTo].leagueId ?? ""} onClick={() => pager.current?.go(onTo)}>
            Next
          </Btn>
        )}
        </div>
      )}
      {!lockSaid && (
      <p className="mt-2 text-center text-detail text-muted-foreground">
        Saving doesn&rsquo;t lock anything.{" "}
        {(() => {
          // Catching up, an episode locks when you reveal it, not at its airtime (it's aired already).
          const up = show.upNext?.number ?? Infinity;
          // A lineup that locks game by game: each player's own game does (not airtime, not a reveal).
          if (play.some((g) => g.lineup?.eachGame || g.lineup?.sportLock === "kickoff")) return "Each player locks when their game starts.";
          const eps = play.map((g) => g.lineup?.episode ?? g.pick?.episode).filter((n): n is number => Number.isInteger(n));
          const behind = eps.filter((n) => n < up).length;
          // A live game's episode that aired and you haven't started watching: starting to is what locks it.
          if (lateMoves.length) return "Starting to watch does.";
          // At your own pace, always (E3, BACKLOG 448: the footer said "Airtime does").
          if (play.every((g) => g.ownPace)) return play.some((g) => g.lineup?.games) ? "Showing its results does." : "Starting to watch it does.";
          // Catching up, starting to watch it locks it too (the lock-in route, 2026-12-02).
          return !behind ? "Airtime does." : behind === eps.length ? "Starting to watch it does." : "Airtime does, or starting an episode you’re catching up on.";
        })()}
      </p>
      )}
      </div>
      )}
      {revealAsk.node}
    </RevealFirstAsk.Provider>
  );
}

/** A pick the game's page saves on the tap (piece 6: a face tapped is the pick, Undo in the toast): one castaway an episode, not blind
 *  (its backups go with it); a pool's second pick saves on its own tap too (lane 4, part 3). Anything else keeps the button below. */
const tapSaves = (g: GameView) => !!g.pick && g.pick.each === 1 && !g.pick.blind;

/** A pick made in place: its button says the move ("Pick Linnea", "Pick Linnea and Rob"), lit once there's a change to save; nothing
 *  chosen yet, it says what to choose; saved and unchanged, it says so. Saving never locks: airtime does. */
function PlaceSave({ play, picks, seconds, saving, onSave }: { play: GameView[]; picks: Record<string, string[]>; seconds: Record<string, string | null>; saving: boolean; onSave: () => Promise<unknown> }) {
  const act = useAction();
  const held = act.state !== "idle";
  const g = play[0];
  const p = g?.pick;
  if (!g || !p) return null;
  const chosen = picks[g.leagueId] ?? [];
  const saved = p.picks.length ? p.picks : p.pick ? [p.pick] : [];
  const changed = !sameSet(chosen, saved) || (p.second ? (seconds[g.leagueId] ?? null) !== p.second.id : false);
  const names = chosen.map((id) => castName(faceIn(g, id), g));
  const words = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  const short = chosen.length < p.each;
  const empty = g.page.main === "ladder" ? (g.page.facts.waysOut ? `Choose who won't be ${g.page.facts.waysOut}` : "Choose who stays") : p.each > 1 ? (chosen.length ? `Choose ${p.each - chosen.length} more` : `Choose ${p.each}`) : "Choose one";
  if (!changed && saved.length)
    return (
      <p data-pick-saved className="mt-3 text-center text-detail text-muted-foreground">
        Picked {words} · change it until it locks
      </p>
    );
  return (
    <button
      type="button"
      data-pick-save
      data-busy={act.state === "busy" || undefined}
      aria-busy={act.state === "busy" || undefined}
      disabled={((saving && !held) || short)}
      onClick={() => !held && void act.run(onSave)}
      className={`nd-press relative mt-3.5 flex h-[50px] w-full items-center justify-center rounded-[10px] text-body font-extrabold ${held ? "nd-held" : ""} ${short ? "bg-secondary text-muted-foreground" : "bg-chyron text-chyron-foreground"}`}
    >
      <BusyBits state={act.state} id={act.id} />
      <span className="relative">{short ? empty : `Pick ${words}`}</span>
    </button>
  );
}

/**
 * Episode night (docs/design-round/strip-night-spec.md, "Watching live isn't 'before you watch'"): in the window the sheet asks before
 * it opens the moves, two answers of equal weight. Not yet: the moves open. Yes: they lock in, in every game (the server's lock).
 * Once results are in, Yes asks the reveal's question (every Reveal asks first, BACKLOG 524: started isn't watched all of it): its
 * Yes opens the reveal, which locks them; its Not yet locks them without revealing (BACKLOG 537).
 */
function StartedGate({ episode, resultsIn, onResults, onNotYet, onWatching }: { episode: number; resultsIn: boolean; onResults: () => void; onNotYet: () => void; onWatching: () => void }) {
  const say = useSay();
  return (
    <div data-started-gate={episode} className="mb-3 rounded-[4px] bg-background p-3.5 outline-1 -outline-offset-1 outline-border">
      <b className="block text-body leading-tight">Have you started watching {say.ep(episode)}?</b>
      <small className="mt-1 block text-detail leading-snug text-muted-foreground">Your moves lock when you start, so the couch plays fair.</small>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Btn data-gate-not-yet onClick={onNotYet} className="h-auto min-h-12 flex-col gap-0 py-1.5 leading-tight">
          Not yet
          <small className="text-detail font-semibold opacity-75">change my moves</small>
        </Btn>
        {resultsIn ? (
          <Btn data-gate-watched onClick={onResults} className="h-auto min-h-12 flex-col gap-0 py-1.5 leading-tight">
            Yes
            <small className="text-detail font-semibold opacity-75">see the results</small>
          </Btn>
        ) : (
          <Btn data-gate-watching onClick={onWatching} className="h-auto min-h-12 flex-col gap-0 py-1.5 leading-tight">
            Yes
            <small className="text-detail font-semibold opacity-75">lock in</small>
          </Btn>
        )}
      </div>
    </div>
  );
}

/** The moves body's I've seen it: the airing reveal's ask, then the reveal on Tonight (useRevealAsk). */
const RevealFirstAsk = createContext<{ show: ShowData | null; ask: (n: number) => void }>({ show: null, ask: () => {} });

/**
 * Results you haven't revealed stand in the way: who left decides what you can choose (on Below Deck nobody goes home). Its Reveal asks first (BACKLOG 524), then
 * goes to Tonight's reveal (BACKLOG 66: on a game's own page, which doesn't mount the show's reveal, opening it in place showed nothing).
 */
function RevealFirst({ episode, what }: { episode: number; what: string }) {
  const { show, ask } = useContext(RevealFirstAsk);
  if (!show) return null;
  return (
    <div className="rounded-[4px] bg-background p-4 outline-1 -outline-offset-1 outline-border">
      <b className="type-caption block text-[22px] leading-none">{epTitle(show.words, episode)} comes first</b>
      <small className="mt-1.5 block text-sm leading-snug text-muted-foreground">Who left decides {what}.</small>
      <WatchOrSeen show={show} n={episode} yellow={false} className="mt-3" before={closeMoves} seen={{ "data-reveal-first": episode }} onSeen={() => ask(episode)} />
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-[4px] bg-background p-4 text-sm leading-snug text-muted-foreground outline-1 -outline-offset-1 outline-border">{children}</p>;
}

function LineupPanel({
  g,
  starters,
  onStarters,
  pickup,
  seasonId,
  pieces,
  rows = false,
  filled = [],
  couchId = null,
  league = null,
  backups = null,
  onBackups,
}: {
  g: GameView;
  starters: string[];
  onStarters: (s: string[]) => void;
  /** A lineup set without spoilers: its backups in order (who comes in for a starter gone before the episode), and their change. */
  backups?: string[] | null;
  onBackups?: (b: string[]) => void;
  pickup: Move | undefined;
  seasonId: string;
  /** A show's lineup: game-glance's rows (the rule, sparks, presets, filled for you); a sport's keeps its tiles. */
  rows?: boolean;
  /** Who the sheet put in for someone who went home. */
  filled?: string[];
  couchId?: string | null;
  /** A sport's game: its league, for the sport's own numbers on the Stats side (BACKLOG 350). */
  league?: string | null;
  /** Round 5 (B2): the captain and the group slots. */
  pieces?: { captain: string | null; onCaptain: (id: string) => void; slots: Record<number, string>; onSlot: (slot: number, groupId: string) => void } | null;
}) {
  const say = useSay();
  const l = g.lineup;
  const [view, setView] = useState<"lineup" | "stats">("lineup");
  // The Stats side's number: the server's lead; a sport's game without one, its own points a game (then the sport's chips: every list
  // of players with the sport's numbers, BACKLOG 350, where a sport's lineup had no Stats side at all).
  const statLead = g.lead ?? (league ? { id: "points/game", short: "Pts/G", label: `Points a game in ${g.name}`, of: { points: 1 }, per: "game" as const, better: "higher" as const, digits: 1 } : null);
  // A name on the Stats side opens the person (their episodes, their number), Start or Bench at the foot; Back returns here.
  // Whose card is over the lineup; the name stays while it slides away.
  const [openedName, setOpenedName] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const statsQ = useSeasonStats(seasonId, couchId, null, rows && view === "stats" && !!g.lead);
  // Revealing decides who you can start: only while the lineup can still change (a strict seat behind: its week locked at airtime,
  // nothing waits on the reveal; BACKLOG 460).
  if (g.revealFirst && !l?.locked) return <RevealFirst episode={g.revealFirst} what="who you can start" />;
  if (!l) return <Note>{g.blocked ? `${g.blocked}: nothing to set.` : "No episode to set a lineup for yet."}</Note>;
  const roster = l.roster.map((id) => faceIn(g, id)).filter((c) => !!c);
  // The captain (score.captain): the twists' for this episode, one source.
  const cap = g.twists?.captain ?? null;
  if (l.locked) {
    // Who started as the episode scored them (a carried lineup or a backup in), else as chosen (E3: "nobody started" while two had).
    const ran = g.you?.weeks.find((w) => w.episode === l.episode)?.started.map((x) => x.id) ?? l.starters;
    const who = (ran.length ? ran : l.starters).map((id) => castName(faceIn(g, id), g)).filter(Boolean);
    return <Note>{who.length ? `Locked for ${say.ep(l.episode)}: ${who.join(", ")} ${who.length === 1 ? "starts" : "start"}.` : `Locked for ${say.ep(l.episode)}: your last lineup stands.`}</Note>;
  }
  const stillIn = roster.filter((c) => !c.left).length;
  // (Game by game: whoever's game has started stays where they are until the day's over; a tap says so rather than build a save
  // the server refuses.)
  // Behind on a sport's week too (rule 2: your copy keeps its kickoffs), as eachGame says.
  const stuck = new Set(l.eachGame ? l.eachGame.locked : []);
  const toggle = (id: string) => {
    if (stuck.has(id)) return toast.quiet(`${castName(faceIn(g, id), g)}'s game has started: they stay ${starters.includes(id) ? "in" : "out"} until the day's over`);
    if (starters.includes(id)) return onStarters(starters.filter((x) => x !== id));
    if (starters.length >= l.slots) return toast.quiet("Bench someone first");
    if (ls && !fitsWith(starters, id, ls.fits, ls.widths)) {
      // Which slots would take them, all full: say those ("plays QB, and your QB slot is full"), or that nothing takes them.
      const can = [...new Set((ls.fits[id] ?? []).map((i) => ls.labels[i]))];
      const who = castName(faceIn(g, id), g);
      return toast.quiet(can.length ? `${who} plays ${can.join(" or ")}, and your ${can.join(" and ")} ${can.length > 1 ? "slots are" : "slot is"} full. Bench someone there first` : `No slot in this lineup takes ${who}`);
    }
    onStarters([...starters, id]);
  };
  // Cast properties (chunk 5): a lineup's slots, matched as you edit, each starter's tag its slot ("QB", "W/R/T").
  const ls = l.lineupSlots;
  const owner = ls ? matchSlots(starters, ls.fits, ls.widths) : null;
  const slotOf = (id: string) => (ls && owner ? ls.labels[owner.indexOf(id)] ?? null : null);
  const open = ls && owner ? ls.labels.filter((_, i) => owner[i] === null) : null;
  const tile = "relative isolate flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-[3px] p-1.5 text-left text-white transition-shadow";
  // docs/PLAN-player-stats.md: Lineup · Stats, the Stats side everyone by this game's points an episode (the server's lead).
  const why = (id: string) => (faceIn(g, id)?.left ? "Out" : stuck.has(id) ? "Game on" : null);
  if (rows && view === "stats")
    return (
      <>
        <LineupSwitch view={view} onView={setView} />
        <div className="mt-2">
          <StatTable
            seasonId={seasonId}
            couchId={couchId}
            game={g}
            who={[
              { id: "team", label: "Your team" },
              { id: "all", label: "Everyone" },
            ]}
            team={l.roster}
            surface="sheet"
            wide
            plates
            pick={{ can: (id) => l.roster.includes(id) && !faceIn(g, id)?.left && !stuck.has(id), why: (id) => (l.roster.includes(id) ? why(id) : "Not on your team"), chosen: starters, verb: "Start", onToggle: toggle }}
            onOpen={(_, name) => (setOpenedName(name), setOpening(true))}
          />
        </div>
        {g.lead && statsQ.data && (() => {
          const c = g.cast.find((x) => x.name === openedName) ?? null;
          const mine = !!c && l.roster.includes(c.id) && !c.left && !stuck.has(c.id);
          const on = !!c && starters.includes(c.id);
          return (
            <SeasonFace
              seasonId={seasonId}
              who={c ? { name: c.name, photo: c.photo } : null}
              open={!!openedName && opening}
              onOpenChange={(o) => !o && setOpening(false)}
              choose={mine ? { label: on ? `Bench ${first(c!.name)}` : `Start ${first(c!.name)}`, note: `${g.name} · ${say.Ep(l.episode, "short")}`, quiet: on, onChoose: () => (toggle(c!.id), setOpening(false)) } : undefined}
            />
          );
        })()}
        {pieces && cap && <CaptainRow g={g} starters={starters} cap={cap} captain={pieces.captain} onCaptain={pieces.onCaptain} />}
      </>
    );
  if (statLead && view === "stats")
    return (
      <>
        <LineupSwitch view={view} onView={setView} />
        <LineupStats g={g} seasonId={seasonId} lead={statLead} roster={l.roster} starters={starters} onToggle={toggle} why={why} league={league} />
      </>
    );
  if (rows)
    return (
      <>
        <LineupSwitch view={view} onView={setView} />
        <LineupRows g={g} starters={starters} captain={pieces && cap && pieces.captain ? { id: pieces.captain, times: cap.times } : null} onStarters={onStarters} toggle={toggle} stuck={stuck} filled={filled} slotOf={slotOf} seasonId={seasonId} pickup={pickup} />
        {backups && onBackups && <BackupRows seasonId={seasonId} g={g} order={backups} onOrder={onBackups} />}
        {pieces && cap && <CaptainRow g={g} starters={starters} cap={cap} captain={pieces.captain} onCaptain={pieces.onCaptain} />}
        {pieces && (g.twists?.slots ?? []).map((x) => <SlotRow key={x.slot} g={g} slot={x} picked={pieces.slots[x.slot] ?? null} pending={pieces.slots} onPick={(id) => pieces.onSlot(x.slot, id)} />)}
        {pickup && <ReplaceRow pickup={pickup} />}
      </>
    );
  // A sport's week (its players' games stamped): the lineup by its slots (round e3n).
  if (ls && l.games)
    return (
      <>
        {statLead && <LineupSwitch view={view} onView={setView} />}
        {/* Untouched, where it came from: your draft (BACKLOG 469 h), or last week's. */}
        <SportLineup captain={pieces && cap && pieces.captain ? { id: pieces.captain, times: cap.times } : null} seasonId={seasonId} g={g} roster={l.roster} starters={starters} onStarters={onStarters} stuck={stuck} ls={ls} games={l.games} league={league} from={!sameSet(starters, l.starters) ? null : l.fromDraft ? "from your draft" : l.carried ? "same as last week" : null} />
        {pieces && cap && <CaptainRow g={g} starters={starters} cap={cap} captain={pieces.captain} onCaptain={pieces.onCaptain} />}
      </>
    );
  return (
    <>
      {statLead && <LineupSwitch view={view} onView={setView} />}
      <p className={`mb-2.5 text-detail text-muted-foreground ${statLead ? "mt-3" : ""}`}>
        {fewerWords(l, false, say.words.people.toLowerCase()) ?? `Start ${l.slots} of your ${stillIn}${ls ? `: ${ls.summary}` : ""}.`} Tap to start or bench.
        {l.carried && sameSet(starters, l.starters) ? (l.fewer ? ` Your first ${l.slots === 1 ? "one plays" : "ones play"} unless you change it.` : " Your last lineup carries over unless you change it.") : ""}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {roster.map((c) => {
          const on = starters.includes(c.id);
          const isCap = on && !c.left && !!pieces && !!cap && pieces.captain === c.id;
          const body = (
            <>
              <Face
                src={c.photo}
                name={c.name}
                className={`absolute inset-0 -z-[2] size-full text-[40px] ${c.left ? "brightness-50 grayscale" : on ? "" : "brightness-[.7] saturate-[.35]"}`}
              />
              <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,transparent_45%,rgba(10,8,14,.92))]" />
              {isCap && <CaptainTag times={cap!.times} size="card" />}
              <span
                data-starter-tag
                className={`type-caption absolute ${isCap ? "left-[46px]" : "left-1.5"} top-1.5 rounded-[2px] px-1.5 py-0.5 text-[10px] tracking-[0.06em] ${
                  c.left ? "bg-live text-live-foreground" : on ? "bg-[rgba(16,14,21,.8)] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]" : "bg-[rgba(16,14,21,.8)] text-white/75"
                }`}
              >
                {c.left ? (pickup ? "Out · replace" : "Out") : isCap ? "Captain" : on ? (slotOf(c.id) ?? "Starting") : "Bench"}
              </span>
              <b className="type-caption text-row">
                {castName(c, g)}
                {c.number ? <span className="ml-1 opacity-75">#{c.number}</span> : null}
              </b>
              <small className={`text-badge ${c.left ? "text-chyron-line" : "opacity-85"}`}>
                {c.left ? (pickup ? "Tap to replace" : c.out ? `Out · ${say.Ep(c.out, "short")}` : "Out") : stuck.has(c.id) ? "Locked · game on" : c.projected != null && !c.points ? `${Math.round(c.projected * 10) / 10} proj` : `${backIn(c, g.through) ? "Back in · " : ""}${c.points ?? 0} ${c.points === 1 ? "point" : "points"}`}
              </small>
            </>
          );
          if (c.left && pickup) {
            return (
              <div key={c.id} className="relative">
                <button type="button" onClick={() => pickNew(pickup)} className={tile}>
                  {body}
                </button>
                <Peek seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} />
              </div>
            );
          }
          return (
            <div key={c.id} className="relative">
              <button type="button" data-starter={c.id} disabled={c.left} onClick={() => toggle(c.id)} aria-pressed={on} className={`${tile} ${on ? "shadow-[0_0_0_3px_var(--chyron-line)]" : ""}`}>
                {body}
              </button>
              <Peek seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} choose={c.left ? undefined : { label: on ? `Take ${castName(c, g)} out` : `Start ${castName(c, g)}`, quiet: on, off: stuck.has(c.id), onChoose: () => toggle(c.id) }} />
            </div>
          );
        })}
        {Array.from({ length: Math.max(0, l.need - starters.length) }, (_, i) => (
          <div
            key={i}
            data-open-slot={open?.[i] ?? ""}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-[3px] text-center text-muted-foreground outline-2 -outline-offset-2 outline-dashed outline-input"
          >
            <Plus className="size-[22px]" aria-hidden />
            <b className="type-caption text-row text-foreground">{open?.[i] ? `Open · ${open[i]}` : (g.twists?.slots ?? []).length ? "Empty" : "Open slot"}</b>
            <small className="block text-badge">{open?.[i] ? `Start a ${open[i]}` : "Start someone"}</small>
          </div>
        ))}
      </div>
      {pieces && cap && <CaptainRow g={g} starters={starters} cap={cap} captain={pieces.captain} onCaptain={pieces.onCaptain} />}
      {pieces && (g.twists?.slots ?? []).map((x) => <SlotRow key={x.slot} g={g} slot={x} picked={pieces.slots[x.slot] ?? null} pending={pieces.slots} onPick={(id) => pieces.onSlot(x.slot, id)} />)}
      {pickup && <ReplaceRow pickup={pickup} />}
    </>
  );
}

// ---------- a sport's lineup by its slots (round e3n) ----------
/** A team by its nickname ("Philadelphia Eagles" → "Eagles"). */
const nick = (team: string | null | undefined) => (team ? team.trim().split(/\s+/).at(-1)! : "");
const kickoff = (at: string) => new Date(at).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }).replace(",", "");
const whole = (n: number) => String(Math.round(n * 10) / 10);

type SportGames = NonNullable<NonNullable<GameView["lineup"]>["games"]>;
type Slots = NonNullable<NonNullable<GameView["lineup"]>["lineupSlots"]>;

/** Who's this? The i on a row's face, where a tap on the row would move him: his card over the lineup. */
const LookAt = ({ name, onOpen }: { name: string; onOpen: () => void }) => (
  <span className="pointer-events-none absolute left-[50px] top-1/2 size-10 -translate-y-1/2 [&>button]:pointer-events-auto">
    <WhoMark small name={name} onOpen={onOpen} />
  </span>
);

/**
 * A sport's weekly lineup as its slots, as ESPN, Yahoo and Sleeper set one (docs/design-round/e3n-spec.md, "The weekly lineup"; look-league-spec.md):
 * the starters in slot order, then the bench, a row each: the slot, the face, his surname and number (hurt, in his league's word or letter), his team's
 * mark and his game (its kickoff, on now with its clock, Bye), and one number, large, whose words are at the head. A tap on a row lists who can take that
 * place (only those whose position fits; a starter can also go to the bench); a tap there swaps them. Nobody whose game has kicked off moves.
 */
function SportLineup({ captain, seasonId, g, roster, starters, onStarters, stuck, ls, games, league, from }: { captain: { id: string; times: number } | null; seasonId: string; g: GameView; roster: string[]; starters: string[]; onStarters: (s: string[]) => void; stuck: Set<string>; ls: Slots; games: SportGames; league: string | null; /** Where a lineup nobody's touched came from ("from your draft"). */ from: string | null }) {
  const [open, setOpen] = useState<string | null>(null);
  const [looked, setLooked] = useState<GameView["cast"][number] | null>(null);
  const [looking, setLooking] = useState(false);
  const here = useMemo(() => ({ game: g.leagueId }), [g.leagueId]);
  const owner = matchSlots(starters, ls.fits, ls.widths);
  const bench = roster.filter((id) => !starters.includes(id));
  const face = (id: string) => faceIn(g, id);
  const can = (id: string) => !stuck.has(id) && !face(id)?.left;
  // His team's game as the league lists it, for its mark, and for what the game says once it's begun (held as its score is).
  const lnow = useLeaguesNow(league ? [league] : [])[0]?.data ?? null;
  const week = useLeagueWeek(league ?? "", lnow?.from ?? null, lnow?.to ?? null, !!league && !!lnow).games;
  const scores = useGameScores();
  const line = (id: string, brief = false): { mark: ReactNode; game: ReactNode } => {
    const c = face(id);
    // (In a week of several for his team, the one this is about: today's, else the next.)
    const x = games[id] && { ...games[id], ...games[id].due };
    const its = week.filter((w) => w.sides.some((s) => s.name === c?.tribe?.name));
    const side = its[0]?.sides.find((s) => s.name === c?.tribe?.name) ?? null;
    const mark = side ? <TeamTag label={side.abbreviation ?? side.short.slice(0, 3)} colour={side.color} /> : <span className="flex-none">{nick(c?.tribe?.name)}</span>;
    if (!x) return { mark, game: null };
    if (x.bye) return { mark, game: <b className="font-bold text-live">Bye this week</b> };
    // (Who against, where there's room for it whole.)
    const vs = x.vs && !brief ? <span className="max-[359px]:hidden">{` · ${x.home === false ? "at" : "vs"} ${nick(x.vs)}`}</span> : null;
    const real = its.find((w) => !!w.at && !!x.at && Date.parse(w.at) === Date.parse(x.at)) ?? null;
    const s = real ? scores(real) : null;
    if (real && s?.started && s.open) {
      if (real.state === "post" || real.final) return { mark, game: <>Final{vs}</> };
      const p = periodOf(real.league, real.clock?.period ?? null, !!real.clock?.half, real.clock?.detail ?? null);
      return {
        mark,
        game: (
          <>
            <b data-slot-live className="inline-flex items-center gap-1 font-bold text-live">
              <i aria-hidden className="size-1.5 flex-none rounded-full bg-live" />
              {p.short}
              {real.clock?.display && !real.clock.half ? ` ${real.clock.display}` : ""}
            </b>
            {vs}
          </>
        ),
      };
    }
    return { mark, game: <>{x.locked || s?.started ? "Started" : x.at ? kickoff(x.at) : "Time not set"}{vs}</> };
  };
  const swap = (out: string | null, inn: string | null) => {
    const next = starters.filter((s) => s !== out).concat(inn ? [inn] : []);
    onStarters(next);
    setOpen(null);
  };
  // Who can take slot i (bench players whose position it takes), and where a bench player can go (the slots that take him).
  const forSlot = (i: number) => bench.filter((id) => can(id) && (ls.fits[id] ?? []).includes(i));
  const forBench = (id: string) => (ls.fits[id] ?? []).filter((i) => (owner[i] === null || can(owner[i]!)));
  // The number column's head says what its numbers are: this week's projections where any row has one, else the season's points.
  const projs = roster.map((id) => face(id)?.projected ?? null);
  const anyProj = projs.some((x) => x != null);
  const numbersHead = anyProj ? "Projected" : "Points this season";
  const total = starters.reduce((n, id) => n + (face(id)?.projected ?? 0), 0);
  /** Who he is, on a row or in the list of who could take his place. */
  const who = (id: string, brief = false) => {
    const c = face(id);
    const l = line(id, brief);
    return (
      <span className="min-w-0">
        <span className="type-row flex min-w-0 items-center gap-1.5 font-bold">
          <span className="min-w-0">
            <FitName px={15} least={12}>
              {castName(c, g)}
            </FitName>
          </span>
          {c?.number ? <span className="type-num flex-none text-detail text-muted-foreground">#{c.number}</span> : null}
          <HurtTag hurt={c?.hurt ? { code: c.hurt, status: hurtWord(c.hurt)?.word ?? c.hurt } : null} />
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-detail leading-tight text-muted-foreground">
          {captain?.id === id && !brief && <b className="flex-none font-semibold text-foreground">Captain</b>}
          {brief ? <span className="flex-none max-[359px]:hidden">{l.mark}</span> : l.mark}
          <span className="min-w-0 truncate">{l.game}</span>
        </span>
      </span>
    );
  };
  /** His number, one thing down the whole list, as its head says: this week's projections where the league has them (what a starter's chosen on: BACKLOG
   *  471), a dash for somebody without one; else the season's points. */
  const num = (id: string) => {
    const c = face(id);
    const v = anyProj ? (c?.projected ?? null) : (c?.points ?? null);
    return (
      <span data-slot-proj={c?.projected ?? undefined} className={`type-num text-num leading-none ${v == null ? "text-muted-foreground" : ""}`}>
        {v == null ? (anyProj ? "–" : "") : whole(v)}
      </span>
    );
  };
  // Whose card is up is kept here, not on a row: a swap moves the rows.
  const look = (c: GameView["cast"][number]) => (setLooked(c), setLooking(true));
  const spot = (word: string, quiet = false) => <span className={`type-caption grid h-7 place-items-center rounded-[3px] text-detail tracking-[0.02em] ${quiet ? "text-muted-foreground" : "bg-secondary text-foreground"}`}>{word}</span>;
  const cells = "nd-press grid min-h-[52px] w-full items-center gap-x-2.5 py-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
  // (Drawn by calls, not as components: one made here is a new one each time, which would draw every row again and drop the tapped row's focus.)
  const row = (id: string | null, slot: string, k: string) => {
    const c = id ? face(id) : null;
    const on = open === k;
    const locked = id ? !can(id) : false;
    return (
      <div className="relative">
        <button
          type="button"
          {...(id ? { "data-starter": id, "aria-pressed": starters.includes(id) } : { "data-open-slot": slot })}
          data-slot={slot}
          aria-expanded={on}
          onClick={() => (locked ? toast.quiet(`${castName(c, g)}'s game has started: ${id && games[id]?.due ? "you can move them tomorrow" : "they stay where they are"}`) : setOpen(on ? null : k))}
          className={`${cells} grid-cols-[40px_40px_minmax(0,1fr)_auto_14px] ${on ? "-mx-2 !w-[calc(100%+16px)] rounded-t-[4px] bg-secondary px-2" : "border-t border-border"}`}
        >
          {/* (On the bench, where he plays: the spots he could take.) */}
          {spot(slot === "BN" ? slotWord(c?.role) : slot, slot === "BN")}
          {c ? <span className="relative block size-10 overflow-hidden rounded-[3px]"><Face src={c.photo} name={c.name} className={`size-10 bg-secondary text-detail ${games[id!]?.bye ? "opacity-60" : ""}`} />{captain?.id === id && <CaptainTag times={captain!.times} />}</span> : <span aria-hidden className="grid size-10 place-items-center rounded-[3px] bg-secondary text-muted-foreground"><Plus className="size-5" /></span>}
          {id && c ? who(id) : <span className="type-row text-muted-foreground">{`Nobody at ${slot}`}</span>}
          {id && c ? num(id) : <span aria-hidden />}
          {/* Yours to change, still: the arrows that swap him. Once his game's begun, none. */}
          {!locked && c ? <ArrowLeftRight className="size-3.5 text-muted-foreground" aria-hidden /> : <span aria-hidden />}
        </button>
        {c && <LookAt name={castName(c, g)} onOpen={() => look(c)} />}
      </div>
    );
  };
  const options = ({ title, items, back, onPick }: { title: string; items: { id: string | null; key: string; slot: string; verb: string; label?: string }[]; back?: { label: string; onPick: () => void }; onPick: (id: string | null) => void }) => (
    <div data-swap-list className="-mx-2 mb-2 rounded-b-[4px] bg-secondary/55 px-2 pb-1.5 pt-2 motion-safe:animate-[nd-fade-in_.18s_ease-out_both]">
      <p className="type-small px-0.5 pb-1.5 font-semibold">{title}</p>
      {items.length === 0 && <p className="type-small pb-2 pl-0.5 text-muted-foreground">Nobody on your bench plays it.</p>}
      {items.map((x) => {
        const c = x.id ? face(x.id) : null;
        return (
          <div key={x.key} className="relative">
            <button type="button" data-swap-to={x.id ?? ""} onClick={() => onPick(x.id)} className={`${cells} grid-cols-[40px_40px_minmax(0,1fr)_auto] border-t border-border`}>
              {spot(x.slot === "BN" ? slotWord(c?.role) : x.slot, true)}
              {c ? <Face src={c.photo} name={c.name} className="size-10 rounded-[3px] bg-secondary text-detail" /> : <span aria-hidden className="size-10 rounded-[3px] bg-background/40" />}
              {/* (When he plays: who against is a row's, where there's room.) */}
              {x.id && c ? who(x.id, true) : <span className="type-row">{x.label ?? "Empty"}</span>}
              <span className="flex items-center gap-2.5">
                {x.id && c && num(x.id)}
                <span className="inline-flex h-9 items-center gap-1 rounded-[3px] px-2.5 text-detail font-bold outline-1 -outline-offset-1 outline-edge">
                  <ArrowLeftRight className="size-3.5" aria-hidden />
                  <span className="max-[359px]:sr-only">{x.verb}</span>
                </span>
              </span>
            </button>
            {c && <LookAt name={castName(c, g)} onOpen={() => look(c)} />}
          </div>
        );
      })}
      {back && (
        <button type="button" data-swap-to="" onClick={back.onPick} className="nd-press flex min-h-12 w-full items-center border-t border-border pl-[50px] text-left text-body-small font-semibold">
          {back.label}
        </button>
      )}
    </div>
  );
  return (
    <div data-sport-lineup className="mt-3">
      <div className="flex items-baseline justify-between pb-1.5 text-detail font-semibold text-muted-foreground">
        <span data-lineup-from={from ?? undefined}>{["Starters", from].filter(Boolean).join(" · ")}</span>
        <span className="flex items-baseline gap-1.5">
          {numbersHead}
          {anyProj && <b data-lineup-total className="type-num text-num-row text-foreground">{whole(total)}</b>}
        </span>
      </div>
      {ls.labels.map((label, i) => {
        const id = owner[i] ?? null;
        const k = `s${i}`;
        const word = slotWord(label);
        return (
          <div key={k}>
            {row(id, word, k)}
            {open === k &&
              options({
                title: `Who can play ${word}`,
                items: forSlot(i).map((b) => ({ id: b, key: b, slot: "BN", verb: id ? "Swap" : "Start" })),
                back: id ? { label: `Bench ${castName(face(id), g)} · leaves ${word} empty`, onPick: () => swap(id, null) } : undefined,
                onPick: (b) => swap(id, b),
              })}
          </div>
        );
      })}
      <div className="flex items-baseline justify-between pb-1.5 pt-5 text-detail font-semibold text-muted-foreground">
        <span>Bench</span>
        <span className="type-num">{bench.length}</span>
      </div>
      {bench.map((id) => {
        const k = `b${id}`;
        return (
          <div key={k}>
            {row(id, "BN", k)}
            {open === k &&
              options({
                title: `Start ${castName(face(id), g)} for`,
                items: forBench(id).map((i) => ({ id: owner[i] ?? null, key: `${i}`, slot: slotWord(ls.labels[i]), verb: owner[i] ? "Swap" : "Start", label: `Open ${slotWord(ls.labels[i])}` })),
                onPick: (out) => swap(out, id),
              })}
          </div>
        );
      })}
      {looked && <SeasonFace seasonId={seasonId} who={looked} from={here} open={looking} onOpenChange={setLooking} />}
    </div>
  );
}

/** Backups in order (the user, 2026-12-08): those chosen, then the rest of the bench in the view's order (draft order), never a starter. */
function backupOrder(base: string[], chosen: string[], starters: string[]): string[] {
  const out = [...chosen, ...base].filter((id) => !starters.includes(id));
  return [...new Set(out)];
}

/**
 * If someone's gone (a lineup set without spoilers; the user, 2026-12-08): the bench in the order they'd come in for a starter who went
 * home before the episode. Preset to the whole bench in draft order, so there's nothing to do; a tap makes someone 1st. The team as the
 * seat has seen it: nobody here is marked gone.
 */
function BackupRows({ seasonId, g, order, onOrder }: { seasonId: string; g: GameView; order: string[]; onOrder: (b: string[]) => void }) {
  if (!order.length) return null;
  const ord = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
  return (
    <div data-backups className="mt-4">
      <p className="type-label text-muted-foreground">If someone&rsquo;s gone</p>
      <p className="mb-1.5 mt-0.5 text-detail leading-snug text-muted-foreground">The first here who&rsquo;s still in takes their spot. Tap to make someone first.</p>
      {order.map((id, i) => {
        const c = faceIn(g, id);
        if (!c) return null;
        return (
          <div key={id} className="relative">
            <button
              type="button"
              data-backup={id}
              data-backup-place={i + 1}
              onClick={() => i > 0 && onOrder([id, ...order.filter((x) => x !== id)])}
              className="nd-press grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2 text-left"
            >
              <Face src={c.photo} name={c.name} className="size-10 rounded-[8px] text-row" />
              <b className="block text-row leading-snug">{c.name}</b>
              <span className={`rounded-full px-2.5 py-1 text-[12.5px] font-bold ${i === 0 ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>{ord[i] ?? `${i + 1}th`} backup</span>
            </button>
            <Peek at="left-0 size-10" seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} choose={i > 0 ? { label: `Make ${castName(c, g)} first`, onChoose: () => onOrder([id, ...order.filter((x) => x !== id)]) } : undefined} />
          </div>
        );
      })}
    </div>
  );
}

/** A pick's backups in order (picked without spoilers): those chosen before, then everyone else it may pick, in the sheet's order;
 *  never the pick itself. The whole order is saved; the first three are shown. */
function pickBackupOrder(g: GameView, pick: string, chosen: string[]): string[] {
  const can = (g.pick?.available ?? []).filter((id) => id !== pick);
  return [...chosen.filter((id) => can.includes(id)), ...can.filter((id) => !chosen.includes(id))];
}

/**
 * If they've gone (a pick made without spoilers; E3's pool, the user 2026-12-09): who stands, in order, if the pick went home before
 * the episode. Preset, so there's nothing to do; a tap makes someone first. Who's still in as the seat has seen it: nobody here is
 * marked gone.
 */
function PickBackupRows({ seasonId, g, pick, order, onOrder }: { seasonId: string; g: GameView; pick: string; order: string[]; onOrder: (b: string[]) => void }) {
  if (!order.length) return null;
  const shown = order.slice(0, 3);
  const ord = ["1st", "2nd", "3rd"];
  return (
    <div data-pick-backups className="mt-4">
      <p className="type-label text-muted-foreground">If {castName(faceIn(g, pick), g) || "they"}&rsquo;s gone</p>
      <p className="mb-1.5 mt-0.5 text-detail leading-snug text-muted-foreground">The first here who&rsquo;s still in stands instead. Tap to make someone first.</p>
      {shown.map((id, i) => {
        const c = faceIn(g, id);
        if (!c) return null;
        return (
          <div key={id} className="relative">
            <button
              type="button"
              data-pick-backup={id}
              data-backup-place={i + 1}
              onClick={() => i > 0 && onOrder([id, ...order.filter((x) => x !== id)])}
              className="nd-press grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-t border-border py-2 text-left"
            >
              <Face src={c.photo} name={c.name} className="size-10 rounded-[8px] text-row" />
              <b className="block text-row leading-snug">{c.name}</b>
              <span className={`rounded-full px-2.5 py-1 text-[12.5px] font-bold ${i === 0 ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>{ord[i]} backup</span>
            </button>
            <Peek at="left-0 size-10" seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} choose={i > 0 ? { label: `Make ${castName(c, g)} first`, onChoose: () => onOrder([id, ...order.filter((x) => x !== id)]) } : undefined} />
          </div>
        );
      })}
      {order.length > 3 && <p className="mt-1.5 text-detail text-muted-foreground">Then the other {order.length - 3}, in this order.</p>}
    </div>
  );
}

/** Lineup · Stats (the pick's switch in a lineup's words). */
function LineupSwitch({ view, onView }: { view: "lineup" | "stats"; onView: (v: "lineup" | "stats") => void }) {
  return (
    <TwoWay
      value={view}
      onPick={onView}
      label="Your lineup or the numbers"
      data="pick-view"
      options={[
        { id: "lineup", label: "Lineup" },
        { id: "stats", label: "Stats" },
      ]}
    />
  );
}

/** A castaway's points each of the last five episodes at this game's scoring (castWeeks), oldest first. */
function lastFive(g: GameView, id: string): (number | null)[] {
  const cw = g.castWeeks;
  if (!cw) return [];
  const n = cw.episodes.length;
  return cw.episodes.slice(Math.max(0, n - 5)).map((_, k) => cw.points[id]?.[Math.max(0, n - 5) + k] ?? null);
}
const lately = (g: GameView, id: string) => lastFive(g, id).reduce<number>((s, x) => s + (x ?? 0), 0);
/** A castaway's points over their last five episodes (Best lately's measure), for the game page's suggestion (piece 6). */
export const latelyOf = lately;
/** Best lately: who's still in with the most points over the last five, as many as the lineup starts (the sheet's preset, and the game
 *  page's "Start Ori, bench Cristian": piece 6). */
export function bestLately(g: GameView): string[] {
  const l = g.lineup;
  if (!l) return [];
  return l.roster
    .map((id) => faceIn(g, id))
    .filter((c) => !!c && !c.left)
    .sort((a, b) => lately(g, b!.id) - lately(g, a!.id))
    .slice(0, l.slots)
    .map((c) => c!.id);
}

/** Who the sheet puts in for starters who went home: the best still in on the bench (by the last five), up to the lineup's need. */
function fillFor(g: GameView): string[] {
  const l = g.lineup;
  if (!l || l.lineupSlots) return [];
  const kept = l.starters.filter((id) => !faceIn(g, id)?.left);
  if (kept.length === l.starters.length) return [];
  const still = l.roster.filter((id) => !faceIn(g, id)?.left);
  const room = Math.min(l.slots, still.length) - kept.length;
  if (room <= 0) return [];
  return still.filter((id) => !kept.includes(id)).sort((a, b) => lately(g, b) - lately(g, a)).slice(0, room);
}

/**
 * The lineup sheet's lineup (docs/design-round/game-glance.md, "The edits"; the mock's lineupSheet): the rule in a line (and why fewer
 * can start, or that a spot was filled for you); presets (Best lately, Same as the last episode, Clear); then your team, each with their
 * season, the last five episodes as a spark, and a tick that starts or benches them (a tap on the row). Who went home, last, dimmed.
 */
function LineupRows({ g, starters, captain, onStarters, toggle, stuck, filled, slotOf, seasonId, pickup }: { g: GameView; starters: string[]; /** Who of them scores more. */ captain: { id: string; times: number } | null; onStarters: (s: string[]) => void; toggle: (id: string) => void; stuck: Set<string>; filled: string[]; slotOf: (id: string) => string | null; seasonId: string; pickup?: Move }) {
  const say = useSay();
  const l = g.lineup!;
  const roster = l.roster.map((id) => faceIn(g, id)).filter((c) => !!c);
  const still = roster.filter((c) => !c.left);
  const gone = roster.filter((c) => c.left);
  const best = [...still].sort((a, b) => lately(g, b.id) - lately(g, a.id)).slice(0, l.slots).map((c) => c.id);
  const lastWeek = g.you?.weeks.at(-1) ?? null;
  const same = (lastWeek?.started ?? []).map((s) => s.id).filter((id) => still.some((c) => c.id === id)).slice(0, l.slots);
  const goneNames = gone.map((c) => castName(c, g));
  const ep = l.episode;
  // Nothing scored yet: no form to go on, so no Best lately and no "last 5" (round e3r check: "0 pts" five times under it).
  const scored = g.through >= Math.max(1, g.from ?? 1);
  const presets: [string, string[] | null][] = [
    ...(scored ? ([["Best lately", best]] as [string, string[] | null][]) : []),
    ...(lastWeek && same.length ? ([[`Same as ${say.ep(lastWeek.episode, "short")}`, same]] as [string, string[]][]) : []),
    ["Clear", null],
  ];
  const [tapped, setTapped] = useState<string | null>(null);
  const lit = litPreset(presets, starters, tapped);
  return (
    <div data-lineup-rows>
      <p data-lineup-rule className="mt-3 rounded-[10px] bg-background px-3 py-2.5 text-detail leading-snug text-muted-foreground">
        {fewerWords(l, false, say.words.people.toLowerCase()) && <b className="text-foreground">{fewerWords(l, false, say.words.people.toLowerCase())} </b>}
        Start <b className="text-foreground">{l.slots} of your {roster.length}</b>
        {l.lineupSlots ? `: ${l.lineupSlots.summary}` : ""}. Whoever starts scores what they do in {say.ep(ep, "short")}.{" "}
        {still.length < l.slots ? (
          <>
            {goneNames.length > 0 && <b className="text-foreground">{goneNames.join(", ")}</b>}
            {goneNames.length > 0 ? " went home, so only" : "Only"} {still.length} of your {roster.length} can start.
            {pickup ? (
              <button type="button" data-replace onClick={() => pickNew(pickup)} className="nd-press mt-2 flex h-10 w-full items-center justify-center rounded-[6px] bg-secondary text-body-small font-bold text-foreground">
                {pickup.text}
              </button>
            ) : !g.asYouGo && g.page.places.includes("move:waivers") ? (
            <NavLink data-lineup-waivers href={`${paths.showPage(seasonId, "waivers")}?game=${g.leagueId}`} onClick={() => closeMoves()} className="nd-press mt-2 flex h-10 w-full items-center justify-center rounded-[6px] bg-secondary text-[14.5px] font-bold text-foreground">
              Replace them in Waivers
            </NavLink>
            ) : null}
          </>
        ) : filled.length ? (
          <>
            <b className="text-foreground">{gone.filter((c) => l.starters.includes(c.id)).map((c) => castName(c, g)).join(", ")}</b> went home: the spot is filled with your best still in. Change it if you like.
          </>
        ) : l.carried && starters.length && starters.every((id) => l.starters.includes(id)) ? (
          "Your last lineup carries over unless you change it."
        ) : null}
      </p>
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Quick lineups">
        {presets.map(([w, ids]) => {
          const on = w === lit;
          return (
            <button
              key={w}
              type="button"
              data-lineup-preset={w}
              aria-pressed={on}
              onClick={() => (setTapped(w), onStarters(ids ? ids.filter((id) => !stuck.has(id)).concat(starters.filter((id) => stuck.has(id) && !ids.includes(id))).slice(0, l.slots) : starters.filter((id) => stuck.has(id))))}
              className={`nd-press inline-flex h-[34px] flex-none items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13.5px] font-bold ${on ? "bg-foreground/12 text-foreground shadow-[inset_0_0_0_1.5px_var(--foreground)]" : "bg-secondary text-foreground"}`}
            >
              {on && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
              {w}
            </button>
          );
        })}
      </div>
      <p className="mb-1.5 mt-4 type-label text-muted-foreground">
        Your {roster.length}
        {scored ? " · last 5 episodes" : ""}
      </p>
      {[...still, ...gone].map((c) => {
        const on = starters.includes(c.id);
        return (
          <div key={c.id} className="relative">
            <button
              type="button"
              data-starter={c.id}
              aria-pressed={on}
              disabled={c.left}
              onClick={() => toggle(c.id)}
              className={`nd-press grid grid-cols-[44px_minmax(0,1fr)_auto_28px] items-center gap-x-2.5 border-t border-border py-2 text-left ${c.left ? "opacity-45" : ""} ${on ? "-mx-2 w-[calc(100%+16px)] rounded-[6px] bg-foreground/[0.07] px-2" : "w-full"}`}
            >
              <span className="relative block size-11 overflow-hidden rounded-[8px]">
                <Face src={c.photo} name={c.name} className={`size-11 text-body ${c.left ? "grayscale" : ""}`} />
                {captain?.id === c.id && on && <CaptainTag times={captain.times} />}
              </span>
              <span className="min-w-0">
                <b className="block text-row leading-snug">{c.name}</b>
                <small className="text-detail text-muted-foreground">
                  {captain?.id === c.id && on ? <span className="font-semibold text-foreground">Captain · </span> : null}
                  {c.left ? `Went home${c.out ? ` ${say.Ep(c.out, "short")}` : ""}` : stuck.has(c.id) ? "Locked · game on" : !scored ? `Plays ${say.ep(ep, "short")}` : `${c.points ?? 0} ${c.points === 1 ? "point" : "points"} this season`}
                  {!c.left && on && slotOf(c.id) ? ` · ${slotOf(c.id)}` : ""}
                  {filled.includes(c.id) && on ? <span className="text-chyron-line"> · filled for you</span> : null}
                </small>
              </span>
              {c.left ? <span /> : <Spark points={lastFive(g, c.id)} />}
              {c.left ? <span /> : (
                // Chosen on the grey lift with a bone tick (round e3r check: three yellow ticks beside the yellow Save; Save is the one yellow).
                <span aria-hidden className={`grid size-[26px] place-items-center rounded-full ${on ? "text-foreground shadow-[inset_0_0_0_2px_var(--foreground)]" : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
              )}
            </button>
            <Peek at="left-0 size-11" seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} choose={c.left ? undefined : { label: on ? `Take ${castName(c, g)} out` : `Start ${castName(c, g)}`, quiet: on, off: stuck.has(c.id), onChoose: () => toggle(c.id) }} />
          </div>
        );
      })}
    </div>
  );
}

/** Round 5 (B2): a group by what its people are called ("Finley & Cameron"), as research names it ("Finley Fischer & Cameron Chen"). */
export function groupShort(name: string | null | undefined): string | null {
  if (!name) return null;
  const parts = name.split(/\s*&\s*/);
  return parts.length > 1 ? parts.map((x) => called(x)).join(" & ") : name;
}

/** Round 5 (B2): what a group's people have scored so far in this game, between them. */
function groupPoints(g: GameView, members: string[]): string {
  const n = Math.round(members.reduce((t, id) => t + (faceIn(g, id)?.points ?? 0), 0) * 10) / 10;
  return `${n} ${n === 1 ? "point" : "points"}`;
}

/** The lineup's captain, at its foot: your starters' faces, the one who scores more wearing the ×2, a tap on another to change it (src/new/ui/captain.tsx). */
function CaptainRow({ g, starters, cap, captain, onCaptain }: { g: GameView; starters: string[]; cap: CaptainRule; captain: string | null; onCaptain: (id: string) => void }) {
  if (!starters.length) return null;
  return (
    <div data-captain-row className="mt-5 border-t border-border pt-3.5">
      <b className="mb-2 block text-row">Your captain {scoresSay(cap.times)}</b>
      <CaptainPick people={captainFaces(g, starters)} captain={captain} times={cap.times} rests={restingOf(starters, cap)} onPick={onCaptain} />
    </div>
  );
}

/** Round 5 (B2): a group slot in the lineup: what it holds now, or (open) the groups on offer going into the episode, opened in place. */
function SlotRow({ g, slot, picked, pending, onPick }: { g: GameView; slot: NonNullable<GameView["twists"]["slots"]>[number]; picked: string | null; pending: Record<number, string>; onPick: (groupId: string) => void }) {
  const say = useSay();
  const [open, setOpen] = useState(false);
  const offered = g.twists?.offered?.groups ?? [];
  const canPick = (slot.status === "empty" || slot.status === "dropped") && offered.length > 0;
  const chosen = picked ? offered.find((x) => x.id === picked) : null;
  const name = groupShort(chosen?.name ?? slot.group);
  const many = (g.twists?.slots ?? []).length > 1;
  const people = chosen?.members ?? slot.members;
  // In your other slots: saved, or picked here and not saved yet (the route refuses one group in two slots).
  const taken = new Set<string | null>([...(g.twists?.slots ?? []).filter((x) => x.slot !== slot.slot).map((x) => pending[x.slot] ?? x.groupId), ...Object.entries(pending).filter(([k]) => Number(k) !== slot.slot).map(([, v]) => v)].filter(Boolean));
  const state = chosen
    ? "Goes in when you save"
    : slot.status === "held"
      ? "Riding: it scores while they stay together"
      : slot.status === "void"
        ? `Void this episode${slot.why?.[0] ? `: ${slot.why[0].toLowerCase()}` : ""}`
        : slot.status === "dropped"
          ? `Dropped: the show re-formed its groups${slot.endedAt ? ` after ${say.ep(slot.endedAt, "short")}` : ""}`
          : slot.status === "waiting"
            ? `Riding into ${say.ep(g.lineup?.episode, "short")}: it scores if they stay together`
            : "Empty";
  const head = (
    <>
      <span className={`type-kicker flex-none rounded-[2px] px-1.5 py-0.5 ${slot.status === "held" || slot.status === "waiting" || chosen ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>Group slot{many ? ` ${slot.slot + 1}` : ""}</span>
      <span className="min-w-0 flex-1">
        <b className="type-caption block truncate text-body">{name ?? (canPick ? "Pick a group" : "Nothing in it")}</b>
        <small className="block text-detail leading-snug text-muted-foreground">{state}</small>
      </span>
      <span className="flex flex-none -space-x-1.5">
        {people.slice(0, 3).map((id) => {
          const c = faceIn(g, id);
          return <Face key={id} src={c?.photo ?? null} name={c?.name} className="size-7 rounded-[3px] text-[12px] outline-2 outline-card" />;
        })}
      </span>
    </>
  );
  return (
    <div data-slot-row={slot.slot} className="mt-3 border-t border-border pt-2.5">
      {canPick ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="nd-press flex min-h-12 w-full items-center gap-2.5 text-left">
          {head}
          <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      ) : (
        <div className="flex min-h-12 items-center gap-2.5">{head}</div>
      )}
      {canPick && open && (
        <div data-slot-groups className="mt-1.5 rounded-[3px] bg-background p-1.5">
          <GroupRows
            g={g}
            picked={picked}
            taken={taken}
            onPick={(id) => {
              onPick(id);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Round 5 (B2): the groups on offer going into the episode, a row each (their people, their points so far, who holds them in an
 *  exclusive game), for a slot's row in Your moves and the page's own picker. */
export function GroupRows({ g, picked, taken, onPick, busy }: { g: GameView; picked: string | null; taken: Set<string | null>; onPick: (id: string) => void; busy?: string | null }) {
  const offered = g.twists?.offered?.groups ?? [];
  return (
    <>
          {offered.map((x) => {
            const held = (x.heldBy ?? []).map((pid) => g.table.find((r) => r.playerId === pid)?.name).filter(Boolean);
            const no = taken.has(x.id) || held.length > 0;
            return (
              <button
                key={x.id}
                type="button"
                data-slot-group={x.id}
                disabled={no || !!busy}
                aria-pressed={picked === x.id}
                onClick={() => onPick(x.id)}
                className={`nd-press flex min-h-12 w-full items-center gap-2.5 rounded-[2px] px-2 text-left ${picked === x.id ? "bg-card" : ""} ${no ? "opacity-45" : ""}`}
              >
                <span className="flex flex-none -space-x-1.5">
                  {(x.members ?? []).slice(0, 3).map((id) => {
                    const c = faceIn(g, id);
                    return <Face key={id} src={c?.photo ?? null} name={c?.name} className="size-7 rounded-[3px] text-[12px] outline-2 outline-background" />;
                  })}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-row font-semibold">{groupShort(x.name)}</b>
                  <small className="block text-detail text-muted-foreground">{held.length ? `Held by ${held.join(", ")}` : taken.has(x.id) ? "In your other slot" : `${x.size} still in · ${groupPoints(g, x.members ?? [])} so far between them`}</small>
                </span>
                {busy === x.id ? <small className="flex-none text-detail text-muted-foreground">Saving…</small> : picked === x.id && <Check className="size-4 flex-none" strokeWidth={3} aria-hidden />}
              </button>
            );
          })}
    </>
  );
}

/** The faces to pick from, over where you are, in this sheet's place. */
const pickNew = (m: Move) => {
  closeMoves();
  openPick({ leagueId: m.leagueId });
};

/** Somebody of yours to replace: the row that opens the faces. */
function ReplaceRow({ pickup }: { pickup: Move }) {
  return (
    <button type="button" data-replace onClick={() => pickNew(pickup)} className="nd-press mt-2 flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left">
      <IconBox icon={ArrowLeftRight} />
      <b className="min-w-0 flex-1 text-row font-semibold">{pickup.text}</b>
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </button>
  );
}

function PoolPanel({ g, chosen, onPick, pieces, seasonId, couchId, league = null, where = "sheet" }: { g: GameView; chosen: string[]; onPick: (id: string) => void; pieces?: { second: string | null; onSecond: (id: string | null) => void } | null; seasonId: string; couchId: string | null; league?: string | null; where?: "sheet" | "page" }) {
  const say = useSay();
  const p = g.pick;
  // Round 5 (B2): which of the two places a face tap fills (a pool with a second pick).
  const [place, setPlace] = useState<"first" | "second">("first");
  if (g.revealFirst && p?.open !== false) return <RevealFirst episode={g.revealFirst} what="who you can pick" />;
  if (!p) return <Note>{g.blocked ? `${g.blocked}: nothing to pick.` : "No episode to pick for yet."}</Note>;
  if (!p.open) {
    const names = (p.picks.length ? p.picks : p.pick ? [p.pick] : []).map((id) => faceIn(g, id)?.name).filter((n): n is string => !!n).map(first);
    return <Note>Picks are closed for {say.ep(p.episode)}{names.length ? `: you picked ${names.join(", ")}` : ""}.</Note>;
  }
  if (!p.available.length) return <Note>Nobody&rsquo;s left you can pick for {say.ep(p.episode)}.</Note>;
  const blocked = new Map(p.blocked.map((b) => [b.id, b]));
  const choices = g.cast.filter((c) => p.available.includes(c.id) || blocked.has(c.id));
  const two = !!pieces && !!p.second && p.each === 1;
  const firstId = chosen[0] ?? null;
  const tap = (id: string) => {
    if (!two) return onPick(id);
    if (place === "first") {
      if (id === pieces!.second) return toast.quiet("That's your second pick: take it out there first");
      onPick(id);
      // The first set, the next tap fills the second (the slot a tap fills moves on, as a form's next field).
      if (!pieces!.second) setPlace("second");
      return;
    }
    if (id === firstId) return toast.quiet("That's your pick: a second pick is someone else");
    pieces!.onSecond(pieces!.second === id ? null : id);
  };
  const parts = poolParts(g);
  return (
    <>
      {parts && where !== "page" && (
        <p data-pool-parts className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-detail text-muted-foreground">
          {parts}
        </p>
      )}
      {two && (
        <PickPlaces
          g={g}
          first={firstId}
          second={pieces!.second}
          place={place}
          onPlace={(x) => (x === "second" && !firstId ? toast.quiet("Make your pick first: a second pick stands beside it") : setPlace(x))}
          onClear={() => pieces!.onSecond(null)}
          always={p.second!.always}
          lives={!!g.twists?.pool?.livesOf}
        />
      )}
      {/* On the league page its panel says the rule in a line (league-page.tsx PickEntry); the finale's Who wins? is said here either way. */}
      {(where === "sheet" || p.finale) && <p className="mb-2.5 text-detail text-muted-foreground">
        {p.each > 1 ? (
          <>
            Pick {p.each} for {say.ep(p.episode)} · {chosen.length} of {p.each} chosen.
          </>
        ) : p.finale ? (
          // BACKLOG 115: on the finale only the winner survives (the engine's nightOf), in How it plays' own words.
          <span data-pick-finale>
            Who wins? Only the winner stays in the finale.
          </span>
        ) : (
          <>
            {g.page.facts.waysOut ? `Who won't be ${g.page.facts.waysOut} in ${say.ep(p.episode)}?` : league ? `Who survives ${say.ep(p.episode)}?` : ""} {p.streak ? `Your streak is ${p.streak}. ` : ""}Not someone you&rsquo;ve used.
          </>
        )}
      </p>}
      {/* docs/PLAN-player-stats.md: the plates in the order of the number that leads, Pick · Stats (ShowPick); as before when nothing does.
          A sport's pool: the player picker every list of players uses (BACKLOG 350), the pool's own number leading, else the sport's. */}
      {league ? (
        <SportPick
          league={league}
          cast={choices.map((c) => {
            const no = blocked.get(c.id);
            return { id: c.id, name: c.name, team: c.tribe?.name ?? null, photo: c.photo, out: no ? `Used ${say.ep(no.episode, "short")}` : null };
          })}
          points={g.lead?.of ?? headlinePoints(league)}
          likely={[]}
          picked={two && pieces!.second ? [...chosen, pieces!.second] : chosen}
          onToggle={tap}
          poolName={`${g.name} · ${say.Ep(p.episode, "short")}`}
        />
      ) : where === "page" && (tapSaves(g) || two) ? (
        <PageFaces seasonId={seasonId} g={g} choices={choices} blocked={blocked} chosen={chosen} second={two ? pieces!.second : null} onTap={tap} />
      ) : (
      <ShowPick
        seasonId={seasonId}
        couchId={couchId}
        lead={g.lead}
        chosen={two && pieces!.second ? [...chosen, pieces!.second] : chosen}
        onTap={tap}
        game={g}
        onlyPickable={where === "page"}
        // Who stays is a feeling before it's a number (the main session on Josie, 2026-12-23: "nine zeros say nothing"): faces and names, and
        // the counts on the Stats side. A pick scored in points keeps them, since they're what it's for.
        plain={!!g.lead && !/^pts/i.test(g.lead.short)}
        pickName={`${g.name} · ${say.Ep(p.episode, "short")}`}
        choices={choices.map((c) => {
          const no = blocked.get(c.id);
          return { id: c.id, name: c.name, photo: c.photo, group: c.tribe ? { name: c.tribe.name, color: c.tribe.colour ?? null } : null, why: no ? `Used ${say.ep(no.episode, "short")}` : null };
        })}
        plates={
      <div className="grid grid-cols-4 gap-2 pb-1">
        {[...choices].sort((a, b) => Number(blocked.has(a.id)) - Number(blocked.has(b.id))).map((c) => {
          const no = blocked.get(c.id);
          const isSecond = two && pieces!.second === c.id;
          const on = chosen.includes(c.id) || isSecond;
          return (
            <div key={c.id} className="relative min-w-0">
              <button
                type="button"
                data-pick={c.id}
                disabled={!!no}
                onClick={() => tap(c.id)}
                aria-pressed={on}
                aria-label={two && on ? `${c.name}, ${isSecond ? "your second pick" : "your pick"}` : undefined}
                className={`w-full relative overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground ${no ? "opacity-45" : ""} ${on ? "shadow-[0_0_0_3px_var(--good)]" : ""}`}
              >
                <Face src={c.photo} name={c.name} className="aspect-[4/4.2] w-full text-[28px]" />
                {on && (
                  <span className="type-num absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-good text-num-row text-good-foreground">
                    {two ? (isSecond ? "2" : "1") : <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                  </span>
                )}
                <span className="block px-1.5 pb-1.5 pt-1">
                  <b className="type-caption block text-body-small">
                    <FitName px={14}>{castName(c, g)}</FitName>
                  </b>
                  <small className="block truncate text-badge text-plate-muted">{no ? `Used ${say.ep(no.episode, "short")}` : (c.tribe?.name ?? "Still in")}</small>
                </span>
              </button>
              <Peek seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} choose={no ? { label: `Used ${say.ep(no.episode, "short")}`, off: true } : { label: on ? "Your pick" : `Pick ${castName(c, g)}`, off: on, onChoose: () => tap(c.id) }} />
            </div>
          );
        })}
      </div>
        }
      />
      )}
      {where === "page" && <PoolExtras g={g} />}
    </>
  );
}

/** A pool's extras at My pick's foot (lane 4, l4-shape.md A10: "Your extras"): each one's state in a row, never the rule. */
function PoolExtras({ g }: { g: GameView }) {
  const say = useSay();
  const t = g.twists?.pool;
  if (!t) return null;
  const pt = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
  const last = (g.you?.picks ?? []).filter((k) => k.forgiven).at(-1) ?? null;
  const on = last?.castawayId ? faceIn(g, last.castawayId) : null;
  const rows: [string, string][] = [];
  if (t.mulligansOf) rows.push(["Mulligan", t.mulligans ? "ready" : last ? `used ${say.ep(last.episode, "short")}${on ? ` on ${first(on.name)}` : ""}` : "used"]);
  if (t.buybacks) rows.push(["Buyback", t.buybacks.left && t.buybacks.open !== false ? `ready · costs ${pt(t.buybacks.cost)}` : t.buybacks.left ? "closed" : `used · −${pt(t.buybacks.cost)}`]);
  if (!rows.length) return null;
  return (
    <section data-pool-extras className="mt-4">
      <h3 className="type-label mb-1 text-muted-foreground">Your extras</h3>
      {rows.map(([name, state]) => (
        <p key={name} className="flex min-h-11 items-center justify-between gap-3 border-t border-border text-body-small">
          <b className="font-semibold">{name}</b>
          <span className="text-muted-foreground">{state}</span>
        </p>
      ))}
    </section>
  );
}

/** Round 5 (B2): what a pool still allows, for the pick sheet's line: lives, mulligans and buy-backs left (only the parts it has). */
/**
 * The game page's pick (piece 6, games-intent.md "Survival Pool, My pick"; the census's 5a): everyone still in as faces, four across under
 * their tribe (one group after the merge, unheaded), in the cast's order so nothing ever jumps. A face tapped is the pick; whoever you've
 * used stays in place, dimmed, "Used Ep 3" on it; yours is the grey lift with "Your pick". No rule, sort or toggle: the numbers live on
 * Castaways, the rule behind Rules.
 */
function PageFaces({ seasonId, g, choices, blocked, chosen, second = null, onTap }: { seasonId: string; g: GameView; choices: GameView["cast"]; blocked: Map<string, { reason?: string; episode: number }>; chosen: string[]; second?: string | null; onTap: (id: string) => void }) {
  const say = useSay();
  const groups: { name: string | null; colour: string | null; cast: GameView["cast"] }[] = [];
  for (const c of choices) {
    const name = c.tribe?.name ?? null;
    const at = groups.find((x) => x.name === name);
    if (at) at.cast.push(c);
    else groups.push({ name, colour: c.tribe?.colour ?? null, cast: [c] });
  }
  const headed = groups.length > 1;
  if (isCrowd(choices))
    return (
      <div data-page-faces>
        <CrowdPick
          people={choices.map((c) => ({ id: c.id, name: c.name, line: second === c.id ? "Also stays" : chosen.includes(c.id) ? "Your pick" : headed ? (c.tribe?.name ?? null) : null, off: blocked.has(c.id) ? `Used ${say.ep(blocked.get(c.id)!.episode, "short")}` : null }))}
          chosen={second ? [...chosen, second] : chosen}
          onTap={onTap}
          attrs={(id, name) => ({ "data-pick": id, "data-answer-face": id, "data-answer-name": name })}
          label="Your pick"
        />
      </div>
    );
  return (
    <div data-page-faces className="grid gap-3">
      {groups.map((grp) => (
        <div key={grp.name ?? "all"}>
          {headed && grp.name && (
            <p className="type-label mb-1.5 flex items-center gap-1.5 text-muted-foreground">
              <i className="inline-block h-2.5 w-[3px] rounded-[1px]" style={{ background: grp.colour ?? "var(--muted-foreground)" }} aria-hidden />
              {grp.name}
            </p>
          )}
          <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
            {grp.cast.map((c) => {
              const no = blocked.get(c.id);
              const isSecond = second === c.id;
              const on = chosen.includes(c.id) || isSecond;
              const used = no ? `Used ${say.ep(no.episode, "short")}` : null;
              return (
                <div key={c.id} className="relative min-w-0">
                  <button
                    type="button"
                    data-pick={c.id}
                    data-answer-face={c.id}
                    data-answer-name={c.name}
                    disabled={!!no}
                    onClick={() => onTap(c.id)}
                    aria-pressed={on}
                    aria-label={`${c.name}${isSecond ? ", also stays" : on ? ", your pick" : used ? `, ${used.toLowerCase()}` : ""}`}
                    className={`w-full nd-press grid justify-items-center gap-1 rounded-[3px] px-1 pb-1.5 pt-1.5 text-center focus-visible:outline-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
                  >
                    <span className={`relative block w-full overflow-hidden rounded-[2px] ${used ? "opacity-35 grayscale" : ""}`}>
                      <Face src={c.photo} name={c.name} className="aspect-square w-full rounded-[2px] text-[22px]" />
                      {c.tribe?.colour && <i className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.tribe.colour }} aria-hidden />}
                    </span>
                    <b className={`min-w-0 max-w-full text-[13.5px] font-bold ${used ? "text-muted-foreground" : ""}`}>
                      <FitName px={13.5}>{castName(c, g)}</FitName>
                    </b>
                    {(on || used) && (
                      <small className={`type-caption max-w-full truncate text-[12px] tracking-[0.04em] ${on ? "text-foreground" : "text-muted-foreground"}`}>{isSecond ? "Also stays" : on ? "Your pick" : used}</small>
                    )}
                  </button>
                  <Peek seasonId={seasonId} who={c} called={castName(c, g)} game={g.leagueId} choose={used ? { label: used, off: true } : { label: on ? "Your pick" : `Pick ${castName(c, g)}`, off: on, onChoose: () => onTap(c.id) }} />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function poolParts(g: GameView): ReactNode {
  const t = g.twists?.pool;
  if (!t) return null;
  const bits: ReactNode[] = [];
  // Lives as figures first (round e3p, BACKLOG 455's tally: one heart style everywhere), the count in words after them.
  if (t.livesOf) bits.push(<span key="l" className="inline-flex items-center gap-1.5"><Tally items={[{ kind: "lives", have: Math.max(0, t.lives ?? 0), of: t.livesOf }]} size="sm" />{t.lives === 1 ? "1 life left" : t.lives ? `${t.lives} lives left` : "No lives left"}</span>);
  if (t.mulligansOf) bits.push(<span key="m" className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5" aria-hidden />{t.mulligans === 1 ? "1 mulligan left" : t.mulligans ? `${t.mulligans} mulligans left` : "No mulligans left"}</span>);
  // The pool's ledger (the user, 2026-12-10: "nothing tells us what our point balance is nor how to get points"): the balance and how
  // it's earned, beside what spends it. A buyback is the game's, not a choice: when your lives run out it brings you back once, for its
  // cost off your points; said as that, and only while its window is open (or once used).
  const f = g.page.facts;
  const pts = g.you?.points ?? null;
  if (pts != null && f.perPick) bits.push(<span key="p" data-pool-points={pts} className="inline-flex items-center gap-1"><b className="type-num text-foreground">{pts}</b> {pts === 1 ? "point" : "points"} · +{f.perPick} a right pick</span>);
  const pt = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
  if (t.buybacks && t.buybacks.left && t.buybacks.open !== false)
    bits.push(<span key="b" data-pool-buyback="open" className="inline-flex items-center gap-1"><RotateCcw className="size-3.5" aria-hidden />Lives run out? You&apos;re bought back in {t.buybacks.left === 1 ? "once" : `${t.buybacks.left} times`}{f.buyback?.before ? ` before ${phaseWord(f.buyback.before)} starts` : ""}, −{pt(t.buybacks.cost)}</span>);
  else if (t.buybacks && !t.buybacks.left) bits.push(<span key="b" data-pool-buyback="used" className="inline-flex items-center gap-1"><RotateCcw className="size-3.5" aria-hidden />Bought back in · −{pt(t.buybacks.cost)}</span>);
  return bits.length ? bits : null;
}

/** Round 5 (B2): a pool's two places, your pick and the second, side by side; the outlined one is what a face tap fills. */
function PickPlaces({ g, first: one, second, place, onPlace, onClear, always, lives }: { g: GameView; first: string | null; second: string | null; place: "first" | "second"; onPlace: (p: "first" | "second") => void; onClear: () => void; always: boolean; lives: boolean }) {
  const box = (key: "first" | "second", id: string | null, label: string, empty: string) => {
    const c = id ? faceIn(g, id) : null;
    const on = place === key;
    return (
      // The slot a tap fills is the chosen lift (A10: no green ring, no dashes); the other sits on Raised.
      <div className={`relative flex min-h-16 min-w-0 flex-1 items-center gap-2.5 rounded-[3px] p-2 ${on ? "chosen" : "bg-secondary"}`}>
        <button type="button" data-pick-place={key} aria-pressed={on} onClick={() => onPlace(key)} className="absolute inset-0 rounded-[3px]" aria-label={`${label}${c ? `: ${c.name}` : ""}`} />
        {c ? (
          <Face src={c.photo} name={c.name} className="pointer-events-none size-11 flex-none rounded-[3px] text-[18px]" />
        ) : (
          <span aria-hidden className="pointer-events-none size-11 flex-none rounded-[3px] bg-background/40" />
        )}
        {/* Beside the second's Clear, up to its own room: the name's column is narrow there. */}
        <span className={`pointer-events-none min-w-0 flex-1 ${key === "second" && second ? "-mr-2.5" : ""}`}>
          <small className="type-kicker block text-muted-foreground">{label}</small>
          <b className={`block text-body-small ${c ? "font-semibold" : "truncate font-normal text-muted-foreground"}`}>{c ? <FitName px={14} least={10}>{castName(c, g)}</FitName> : empty}</b>
        </span>
        {key === "second" && second && (
          <button type="button" data-pick-clear onClick={onClear} aria-label="Take the second pick out" className="relative z-[1] -my-2 -mr-2 grid size-11 flex-none place-items-center text-muted-foreground">
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
    );
  };
  return (
    <div data-pick-places className="mb-2.5">
      <div className="flex gap-2">
        {box("first", one, "Your pick", "Tap someone")}
        {box("second", second, "Also stays", "Tap someone")}
      </div>
      {/* The outcome before saving (A10), once both are set; the rule otherwise lives in Rules. */}
      {one && second && (
        <p data-pick-both className="type-small mt-1.5 text-muted-foreground">
          {castName(faceIn(g, one), g)} and {castName(faceIn(g, second), g)} · {always ? "both must stay" : "both must stay on a night two go home"}, or {lives ? "you lose a life" : "your run ends"}
        </p>
      )}
    </div>
  );
}

function OutlastPanel({ g, pickup }: { g: GameView; pickup: Move | undefined }) {
  const say = useSay();
  const team = (g.you?.team ?? []).map((id) => faceIn(g, id)).filter((c) => !!c);
  if (!team.length) return <Note>Your team shows here once the draft&rsquo;s done.</Note>;
  return (
    <>
      <p className="mb-2.5 text-detail text-muted-foreground">
        {pickup ? `No lineup in ${g.name || g.gameName}, but one of yours is out: pick who comes in.` : `Nothing to set in ${g.name || g.gameName}. Your ${team.length} just have to last.`}
      </p>
      {team.map((c) => (
        <div key={c.id} className={`flex min-h-14 items-center gap-3 border-t border-border py-1.5 ${c.knocked ? "opacity-(--nd-dim)" : ""}`}>
          <Face src={c.photo} name={c.name} out={c.knocked} className="size-10 rounded-[3px]" />
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold">{c.name}</b>
            <small className={`block text-detail ${c.knocked ? "text-foreground/85" : "text-muted-foreground"}`}>
              {c.left ? `Out${c.out ? ` · ${say.Ep(c.out)}` : ""}${c.place ? ` · finished ${ordinal(c.place)}` : ""}` : "Still in"}
            </small>
          </span>
          <b className="type-num text-num">{c.points ?? 0}</b>
        </div>
      ))}
      {pickup && <ReplaceRow pickup={pickup} />}
    </>
  );
}
