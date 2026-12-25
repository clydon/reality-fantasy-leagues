"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SwitchRow } from "../../settings/controls";
import { ArrowLeftRight, Ban, CalendarClock, CalendarRange, ChevronRight, Coins, Hand, Hash, Heart, Layers, Lock, Play, ScrollText, Search, SlidersHorizontal, Sparkles, Star, Timer, Trophy, UserPlus, Users, type LucideIcon } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { allowanceLine, tryPreview, type PreviewAllowance } from "../../preview/ask";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type * as SportsModule from "@/lib/game/start-gallery/sports.js";
import type { Base, ChangeState, Spec } from "@/lib/game/start-gallery/index.js";
import { useAfterReveal, useHome, useSeasonStats, wizardApi, type WizardOptions } from "../../data";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { keepToPath, PracticeFinish, PracticeStrip, useNudge } from "../../tour/practice";
import type { StartPractice } from "../start-game";
import { openCouchSheet } from "../couch-sheets";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { jobKey, runJob, setJob } from "./ai-jobs";
import { EveryBody, MenuBody, SayIt, type HowOpen } from "./menu";
import * as Menu from "@/lib/game/start-gallery/menu.js";
import { HowItPlays, type HowItem } from "./how-it-plays";
import { everyCount, type GameState } from "@/lib/game/start-gallery/menu.js";
import { DescribeBody, type AnswerGame } from "./describe";
import { openQuestions } from "./open-questions";
import { TeamControl, teamLine, type TeamSet } from "./team-control";
import { BankHero, PicProvider, SEAT_COLOURS, type PicCtx } from "./pictures";
import { asOffered, BankTop, ChangeLevel, DraftWayPart, PicAndCtls, TeamPart, WaysToBet, perOneOf } from "./change-level";
import { DraftControl, type Setting } from "./draft-control";
import { bidsOn, draftLine } from "./draft-words";
import { FoldedQuestion } from "./open-fold";
import { ASK_FIRST, OWN_MOMENTS, plainStart, SUGGESTED_MOMENTS, TRY_IT } from "./flags";
import { AddButton, AddQuestionBody, canOwn, Group, Opened, ownDraftOf, OwnQuestionBody, ownOptions, PartLabel, QuestionList, QuestionSetup, Row, Seg, SettleLine, Stepper, kindOfQuestion, type OwnDraft } from "./setup";
import type { CastStats } from "@/lib/game/cast-stats";
import { Pictogram } from "./icons";
import { ChipRow, ChoiceSquare, ControlView, FOCUS, Label, OptionCard, PICKED, QuestionHead, StartBar, StatTable, Summary, Timeline } from "./parts";
import { Avatar } from "../../ui/bars";
import { colourOf } from "@/lib/people";
import { locksByGame } from "@/lib/game/spans";
import { toast } from "../../ui/toast";
import { askedRun, baseOfGame, communityOf, costWords, epOf, fitWords, inputOf, lengthId, lengthsOf, lockOf, lockWords, regularTo, say, shortDate, shortWhy, sizeFit, stretchLine, stripOf, withSpan, earlyFits, howLongOf, type Community, type HowLong, type Input, type Pace, type Span } from "./model";
import { keyOf, savedRows, useSaved, useToggleSaved, type SavedRow } from "./saved";
import { MomentPoints, momentsLine } from "./moment-points";
import { LeftOut, OwnMomentsPart, type OwnMoment } from "./own-moments";
import { nextGame, sportIcon, sportView, useTeamMarks, type SportView } from "./sport";
import { MakePlayers, MakeSetup, matchWords, type MatchGame } from "./matchup";
import { LockRow, StatColumns, StatPoints, WeekPicks, isWeekPicks } from "./sport-parts";
import { weekCount } from "@/lib/sports/week-count";
import type { Mark } from "./sport";
import type { Draft } from "../../sports/make-model";
import { openSports, useLeagueWeek } from "../../sports/sheets";
import { eastDay } from "@/lib/sports/hold";
import { usualLen } from "./parts";
import { picksPlayers, sayWhose, scoped, tooSmall, whoseOf, whosePossessive, whoseWords } from "./whose";
import { FewCounts, PickFrom, Positions, WhatScores, withTeams } from "./your-way";
import { needCounts, needPositions, positionWords, statGameOf } from "@/lib/sports/your-way";
import { countsOf, countsSaid } from "@/lib/sports/fantasy";
import { addsUp } from "@/lib/sports/few-counts";
import { POINTS_NAMES } from "@/lib/game/scoring-worth";
import { sportOf } from "@/lib/sports";
import { failWords, secondTap } from "../../ui/busy";
import { startWord } from "@/lib/sports/make-game";
import { askWords, byEpisode, firstAsk, madeSaid, readyGames, sharedDraft } from "../ready/ready";
import { ReadyCard, type Moved, type Person } from "../ready/ready-card";
import { Made, type MadeGame } from "../ready/made";
import { Replay } from "../../play/replay";
import { factArt, RangeFront } from "../start-range/front";
import { EXTRA_ROWS, factsOf, turned, turnLine, turnsOf } from "../start-range/glance";
import { SportRange } from "../start-range/sport-range";
import { AllKinds, Choices, KindTile, type KindGroup } from "../start-range/parts";
import { notHere, untilAnnounced } from "../start-range/fits";

// Start a game (docs/PLAN-start-a-game-redo.md B1: the bold pass, Rounds 2b and 2c, approved 2026-11-18, built for every start). Every
// game and change comes from the catalog (src/lib/game/start-gallery; a sport's from sports.js) on the season's own page, checked
// and worded by the engine on the phone; Start sends the spec, and the server checks it again before it makes anything
// (start-spec.ts startFromSpec). Three named steps: Choose a game, Set it up, Start.
//
//   the front        (docs/design-round/first-card-shape.md; ../ready/) a show opens on one game already made for it and where you are,
//                    its first move on it: making the move starts it. Another game deals the next; everything below is a tap under it
//   the first move   the same card for a game set up here: Start is its move, wherever one person can make it alone
//   made             the game's made: you and what you picked, who hears, Send it to someone, Undo
//   the sheet        (B1, docs/PLAN-create-a-game.md; menu.tsx) say it (our AI) with examples from the season, chips (For now, the
//                    categories, Saved: your saved games and the ones made for this season), squares drawn as their game with Your own
//                    last, Every kind of game
//   every            Every kind of game: the catalog by category as tiles, six each with All N, search on top, Surprise me
//   a base           its sentence, what everyone does, How long? (the timeline, the length cards; Include it while one's on;
//                    where from at your own pace), Together, or at your own pace? (two plain cards, Together naming whoever it
//                    costs), Make it…, the rules one at a time, the community's of its kind; Start docked
//   a change         the row's squares, the chosen one's controls under it, Done
//   the questions    a game of questions' own row: its questions, Add a question
//   describe         our AI's one turn (describe.tsx: the wait, its errors, what it heard, what's left to settle)
//   community        the made-for library as the community's, your saved games (the heart beside Start), a game's own screen
//   done             Ready to start: the game Start makes and who it tells (a ready game's or our AI's, one tap from the gallery)
// Held back until they play (flags.ts): Try it, Ask the couch first, your own moments, the suggested moments.

type GM = typeof GalleryModule;
let loaded: GM | null = null;
function useGalleryModule(): GM | null {
  const [m, setM] = useState<GM | null>(loaded);
  useEffect(() => {
    if (!m)
      import("@/lib/game/start-gallery/index.js").then((x) => {
        loaded = ((x as unknown as { default?: GM }).default ?? x) as GM;
        setM(loaded);
      });
  }, [m]);
  return m;
}

type SM = typeof SportsModule;
let loadedSports: SM | null = null;
function useSportsModule(on: boolean): SM | null {
  const [m, setM] = useState<SM | null>(loadedSports);
  useEffect(() => {
    if (on && !m)
      import("@/lib/game/start-gallery/sports.js").then((x) => {
        loadedSports = ((x as unknown as { default?: SM }).default ?? x) as SM;
        setM(loadedSports);
      });
  }, [on, m]);
  return m;
}

/**
 * A setup left part-way (the sheet closed by its X, the phone's back or a tap outside, before Start: BACKLOG 292), kept for the
 * visit: Choose a game leads with Pick up where you left off on the same season and couch. Gone once started or picked up.
 */
type Kept = { seasonId: string; couchId: string | null; game: Game; levels: Level[] } | null;
let kept: Kept = null;
const keptListeners = new Set<() => void>();
// A store, so Choose a game shows it even when it opens in the same update the last sheet closed in.
function setKept(k: Kept) {
  kept = k;
  keptListeners.forEach((l) => l());
}
function useKept(): Kept {
  return useSyncExternalStore(
    (l) => {
      keptListeners.add(l);
      return () => keptListeners.delete(l);
    },
    () => kept,
    () => null
  );
}

type Level =
  | { k: "front" }
  | { k: "first" }
  /** Every kind there is, by group: a tap puts it up on the front. */
  | { k: "all" }
  | { k: "made" }
  | { k: "gallery" }
  | { k: "every" }
  | { k: "base" }
  | { k: "change"; row: string; focus?: string }
  | { k: "question"; i: number }
  | { k: "addq" }
  | { k: "ownq"; mode: "new" | "add" }
  | { k: "ask" }
  | { k: "describe" }
  | { k: "community" }
  | { k: "cgame"; i: number }
  | { k: "rules" }
  | { k: "done" }
  /** B5: a matchup's square, set up on the shared parts (Make a game's data), and its player list. */
  | { k: "make"; d: Draft; title: string }
  | { k: "makeplayer" };

type BotLevel = "easy" | "normal" | "sharp";
type Bots = { n: number; level: BotLevel };
/** "2 computer players". */
const botsWords = (b: Bots) => `${b.n} computer ${b.n === 1 ? "player" : "players"}`;

/** Whether Try it is offered to you (the desk's switch, docs/PLAN-preview-release.md decision 3) and how many previews are left
 *  today: null until known, or when previews aren't offered here at all. */
function usePreviewAllowance(): PreviewAllowance | null {
  return (
    useQuery({
      queryKey: ["new-design", "preview-allowance"],
      queryFn: async () => {
        const r = await fetch("/api/previews/allowance");
        return r.ok ? ((await r.json()) as PreviewAllowance) : null;
      },
      enabled: TRY_IT,
      staleTime: 30_000,
    }).data ?? null
  );
}

interface Game {
  base: Base;
  spec: Spec;
  span: Span;
  pace: Pace | null;
  /** The spec before each row's first change, for that row's Undo. */
  before: Record<string, Spec>;
  asked: boolean;
  from: "base" | "community" | "describe" | "saved" | "again";
  name: string;
  moment: string | null;
  /** Your own moments (the user, 2026-11-18): what the results won't catch, settled by the couch or our research. */
  own: OwnMoment[];
  /** Computer players beside you (E1a): how many and how sharp, or none. Not part of the rules (bot-logic.js plays the seats). */
  bots: Bots | null;
  /** How the base's draft was fitted to who's left (4 of you, 10 still in: 2 each, or shared), said on its screen. */
  fitted: { each: number; to: number | "shared"; pool: number; people: number } | null;
  /** D4: the Describe answer this game is (its ask, and which of a choice), so what's changed from the answer stays with it. */
  answerKey?: string;
}

/** The Start bar's line: the lock card's own name, then the first deadline (one line at 390, so the deadline never cuts off; the
 *  card above says what the way means). At your own pace, nothing locks for everyone at once. */
function lockLineOf(input: Input, pace: Pace, spec: Spec, firstBy: string): string {
  if (input.ownPace || pace === "own") return `At your own pace · ${ownTeamsOf(spec) ? "the draft together first" : "moves lock as you each watch"}`;
  return firstBy ? `Together${firstBy}` : `Together · moves lock as each ${input.ep} ${input.sport ? "starts" : "airs"}`;
}

/** How moves lock, as two plain cards (the user, 2026-11-18, after finding the three-way choice confusing: "if im still confused im
 *  CERTAIN people like joanna would be confused"; then "Always two plain cards"). The stricter "at airtime" isn't offered: a game the
 *  engine would start strict plays Together. */
/** A draft whose players are each someone's own: at your own pace it's still together, and it closes the game to new players. */
function ownTeamsOf(spec: Spec): boolean {
  return spec.get?.by === "draft" && (spec.get as { own?: string }).own !== "shared";
}

