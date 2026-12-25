"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { useCouchGames, useCouchHub, useCurrentCouch, useHome, useJoinIn, useLeagueTeamList, useTeamSchedule, useWizardOptions, useYourTeams, type Couch, type FollowedTeam, type Home, type HomeShow, type JoinGame, type Move, type TeamSchedule } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { PracticeStrip, shake } from "../tour/practice";
import { later, type Wait } from "../later";
import { LaterWait } from "../ui/later-failed";
import { Sheet } from "../ui/sheet";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { resumeJobs, setReopen } from "./gallery-bold/ai-jobs";
import { plainStart } from "./gallery-bold/flags";
import { lockWords } from "./gallery-bold/model";
import { WallStop, WallWaiting } from "../start/stop";
import { TeamMark } from "../sports/parts";
import { openSports, startOn } from "../sports/sheets";
import { useStripGames } from "../sports/strip-games";
import type { Bug } from "../sports/scorebug";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { begun as hasBegun, isOver, useGameScores, useNow } from "../sports/scores";
import { asRow } from "../sports/team";
import { MatchupRows } from "../sports/matchup-row";
import { HeldHead, HeldShow, SportGlanceChip, SportGlanceLine, SportMatchupLine, SportRowMarks, useHeldRows } from "../sports/glance-words";
import { Faces } from "../ui/bars";
import { joinable } from "./join-game";
import { someNamed } from "@/lib/game/people-named";
import { isNamedDay } from "@/lib/sports/big-days";
import { leagueName } from "@/lib/sports/matchup";
import { playName } from "@/lib/sports/play-name";
import { moveWords } from "@/lib/sports/game-glance";
import { verbLine } from "../games";
import { isDanger, PlaceChip } from "../ui/place-chip";
import { draftSoonWords, draftWhen } from "../show/draft-words";
import { seasonTail, seasonWord } from "@/lib/game/season-name.js";

// Start a game (docs/PLAN-start-a-game-redo.md B1: the bold gallery, gallery-bold/, for every start), opened from anywhere signed in
// with openStartGame:
//   - with a season: the gallery on it (Choose a game, Set it up, Start), whatever the season's state: still airing, aired (at your
//     own pace), a sport's, the episode on now;
//   - without one (the hub's foot, Commercial break, Get the couch going with nothing to suggest): Pick the show first, from your
//     shows still airing; one that isn't a game yet goes to Make it a game;
//   - `again` (Play it again): the same game, its rules and name, reopened on its screen for the show's next season;
//   - `practice` (the first-time tour's): the same sheet with a Practice strip, the show the tour practice-added first in Pick the
//     show, and Start ending in the practice finish: nothing is started.
// Starting it opens the game's own page.

/** The tour's practice: the show to offer first (the one it practice-added; not on your list), and what to do once it closes. */
export type StartPractice = { seasonId: string | null; label: string | null; artUrl: string | null; onClose: () => void };

export type StartTarget = {
  seasonId?: string | null;
  couchId?: string | null;
  again?: string | null;
  practice?: StartPractice;
  /** The sheet's view to open on (Describe's See it: "describe"). */
  screen?: "describe" | "own";
  /** How long a game starts out: "next" for just the next episode or game (a team's Next game), "few" for a show's next three, "season" for the season
   *  where a game can run it (a team's Their season), else each game's own default. */
  length?: "next" | "few" | "season" | null;
  /** C4 (solo): open straight on one of the gallery's games (its base's id), with this many computer players in it. */
  base?: string | null;
  bots?: number | null;
  /** B5: a sport's matchup to open on (This game), its ESPN id. */
  event?: string | null;
  /** Round e3y: the team a one-game draft is drafted from (its Draft from, set before it opens: the draft card's Patriots). */
  pickFrom?: string | null;
  /** Open on this kind already made, its first move on it (the wall's Play it for real). */
  ready?: string | null;
  /** The door it was opened from, kept with the game it leads to ("games": the Games page; none: anywhere else). */
  door?: string | null;
  /** Where its first step's back goes (the sheet it was opened from: a game's, docs/PLAN-sports-polish.md step 3); none: it closes. */
  back?: (() => void) | null;
  /** What else the door it was opened from has to start, a row each over the wall ("Make one on Ep 8", from your point in it). */
  also?: StartAlso[];
};
export interface StartAlso {
  id: string;
  title: string;
  sub: string;
  onPick: () => void;
}