const PLAIN_LOCK: Record<"live" | "own", { title: string; line: (input: Input, ownTeams: boolean) => string }> = {
  // A sport's moves lock at its start at either pace, a lineup each player at his own and a pick at its game's: what the pace changes is
  // when you see results (round e3n; rule 2, lane 6 parts 18 and 19).
  live: { title: "Together", line: (input) => (input.sport ? `Everyone sees results as the games end. Every move locks at ${startWord(input.league)}.` : `Everyone's move for each ${input.ep} locks when it airs on TV.`) },
  own: {
    title: "At your own pace",
    line: (input, ownTeams) => input.sport ? `Results wait until you've caught up; every move still locks at ${startWord(input.league)}. Nobody's cut off.${ownTeams ? " The draft is together first; once it starts, no one new can join." : ""}` : `Your move for each ${input.ep} locks when you start watching it. Nobody's cut off; the standings sit at different ${input.eps} for different people.${ownTeams ? " The draft is together first; once it starts, no one new can join." : ""}`,
  },
};
/** The Start bar's who: who Start tells, and the computer players beside you. */
function tellsLine(input: Input, bots: Bots | null, spec?: Spec | null): string {
  // Just me (extras.join "locked"): the game is yours alone, whoever else is on the couch.
  const mine = (spec as { extras?: { join?: string } } | null | undefined)?.extras?.join === "locked";
  const who = mine ? "Just you: Start tells nobody" : input.tells ? `Tells ${input.tells} who watch it` : bots ? "You" : "Just you for now";
  return bots ? `${who} · ${botsWords(bots)}` : who;
}
/** Who Start tells, by name (the couch's others), or that it's just you. */
function tellsOf(input: Input): string {
  const names = input.marks.filter((m) => !m.you).map((m) => m.name);
  if (!names.length) return "Start tells nobody yet: it's just you.";
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Start tells ${list}.`;
}
/** A sport says games, not episodes: its last game, when it starts, once you've seen it. */
const sportSay = (input: Input, t: string) => (input.sport ? t.replace(/the finale/g, "the last game").replace(/airs$/, "starts").replace(/^At airtime$/, "When the game starts").replace(/watched it/g, "seen it").replace(/watch it/g, "see it") : t);

/** The sheet's header line: where you are ("Survivor 51 · 8 episodes left", "Survivor 51 · Episode 9 next", "ZTWF · Week 12"). */
function whereLine(input: Input): string {
  if (input.sport) return `${input.label} · ${epOf(input, input.from, "long")}`;
  const left = input.total != null ? input.total - input.from + 1 : null;
  if (left != null && left > 0) return `${input.label} · ${left === 1 ? "the finale left" : `${left} ${input.eps}${input.from > 1 ? " left" : ""}`}`;
  return `${input.label} · ${epOf(input, input.from, "long")} next`;
}

/** A part's level, titled as its row is named on the setup (d-win's HOW YOU WIN, d-scoring's SCORING). */
const ROW_TITLE: Record<string, string> = {
  who: "Who's playing",
  compete: "How you win",
  bets: "Bets",
  scoring: "Scoring",
  twists: "Twists",
  season: "How many games",
  details: "The details",
};
/** The episodes a game's span runs (a question's Asked draws them); to the finale with its number not known yet, the ones listed so
 *  far and `more`. Null when it doesn't start at a number. */
function spanEpisodes(span: Span, input: Input): { list: number[]; more: boolean } | null {
  const f = span.from;
  if (typeof f !== "number") return null;
  const t = span.to === null ? input.total : span.to;
  if (typeof t === "number") return t < f ? null : { list: Array.from({ length: t - f + 1 }, (_, i) => f + i), more: false };
  const listed = input.listed.map((e) => e.number).filter((n) => n >= f);
  return { list: listed.length ? listed : [f], more: true };
}
/** Alone (Just me, or a couch of one): your own word settles the couch's (decision 27). */
const aloneIn = (game: Game, input: Input) => (game.spec as { extras?: { join?: string } }).extras?.join === "locked" || input.couch.members <= 1;
/** The moment `ms` from now (until when an Undo holds). */
const fromNow = (ms: number) => Date.now() + ms;
/** Your own question's game takes its words as its name. */
const ownName = (words: string) => {
  const w = words.trim().replace(/\s+/g, " ");
  return w.length > 40 ? `${w.slice(0, 39).trimEnd()}…` : w || "Your own question";
};
const EXCLUSIVE = new Set(["who", "compete", "bets", "season"]);
/** Where this start came from, and what it can change: the episode on now (Include it), where an own-pace game starts, Play it again's
 *  game, the tour's practice, the view to open on (Describe's See it). */
export interface StartCtx {
  /** The first step's back: the sheet Start a game was opened from (start-game.tsx StartTarget.back). */
  back?: (() => void) | null;
  late: boolean;
  setLate: (on: boolean) => void;
  catchUp: number | "here" | null;
  setCatchUp: (n: number | "here" | null) => void;
  practice?: StartPractice;
  again: string | null;
  screen: "describe" | "own" | null;
  /** "next": every game opens on just the next episode or game (a team's Next game); "season": on the season (a team's Their
   *  season), where the game can run it. */
  length: "next" | "few" | "season" | null;
  /** The kind the front opens on (the wall's Play it for real); null: the first that fits. */
  ready?: string | null;
  /** The door it was opened from (Start sends it with the game: "did the games page lead to a game" is one query). */
  door?: string | null;
  /** C4 (solo): a game to open on (its base's id), with `bots` computer players in it ("A draft of Lions players, you and computer
   *  players"); the gallery stays one Back away. */
  base?: string | null;
  bots?: number | null;
  /** B5 (decision 16): the matchup a sport's sheet opens on (its This game chip), a game's ESPN id; none: the next one. */
  event?: string | null;
  /** Round e3y: the base's game opens drafted from this team alone (the draft card's Patriots), its Draft from already set. */
  pickFrom?: string | null;
}

export function BoldSheet({ open, onOpenChange, o, loading, error, couchId, start }: { open: boolean; onOpenChange: (o: boolean) => void; o: WizardOptions | undefined; loading: boolean; error: Error | null; couchId: string | null; start: StartCtx }) {
  const gm = useGalleryModule();
  const { data: home } = useHome();
  const nav = useNav();
  const input = useMemo(() => (gm && o ? inputOf(o, home, couchId, gm) : null), [gm, o, home, couchId]);
  // A sport's season: the same gallery, its shelves from the sports catalog (the user, 2026-11-18).
  const sm = useSportsModule(!!o?.sport);
  const sport = useMemo(() => (o?.sport && o.wizard && sm ? sportView(sm, o.wizard.page, o.sport.league) : null), [o, sm]);
  // C4: with no couch, a sport's season starts your own game; any other season (the read refuses it) is a couch's.
  const noCouch = !couchId && (o ? !o.sport : !!error);
  const stop = noCouch || error || o?.blocked;
  // The first read only: a read again (Include it, where it starts) keeps the sheet where it is, Start held until it's in.
  if (stop || !o || !gm || !input || (o.sport && !sport)) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title="Start a game" subtitle={o ? `${o.label} · ${o.couch.name}` : undefined}>
        <div data-gallery={noCouch ? "no-couch" : error ? "error" : o?.blocked ? "blocked" : "loading"} className="flex flex-col gap-3 pb-2">
          {noCouch ? (
            <>
              <p className="type-body text-muted-foreground">Games are played on a couch. Start one and send the code, or join one with a code.</p>
              {!start.practice && (
                <Btn tone="must" wide onClick={() => openCouchSheet({ kind: "new" })}>
                  <Users className="size-5" aria-hidden />
                  Start a couch
                </Btn>
              )}
            </>
          ) : error ? (
            <p className="text-row text-muted-foreground">{error.message}</p>
          ) : o?.blocked ? (
            <>
              <p data-start-blocked className="type-body text-muted-foreground">
                {o.blocked}.
              </p>
              {/Make .* a game first/.test(o.blocked) && !start.practice && (
                <Btn
                  tone="must"
                  wide
                  onClick={() => {
                    onOpenChange(false);
                    nav.push(`${paths.show(o.seasonId, "games")}?page=make&then=start`);
                  }}
                >
                  Make it a game
                </Btn>
              )}
            </>
          ) : (
            <div aria-busy className="h-72 animate-pulse rounded-[4px] bg-secondary" />
          )}
        </div>
      </Sheet>
    );
  }
  return <Gallery key={o.seasonId} open={open} onOpenChange={onOpenChange} gm={gm} o={o} input={input} sport={sport} start={start} refreshing={loading} />;
}

function Gallery({ open, onOpenChange, gm, o, input, sport, start, refreshing }: { open: boolean; onOpenChange: (o: boolean) => void; gm: GM; o: WizardOptions; input: Input; sport: SportView | null; start: StartCtx; refreshing: boolean }) {
  const { data: home } = useHome();
  const nav = useNav();
  const refresh = useAfterReveal();
  const qc = useQueryClient();
  const showInfo = home?.shows.find((s) => s.seasonId === input.seasonId)?.show ?? null;
  const flavor = sport ? `sport ${sport.league}` : `${showInfo?.kind ?? (input.sport ? "sport" : "competition")} ${input.label}`;
  const bases = sport ? sport.bases : gm.BASES;
  const marks0 = useTeamMarks(sport, o.wizard?.scope?.team ?? null);
  // B5: the coming days' games carry every team's own code and colour (ESPN's), so the matchup's row, its list and a week's pick'em
  // wear each team's TeamMark, not a code made from its name.
  const [today] = useState(() => Date.now());
  const soon = useLeagueWeek(sport?.league ?? "", eastDay(today, 0), eastDay(today, 9), !!sport);
  const marks = useMemo(() => {
    if (!soon.games.length) return marks0;
    const m = new Map(marks0);
    for (const g of soon.games) for (const sd of g.sides) if (sd.id && sd.abbreviation) m.set(sd.id, { abbr: sd.abbreviation, color: sd.color ?? null, short: sd.short });
    return m;
  }, [marks0, soon.games]);
  const flavorKind = sport ? "sport" : showInfo?.kind ?? "competition";
  const [plain] = useState(plainStart);
  // A show opens on a game already made; a sport's sheet, a run back and the tour's practice on their own first view, as ever.
  const front: "front" | "gallery" = plain || sport || input.sport || start.again || start.practice || start.screen === "own" ? "gallery" : "front";
  const [levels, setLevels] = useState<Level[]>(() => (start.screen === "describe" ? [{ k: front }, { k: "describe" }] : [{ k: front }]));
  const level = levels[levels.length - 1];
  // Each level opens at its top, and Back returns to where you were on the one before (the gallery's scroll and chip, a game's
  // screen at the row you opened): the scroll each level was left at, by depth.
  const scrolls = useRef<number[]>([]);
  const scrollRoot = () => scroller.current?.closest(".overflow-y-auto") as HTMLElement | null;
  const push = (l: Level) => {
    scrolls.current[levels.length - 1] = scrollRoot()?.scrollTop ?? 0;
    setLevels((ls) => [...ls, l]);
  };
  const back = () => setLevels((ls) => (ls.length > 1 ? ls.slice(0, -1) : ls));
  // Try it (docs/PLAN-preview-release.md, step 15): the game exactly as set up, played on a made-up season on the preview service; the
  // wait page asks for it, and its Back comes here.
  const previewsOpen = !!usePreviewAllowance()?.open;
  const tryIt = (g: { base: Base; spec: Spec; name: string }) => {
    const ask = { season: input.seasonId, couch: input.couch.id, game: { base: g.base.id, spec: g.spec as unknown as Record<string, unknown> }, name: g.name, back: window.location.pathname + window.location.search };
    if (!tryPreview(ask)) toast.quiet("Try it needs this tab's storage: allow it and try again");
  };
  // The sheet (B1): the chip you're on, the words in say it (Describe's, unchanged behind it), Your own's ask, and Every kind of
  // game's search and the categories opened there; all kept while you go a level down and come Back.
  const [chip, setChip] = useState(o.sport ? "game" : "now");
  // The gallery pass (G2): a show's How long, preset by where the season is (menu.tsx); a door that asked for the next episode
  // (Tonight's "A game for tonight") opens on it.
  const [howLong, setHowLong] = useState<HowLong["id"] | null>(start.length === "next" || start.length === "few" ? start.length : null);
  // B5: the matchup This game is on (decision 16): the one its door named, else the next to play; ▾ picks another still to come.
  const [matchId, setMatchId] = useState<string | null>(start.event ?? null);
  const upcoming = useMemo(() => ((sport?.pack?.games ?? []) as MatchGame[]).filter((g) => !g.started && g.id && g.sides.length === 2), [sport]);
  const matchup = upcoming.find((g) => g.id === matchId) ?? (nextGame(sport?.pack ?? null) as MatchGame | null) ?? upcoming[0] ?? null;
  // A one-game game of the catalog's that plays on a team's games, not the league's week (Squares, a game-night draft, Pick a few):
  // opened on the matchup's home team's games, as the Games tab's tiles do (B5's page spec, call 2). This game's squares and Every
  // kind of game's tiles both (release 1.1, the NBA live test: Pick a few said "Made for a team's games" with no way forward).
  const matchHome = matchup ? (matchup.sides.find((x) => x.home) ?? matchup.sides[1] ?? null) : null;
  const homeShort = matchHome ? (marks.get(matchHome.id)?.short ?? matchHome.name) : undefined;
  const teamGame =
    sport && matchup?.id && matchHome
      ? (baseId: string, pickFrom: string | null = null) => {
          onOpenChange(false);
          openSports({ kind: "start", target: { kind: "team", league: sport.league, team: matchHome.id, teamName: homeShort ?? matchHome.name, when: { kind: "games", games: [matchup.id!] }, base: baseId, pickFrom } });
        }
      : null;
  const [footEl, setFootEl] = useState<HTMLElement | null>(null);
  /** A level's draft changed (the make level's own, or the one under the player list). */
  const setDraftAt = (depth: number, d: Draft) => setLevels((ls) => ls.map((l, i) => (i === depth && l.k === "make" ? { ...l, d } : l)));
  const [typed, setTyped] = useState("");
  const sayRef = useRef<HTMLInputElement>(null);
  const [everyQ, setEveryQ] = useState("");
  // B5b: How it plays, over the sheet; Set it up closes it first, then does what the square's tap does.
  const [how, setHow] = useState<(HowOpen & { at: number }) | null>(null);
  const openHow = (h: HowOpen) =>
    setHow({ ...h, at: h.i, items: h.items.map((x) => (x.setUp ? { ...x, setUp: { ...x.setUp, go: () => (setHow(null), x.setUp!.go()) } } : x)) });
  const [everyOpened, setEveryOpened] = useState<string[]>([]);
  /** Say it's Make it: our AI reads the words (Describe's own ask, D4's answer and its game's screen behind it, unchanged). */
  const sayIt = () => {
    const w = typed.trim();
    if (!w) return;
    runJob({ seasonId: input.seasonId, couchId: input.couch.id, words: w }, (ask) => wizardApi.words(input.seasonId, input.couch.id, w, ask));
    push({ k: "describe" });
  };
  const [game, setGame] = useState<Game | null>(null);
  // Your own question as it's written (a-own), kept while you go a level down and come Back.
  const [ownDraft, setOwnDraft] = useState<OwnDraft>(() => ownDraftOf("", input));
  // The season's stats as far as you've seen them (the line's last five; Add a question's faces): never past your mark.
  const stats = useSeasonStats(input.seasonId, input.couch.id, null, !sport).data as CastStats | undefined;
  const faces = useMemo(() => ((stats?.cast ?? []) as CastStats["cast"]).filter((c) => c.out == null || c.finish).sort((x, y) => Number(!!y.photo) - Number(!!x.photo)).map((c) => ({ name: c.first, photo: c.photo })), [stats]);
  // The pictures' world (B3): the couch (computer players after you), the cast still in as far as you've seen, the game's episodes,
  // the next stage, the show's groups, a usual team's pace; never past your mark.
  const picCtx = useMemo<PicCtx>(() => {
    const members = input.marks.map((m) => ({ id: m.userId, name: m.name, you: m.you }));
    const seats = Math.max(members.length, input.couch.members);
    const couch = [...members, ...Array.from({ length: seats - members.length }, (_, i) => ({ id: `seat-${i}`, name: "?" })), ...Array.from({ length: game?.bots?.n ?? 0 }, (_, i) => ({ id: `bot-${i}`, name: "Bot", bot: true }))].map((m, i) => ({ ...m, colour: SEAT_COLOURS[i % SEAT_COLOURS.length] }));
    const se = game ? spanEpisodes(game.span, input) : null;
    const next = input.stages.find((s, i) => i > 0 && s.at != null && s.at > input.from) ?? null;
    const asks = (Array.isArray(game?.spec.ask) ? game!.spec.ask : []) as { ask?: string; answer?: string }[];
    return {
      couch,
      faces,
      eps: se?.list ?? [],
      more: !!se?.more,
      stageAt: next?.at ?? null,
      stageName: next?.name ?? null,
      groups: ((stats?.groups ?? []) as { name: string; colour: string }[]).filter((g) => g.colour),
      perOne: perOneOf(stats),
      ep: input.ep,
      person: input.nouns.person,
      people: input.nouns.people,
      group: (input.nouns as { group?: string }).group ?? "group",
      bets: asks.filter((q) => q.answer !== "ticket" && q.ask).map((q) => say(String(q.ask), input.nouns, true).replace(/\?$/, "")),
    };
  }, [input, game, faces, stats]);
  const keptNow = useKept();
  // Left part-way (closed before Start): kept for the visit, for Choose a game's Pick up where you left off (BACKLOG 292).
  const keepRef = useRef<{ game: Game | null; levels: Level[] }>({ game: null, levels: [] });
  useEffect(() => {
    keepRef.current = { game, levels };
  });
  useEffect(
    () => () => {
      const { game: g, levels: ls } = keepRef.current;
      if (g && input.seasonId && ls.length > 1 && !ls.some((l) => l.k === "done" || l.k === "made")) setKept({ seasonId: input.seasonId, couchId: input.couch.id, game: g, levels: ls });
    },
    // Read once, as it closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [said, setSaid] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = scrollRoot();
    if (root) root.scrollTop = scrolls.current[levels.length - 1] ?? 0;
  }, [levels.length]);
  const pg = input.pg;

  // ---------- starting it ----------
  const [busy, setBusy] = useState(false);
  // One Start, however fast the second tap (human guards: a ref, not only state).
  const starting = useRef(false);
  // The tour's practice: Start makes nothing; its finish says so.
  const [practiced, setPracticed] = useState<string | null>(null);
  // A rewatch: every episode there is has been seen, so a game here starts the season over (the ask is by startGame), with everybody in it again.
  const rewatch = input.ownPace && !!o.pace && o.pace.here === null;
  // Who's still in as far as you've seen, for a first move's faces: with their group's colour and what they've scored by the show's points.
  const people = useMemo<Person[]>(() => {
    const colour = new Map(((stats?.groups ?? []) as { name: string; colour: string }[]).map((g) => [g.name, g.colour]));
    return ((stats?.cast ?? []) as CastStats["cast"]).filter((c) => rewatch || c.out == null).map((c) => ({ name: c.name, first: c.first, photo: c.photo, colour: c.group ? (colour.get(c.group) ?? null) : null, points: rewatch ? null : (c.points ?? null) }));
  }, [stats, rewatch]);
  /** The first move of a game one person can make alone (never in the tour's practice, nor a sport's), or null: its Start is its start. */
  const askOf = (spec: Spec) => (plain || sport || input.sport || start.practice ? null : firstAsk(gm, spec, people.length));
  /** Nobody's been announced yet (docs/design-round/coming-season.md): a team waits to be drafted, and the front says so. */
  const nobody = !input.sport && !input.aired && !!stats && !people.length;
  /** The move on the front: with nobody to choose from, only a question that isn't about somebody. */
  const firstOf = (spec: Spec) => {
    const ask = askOf(spec);
    return people.length || (ask?.kind === "question" && ask.answer !== "person") ? ask : null;
  };
  const epAt = (g: { span: Span }) => epOf(input, typeof g.span.from === "number" ? g.span.from : input.from, "long");
  // The game just made, for its own view (made.tsx).
  const [made, setMade] = useState<MadeGame | null>(null);
  /** What the maker's move says and the one thing that's next, for the view after it. */
  const madeWords = (g: { spec: Spec; span: Span }, moved: Moved | null): { said: string; next: string } => {
    const ask = askOf(g.spec);
    const ep = epAt(g);
    const airs = input.listed.find((e) => e.number === g.span.from);
    const when = input.ownPace ? `Watch ${ep} when you like, then see if you were right.` : airs?.airAt ? `${ep} airs ${lockWords(airs.airAt)}. Change it until then.` : `Change it until ${ep} airs.`;
    return madeSaid({ ask, get: (gm.expand(g.spec).get ?? {}) as { by?: string; order?: string; own?: string }, ep, when, still: o.stillWord, question: questionOf(g.spec, g.span), cast: people.length > 0, ownPace: input.ownPace, moved });
  };
  // They've seen every episode there is: a game here plays the season again, and their place goes back with it (start-spec.ts). The one start
  // that asks first: ten seconds on, the couch has seen them back at the beginning and Undo's gone.
  const [again, setAgain] = useState<{ go: () => void } | null>(null);
  const agreed = useRef(false);
  /** Start, from anywhere: a game with a first move of its own goes to it (the move starts it: one start, never two), any other starts. */
  const begin = (g: Game, extra: Record<string, unknown> = {}) => {
    if (!askOf(g.spec) || !people.length) return void startGame(g, extra);
    setGame(g);
    push({ k: "first" });
  };
  /** Start: the spec to the server (checked again there), the couch told after the 10-second Undo, then the game's own page. */
  const startGame = async (g: { base: Base; spec: Spec; span: Span; name: string; from: Game["from"]; pace: Pace | null; before?: Record<string, Spec>; own?: unknown[]; bots?: Bots | null }, extra: Record<string, unknown> = {}, another = false, moved: Moved | null = null) => {
    if (start.practice) return setPracticed(say(g.name, input.nouns, true));
    if (busy || starting.current) return;
    if (rewatch && !agreed.current) return setAgain({ go: () => void startGame(g, extra, another, moved) });
    agreed.current = false;
    starting.current = true;
    const lock0 = lockOf(g.spec, g.span, input, g.pace);
    const pace: Pace = lock0.value === "strict" ? "live" : lock0.value;
    // The setup card's sentence goes with the game, so its page's card says what its maker read (b1-title-card-critique.md P1); a
    // game our AI or Play it again made says its own (the engine's), as its base's words may not fit it.
    const about = g.from === "describe" || g.from === "again" ? null : sayWhose(fitWords(say(g.base.about, input.nouns), sizeFit(gm, g.base, g.spec)), picksPlayers(g.spec) ? whoseOf(o, g.span) : null).split(/(?<=\.)\s+/)[0] || null;
    setBusy(true);
    try {
      const r = await wizardApi.start(input.seasonId, input.couch.id, {
        spec: g.spec,
        name: say(g.name, input.nouns, true),
        // Just me (Who can join: nobody new): nobody to tell.
        tell: (g.spec as { extras?: { join?: string } }).extras?.join !== "locked",
        ...(another ? { another: true } : {}),
        ...(start.late ? { late: true } : {}),
        ...(input.ownPace ? {} : { pace }),
        // Step 2.7: on a sport's season that goes on into its playoffs, no end is through the final (the server plays the regular
        // season otherwise).
        ...(input.playoffs && g.span.to === null ? { timing: "final" } : {}),
        // Computer players, while this game is one they play (a change since may have made it one they don't yet).
        ...(g.bots && !gm.botsFit(g.spec) ? { bots: g.bots.n, level: g.bots.level } : {}),
        // E8: your own moments, onto the couch's copy worth 0 and their points here (server/own-moments.ts).
        ...(g.own?.length ? { own: (g.own as OwnMoment[]).map((m) => ({ label: m.label, counted: m.counted, points: m.points })) } : {}),
        // `unchanged`: no rule changed on the setup screen, so the sentence describes this game (the server keeps it only then).
        made: { how: g.from, base: g.base.id, ...(about ? { about, unchanged: !Object.keys(g.before ?? {}).length } : {}), ...(start.again ? { again: start.again } : {}), ...(start.door ? { door: start.door } : {}), ...extra },
        ...(moved ? { first: moved.first } : {}),
      });
      // A show's game has a view of its own the moment it's made; the pages behind it read again meanwhile.
      const own = !plain && !sport && !input.sport && !r.already;
      const reads = refresh();
      if (!own) await reads;
      setKept(null);
      // A game from Describe's answer: the answer's done with (D4 keeps it until now, for Back).
      if (g.from === "describe") {
        setJob(jobKey(input.seasonId), null);
        answered.current.clear();
        setAnswer(null);
      }
      // BACKLOG 344: the couch has this game already: nothing started, it opens; a second is one tap.
      if (r.already) {
        toast(`${r.name} is on your couch already`, { label: "Start another", undo: () => void startGame(g, extra, true) });
        onOpenChange(false);
        nav.push(paths.gamePage(input.seasonId, r.leagueId));
        return;
      }
      if (own) {
        const told = r.told ? input.marks.filter((m) => !m.you && o.watchers.includes(m.name)).map((m) => ({ userId: m.userId, name: m.name })) : [];
        const locked = (g.spec as { extras?: { join?: string } }).extras?.join === "locked";
        setMade({
          leagueId: r.leagueId,
          name: r.name,
          show: input.label,
          seasonId: input.seasonId,
          artUrl: o.artUrl,
          moved,
          ...madeWords(g, moved),
          told,
          until: fromNow(r.holdMs),
          send: locked || !input.couch.id ? null : { couchId: input.couch.id, leagueId: r.leagueId, game: r.name, show: input.label, question: moved && askOf(g.spec) ? questionOf(g.spec, g.span) : null },
        });
        push({ k: "made" });
        return;
      }
      toast(`${r.name} started${r.told ? " · the couch hears in 10 seconds" : ""}`, {
        ms: r.holdMs,
        undo: () => {
          wizardApi.undo(input.seasonId, input.couch.id, r.leagueId).then(
            async () => {
              await refresh();
              toast(`${r.name} taken back${r.told ? ": nobody heard" : ""}`);
            },
            (e: Error) => toast.quiet(e.message)
          );
        },
      });
      onOpenChange(false);
      nav.push(paths.gamePage(input.seasonId, r.leagueId));
    } catch (e) {
      toast.quiet(failWords(e));
    } finally {
      starting.current = false;
      setBusy(false);
    }
  };
  /** Why Start can't go yet (the engine's own reason), or null. */
  const cantStart = (spec: Spec, bots = 0): string | null => {
    if (refreshing) return "Reading the season again…";
    // Counted as Start's server counts it: a team's season's game, from its scope's players (step 2.8).
    const v = gm.check(scoped(spec, whoseOf(o, (spec.span as Span | undefined) ?? null)), { ...pg, bots });
    if (!v.ok) return v.problems[0] ? `Can't start yet: ${v.problems[0]}` : v.waits[0] ? `Not yet: ${v.waits[0]}` : "Can't start yet";
    if (input.ownPace && Array.isArray(spec.stages)) return "A game in stages can't be played at your own pace yet";
    return null;
  };

  /** A kind's one line: on a show at your own pace, by the episode. */
  const lineOf = (b: Base) => {
    const line = say(b.line ?? b.about, input.nouns, true);
    return input.sport || !input.ownPace ? line : byEpisode(line, input.ep.toLowerCase());
  };
  /** Who hears once it's made, by name, as Start tells them. */
  const hears = input.marks.filter((m) => !m.you && o.watchers.includes(m.name)).map((m) => m.name);
  const tellsWho = !hears.length ? null : hears.length < 3 ? hears.join(" and ") : `${hears[0]} and ${hears.length - 1} more`;

  /** A game's first question, in the show's words. */
  const questionOf = (spec: Spec, span: Span): string => {
    const ask = askOf(spec);
    return ask ? say(askWords(ask, epAt({ span }), input.nouns.people, o.stillWord), input.nouns, true) : "";
  };

  const verdicts = useMemo(() => (sport ? (sport.verdicts as unknown as Map<string, ReturnType<GM["galleryFor"]>[number]>) : new Map(gm.galleryFor(pg, { from: input.from, to: null }).map((v) => [v.id, v]))), [gm, pg, input.from, sport]);
  const community = useMemo(() => communityOf(input, gm.BASES, gm), [gm, input]);
  /** A base's game on its default length (the season for a season game, the next episode for a one-night one), or null. */
  const gameFor = (b: Base, spec?: Spec, span?: Span, from: Game["from"] = "base", name?: string, bots: Bots | null = null): Game | null => {
    const one: Span = { from: input.from, to: input.from };
    // A team's Next game: every game it can be opens on just that one (one that can't run a single game keeps its own length). A
    // show's: the first view's How long, once it's tapped or its door set it.
    const asked = from === "base" ? askedRun({ door: start.length === "few" ? null : start.length, howLong, span }, input) : null;
    const askedSpec = asked && (spec ? withSpan(spec, asked) : gm.baseSpec(b, asked, pg));
    const next = askedSpec && gm.check(askedSpec, sport ? pg : { ...pg, bots: bots?.n ?? 0 }).ok ? asked : null;
    // A team's Their season (step 2.8's design round): every game that can run the season opens on it, though its own length (a
    // sport's ready span too) is one game (the regular season below, where there's one).
    const whole: Span = { from: input.from, to: null };
    const wholeSpec = start.length === "season" && from === "base" ? (spec ? withSpan(spec, whole) : gm.baseSpec(b, whole, pg)) : null;
    const season = wholeSpec && gm.check(scoped(wholeSpec, whoseOf(o, whole)), pg).ok ? whole : null;
    let sp: Span = next ?? season ?? span ?? (b.len === "1 episode" ? one : { from: input.from, to: null });
    const s = spec ?? gm.baseSpec(b, sp, pg);
    if (!s) return null;
    // Step 2.7: a season game on a sport's season that goes on into its playoffs opens on its regular season (the default), whatever
    // opened it (the sport's ready specs carry no end).
    const reg = !next && sp.to === null ? regularTo(input, s) : null;
    if (reg !== null) sp = { from: input.from, to: reg };
    const fitted = (s as unknown as { __fitted?: Game["fitted"] }).__fitted ?? null;
    return { base: b, spec: earlyFits(withSpan(s, sp), sp, input.total), span: sp, pace: null, before: {}, asked: false, from, name: name ?? Menu.wayName(b.id) ?? b.name, moment: null, fitted, own: [], bots };
  };
  /** The computer players that make up the count of a game this couch is too small for (its verdict's), or null. */
  const seatsFor = (b: Base): Bots | null => {
    const v = verdicts.get(b.id);
    return v?.state === "small" && v.bots ? { n: v.bots, level: "normal" } : null;
  };
  /** The gallery pass (G3): a show's game's tile and the options folded into it, each a tap that swaps the game for that recipe on
   *  the same run, said with Undo. Null for a game outside the fourteen, or a tile with no options here. */
  const waysOf = (g: Game): Ways | null => {
    const tileId = Menu.tileOf(g.base.id);
    if (!tileId || g.from === "again") return null;
    const here = { bases, state: (id: string) => verdicts.get(id)?.state as GameState | undefined };
    // A tile that can't play here (a series' Prediction sheet) isn't one of its own ways.
    const tile = Menu.tileBase(tileId, here);
    const folds = Menu.foldsOf(tileId, here);
    if (folds.length + (tile ? 1 : 0) < 2) return null;
    return {
      id: tileId,
      tile,
      folds,
      onWay: (b) => {
        const next = gameFor(b, undefined, g.span, "base", undefined, g.bots ?? seatsFor(b));
        if (!next) return;
        setGame(next);
        // One name end to end: the game is called what you chose (its title says so), so the toast only carries Undo.
        toast(`${say(next.name, input.nouns, true)} chosen`, { undo: () => setGame(g) });
      },
    };
  };
  /** A base opened: its game on its own screen. */
  const openBase = (b: Base, spec?: Spec, span?: Span, from: Game["from"] = "base", name?: string, bots: Bots | null = null) => {
    const g = gameFor(b, spec, span, from, name, bots);
    if (!g) return;
    setGame(g);
    push({ k: "base" });
  };
  // D4 (the user, 2026-12-05: "view and tweak the settings if we changed our minds", "What about the game preview?"): Describe's
  // answer leads into its game's own screen, under the answer: every setting a tap from its control, Try it, Start. The game the
  // answer shows now (Describe says which), and each answer's game as changed here, so picking another of a choice and back keeps
  // what you changed.
  const [answer, setAnswer] = useState<AnswerGame | null>(null);
  const answered = useRef(new Map<string, Game>());
  useEffect(() => {
    if (!answer) return;
    const kept = answered.current.get(answer.key);
    if (kept) return void setGame(kept);
    const b = baseOfGame(answer.spec, bases, gm);
    const g = b ? gameFor(b, answer.spec, (answer.spec.span as Span | undefined) ?? undefined, "describe", answer.name, answer.bots) : null;
    if (g) setGame({ ...g, fitted: answer.fitted ?? g.fitted, answerKey: answer.key });
    // Only a new answer's game (a pick, a new ask) replaces it: a change made here is the game's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer?.key]);
  useEffect(() => {
    if (game?.answerKey) answered.current.set(game.answerKey, game);
  }, [game]);
  // Play it again: the old game reopened on its base's screen, on this season (where it started: a phase still to come, or the next
  // episode; to the span's next stretch, or the season's end). Adjusted while rendering, once its spec is in.
  const [againOpened, setAgainOpened] = useState(false);
  if (!againOpened && start.again && o.againSpec && o.again) {
    setAgainOpened(true);
    const spec0 = o.againSpec as Spec;
    const b = baseOfGame(spec0, bases, gm);
    if (b) {
      const sp: Span = o.again.phase ? { from: { phase: o.again.phase }, to: null } : { from: input.from, to: o.again.to ?? null };
      setGame({ base: b, spec: withSpan(spec0, sp), span: sp, pace: null, before: {}, asked: false, from: "again", name: o.again.name, moment: null, fitted: null, own: [], bots: null });
      setLevels([{ k: "gallery" }, { k: "base" }]);
    }
  }
  // The tour's practice (its step: "Make a Prediction Sheet"): opens on the Prediction sheet's screen, where Start is the one thing
  // to tap; Back still shows the whole gallery.
  const [practiceOpened, setPracticeOpened] = useState(false);
  if (!practiceOpened && start.practice) {
    setPracticeOpened(true);
    const b = bases.find((x) => x.id === "sheet" && verdicts.get(x.id)?.state === "plays");
    const sp: Span = { from: input.from, to: input.from };
    const s0 = b ? gm.baseSpec(b, sp, pg) : null;
    if (b && s0) {
      setGame({ base: b, spec: withSpan(s0, sp), span: sp, pace: null, before: {}, asked: false, from: "base", name: b.name, moment: null, fitted: null, own: [], bots: null });
      setLevels([{ k: "gallery" }, { k: "base" }]);
    }
  }
  // C4: a game asked for by its base (a solo fan's "A draft of Lions players"), opened once its verdict is in, with its computer players.
  // (An effect: opening a base reaches the levels' ref.)
  const baseOpened = useRef(false);
  useEffect(() => {
    if (baseOpened.current || !start.base || game) return;
    const b = bases.find((x) => x.id === start.base && verdicts.get(x.id)?.state === "plays");
    // Round e3x: a base too big for this couch (a couch of one's Game-night draft from the Games tab) opens as the gallery's tile does,
    // with the computer players that make up the count, never dropped for the menu with nothing said.
    const small = b ? null : bases.find((x) => x.id === start.base && verdicts.get(x.id)?.state === "small" && verdicts.get(x.id)?.bots);
    if (b || verdicts.size) baseOpened.current = true;
    const bots = start.bots ?? (small ? verdicts.get(small.id)?.bots : null) ?? null;
    const open = b ?? small;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, when the verdicts are in (opening reaches the levels' ref)
    if (open) openBase(open, undefined, undefined, "base", undefined, bots ? { n: bots, level: "normal" } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start.base, verdicts, game]);
  // Round e3y: the draft card's team (Patriots): the game it opened drafts from that team alone, its Draft from set (and changeable).
  const [pickedFrom, setPickedFrom] = useState(false);
  if (!pickedFrom && start.pickFrom && game && game.base.id === start.base) {
    setPickedFrom(true);
    const next = withTeams(game.spec, [start.pickFrom]);
    if (gm.check(next, pg).ok) setGame({ ...game, spec: next });
  }
  // Include it, or a different start at your own pace: the options come again from the new start, and the game moves with them.
  const [fromWas, setFromWas] = useState(input.from);
  if (fromWas !== input.from) {
    setFromWas(input.from);
    if (game && typeof game.span.from === "number" && game.span.from !== input.from) {
      const span: Span = { from: input.from, to: game.span.to === game.span.from ? input.from : typeof game.span.to === "number" && game.span.to < input.from ? null : game.span.to };
      setGame({ ...game, span, spec: withSpan(game.spec, span) });
    }
  }

  /** A change to the game, its row marked (and its Undo kept: the spec before the row's first change). */
  const change = (row: string, next: Spec) => {
    if (!game) return;
    setGame({ ...game, spec: next, before: row in game.before ? game.before : { ...game.before, [row]: game.spec } });
  };
  /** Your own question's host: the season's first game of questions that plays (the over/under, a sport's props), on its own length. */
  const ownHost = (): { b: Base; spec: Spec } | null => {
    const plays = bases.filter((b) => verdicts.get(b.id)?.state === "plays");
    const first = ["overunder", "props", "sheet"].map((id) => plays.find((b) => b.id === id)).filter(Boolean) as Base[];
    for (const b of [...first, ...plays]) {
      const spec = sport ? sport.specs.get(b.id) ?? null : gm.baseSpec(b, { from: input.from, to: null }, pg);
      if (spec && gm.kindOf(spec) === "questions") return { b, spec };
    }
    return null;
  };
  /** Your own (the last square, every door): its own screen, a-own, with who settles it said before Start. */
  const openOwn = () => {
    if (!canOwn(input)) return;
    const h = ownHost();
    if (!h) return toast.quiet(`Your own question needs a game of questions on ${input.label}`);
    // A show's follows How long once it's set (askedRun), as a tile does.
    const g = gameFor(h.b, h.spec, !sport && howLong ? undefined : ((h.spec.span as Span | undefined) ?? undefined));
    if (!g) return;
    setOwnDraft(ownDraftOf("", input));
    setGame({ ...g, name: "Your own question" });
    push({ k: "ownq", mode: "new" });
  };
  // B5: opened for Your own (a matchup's This game, on its team's games): the own question's level, once its host is known.
  const ownOpened = useRef(false);
  useEffect(() => {
    if (ownOpened.current || start.screen !== "own" || !verdicts.size) return;
    ownOpened.current = true;
    openOwn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start.screen, verdicts]);
  /** A level swapped for another at the same depth (Add a question → what it added), so Back goes to the setup. */
  const swap = (l: Level) => setLevels((ls) => [...ls.slice(0, -1), l]);
  /** Add a question's kind: added with Undo and opened; the same question again opens the one there (decision 5). */
  const addKind = (id: string) => {
    if (!game) return;
    const r = gm.addQuestion(game.spec, id, pg);
    if (r.index < 0) return toast.quiet(r.why ?? "Couldn't add it");
    const ask = say(String(r.question?.ask ?? ""), input.nouns, true);
    if (r.added) {
      const was = game;
      change("play", r.spec);
      toast(`Added: ${ask}`, {
        undo: () => {
          setGame(was);
          setLevels((ls) => ls.filter((l) => l.k !== "question"));
        },
      });
    } else toast.quiet(`Already asked: ${ask} Here it is.`);
    swap({ k: "question", i: r.index });
  };
  // Your saved games: the heart beside Start saves a game as you've set it, and takes it off again.
  const saved = useSaved();
  // A saved sport's game finds its base in the sports catalog (the critique's P1: it said "isn't in the gallery any more").
  const savedList = useMemo(
    () =>
      savedRows(saved, input, gm).map((r) => {
        if (r.base || !sport) return r;
        const base = sport.bases.find((b) => b.id === r.s.base) ?? null;
        if (!base) return r;
        const v = gm.check(r.spec, input.pg);
        return { ...r, base, why: v.ok ? null : v.problems[0] ?? v.waits[0] ?? "Our check doesn't place it here" };
      }),
    [saved, input, gm, sport]
  );
  const savedKeys = useMemo(() => new Set(saved.map((x) => x.key)), [saved]);
  const toggleSaved = useToggleSaved();
  const toggleSave = async (g: { base: Base; spec: Spec; span: Span; name: string; from: Game["from"] }) => {
    const on = await toggleSaved(g, input, saved);
    if (on !== null) setSaid(on ? "Saved. Find it under Saved in Start a game" : "Taken off your saved games");
  };
  /** A saved game opened: its screen, from the next episode, for the length it was saved with. */
  const openSaved = (r: SavedRow) => {
    if (r.why || !r.base) return toast.quiet(`${r.s.name}: ${shortWhy(r.why ?? "not in the gallery")}`);
    openBase(r.base, r.spec, r.span, "saved", r.s.name);
  };

  // ---------- the front: one game, already made ----------
  const ready = useMemo(() => {
    if (front !== "front") return [];
    const here = home?.shows.find((s) => s.seasonId === input.seasonId)?.games ?? [];
    const names = here.map((g) => String((g as { name?: string }).name ?? "").toLowerCase());
    return readyGames(bases, verdicts as unknown as Map<string, { state: string; bots?: number }>, new Set(bases.filter((b) => names.some((n) => n.startsWith(b.name.toLowerCase()))).map((b) => b.id)), pg, o.leaves, input.total != null ? input.total - input.from + 1 : null);
  }, [front, home, input, bases, verdicts, pg, o.leaves]);
  // A kind put up after the first slides in: another game, not a change to the last.
  const [dealt, setDealt] = useState(false);
  // The wall's own kind first, whatever the order: a kind the front doesn't deal by itself (a market) too.
  const asked = start.ready ? bases.find((b) => b.id === start.ready && ["plays", "small"].includes(verdicts.get(b.id)?.state ?? "")) : null;
  const readyOf = (b: Base, bots: Bots | null): Game | null => {
    const g = gameFor(b, undefined, undefined, "base", undefined, bots);
    if (!g || askOf(g.spec)) return g;
    // Shared, where that lets one person start it with their own team, and it plays.
    const spec = sharedDraft(gm, g.spec, g.base);
    return spec !== g.spec && askOf(spec) && gm.check(spec, { ...pg, bots: g.bots?.n ?? 0 }).ok ? { ...g, spec, fitted: null } : g;
  };
  const readyNow = ((r) => (r ? readyOf(r.base, r.bots ? { n: r.bots, level: "normal" } : null) : null))(asked ? { base: asked, bots: (verdicts.get(asked.id) as { bots?: number } | undefined)?.bots ?? 0 } : (ready[0] ?? null));

  // ---------- the range: every kind, and the game that's up with everything it's set to (start-range/) ----------
  // What's been changed on the front, each as the game was before it: Undo takes back the last.
  const [undos, setUndos] = useState<{ g: Game; what: string }[]>([]);
  // A sport's page of every kind, over its front.
  const [allOpen, setAllOpen] = useState(false);
  const here = { bases, state: (id: string) => verdicts.get(id)?.state as GameState | undefined };
  const kinds: KindGroup[] = Menu.kindGroups(here).map((g) => ({
    id: g.id,
    name: g.name,
    kinds: g.bases.map((b) => {
      const line = Menu.KIND_LINES[b.id] ?? b.plain;
      return { id: b.id, name: say(Menu.wayName(b.id) ?? b.name, input.nouns, true), line: say(input.ownPace ? byEpisode(line, input.ep.toLowerCase()) : line, input.nouns, true) };
    }),
  }));
  /** The kinds this show can't have, and why. */
  const cant = () =>
    notHere(
      Menu.KIND_GROUPS.flatMap((g) => g.kinds).flatMap((id) => {
        const [b, v] = [bases.find((x) => x.id === id), verdicts.get(id)];
        return b && v?.state === "off" ? [{ name: say(Menu.wayName(id) ?? b.name, input.nouns, true), why: v.why }] : [];
      })
    );
  /** A kind put up on the front, as it's dealt. */
  const putUp = (id: string) => {
    const b = bases.find((x) => x.id === id);
    const g = b ? readyOf(b, seatsFor(b)) : null;
    if (!g) return;
    // One you'd set up your way is an Undo away, never lost to a look at another.
    setUndos((u) => (u.length && game ? [...u, { g: game, what: `to ${say(game.name, input.nouns, true)}` }] : []));
    setDealt(true);
    setGame(g);
  };
  /** The front with a game up. */
  const rangeOf = (g: Game) => {
    const pgG = { ...pg, bots: g.bots?.n ?? 0 };
    const paceOf = (x: Game) => input.ownPace || lockOf(x.spec, x.span, input, x.pace).value === "own";
    const own = paceOf(g);
    const kind = gm.kindOf(g.spec);
    const turns = turnsOf(gm, g, input, pgG);
    const facts = factsOf(gm, g, input, pgG, own, turns);
    // As it was dealt, for a turn that has nothing else to go back to.
    const first = readyOf(g.base, seatsFor(g.base));
    const put = (next: Game, what: string) => {
      setUndos((u) => [...u.slice(-19), { g, what }]);
      setGame(next);
    };
    const what = (id: string) => (facts.find((f) => f.id === id)?.label ?? "that").replace(/^./, (c) => c.toLowerCase());
    const set = (spec: Spec, row: string, name = what(row)) => put({ ...g, spec, before: row in g.before ? g.before : { ...g.before, [row]: g.spec } }, name);
    const turn = (id: string) => {
      const row = gm.changeById(id)?.row ?? "compete";
      const t = turns.find((x) => x.id === id);
      if (!t) return;
      const name = t.name.replace(/^./, (c) => c.toLowerCase());
      if (id === "bot") put({ ...g, bots: g.bots ? null : { n: 1, level: "normal" } }, name);
      else if (t.on) {
        const off = gm.dropChange(g.spec, id, pgG);
        const same = JSON.stringify(off) === JSON.stringify(g.spec);
        set(!same && gm.check(off, pgG).ok ? off : (g.before[row] ?? first?.spec ?? g.spec), row, name);
      } else {
        const next = turned(gm, g.spec, id, pgG);
        if (!next) return toast.quiet("That doesn’t fit this game as it’s set");
        set(next, row, name);
      }
    };
    return (
      <RangeFront
        groups={kinds}
        kind={g.base.id}
        onKind={(id) => id !== g.base.id && putUp(id)}
        onAll={() => (setGame(g), push({ k: "all" }))}
        card={
          <div key={g.base.id} className={dealt ? "nd-dealt" : ""}>
          <ReadyCard
            id={g.base.id}
            name={say(g.name, input.nouns, true)}
            line={lineOf(g.base)}
            tells={tellsWho}
            ask={firstOf(g.spec)}
            note={nobody && firstOf(g.spec) && ((gm.expand(g.spec) as { ask?: { answer?: string }[] }).ask ?? []).some((q) => q.answer === "person") ? untilAnnounced(kind, input.nouns.people, { first: firstOf(g.spec) }) : null}
            question={questionOf(g.spec, g.span) || say(g.name, input.nouns, true)}
            people={people}
            busy={busy}
            off={cantStart(g.spec, g.bots?.n ?? 0)}
            wait={nobody ? untilAnnounced(kind, input.nouns.people, { dealt: (g.spec.get as { order?: string } | undefined)?.order === "draw" }) : !people.length ? `The ${input.nouns.people} aren’t out yet. Start it now, and pick as soon as they are.` : kind === "draft" ? ((g.spec.get as { order?: string } | undefined)?.order === "draw" ? "Everyone’s dealt theirs once it’s started." : "You pick your people right after.") : kind === "questions" ? "You answer right after." : null}
            onMove={(m) => (setGame(g), void startGame(g, {}, false, m))}
            compact
          />
          </div>
        }
        facts={facts}
        art={factArt(gm, g, input, pgG, own)}
        turns={turns}
        onTurn={turn}
        onUndo={
          undos.length
            ? () => {
                setGame(undos[undos.length - 1].g);
                setUndos(undos.slice(0, -1));
              }
            : null
        }
        undoes={undos.at(-1)?.what}
        after={
          <>
            <button type="button" data-range-more onClick={() => (setGame(g), push({ k: "base" }))} className={`nd-press mt-4 flex min-h-[52px] w-full items-center gap-3 rounded-[4px] bg-secondary px-3.5 text-left ${FOCUS}`}>
              <span className="min-w-0 flex-1 text-row font-bold">Every other setting</span>
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
            {input.couch.id && <Replay key={`r-${g.base.id}`} seasonId={input.seasonId} couchId={input.couch.id} kind={g.base.id} className="mt-6" />}
          </>
        }
        drawer={(id) => {
          if (id === "length") {
            const runs = howLongOf(input).options;
            const at = runs.find((x) => x.span.from === g.span.from && x.span.to === g.span.to);
            return (
              <>
                <Seg
                  data="range-length"
                  label="How long"
                  options={runs.map((x) => [x.id, x.label] as [HowLong["id"], string])}
                  value={at?.id ?? null}
                  onPick={(x) => {
                    const r = runs.find((y) => y.id === x)!;
                    put({ ...g, span: r.span, spec: gm.fitToLimits(withSpan(g.spec, r.span), pgG).spec }, what(id));
                  }}
                />
                {at && <p className="mt-2 text-detail text-muted-foreground">{at.line}</p>}
                <StartsFrom o={o} start={start} input={input} rest={false} />
              </>
            );
          }
          if (id === "pace")
            return input.ownPace ? (
              <p className="text-body-small leading-snug">
                It starts from an {input.ep} that’s already out, so each of you plays one {input.ep} at a time, whenever you watch it. Nobody sees past where they are.
              </p>
            ) : (
              <>
                <Seg
                  data="range-pace"
                  label="Pace"
                  options={[
                    ["live", "Together"],
                    ["own", "Your own pace"],
                  ]}
                  value={own ? "own" : "live"}
                  onPick={(x) => put({ ...g, pace: x as Pace }, what(id))}
                />
                <p className="mt-2 text-detail leading-snug text-muted-foreground">{PLAIN_LOCK[own ? "own" : "live"].line(input, ownTeamsOf(g.spec))}</p>
              </>
            );
          if (id === "team") return <TeamPart gm={gm} spec={g.spec} pg={pgG} onSpec={(s) => set(s, "play", "your team")} />;
          if (id === "play" && gm.kindOf(g.spec) === "questions")
            return <QuestionList asks={(g.spec.ask ?? []) as never} input={input} onOpen={(i) => (setGame(g), push({ k: "question", i }))} staked={!!(g.spec.score as { bank?: unknown } | undefined)?.bank} skip={(q) => q.answer === "ticket"} />;
          // How you win, bets, twists, who: what this game can have, by name; the one that's on says what it does and shows its own values.
          if (["compete", "bets", "extras", "who"].includes(id)) {
            // Extras: whatever can be added, from every row of the catalog it's kept in.
            const extras = turns.filter((t) => EXTRA_ROWS.has(t.row));
            const rowOf = (x: string) => gm.changeById(x)?.row ?? id;
            const states = id === "extras" ? [...new Set(["twists", ...extras.map((t) => t.row)])].flatMap((r) => gm.changeStates(g.spec, r, pgG)).filter((c) => rowOf(c.id) === "twists" || extras.some((t) => t.id === c.id)) : gm.changeStates(g.spec, id, pgG);
            const all = states.filter((c) => !c.sheet && !c.coming && (c.on || !c.why));
            const nameOf = (c: ChangeState) => turns.find((t) => t.id === c.id)?.name ?? c.name;
            const isOn = (c: ChangeState) => (c.start === "bot" ? !!g.bots : c.on);
            const on = [...all].reverse().find(isOn);
            const onOff = !EXCLUSIVE.has(id);
            return (
              <Choices
                list={all.map((c) => ({ id: c.id, name: nameOf(c), icon: c.icon, on: isOn(c) }))}
                line={on ? turnLine(on.id, say(on.line, input.nouns), input.ep) : all.length ? "Tap one to add it." : `Nothing here goes with ${say(g.name, input.nouns, true)}.`}
                onPick={(x) => {
                  const c = all.find((y) => y.id === x)!;
                  if (c.start === "bot") return put({ ...g, bots: g.bots ? null : { n: 1, level: "normal" } }, "a bot");
                  if (c.on) return onOff ? set(gm.dropChange(g.spec, x, pgG), rowOf(x), nameOf(c).toLowerCase()) : undefined;
                  const next = turned(gm, g.spec, x, pgG);
                  if (next) set(next, rowOf(x), nameOf(c).toLowerCase());
                  else toast.quiet("That doesn’t fit this game as it’s set");
                }}
              >
                {on && on.controls.length > 0 && !on.start && (
                  <div className="-mx-3 mt-1">
                    <PicAndCtls c={on} spec={g.spec} onSet={(k, v) => set(gm.setControl(g.spec, on.id, k, v, pgG), rowOf(on.id), nameOf(on).toLowerCase())} />
                  </div>
                )}
              </Choices>
            );
          }
          return (
            <ChangeBody
              row={id}
              states={gm.changeStates(g.spec, id, pgG)}
              exclusive={EXCLUSIVE.has(id)}
              gm={gm}
              game={g}
              pg={pg}
              nouns={input.nouns}
              stage={{ at: picCtx.stageAt, name: picCtx.stageName }}
              onSpec={(s) => set(s, id)}
              onFocus={() => {}}
              onSheet={(sheet) => sheet === "question" && (setGame(g), push({ k: "addq" }))}
              onSay={setSaid}
              onBots={(b) => put({ ...g, bots: b, spec: gm.fitToLimits(g.spec, { ...pg, bots: b?.n ?? 0 }).spec }, what(id))}
            />
          );
        }}
      />
    );
  };

  // ---------- the levels ----------
  // Every view says which of the three steps it's in (Choose a game, Set it up, Start) and what it's for (Round 2c).
  // The sheet's header (B1, decision 1): Start a game and where you are ("Survivor 51 · 8 episodes left", "ZTWF · Week 12").
  let title: ReactNode = "Start a game";
  // On This game, the game's own week (the live test, 2026-12-20: Monday night's game, Week 15, under "NFL 2026 · Week 16", the
  // season's next week to start, while Week 15 was under way; release 1.1, the NBA live test: Sunday's game read "Week 10" while the
  // league said Week 9); the other chips start from the next week to play, as whereLine says.
  let subtitle: ReactNode = input.sport && chip === "game" && matchup ? `${input.label} · ${epOf(input, matchup.episode, "long")}` : whereLine(input);
  let backTo: { label: string; onClick: () => void } | undefined;
  let body: ReactNode = null;
  let foot: ReactNode = null;

  /** The summary over Start (decision 8's "the game as set, in the engine's sentence"): what everyone does, then how long. */
  const summaryOf = (g: Game): string => {
    const stretch = `${sportSay(input, stretchLine(g.span, input))}.`;
    // B5 (e-week): a sport's pick'em in its own words: the games, how they're ranked, when picks lock (never a show's question template).
    if (sport && isWeekPicks(g.spec)) {
      const q = ((g.spec.ask ?? []) as Record<string, unknown>[])[0] ?? {};
      const f = typeof g.span.from === "number" ? g.span.from : null;
      const t = typeof g.span.to === "number" ? g.span.to : null;
      const listed = ((sport.pack?.games ?? []) as MatchGame[]).filter((x) => !x.started && (f == null || x.episode >= f) && (t == null || x.episode <= t)).length;
      // Counted whole, as the setup's "all 53" (the pack lists only the next few games: weekCount).
      const toStart = (sport.pack as { toStart?: Record<number, number> } | null)?.toStart;
      const n = Math.max(listed, toStart ? weekCount(toStart, { from: f ?? undefined, to: t }) : 0);
      const one = f != null && f === t;
      const where = one ? epOf(input, f, "long") : sportSay(input, stretchLine(g.span, input));
      const lock = (g.spec as { closes?: string }).closes === "weekly" ? `Picks lock at the ${input.ep}'s first game.` : "Picks lock at each game's start.";
      return `${one && n ? `Pick all ${n} games of ${where}` : `Pick every game, ${where.replace(/^./, (c) => c.toLowerCase())}`}${q.confidence ? ", ranked by confidence" : ""}. ${lock}`;
    }
    const asks = (Array.isArray(g.spec.ask) ? g.spec.ask : []) as Record<string, unknown>[];
    // A game of one question says it as the person set it (a-ou, a-own): when, who, the question, how it's answered, how long.
    if (gm.kindOf(g.spec) === "questions" && asks.length === 1 && !(g.spec.score as { bank?: unknown } | undefined)?.bank) {
      const q = asks[0];
      const when = q.asked === "each" ? `Each ${input.ep}` : "Once";
      const ask = say(String(q.ask ?? ""), input.nouns, true);
      if (q.answer === "overUnder" && typeof q.line === "number") return `${when}, everyone calls it: ${ask.replace(/:\s*over or under.*$/i, "").replace(/\?$/, "").replace(/^./, (c) => c.toLowerCase())}, over or under ${q.line}${q.unit ? ` ${q.unit}` : ""}. ${stretch}`;
      const kind = kindOfQuestion(q).word;
      // People whose stats add up (Pick a few): what they do is the score, no points for a right one.
      if (addsUp(q)) return `${when === "Once" ? "Before it starts" : when}, ${ask.replace(/^./, (c) => c.toLowerCase())}. ${stretch}`;
      return `${when}, everyone answers: ${ask} ${kind === "Who" ? `A ${input.nouns.person}` : kind}, worth ${Number(q.points ?? 0)}. ${stretch}`;
    }
    // Round e3x: a sport's draft on one game says the game its three choices made (e3x-first-view.md R4): "Everyone drafts 2 Patriots:
    // a running back and a receiver. Most touchdowns wins.", never a season's words.
    if (sport && input.total === 1 && gm.kindOf(g.spec) === "draft" && (g.spec.score as { by?: string } | undefined)?.by === "stats") {
      const get = (g.spec.get ?? {}) as { each?: number; needs?: unknown };
      const teams = ((g.spec.pool as { where?: { teams?: unknown } } | undefined)?.where?.teams ?? null) as string[] | null;
      const w = whoseOf(o, g.span);
      const only = teams && teams.length === 1 ? w?.teams.find((t) => t.id === String(teams[0]))?.short ?? null : null;
      const c = needCounts(get.needs);
      const order = needPositions(sportOf(sport.league), (g.spec.score as { points?: Record<string, number> }).points).map((x) => x.value);
      const stat = statGameOf(sportOf(sport.league), (g.spec.score as { points?: Record<string, number> }).points);
      // BACKLOG 471 (13): a captain, said with its multiplier.
      const cap = Number((g.spec.score as { captain?: { times?: number } }).captain?.times) || 0;
      const capWords = cap ? ` Your first pick is captain: ${cap === 1.5 ? "1½" : cap}× points.` : "";
      // A bench (BACKLOG 471): the positions are who starts.
      const start = (g.spec.count as { start?: number } | undefined)?.start;
      if (c && typeof start === "number") return `Everyone drafts ${get.each ?? 3}${only ? ` ${only}` : ""} and starts ${positionWords(c, order)}.${capWords} ${stat ? stat.most : "Most fantasy points wins"}.`;
      return `Everyone drafts ${get.each ?? 3}${only ? ` ${only}` : ""}${c ? `: ${positionWords(c, order)}` : only ? "" : " from both teams"}.${capWords} ${stat ? stat.most : "Most fantasy points wins"}.`;
    }
    const v = gm.check(g.spec, { ...pg, bots: g.bots?.n ?? 0 });
    const own = g.own.length ? ` Plus ${g.own.length === 1 ? "a moment" : `${g.own.length} moments`} of your own.` : "";
    // The engine's sentence, without its "A game for Survivor 51:" (the header says where).
    const sentences = (v.sentence ?? "").trim().replace(/^An? [^:]{2,60}? for [^:]+:\s*/i, "").split(/(?<=\.)\s+/);
    const first = (sentences[0] ?? "").replace(/^./, (c) => c.toUpperCase());
    // And what it takes to win, where the engine says it in a few words ("Longest streak wins.").
    const won = sentences.slice(1).find((x) => /^(Longest|Most|Last|Highest)\b[^.]{0,40}\bwins\.?$/.test(x));
    // The span once: the engine's sentence may already say it.
    const says = first.toLowerCase().includes(stretch.replace(/\.$/, "").toLowerCase()) || /finale|last game|\b(weeks|days|games|rounds|episodes) \d+\s*[–-]\s*\d+/i.test(first);
    // The engine says a line and then its value again ("over or under 5.5 (5.5)"): once (BACKLOG 437).
    return `${first}${first && !/[.!?]$/.test(first) ? "." : ""}${own}${says ? "" : ` ${stretch}`}${won ? ` ${won}` : ""}`.replace(/(\d+(?:\.\d+)?) \(\1\)/g, "$1").trim();
  };
  /** A part's level's summary (B3): the engine's sentences after its first (each part says itself: "Every two episodes the lowest
   *  scorer over them is out."), so a value set on the level is said as it changes; the team's and scoring's in the first. */
  const levelSummaryOf = (g: Game, row: string): string => {
    // A sport's draft on one game: the same sentence as its own screen (summaryOf's round e3x one), never the engine's season words.
    if (sport && input.total === 1 && gm.kindOf(g.spec) === "draft" && (g.spec.score as { by?: string } | undefined)?.by === "stats") return summaryOf(g);
    const v = gm.check(g.spec, { ...pg, bots: g.bots?.n ?? 0 });
    const all = (v.sentence ?? "").trim().replace(/^An? [^:]{2,60}? for [^:]+:\s*/i, "").split(/(?<=\.)\s+/).filter(Boolean);
    const first = (all[0] ?? "").replace(/^./, (c) => c.toUpperCase());
    // Which moments count is the list on the level itself: never said again as a sentence of them.
    const rest = all.slice(1).filter((x) => !(row === "scoring" && /^Only .* counts?:/.test(x))).filter((x) => row === "scoring" || !/^Scored by the show's rules\.?$/i.test(x));
    // Only some moments: the show's own rules aren't what scores it any more.
    const only = row === "scoring" ? (g.spec.score as { only?: string[] } | undefined)?.only : null;
    if (Array.isArray(only) && only.length) {
      const chosen = only.length === 1 ? "Only the moment you ticked scores." : `Only the ${only.length} moments you ticked score.`;
      return [first, chosen, ...rest.filter((x) => !/^Scored by /.test(x))].join(" ");
    }
    const lead = row === "play" || row === "scoring" || !rest.length ? [first] : [];
    return [...lead, ...rest].join(" ").replace(/(\d+(?:\.\d+)?) \(\1\)/g, "$1").trim() || summaryOf(g);
  };
  /** A game's own screen and its Start bar: Set it up's, and under Describe's answer (D4, with the words their game came from). */
  const gameScreen = (game: Game, said: string | null = null, top: ReactNode = null, blocked: string | null = null, settings = false) => {
    const lock0 = lockOf(game.spec, game.span, input, game.pace);
    const lock = lock0.value === "strict" ? lockOf(game.spec, game.span, input, "live") : lock0;
    const first = input.listed.find((e) => typeof game.span.from === "number" && e.number === game.span.from);
    const firstLock = first ? lockWords(first.airAt) : null;
    const firstKind = gm.kindOf(Array.isArray(game.spec.stages) ? game.spec.stages[0].game : game.spec);
    const verb = firstKind === "draft" ? "picks" : firstKind === "pick" ? "pick" : firstKind === "card" ? "card" : "guesses";
    const lockLine = lockLineOf(input, lock.value, game.spec, firstLock ? ` · ${verb} by ${firstLock}` : "");
    // Whose players (step 2.8's design round): our check counts the scope's pool, and an exclusive draft too big for it is said in the
    // Start bar before the tap, with sharing as the fix (it always fits, and keeps the size chosen).
    const whose = whoseOf(o, game.span);
    const small = tooSmall(game.spec, whose, input.couch.members + (game.bots?.n ?? 0));
    // Shared is drafted blind (the engine's own rule, as its "Can two of you have the same…" control writes it); an auction's budget goes.
    const share = () => {
      const { budget: _budget, ...get } = game.spec.get as Record<string, unknown>;
      void _budget;
      setGame({ ...game, spec: { ...game.spec, get: { ...get, own: "shared", order: "blind" } } as Spec });
    };
    return {
      body: (
        <BaseBody
          gm={gm}
          input={input}
          game={game}
          setGame={setGame}
          lock={lock}
          onRow={(row, focus) => push({ k: "change", row, focus })}
          onPopular={(id, row) => {
            const pgB = { ...pg, bots: game.bots?.n ?? 0 };
            const st = gm.changeStates(game.spec, row, pgB).find((c) => c.id === id);
            if (!st || (st.why && !st.on)) return;
            change(row, st.on ? gm.dropChange(game.spec, id, pgB) : gm.applyChange(game.spec, id, pgB));
          }}
          onUndo={(row) => {
            const was = game.before[row];
            if (!was) return;
            const before = { ...game.before };
            delete before[row];
            setGame({ ...game, spec: was, before });
          }}
          onPreview={() => tryIt(game)}
          onRules={() => push({ k: "rules" })}
          onQuestion={(i) => push({ k: "question", i })}
          onAddQuestion={() => push({ k: "addq" })}
          sport={sport}
          o={o}
          start={start}
          stats={stats}
          said={said}
          top={top}
          // (How long it runs is under the sheet's title already.)
          summary={settings ? ((runs) => summaryOf(game).replace(`, ${runs}`, "").replace(` ${runs}.`, ""))(sportSay(input, stretchLine(game.span, input))) : null}
          marks={marks}
          ways={top || sport ? null : waysOf(game)}
        />
      ),
      foot: (
        <StartBar
          line={settings ? "" : lockLine}
          warn={
            small && whose
              ? { text: `${small.seats} of you × ${small.each} each is more than ${whosePossessive(whose)} ${small.pool} players.`, fix: { label: "Make it shared", onClick: share }, blocks: true }
              : lock.costs
              ? {
                  text: `${lock.costs.name} is ${lock.costs.behind} behind ·`,
                  fix: lock.phased ? null : { label: PLAIN_LOCK.own.title, onClick: () => setGame({ ...game, pace: "own" }) },
                }
              : null
          }
          // (From its settings the button says it starts the game too: two people who'd never seen it both missed that it did.)
          label={((a) => (!a || !people.length ? "Start it" : settings ? (a.kind === "pick" ? "Start it and pick" : a.kind === "team" ? `Start it, pick your ${a.n}` : "Start it and answer") : a.kind === "pick" ? "Make your pick" : a.kind === "team" ? `Pick your ${a.n}` : "Answer the first one"))(askOf(game.spec))}
          summary={settings ? undefined : summaryOf(game)}
          tells={((t) => (settings ? t.replace(/^Tells (\d+) who watch it/, (_, n: string) => `Tells ${n} ${n === "1" ? "person" : "people"}`) : t))(tellsLine(input, game.bots && !gm.botsFit(game.spec) ? game.bots : null, game.spec))}
          asked={game.asked ? `Asked the couch · 0 of ${Math.max(1, input.couch.members - 1)} in so far` : null}
          disabled={blocked ?? (small ? null : cantStart(game.spec, game.bots?.n ?? 0))}
          busy={busy}
          save={{ on: savedKeys.has(keyOf(game.base.id, game.spec)), onToggle: () => toggleSave(game) }}
          onStart={() => begin(game)}
          onAsk={ASK_FIRST ? () => push({ k: "ask" }) : null}
        />
      ),
    };
  };

  if (levels.length === 1 && (level.k === "gallery" || level.k === "front") && start.back) {
    const from = start.back;
    backTo = {
      label: "Back",
      onClick: () => {
        onOpenChange(false);
        from();
      },
    };
  }
  // Left part-way, before Start: there to pick up again, over the front and the gallery.
  const resume = keptNow && keptNow.seasonId === input.seasonId && keptNow.couchId === input.couch.id ? keptNow : null;
  const resumePlate = resume ? (
      <button
        type="button"
        data-gallery-resume
        onClick={() => {
          setKept(null);
          setGame(resume.game);
          setLevels(resume.levels);
        }}
        className="nd-press mt-3 flex min-h-14 w-full items-center gap-3 rounded-[12px] bg-secondary px-3.5 text-left focus-visible:outline-2 focus-visible:outline-foreground"
      >
        <span className="min-w-0 flex-1">
          <b className="block text-row font-semibold">Pick up where you left off</b>
          <span className="block truncate text-detail text-muted-foreground">{resume.game.name} · your setup kept</span>
        </span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
  ) : null;
  // The game on the front: the one that's been put up or changed, else the one dealt, else the first kind that plays here.
  const upNow = game ?? readyNow ?? ((b) => (b ? readyOf(b, seatsFor(b)) : null))(bases.find((x) => x.id === kinds[0]?.kinds[0]?.id));
  // Say your own: always in reach under the front.
  const sayField = <SayIt value={typed} onChange={setTyped} onGo={sayIt} tries={[]} fieldRef={sayRef} placeholder="Or type the game you want" label="Say the game you want, and our AI sets it up" />;
  if (level.k === "front") {
    subtitle = `${input.label} · ${input.ownPace ? (rewatch ? `a rewatch, from ${epOf(input, input.from, "long")}` : `from ${epOf(input, input.from, "long")}, where you are`) : `from ${epOf(input, input.from, "long")}`}`;
    body = (
      <div data-gallery-front>
        {home?.user && (
          <span hidden>
            <Avatar id={home.user.id} name={home.user.name} size={96} />
          </span>
        )}
        {resumePlate && <div className="-mt-3 mb-3.5">{resumePlate}</div>}
        {!stats || !home ? (
          <div aria-busy className="h-[440px] animate-pulse rounded-[4px] bg-secondary" />
        ) : upNow ? (
          rangeOf(upNow)
        ) : (
          <p data-range-none className="text-body leading-snug text-muted-foreground">No game plays on {input.label} yet. Say one below and our AI will see what it can make.</p>
        )}
      </div>
    );
    foot = sayField;
  } else if (level.k === "all") {
    title = "Every kind of game";
    subtitle = `${input.label} · ${kinds.reduce((n, x) => n + x.kinds.length, 0)} kinds, from ${epOf(input, input.from, "long")}`;
    backTo = { label: "Back to Start a game", onClick: back };
    const more = savedList.filter((r) => !r.why && r.base);
    const pic = (b: Base | null) => <Pictogram id={b?.id ?? "sheet"} className="size-11" />;
    body = (
      <AllKinds
        groups={kinds}
        chosen={game?.base.id ?? null}
        onPick={(id) => (putUp(id), back())}
        lead={nobody ? `The ${input.nouns.people} haven’t been announced yet. Start any of these now, and choose your people once they are.` : null}
        not={cant()}
        show={input.label}
        after={
          <>
            {canOwn(input) && (
              <button type="button" data-gallery-own onClick={openOwn} className={`nd-press flex min-h-[60px] w-full items-center gap-3 rounded-[4px] bg-secondary px-3.5 text-left ${FOCUS}`}>
                <span className="min-w-0 flex-1">
                  <b className="block text-row font-bold">Your own question</b>
                  <small className="block text-detail text-muted-foreground">Ask it in your words, and everybody answers</small>
                </span>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </button>
            )}
            {more.length > 0 && (
              <section aria-labelledby="range-saved">
                <h3 id="range-saved" className="mb-2 text-body font-bold">
                  Saved
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {more.map((r) => (
                    <KindTile key={r.s.key} k={{ id: `saved-${r.s.key}`, name: r.s.name, line: say(r.base!.name, input.nouns, true), pic: pic(r.base) }} onPick={() => openSaved(r)} />
                  ))}
                </div>
              </section>
            )}
            {community.length > 0 && (
              <section aria-labelledby="range-made">
                <h3 id="range-made" className="mb-2 flex items-baseline gap-2 text-body font-bold">
                  Made for {input.label}
                  <span className="type-num text-body font-semibold text-muted-foreground">{community.length}</span>
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {community.map((c) => (
                    <KindTile key={c.i} k={{ id: `made-${c.i}`, name: c.name, line: c.badge, pic: pic(c.base) }} onPick={() => push({ k: "cgame", i: c.i })} />
                  ))}
                </div>
              </section>
            )}
          </>
        }
      />
    );
  } else if (level.k === "first" && game) {
    title = say(game.name, input.nouns, true);
    subtitle = `${input.label} · ${sportSay(input, stretchLine(game.span, input))}`;
    backTo = busy ? undefined : { label: "Back", onClick: back };
    body = (
      <ReadyCard
        id={game.base.id}
        name={say(game.name, input.nouns, true)}
        line={lineOf(game.base)}
        tells={tellsWho}
        ask={askOf(game.spec)}
        question={questionOf(game.spec, game.span)}
        people={people}
        busy={busy}
        off={cantStart(game.spec, game.bots?.n ?? 0)}
        onMove={(m) => void startGame(game, {}, false, m)}
      />
    );
  } else if (level.k === "made" && made) {
    title = made.name;
    subtitle = `Started · ${made.show}`;
    const open = () => {
      onOpenChange(false);
      nav.push(paths.gamePage(input.seasonId, made.leagueId));
    };
    body = (
      <Made
        g={made}
        me={home?.user ? { id: home.user.id, name: home.user.name } : null}
        go={open}
        goLabel="Go to the game"
        undo={async () => {
          await wizardApi.undo(input.seasonId, input.couch.id, made.leagueId);
          void refresh();
          setMade(null);
          setLevels((ls) => ls.filter((l) => l.k !== "made"));
          toast(`${made.name} taken back${made.told.length ? ": nobody heard" : ""}`);
        }}
      />
    );
  } else if (level.k === "gallery" && sport && matchup?.id && levels.length === 1 && !plain) {
    const h = matchup.sides.find((x) => x.home) ?? matchup.sides[1];
    subtitle = matchWords(matchup, marks);
    body = (
      <SportRange
        key={matchup.id}
        gm={gm}
        input={input}
        sport={sport}
        bases={bases}
        marks={marks}
        game={matchup}
        tells={tellsWho}
        onOpen={(b, spec) => openBase(b, spec, (spec.span as Span | undefined) ?? undefined)}
        onTeamGame={(id) => teamGame?.(id)}
        onTeamSeason={() => {
          onOpenChange(false);
          openSports({ kind: "start", target: { kind: "team", league: sport.league, team: h.id, teamName: marks.get(h.id)?.short ?? h.name, when: { kind: "season" }, base: "sp-pickem-team" } });
        }}
        all={allOpen}
        onAll={setAllOpen}
        onMade={(r) => {
          onOpenChange(false);
          nav.push(paths.gamePage(r.seasonId, r.leagueId));
        }}
      />
    );
    if (allOpen) {
      title = "Every kind of game";
      backTo = { label: "Back to Start a game", onClick: () => setAllOpen(false) };
    } else foot = sayField;
  } else if (level.k === "gallery") {
    if (levels.length > 1) {
      title = "Every game";
      backTo = { label: "Back to Start a game", onClick: back };
    }
    body = (
      <MenuBody
        gm={gm}
        input={input}
        o={o}
        sport={sport}
        marks={marks}
        bases={bases}
        verdicts={verdicts}
        story={flavorKind === "series" || flavorKind === "talk"}
        chip={chip}
        setChip={setChip}
        typed={typed}
        setTyped={setTyped}
        onSay={sayIt}
        ownMode={false}
        onOwn={openOwn}
        fieldRef={sayRef}
        saved={savedList}
        community={community}
        onSaved={openSaved}
        onCommunity={(i) => push({ k: "cgame", i })}
        onGame={(b, spec) => {
          if (spec) return openBase(b, spec, (spec.span as Span | undefined) ?? undefined);
          // Too small a couch: the setup opens with the computer players its tile says.
          openBase(b, undefined, undefined, "base", undefined, sport ? null : seatsFor(b));
        }}
        onEvery={() => push({ k: "every" })}
        onHow={openHow}
        howLong={howLong}
        setHowLong={setHowLong}
        resume={resumePlate}
        thisGame={
          sport && matchup?.id
            ? {
                // Your own on This game is about this one game (b-own): opened on the matchup's home team's games, where a game is one
                // game, not the league's week (B5's check).
                onTeamSeason: (t) => {
                  onOpenChange(false);
                  openSports({ kind: "start", target: { kind: "team", league: sport.league, team: t.id, teamName: t.short, when: { kind: "season" }, base: "sp-pickem-team" } });
                },
                onOwn: () => {
                  const h = matchup.sides.find((x) => x.home) ?? matchup.sides[1];
                  if (!h) return openOwn();
                  onOpenChange(false);
                  openSports({ kind: "start", target: { kind: "team", league: sport.league, team: h.id, teamName: marks.get(h.id)?.short ?? h.name, when: { kind: "games", games: [matchup.id!] }, screen: "own" } });
                },
                league: sport.league,
                homeShort,
                games: upcoming,
                chosen: matchup,
                onPick: setMatchId,
                onMake: (d, title) => push({ k: "make", d, title }),
                onTeamGame: (baseId, pickFrom = null) => teamGame?.(baseId, pickFrom),
              }
            : null
        }
      />
    );
  } else if (level.k === "make" && sport && matchup?.id) {
    // B5: a matchup's square (b-player): its setup on the shared parts, its Start bar in the foot.
    const depth = levels.length - 1;
    title = level.title;
    subtitle = matchWords(matchup, marks);
    backTo = { label: "Back to Start a game", onClick: back };
    body = (
      <MakeSetup
        key={matchup.id}
        league={sport.league}
        event={matchup.id}
        d={level.d}
        setD={(d) => setDraftAt(depth, d)}
        input={input}
        onPlayer={() => push({ k: "makeplayer" })}
        foot={footEl}
        tells={tellsLine(input, null)}
        onMade={(r) => {
          onOpenChange(false);
          nav.push(paths.gamePage(r.seasonId, r.leagueId));
        }}
      />
    );
    foot = <div ref={setFootEl} data-make-foot />;
  } else if (level.k === "makeplayer" && sport && matchup?.id) {
    const depth = levels.length - 2;
    const under = levels[depth];
    title = "Choose a player";
    subtitle = matchWords(matchup, marks);
    backTo = { label: "Back", onClick: back };
    body =
      under?.k === "make" ? (
        <MakePlayers
          key={matchup.id}
          league={sport.league}
          event={matchup.id}
          d={under.d}
          onPick={(id) => {
            setDraftAt(depth, { ...under.d, of: id, line: null });
            back();
          }}
        />
      ) : null;
  } else if (level.k === "every") {
    title = "Every kind of game";
    subtitle = `${input.label} · ${everyCount({ bases, state: (id) => verdicts.get(id)?.state as GameState | undefined })} games`;
    backTo = { label: "Back to Start a game", onClick: back };
    body = (
      <EveryBody
        gm={gm}
        input={input}
        sport={sport}
        bases={bases}
        verdicts={verdicts}
        story={flavorKind === "series" || flavorKind === "talk"}
        q={everyQ}
        setQ={setEveryQ}
        opened={everyOpened}
        setOpened={setEveryOpened}
        onHow={openHow}
        teamGame={teamGame && homeShort ? { short: homeShort, open: (id) => teamGame(id) } : null}
        onBase={(b, o) => {
          const v = verdicts.get(b.id);
          if (teamGame && sport?.away.has(b.id)) return teamGame(b.id);
          // Too small a couch, with computer players to make up the count (round e2r): the setup opens with them seated.
          if (v && v.state === "small" && o?.bots) return openBase(b, undefined, undefined, "base", undefined, { n: o.bots, level: "normal" });
          if (v && v.state !== "plays") return toast.quiet(`${say(b.name, input.nouns, true)}: ${v.why ?? "Coming"}`);
          const ready = sport?.specs.get(b.id);
          if (ready) return openBase(b, ready, (ready.span as Span | undefined) ?? undefined);
          openBase(b);
        }}
        onSay={(words) => {
          setTyped(words.trim());
          back();
          requestAnimationFrame(() => sayRef.current?.focus({ preventScroll: true }));
        }}
        onSurprise={() => {
          const plays = bases.filter((b) => verdicts.get(b.id)?.state === "plays");
          const b = plays[Math.floor(Math.random() * plays.length)];
          const ready = b ? sport?.specs.get(b.id) : null;
          if (b && ready) openBase(b, ready, (ready.span as Span | undefined) ?? undefined);
          else if (b) openBase(b);
        }}
      />
    );
  } else if (game && level.k === "base") {
    // The setup (B2): the game's name over where it runs, as the sheet's header says where you are; Back to the sheet.
    title = say(game.name, input.nouns, true);
    subtitle = `${input.label} · ${sportSay(input, stretchLine(game.span, input))}`;
    backTo = { label: "Back to Start a game", onClick: back };
    ({ body, foot } = gameScreen(game, null, null, null, true));
  } else if (game && level.k === "change") {
    const row = level.row;
    // A computer player is a player: the changes that need 2 or more of you count it (pg.bots).
    const states = gm.changeStates(game.spec, row, { ...pg, bots: game.bots?.n ?? 0 });
    const playName = gm.playRow(game.spec).name;
    const qGame = gm.kindOf(game.spec) === "questions";
    title = ROW_TITLE[row] ?? (row === "play" ? (gm.kindOf(game.spec) === "draft" ? "How you get them" : qGame ? "Ways to ask" : playName) : gm.ROWS.find((r) => r.id === row)?.name ?? row);
    // How you get them says what the draft is shared among (d-draftway): who's still in, and how many of you.
    const seats = input.couch.members + (game.bots?.n ?? 0);
    subtitle = row === "play" && gm.kindOf(game.spec) === "draft" && pg.pool ? `${say(game.name, input.nouns, true)} · ${pg.pool} still in, ${seats} of you` : `${say(game.name, input.nouns, true)} · ${input.label}`;
    backTo = { label: `Back to ${game.name}`, onClick: back };
    // A game of questions' own row: its ways to ask (its questions are on the setup itself, and Add a question is its own level).
    const shown = row === "play" && qGame ? states.filter((c) => c.id !== "addq" && !c.sheet) : states;
    const scoredByMoments = row === "scoring" && OWN_MOMENTS && !input.sport && !!input.couch.id && (gm.expand(game.spec).score as { by?: string } | undefined)?.by === "moments" && !Array.isArray(game.spec.stages);
    body = (
      <>
        <ChangeBody
          row={row}
          states={shown}
          exclusive={EXCLUSIVE.has(row)}
          focus={level.focus}
          gm={gm}
          game={game}
          pg={pg}
          nouns={input.nouns}
          stage={{ at: picCtx.stageAt, name: picCtx.stageName }}
          onSpec={(s) => change(row, s)}
          onFocus={(id) => setLevels((ls) => [...ls.slice(0, -1), { k: "change", row, focus: id }])}
          onSheet={(sheet) => sheet === "question" && push({ k: "addq" })}
          onSay={setSaid}
          onBots={(b) => {
            // More seats, smaller limits: the game fitted to them, said with Undo (round 24c).
            const fit = gm.fitToLimits(game.spec, { ...pg, bots: b?.n ?? 0 });
            setGame({ ...game, bots: b, spec: fit.spec });
            if (fit.fitted.length) toast(fit.fitted.map((f) => f.said).join("; "), { undo: () => setGame(game) });
          }}
        />
        {row === "scoring" && <LeftOut moments={gm.leftOut(game.spec, pg)} own={scoredByMoments} />}
        {scoredByMoments && <OwnMomentsPart flavor={flavor} moments={game.own} alone={aloneIn(game, input)} onChange={(own) => setGame({ ...game, own })} />}
      </>
    );
    // The level's foot is the game's Start bar (the mock's setup()): its summary leads with the game, so a value the picture doesn't
    // draw is said there as it changes (round 24c: "said in the summary over Start").
    const gfoot = gameScreen(game).foot;
    foot = <StartBar {...gfoot.props} summary={`${say(game.name, input.nouns, true)}: ${levelSummaryOf(game, row)}`} />;
  } else if (game && level.k === "question") {
    // One of a sheet's questions (d-qtwists ›): its sentence and rows, who settles it; Remove with Undo.
    const list = (Array.isArray(game.spec.ask) ? game.spec.ask : []) as Record<string, unknown>[];
    const q = list[level.i];
    title = `Question ${level.i + 1}`;
    subtitle = `${q ? `${kindOfQuestion(q).word} · ` : ""}${say(game.name, input.nouns, true)}, ${list.length} questions`;
    backTo = { label: `Back to ${game.name}`, onClick: back };
    const i = level.i;
    body = q ? (
      <div className="flex flex-col">
        <QuestionSetup
          gm={gm}
          spec={game.spec}
          index={i}
          input={input}
          stats={stats}
          episodes={spanEpisodes(game.span, input)}
          alone={aloneIn(game, input)}
          onSpec={(sp) => change("play", sp)}
          onOwnWhat={(w) => setGame(ownWhatGame(gm, game, i, w, pg))}
          onAsk={(m) => setGame(askedAgain(gm, game, i, pg, m))}
        />
        {!addsUp(q) && <Group data="question-more" className="mt-[22px]">
          <Row control data="worth" label="Worth" sub="Points for a right answer" value={<Stepper data="q-worth" label="Worth" value={Number(q.points ?? 0)} min={0} max={10} unit={Number(q.points) === 1 ? "point" : "points"} onSet={(v) => change("play", gm.setQuestion(game.spec, i, "points", Math.round(v), pg))} />} />
        </Group>}
        {list.length > 1 && (
          <button
            type="button"
            data-setup-remove-q
            onClick={() => {
              const was = game;
              change("play", { ...game.spec, ask: list.filter((_, j) => j !== i) } as Spec);
              back();
              toast(`Taken off: ${say(String(q.ask ?? ""), input.nouns, true)}`, { undo: () => setGame(was) });
            }}
            className="mt-4 h-11 self-start text-body-small font-semibold text-muted-foreground underline decoration-1 underline-offset-[3px]"
          >
            Take this question off
          </button>
        )}
      </div>
    ) : null;
    foot = (
      <button type="button" data-gallery-done onClick={back} className="nd-press flex h-[52px] w-full items-center justify-center rounded-[12px] text-body font-bold outline-[1.5px] -outline-offset-[1.5px] outline-edge">
        Done
      </button>
    );
  } else if (game && level.k === "addq") {
    const n = Array.isArray(game.spec.ask) ? game.spec.ask.length : 0;
    title = "Add a question";
    subtitle = `${say(game.name, input.nouns, true)} · ${n} ${n === 1 ? "question" : "questions"} so far`;
    backTo = { label: `Back to ${game.name}`, onClick: back };
    body = (
      <AddQuestionBody
        gm={gm}
        input={input}
        people={faces}
        onOwn={(words) => {
          setOwnDraft(ownDraftOf(words, input));
          swap({ k: "ownq", mode: "add" });
        }}
        onKind={addKind}
      />
    );
  } else if (game && level.k === "ownq") {
    // Your own question (a-own): the words, answered with, who settles it said before Start (decisions 4, 25 to 27).
    const r = gm.ownQuestion(ownDraft.words, ownOptions(ownDraft), pg);
    const why = ownDraft.words.trim().length < 3 ? "Say your question first" : ownDraft.by === "research" && !ownDraft.moment ? "Say what it's about" : r.why;
    const ownBody = <OwnQuestionBody draft={ownDraft} setDraft={setOwnDraft} input={input} alone={aloneIn(game, input)} why={r.question || !ownDraft.moment ? null : why} />;
    title = "Your own question";
    if (level.mode === "new") {
      subtitle = `${input.label} · ${sportSay(input, stretchLine(game.span, input))}`;
      backTo = { label: "Back to Start a game", onClick: back };
      const g2: Game = r.question ? { ...game, spec: { ...game.spec, ask: [r.question] } as Spec, name: ownName(ownDraft.words) } : game;
      ({ body, foot } = gameScreen(g2, null, ownBody, r.question ? null : why));
    } else {
      subtitle = `${say(game.name, input.nouns, true)} · ${input.label}`;
      backTo = { label: `Back to ${game.name}`, onClick: back };
      body = ownBody;
      foot = (
        <button
          type="button"
          data-setup-own-add
          disabled={!r.question}
          onClick={() => {
            const a = gm.addOwnQuestion(game.spec, ownDraft.words, ownOptions(ownDraft), pg);
            if (a.index < 0) return toast.quiet(a.why ?? "Couldn't add it");
            const was = game;
            if (a.added) {
              change("play", a.spec);
              toast(`Added: ${say(String(a.question?.ask ?? ""), input.nouns, true)}`, { undo: () => setGame(was) });
            } else toast.quiet("You've asked that one already");
            back();
          }}
          className="nd-press flex h-[52px] w-full items-center justify-center rounded-[12px] text-body font-bold outline-[1.5px] -outline-offset-[1.5px] outline-foreground disabled:text-muted-foreground disabled:outline-edge"
        >
          {r.question ? "Add it" : why}
        </button>
      );
    }
  } else if (game && level.k === "ask") {
    title = "Ask the couch first";
    subtitle = `${say(game.name, input.nouns, true)} · ${input.couch.name}`;
    backTo = { label: `Back to ${game.name}`, onClick: back };
    const line = stretchLine(game.span, input);
    body = <AskBody gm={gm} input={input} game={game} line={line} />;
    foot = (
      <button
        type="button"
        data-gallery-post
        onClick={() => {
          setGame({ ...game, asked: true });
          back();
        }}
        className="nd-press flex h-[52px] w-full items-center justify-center rounded-[3px] text-body font-bold outline-1 -outline-offset-1 outline-input"
      >
        Post it to the couch
      </button>
    );
  } else if (level.k === "describe") {
    // D4: an answer with a game leads into that game's own screen under it (every setting a tap from its control, Try it), with
    // its Start bar; until then, Describe alone.
    const shown = answer && game && game.answerKey === answer.key ? game : null;
    const screen = shown ? gameScreen(shown, answer!.said) : null;
    title = shown ? "From your words" : "Describe your game";
    subtitle = shown ? `${input.label} · ${sportSay(input, stretchLine(shown.span, input))}` : whereLine(input);
    backTo = { label: "Back to Start a game", onClick: back };
    body = (
      <>
        <DescribeBody
          input={input}
          words={typed}
          bases={bases.filter((b) => verdicts.get(b.id)?.state === "plays")}
          onBase={(b) => openBase(b)}
          onGame={setAnswer}
          onAdded={() => qc.invalidateQueries({ queryKey: ["new-design", "start-wizard", input.seasonId] })}
          icon={sport ? sportIcon : undefined}
        />
        {shown && <LeftOpen gm={gm} game={shown} pg={pg} said={answer!.parts} nouns={input.nouns} onSpec={(row, s) => change(row, s)} />}
        {screen && (
          <div data-describe-game className="mt-7">
            {screen.body}
          </div>
        )}
      </>
    );
    foot = screen?.foot ?? null;
  } else if (level.k === "community") {
    title = "Community and saved games";
    subtitle = whereLine(input);
    backTo = { label: "Back to Start a game", onClick: back };
    body = <CommunityList input={input} community={community} saved={savedList} savedKeys={savedKeys} onGame={(i) => push({ k: "cgame", i })} onSaved={openSaved} />;
  } else if (level.k === "cgame") {
    const c = community[level.i];
    title = c?.name ?? "A community game";
    subtitle = `Made for ${input.label}`;
    backTo = { label: levels.length > 2 && levels[levels.length - 2].k === "community" ? "Back to Community and saved" : "Back to Start a game", onClick: back };
    body = c ? (
      <CommunityGame
        gm={gm}
        input={input}
        c={c}
        saved={!!c.base && savedKeys.has(keyOf(c.base.id, c.spec))}
        onChange={() => c.base && openBase(c.base, c.spec, c.spec.span as Span, "community", c.name)}
        onTry={
          TRY_IT && previewsOpen
            ? () => {
                if (!c.base) return;
                tryIt({ base: c.base, spec: c.spec, name: c.name });
              }
            : null
        }
      />
    ) : null;
    if (c?.base) {
      const base = c.base;
      const cspan = c.spec.span as Span;
      const clock = lockOf(c.spec, cspan, input, null);
      const cfirst = input.listed.find((e) => typeof cspan?.from === "number" && e.number === cspan.from);
      const open = (pace: Pace | null, then: Level["k"] | null) => {
        openBase(base, c.spec, cspan, "community", c.name);
        if (pace) setGame((g) => (g ? { ...g, pace } : g));
        if (then) push({ k: then } as Level);
      };
      foot = (
        <StartBar
          line={lockLineOf(input, clock.value, c.spec, cfirst ? ` · first move by ${lockWords(cfirst.airAt)}` : "")}
          warn={clock.costs && !clock.phased ? { text: `${clock.costs.name} is ${clock.costs.behind} behind ·`, fix: { label: PLAIN_LOCK.own.title, onClick: () => open("own", null) } } : null}
          label="Start your own copy"
          tells={tellsLine(input, null)}
          asked={null}
          disabled={cantStart(c.spec)}
          busy={busy}
          save={{ on: savedKeys.has(keyOf(base.id, c.spec)), onToggle: () => toggleSave({ base, spec: c.spec, span: cspan, name: c.name, from: "community" }) }}
          onStart={() => ((g) => (g ? begin(g) : undefined))(gameFor(base, c.spec, cspan, "community", c.name))}
          onAsk={ASK_FIRST ? () => open(null, "ask") : null}
        />
      );
    }
  } else if (game && level.k === "rules") {
    title = "Every rule";
    subtitle = `${say(game.name, input.nouns, true)} · ${input.label}`;
    backTo = { label: `Back to ${game.name}`, onClick: back };
    const v = gm.check(game.spec, { ...pg, bots: game.bots?.n ?? 0 });
    body = (
      <div data-gallery-rules className="flex flex-col gap-3 pb-2 text-row leading-snug">
        <p className="text-body font-semibold">{game.name}, in the engine&rsquo;s own words.</p>
        {v.sentence && <p>{v.sentence}</p>}
        {(v.rules ?? []).map((r, i) => (
          <p key={i} className="border-t border-border pt-3 text-muted-foreground">
            {r}
          </p>
        ))}
        {/* A long stat table, laid out (the engine's sentence and rules only count it). */}
        {(() => {
          const table = (v as unknown as { table?: HowItem["table"] }).table;
          return table && table.length ? (
            <div className="border-t border-border pt-3">
              <StatTable rows={table} />
            </div>
          ) : null;
        })()}
      </div>
    );
  } else if (game && level.k === "done") {
    title = "Ready to start";
    subtitle = `${say(game.name, input.nouns, true)} · ${input.label}`;
    backTo = { label: `Back to ${game.name}`, onClick: back };
    body = <DoneBody gm={gm} input={input} game={game} onWait={() => setGame({ ...game, pace: "own" })} onAsk={ASK_FIRST ? () => push({ k: "ask" }) : null} />;
    const dlock0 = lockOf(game.spec, game.span, input, game.pace);
    const dlock = dlock0.value === "strict" ? lockOf(game.spec, game.span, input, "live") : dlock0;
    const dfirst = input.listed.find((e) => typeof game.span.from === "number" && e.number === game.span.from);
    foot = (
      <StartBar
        line={lockLineOf(input, dlock.value, game.spec, dfirst ? ` · first move by ${lockWords(dfirst.airAt)}` : "")}
        warn={null}
        label={`Start ${say(game.name, input.nouns, true)}`}
        tells={tellsLine(input, game.bots && !gm.botsFit(game.spec) ? game.bots : null, game.spec)}
        asked={null}
        disabled={cantStart(game.spec, game.bots?.n ?? 0)}
        busy={busy}
        save={{ on: savedKeys.has(keyOf(game.base.id, game.spec)), onToggle: () => toggleSave(game) }}
        onStart={() => begin(game)}
        onAsk={null}
      />
    );
  }

  // The tour's practice: its strip on every view, and Start's finish in place of the game.
  if (start.practice && practiced) {
    title = "That's how a game starts";
    subtitle = "Practice run";
    backTo = undefined;
    foot = null;
    body = <PracticeFinish line={`${practiced} for ${input.label} isn't saved: this was just to show you how.`} onDone={() => onOpenChange(false)} />;
  } else if (start.practice) {
    // One path on the game's screen (the old practice's, the user's 2026-11-01 asks): another tap there shakes Start instead.
    body = (
      <div onClickCapture={level.k === "base" ? keepToPath({ on: "[data-gallery-start]", next: () => document.querySelector("[role=dialog][data-open] [data-gallery-start]"), word: "Practice: just tap Start" }) : undefined}>
        <PracticeStrip />
        {body}
      </div>
    );
  }

  // The practice, left a moment: down to Start, then it shakes (the user, 2026-11-01: "scroll down then shake Start it").
  useNudge(!!start.practice && !practiced && level.k === "base", "[data-gallery-start]", "[data-gallery]");
  // Development only: the game on screen, for wizard-coverage.js (it drives the sheet to each value and reads what landed).
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __START_GAME__?: unknown }).__START_GAME__ = game ? { base: game.base.id, spec: game.spec, level: level.k } : { level: level.k };
  }, [game, level.k]);
  useEffect(() => {
    if (said) {
      toast.quiet(said);
      const t = setTimeout(() => setSaid(null), 50);
      return () => clearTimeout(t);
    }
  }, [said]);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title={title} subtitle={subtitle} back={backTo} foot={foot}>
        <div ref={scroller} data-gallery={level.k} data-gallery-base-open={game?.base.id} className="min-h-[58dvh] pb-2">
          <PicProvider value={picCtx}>{body}</PicProvider>
          {/* Dev only: the game as the sheet holds it, for e2e-create.js to check each tap against the move it replays (PLAN-e2e-games E2). */}
          {process.env.NODE_ENV !== "production" && game && <output hidden data-e2e-game={JSON.stringify({ base: game.base.id, spec: game.spec, span: game.span, pace: game.pace ?? null, bots: game.bots ?? null })} />}
        </div>
      </Sheet>
      <Sheet open={open && !!again} onOpenChange={(on) => !on && setAgain(null)} title="Watch it again?">
        <div data-again-ask className="flex flex-col gap-2.5">
          <p className="text-body leading-snug">
            You&rsquo;ve seen all of {input.label}. A game here starts again from {epOf(input, input.from, "long")}, and your place goes back there too: the results wait until you get to them.
          </p>
          <Btn
            tone="must"
            wide
            className="mt-1.5"
            data-again-yes
            onClick={() => {
              // The tap that asked may land here a second time.
              if (secondTap()) return;
              const go = again?.go;
              setAgain(null);
              agreed.current = true;
              go?.();
            }}
          >
            Watch it again
          </Btn>
          <Btn wide data-again-no onClick={() => setAgain(null)}>
            Leave it
          </Btn>
        </div>
      </Sheet>
      {how && open && <HowItPlays items={how.items} index={how.at} onIndex={(at) => setHow({ ...how, at })} onClose={() => setHow(null)} people={how.people} group={how.group} />}
    </>
  );
}