type Store = { target: StartTarget | null; n: number };
let store: Store = { target: null, n: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { target: null, n: 0 };

/** The gallery and everything past it: not sent with every page (later.tsx). The kinds of game come with it, for its first look. */
const BoldSheet = later(
  "start",
  () => Promise.all([import("./gallery-bold/bold-sheet"), import("@/lib/game/start-gallery/index.js")]).then(([m]) => m.BoldSheet),
  StartWaiting
);
/** Till it's here: its own loading look (bold-sheet.tsx). */
function StartWaiting({ open, onOpenChange, o, seasonId, start, wait }: { open: boolean; onOpenChange: (o: boolean) => void; o?: { label: string }; seasonId: string; start: { back?: (() => void) | null }; wait: Wait }) {
  return (
    <WallStop open={open} seasonId={seasonId} label={o?.label ?? null} onBack={() => (onOpenChange(false), start.back?.())}>
      <div data-gallery={wait.failed ? "failed" : "loading"} className="flex flex-col gap-3">
        {!wait.failed && <WallWaiting />}
        <LaterWait wait={wait} block="hidden" />
      </div>
    </WallStop>
  );
}

/** Open Start a game: for a season, or Pick the show first. */
export function openStartGame(target: StartTarget = {}) {
  void BoldSheet.bring();
  store = { ...store, target: null };
  emit();
  setTimeout(() => {
    store = { target, n: store.n + 1 };
    emit();
  }, 30);
}

const close = () => {
  store = { ...store, target: null };
  emit();
};

function useStartTarget(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
}

/** The sheets' host, in the signed-in layout. */
export function StartGameSheets() {
  const { target, n } = useStartTarget();
  const onOpenChange = (o: boolean) => {
    if (o) return;
    const practice = target?.practice;
    close();
    practice?.onClose();
  };
  // Describe's See it reopens the sheet on Describe (ai-jobs.ts), and a wait this tab had going before the phone reloaded it
  // carries on.
  useEffect(() => {
    setReopen((seasonId, couchId) => openStartGame({ seasonId, couchId, screen: "describe" }));
    resumeJobs();
    return () => setReopen(null);
  }, []);
  return (
    <>
      <PickShowSheet key={`pick-${n}`} open={!!target && !target.seasonId} couchId={target?.couchId ?? null} practice={target?.practice} beside={target?.door === "games"} onOpenChange={onOpenChange} />
      <StartRouter key={`start-${n}`} target={target?.seasonId ? target : null} onOpenChange={onOpenChange} />
    </>
  );
}

/**
 * Which Start a game a season gets: the gallery (docs/PLAN-start-a-game-redo.md B1; gallery-bold/) for every start: a season with
 * episodes still to air, one that's aired (at your own pace: where you are, or from the top), Play it again (the old game reopened on
 * its base's screen), a sport's season, the episode on now (Include it), and the first-time tour's practice. A show that isn't a
 * game yet says so, with Make it a game.
 */
function StartRouter({ target: asked, onOpenChange }: { target: StartTarget | null; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const current = useCurrentCouch(home);
  const [shown, setShown] = useState(asked);
  if (asked && asked !== shown) setShown(asked);
  const target = asked ?? shown;
  const couchId = target?.couchId ?? current?.id ?? null;
  // Include it: from the episode on now (its results not in yet).
  const [late, setLate] = useState(false);
  // At your own pace: where it starts (an episode that's aired; null: where the options say).
  // A show's opens where you are (your own next episode, when you're behind); Play it again and the practice, where the options say.
  const [catchUp, setCatchUp] = useState<number | "here" | null>(() => (asked?.again || asked?.practice || plainStart() ? null : "here"));
  const wiz = useWizardOptions(target?.seasonId ?? null, couchId, !!target?.seasonId, late, catchUp, target?.again ?? null);
  if (!target?.seasonId) return null;
  return (
    <BoldSheet
      open={!!asked}
      onOpenChange={onOpenChange}
      o={wiz.data}
      loading={wiz.isLoading || (wiz.isPlaceholderData && wiz.isFetching)}
      error={(wiz.error as Error | null) ?? null}
      couchId={couchId}
      seasonId={target.seasonId}
      start={{ late, setLate, catchUp, setCatchUp, practice: target.practice, again: target.again ?? null, screen: target.screen ?? null, length: target.length ?? null, base: target.base ?? null, bots: target.bots ?? null, back: target.back ?? null, event: target.event ?? null, pickFrom: target.pickFrom ?? null, door: target.door ?? null, ready: target.ready ?? null, also: target.also ?? [] }}
    />
  );
}

/** "Survivor 51". */
const labelOf = (s: HomeShow) => `${s.show.name.replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${seasonTail(s)}`;

type TeamGame = TeamSchedule["games"][number];
/** A team's games on now or to come, in order: one held from you is on by the clock. One long past its start that nobody said was over is left out. */
const toPlay = (games: TeamGame[], held: (g: TeamGame) => boolean, now: number) => games.filter((g) => !g.calledOff && !isOver(g, held(g), now) && !isOver(g, true, now));

/**
 * A team you follow, first in Start a game (round e3y, docs/design-round/e3y-spec.md; the user, 2026-12-13: "I follow the patriots, I
 * can make a game out of just the patriot games"): its next game ("Bills at Patriots · Tue 12:54 PM"), opening that matchup's games
 * (This game, the draft first), and under it, quieter, every game of theirs left (a game over their games). Nothing when it has no
 * game to come.
 */
function TeamRows({ t }: { t: FollowedTeam }) {
  const sched = useTeamSchedule(t.league, t.id);
  const s = sched.data;
  const now = useNow();
  const scores = useGameScores();
  const score = (g: TeamGame) => scores(asRow(g, t.league));
  const left = toPlay(s?.games ?? [], (g) => !score(g).open, now);
  const next = left[0];
  const begun = !!next && hasBegun(next, now);
  const said = begun ? score(next) : null;
  if (!s) return sched.isLoading ? <span aria-hidden className="my-1 block h-[72px] animate-pulse rounded-[6px] bg-secondary" /> : null;
  if (!next) return null;
  const opp = next.opponent?.short ?? "TBD";
  const words = next.home === false ? `${t.short} at ${opp}` : `${opp} at ${t.short}`;
  const when = next.at ? (next.tbd ? new Date(next.at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : lockWords(next.at)) : null;
  return (
    <div data-start-team={t.id} className="border-t border-border first:border-t-0">
      <button
        type="button"
        data-start-team-next={next.id}
        onClick={() => openGame(t.league, next.home === false && next.opponent ? { id: next.opponent.id, short: next.opponent.short } : { id: t.id, short: t.short }, next.id, begun)}
        className="nd-press flex min-h-[72px] w-full items-center gap-3 py-2 text-left"
      >
        <span className="grid size-14 flex-none place-items-center">
          <TeamMark abbr={t.abbreviation} color={t.color} size="md" team={teamKeyOf(t.league, t.id)} />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-row font-semibold">{words}</b>
          <small className="block text-detail text-muted-foreground">{said ? said.when : when ? `Next game · ${when}` : "Next game"}</small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
      {left.length > 1 && (
        <button
          type="button"
          data-start-team-season={t.id}
          onClick={() => {
            close();
            openSports({ kind: "start", target: { kind: "team", league: t.league, team: t.id, teamName: t.short, when: { kind: "season" } } });
          }}
          className="nd-press -mt-1 mb-1 flex min-h-11 w-full items-center gap-3 pl-[68px] text-left text-body-small font-semibold text-muted-foreground"
        >
          <span className="min-w-0 flex-1 truncate">
            Every {t.short} game left · {left.length}
          </span>
          <ChevronRight className="size-4 flex-none" aria-hidden />
        </button>
      )}
    </div>
  );
}

/**
 * A matchup's door (round e3y's walk at halftime: the league's week can't open a game outside it): on now, the game's sheet (Watch
 * along, Make a game on the rest of it); before it starts, Start a game on that one game (its This game, the draft first).
 */
function openGame(league: string, home: { id: string; short: string }, game: string, begun: boolean) {
  close();
  if (begun) openSports({ kind: "game", league, team: home.id, game });
  else openSports(startOn(league, home.id, home.short, { kind: "games", games: [game] }));
}

const homeOf = (g: Bug["g"]) => g.sides.find((x) => x.home) ?? g.sides[1] ?? g.sides[0];

/** "Starts in 6 min" (every sport's verb: make-game.ts startWord), "8:15 PM tonight", "Sun 1 PM". */
function kickWords(at: string | null, now: number): string {
  if (!at) return "Time to be set";
  const m = Math.round((Date.parse(at) - now) / 60_000);
  return m > 0 && m < 60 ? `Starts in ${m} min` : (lockWords(at) ?? "");
}

/**
 * On now & soon (round e3y; BACKLOG 474, the user, 2026-12-13: "you just randomly look up at the tv and want an easy way into a casual
 * game"): the games of your leagues on now or later today (sports/strip-games.ts's list, held as every score is), a card each to swipe,
 * yours first; a tap opens a game on it. "Every team" behind it, a grid of the league's teams.
 */
function OnNowSoon({ home, couch, onTeams, listed }: { home: Home; couch: Couch | null; onTeams: (() => void) | null; listed: Set<string> }) {
  const { bugs, around, now } = useStripGames(home, couch);
  // A matchup appears once in Play: in Join in when a couch game on it takes you (piece 3).
  const seen = new Set<string>(listed);
  const all = [...bugs, ...around].filter((b) => (seen.has(b.g.id) ? false : (seen.add(b.g.id), true)));
  // A game that's over has nothing left to start on; one held goes by the clock (leaving the row as it ended, it said so).
  const soon = all.filter((b) => (b.bucket === "live" || b.bucket === "started" || b.bucket === "today") && !isOver(b.g, b.bucket === "started", now));
  const list = (soon.length ? soon : all.filter((b) => b.bucket === "next").slice(0, 6))
    .sort((a, b) => Number(b.bucket === "live" || b.bucket === "started") - Number(a.bucket === "live" || a.bucket === "started") || (a.g.at ? Date.parse(a.g.at) : Infinity) - (b.g.at ? Date.parse(b.g.at) : Infinity))
    .slice(0, 12);
  if (!list.length) return null;
  return (
    <section data-start-onnow={list.length} className="-mx-4 mb-1">
      <div className="flex items-baseline justify-between px-4">
        <SectionHead>{soon.length ? "On now & soon" : "Coming up"}</SectionHead>
        {onTeams && (
          <button type="button" data-start-every-team onClick={onTeams} className="nd-press -my-2 flex min-h-11 items-center gap-0.5 text-body-small font-semibold text-muted-foreground">
            Every team
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="mt-1.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [scroll-padding-inline:16px]">
        {list.map(({ g, bucket }) => {
          const on = bucket === "live" || bucket === "started";
          const h = homeOf(g);
          const clock = bucket === "live" ? (g.clock?.display && g.clock.period ? `Q${g.clock.period}` : null) : null;
          return (
            <button
              key={g.id}
              type="button"
              data-start-onnow-game={g.id}
              onClick={() => openGame(g.league, { id: h.id, short: h.short }, g.id, on)}
              aria-label={`${g.sides.map((x) => x.short).join(" at ")}: ${on ? "on now, a game on the rest of it" : `${kickWords(g.at, now)}, start a game on it`}`}
              className="nd-press flex min-h-[148px] w-[208px] flex-none snap-start flex-col rounded-[16px] bg-secondary p-3.5 text-left transition-transform active:scale-[0.98]"
            >
              <span className="flex min-h-5 items-center gap-1.5 text-detail font-bold">
                {on ? (
                  <>
                    {bucket === "live" && <i className="size-[7px] flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />}
                    {bucket === "live" ? `On now${clock ? ` · ${clock}` : ""}` : `Started ${g.at ? new Date(g.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : ""}`.trim()}
                  </>
                ) : (
                  <span className="text-muted-foreground">{kickWords(g.at, now)}</span>
                )}
              </span>
              {g.sides.map((x) => (
                <span key={x.id} className="mt-2 flex min-w-0 items-center gap-2.5">
                  <TeamMark abbr={x.abbreviation} color={x.color} size="sm" team={teamKeyOf(g.league, x.id)} />
                  <b className="truncate text-[17px] font-extrabold leading-tight">{x.short}</b>
                </span>
              ))}
              <span className="mt-auto flex items-center gap-0.5 pt-2.5 text-detail font-semibold text-muted-foreground">
                {on ? "A game on the rest of it" : "Start a game on it"}
                <ChevronRight className="size-3.5" aria-hidden />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Every team (round e3y): a league's teams as their marks, four across; a tap opens a game on that team's next game. */
function EveryTeam({ leagues }: { leagues: { league: string; name: string }[] }) {
  const [league, setLeague] = useState(leagues[0]?.league ?? "");
  const list = useLeagueTeamList(league, !!league).data?.teams ?? [];
  const [picked, setPicked] = useState<{ id: string; short: string } | null>(null);
  return (
    <div data-start-teams-grid={league} className="pb-2">
      {leagues.length > 1 && (
        <div className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {leagues.map((l) => (
            <button key={l.league} type="button" onClick={() => setLeague(l.league)} aria-pressed={l.league === league} className={`h-9 flex-none rounded-full px-3.5 text-body-small font-bold ${l.league === league ? "bg-foreground/[0.12] outline outline-[1.5px] -outline-offset-[1.5px] outline-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}>
              {l.name}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 gap-1.5">
        {[...list].sort((a, b) => a.short.localeCompare(b.short)).map((t) => (
          <button key={t.id} type="button" data-start-team-grid={t.id} disabled={!!picked} onClick={() => setPicked({ id: t.id, short: t.short })} className={`nd-press flex min-h-[84px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[12px] px-1 ${picked?.id === t.id ? "bg-secondary" : ""}`}>
            <TeamMark abbr={t.abbreviation} color={t.color} size="md" team={teamKeyOf(league, t.id)} />
            <span className="w-full truncate text-center text-[12.5px] font-semibold">{t.short}</span>
          </button>
        ))}
        {!list.length && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <span key={i} aria-hidden className="h-[84px] animate-pulse rounded-[12px] bg-secondary" />)}
      </div>
      {picked && <ToNextGame league={league} team={picked} onNone={() => (setPicked(null), toast.quiet(`No ${picked.short} game to come`))} />}
    </div>
  );
}

/** A team picked on Every team: its next game (or the one on now) opened, once its schedule's in. */
function ToNextGame({ league, team, onNone }: { league: string; team: { id: string; short: string }; onNone: () => void }) {
  const s = useTeamSchedule(league, team.id).data;
  const scores = useGameScores();
  const now = useNow();
  useEffect(() => {
    if (!s) return;
    const g = toPlay(s.games, (x) => !scores(asRow(x, league)).open, now)[0];
    if (!g) return onNone();
    const begun = hasBegun(g, now);
    openGame(league, g.home === false && g.opponent ? { id: g.opponent.id, short: g.opponent.short } : team, g.id, begun);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);
  return <p className="mt-3 text-center text-detail text-muted-foreground">Finding their next game…</p>;
}

/**
 * Join in (the redesign's piece 3, docs/design-round/piece3-intent.md 3a and 4; PFD R7): what the couch is playing that takes you,
 * above starting a new one. Shows first, each under its own art; then the matchups with a couch game on them (one form: piece 2's row,
 * the couch's faces on the side each took), three and the rest a tap away; then longer games. Every row opens: a show game its page
 * (where you join it in place), a matchup its screen (a team there is the pick), a longer game its page. Nothing here picks, and nothing is yellow.
 */
function JoinIn({ couchId, beside = false, onListed, onReady }: { couchId: string; beside?: boolean; onListed: (events: Set<string>) => void; onReady: () => void }) {
  const nav = useNav();
  const cg = useCouchGames(couchId, true, { calls: true });
  const ji = useJoinIn(couchId);
  const now = useNow();
  const noSports = useHome().data?.sports === false;
  const [sportsOpen, setSportsOpen] = useState(false);
  const matchups = ji.data?.matchups ?? [];
  const key = matchups.map((m) => m.event).join(",");
  useEffect(() => onListed(new Set(key ? key.split(",") : [])), [key, onListed]);
  const loaded = !cg.isLoading && !ji.isLoading;
  useEffect(() => {
    if (loaded) onReady();
  }, [loaded, onReady]);
  // A first view never guesses: until both reads are in, the rows' places hold wordless plates.
  if (cg.isLoading || ji.isLoading)
    return (
      <section aria-busy data-play-join="loading" className="flex min-h-[70dvh] flex-col gap-1.5 pb-1">
        <span aria-hidden className="mb-1 mt-1 block h-4 w-20 rounded-[2px] bg-secondary" />
        <span aria-hidden className="block h-[100px] animate-pulse rounded-[2px] bg-secondary" />
        <span aria-hidden className="block h-[100px] animate-pulse rounded-[2px] bg-secondary" />
      </section>
    );
  const games = cg.data?.games ?? [];
  const takes = (g: JoinGame) => joinable(g) && !g.lockedDown;
  const seasons = (cg.data?.seasons ?? []).filter((x) => x.games.some((g) => !g.sport && takes(g)));
  const longer = games.filter((g) => g.sport && !g.event && takes(g) && (!g.kickoff || Date.parse(g.kickoff) > now - 4 * 86_400_000));
  // A day everybody knows (Christmas): the couch's picks on it stand by themselves, whoever's looking, and open where they're picked.
  const days = longer.filter((g) => g.many && !g.played && isNamedDay(g.on?.what ?? ""));
  const rest = longer.filter((g) => !days.includes(g));
  const yours = beside ? null : <YourGames couchId={couchId} games={games} seasons={cg.data?.seasons ?? []} now={now} />;
  // Someone with no team and no sports game (the home's `sports`): the couch's sports fold into one closed row (Home's round: the couch
  // shielded from sports, a way in kept).
  const shielded = noSports && (matchups.length > 0 || rest.length > 0);
  if (!seasons.length && !matchups.length && !longer.length) return yours;
  const art = new Map((cg.data?.seasons ?? []).map((x) => [x.seasonId, x]));
  const who = (g: JoinGame) => (
    <>
      {!g.sport && verbLine(g.gameType) && <span className="mt-0.5 block truncate text-detail text-foreground/85">{verbLine(g.gameType)}</span>}
      <span className="mt-0.5 flex items-center gap-1.5 text-detail text-muted-foreground">
        {g.faces.length > 0 && <Faces marks={g.faces.map((f) => ({ userId: f.userId, name: f.name }))} size={20} max={5} />}
        <span className="truncate">
          {g.players} playing · {g.you?.asked ? "asked" : g.mode === "ask" ? "ask to join" : "join"}
        </span>
      </span>
    </>
  );
  const row = (g: JoinGame, onClick: () => void, start?: ReactNode, under?: ReactNode) => (
    <button key={g.leagueId} type="button" data-play-game={g.leagueId} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
      {start}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold">{playName(g)}</b>
        {under ?? who(g)}
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
  return (
    <>
    {yours}
    <section data-play-join className="pb-1">
      <PartHead>Join in</PartHead>
      <div className="mt-1.5 flex flex-col gap-3">
        {/* The day itself first: it's today's, and under a show's games it read as one more of them. */}
        {days.length > 0 && (
          <div data-play-days>
            {days.map((g) =>
              row(
                g,
                () => {
                  close();
                  nav.push(paths.league(g.many!.league, "games"));
                },
                undefined,
                <>
                  <span className="mt-0.5 block text-pretty text-detail text-foreground/85">{`${g.many!.games} ${leagueName(g.many!.league)} games: tap who you think wins`}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-detail text-muted-foreground">
                    <Faces marks={g.faces.map((f) => ({ userId: f.userId, name: f.name }))} size={20} max={5} />
                    <span className="min-w-0 truncate">{`${someNamed(g.faces.map((f) => f.name))} ${g.faces.length === 1 ? "has" : "have"} picked`}</span>
                  </span>
                </>
              )
            )}
          </div>
        )}
        {seasons.map((x) => (
          <div key={x.seasonId} data-play-show={x.seasonId}>
            {/* The show leads by its own art, at a matchup's mass (PFD R2: shows first to the eye too). */}
            <div className="relative h-[100px] overflow-hidden rounded-[2px]">
              <ShowArt seasonId={`play-${x.seasonId}`} artUrl={x.artUrl} name={x.name} bare className="absolute inset-0 size-full" />
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,8,12,.82),rgba(6,8,12,.2)_75%)]" />
              <b className="type-caption absolute bottom-2.5 left-3.5 right-3.5 truncate text-[24px] leading-none text-white">{x.name.replace(/\s*\([^)]*\)\s*$/, "")}</b>
            </div>
            {/* A show game opens its page, where you join it in place (BACKLOG 558: never a sheet on this sheet). */}
            <div>
              {x.games
                .filter((g) => !g.sport && takes(g))
                .map((g) =>
                  row(g, () => {
                    close();
                    if (g.seasonId) nav.push(paths.gamePage(g.seasonId, g.leagueId));
                  })
                )}
            </div>
          </div>
        ))}
        {shielded && !sportsOpen && (
          <button type="button" data-play-sports onClick={() => setSportsOpen(true)} className="nd-press flex min-h-[52px] w-full items-center gap-3 border-y border-border text-left">
            <b className="flex-1 text-row font-semibold">Sports</b>
            <span className="text-detail text-muted-foreground">{matchups.length + rest.length}</span>
            <ChevronRight className="size-5 flex-none rotate-90 text-muted-foreground" aria-hidden />
          </button>
        )}
        {(!shielded || sportsOpen) && (
        <>
        {/* What a row is for, said once over them (the cold read: a matchup alone read as a TV listing, or a bet between two people). */}
        {matchups.length > 0 && <h4 className="type-label -mb-1.5 text-muted-foreground">Pick who wins</h4>}
        {matchups.length > 0 && (
          <MatchupRows
            items={matchups}
            onOpen={(m) => {
              close();
              nav.push(paths.matchup(m.league, m.event));
            }}
          />
        )}
        {rest.length > 0 && (
          <div data-play-longer>
            {rest.map((g) =>
              row(
                g,
                () => {
                  close();
                  if (g.seasonId) nav.push(paths.gamePage(g.seasonId, g.leagueId));
                },
                <ShowArt seasonId={`play-l-${g.leagueId}`} artUrl={(g.seasonId && art.get(g.seasonId)?.artUrl) || null} name={g.on?.what ?? g.name} bare className="size-11 flex-none rounded-[3px]" />
              )
            )}
          </div>
        )}
        </>
        )}
      </div>
    </section>
    </>
  );
}

const DAY_MS = 86_400_000;
/** "Mon 8:00 PM": a move's lock on a row. */
const lockOf = (iso: string) => new Date(iso).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });

/**
 * Your games (the couch's All games' You're playing, folded in: the census's second answer, Home's round, home-intent.md): shows
 * first, each under its art, a row a game by its own name with its fact and your place on the right (l1-views-shape.md §3: the
 * composer's words, as Tonight's card says them), or the move it needs (the needs-you dot before the move and its lock) with the place
 * still on the right; an ended game says who won with your finish ("1st" green when it's yours); archived games fold under the show
 * into "Archive · 2 games". Then sports, a longer game a row each and the one-game games a row per matchup (organize by the game: never
 * a row a question), three and then More in place. Every row opens the game; nothing here is yellow.
 */
function YourGames({ couchId, games, seasons, now }: { couchId: string; games: JoinGame[]; seasons: { seasonId: string; name: string; artUrl: string | null }[]; now: number }) {
  const nav = useNav();
  const homeRead = useHome().data;
  const moves = homeRead?.moves ?? [];
  const hub = useCouchHub(couchId).data;
  const glance = new Map((hub?.games ?? []).map((g) => [g.leagueId, g]));
  const [more, setMore] = useState(false);
  const [archive, setArchive] = useState<string | null>(null);
  // A game stays once it's over, saying how it ended, until it's archived (the main session, 2026-12-20: one rule for shows and
  // sports); a show's archived ones fold into its Archive, a sport's leave.
  const mine = games.filter((g) => g.you?.playing && (!g.sport || !g.archived));
  // Your moves in games this couch doesn't hold (another couch's, a solo one): a row each under its show, so the dots here are
  // exactly Home's (PFD R5, R18).
  const listed = new Set(mine.map((g) => g.leagueId));
  const away = new Map<string, { seasonId: string; name: string; artUrl: string | null; moves: Move[] }>();
  for (const m of moves) {
    if (listed.has(m.leagueId)) continue;
    const s = homeRead?.shows.find((x) => x.show.kind !== "sport" && x.games.some((g) => g.leagueId === m.leagueId));
    if (!s) continue;
    const b = away.get(s.seasonId) ?? { seasonId: s.seasonId, name: `${s.show.name}${seasonTail(s)}`, artUrl: s.show.artUrl, moves: [] };
    if (!b.moves.some((x) => x.leagueId === m.leagueId)) b.moves.push(m);
    away.set(s.seasonId, b);
  }
  // A season whose games are all over isn't among the couch read's seasons (those take joiners): yours still show under it, named from
  // your home's shows, else the hub's.
  const listedSeasons = new Set(seasons.map((x) => x.seasonId));
  const finished = [...new Set(mine.filter((g) => !g.sport && g.seasonId && !listedSeasons.has(g.seasonId)).map((g) => g.seasonId!))].map((id) => {
    const s = homeRead?.shows.find((x) => x.seasonId === id);
    const h = (hub?.games ?? []).find((x) => x.seasonId === id);
    return { seasonId: id, name: s ? `${s.show.name}${seasonTail(s)}` : (h?.label ?? "Your show"), artUrl: s ? s.show.backdropUrl || s.show.artUrl : (h?.artUrl ?? null) };
  });
  const shows = [
    ...[...seasons, ...finished].map((x) => {
      const here = mine.filter((g) => !g.sport && g.seasonId === x.seasonId);
      return { ...x, games: here.filter((g) => !g.archived), archived: here.filter((g) => g.archived), away: away.get(x.seasonId)?.moves ?? [] };
    }),
    ...[...away.values()].filter((b) => !seasons.some((x) => x.seasonId === b.seasonId)).map((b) => ({ seasonId: b.seasonId, name: b.name, artUrl: b.artUrl, games: [] as JoinGame[], archived: [] as JoinGame[], away: b.moves })),
  ].filter((x) => x.games.length || x.archived.length || x.away.length);
  // A matchup stays a day and a half past its start (the strip's 36 hours), a longer game while it has a lock ahead or just past; one
  // that's over stays with its result until it's archived.
  const over = (g: JoinGame) => !!g.ended || !!g.played;
  const fresh = (g: JoinGame) => over(g) || !!g.days || !g.kickoff || Date.parse(g.kickoff) > now - 1.6 * DAY_MS;
  const sportLonger = mine.filter((g) => g.sport && !g.event && fresh(g));
  const byEvent = new Map<string, JoinGame[]>();
  for (const g of mine.filter((x) => x.sport && x.event && fresh(x))) byEvent.set(g.event!, [...(byEvent.get(g.event!) ?? []), g]);
  const at = (g: JoinGame) => (g.kickoff ? Date.parse(g.kickoff) : Infinity);
  // A sports game's league (its season's), for its glance words (lane 6: sports/glance-words.tsx); a row of one game only.
  const leagueOf = (g: JoinGame) => homeRead?.shows.find((s) => s.games.some((x) => x.leagueId === g.leagueId))?.sportsLeague ?? g.many?.league ?? null;
  const sportRows: { key: string; title: string; line: string; first: JoinGame; due: boolean; one?: boolean; all?: string[] }[] = [
    ...sportLonger.map((g) => ({ key: g.leagueId, title: playName(g), line: g.on?.what ?? "", first: g, due: moves.some((m) => m.leagueId === g.leagueId), one: true })),
    ...[...byEvent.values()]
      .sort((a, b) => Math.min(...a.map(at)) - Math.min(...b.map(at)))
      .map((xs) => ({
        key: xs[0].event!,
        title: xs[0].on?.what ?? playName(xs[0]),
        line: xs.length > 1 ? `Your ${xs.length} picks` : playName(xs[0]),
        first: xs[0],
        due: xs.some((g) => moves.some((m) => m.leagueId === g.leagueId)),
        one: xs.length === 1,
        all: xs.map((g) => g.leagueId),
      })),
  ];
  // Due first, then a game on now (begun within four hours), then the rest as they were (the check: the live game sat under "1 more"),
  // the ones over last.
  const onNow = (g: JoinGame) => !!g.kickoff && Date.parse(g.kickoff) <= now && Date.parse(g.kickoff) > now - 4 * 3_600_000;
  const overRow = (r: (typeof sportRows)[number]) => (r.all ? r.all.every((id) => { const g = games.find((x) => x.leagueId === id); return !!g && over(g); }) : over(r.first));
  const rank = (r: (typeof sportRows)[number]) => (r.due ? 0 : onNow(r.first) ? 1 : overRow(r) ? 3 : 2);
  const sports = sportRows.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
  // Several held rows on one league's games: one Show all over them (part 4's check), the rows their chevrons. Rows of two leagues
  // (rare) each keep their own.
  const sportLeagues = [...new Set(sports.map((r) => leagueOf(r.first)).filter((l): l is string => !!l))];
  const oneLeague = sportLeagues.length === 1 ? sportLeagues[0] : null;
  const heldRows = useHeldRows(oneLeague, sports.map((r) => (r.due ? [] : (r.all ?? [r.first.leagueId]))));
  const heldHead = !!oneLeague && heldRows.filter(Boolean).length > 1;
  if (!shows.length && !sports.length) return null;
  const open = (g: JoinGame) => {
    close();
    if (g.seasonId) nav.push(paths.gamePage(g.seasonId, g.leagueId));
  };
  // A move at the row's size (the main session's read: "Make your episode 6 pick · locks Wed 8…" ran past 390): the episode is the
  // lock's to say; the verb and the thing, then when it locks, on one line.
  // A pick says what the game asks (l4-shape.md A1: "Pick who stays", "Pick 2"), its move's own text.
  const MOVE_SHORT: Record<string, string> = { draftTurn: "Your turn in the draft", blindDraft: "Lock in your draft" };
  // The needs-you dot goes before the move's words (the shape: the move is what the row says first).
  const dot = <i data-your-due className="mt-[0.45em] size-2 flex-none rounded-full bg-chyron-line" aria-label="Needs you" />;
  const moveLine = (m: Move) => (
    <>
      {dot}
      {/* The time kept whole on one line ("Thu 8:00 / PM" broke at 390). */}
      <span className="line-clamp-2 font-semibold text-foreground">{[m.draft === "auction" ? `Place your bids · $${m.budget?.total ?? 100} to spend` : ((m.captain ? null : MOVE_SHORT[m.kind]) ?? moveWords(m.text)), m.deadline ? `${m.kind === "pickup" ? "due" : "locks"} ${lockOf(m.deadline).replace(/ (AM|PM)\b/, "\u00a0$1")}` : null].filter(Boolean).join(" · ")}</span>
    </>
  );
  // A fact games still playing on a show share, said once on its band (lane 7 part 6, PFD R1: "Finale next" opened 18 rows, "Starts
  // Ep 6" 20): the finale when every one is at it; the episode two or more start with ("Every game starts Ep 6" when it's all of them,
  // else "Games start Ep 6"). The rows that share it drop the words; the others keep their own.
  const shared = (games: JoinGame[]): { line: string; strip: RegExp } | null => {
    const hs = games.map((g) => glance.get(g.leagueId)).filter((h): h is NonNullable<typeof h> => !!h && h.life !== "end" && h.life !== "archived");
    if (hs.length < 2) return null;
    if (hs.every((h) => h.life === "final")) return { line: "Finale next", strip: /^Finale next(?: · )?/ };
    const by = new Map<string, number>();
    for (const h of hs) {
      const ep = h.life === "before" ? /^Starts Ep (\d+)/.exec(h.fact ?? "")?.[1] : undefined;
      if (ep) by.set(ep, (by.get(ep) ?? 0) + 1);
    }
    const [ep, n] = [...by.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
    if (!ep || n < 2) return null;
    // Never a count to check against the rows (the check: "20 games start Ep 6" over 21 rows sent the eye hunting for the odd one).
    return { line: n === hs.length ? `Every game starts Ep ${ep}` : `Games start Ep ${ep}`, strip: new RegExp(`^Starts Ep ${ep}(?: · )?`) };
  };
  // A draft that hasn't started says who starts it or when, in the strip's words (draft-words.ts); one that's on, whose turn (the hub).
  const soonOf = (leagueId: string) => homeRead?.shows.flatMap((x) => x.games).find((g) => g.leagueId === leagueId) ?? null;
  // Before the hub's read, a quiet block at the fact's size: never a guess.
  const factLine = (leagueId: string, strip?: RegExp) => {
    const own = soonOf(leagueId);
    if (own?.draftSoon) return <span className="line-clamp-2">{draftSoonWords(own.draftSoon, own.yourRole === "commissioner", (iso) => draftWhen(iso, now)).title}</span>;
    const h = glance.get(leagueId);
    if (!h?.fact) return hub ? null : <span aria-hidden className="block h-3 w-[150px] rounded-[2px] bg-secondary" />;
    // The chip beside it says how many: the couch's lives once (part 13).
    const rest0 = (strip ? h.fact.replace(strip, "") : h.fact).replace(/^The couch has \d+ (?:life|lives) left$/, (all) => (h.chip ? "Shared by the couch" : all));
    // Before the start, a game with nothing of its own to say ("4 playing") says what it asks, in Join In's words ("Set your lineup
    // each episode"), where it asks anything (best ball's kind is a lineup's, with no lineup to set: the home read's `asks`).
    const verb = h.life === "before" && /^\d+ playing$/.test(rest0) && own?.asks === "each" ? verbLine(own.gameType) : null;
    const rest = verb ?? rest0;
    const fact = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : h.fact;
    // One ink (PFD R2): a win is the green chip's to say; bold white is a move's.
    return <span className="line-clamp-2">{fact}</span>;
  };
  const chipOf = (leagueId: string) => {
    if (!hub) return <PlaceChip form={null} />;
    const h = glance.get(leagueId);
    return h?.chip ? <PlaceChip form={h.chip} tone={h.won ? "good" : h.out || h.life === "end" ? "muted" : isDanger(h.chip) ? "danger" : "ink"} /> : null;
  };
  const row = (key: string, title: string, line: ReactNode, end: ReactNode, onClick: () => void, start?: ReactNode, held?: { league: string; ids: string[] }) => {
    const chevron = <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />;
    const main = (
      <button key={key} type="button" data-your-game={key} onClick={onClick} className={`nd-press flex min-h-[60px] items-center gap-3 py-2 text-left ${held ? "min-w-0 flex-1" : "w-full border-t border-border first:border-t-0"}`}>
        {start}
        <span className="min-w-0 flex-1">
          <b className="line-clamp-2 text-row font-semibold">{title}</b>
          {/* Two lines beside a place and Show, never cut mid-word (lane 6 part 27: "126.9 points ahea..."). */}
          <span className="mt-0.5 flex min-w-0 items-start gap-1.5 text-detail leading-snug text-muted-foreground">{line}</span>
        </span>
        {end}
        {!held && chevron}
      </button>
    );
    if (!held) return main;
    // A sports row its results are held on: Show where its chevron goes (lane 6, BACKLOG 590 (b)), beside the row, never in it.
    return (
      <div key={key} className="flex items-center gap-2 border-t border-border first:border-t-0">
        {main}
        <HeldShow league={held.league} leagueIds={held.ids} fallback={<button type="button" tabIndex={-1} aria-hidden onClick={onClick} className="nd-press flex h-[60px] items-center">{chevron}</button>} />
      </div>
    );
  };
  const shown = more ? sports : sports.slice(0, 3);
  return (
    <section data-your-games className="pb-1">
      <PartHead>Your games</PartHead>
      <div className="mt-1.5 flex flex-col gap-3">
        {shows.map((x) => {
          const band = shared(x.games);
          return (
          <div key={x.seasonId} data-your-show={x.seasonId}>
            <div className="relative h-[64px] overflow-hidden rounded-[2px]">
              <ShowArt seasonId={`yours-${x.seasonId}`} artUrl={x.artUrl} name={x.name} bare className="absolute inset-0 size-full" />
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(6,8,12,.82),rgba(6,8,12,.2)_75%)]" />
              {/* The show's shared fact under its name, in the band's own ink (the shape: a fact, not a tag; no colour). */}
              <span className="absolute bottom-2 left-3.5 right-3.5 flex flex-col gap-1">
                <b className="type-caption truncate text-num leading-none text-white">{x.name.replace(/\s*\([^)]*\)\s*$/, "")}</b>
                {band && (
                  <span data-your-show-shared className="truncate text-detail font-semibold leading-none text-white/80">
                    {band.line}
                  </span>
                )}
              </span>
            </div>
            <div>
              {/* A game that needs you first under its band (one move a screen: the move comes first; the check found Weekly Calls'
                  move 20th of 21), the rest in their order. */}
              {/* Then the ones still going, a game that's over last (part 13: Race to 50, won by Alex, led the finale's list). */}
              {[...x.games].sort((a, b) => Number(moves.some((v) => v.leagueId === b.leagueId)) - Number(moves.some((v) => v.leagueId === a.leagueId)) || Number(glance.get(a.leagueId)?.life === "end") - Number(glance.get(b.leagueId)?.life === "end")).map((g) => {
                const m = moves.filter((v) => v.leagueId === g.leagueId).sort((a, b) => (a.deadline ? Date.parse(a.deadline) : Infinity) - (b.deadline ? Date.parse(b.deadline) : Infinity))[0];
                return row(g.leagueId, playName(g), m ? moveLine(m) : factLine(g.leagueId, band?.strip), chipOf(g.leagueId), () => open(g));
              })}
              {x.away.map((m) =>
                row(m.leagueId, m.leagueName, moveLine(m), null, () => {
                  close();
                  nav.push(paths.gamePage(x.seasonId, m.leagueId));
                })
              )}
              {x.archived.length > 0 && (
                <>
                  <button
                    type="button"
                    data-your-archive={x.seasonId}
                    aria-expanded={archive === x.seasonId}
                    onClick={() => setArchive((a) => (a === x.seasonId ? null : x.seasonId))}
                    className="nd-press flex min-h-11 w-full items-center gap-1.5 border-t border-border text-left text-detail text-muted-foreground"
                  >
                    <span className="flex-1">
                      Archive · {x.archived.length} {x.archived.length === 1 ? "game" : "games"}
                    </span>
                    <ChevronRight className={`size-5 flex-none transition-transform duration-200 ${archive === x.seasonId ? "rotate-90" : ""}`} aria-hidden />
                  </button>
                  {archive === x.seasonId &&
                    x.archived.map((g) => {
                      // One fact a line (the check: "Ended Ep 13 · Alex won by 7 points · you were 3rd" on 18 rows): who won and how, the
                      // finish a muted chip, "Ended Ep 6" only for a game that ended before the season's last.
                      const h = glance.get(g.leagueId);
                      const ended = Number(/^Ended Ep (\d+)/.exec(h?.line ?? "")?.[1] ?? 0);
                      const last = Math.max(0, ...x.archived.map((a) => Number(/^Ended Ep (\d+)/.exec(glance.get(a.leagueId)?.line ?? "")?.[1] ?? 0)));
                      const fact = h?.fact ? `${ended && ended < last ? `Ended Ep ${ended} · ` : ""}${h.fact.charAt(0).toUpperCase()}${h.fact.slice(1)}` : (h?.line ?? "Archived");
                      return (
                        <button key={g.leagueId} type="button" data-your-game={g.leagueId} data-your-archived="" onClick={() => open(g)} className="nd-press flex min-h-[52px] w-full items-center gap-3 border-t border-border py-1.5 pl-3 text-left">
                          <span className="min-w-0 flex-1">
                            <b className="line-clamp-2 text-row font-semibold text-muted-foreground">{playName(g)}</b>
                            <span className="mt-0.5 line-clamp-2 text-detail leading-snug text-muted-foreground">{fact}</span>
                          </span>
                          {h?.chip && <PlaceChip form={h.chip} tone="muted" />}
                          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
                        </button>
                      );
                    })}
                </>
              )}
            </div>
          </div>
          );
        })}
        {sports.length > 0 && (
          <div data-your-sports>
            {shows.length > 0 && <SectionHead>Sports</SectionHead>}
            {heldHead && <HeldHead league={oneLeague!} leagueIds={sports.filter((r) => !r.due).flatMap((r) => r.all ?? [r.first.leagueId])} />}
            {shown.map((r) =>
              row(
                r.key,
                r.title,
                <>
                  {r.due && !moves.some((m) => (r.all ?? [r.first.leagueId]).includes(m.leagueId)) && dot}
                  {r.due && moves.find((m) => (r.all ?? [r.first.leagueId]).includes(m.leagueId)) ? (
                    // The move when it's due (the plan's precedence: the move first), as a show's row says it.
                    moveLine(moves.find((m) => (r.all ?? [r.first.leagueId]).includes(m.leagueId))!)
                  ) : r.one && !r.due && leagueOf(r.first) ? (
                    <SportGlanceLine league={leagueOf(r.first)!} leagueId={r.first.leagueId} quiet={heldHead} fallback={<span className="line-clamp-2">{r.line}</span>} />
                  ) : !r.due && r.all && r.all.length > 1 && leagueOf(r.first) ? (
                    <SportMatchupLine league={leagueOf(r.first)!} leagueIds={r.all} quiet={heldHead} fallback={<span className="line-clamp-2">{r.line}</span>} />
                  ) : (
                    <span className="line-clamp-2">{r.line}</span>
                  )}
                </>,
                // The place beside a due move too, as a show's row keeps it (lane 6 part 52: the Head-to-head pick'em's "Make your 2 picks" with
                // no "2nd" between weeks); a game with no place yet has no chip.
                r.one && leagueOf(r.first) ? <SportGlanceChip league={leagueOf(r.first)!} leagueId={r.first.leagueId} /> : null,
                () => open(r.first),
                leagueOf(r.first) ? (
                  <SportRowMarks league={leagueOf(r.first)!} leagueIds={r.all ?? [r.first.leagueId]} fallback={<ShowArt seasonId={`yours-s-${r.key}`} artUrl={(r.first.seasonId && seasons.find((x) => x.seasonId === r.first.seasonId)?.artUrl) || null} name={r.title} bare className="size-11 flex-none rounded-[3px]" />} />
                ) : (
                  <ShowArt seasonId={`yours-s-${r.key}`} artUrl={(r.first.seasonId && seasons.find((x) => x.seasonId === r.first.seasonId)?.artUrl) || null} name={r.title} bare className="size-11 flex-none rounded-[3px]" />
                ),
                // Held: Show where the chevron goes (not while a move is due: the move leads).
                leagueOf(r.first) && !r.due && !heldHead ? { league: leagueOf(r.first)!, ids: r.all ?? [r.first.leagueId] } : undefined
              )
            )}
            {sports.length > 3 && !more && (
              <button type="button" data-your-more onClick={() => setMore(true)} className="nd-press flex h-11 w-full items-center gap-1 border-t border-border text-body-small font-semibold text-muted-foreground">
                {sports.length - 3} more
                <ChevronRight className="size-4 rotate-90" aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** Play's two parts, a step above their sections' labels (the check: "Start a new game" over "Your shows" read as one stack). */
const PartHead = ({ children }: { children: string }) => <h3 className="type-caption mb-1 mt-6 text-[21px] leading-none first:mt-1">{children}</h3>;

const SectionHead = ({ children }: { children: string }) => <h3 className="mb-0.5 mt-4 type-label text-muted-foreground first:mt-1">{children}</h3>;

/** Pick the show (the mock's startGamePicker): your shows still to finish, soonest first; how many games the couch has on each. In
 *  the tour's practice, the show it practice-added comes first. Round e3y: "What's it on?", the teams you follow first (their next
 *  games), then your shows, then the sports leagues; a team's own seasons (one game, their games) fold into its rows. */
function PickShowSheet({ open, couchId: asked, practice, beside = false, onOpenChange }: { open: boolean; couchId: string | null; practice?: StartPractice; /** Opened from Games, which has your games on it already: what's left to play, not them again. */ beside?: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  // (Tapped before the page knew which couch, it's the one you're on, once that's in: it opened on nobody's, with nothing of the couch's to join.)
  const current = useCurrentCouch(home);
  const couchId = asked ?? current?.id ?? null;
  const couch = home?.couches.find((c) => c.id === couchId) ?? null;
  const nav = useNav();
  const followed = useYourTeams(open && !practice).data?.teams ?? [];
  const teams = [...followed].sort((a, b) => Number(b.myTeam) - Number(a.myTeam));
  const teamLeagues = new Set(teams.map((t) => t.league));
  const all = (home?.shows ?? [])
    .filter((s) => (s.following || s.games.length) && s.status !== "completed" && s.release !== "binge")
    // A followed team's one-game seasons and its season are its rows' (its next game, its games left), not shows of their own.
    .filter((s) => practice || !(s.sportsLeague && !s.sportsSlate && teamLeagues.has(s.sportsLeague)))
    .sort((a, b) => (a.upNext?.airAt ? Date.parse(a.upNext.airAt) : Infinity) - (b.upNext?.airAt ? Date.parse(b.upNext.airAt) : Infinity));
  const shows = all.filter((s) => practice || !s.sportsSlate);
  const leagues = practice ? [] : all.filter((s) => s.sportsSlate);
  // Every team (round e3y): the leagues of your teams and your sports seasons, by their names where a season says one.
  const [view, setView] = useState<"pick" | "teams">("pick");
  const [listed, setListed] = useState<Set<string>>(() => new Set());
  const [joinReady, setJoinReady] = useState(false);
  const joinDone = useCallback(() => setJoinReady(true), []);
  const named = new Map((home?.shows ?? []).filter((s) => s.sportsLeague && s.sportsSlate).map((s) => [s.sportsLeague!, s.show.name.replace(/\s+\d{4}$/, "")]));
  const gridLeagues = [...new Set([...teams.map((t) => t.league), ...(home?.shows ?? []).filter((s) => s.sportsSlate && s.sportsLeague).map((s) => s.sportsLeague!)])].map((l) => ({ league: l, name: named.get(l) ?? l.split("/").pop()!.toUpperCase() }));
  const practiceShow = practice?.seasonId && !shows.some((s) => s.seasonId === practice.seasonId) ? practice : null;
  // The tour's practice is on its own show: another one tapped shakes that row instead (the tour shows what to tap: the user,
  // 2026-11-01, picked their own show and got a sheet the tour's words didn't match).
  const practiceRow = useRef<HTMLButtonElement>(null);
  const toPractice = () => {
    shake(practiceRow.current);
    toast.quiet(`For practice, pick ${practiceShow?.label ?? "the one you just added"}`);
  };
  const showRow = (s: HomeShow) => {
    const ready = s.ready !== false;
    return (
      <button
        key={s.seasonId}
        type="button"
        data-pick-show={s.seasonId}
        onClick={() => {
          if (practiceShow) toPractice();
          else if (ready) openStartGame({ seasonId: s.seasonId, couchId, practice });
          // The tour's practice stays in its sheets: Make it a game would really ask the bot.
          else if (practice) toast.quiet("For practice, pick a show that's a game already");
          else {
            close();
            nav.push(`${paths.show(s.seasonId, "games")}?page=make&then=start${couchId ? `&couch=${couchId}` : ""}`);
          }
        }}
        className="nd-press flex min-h-[72px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0"
      >
        <ShowArt seasonId={`pick-${s.seasonId}`} artUrl={s.show.artUrl} name={labelOf(s)} className="size-14 flex-none rounded-[3px] text-[14px]" />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-row font-semibold">{s.show.name}</b>
          <small className="block text-detail text-muted-foreground">
            {[
              s.seasonNumber ? seasonWord(s) : null,
              !ready ? "Make it a game" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => (o ? null : setView("pick"), onOpenChange(o))}
      title={view === "teams" ? "Every team" : practice ? "Start a game" : beside ? "What else is on" : "Games"}
      subtitle={view === "teams" ? "Tap one for its next game" : practice ? "Pick the show" : undefined}
      back={view === "teams" ? { label: "Back", onClick: () => setView("pick") } : undefined}
    >
      {view === "teams" ? (
        <EveryTeam leagues={gridLeagues} />
      ) : (
      <div data-start-pick className="flex flex-col pb-2">
        {!practice && couchId && <JoinIn couchId={couchId} beside={beside} onListed={setListed} onReady={joinDone} />}
        {/* Start a new game waits for Join in (the slow filmstrip: drawn first, its rows were pushed out of view as Join in arrived). */}
        {!practice && !joinReady && couchId ? null : (
        <>
        {!practice && <PartHead>Start a new game</PartHead>}
        {practice && <PracticeStrip />}
        {practiceShow && (
          <button
            ref={practiceRow}
            type="button"
            data-pick-show={practiceShow.seasonId}
            data-pick-practice
            onClick={() => openStartGame({ seasonId: practiceShow.seasonId, couchId, practice })}
            className="nd-press relative z-[1] flex min-h-[72px] w-full items-center gap-3 rounded-[3px] px-2 py-2 text-left outline-2 outline-offset-2 outline-foreground"
          >
            <ShowArt seasonId={`pick-${practiceShow.seasonId}`} artUrl={practiceShow.artUrl} name={practiceShow.label ?? ""} className="size-14 flex-none rounded-[3px] text-[14px]" />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-row font-semibold">{practiceShow.label}</b>
              <small className="block text-detail text-muted-foreground">The one you just added · practice</small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
        {shows.length || practiceShow ? (
          <section data-start-shows>
            {(teams.length > 0 || leagues.length > 0) && <SectionHead>Your shows</SectionHead>}
            <div>{shows.map(showRow)}</div>
          </section>
        ) : !teams.length && !leagues.length ? (
          <p className="py-3 text-sm leading-normal text-muted-foreground">Add the shows you watch first: games start on a show.</p>
        ) : null}
        {/* Your shows first, then sports (Home's round: the critique found sports leading the sheet). */}
        {!practice && home && <OnNowSoon home={home} couch={couch} listed={listed} onTeams={gridLeagues.length ? () => setView("teams") : null} />}
        {teams.length > 0 && (
          <section data-start-teams>
            <SectionHead>Your teams</SectionHead>
            <div>
              {teams.map((t) => (
                <TeamRows key={`${t.league}:${t.id}`} t={t} />
              ))}
            </div>
          </section>
        )}
        {leagues.length > 0 && (
          <section data-start-leagues>
            <SectionHead>Sports</SectionHead>
            <div>{leagues.map(showRow)}</div>
          </section>
        )}
        </>
        )}
      </div>
      )}
    </Sheet>
  );
}