/** A length on a row: quiet for the season, loud for anything shorter (as on the squares). */
function LenBadge({ text }: { text: string }) {
  return usualLen(text) ? null : <span className="type-caption flex-none rounded-[2px] px-1.5 py-[2px] text-[12px] tracking-[0.05em] outline-1 -outline-offset-1 outline-foreground">{text}</span>;
}

function CommunityRow({ c, saved = false, onOpen }: { c: Community; saved?: boolean; onOpen: () => void }) {
  return (
    <button type="button" data-gallery-community-row={c.i} onClick={onOpen} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first-of-type:border-t-0">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-card">
        <Pictogram id={c.base?.id ?? "sheet"} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="flex items-center gap-2 text-row font-semibold">
          <span className="truncate">{c.name}</span>
          <LenBadge text={c.badge} />
        </b>
        <small className="block truncate text-detail text-muted-foreground">
          {c.base?.name ?? "A game"} · Made by us{saved ? <> · <Heart className="inline size-3 -translate-y-px" fill="currentColor" aria-label="saved" /></> : null}
        </small>
      </span>
    </button>
  );
}

/** One of your saved games: its name, its length here, what it is (the engine's short line, its dates left out); dashed with our
 *  check's reason when it can't play on this season. */
function SavedRowView({ r, input, onOpen }: { r: SavedRow; input: Input; onOpen: () => void }) {
  const off = !!r.why;
  const when = r.s.on !== input.label ? `saved on ${r.s.on}` : `saved ${new Date(r.s.savedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  return (
    <button type="button" data-gallery-saved-row={r.s.base} data-off={off ? "" : undefined} onClick={onOpen} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first-of-type:border-t-0">
      <span className={`grid size-10 flex-none place-items-center rounded-[3px] ${off ? "border border-dashed border-edge text-muted-foreground" : "bg-card"}`}>
        <Pictogram id={r.base?.id ?? "sheet"} className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <b className={`flex items-center gap-2 text-row font-semibold ${off ? "text-muted-foreground" : ""}`}>
          <span className="truncate">{say(r.s.name, input.nouns, true)}</span>
          {!off && <LenBadge text={r.badge} />}
        </b>
        <small className="block truncate text-detail text-muted-foreground">{off ? `Not on ${input.label}: ${shortWhy(r.why ?? "")}` : `${r.line ? `${r.line} · ` : ""}${when}`}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- a base's screen ----------

/** The gallery pass (gallery-pass-shape.md G3): a tile's own way first, then its options; a tap swaps the game for that recipe. */
interface Ways {
  id: string;
  /** Null where the tile's own game can't play here: its options alone. */
  tile: Base | null;
  folds: { base: Base; as: string }[];
  onWay: (b: Base) => void;
}

/** Its other ways, shut to how many: open, each with its drawing and what it asks of you. */
function WaysToPlay({ ways, chosen, nouns }: { ways: Ways; chosen: string; nouns: Input["nouns"] }) {
  const all = [...(ways.tile ? [{ base: ways.tile, as: say(ways.tile.name, nouns, true) }] : []), ...ways.folds];
  const [open, setOpen] = useState(false);
  if (all.length < 2) return null;
  const others = all.filter((w) => w.base.id !== chosen);
  return (
    <Group data="ways">
      <Row data="ways" mark={<Pictogram id={chosen} className="size-5" />} label="Other ways to play it" value={String(others.length)} open={open} onClick={() => setOpen(!open)} />
      {open && (
        <div role="radiogroup" aria-label="Ways to play it" data-gallery-ways={ways.id} className="animate-in fade-in slide-in-from-top-1.5 duration-200 motion-reduce:animate-none [&>*+*]:border-t [&>*+*]:border-border/70">
          {all.map((w) => {
            const on = w.base.id === chosen;
            return (
              <button key={w.base.id} type="button" role="radio" aria-checked={on} data-gallery-way={w.base.id} onClick={() => !on && ways.onWay(w.base)} className={`nd-press flex min-h-14 w-full items-center gap-3 px-3.5 py-1.5 text-left ${FOCUS} ${on ? "chosen" : ""}`}>
                <Pictogram id={w.base.id} className={`size-8 flex-none ${on ? "" : "opacity-70"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-medium leading-snug">{w.as}</span>
                  <span className="mt-px block text-detail leading-snug text-muted-foreground">{say(w.base.plain, nouns, true)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </Group>
  );
}

/** What's inside a setting, as you'd say it (the catalog's names are the setting's own pages'). */
const INSIDE: Record<string, string> = {
  pool: "who you can pick from",
  pickmeans: "what a pick is",
  repeat: "picking somebody twice",
  replacements: "when one goes home",
  cap: "prices",
  market: "buying and selling",
  spread: "one from each group",
  slots: "a pair",
  card: "a new card each time",
  addq: "another question",
};
const upFirst = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** "two halves, two games at once": all of them, where one line at 390 holds them (`room` letters), else nothing ("and 3 more" told nobody anything:
 *  the chevron says there's more). */
function listed(names: string[], room = 38): string | null {
  const all = names.map((n) => (/^[A-Z][a-z ]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n)).join(", ");
  return all && all.length <= room ? all : null;
}

/** The setup's settings, in four panels (docs/design-round/look-couch-spec.md): what you do, how it's won, when, who's in it. */
const SETTING_ICONS: Record<string, LucideIcon> = {
  play: Hand,
  twists: Sparkles,
  waivers: ArrowLeftRight,
  compete: Trophy,
  scoring: Star,
  worth: Hash,
  bets: Coins,
  length: CalendarRange,
  pace: Timer,
  season: Layers,
  room: CalendarClock,
  lock: Lock,
  who: Users,
  join: UserPlus,
  more: Ban,
};
const iconOf = (id: string) => {
  const Icon = SETTING_ICONS[id] ?? SlidersHorizontal;
  return <Icon className="size-[18px]" />;
};

function BaseBody(p: {
  gm: GM;
  input: Input;
  game: Game;
  setGame: (g: Game) => void;
  lock: ReturnType<typeof lockOf>;
  /** `focus`: the change in it to open on. */
  onRow: (row: string, focus?: string) => void;
  onPopular: (id: string, row: string) => void;
  onUndo: (row: string) => void;
  onPreview: () => void;
  onRules: () => void;
  onQuestion: (i: number) => void;
  onAddQuestion: () => void;
  sport: SportView | null;
  o: WizardOptions;
  start: StartCtx;
  stats: CastStats | null | undefined;
  /** D4: the words of theirs this game came from (Describe's answer), said in its sentence or over its parts. */
  said?: string | null;
  /** Your own question's screen (a-own): its own part in place of the game's, and no Make it. */
  top?: ReactNode;
  /** The game in a sentence or two, over its settings; without it, it's over Start. */
  summary?: string | null;
  /** A sport's teams' marks (B5: a week's pick'em lists its games). */
  marks?: Map<string, Mark>;
  /** The gallery pass (G3): the tile's own way and its folded options, a tap each. */
  ways?: Ways | null;
}) {
  const { gm, input, game, lock } = p;
  const pg = input.pg;
  const lengths0 = useMemo(() => lengthsOf(game.spec, input, gm), [game.spec, input, gm]);
  // A sport's run is its games: "Every game left" (a series is not a season).
  const lengths = input.sport ? lengths0.map((l) => ({ ...l, label: l.label.replace(/^The rest of the season$/, "Every game left") })) : lengths0;
  const lid = lengthId(game.span, input);
  const strip0 = stripOf(input, game.span);
  // A sport's strip says its own episodes (a team's games, a slate's weeks: BACKLOG 383), not "Ep": its last game, Game 7.
  const unit = `${input.ep.charAt(0).toUpperCase()}${input.ep.slice(1)} `;
  const strip = input.sport ? { ...strip0, cells: strip0.cells.map((c) => (c.key === "finale" ? { ...c, top: "Last", under: c.under.replace(/^Ep /, unit) } : { ...c, under: c.under.replace(/^Ep /, unit).replace(/^aired$/, "played") })) } : strip0;
  // BACKLOG 383: a week under way, and a game whose picks lock game by game, can start on the rest of it (its begun games locked).
  // This week's tile opens on it, as Pick'em's tile starts there (345): preset once, then the card is the person's to take back.
  const restOf = !!p.o.underway && !p.o.onAir && !input.ownPace && locksByGame(game.spec);
  const presetRest = useRef(false);
  const { length: askedLength, late, setLate } = p.start;
  useEffect(() => {
    if (presetRest.current || !restOf || askedLength !== "next") return;
    presetRest.current = true;
    if (!late) setLate(true);
  }, [restOf, askedLength, late, setLate]);
  // Whose players (step 2.8's design round): a sport's game that picks players says whose.
  const whose = p.sport && picksPlayers(game.spec) ? whoseOf(p.o, game.span) : null;
  // Round e3x: made your way (your-way.tsx): Your own scoring's list is the person's choice, kept while the sheet is open.
  const [ownPoints, setOwnPoints] = useState(false);
  // Its changes kept under their own key (never marking How you get them as changed: they aren't its).
  const setYourWay = (s: Spec) => p.setGame({ ...game, spec: s, before: "yourWay" in game.before ? game.before : { ...game.before, yourWay: game.spec } });
  const league = p.sport?.league ?? null;
  const poolOf = (p.o.wizard?.page.ctx as { poolOf?: { team: string | null; position: string | null }[] } | undefined)?.poolOf ?? null;
  // Try it is offered only when the desk opens previews to you, with how many you have left this week under it (the flow spec's §1).
  const allowance = usePreviewAllowance();
  const kind = gm.kindOf(game.spec);
  const play = gm.playRow(game.spec);
  const later = input.stages.find((s, i) => i > 0 && !(s.at != null && s.at <= input.from));
  // Every change of every row as the game stands: how each is set, and what else it could be. Read once a game, not on every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const states = useMemo(() => Object.fromEntries(ALL_ROWS.map((r) => [r, gm.changeStates(game.spec, r, { ...pg, bots: game.bots?.n ?? 0 }).flatMap((x) => asOffered(x, pg) ?? [])])) as Record<string, ChangeState[]>, [game.spec, pg, game.bots?.n]);
  const rowLine = (row: string) => (states[row] ?? []).filter((x) => x.on).map((x) => x.name).join(" · ").replace(/ · Default\b|\bDefault · /, "").replace(/(?<!One game)^One game · /, "").replace("A new draft at a stage", later ? `A new draft at ${later.start}` : "A new draft at a stage");
  // A length's card says what its title doesn't: one episode's day, else where it runs from and to.
  const lengthLine = (l: (typeof lengths)[number]) => {
    if (l.id === "regular" && typeof l.span.to === "number") return `Through ${epOf(input, l.span.to, "long")}`;
    if (l.id === "final") return "Playoffs included";
    if (l.id === "next") {
      const e = input.listed.find((x) => x.number === input.from);
      const day = e ? shortDate(e.airAt) : null;
      return `One ${input.ep}${day ? ` · ${day}` : ""}`;
    }
    const f = l.span.from;
    const t = l.span.to === null ? input.total : l.span.to;
    const n = typeof f === "number" && typeof t === "number" && t >= f ? t - f + 1 : null;
    return n ? `${n} ${n === 1 ? input.ep : input.eps}` : sportSay(input, stretchLine(l.span, input));
  };
  const ownTeams = ownTeamsOf(game.spec);
  const setLength = (id: string) => {
    const l = lengths.find((x) => x.id === id);
    if (!l) return;
    // A shorter game fits its lives and its knockouts' cut to the episodes it has left (decision 34), said with Undo.
    const fit = gm.fitToLimits(withSpan(game.spec, l.span), pgB);
    p.setGame({ ...game, span: l.span, spec: fit.spec });
    if (fit.fitted.length) toast(fit.fitted.map((f) => f.said).join("; "), { undo: () => p.setGame(game) });
  };
  // A rule's value in the engine's own words: Your team reads what it is ("Draft 5, start 3"), not the names of its changes;
  // Scoring reads the show's points until something changes them.
  const shortParts = (gm.check(game.spec, { ...pg, bots: game.bots?.n ?? 0 }).short?.line ?? "").split(" · ").filter((x) => x && !/^(from |episode|episodes|just |the rest|till |through |rest of|all season|the season|game \d|games \d|week|this week|tonight|every game|the series)/i.test(x));
  const withBots = game.bots && !gm.botsFit(game.spec) ? game.bots : null;
  const valueOf = (r: string) => {
    if (r === "who") return `${(rowLine(r) || defaultLine(r)).replace(/^The couch\b/, "Everybody here")}${withBots ? ` · ${botsWords(withBots)}` : ""}`;
    if (r === "play") return game.spec.get?.by === "draft" ? draftLine(game.spec, input.nouns.person).split(" · ")[0] : (shortParts[0] ?? (rowLine(r) || defaultLine(r))).replace(/^Pick (\d+) to stay in$/, (_, n: string) => `${n} who ${n === "1" ? "stays" : "stay"}`);
    if (r === "scoring") {
      const out = gm.leftOut(game.spec, pg).length;
      const said = rowLine(r).split(" · ").filter((x) => x && !/^(What scores|Default|Only some moments.*)$/.test(x)).join(" · ");
      const moments = input.sport || (gm.expand(game.spec).score as { by?: string } | undefined)?.by !== "moments" ? null : momentsLine(gm, game.spec, pg);
      const some = ((x) => x?.only !== undefined || x?.hits !== undefined)(gm.expand(game.spec).score as { only?: unknown; hits?: unknown } | undefined);
      if (moments) return `${some ? "" : "Fantasy points · "}${said ? `${moments} · ${said}` : moments}`;
      const counts = countsOf(input.league, (game.spec.score as { points?: Record<string, number> } | undefined)?.points);
      return said || (counts ? countsSaid(counts) : input.sport ? "Standard points" : out ? `${POINTS_NAMES.show}, ${out} left out` : POINTS_NAMES.show);
    }
    // Round e3x: a sport's one-stat game wins by that stat ("Most touchdowns"), as its sentence says, never "Most points" beside it.
    const stat = r === "compete" && p.sport ? statGameOf(sportOf(p.sport.league), (game.spec.score as { points?: Record<string, number> } | undefined)?.points) : null;
    if (stat) return (rowLine(r) || defaultLine(r)).replace(/^Most points\b/, stat.most.replace(/ wins$/, ""));
    return rowLine(r) || defaultLine(r);
  };
  // Each row's value read once per game (rowLine checks every change of its row: not again on every render; the review, B1).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const values = useMemo(() => Object.fromEntries(ALL_ROWS.map((r) => [r, valueOf(r)])), [game.spec, pg, input.sport, withBots?.n, withBots?.level]);
  const rowName = (r: string) => (r === "season" ? ROW_TITLE.season : r === "play" ? (kind === "draft" ? "How you get them" : play.name) : r === "compete" ? "How you win" : gm.ROWS.find((x) => x.id === r)?.name ?? r);
  const asks = (Array.isArray(game.spec.ask) ? game.spec.ask : []) as Record<string, unknown>[];
  const bank = !!(game.spec.score as { bank?: unknown } | undefined)?.bank;
  // B3: the couch's limits count its computer players; a game's own parts read and write through them.
  const pgB = { ...pg, bots: game.bots?.n ?? 0 };
  const setPlay = (s: Spec) => p.setGame({ ...game, spec: s, before: "play" in game.before ? game.before : { ...game.before, play: game.spec } });
  const playStates = kind === "draft" || kind === "pick" ? states.play : [];
  const capPart = playStates.find((c) => c.id === "cap" && c.on) ?? null;
  // Secret Traitors make the game what it is (d-traitors): drawn on the setup, not only a level down under Twists.
  const traitors = p.top ? null : (states.twists.find((c) => c.id === "traitors" && c.on) ?? null);
  // B5: a sport's own scoring in view (e-stats: points for each stat; e-cats: the stat columns), in place of the Scoring row; a week's
  // pick'em (e-week) in place of its question's sentence.
  const sportScore = (game.spec.score ?? {}) as { by?: string; categories?: unknown };
  const statsPart = !!input.sport && !p.top && sportScore.by === "stats";
  const weekPicks = !!input.sport && !p.top && kind === "questions" && isWeekPicks(game.spec);
  const setScoring = (s: Spec) => p.setGame({ ...game, spec: s, before: "scoring" in game.before ? game.before : { ...game.before, scoring: game.spec } });
  const setDetails = (s: Spec) => p.setGame({ ...game, spec: s, before: "details" in game.before ? game.before : { ...game.before, details: game.spec } });
  // A setting with something to choose in it is a row in its group; one this game can't have anything of is named at the end, its page still
  // saying why. How it's won and who's playing always say so. (A question's own part, a card, a stage's games are the setup's top.)
  const choosable = (r: string) => states[r].some((x) => (x.on ? x.controls.length > 0 : !x.why && !x.coming));
  const shown = (r: string) => {
    if (r === "play") return !(kind === "questions" || play.headline);
    if (r === "scoring" && statsPart) return false;
    return r === "compete" || r === "who" || choosable(r) || r in game.before;
  };
  const cant = ["scoring", "bets", "twists", "season"].filter((r) => !shown(r) && !(r === "scoring" && (statsPart || !values.scoring)));
  /** What else it could be, or what's inside it, small under its name. */
  const elseOf = (r: string): string | null => {
    const nameOf = (x: ChangeState) => INSIDE[x.id] ?? x.name;
    const could = states[r].filter((x) => !x.on && !x.why && !x.coming && !x.sheet).map(nameOf);
    const inside = EXCLUSIVE.has(r) ? [] : states[r].filter((x) => x.on && x.controls.length && !["size", "draft", "what", "shows"].includes(x.id)).map(nameOf);
    const all = listed([...inside, ...could], inside.length ? 38 : 35);
    return all && upFirst(`${inside.length ? "" : "or "}${all}`);
  };
  /** The details, each its own setting: how it's set is its first control's word. */
  const details = states.details.filter((x) => x.on && x.controls.length);
  const setWord = (x: ChangeState) => {
    const k = x.controls[0];
    return k?.options?.find((o) => String(o[0]) === String(k.value))?.[1]?.replace(/^Anyone on the couch$/, "Anyone here") ?? null;
  };
  const elseWord = (x: ChangeState) => {
    const k = x.controls[0];
    const rest = x.controls.length === 1 ? (k.options ?? []).filter((o) => String(o[0]) !== String(k.value)).map((o) => o[1]) : [];
    const all = listed(rest, 35);
    return rest.length ? all && `Or ${all}` : x.line;
  };
  const [opened, setOpened] = useState<string | null>(null);
  const toggle = (id: string) => setOpened((x) => (x === id ? null : id));
  const lockWord = input.ownPace || lock.value === "own" ? PLAIN_LOCK.own.title : PLAIN_LOCK.live.title;
  const lengthWord = lengths.find((l) => l.id === lid)?.label ?? sportSay(input, stretchLine(game.span, input));
  // A game's one question, its worth in More rules (a-ou-rules: "Worth 2 points a question").
  const one = kind === "questions" && asks.length === 1 ? asks[0] : null;
  // A lineup (starters and a bench, not best ball or every one counting) has starters to hide (schema.js: extras.hideStarters).
  const hideable = kind === "draft" && !!game.spec.count && typeof game.spec.count === "object" && "start" in (game.spec.count as object);
  const hidden = !!(game.spec.extras as { hideStarters?: boolean } | undefined)?.hideStarters;
  const worth = one && !addsUp(one) ? Number(one.points ?? 0) : null;
  // The episodes a question can be asked in (its span), drawn under Asked.
  const spanEps = spanEpisodes(game.span, input);
  // Alone (Just me): your own word stands (decision 27).
  const alone = (game.spec as { extras?: { join?: string } }).extras?.join === "locked" || input.couch.members <= 1;
  const qSetup = (i: number, from: string | null = null) => (
    <QuestionSetup
      gm={gm}
      spec={game.spec}
      index={i}
      input={input}
      stats={p.stats}
      episodes={spanEps}
      alone={alone}
      from={from}
      onSpec={(s) => p.setGame({ ...game, spec: s, before: "play" in game.before ? game.before : { ...game.before, play: game.spec } })}
      onOwnWhat={(w) => p.setGame(ownWhatGame(gm, game, i, w, pg))}
      onAsk={(m) => p.setGame(askedAgain(gm, game, i, pg, m))}
    />
  );
  const settled = asks.map((q) => (q.settle as { by?: string } | undefined)?.by);
  // How long and Pace, a row each opening in place: in view on a setup, under More rules on your own question (a-own).
  // Round e3x: a sport's season of one game (a game's own, made from its tile) has no length to choose: the game is the game.
  const oneGame = !!input.sport && input.total === 1;
  // Round e3x: a sport's draft where everyone counts has nothing to lock after the draft: Pace says what it changes, the results. (So it does for every
  // sport's game: its moves lock at the start at either pace, PLAIN_LOCK's lines.)
  const allCount = !!input.sport && gm.kindOf(game.spec) === "draft" && !!(game.spec.count as { all?: boolean } | undefined)?.all;
  // (A week's picks are each due as their own game starts, a fantasy lineup's players too: its own lock, not the week's.)
  const closes = input.sport ? (game.spec.closes ?? "start") : null;
  const dueAs = oneGame ? `the ${input.ep}` : closes === "game" || (weekPicks && closes === "start") ? "each game" : closes === "daily" ? "each day" : `each ${input.ep}`;
  const lengthPace = (
    <>
        {!oneGame && <Row data="length" mark={iconOf("length")} label="How long" value={lengthWord} open={opened === "length"} onClick={() => toggle("length")} />}
        {!oneGame && opened === "length" && (
          <Opened data="length">
            <section data-gallery-length>
              <Timeline cells={strip.cells} stages={strip.stages} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                {lengths.map((l) => (
                  <OptionCard key={l.id} data={`length-${l.id}`} title={l.label} line={l.ok ? lengthLine(l) : undefined} off={l.ok ? null : shortWhy(l.why ?? "")} chosen={l.id === lid} onPick={() => setLength(l.id)} />
                ))}
              </div>
              <StartsFrom o={p.o} start={p.start} input={input} rest={restOf} />
            </section>
          </Opened>
        )}
        <Row data="pace" mark={iconOf("pace")} label="When you play" sub={lockWord === PLAIN_LOCK.own.title ? (!input.sport ? "Each of you plays as you watch" : oneGame ? "The result waits until you’ve watched" : "Results wait until you’ve watched") : allCount ? "Results as each game ends" : `Moves are due as ${dueAs} ${input.sport ? "starts" : "airs"}`} value={lockWord === PLAIN_LOCK.own.title ? "Your own pace" : "Together"} open={opened === "pace"} onClick={() => toggle("pace")} />
        {opened === "pace" && (
          <Opened data="pace">
            <section data-gallery-lock={lock.value}>
              {input.ownPace && <p className="text-detail leading-snug text-muted-foreground">Every {input.ep} is out: each of you plays one at a time, whenever you watch it.{ownTeams ? " The draft is together first; once it starts, no one new can join." : ""}</p>}
              {!input.ownPace && input.marks.length > 1 && (
                <div data-gallery-couch-marks className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body-small">
                  <span className="text-muted-foreground">Where your couch is:</span>
                  {input.marks.map((m) => {
                    const behind = Math.max(0, input.aired - m.seen);
                    return (
                      <span key={m.userId} className={`inline-flex items-center gap-1.5 ${behind >= 2 ? "font-semibold" : ""}`}>
                        <Avatar id={m.userId} name={m.name} size={22} colour={colourOf(m.userId)} />
                        {m.you ? "you" : m.name} <span className="tabular-nums text-muted-foreground">{behind ? `${behind} behind` : "up to date"}</span>
                      </span>
                    );
                  })}
                </div>
              )}
              {!input.ownPace && (
                <div className="flex flex-col gap-2">
                  {(["own", "live"] as const).map((m) => {
                    const cost = m === "live" ? lockOf(game.spec, game.span, input, "live").costs : null;
                    const phasedOwn = lock.phased && m === "own";
                    return (
                      <OptionCard
                        key={m}
                        data={`lock-${m}`}
                        title={PLAIN_LOCK[m].title}
                        line={PLAIN_LOCK[m].line(input, ownTeams)}
                        note={cost ? `${cost.name} is ${cost.behind} behind: they'd have to catch up or skip a move` : null}
                        off={phasedOwn && Array.isArray(game.spec.stages) ? "A game in stages can't wait for people yet" : null}
                        chosen={(lock.value === "strict" ? "live" : lock.value) === m}
                        onPick={() => p.setGame({ ...game, pace: m })}
                      />
                    );
                  })}
                </div>
              )}
              {lock.costs && lock.phased && (
                <div data-gallery-lock-costs className="mt-2 flex items-center gap-3 rounded-[8px] bg-background px-3 py-2">
                  <p className="min-w-0 flex-1 text-body-small leading-snug">
                    {costWords(lock.value, lock.costs, input)}
                    {Array.isArray(game.spec.stages) ? <span className="block text-detail text-muted-foreground">A game in stages can&rsquo;t wait for people yet.</span> : null}
                  </p>
                  {typeof game.span.from === "object" ? (
                    <button type="button" data-gallery-wait onClick={() => p.setGame({ ...game, span: { from: input.from, to: game.span.to }, spec: withSpan(game.spec, { from: input.from, to: game.span.to }), pace: "own" })} className="nd-press h-11 flex-none rounded-[8px] px-3 text-body-small font-bold outline-1 -outline-offset-1 outline-input">
                      Start from {input.from} instead
                    </button>
                  ) : Array.isArray(game.spec.stages) ? (
                    <button type="button" data-gallery-wait onClick={() => { const og = gm.applyChange(game.spec, "onegame", input.pg); p.setGame({ ...game, spec: withSpan(og, game.span), pace: "own", before: { ...game.before, season: game.before.season ?? game.spec } }); }} className="nd-press h-11 flex-none rounded-[8px] px-3 text-body-small font-bold outline-1 -outline-offset-1 outline-input">
                      One game instead
                    </button>
                  ) : null}
                </div>
              )}
            </section>
          </Opened>
        )}
    </>
  );
  const couchN = settled.filter((b) => b === "couch").length;
  const setting = (r: string, line = elseOf(r)) => (
    <Row key={r} data={r} mark={iconOf(r)} label={rowName(r)} sub={line} value={<span className="line-clamp-2">{values[r]}</span>} go changed={r in game.before} onUndo={() => p.onUndo(r)} onClick={() => p.onRow(kind === "stages" && r === "play" ? "season" : r)} />
  );
  const detail = (x: ChangeState) => <Row key={x.id} data="details" mark={iconOf(x.id)} label={x.name} sub={elseWord(x)} value={<span className="line-clamp-2">{setWord(x)}</span>} go changed={"details" in game.before} onClick={() => p.onRow("details", x.id)} />;
  const lineupLock = statsPart && kind === "draft" && !(game.spec.count as { all?: boolean } | undefined)?.all && !(!!input.sport && input.total === 1 && Array.isArray((game.spec.count as { slots?: unknown } | undefined)?.slots));
  const groups = [
    { id: "do", rows: [shown("play") && setting("play"), shown("twists") && setting("twists"), ...details.filter((x) => x.id === "waivers").map(detail)] },
    {
      id: "win",
      rows: [
        setting("compete"),
        shown("scoring") && setting("scoring"),
        worth !== null && !bank && !p.top && (
          <Row
            key="worth"
            control
            data="worth"
            mark={iconOf("worth")}
            label="Worth"
            sub="For a right answer"
            value={<Stepper data="worth" label="Worth" value={worth ?? 0} min={1} max={10} unit={worth === 1 ? "point" : "points"} onSet={(v) => p.setGame({ ...game, spec: gm.setQuestion(game.spec, 0, "points", Math.round(v), pg) })} />}
          />
        ),
        shown("bets") && setting("bets"),
      ],
    },
    {
      id: "when",
      rows: [
        <Fragment key="length-pace">{lengthPace}</Fragment>,
        lineupLock && <LockRow key="lock" mark={iconOf("lock")} gm={gm} spec={game.spec} pg={pgB} onSpec={setDetails} label="Lineups are due" open={opened === "lock"} onToggle={() => toggle("lock")} ep={input.ep} />,
        // Picks and answers, never a lineup; and on one game there's only its start, which When you play has said.
        !oneGame && !weekPicks && kind !== "draft" && details.some((x) => x.id === "lock") && (
          <LockRow key="picks-lock" mark={iconOf("lock")} gm={gm} spec={game.spec} pg={pgB} onSpec={setDetails} label={kind === "questions" ? "Answers lock" : "Picks lock"} open={opened === "lock"} onToggle={() => toggle("lock")} ep={input.ep} picks />
        ),
        ...details.filter((x) => !["waivers", "join"].includes(x.id) && !(x.id === "lock" && (lineupLock || oneGame || allCount || kind !== "draft"))).map(detail),
        shown("season") && setting("season"),
      ],
    },
    {
      id: "who",
      rows: [
        setting("who"),
        ...details.filter((x) => x.id === "join").map(detail),
        // Lane 6 part 5 (classic setup alone had it): a lineup's starters kept from the others till it locks, off by default.
        hideable && (
          <div key="hide" className="px-3.5">
            <SwitchRow
              data="hide-starters"
              on={hidden}
              title={input.sport ? `Hide starters until ${startWord(input.league)}` : `Hide starters until the ${input.ep.toLowerCase()} starts`}
              line={hidden ? "Others see that you’ve set your lineup, not who’s in it" : "Others see your starters as soon as you set them"}
              onChange={(to) => setDetails({ ...game.spec, extras: { ...(game.spec.extras as object), hideStarters: to } } as Spec)}
            />
          </div>
        ),
      ],
    },
  ]
    .map((g) => ({ ...g, rows: g.rows.filter(Boolean) }))
    .filter((g) => g.rows.length);
  return (
    <div className="flex flex-col">
      {p.summary && (
        <div data-gallery-game className="mb-3">
          <Summary text={p.summary} className="!text-body" />
          <button type="button" data-setup-row="every-rule" onClick={p.onRules} className={`nd-press mt-0.5 flex min-h-11 items-center gap-1 text-row font-semibold ${FOCUS}`}>
            Every rule, written out
            <ChevronRight className="size-[18px] text-muted-foreground" aria-hidden />
          </button>
        </div>
      )}
      {p.top ?? (
        <>
          {p.said && !one && (
            <p data-gallery-said className="mb-3 text-detail leading-snug text-muted-foreground">
              From your words: &ldquo;{p.said}&rdquo;
            </p>
          )}
          {whose && league && <PickFrom gm={gm} spec={game.spec} pg={pgB} whose={whose} league={league} poolOf={poolOf} verb={(game.spec.get as { by?: string }).by === "pick" ? "Pick" : "Draft"} onSpec={setYourWay} />}
          {whose && !league && (
            <p data-gallery-whose className="mb-3 type-body ">
              <b className="font-semibold">{(game.spec.get as { by?: string }).by === "pick" ? "Pick from:" : "Draft from:"}</b> {whoseWords(whose)}
              <span className="text-muted-foreground"> · {whose.count === null ? "getting them…" : whose.count}</span>
            </p>
          )}
          {/* The game's own (part 1): a question's sentence, a sheet's sentences, a team's numbers. */}
          {kind === "questions" && one && !weekPicks && qSetup(0, p.said ?? null)}
          {weekPicks && (
            <WeekPicks
              gm={gm}
              spec={game.spec}
              pg={pgB}
              input={input}
              games={(p.sport?.pack?.games ?? []) as never}
              toStart={(p.sport?.pack as { toStart?: Record<number, number> } | null | undefined)?.toStart ?? null}
              marks={p.marks ?? new Map()}
              onSpec={(s) => p.setGame({ ...game, spec: s, before: "play" in game.before ? game.before : { ...game.before, play: game.spec } })}
              lockRow={<LockRow gm={gm} spec={game.spec} pg={pgB} onSpec={setDetails} label="Picks lock" open={opened === "lock"} onToggle={() => toggle("lock")} ep={input.ep} picks />}
            />
          )}
          {bank && <BankTop gm={gm} spec={game.spec} pg={pgB} ep={input.ep} onSpec={(s) => p.setGame({ ...game, spec: s, before: "bets" in game.before ? game.before : { ...game.before, bets: game.spec } })} />}
          {kind === "questions" && asks.length > 1 && (
            <section data-gallery-own-part>
              {bank && <PartLabel aside={`each ${input.ep}`}>The bets</PartLabel>}
              {/* A ticket is a way to bet, drawn under Ways to bet, not one of the bets (BACKLOG 437). */}
              <QuestionList asks={asks as never} input={input} onOpen={p.onQuestion} staked={bank} skip={(q) => q.answer === "ticket"} />
            </section>
          )}
          {kind === "questions" && !weekPicks && (
            <AddButton data="question" onClick={p.onAddQuestion} disabled={asks.length >= 12 ? "A game asks up to 12 questions" : null}>
              {bank ? "Add a bet" : one ? "Add another question" : "Add a question"}
            </AddButton>
          )}
          {kind === "questions" && asks.length > 1 && (
            <div className="mt-2.5">
              {couchN ? (
                <SettleLine data="sheet" by="couch" lead={`The couch settles ${couchN === asks.length ? "them" : couchN === 1 ? "one" : couchN}:`} rest={` ${alone ? "your own word stands." : "whoever runs the game says what happened, or two of you agree."}${couchN < asks.length ? ` Research checks the rest after each ${input.ep}.` : ""}`} />
              ) : (
                <SettleLine data="sheet" by={input.sport ? "box" : "research"} lead={input.sport ? "The box score settles them" : "Research checks every one"} rest={input.sport ? " at the final whistle." : ` after each ${input.ep}, then everyone's told.`} />
              )}
            </div>
          )}
          {/* Round e3x (e3x-first-view.md R1): a sport's draft says its three choices first, in the order people say them (whose,
              then what scores, then positions, which follow from it), the team after them. */}
          {kind === "draft" && statsPart && league && <WhatScores gm={gm} spec={game.spec} pg={pgB} league={league} onSpec={setScoring} own={ownPoints} setOwn={setOwnPoints} first={!!whose} />}
          {kind === "questions" && league && <FewCounts gm={gm} spec={game.spec} pg={pgB} onSpec={setYourWay} />}
          {kind === "draft" && statsPart && league && <Positions gm={gm} spec={game.spec} pg={pgB} league={league} onSpec={setYourWay} poolOf={poolOf} />}
          {kind === "draft" && <TeamPart gm={gm} spec={game.spec} pg={pgB} onSpec={(s) => setPlay(s)} oneGame={!!input.sport && input.total === 1} />}
          {statsPart && <StatColumns gm={gm} spec={game.spec} pg={pgB} onSpec={setScoring} />}
          {statsPart && !(kind === "draft" && league) && (league ? <WhatScores gm={gm} spec={game.spec} pg={pgB} league={league} onSpec={setScoring} own={ownPoints} setOwn={setOwnPoints} /> : <StatPoints gm={gm} spec={game.spec} pg={pgB} onSpec={setScoring} />)}
          {capPart && (
            <section data-setup-cap className="mt-2.5">
              <BankHero n={Number(capPart.controls.find((k) => k.id === "total")?.value ?? 100)} line={`points to spend on ${Number((game.spec.get as { each?: number } | undefined)?.each ?? 3)}`} />
              <div className="mt-2.5 overflow-hidden rounded-[14px] bg-secondary">
                <PicAndCtls c={capPart} spec={game.spec} onSet={(id, v) => setPlay(gm.setControl(game.spec, "cap", id, v, pgB))} />
              </div>
            </section>
          )}
          {traitors && (
            <section data-setup-traitors className="mt-[22px]">
              <PartLabel>{traitors.name}</PartLabel>
              <div className="overflow-hidden rounded-[14px] bg-secondary">
                <PicAndCtls c={traitors} spec={game.spec} onSet={(id, v) => p.setGame({ ...game, spec: gm.setControl(game.spec, "traitors", id, v, pgB), before: "twists" in game.before ? game.before : { ...game.before, twists: game.spec } })} />
              </div>
            </section>
          )}
          {bank && (
            <WaysToBet
              gm={gm}
              spec={game.spec}
              pg={pgB}
              onPick={(c) => (c.why && !c.on ? toast.quiet(`${c.name}: ${c.why}`) : p.onPopular(c.id, "bets"))}
              onSet={(c, id, v) => p.setGame({ ...game, spec: gm.setControl(game.spec, c.id, id, v, pgB), before: "bets" in game.before ? game.before : { ...game.before, bets: game.spec } })}
            />
          )}
          {game.base.moment && <MomentRow input={input} game={game} setGame={p.setGame} gm={gm} />}
        </>
      )}

      {/* Panels with a gap between: the gap groups them, as your page's settings do. One heading over them all, so nobody thinks they have to be done. */}
      {p.summary && <PartLabel>Change anything, or leave it</PartLabel>}
      <div data-gallery-rows className={`flex flex-col gap-3.5 ${p.summary ? "" : "mt-3.5 first:mt-0"}`}>
        {groups.map((g) => (
          <Group key={g.id} data={g.id}>
            {g.rows}
          </Group>
        ))}
        {p.ways && !p.top && <WaysToPlay ways={p.ways} chosen={game.base.id} nouns={input.nouns} />}
      </div>

      <Group data="end" className="mt-3.5">
        {cant.length > 0 && <Row data="more" mark={iconOf("more")} label="Not with this game" value={upFirst(listed(cant.map(rowName), 40) ?? String(cant.length))} open={opened === "more"} onClick={() => toggle("more")} />}
        {opened === "more" && cant.map((r) => <Row key={r} data={r} mark={iconOf(r)} label={rowName(r)} value="See why" go onClick={() => p.onRow(r)} />)}
        <Row data="find" mark={<Search className="size-[18px]" />} label="Find a setting" open={opened === "find"} onClick={() => toggle("find")} />
        {opened === "find" && (
          <Opened data="find">
            <FindChange gm={gm} game={game} pg={pg} onToggle={(id, row) => p.onPopular(id, row)} />
          </Opened>
        )}
        {!p.summary && <Row data="every-rule" mark={<ScrollText className="size-[18px]" />} label="Every rule, written out" go onClick={p.onRules} />}
      </Group>
      {/* A sport's season has no made-up one to play it on: never offered there. */}
      {TRY_IT && !input.sport && allowance?.open && (
        <button type="button" data-gallery-preview onClick={p.onPreview} className={`nd-press mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] text-row font-semibold outline-1 -outline-offset-1 outline-edge/60 ${FOCUS}`}>
          <Play className="size-4" aria-hidden /> Try it first <span className="font-medium text-muted-foreground">· {allowanceLine(allowance)}</span>
        </button>
      )}
    </div>
  );
}

/** Your own words for what's counted (a-ou-ownwords): the question becomes your own over/under on the same line, settled by the couch
 *  (research can't count an episode's own number yet: BACKLOG 434). */
function ownWhatGame(gm: GM, game: Game, i: number, words: string, pg: Input["pg"]): Game {
  const list = (Array.isArray(game.spec.ask) ? game.spec.ask : []) as Record<string, unknown>[];
  const q = list[i] ?? {};
  const line = typeof q.line === "number" ? q.line : 2.5;
  const r = gm.ownQuestion(`${words.replace(/[?.!]+$/, "")}: over or under ${line}`, { answer: "overUnder", line, asked: q.asked === "once" ? "once" : "each", points: Number(q.points ?? 2), by: "couch" }, pg);
  if (!r.question) {
    toast.quiet(r.why ?? "Say it in a few words");
    return game;
  }
  const next = { ...game.spec, ask: list.map((x, j) => (j === i ? { ...r.question, id: x.id ?? r.question!.id } : x)) } as Spec;
  return { ...game, spec: next, before: "play" in game.before ? game.before : { ...game.before, play: game.spec } };
}

/** Back from your own words to the show's: the question as Add a question's over/under makes it on this season, on the same line. */
function askedAgain(gm: GM, game: Game, i: number, pg: Input["pg"], moment: string): Game {
  const list = (Array.isArray(game.spec.ask) ? game.spec.ask : []) as Record<string, unknown>[];
  const kind = gm.questionKindsFor(pg).find((k) => k.answer === "overUnder" && k.id !== "ou") ?? gm.questionKindsFor(pg).find((k) => k.id === "ou");
  if (!kind) return game;
  const r = gm.addQuestion({ ...game.spec, ask: [] } as Spec, kind.id, pg);
  const fresh = Array.isArray(r.spec.ask) ? (r.spec.ask[0] as Record<string, unknown>) : null;
  if (!fresh) return game;
  const was = list[i];
  const q = { ...fresh, id: was.id ?? fresh.id, asked: was.asked ?? fresh.asked, points: was.points ?? fresh.points };
  const back = { ...game.spec, ask: list.map((x, j) => (j === i ? q : x)) } as Spec;
  return { ...game, spec: gm.setQuestion(back, i, "moment", moment, pg) };
}

/**
 * D4, Decided 7 (docs/PLAN-describe-anything.md): what Describe's answer left open, asked from the bank (open-questions.ts): the
 * picked game's most telling settings that their words didn't set, two at most, each its own control from the catalog, preset to the
 * game's value; a tap applies at once (no ask). One connected group. The rest are the settings rows below.
 */
function LeftOpen({ gm, game, pg, said, nouns, onSpec }: { gm: GM; game: Game; pg: Input["pg"]; said: string[]; nouns: Input["nouns"]; onSpec: (row: string, s: Spec) => void }) {
  const asks = useMemo(() => openQuestions(gm, game.spec, pg, said), [gm, game.spec, pg, said]);
  if (!asks.length) return null;
  return (
    <div data-describe-open className="mt-7">
      <p className="text-[17px] font-semibold leading-snug">{asks.length === 1 ? "One thing your words left open" : "Two things your words left open"}</p>
      <p className="mt-0.5 text-body-small leading-snug text-muted-foreground">We picked the usual. Change it here, or any setting below.</p>
      <div className="mt-3 overflow-hidden rounded-[6px] bg-secondary outline-1 -outline-offset-1 outline-input">
        {asks.map((q) => {
          const couch = pg.couch ? pg.couch + (game.bots?.n ?? 0) : null;
          const control =
            q.key === "team" ? (
              <TeamControl asked spec={game.spec} pool={pg.pool} couch={couch} person={nouns.person} people={nouns.people} {...teamWiring(gm, game.spec, pg, (s) => onSpec("play", s))} />
            ) : q.key === "draft" ? (
              <DraftControl asked bids={!((pg as { ctx?: { stats?: unknown[] } }).ctx?.stats?.length) || bidsOn(game.spec, (pg as { ctx?: { sport?: string } }).ctx?.sport)} label={say(q.ask, nouns)} spec={game.spec} pool={pg.pool} couch={couch} person={nouns.person} people={nouns.people} controls={gm.changeStates(game.spec, "play", pg).find((c) => c.id === "draft")?.controls ?? []} {...settingsWiring(gm, game.spec, pg, (s) => onSpec("play", s))} />
            ) : (
              <ControlView k={q.control} asked onSet={(v) => onSpec(q.row, gm.setControl(game.spec, q.change, q.control.id, v, pg))} />
            );
          // The user's mix (open-fold.tsx): the tall controls (the team, the draft) fold to their own sentence with Change; a small
          // control stays open, one tap from changed.
          const big = q.key === "team" || q.key === "draft";
          const answer = q.key === "team" ? teamLine(game.spec, nouns.person, nouns.people) : draftLine(game.spec, nouns.person);
          return (
            <div key={q.key} data-describe-open-q={q.key} className="border-t border-border/70 p-3.5 first:border-t-0">
              {big ? (
                <FoldedQuestion ask={say(q.ask, nouns)} answer={answer} data={q.key}>
                  {control}
                </FoldedQuestion>
              ) : (
                <>
                  <p className="mb-2.5 text-body font-semibold leading-snug">{say(q.ask, nouns)}</p>
                  {control}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Find a change: one field, any change by its words (its name, its line, what people call it), shown as its squares. */
function FindChange({ gm, game, pg, onToggle }: { gm: GM; game: Game; pg: Input["pg"]; onToggle: (id: string, row: string) => void }) {
  const [q, setQ] = useState("");
  const ws = q.trim().toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  const found = ws.length
    ? ["who", "compete", "bets", "play", "scoring", "twists", "season", "details"]
        .flatMap((row) => gm.changeStates(game.spec, row, { ...pg, bots: game.bots?.n ?? 0 }).map((st) => ({ row, st })))
        .filter(({ st }) => {
          const hay = `${st.name} ${st.line} ${gm.changeById(st.id)?.aka ?? ""}`.toLowerCase();
          return ws.every((w) => hay.includes(w));
        })
        .slice(0, 6)
    : [];
  return (
    <div data-gallery-find-change>
      <label className="flex h-11 items-center gap-2 rounded-[4px] border border-input bg-background px-3 focus-within:border-chyron-line">
        <Search className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        <input data-gallery-find-change-input value={q} onChange={(e) => setQ(e.target.value)} placeholder="captain, bets, lives, head to head" aria-label="Find a setting" className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
      </label>
      {ws.length > 0 &&
        (found.length ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {found.map(({ row, st }) => (
              <ChoiceSquare key={`${row}-${st.id}`} c={st} chosen={st.on} onPick={() => onToggle(st.id, row)} />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-detail text-muted-foreground">Nothing by that name. Every setting is above.</p>
        ))}
    </div>
  );
}

// TEMP (Round 2): a season's suggested moments are planned (E5: rated at its setup, so one tap adds one); until then, these stand
// in, added to the page here so our check can place them, and said as "added when you start".
const SUGGESTED: { id: string; label: string }[] = [
  { id: "cried", label: "Cries" },
  { id: "blindsided", label: "Gets blindsided" },
  { id: "confessional", label: "Talks to the camera most" },
];

/** The moment a base leaves open (Who does it most?, the one-moment draft): the season's own moments, then suggested ones. */
function MomentRow({ input, game, setGame, gm }: { input: Input; game: Game; setGame: (g: Game) => void; gm: GM }) {
  const own = input.pg.moments.slice(0, 12).map((m) => ({ id: m.id, label: m.label ?? m.id, own: true }));
  const all = [...(SUGGESTED_MOMENTS ? SUGGESTED.filter((s) => !own.some((o) => o.id === s.id)).map((s) => ({ ...s, own: false })) : []), ...own];
  const current = all.find((m) => m.id === game.moment) ?? own[0];
  const pick = (id: string, isOwn: boolean) => {
    const m = all.find((x) => x.id === id);
    if (!m) return;
    if (!isOwn && !input.pg.ctx.moments?.some((x) => x.id === id)) {
      // Stand in for the moment our AI would add to the season (TEMP): research would ask it from the next episode.
      (input.pg.ctx.moments as unknown as { id: string; label: string; answeredBy: string; defaultPoints: number; auto: boolean; off: boolean }[]).push({ id, label: m.label, answeredBy: "research", defaultPoints: 0, auto: false, off: false });
    }
    const spec = gm.baseSpec(game.base, game.span, input.pg, id);
    if (spec) setGame({ ...game, spec: withSpan(spec, game.span), moment: id });
  };
  return (
    <section data-gallery-moment className="mt-7">
      <QuestionHead id="moment" question="Which moment?" answer={current?.label ?? "Pick one"} detail={current && !current.own ? `Added when you start: our AI checks that recaps report it, then it's asked each ${input.ep}.` : null} />
      {(
        <div className="mt-3 flex flex-wrap gap-2">
          {all.map((m) => (
            <button key={m.id} type="button" data-gallery-moment-pick={m.id} aria-pressed={m.id === current?.id} onClick={() => pick(m.id, m.own)} className={`inline-flex min-h-9 items-center rounded-[2px] px-3 text-left text-detail font-semibold ${m.id === current?.id ? PICKED : m.own ? "bg-background" : "border border-dashed border-edge"}`}>
              {m.label}
              {!m.own && <span className="ml-1.5 text-badge font-normal opacity-75">suggested</span>}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

const ALL_ROWS = ["who", "compete", "bets", "play", "scoring", "twists", "season", "details"];
const DEFAULT_LINE: Record<string, string> = { who: "The couch, each for themselves", compete: "Most points", bets: "No bets", play: "", scoring: POINTS_NAMES.show, twists: "None", season: "One game all the way", details: "As recommended" };
const defaultLine = (r: string) => DEFAULT_LINE[r] ?? "";
// ---------- a change ----------

/** A control's settings wired to a game (D4b's controls): folded in through the catalog, answering the game after them; our check's
 *  word on them (only a problem the game didn't have already, so an older one doesn't stop every tap); and the game as it was,
 *  for a toast's Undo. */
function settingsWiring(gm: GM, spec: Spec, pg: Input["pg"], onSpec: (s: Spec) => void) {
  const fold = (sets: Setting[]) => sets.reduce((s, [ch, c, v]) => gm.setControl(s, ch, c, v, pg), spec);
  let had: Set<string> | null = null;
  return {
    apply: (sets: Setting[]) => {
      const next = fold(sets);
      onSpec(next);
      return next;
    },
    test: (sets: Setting[]) => {
      had ??= new Set(gm.check(spec, pg).problems);
      const seen = had;
      return gm.check(fold(sets), pg).problems.find((x) => !seen.has(x)) ?? null;
    },
    restore: () => onSpec(spec),
  };
}

/** Your team's control (round 1), wired: its size settings, and Make it shared (the draft's own setting) with its Undo. */
function teamWiring(gm: GM, spec: Spec, pg: Input["pg"], onSpec: (s: Spec) => void) {
  const w = settingsWiring(gm, spec, pg, onSpec);
  const size = (sets: TeamSet[]): Setting[] => sets.map(([c, v]) => ["size", c, v]);
  return {
    apply: (sets: TeamSet[]) => void w.apply(size(sets)),
    test: (sets: TeamSet[]) => w.test(size(sets)),
    onShare: () => {
      onSpec(gm.setControl(spec, "draft", "own", "shared", pg));
      return w.restore;
    },
  };
}

function ChangeBody(p: { row: string; states: ChangeState[]; exclusive: boolean; focus?: string; gm: GM; game: Game; pg: Input["pg"]; nouns?: Input["nouns"]; stage: { at: number | null; name: string | null }; onSpec: (s: Spec) => void; onFocus: (id: string) => void; onSheet: (s: string) => void; onSay: (s: string) => void; onBots?: (b: Bots | null) => void }) {
  const { gm, game } = p;
  // The couch's limits count its computer players (limitsFor reads pg.bots).
  const pg = { ...p.pg, bots: game.bots?.n ?? 0 };
  const states = p.states.map((c) => ({ ...c, controls: gm.changeStates(game.spec, p.row, pg).find((x) => x.id === c.id)?.controls ?? c.controls }));
  const botsOff = gm.botsFit(game.spec);
  const bots = game.bots && !botsOff ? game.bots : null;
  /** A tap on a change: a sheet opens its own; computer players on and off; one that can't be had says why; a setting of the game
   *  (one of a few, or nothing to turn off) stays on; a toggle comes off on a second tap. */
  const pick = (c: ChangeState) => {
    if (c.sheet) return p.onSheet(c.sheet);
    if (c.start === "bot") {
      const why = c.why ?? botsOff;
      if (why && !bots) return p.onSay(`${c.name}: ${why}`);
      p.onFocus(c.id);
      return p.onBots?.(bots ? null : { n: 1, level: "normal" });
    }
    if (c.start) return p.onSay(`${c.name}: Start tells nobody, and the game is yours alone.`);
    if (c.why && !c.on) return p.onSay(c.why.startsWith(c.name) ? c.why : `${c.name}: ${c.why}`);
    p.onFocus(c.id);
    if (c.on) {
      const ch = gm.CHANGES.find((x) => x.id === c.id) as unknown as { off?: unknown } | undefined;
      if (!p.exclusive && ch?.off) p.onSpec(gm.dropChange(game.spec, c.id, pg));
      return;
    }
    p.onSpec(gm.applyChange(game.spec, c.id, pg));
  };
  const kind = gm.kindOf(game.spec);
  const byMoments = (gm.expand(game.spec).score as { by?: string } | undefined)?.by === "moments" && !Array.isArray(game.spec.stages);
  const top = p.row === "play" && kind === "draft" && states.some((c) => c.id === "draft" && c.on) ? <DraftWayPart gm={gm} spec={game.spec} pg={pg} onSpec={p.onSpec} person={p.nouns?.person ?? "castaway"} /> : null;
  return (
    <ChangeLevel
      row={p.row}
      states={states}
      exclusive={p.exclusive}
      focus={p.focus}
      gm={gm}
      spec={game.spec}
      pg={pg}
      kind={kind}
      bots={bots}
      botsWhy={botsOff}
      stage={p.stage}
      top={top}
      after={p.row === "scoring" && byMoments ? <MomentPoints gm={gm} spec={game.spec} pg={pg} onSpec={p.onSpec} /> : null}
      onSpec={p.onSpec}
      onPick={pick}
      onSet={(c, id, v) => p.onSpec(gm.setControl(game.spec, c.id, id, v, pg))}
      onBots={(b) => p.onBots?.(b ? { n: Math.max(1, Math.min(gm.MAX_BOTS, b.n)), level: b.level as BotLevel } : null)}
    />
  );
}

// ---------- the preview's steps ----------


// ---------- ask the couch first ----------

function AskBody({ gm, input, game, line }: { gm: GM; input: Input; game: Game; line: string }) {
  const v = gm.check(game.spec, { ...input.pg, bots: game.bots?.n ?? 0 });
  return (
    <div data-gallery-ask-post className="flex flex-col">
      <p className="type-body text-muted-foreground">Posted in the couch&rsquo;s chat. Everyone tries it and says if they&rsquo;re in; you start it when you&rsquo;re ready, and can still change the rules.</p>
      <div className="mt-4 rounded-[4px] bg-secondary p-3">
        <span className="type-kicker rounded-[2px] bg-quiet-tag px-1.5 text-quiet-tag-foreground">New game?</span>
        <b className="type-caption mt-2 block text-[22px]">{game.name}</b>
        <p className="mt-1 text-body-small leading-snug">{v.short ? `${v.short.title} · ${v.short.line}` : game.base.plain}</p>
        <p className="mt-1 text-detail text-muted-foreground">{line}</p>
        <div className="mt-3 flex items-center gap-2 border-t border-border pt-3 text-body-small font-semibold">
          <Play className="size-4" aria-hidden /> How it plays · Try it
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <span className="grid h-10 place-items-center rounded-[3px] bg-foreground text-body-small font-bold text-background">I&rsquo;m in</span>
          <span className="grid h-10 place-items-center rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-input">Not for me</span>
        </div>
      </div>
    </div>
  );
}

// ---------- the community ----------

function CommunityList({ input, community, saved, savedKeys, onGame, onSaved }: { input: Input; community: Community[]; saved: SavedRow[]; savedKeys: Set<string>; onGame: (i: number) => void; onSaved: (r: SavedRow) => void }) {
  const [sort, setSort] = useState("made");
  const order = (cs: Community[]) => (sort === "short" ? [...cs].sort((a, b) => (a.badge.startsWith("1 ") ? 0 : a.badge === "Season" ? 2 : 1) - (b.badge.startsWith("1 ") ? 0 : b.badge === "Season" ? 2 : 1)) : cs);
  return (
    <div className="flex flex-col">
      <div data-gallery-saved>
        <Label>Saved</Label>
        {saved.length ? (
          saved.map((r) => <SavedRowView key={r.s.key} r={r} input={input} onOpen={() => onSaved(r)} />)
        ) : (
          <p data-gallery-saved-hint className="flex items-center gap-2 pb-1 text-detail leading-snug text-muted-foreground">
            <Heart className="size-4 flex-none" aria-hidden /> Tap the heart beside Start on any game to save it here.
          </p>
        )}
      </div>
      <div className="mt-6">
        <Label>Community</Label>
        <ChipRow data="gallery-sort" items={[{ id: "made", label: `Made for ${input.label}`, ok: true }, { id: "short", label: "Shortest", ok: true }]} value={sort} onPick={setSort} />
        <div className="mt-3">
          {order(community).map((c) => (
            <CommunityRow key={c.i} c={c} saved={!!c.base && savedKeys.has(keyOf(c.base.id, c.spec))} onOpen={() => onGame(c.i)} />
          ))}
        </div>
      </div>
      <p className="mt-3 text-detail leading-snug text-muted-foreground">Couches share a game once it&rsquo;s started: the rules only, never who played or how they did. How many couches saved each one shows once couches share.</p>
    </div>
  );
}

function CommunityGame({ gm, input, c, saved, onChange, onTry }: { gm: GM; input: Input; c: Community; saved: boolean; onChange: () => void; onTry: (() => void) | null }) {
  const v = gm.check(c.spec, input.pg);
  const strip = stripOf(input, c.spec.span as Span);
  return (
    <div data-gallery-cgame={c.i} className="flex flex-col">
      <p className="mb-3 text-body font-semibold leading-snug">A ready-made game: start a copy as it is, or change it first.</p>
      <p className="flex items-center gap-2 text-body-small text-muted-foreground">
        <Pictogram id={c.base?.id ?? "sheet"} className="size-6 text-foreground" /> {c.base?.name ?? "A game"} · {c.badge}
        {saved ? <Heart className="size-3.5" fill="currentColor" aria-label="saved" /> : null}
      </p>
      <p className="mt-2 text-body leading-snug">{v.sentence ?? c.base?.about}</p>
      <blockquote className="mt-3 border-l-2 border-edge pl-3 text-detail italic leading-snug text-muted-foreground">&ldquo;{c.hook}&rdquo; · Made by us</blockquote>
      <p className="mt-1 text-detail text-muted-foreground">The maker&rsquo;s words; the rules above are what plays.</p>
      <section className="mt-6">
        <QuestionHead id="cgame-length" question="How long?" answer={sportSay(input, stretchLine(c.spec.span as Span, input))} />
        <Timeline cells={strip.cells} stages={strip.stages} />
      </section>
      <div className={`mt-5 grid gap-2 ${onTry ? "grid-cols-2" : "grid-cols-1"}`}>
        {onTry && (
          <button type="button" data-gallery-cgame-try onClick={onTry} className="nd-press flex h-11 items-center justify-center gap-1.5 rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-input">
            <Play className="size-4" aria-hidden /> Try it
          </button>
        )}
        <button type="button" data-gallery-change-first onClick={onChange} className="nd-press h-11 rounded-[3px] text-body-small font-bold outline-1 -outline-offset-1 outline-input">
          Change it first
        </button>
      </div>
    </div>
  );
}

// ---------- ready to start ----------

function DoneBody({ gm, input, game, onWait, onAsk }: { gm: GM; input: Input; game: Game; onWait: () => void; onAsk: (() => void) | null }) {
  const v = gm.check(game.spec, { ...input.pg, bots: game.bots?.n ?? 0 });
  const lock0 = lockOf(game.spec, game.span, input, game.pace);
  const lock = lock0.value === "strict" ? lockOf(game.spec, game.span, input, "live") : lock0;
  return (
    <div data-gallery-would-start className="flex flex-col gap-3">
      <p className="text-body font-semibold leading-snug">This is the game Start makes, and who it tells.</p>
      <p data-gallery-done-tells className="type-body ">
        {tellsOf(input)}
        {onAsk && (
          <>
            {" "}
            <button type="button" data-gallery-done-ask onClick={onAsk} className="min-h-11 font-semibold underline decoration-1 underline-offset-[3px]">
              Ask them first
            </button>
          </>
        )}
      </p>
      <div className="rounded-[4px] bg-secondary p-3">
        <b className="type-caption block text-[22px]">{say(game.name, input.nouns, true)}</b>
        <p className="mt-1 text-body-small">{v.short?.line}</p>
        <p className="mt-1 text-detail text-muted-foreground">
          {sportSay(input, stretchLine(game.span, input))} · {lock.value === "own" ? PLAIN_LOCK.own.title : PLAIN_LOCK.live.title}
        </p>
      </div>
      <p className="type-body ">{v.sentence}</p>
      {lock.costs && (
        <p data-gallery-done-warn className="flex flex-wrap items-center gap-x-2 rounded-[3px] bg-secondary px-3 py-1.5 text-body-small leading-snug">
          <span>{costWords(lock.value, lock.costs, input)}</span>
          {!lock.phased && (
            <button type="button" data-gallery-done-wait onClick={onWait} className="min-h-11 font-semibold underline decoration-1 underline-offset-[3px]">
              {PLAIN_LOCK.own.title}
            </button>
          )}
        </p>
      )}
      {!v.ok && <p className="rounded-[3px] border border-dashed border-edge px-3 py-2 text-detail leading-snug text-muted-foreground">It doesn&rsquo;t play yet: {v.problems[0] ?? v.waits[0]}</p>}
    </div>
  );
}

/** Where it starts, when that's a choice: Include the episode on now (its moves open past the start until its results are in), or,
 *  at your own pace, where you are or from the top (the old list's Starts, as option cards). */
function StartsFrom({ o, start, input, rest }: { o: WizardOptions; start: StartCtx; input: Input; rest: boolean }) {
  const pace = o.pace;
  const finished = !!pace && o.starts.length === 0;
  const opts: { id: string; title: string; line: string; n: number | null }[] = [];
  if (pace && pace.here !== null && !start.late) {
    if (!finished) opts.push({ id: "next", title: `With ${epOf(input, o.nextEpisode)}`, line: "The next to air, together with everyone", n: null });
    const seen = pace.here - 1;
    opts.push({ id: "here", title: `${epOf(input, pace.here)} · where you are`, line: seen <= 0 ? "You haven't watched any yet" : seen === 1 ? `You've seen ${epOf(input, 1)}` : `You've seen 1 to ${seen}; catch up one at a time`, n: pace.here });
    if (finished && pace.here !== pace.top) opts.push({ id: "top", title: `${epOf(input, pace.top)} · from the top`, line: "A rewatch", n: pace.top });
  }
  const chosen = (n: number | null) => (n === null ? !input.ownPace : input.ownPace && input.from === n);
  return (
    <>
      {o.onAir && !input.ownPace && (
        <div className="mt-2">
          <OptionCard
            data="late"
            title={`Include ${epOf(input, o.onAir.number)} · on now`}
            line={`Moves stay open past its start, on the honor system, until its results are in.`}
            chosen={start.late}
            onPick={() => {
              start.setCatchUp(null);
              start.setLate(!start.late);
            }}
          />
        </div>
      )}
      {rest && o.underway && (
        // BACKLOG 383: a week under way (its first game begun), for a game whose picks lock at each game's kickoff.
        <div className="mt-2">
          <OptionCard
            data="rest-of-week"
            title={`The rest of ${epOf(input, o.underway.number)} · ${o.underway.left} ${o.underway.left === 1 ? "game" : "games"}`}
            line="Games already begun don't count"
            chosen={start.late}
            onPick={() => {
              start.setCatchUp(null);
              start.setLate(!start.late);
            }}
          />
        </div>
      )}
      {opts.length > 1 && (
        <div data-gallery-starts className="mt-4">
          <Label>Where it starts</Label>
          <div className="flex flex-col gap-2">
            {opts.map((x) => (
              <OptionCard key={x.id} data={`from-${x.id}`} title={x.title} line={x.line} chosen={chosen(x.n)} onPick={() => start.setCatchUp(x.n)} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
