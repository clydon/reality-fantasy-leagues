"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, ArrowRight, Calendar, Check, ChevronDown, ChevronRight, CircleHelp, Info, Play, Plus, RefreshCw, Zap } from "lucide-react";
import { airTime, lockTime } from "../clock";
import { claimPlays } from "./league-moments";
import { useSeasonStats, useSeasonWaivers, waivers as write, type SeasonStats, type WaiverFace, type WaiverMove, type WaiverRunView, type WaiverWeek } from "../data";
import { gameColour, ordinal } from "../games";
import { gameMark } from "../ui/game-mark";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { isTabOf, useShow, type ShowData } from "./use-show";
import { Avatar, useNow } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { usePushedPage, PushedPage } from "../ui/page";
import { useAction } from "../ui/busy";
import { Btn, EmptyState, SectionHead } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { ShowBar } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { EpisodeSlider, Select } from "./cast";
import { WhoMark } from "../face/card";
import { AthleteFace, ShowFace } from "../face/face";
import { useGameDrill, type Door } from "./game-sheets";
import { first } from "./moves";
import { WatchOrSeen } from "./next-watch";
import { useCastNames } from "../sports/faces";
import { Face, IconBox } from "./parts";
import { epName } from "@/lib/game/show-words";
import { whyWorth } from "@/lib/game/waiver-worth";
import { waiversAheadWords } from "./card-words";
import { IfYouLike } from "./if-you-like";
import { resultsAsk } from "./seen-it";
import { useRevealAsk } from "./reveal";
import { runSaved } from "./moves-run-store";
import { OwnPick } from "./replace/host";

// Simple waivers, the player's side (the mock's waivers.js "simple", picked 2026-10-23; docs/PLAN-new-design.md step 6a):
// a page pushed over the show from the moves dock, Tonight and Episodes. "Replace Jenna" (yellow: you need to) and
// "Optional · 1 free swap" (uncoloured), your whole team with one quiet positive tag each, and every button says Swap
// (yellow on whoever's out). One picker for every swap, with the Cast tab's own controls; your pick yellow, backups
// outlined. Nothing is chosen for you: the most points left only comes in if you forget, and the page says so. Picking
// order as faces, lowest score first. Saving a spot writes your private claim through the league route the classic app
// uses (/waivers/claims, a spot at a time); the run plays like an episode (a reveal, then a page of its own in picking
// order), then free agency until airtime. No points copy: what someone scored stays in past weeks.

const names = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : (list[0] ?? ""));

// A cast member's name where room is short (BACKLOG 88): an athlete by surname, a defense by its nickname, as the game page names
// them (sports/faces.ts useCastNames, the season's roster read on the phone); a show's cast by first name, as before. Each of the
// file's doors (the episode row, the plate, the overlays, the screen) provides it.
type Namer = (n: string | null | undefined) => string;
const NO_CAST: { name: string }[] = [];
const CastNames = createContext<Namer>((n) => (n ? first(n) : ""));
/** Their position ("WR"), a sport's only. */
const CastRoles = createContext<(n: string | null | undefined) => string | null>(() => null);
function Names({ seasonId, children }: { seasonId: string; children: ReactNode }) {
  const show = useShow(seasonId);
  const names = useCastNames(seasonId, show.header?.show.kind === "sport", NO_CAST);
  return (
    <CastNames.Provider value={names.name}>
      <CastRoles.Provider value={names.role}>{children}</CastRoles.Provider>
    </CastNames.Provider>
  );
}

/** Which game's waivers the page shows: `?game=`, else the first with something to do. */
function pickGame(all: WaiverWeek[], asked: string | null): WaiverWeek | null {
  // A game that replaces as you go has no week, and nothing on this page.
  const weeks = all.filter((w) => !w.asYouGo);
  return weeks.find((w) => w.leagueId === asked) ?? weeks.find((w) => w.stage === "open" && (w.replace.length || w.swapsLeft)) ?? weeks.find((w) => w.stage !== "none") ?? weeks[0] ?? null;
}

/** After a waiver write: the waivers, your moves and the games read again. */
function useAfterWaivers() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["new-design", "waivers"] }),
      client.invalidateQueries({ queryKey: ["new-design", "home"] }),
      client.invalidateQueries({ queryKey: ["new-design", "games"] }),
      client.invalidateQueries({ queryKey: ["new-design", "bs2"] }),
    ]);
}

// ---- the run's "seen" mark: your account's (step 15 part 2; it was per device), so Tonight's "Waivers ran" plate goes on every
// phone once you've watched it on one. The waivers read says which runs you've seen; watching one says so, the plate going at once. ----

/** Whether you've watched a game's run, from the waivers read's `seen` ("<leagueId>:<periodId>"). */
const runSeen = (seen: string[] | undefined, leagueId: string, periodId: string) => !!seen?.includes(`${leagueId}:${periodId}`);

/** You've watched a run: every waivers read here knows at once, and the server keeps it for your other phones. */
function useMarkRunSeen(seasonId: string) {
  const qc = useQueryClient();
  return useCallback(
    (leagueId: string, periodId: string) => {
      const key = `${leagueId}:${periodId}`;
      qc.setQueriesData<{ games: WaiverWeek[]; seen: string[] }>({ queryKey: ["new-design", "waivers", seasonId] }, (d) =>
        d && !d.seen.includes(key) ? { ...d, seen: [...d.seen, key] } : d
      );
      write.seen(seasonId, leagueId, periodId).catch(() => {
        // Not kept: the plate comes back on the next read, which is all that's lost.
      });
    },
    [qc, seasonId]
  );
}

/** A run you haven't watched yet, in a week still going: Tonight's "Waivers ran" plate. */
export function unseenRun(weeks: WaiverWeek[] | undefined, seen: string[] | undefined): WaiverWeek | null {
  return weeks?.find((w) => w.run && w.period?.id === w.run.periodId && w.stage === "processed" && !runSeen(seen, w.leagueId, w.run.periodId)) ?? null;
}

/** Whether you play a game here that can have waivers (Outlast, Weekly Lineup), so it's worth asking. */
export const playsWaivers = (show: ShowData) => show.games.some((g) => g.yourRole && (g.gameType === "classic-draft" || g.gameType === "active-roster"));

/** The moves a run made: who got whom, and free agency's since. */
export const movesIn = (run: WaiverRunView) => run.moves.filter((m) => m.outcome === "got").length + run.freeAgency.length;

/** A run's moves by player, you first, then in the run's order (picking order, where there is one): each player's moves made,
 *  and whoever made none. */
function byPlayer(run: WaiverRunView) {
  const made = [...run.moves.filter((m) => m.outcome === "got" && m.add), ...run.freeAgency.filter((m) => m.add)];
  const players: { playerId: string; name: string; userId: string | null; you: boolean; moves: WaiverMove[] }[] = [];
  for (const m of made) {
    const p = players.find((x) => x.playerId === m.playerId);
    if (p) p.moves.push(m);
    else players.push({ playerId: m.playerId, name: m.name, userId: m.userId, you: m.you, moves: [m] });
  }
  players.sort((a, b) => Number(b.you) - Number(a.you));
  const none = run.moves.filter((m) => m.outcome !== "got" && !players.some((p) => p.playerId === m.playerId));
  const missed = none.filter((m, i) => none.findIndex((x) => x.playerId === m.playerId) === i);
  return { players, missed };
}

/** A player's moves in a line: "You got Ori for Carter"; several, "You got Jelly, Carter and Thien" (the faces say for whom). */
const gotLine = (p: { you: boolean; name: string; moves: WaiverMove[] }, nm: Namer) => {
  const one = p.moves.length === 1 ? p.moves[0] : null;
  return `${p.you ? "You" : p.name} got ${one ? `${nm(one.add!.name)}${one.drop ? ` for ${nm(one.drop.name)}` : ""}` : names(p.moves.map((m) => nm(m.add!.name)))}`;
};

/**
 * Episodes' row for a waiver week, just above the episode that opened it (2026-10-31, the user: every week's moves where they
 * happened, at a glance, then a page of its own). A run: the game's label in its colour, what you got as a headline, your swaps as
 * faces (who left, faded, then who came in), everyone else in a line. A week still open: what's due, to the Waivers page.
 */
export function WaiverEpisodeRow(props: { seasonId: string; week: WaiverWeek; run: WaiverRunView | null; many: boolean; /** A show's: what it does, not what it's called (the Waivers page explains waivers). */ plain?: boolean }) {
  return (
    <Names seasonId={props.seasonId}>
      <WaiverEpisodeRowBody {...props} />
    </Names>
  );
}

function WaiverEpisodeRowBody({ seasonId, week, run, many, plain }: { seasonId: string; week: WaiverWeek; run: WaiverRunView | null; many: boolean; plain?: boolean }) {
  const nm = useContext(CastNames);
  const ran = usePushedPage("waivers-ran", ["wv", "run"]);
  const label = plain ? `Swaps in ${week.name}` : many ? `${week.name} waivers` : "Waivers";
  const owed = names(week.replace.map((id) => nm(week.team.find((f) => f.id === id)?.name ?? "someone")));
  if (run) {
    const { players } = byPlayer(run);
    const lead = players[0];
    const rest = players.slice(1);
    const count = movesIn(run);
    return (
      <button
        type="button"
        data-wv-ep="ran"
        data-wv-episode={run.episode}
        onClick={() => ran.showWith({ wv: week.leagueId, run: run.periodId })}
        className="nd-press flex w-full items-start gap-3 border-t border-border py-3 text-left"
      >
        <span className="grid w-7 flex-none place-items-center pt-0.5 text-muted-foreground">
          <ArrowLeftRight className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="type-caption truncate text-detail tracking-[0.04em]" style={{ color: gameColour(week.gameName) }}>
              {label} <span className="text-muted-foreground">· after Ep {run.episode}</span>
            </span>
            <small className="flex-none text-detail text-muted-foreground">
              {count} {count === 1 ? "move" : "moves"}
            </small>
          </span>
          {lead && <b className="mt-1 block text-base font-semibold leading-snug">{gotLine(lead, nm)}</b>}
          {lead && (
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2" aria-hidden>
              {lead.moves.slice(0, 4).map((m) => (
                <span key={`${m.drop?.id}-${m.add!.id}`} className="flex items-center gap-1">
                  {m.drop && <Face src={m.drop.photo} name={m.drop.name} className="size-[26px] rounded-[2px] text-badge opacity-50 grayscale" />}
                  {m.drop && <ArrowRight className="size-3 text-muted-foreground" />}
                  <Face src={m.add!.photo} name={m.add!.name} className="size-[30px] rounded-[2px] text-xs" />
                </span>
              ))}
              {lead.moves.length > 4 && <span className="text-detail font-semibold text-muted-foreground">+{lead.moves.length - 4}</span>}
            </span>
          )}
          {rest.length > 0 && <small className="mt-2 line-clamp-2 block text-detail leading-snug text-muted-foreground">{rest.map((x) => gotLine(x, nm)).join(" · ")}</small>}
        </span>
        <ChevronRight className="mt-0.5 size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  }
  return (
    <NavLink
      data-wv-ep="open"
      href={`${paths.showPage(seasonId, "waivers")}?game=${week.leagueId}`}
      // Step 4's check: a marker in the season's list, quiet; the strip says the move and when it's due (each fact once).
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border text-left"
    >
      <span className="grid w-7 place-items-center text-muted-foreground">
        <ArrowLeftRight className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-base font-semibold">
          {plain ? `${week.replace.length ? `Replace ${owed}` : "Swap players"} in ${week.name}` : `${label} · after Episode ${week.period?.episode}`}
        </b>
        <small className="mt-0.5 block text-detail text-muted-foreground">
          {plain ? `Open since Episode ${week.period?.episode}${week.replace.length ? "" : ". Only if you want to"}` : `Open · ${week.replace.length ? `replace ${owed}` : "optional add/drops"}`}
        </small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/** Tonight's "Waivers ran" plate (the mock's tabTonight): a run you haven't watched, while its week is still going. */
/** Tonight, an add/drop window open with your add/drops unused (round e3m; the user, 2026-12-10: "even if someone's team is full, are they
 *  appropriately alerted that they could swap players?"): one quiet row a game, optional (no badge, no yellow), with its close. A seat
 *  behind hears it on the Seen it ask instead (seen-it.tsx). */
export function SwapWindowRows({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const wv = useSeasonWaivers(seasonId, show.couch?.id ?? null, playsWaivers(show));
  // Owed a replacement too: the strip leads with that; this row still names the window, quietly.
  const open = (wv.data?.games ?? []).filter((g) => g.window?.left && g.closes && g.revealFirst === null);
  // Behind (round e3m), where the hero's Reveal asks rather than the Seen it card (at your own pace): the week's time, what's owed so
  // far and a window, from what you've seen; the card says the same when it's the one asking (seen-it.tsx).
  const behind = resultsAsk(show) ? [] : (wv.data?.games ?? []).filter((g) => g.revealFirst !== null && g.closes);
  if (!open.length && !behind.length) return null;
  // A show's Tonight: one row each, however many games (Tonight A 2.0's part 3: each game's own is its card's, on Games). A sport's keeps
  // a row a game.
  if (show.header?.show.kind !== "sport") {
    const waiversAt = (gs: { leagueId: string }[]) => `${paths.showPage(seasonId, "waivers")}${gs.length === 1 ? `?game=${gs[0].leagueId}` : ""}`;
    const soonest = (gs: { closes: string | null }[]) => lockTime(Math.min(...gs.map((g) => Date.parse(g.closes!))));
    const ahead = behind.length ? waiversAheadWords(behind.map((g) => ({ name: g.name, soFar: g.soFar ?? 0, window: g.window?.swaps ?? null, revealFirst: g.revealFirst! })), soonest(behind), (n) => epName(show.words, n, "short")) : null;
    const row = (words: { title: string; line: string }, href: string, data: Record<string, string | number>, until?: string) => (
      <NavLink href={href} {...data} className="nd-press mx-4 flex min-h-[64px] items-center gap-3 border-b border-border py-3">
        <IconBox icon={ArrowLeftRight} />
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold leading-tight">{words.title}</b>
          <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
            {until && (
              <>
                Until <b className="whitespace-nowrap font-bold text-foreground">{until}</b> ·{" "}
              </>
            )}
            {words.line}
          </small>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    );
    return (
      <>
        {ahead && row(ahead, waiversAt(behind), { "data-waiver-ahead": behind.length })}
        {/* What's optional is one line, the Games tab's own, put away with a tap. */}
        <IfYouLike show={show} swapsOnly className="mx-4 border-b border-border" />
      </>
    );
  }
  return (
    <>
      {behind.map((g) => (
        <NavLink key={g.leagueId} href={`${paths.showPage(seasonId, "waivers")}?game=${g.leagueId}`} data-waiver-ahead={g.leagueId} className="nd-press mx-4 flex min-h-[64px] items-center gap-3 border-b border-border py-3">
          <IconBox icon={ArrowLeftRight} />
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold leading-tight">
              {g.name} · waivers run <span className="whitespace-nowrap">{lockTime(Date.parse(g.closes!))}</span>
            </b>
            <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
              {[g.soFar ? `${g.soFar === 1 ? "1 spot" : `${g.soFar} spots`} to fill so far` : null, g.window ? `you can swap up to ${g.window.swaps} too` : null, `watch Ep ${g.revealFirst} first`].filter(Boolean).join(" · ")}
            </small>
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      ))}
      {open.map((g) => (
        <NavLink key={g.leagueId} href={`${paths.showPage(seasonId, "waivers")}?game=${g.leagueId}`} data-swap-window={g.leagueId} className="nd-press mx-4 flex min-h-[64px] items-center gap-3 border-b border-border py-3">
          <IconBox icon={ArrowLeftRight} />
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold leading-tight">You can still swap a player in {g.name}</b>
            <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
              Until <b className="whitespace-nowrap font-bold text-foreground">{lockTime(Date.parse(g.closes!))}</b> · {g.window!.left === 1 ? "1 swap" : `${g.window!.left} swaps`} left
            </small>
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      ))}
    </>
  );
}

export function WaiversRanPlate(props: { seasonId: string; show: ShowData }) {
  return (
    <Names seasonId={props.seasonId}>
      <WaiversRanPlateBody {...props} />
    </Names>
  );
}

function WaiversRanPlateBody({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const wv = useSeasonWaivers(seasonId, show.couch?.id ?? null, playsWaivers(show));
  const replay = usePushedPage("waivers-run", ["wv"]);
  const week = unseenRun(wv.data?.games, wv.data?.seen);
  if (!week?.run) return null;
  const mine = week.run.moves.find((m) => m.you && m.outcome === "got" && m.add);
  const sport = show.header?.show.kind === "sport";
  return (
    <section className="mt-[18px] px-4">
      <button
        type="button"
        data-wv-plate
        onClick={() => replay.showWith({ wv: week.leagueId })}
        className="nd-press flex min-h-14 w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate"
      >
        <span className="type-caption -mr-[13px] flex items-center whitespace-nowrap bg-good py-0 pl-[11px] pr-[22px] text-sm tracking-[0.04em] text-good-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
          {sport ? "Waivers" : "New"}
        </span>
        <span className="flex flex-1 flex-col justify-center gap-[3px] py-[7px] pl-5 pr-2.5">
          {/* On a show, what happened in plain words: "waivers" is the Waivers page's (PLAN-tonight-a2 part 4). */}
          <span className="type-caption text-[19px]">{sport ? "Waivers ran" : "The replacements are in"}</span>
          <span className="text-detail text-plate-muted">
            {mine ? "See who you got" : "See who got who"} · {week.name} · after {sport ? "Episode" : "Ep"} {week.run.episode}
          </span>
        </span>
        <span className="grid place-items-center px-3">
          <ChevronRight className="size-5" aria-hidden />
        </span>
      </button>
    </section>
  );
}

/** The run's reveal and page over a show's tabs (Tonight's plate, Episodes' row): the same waivers read, shared. */
export function WaiverOverlays(props: { seasonId: string; show: ShowData }) {
  return (
    <Names seasonId={props.seasonId}>
      <WaiverOverlaysBody {...props} />
    </Names>
  );
}

function WaiverOverlaysBody({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const wv = useSeasonWaivers(seasonId, show.couch?.id ?? null, playsWaivers(show));
  return (
    <>
      <WaiverRunScreen seasonId={seasonId} weeks={wv.data?.games ?? null} />
      <WaiverRunPage weeks={wv.data?.games ?? null} />
    </>
  );
}

// ---------- the page ----------

/**
 * A replacement owed, as a sheet over the screen you're on (a moves run's step, moves-run.tsx): the game's first spot still to claim,
 * in the claim's own sheet (PickSheet), never the Waivers page. Nothing until the game's waivers are read.
 */
export function ReplaceSheet({ show, seasonId, leagueId, bar, onClose }: { show: ShowData; seasonId: string; leagueId: string; bar?: ReactNode; onClose: () => void }) {
  return (
    <Names seasonId={seasonId}>
      <ReplaceSheetBody show={show} seasonId={seasonId} leagueId={leagueId} bar={bar} onClose={onClose} />
    </Names>
  );
}
function ReplaceSheetBody({ show, seasonId, leagueId, bar, onClose }: { show: ShowData; seasonId: string; leagueId: string; bar?: ReactNode; onClose: () => void }) {
  const couchId = show.couch?.id ?? null;
  const data = useSeasonWaivers(seasonId, couchId, true);
  const week = data.data?.games.find((g) => g.leagueId === leagueId) ?? null;
  if (!week) return null;
  // As you go: the faces, a tap and it's done (replace/host.tsx). Picked, it's a step of the run that's been made; with a place still empty, one to come back to.
  if (week.asYouGo) return <OwnPick show={show} seasonId={seasonId} leagueId={leagueId} bar={bar} onClose={(left, made) => (made && runSaved(left > 0), onClose())} />;
  const claimed = new Map(week.spots.map((s) => [s.dropId, s.addIds]));
  const id = week.replace.find((x) => !(claimed.get(x) ?? []).length) ?? week.replace[0];
  const drop = [...week.team, ...week.free].find((f) => f.id === id);
  if (!drop) return null;
  return <PickSheet seasonId={seasonId} show={show} couchId={couchId} week={week} drop={drop} taken={week.spots.filter((s) => s.dropId !== id).map((s) => s.addIds[0])} onClose={onClose} bar={bar} />;
}

export function WaiversScreen(props: { seasonId: string }) {
  return (
    <Names seasonId={props.seasonId}>
      <WaiversScreenBody {...props} />
    </Names>
  );
}

function WaiversScreenBody({ seasonId }: { seasonId: string }) {
  const show = useShow(seasonId);
  const nav = useNav();
  const couchId = show.couch?.id ?? null;
  const data = useSeasonWaivers(seasonId, couchId, !!show.home);
  const asked = useSearchParams().get("game");
  const [game, setGame] = useState<string | null>(asked);
  const week = data.data ? pickGame(data.data.games, game) : null;
  // One that replaces as you go has nothing here: an old link to its waivers goes to the game, with what's yours to pick up over it.
  const gone = data.data?.games.find((g) => g.asYouGo && (g.leagueId === asked || !week));
  const to = gone && `${paths.gamePage(seasonId, gone.leagueId)}?${gone.turn?.open && gone.turn.places.length ? `moves=replace&game=${gone.leagueId}` : "page=replacements"}`;
  const router = useRouter();
  useEffect(() => {
    if (to) router.replace(to);
  }, [to, router]);
  const weeks = (data.data?.games ?? []).filter((g) => !g.asYouGo);
  const name = show.header?.show.name ?? "Show";
  // Opened from a game (?game=), Back names that game, where it goes (lane 3 part 5: "ZT Survivor" over Best Ball's waivers).
  const from = asked ? data.data?.games.find((g) => g.leagueId === asked) : null;
  const back = { label: from ? from.name : name.replace(/^The /, ""), onClick: () => nav.back(paths.show(seasonId), isTabOf(seasonId)) };

  return (
    <>
      {show.header ? (
        <ShowBar
          show={{ seasonId, name, seasonNumber: show.header.seasonNumber, seasonCalled: show.header.seasonCalled, artUrl: show.header.show.artUrl, backdropUrl: show.header.show.backdropUrl }}
          back={back}
          status={
            week && weeks.length < 2 ? (
              <>
                {week.name}
              </>
            ) : null
          }
          title="Waivers"
        />
      ) : (
        <div className="h-24 animate-pulse bg-card" aria-busy />
      )}
      {data.error ? (
        <EmptyState icon={ArrowLeftRight} title="Couldn't load waivers" line={(data.error as Error).message} />
      ) : !data.data || to ? (
        <div aria-busy className="mx-4 mt-6 h-72 animate-pulse rounded-[4px] bg-card" />
      ) : !week ? (
        <EmptyState icon={ArrowLeftRight} title="No waivers here" line="None of your games on this show has replacements or add/drops." />
      ) : (
        <>
          {weeks.length > 1 && (
            // Up to four games wrap, every name whole (lane 3 part 5: "Best Ball Ba" cut at the edge); more scroll, faded at the edge
            // so the rest reads as more, the chosen one scrolled into view.
            <div
              ref={(el) => el?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" })}
              className={`flex gap-2 px-4 pt-4 ${weeks.length > 4 ? "overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)]" : "flex-wrap"}`}
              role="group"
              aria-label="Game"
            >
              {weeks.map((g) => (
                <button
                  key={g.leagueId}
                  type="button"
                  data-wv-game={g.gameName}
                  aria-pressed={g.leagueId === week.leagueId}
                  onClick={() => setGame(g.leagueId)}
                  className={`flex h-9 flex-none items-center gap-2 rounded-[2px] px-3 text-sm font-semibold ${g.leagueId === week.leagueId ? "bg-secondary shadow-[inset_0_2px_0_var(--foreground)]" : "bg-card text-muted-foreground"}`}
                >
                  <i className="size-2.5 rounded-full" style={{ background: gameMark(g.leagueId, g.name).color }} aria-hidden />
                  {g.name}
                </button>
              ))}
            </div>
          )}
          <Week key={week.leagueId} seasonId={seasonId} show={show} week={week} />
        </>
      )}
      <WaiverRunScreen seasonId={seasonId} weeks={data.data?.games ?? null} />
      <WaiverRunPage weeks={data.data?.games ?? null} />
    </>
  );
}

function Week({ seasonId, show, week }: { seasonId: string; show: ShowData; week: WaiverWeek }) {
  const [how, setHow] = useState(false);
  const ran = usePushedPage("waivers-ran", ["wv", "run"]);
  const replay = usePushedPage("waivers-run", ["wv"]);
  // Its Reveal Ep N asks first, as every Reveal does (BACKLOG 524), then plays on Tonight.
  const revealAsk = useRevealAsk(show);
  // Past waivers: the latest week anyone moved in (a quiet week says nothing), else the latest.
  // A week you missed (round e3m) is the one to look back at: it says your own outcome.
  const missedAt = week.missed?.episode ?? (week.missedWindow && !week.window ? week.missedWindow.episode : null);
  const missedRun = missedAt != null ? (week.runs.find((r) => r.episode === missedAt) ?? null) : null;
  const past = missedRun ?? [...week.runs].reverse().find((r) => movesIn(r) > 0) ?? week.run;
  const pastMoves = past ? movesIn(past) : 0;
  const owed = week.stage === "open" && !week.revealFirst && week.over == null && !week.done && week.replace.some((id) => !(week.spots.find((s) => s.dropId === id)?.addIds ?? []).length);
  const rows = (
    <section className="mt-[26px] px-4">
      {week.run && (
        <>
          <button type="button" data-wv-past onClick={() => ran.showWith({ wv: week.leagueId, run: past?.periodId ?? "" })} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left">
            <IconBox icon={Calendar} />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Past waivers</b>
              <small className="block text-detail text-muted-foreground">
                After Episode {past?.episode} · {missedRun ? (week.missed ? "no claim from you" : "you didn't use your add/drops") : `${pastMoves} ${pastMoves === 1 ? "move" : "moves"}`}
              </small>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </button>
          <button type="button" data-wv-replay onClick={() => replay.showWith({ wv: week.leagueId })} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left">
            <IconBox icon={Play} />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Watch the run again</b>
              <small className="block text-detail text-muted-foreground">The way it played when it came in</small>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </button>
        </>
      )}
      <button type="button" data-wv-how onClick={() => setHow(true)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left">
        <IconBox icon={CircleHelp} />
        <span className="min-w-0 flex-1">
          <b className="block text-row font-semibold">How waivers work here</b>
          <small className="block text-detail text-muted-foreground">When moves happen, who picks first</small>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </button>
    </section>
  );
  return (
    <>
      {/* What you let pass (round e3m), above whatever this week is: said once you've seen it. */}
      {(week.missed || (week.missedWindow && !week.window)) && (
        <div className="mt-4 px-3">
          <MissedLine week={week} />
        </div>
      )}
      {/* Somebody to pick leads (place-a-bet-spec.md): the window's own line comes under them, in OpenWeek. */}
      {!week.revealFirst && week.over == null && !week.done && !(week.stage === "open" && week.replace.length > 0) && <WindowHead week={week} show={show} />}
      {week.over != null && !week.revealFirst ? (
        <OverWeek week={week} show={show} />
      ) : week.done ? (
        <Done week={week} show={show} />
      ) : week.revealFirst ? (
        <EmptyState
          icon={ArrowLeftRight}
          title={`${epName(show.words, week.revealFirst)} comes first`}
          line={
            // Round e3m: the week's time is everyone's, and what's owed is said from what you've seen; nothing past your mark.
            <>
              Who you can replace this week would give away who went home.
              {week.soFar > 0 && (
                <span data-wv-so-far={week.soFar} className="mt-2 block text-foreground">
                  From what you&apos;ve seen: <b>{week.soFar === 1 ? "1 spot" : `${week.soFar} spots`}</b> of yours to fill.
                </span>
              )}
              {week.window && (
                <span data-wv-window={week.window.swaps} className="mt-2 block text-foreground">
                  An add/drop window too: up to <b>{week.window.swaps === 1 ? "1 add/drop" : `${week.window.swaps} add/drops`}</b>, optional.
                </span>
              )}
              {week.closes && (
                <span data-wv-closes className="mt-2 block text-foreground">
                  Claims run <b>{lockTime(Date.parse(week.closes))}</b>.{week.soFar > 0 ? (week.fallback ? " No claim by then? The free castaway with the most points comes in." : week.soFar > 1 ? " No claim by then? The spots stay empty." : " No claim by then? The spot stays empty.") : ""}
                </span>
              )}
            </>
          }
          action={
            <>
              <WatchOrSeen show={show} n={week.revealFirst} yellow seen={{ "data-waivers-reveal": week.revealFirst }} onSeen={() => revealAsk.ask(week.revealFirst!)} />
              {revealAsk.node}
            </>
          }
        />
      ) : week.stage === "open" && (week.replace.length || week.swapsAllowed) ? (
        <OpenWeek seasonId={seasonId} show={show} week={week} />
      ) : week.stage === "processed" ? (
        <RanWeek seasonId={seasonId} week={week} show={show} />
      ) : (
        <Quiet week={week} show={show} />
      )}
      {!week.revealFirst && week.over == null && !owed && <FreePool week={week} />}
      {!week.revealFirst && rows}
      <WaiversHow open={how} onOpenChange={setHow} how={week.how} gameName={week.name} />
      <div className="h-28" />
    </>
  );
}


/**
 * The waiver week's head (lane 2, l2-shape.md §E; the user's three questions, 2026-12-19: "Im not confident if or when a waiver
 * period is open and/or if I'm able to pickup players as they are eliminated and if the player pool is shared or exclusive"): whether
 * it's open and until when, drawn on the way to the next episode (now, when claims run, the episode), then what you may do, in words.
 */
function WindowHead({ week, show, under = false }: { week: WaiverWeek; show: ShowData; /** Under somebody to pick, who say what's owed and who picks before you. */ under?: boolean }) {
  const now = useNow(false);
  const due = week.stage === "open" && week.period?.due ? Date.parse(week.period.due) : null;
  const until = week.stage === "processed" && week.freeAgency && week.period?.until ? Date.parse(week.period.until) : null;
  const air = show.upNext?.airAt ? Date.parse(show.upNext.airAt) : null;
  const pos = week.order.findIndex((o) => o.you) + 1;
  const swaps = week.stage === "open" ? Math.max(0, week.swapsLeft - week.spots.filter((s) => !week.outIds.includes(s.dropId)).length) : 0;
  // Open but nothing of yours to do: the quiet card below says it ("Nothing to do until after Ep 6"), never "Open" over it.
  if (week.stage === "open" && !week.replace.length && !week.swapsAllowed) return null;
  const head =
    due != null ? `Open until ${lockTime(due, now)}` : week.stage === "processed" ? (until != null ? `Claims ran · free agency until ${lockTime(until, now)}` : "Claims ran") : week.nextWindow ? `Next window opens after Ep ${week.nextWindow}` : "Closed for now";
  const can = [
    !under && week.stage === "open" && week.replace.length ? `${week.replace.length} to replace` : null,
    swaps ? `You may swap ${swaps} ${swaps === 1 ? "player" : "players"} for anyone free` : null,
    !under && week.stage === "open" && !week.shared && pos > 0 ? `You're ${ordinal(pos)} in line of ${week.order.length}` : null,
    // The user's third question in the first view (lane 2 part 3's cold read found it only at Who's free, below the fold).
    week.stage === "open" ? (week.shared ? "anyone can have anyone" : "one team each") : null,
  ].filter(Boolean);
  // Now, when claims run, and the next episode, spaced by time; the open stretch in Good, the rest a hairline.
  const end = air != null && due != null && air > due ? air : null;
  const at = end != null && due != null ? Math.min(0.8, Math.max(0.2, (due - now) / (end - now))) : null;
  return (
    <section data-wv-head-window={week.stage} className="mt-4 px-4">
      <b className="type-head block">{head}</b>
      {at != null && end != null && (
        // The episode is said above the track's end, now and the claims under it, so the three never meet at 390.
        <div aria-hidden data-wv-track className="relative mt-2 h-[58px]">
          <small className="absolute right-0 top-0 whitespace-nowrap text-detail text-muted-foreground">Ep {show.upNext?.number} · {airTime(end)}</small>
          <span className="absolute left-0 top-[25px] h-1 rounded-full bg-good" style={{ width: `${at * 100}%` }} />
          <span className="absolute right-0 top-[26px] h-0.5 bg-border" style={{ left: `${at * 100}%` }} />
          <span className="absolute left-0 top-[21px] size-3 rounded-full border-2 border-background bg-good" />
          <span className="absolute top-[18px] h-[18px] w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${at * 100}%` }} />
          <span className="absolute right-0 top-[21px] size-3 rounded-full bg-muted-foreground" />
          <small className="absolute left-0 top-[40px] text-[12.5px] font-semibold text-good">Now</small>
          <small className="absolute top-[40px] -translate-x-1/2 whitespace-nowrap text-[12.5px] font-semibold text-foreground" style={{ left: `${at * 100}%` }}>Claims run</small>
        </div>
      )}
      {can.length > 0 && <p className="mt-1 text-detail leading-snug text-muted-foreground">{can.join(" · ")}</p>}
    </section>
  );
}

/**
 * Who's free, shown rather than told (the user's third question): an exclusive game's free castaways, then the taken ones greyed with
 * their team's face on the photo's corner and "Riley's"; a shared game's free castaways with every holder's face stacked on theirs.
 */
/** Whoever holds a castaway, their faces stacked on the photo's corner (Who's free and the claim sheet: lane 2, the user's third
 *  question). */
function HolderFaces({ who }: { who: WaiverWeek["holders"][string] }) {
  if (!who?.length) return null;
  return (
    <span data-wv-holders className="pointer-events-none absolute -bottom-1 -right-1 flex">
      {who.slice(0, 3).map((h, i) => (
        <span key={h.playerId} className={`rounded-full outline-2 outline-background ${i ? "-ml-1.5" : ""}`}>
          <Avatar id={h.userId ?? h.playerId} name={h.name} size={20} />
        </span>
      ))}
      {who.length > 3 && <small className="-ml-1 grid size-5 place-items-center rounded-full bg-secondary text-[10px] font-bold">+{who.length - 3}</small>}
    </span>
  );
}

/** One castaway in a pool of faces: free with their points, or taken, greyed, with whose ("Riley's"). */
function PoolTile({ f, week, taken }: { f: WaiverFace; week: WaiverWeek; taken: boolean }) {
  const nm = useContext(CastNames);
  const who = week.holders[f.id] ?? [];
  return (
    <li data-wv-pool={taken ? "taken" : "free"} className="flex w-[72px] flex-col items-center gap-1">
      <span className="relative">
        <Face src={f.photo} name={f.name} className={`size-14 rounded-[3px] ${taken ? "opacity-55 grayscale" : ""}`} />
        <HolderFaces who={who} />
      </span>
      <span className={`w-full text-center text-detail font-semibold ${taken ? "text-muted-foreground" : ""}`}>
        <FitName px={13}>{nm(f.name).replace(/ D\/ST$/, "")}</FitName>
      </span>
      <small className="-mt-1 w-full truncate text-center text-[12px] text-muted-foreground">{taken ? `${first(who[0]?.name ?? "Someone")}'s` : `${Math.round(f.points * 10) / 10} points`}</small>
    </li>
  );
}

function FreePool({ week }: { week: WaiverWeek }) {
  if (!week.free.length && !week.taken.length) return null;
  const MAX = 8;
  const tile = (f: WaiverFace, taken: boolean) => <PoolTile key={f.id} f={f} week={week} taken={taken} />;
  return (
    <section data-wv-free-pool={week.shared ? "shared" : "exclusive"} className="mt-[22px] px-4">
      <SectionHead title="Who's free" aside={week.shared ? "Anyone can have anyone" : "One team each"} flush />
      <ul className="flex flex-wrap gap-x-1.5 gap-y-3">{week.free.slice(0, MAX).map((f) => tile(f, false))}</ul>
      {week.free.length > MAX && <p className="mt-2 text-detail text-muted-foreground">+{week.free.length - MAX} more free</p>}
      {week.taken.length > 0 && (
        <>
          <p className="type-label mb-2 mt-4 text-muted-foreground">Taken</p>
          <ul className="flex flex-wrap gap-x-1.5 gap-y-3">{week.taken.slice(0, MAX).map((f) => tile(f, true))}</ul>
          {week.taken.length > MAX && <p className="mt-2 text-detail text-muted-foreground">+{week.taken.length - MAX} more taken</p>}
        </>
      )}
    </section>
  );
}

/** Each person's points by episode and how far they count: a game scored by moments its own (the week's faces carry them: the
 *  season's stats read the couch's first moments game's table, lane 3 part 5), else the season's stats read (the picker's). */
function useEpisodePoints(seasonId: string, couchId: string | null, week: WaiverWeek) {
  const own = week.weeksThrough != null;
  const stats = useSeasonStats(seasonId, couchId, null, !own);
  const d = stats.data;
  const by = new Map((d?.cast ?? []).map((c) => [c.name, c]));
  const faces = new Map([...week.team, ...week.free, ...week.taken].map((f) => [f.name, f]));
  const through = own ? week.weeksThrough! : (d?.through ?? 0);
  /** Their last eight episodes' points (null once they were out). */
  const weeks = (name: string): (number | null)[] => {
    if (own) return faces.get(name)?.weeks ?? [];
    const c = by.get(name);
    if (!c || !through) return [];
    return c.perEp.slice(Math.max(0, through - 8), through);
  };
  return { through, weeks, points: (f: WaiverFace) => (own ? f.points : (by.get(f.name)?.points ?? f.points)) };
}

/** One person's points by episode as bars, on the scale every row on the page shares, in one column at the same place on every
 *  row so they compare down the page: the latest episode full, the ones before it a step back, a baseline under them all. */
function WeekBars({ values, max }: { values: (number | null)[]; max: number }) {
  const said = values.map((v) => (v == null ? "out" : String(Math.round(v * 10) / 10))).join(", ");
  return (
    <span role={values.length ? "img" : undefined} aria-label={values.length ? `Points by episode: ${said}` : undefined} data-week-bars className="flex h-[26px] w-[76px] flex-none items-end justify-end gap-[3px] border-b border-border">
      {values.map((v, i) => (
        <i
          key={i}
          className={`block w-[7px] rounded-t-[1px] ${v == null ? "" : v < 0 ? "bg-chart-1" : i === values.length - 1 ? "bg-foreground" : "bg-foreground/55"}`}
          style={{ height: v == null || v === 0 ? 0 : v < 0 ? 3 : Math.max(3, Math.round((v / max) * 24)) }}
        />
      ))}
    </span>
  );
}

/** The bars' section aside: which episodes they show, or that nobody has points yet (then the bars stay out). */
function barsAside(through: number, any: boolean): string {
  if (!any) return "No points yet";
  const from = Math.max(1, through - 7);
  return from === through ? `Points, Ep ${through}` : `Points by episode, ${from}–${through}`;
}

/** A person on the page: their face and name open their sheet; their line; their weeks; one action at the right. */
/** A stat in the rulebook's full words ("Won the Immunity challenge"; docs/PLAN-watch-along-split.md W7: a show's columns are never
 *  its short names), else its own name. */
function statName(d: SeasonStats | undefined, key: string, name: string): string {
  return d?.table.names?.[key]?.label ?? name;
}

function PersonRow({ f, line, bars, action, onOpen }: { f: WaiverFace; line: ReactNode; bars: ReactNode; action?: ReactNode; onOpen: () => void }) {
  return (
    <div data-wv-row={f.name} className="flex min-h-[64px] items-center gap-3 border-t border-border py-2 first:border-t-0">
      <button type="button" data-wv-open={f.name} onClick={onOpen} className="nd-press flex min-w-0 flex-1 items-center gap-3 text-left">
        <Face src={f.photo} name={f.name} out={f.out != null} className="size-12 flex-none rounded-[3px]" />
        <span className="min-w-0 flex-1">
          {/* A long name wraps to two lines rather than losing its surname to the bars' column. */}
          <b className="line-clamp-2 block text-body leading-tight">{f.name}</b>
          <small className="mt-0.5 block truncate text-detail text-muted-foreground">{line}</small>
        </span>
        {bars}
      </button>
      {action}
    </div>
  );
}

/** The week's move, the strip's object (a caption plate with its tag): yellow while it's owed, the quiet panel once it's in. */
function MovePlate({ due, tag, title, line, onTap, done }: { due: boolean; tag: ReactNode; title: string; line: string; onTap?: () => void; done?: boolean }) {
  const body = (
    <>
      <span
        className={`type-caption -mr-[13px] flex flex-none items-center gap-1.5 whitespace-nowrap py-0 pl-[11px] pr-[22px] text-row tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)] ${
          due ? "bg-chyron text-chyron-foreground" : "bg-secondary text-foreground"
        }`}
      >
        {done && <Check className="size-4 text-good" strokeWidth={3} aria-hidden />}
        {tag}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] py-2.5 pl-5 pr-1">
        <b data-wv-head className="text-[18px] font-bold leading-tight">
          {title}
        </b>
        <small className={`text-body-small leading-tight ${due ? "text-plate-muted" : "text-muted-foreground"}`}>{line}</small>
      </span>
      {onTap && (
        <span className="grid flex-none place-items-center px-2.5">
          <ChevronRight className={`size-5 ${due ? "" : "text-muted-foreground"}`} aria-hidden />
        </span>
      )}
    </>
  );
  const cls = `flex min-h-[64px] w-full items-stretch overflow-hidden rounded-[3px] text-left ${due ? "bg-plate text-plate-foreground shadow-plate" : "bg-card text-foreground outline-1 -outline-offset-1 outline-border"}`;
  return onTap ? (
    <button type="button" data-wv-plate={due ? "due" : "set"} onClick={onTap} className={`nd-press ${cls}`}>
      {body}
    </button>
  ) : (
    <div data-wv-plate={due ? "due" : "set"} className={cls}>
      {body}
    </div>
  );
}

/** Their card, with the week's action at its foot; opened at the game whose waivers these are. */
function WaiverFaceSheet({ seasonId, show, leagueId, face, onClose, foot }: { seasonId: string; show: ShowData; leagueId: string; face: WaiverFace | null; onClose: () => void; foot: ReactNode }) {
  const role = useContext(CastRoles);
  const [last, setLast] = useState(face);
  if (face && face !== last) setLast(face);
  const f = face ?? last;
  // The card's own doors (a holder, a compare) open over it, as levels of one path (game-sheets.tsx).
  const drill = useGameDrill(show);
  const from = useMemo(() => ({ game: leagueId }), [leagueId]);
  const league = show.header?.sportsLeague;
  const at = { show, seasonId, from, go: drill, foot, open: !!face, onOpenChange: (o: boolean) => !o && onClose() };
  return (
    <>
      {f && (league ? <AthleteFace key={f.id} {...at} league={league} who={{ name: f.name, role: role(f.name), photo: f.photo, team: f.group?.name ?? null }} /> : <ShowFace key={f.id} {...at} name={f.name} photo={f.photo} />)}
      {drill.sheets}
    </>
  );
}

/**
 * An owed spot, as the page's move (the user, 2026-11-16: "it's not clear at first who I'm replacing because the picture of Carter
 * isn't there... I'd rather the Swap button exist and it bring up Who comes in for Carter"): who's leaving, by face, the deadline
 * once, and Swap (the page's one yellow) opening the picker. Once claimed, the quiet panel: who's leaving, who comes in, Change.
 */
/** A week that ran with a spot of yours owed and no claim in (round e3m): said once you've seen its episode, above this week's. */
function MissedLine({ week }: { week: WaiverWeek }) {
  // A swap window you let pass (the user, 2026-12-10), said until the next one opens.
  const win = week.missedWindow && !week.window ? week.missedWindow : null;
  if (!week.missed && !win) return null;
  return (
    <>
      {week.missed && (
        <p data-wv-missed={week.missed.episode} className="flex items-start gap-2 px-1 pb-1 text-detail leading-snug text-muted-foreground">
          <Info className="mt-0.5 size-4 flex-none" aria-hidden />
          Ep {week.missed.episode}&apos;s waivers ran without a claim from you: no one came in
        </p>
      )}
      {win && (
        <p data-wv-missed-window={win.episode} className="flex items-start gap-2 px-1 pb-1 text-detail leading-snug text-muted-foreground">
          <Info className="mt-0.5 size-4 flex-none" aria-hidden />
          Ep {win.episode}&apos;s add/drop window closed: you didn&apos;t use your {win.swaps === 1 ? "add/drop" : `${win.swaps} add/drops`} · {week.nextWindow ? `next window after Ep ${week.nextWindow}` : "no more windows on the schedule"}
        </p>
      )}
    </>
  );
}

function SpotPlate({ out, add, line, onSwap, onFace, lead = true, spot = false, first1 = false }: { /** Somebody picks before you, so it's your pick and not yet yours (the cold read: "comes in" said as done). */ first1?: boolean;  out: WaiverFace; add: WaiverFace | null; line: string; onSwap: () => void; onFace?: (f: WaiverFace) => void; lead?: boolean; spot?: boolean }) {
  const nm = useContext(CastNames);
  const due = !add;
  // The grey lift with the chyron's edge for a spot to fill, never a white plate (round e3r §7, the No White Blocks Rule); one yellow
  // Swap on the screen, the first spot's (the One Chyron Rule), the rest the quiet button.
  return (
    <div
      data-wv-plate={due ? "due" : "set"}
      data-wv-spot={out.name}
      className={`flex min-h-[76px] items-center gap-3 rounded-[3px] py-2.5 pl-2.5 pr-3 ${due ? "bg-secondary text-foreground shadow-[inset_0_0_0_1px_var(--edge)]" : "bg-card text-foreground outline-1 -outline-offset-1 outline-border"}`}
    >
      {add ? (
        // Claimed: who comes in, with who's leaving small and faded at its corner (room for the words beside them).
        <button type="button" data-door-cast={add.name} aria-label={`${add.name}: their season`} onClick={() => onFace?.(add)} disabled={!onFace} className="nd-press relative flex-none pb-2 pr-2">
          <Face src={add.photo} name={add.name} className="size-14 rounded-[3px]" />
          <Face src={out.photo} name={out.name} out className="absolute bottom-0 right-0 size-7 rounded-[2px] outline-2 outline-card" />
        </button>
      ) : (
        <button type="button" data-door-cast={out.name} aria-label={`${out.name}: their season`} onClick={() => onFace?.(out)} disabled={!onFace} className="nd-press flex-none">
          <Face src={out.photo} name={out.name} out className="size-14 rounded-[3px]" />
        </button>
      )}
      <span className="min-w-0 flex-1">
        <b data-wv-head className="block text-[17px] font-bold leading-tight">
          {/* Only when short (round e3m): a spot to fill, named by whose it was, not a fresh exit to replace. */}
          {add ? (first1 ? `Your pick: ${nm(add.name)}, for ${nm(out.name)}` : `${nm(add.name)} comes in for ${nm(out.name)}`) : spot ? `Fill ${nm(out.name)}'s spot` : `${nm(out.name)} went home`}
        </b>
        <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{line}</small>
      </span>
      <Btn tone={due && lead ? "must" : "optional"} data-swap={out.name} className="h-11 min-w-[84px] flex-none px-3.5" onClick={onSwap}>
        {due ? "Pick" : "Change"}
      </Btn>
    </div>
  );
}

/** An owed spot in Your team: a blank slot (dashed), the team's shape kept; once claimed, who's coming in, faded till it runs.
 *  No button: the plate's Swap is the move (a tap here opens the same picker). */
function SlotRow({ out, add, until, onTap }: { out: WaiverFace; add: WaiverFace | null; until: string | null; onTap: () => void }) {
  const nm = useContext(CastNames);
  return (
    <button type="button" data-wv-slot={out.name} onClick={onTap} className="nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
      <span className="grid size-12 flex-none place-items-center overflow-hidden rounded-[3px] bg-card outline-1 -outline-offset-1 outline-border">
        {add ? <Face src={add.photo} name={add.name} className="size-full opacity-55" /> : <Plus className="size-5 text-muted-foreground" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <b className={`block text-body leading-tight ${add ? "" : "text-muted-foreground"}`}>{add ? `${nm(add.name)}, coming in` : "Open spot"}</b>
        <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{add ? `for ${nm(out.name)}${until ? ` · from ${until}` : ""}` : `${nm(out.name)}'s · out Ep ${out.out ?? "?"}`}</small>
      </span>
    </button>
  );
}

const FIRST_FEW = 4;
/**
 * Somebody of yours went home (docs/design-round/place-a-bet-spec.md; BACKLOG 705): that, said as what to do, then the free people right under
 * it, best first, each with their points and why they're worth it. A tap picks (your private claim: it can change until it runs), Undo in
 * its toast. Everyone free, ranked any way, and backups are the sheet's (PickSheet), a tap on.
 */
function PickSomeone({ out, week, taken, pts, when, comesIn, empty, onAll, onFace }: { out: WaiverFace; week: WaiverWeek; taken: string[]; pts: ReturnType<typeof useEpisodePoints>; when: string; /** Who'd come in with nobody picked. */ comesIn: string | null; /** Nobody would: the spot stays empty. */ empty: boolean; onAll: () => void; onFace: (f: WaiverFace) => void }) {
  const nm = useContext(CastNames);
  const role = useContext(CastRoles);
  const after = useAfterWaivers();
  const [going, setGoing] = useState<string | null>(null);
  const picking = useAction();
  const free = week.free
    .filter((f) => !taken.includes(f.id))
    .map((f) => ({ f, total: pts.points(f), last: [...pts.weeks(f.name)].reverse().find((v) => v != null) ?? null }))
    .sort((a, b) => b.total - a.total || (b.last ?? 0) - (a.last ?? 0) || a.f.name.localeCompare(b.f.name));
  const pos = week.shared ? -1 : week.order.findIndex((o) => o.you);
  const ahead = pos > 0 ? week.order.slice(0, pos).map((o) => o.name) : [];
  const pick = async (f: WaiverFace) => {
    setGoing(f.id);
    try {
      await write.pick(week.leagueId, out.id, [f.id]);
      await after();
      toast(ahead.length ? `Your pick: ${nm(f.name)}` : `${nm(f.name)} comes in for ${nm(out.name)}`, { undo: () => void write.pick(week.leagueId, out.id, []).then(after, (e: Error) => toast.quiet(e.message)) });
    } catch (e) {
      setGoing(null);
      throw e;
    }
  };
  return (
    <section data-wv-pick={out.name} className="mt-4 px-4">
      <div className="flex items-center gap-3">
        <button type="button" data-door-cast={out.name} aria-label={`${out.name}: their season`} onClick={() => onFace(out)} className="nd-press flex-none">
          <Face src={out.photo} name={out.name} out className="size-14 rounded-[3px]" />
        </button>
        <span className="min-w-0">
          <b data-wv-head className="type-section block text-balance">{`${nm(out.name)} went home. Pick someone new`}</b>
          {when && <small className="mt-1 block text-detail text-muted-foreground">{when.charAt(0).toUpperCase() + when.slice(1)}</small>}
        </span>
      </div>
      {free.length ? (
        <ul className="mt-3 border-t border-border">
          {free.slice(0, FIRST_FEW).map(({ f, total }) => {
            const why = whyWorth(f.id, free.map((x) => ({ id: x.f.id, total: x.total, last: x.last, tag: x.f.tag })), week.weeksThrough != null || !role(f.name) ? "episode" : "game");
            return (
              <li key={f.id} className="relative flex items-center gap-3 border-b border-border">
                <button type="button" data-door-cast={f.name} aria-label={`${f.name}: their season`} onClick={() => onFace(f)} className="nd-press flex-none py-2">
                  <Face src={f.photo} name={f.name} className="size-12 rounded-[3px]" />
                </button>
                <span className="pointer-events-none absolute left-0 top-1/2 size-12 -translate-y-1/2 [&>button]:pointer-events-auto">
                  <WhoMark small name={nm(f.name)} onOpen={() => onFace(f)} />
                </span>
                <button type="button" data-wv-bring={f.name} disabled={!!going} aria-busy={going === f.id || undefined} onClick={() => void picking.run(() => pick(f))} className="nd-press flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-body font-semibold leading-tight">{nm(f.name)}</b>
                    <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">{[why, why ? null : [role(f.name), f.group?.name].filter(Boolean).join(" · ") || null].filter(Boolean).join(" · ")}</small>
                    {f.id === comesIn && <small data-wv-comes-in className="mt-0.5 block text-detail font-semibold text-foreground">Comes in if you don&rsquo;t pick</small>}
                  </span>
                  <span className="flex-none text-right">
                    <b className="type-num block text-num leading-none">{Math.round(total * 10) / 10}</b>
                    <small className="text-badge text-muted-foreground">points</small>
                  </span>
                  <span className={`grid h-10 w-[68px] flex-none place-items-center rounded-[3px] text-body-small font-bold ${going === f.id ? "bg-secondary shadow-[inset_0_3px_0_var(--foreground)]" : "bg-secondary outline-1 -outline-offset-1 outline-edge"}`}>{going === f.id ? <Check className="chip-land size-5 stroke-[3]" aria-label="Picked" /> : "Pick"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-[3px] bg-card p-3 text-body-small text-muted-foreground">Nobody&rsquo;s free right now.</p>
      )}
      {free.length > 0 && (
        <button type="button" data-swap={out.name} data-wv-all onClick={onAll} className="nd-press flex min-h-12 w-full items-center justify-between text-left text-row font-semibold">
          {free.length > FIRST_FEW ? `Everyone free · ${free.length}` : week.shared ? "Compare them" : "Compare them, or choose backups"}
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </button>
      )}
      {ahead.length > 0 && (
        <p data-wv-ahead className="text-detail leading-snug text-muted-foreground">
          {`${ahead.length > 3 ? `${ahead.length} people pick` : `${names(ahead)} ${ahead.length > 1 ? "pick" : "picks"}`} before you. If yours is taken, you get the best one left.`}
        </p>
      )}
      {!comesIn && empty && <p className="mt-1 text-detail text-muted-foreground">Nobody comes in if you don&rsquo;t pick.</p>}
    </section>
  );
}

function OpenWeek({ seasonId, show, week }: { seasonId: string; show: ShowData; week: WaiverWeek }) {
  const nm = useContext(CastNames);
  const role = useContext(CastRoles);
  const [picking, setPicking] = useState<string | null>(null);
  const [looking, setLooking] = useState<WaiverFace | null>(null);
  const now = useNow(false);
  const pts = useEpisodePoints(seasonId, show.couch?.id ?? null, week);
  const spots = new Map(week.spots.map((s) => [s.dropId, s.addIds]));
  const byId = new Map([...week.team, ...week.free].map((f) => [f.id, f]));
  const picked = (id: string) => (spots.get(id)?.length ?? 0) > 0;
  const place = week.shared ? -1 : week.order.findIndex((o) => o.you);
  const ahead = place > 0 ? week.order.slice(0, place).map((o) => o.name) : [];
  const open = week.replace.filter((id) => !picked(id));
  // The first of yours with nobody picked for them: they lead the page, the free people right under them.
  const lead = open.length ? (byId.get(open[0]) ?? null) : null;
  const swapSpots = week.spots.filter((s) => !week.outIds.includes(s.dropId));
  const left = Math.max(0, week.swapsLeft - swapSpots.length);
  const total = week.spots.length;
  const nameOf = (id: string) => nm(byId.get(id)?.name ?? "someone");
  const due = week.period?.due ? Date.parse(week.period.due) : null;
  const until = due != null ? lockTime(due, now) : null;
  const episode = week.period?.episode ?? null;
  // When a claim plays, in episodes, as the game page says it (round e3r: league-moments.tsx claimPlays).
  const plays = claimPlays(show, week.leagueId, week.period?.due);
  // Your team: whoever's on a plate above is a blank slot here, the team's shape kept (the user, 2026-11-16).
  const team = week.team;
  const max = Math.max(1, ...team.flatMap((f) => pts.weeks(f.name).map((v) => v ?? 0)));
  const anyPoints = team.some((f) => pts.weeks(f.name).some((v) => (v ?? 0) !== 0));
  const bars = (f: WaiverFace) => (anyPoints ? <WeekBars values={pts.weeks(f.name)} max={max} /> : null);
  const pointsLine = (f: WaiverFace) => [role(f.name), f.group?.name, `${Math.round(pts.points(f) * 10) / 10} points`].filter(Boolean).join(" · ");
  // The game page's words (round e3r check: two phrasings of one promise).
  // Who comes in with no claim, shown rather than the rule (the main session, lane 2 part 3: "Grandma reads who she'd get, not how
  // it's chosen"): today's free castaway with the most points, the one the fallback would take now.
  const comesIn = week.fallback ? ([...week.free].sort((a, b) => b.points - a.points)[0] ?? null) : null;
  const fallback = comesIn ? `No claim? ${first(nm(comesIn.name))} comes in${until ? ` ${until}` : ""}` : week.fallback ? `No claim by ${until ?? "then"}? The free castaway with the most points comes in.` : `No claim by ${until ?? "then"}? ${week.replace.filter((id) => !(spots.get(id) ?? []).length).length > 1 ? "The spots stay empty." : "The spot stays empty."}`;

  return (
    <>
      {lead && (
        <PickSomeone
          key={lead.id}
          out={lead}
          week={week}
          taken={week.spots.filter((s) => s.dropId !== lead.id).map((s) => s.addIds[0])}
          pts={pts}
          when={[plays, until ? `pick by ${until}` : null].filter(Boolean).join(" · ")}
          comesIn={open.length === 1 ? (comesIn?.id ?? null) : null}
          empty={!week.fallback}
          onAll={() => setPicking(lead.id)}
          onFace={setLooking}
        />
      )}
      <section data-wv-week="open" className="mt-4 flex flex-col gap-2 px-3 empty:hidden">
        {week.replace.length ? (
          week.replace.map((id) => {
            const out = byId.get(id);
            if (!out || id === lead?.id) return null;
            const adds = spots.get(id) ?? [];
            const add = adds[0] ? (byId.get(adds[0]) ?? null) : null;
            const line = add
              ? [adds.length > 1 ? `Backup${adds.length > 2 ? "s" : ""}: ${adds.slice(1).map(nameOf).join(", ")}` : week.shared ? null : ahead.length ? `${ahead.length > 2 ? `${ahead.length} people pick` : `${names(ahead)} ${ahead.length > 1 ? "pick" : "picks"}`} first; if ${nm(add.name)}'s taken, you get the best one left` : null, until ? `change until ${until}` : null, plays].filter(Boolean).join(" · ")
              : [week.needs, week.spotsRule ? `Out in Ep ${out.out ?? episode}` : "Pick a replacement", plays].filter(Boolean).join(" · ");
            return <SpotPlate key={id} out={out} add={add} line={line} lead={false} first1={ahead.length > 0} spot={week.spotsRule} onSwap={() => setPicking(id)} onFace={setLooking} />;
          })
        ) : total ? (
          <MovePlate due={false} done tag={episode ? `Ep ${episode}` : "In"} title={`${total} add/drop${total === 1 ? "" : "s"} in`} line={until ? `Change anything until ${until}` : "Change anything until they run"} />
        ) : (
          <MovePlate due={false} tag={episode ? `Ep ${episode}` : "Add/drop"} title={`Any add/drops? ${left} this week`} line={until ? `Optional · until ${until}` : "Optional"} />
        )}
        {open.length > 1 && (
          <p data-wv-fallback className="flex items-start gap-2 px-1 pt-1 text-detail leading-snug text-muted-foreground">
            {comesIn ? <Face src={comesIn.photo} name={comesIn.name} className="size-6 flex-none rounded-[2px]" /> : <Zap className="mt-0.5 size-4 flex-none" aria-hidden />}
            <span className="self-center">{fallback}</span>
          </p>
        )}
        {/* Owed a replacement in an add/drop window (round e3m): the window is said too, not left to the Drop buttons below. */}
        {week.replace.length > 1 && left > 0 && !lead && (
          <p data-wv-window-too={left} className="flex items-start gap-2 px-1 pt-1 text-detail leading-snug text-muted-foreground">
            <ArrowLeftRight className="mt-0.5 size-4 flex-none" aria-hidden />
            An add/drop window too: {left === 1 ? "1 add/drop" : `${left} add/drops`} left, optional · Drop one of yours below
          </p>
        )}
      </section>
      {week.replace.length > 0 && <WindowHead week={week} show={show} under />}

      {team.length > 0 && (
        <section className="mt-[22px] px-4">
          <SectionHead title="Your team" aside={anyPoints ? barsAside(pts.through, true) : left && week.replace.length ? `${left} add/drop${left === 1 ? "" : "s"} left` : undefined} flush />
          <div className="flex flex-col">
            {team.map((f) => {
              const adds = spots.get(f.id) ?? [];
              if (week.replace.includes(f.id)) {
                const add = adds[0] ? (byId.get(adds[0]) ?? null) : null;
                return <SlotRow key={f.id} out={f} add={add} until={until} onTap={() => setPicking(f.id)} />;
              }
              const out = f.out != null;
              const going = adds.length > 0 && !out;
              return (
                <div key={f.id}>
                  <PersonRow
                    f={f}
                    line={out ? <span className="font-semibold text-live">Out · Ep {f.out}</span> : pointsLine(f)}
                    bars={out ? null : bars(f)}
                    onOpen={() => setLooking(f)}
                    action={
                      going ? (
                        <span className="type-label w-[88px] flex-none text-center text-muted-foreground">Going</span>
                      ) : !out && left > 0 ? (
                        <Btn data-swap={f.name} className="h-10 min-w-[88px] flex-none px-3" onClick={() => setPicking(f.id)}>
                          Drop
                        </Btn>
                      ) : (
                        // The bar column stays where the other rows put it.
                        <span className="w-[88px] flex-none" aria-hidden />
                      )
                    }
                  />
                  {going && (
                    <button type="button" data-wv-in={f.name} onClick={() => setPicking(f.id)} className="nd-press mb-2 flex w-full items-center gap-2.5 rounded-[3px] bg-card p-2 text-left">
                      <Face src={byId.get(adds[0])?.photo ?? null} name={byId.get(adds[0])?.name} className="size-10 flex-none rounded-[3px]" />
                      <span className="min-w-0 flex-1">
                        <b className="block text-row">{nm(byId.get(adds[0])?.name ?? "someone")} comes in</b>
                        <small className="block text-detail text-muted-foreground">
                          Optional add/drop{adds.length > 1 ? ` · backup${adds.length > 2 ? "s" : ""}: ${adds.slice(1).map(nameOf).join(", ")}` : ""}
                        </small>
                      </span>
                      <span className="text-body-small font-bold">Change</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <Order week={week} due={week.period?.due ?? null} />

      {picking && (
        <PickSheet
          seasonId={seasonId}
          show={show}
          couchId={show.couch?.id ?? null}
          week={week}
          drop={byId.get(picking)!}
          taken={week.spots.filter((s) => s.dropId !== picking).map((s) => s.addIds[0])}
          onClose={() => setPicking(null)}
        />
      )}
      <WaiverFaceSheet
        seasonId={seasonId}
        show={show}
        leagueId={week.leagueId}
        face={looking}
        onClose={() => setLooking(null)}
        foot={(() => {
          const f = looking;
          if (!f || f.out != null || left <= 0 || spots.get(f.id)?.length || !week.team.some((t) => t.id === f.id)) return null;
          return (
            <Btn
              wide
              data-wv-sheet-swap
              onClick={() => {
                setLooking(null);
                setPicking(f.id);
              }}
            >
              Drop {nm(f.name)}
            </Btn>
          );
        })()}
      />
    </>
  );
}

/** Picking order (exclusive games: in a shared one nobody can take anyone from you): one line of faces, you marked, its rule. */
function Order({ week, due }: { week: WaiverWeek; due: string | null }) {
  if (week.shared || !week.order.length) return null;
  const rule = week.orderBy === "leastPoints" ? "Fewest points picks first" : week.orderBy === "mostPoints" ? "Most points picks first" : "Picking order rolls each week";
  return (
    <section data-wv-order className="mt-[22px] px-4">
      <SectionHead title="Picking order" flush />
      <ol className="flex flex-wrap gap-1.5">
        {week.order.map((p, i) => (
          <li key={p.playerId} data-you={p.you || undefined} className={`flex h-9 items-center gap-1.5 rounded-[3px] pl-1.5 pr-2.5 text-body-small ${p.you ? "bg-secondary font-bold shadow-[inset_0_2px_0_var(--foreground)]" : "bg-card"}`}>
            <span className={`type-num w-3.5 text-center text-num-row ${p.you ? "" : "text-muted-foreground"}`}>{i + 1}</span>
            <Avatar id={p.userId ?? p.playerId} name={p.name} size={24} />
            {p.you ? "You" : p.name}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-detail leading-snug text-muted-foreground">
        {rule} · claims stay private until {due ? airTime(Date.parse(due)) : "they run"}
      </p>
    </section>
  );
}

/** Someone who can't score any more (lane 7 part 12): no claim to make, and why, over the last moves anyone made. */
function Done({ week, show }: { week: WaiverWeek; show: ShowData }) {
  const drill = useGameDrill(show);
  const last = [...week.runs].reverse().find((r) => movesIn(r) > 0) ?? null;
  return (
    <>
      <section data-wv-week="done" className="mt-4 px-3">
        <MovePlate due={false} tag="Waivers" title="Nothing to claim" line={`You're out of ${week.name}, so nobody you add can score for you`} />
      </section>
      {last && (
        <section data-wv-last className="mt-[22px] px-4">
          <SectionHead title="Last time" aside={`After Ep ${last.episode}`} flush />
          <MovesList moves={[...last.moves.filter((m) => m.outcome === "got"), ...last.freeAgency.filter((m) => m.add)]} shared={week.shared} open={drill.open} game={week.leagueId} />
        </section>
      )}
      {drill.sheets}
    </>
  );
}

function Quiet({ week, show }: { week: WaiverWeek; show: ShowData }) {
  // Who moved and whom they got open their sheets over the page (the drill pass, 2026-11-17).
  const drill = useGameDrill(show);
  const next = week.how.lanes.episodes.find((n, i) => n > week.how.lanes.now && (week.how.lanes.swap[i] || week.how.lanes.replace[i]));
  // Last time: the latest week anyone moved in, so a quiet week still shows the game moving.
  const last = [...week.runs].reverse().find((r) => movesIn(r) > 0) ?? null;
  return (
    <>
      <section data-wv-week="quiet" className="mt-4 px-3">
        <MovePlate
          due={false}
          tag="This week"
          title={next ? `Nothing to do until after Ep ${next}` : "Nothing to do this week"}
          line={week.nobodyFree ? "Nobody's free to pick up: your team plays as it is" : week.how.starts ? `${week.how.starts}. Your team plays as it is till then` : "Your team plays as it is"}
        />
      </section>
      {last && (
        <section data-wv-last className="mt-[22px] px-4">
          <SectionHead title="Last time" aside={`After Ep ${last.episode}`} flush />
          <MovesList moves={[...last.moves.filter((m) => m.outcome === "got"), ...last.freeAgency.filter((m) => m.add)]} shared={week.shared} open={drill.open} game={week.leagueId} />
        </section>
      )}
      <Order week={week} due={null} />
      {drill.sheets}
    </>
  );
}

/**
 * A game that's over (lane 7 part 7 (2), l7-p7-page-shape.md): said in the past, never "Nothing to do this week", with every move the
 * season made, oldest first (who got whom, for whom, after which episode), yours in bold; each face opens its season.
 */
function OverWeek({ week, show }: { week: WaiverWeek; show: ShowData }) {
  const drill = useGameDrill(show);
  return (
    <>
      <section data-wv-head-window="over" className="mt-4 px-4">
        <b className="type-head block">Over · no more moves</b>
        <p className="mt-1 text-detail leading-snug text-muted-foreground">
          {week.name} ended Ep {week.over}
        </p>
      </section>
      <section data-wv-season className="mt-[22px] px-4">
        <SectionHead title="This season's moves" aside={week.season.length ? `${week.season.length} ${week.season.length === 1 ? "move" : "moves"}` : undefined} flush />
        {week.season.length ? (
          <MovesList moves={week.season.map((m) => ({ ...m, why: [m.why, m.episode != null ? `after Ep ${m.episode}` : null].filter(Boolean).join(" · ") }))} shared={false} open={drill.open} game={week.leagueId} />
        ) : (
          <p className="text-detail text-muted-foreground">Nobody moved this season.</p>
        )}
      </section>
      {drill.sheets}
    </>
  );
}

// ---------- after the run: who you got, everyone's moves, free agency ----------

function moveLine(m: WaiverMove, shared: boolean, nm: Namer): { title: string; line: string } {
  const who = m.you ? "You" : m.name;
  if (m.outcome !== "got" || !m.add) return { title: `${who}: no change`, line: m.why };
  return { title: `${who} got ${nm(m.add.name)}`, line: `for ${m.drop ? nm(m.drop.name) : "a spot"}${shared || !m.why ? "" : ` · ${m.why}`}` };
}

function RanWeek({ seasonId, week, show }: { seasonId: string; week: WaiverWeek; show: ShowData }) {
  const nm = useContext(CastNames);
  const drill = useGameDrill(show);
  const [fa, setFa] = useState(false);
  const [faPick, setFaPick] = useState<WaiverFace | null>(null);
  const can = week.freeAgency && (week.replace.length > 0 || week.swapsLeft > 0);
  const run = week.run;
  const mine = run?.moves.filter((m) => m.you && m.outcome === "got" && m.add) ?? [];
  const missed = run?.moves.filter((m) => m.you && m.outcome !== "got") ?? [];
  const until = week.period?.until ?? null;
  return (
    <>
      <section data-wv-week="ran" className="mt-4 px-3">
        {/* The week's result on the move's plate (step 8: every state of the week leads with the same object). */}
        <MovePlate
          due={false}
          done={mine.length > 0}
          tag="Ran"
          title={mine.length ? `You got ${names(mine.map((m) => nm(m.add!.name)))}` : "No change for you"}
          line={mine.length ? `${names(mine.map((m) => `${nm(m.add!.name)} for ${m.drop ? nm(m.drop.name) : "a spot"}`))} · waivers ran after Ep ${run?.episode ?? week.period?.episode}` : `Waivers ran after Ep ${run?.episode ?? week.period?.episode}`}
        />
      </section>
      <section className="px-4">
        {missed.map((m, i) => (
          <p key={i} className="mt-2 type-body text-muted-foreground">
            {m.why}.
          </p>
        ))}
      </section>
      {run && run.moves.some((m) => m.outcome === "got") && (
        <section className="mt-[26px] px-4">
          <SectionHead title="Everyone's moves" aside={week.shared ? undefined : "In picking order"} flush />
          <MovesList moves={run.moves.filter((m) => m.outcome === "got")} shared={week.shared} open={drill.open} game={week.leagueId} />
        </section>
      )}
      {/* Free agency while it's open: one button into its list, where the choice is made (the user, 2026-11-16). */}
      {week.freeAgency && (
        <section data-wv-fa-now className="mt-[26px] px-4">
          <SectionHead title="Free agency" aside={until ? `Until ${airTime(Date.parse(until))}` : undefined} flush />
          <p className="-mt-1 text-detail leading-snug text-muted-foreground">
            {week.free.length} free · first come, first served{can ? "" : " · nothing left to move this week"}
          </p>
          <Btn data-wv-fa wide className="mt-3" onClick={() => { setFaPick(null); setFa(true); }}>
            {can ? "Pick someone up" : "See who's free"}
          </Btn>
        </section>
      )}
      <FreeAgencySheet seasonId={seasonId} show={show} key={faPick?.id ?? "all"} open={fa} onOpenChange={setFa} week={week} pick={faPick} />
      {drill.sheets}
    </>
  );
}

function MovesList({ moves, shared, numbered, open, game }: { moves: WaiverMove[]; shared: boolean; numbered?: boolean; open?: (d: Door) => void; game?: string }) {
  const nm = useContext(CastNames);
  return (
    <ul className="flex flex-col">
      {moves.map((m, i) => {
        const t = moveLine(m, shared, nm);
        return (
          <li key={`${m.playerId}-${m.add?.id ?? i}`} data-wv-move={m.name} className={`flex min-h-[56px] items-center gap-2.5 border-t border-border py-2 first:border-t-0 ${m.you ? "font-semibold" : ""}`}>
            {numbered && <span className="type-num w-5 text-center text-num-row text-muted-foreground">{i + 1}</span>}
            {open ? (
              <button type="button" data-door-person={m.playerId} aria-label={`${m.name}: their season`} onClick={() => open({ kind: "person", playerId: m.playerId, episode: null, game })} className="nd-press flex-none rounded-full">
                <Avatar id={m.userId ?? m.playerId} name={m.name} size={30} />
              </button>
            ) : (
              <Avatar id={m.userId ?? m.playerId} name={m.name} size={30} />
            )}
            {m.add &&
              (open ? (
                <button type="button" data-door-cast={m.add.name} aria-label={`${m.add.name}: their season`} onClick={() => open({ kind: "cast", id: m.add!.id, name: m.add!.name, game })} className="nd-press flex-none rounded-[3px]">
                  <Face src={m.add.photo} name={m.add.name} className="size-9 rounded-[3px]" />
                </button>
              ) : (
                <Face src={m.add.photo} name={m.add.name} className="size-9 flex-none rounded-[3px]" />
              ))}
            <span className="min-w-0 flex-1">
              <b className="block text-row">{t.title}</b>
              <small className="block text-detail text-muted-foreground">{t.line}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- the picker: one sheet for any swap, with the Cast tab's controls ----------

function PickSheet({
  seasonId,
  show,
  couchId,
  week,
  drop,
  taken,
  onClose,
  bar,
}: {
  seasonId: string;
  show: ShowData;
  couchId: string | null;
  week: WaiverWeek;
  drop: WaiverFace;
  taken: string[];
  onClose: () => void;
  /** A moves run's line (moves-run.tsx). */
  bar?: ReactNode;
}) {
  const nm = useContext(CastNames);
  const role = useContext(CastRoles);
  const current = week.spots.find((s) => s.dropId === drop.id)?.addIds ?? [];
  const [list, setList] = useState<string[]>(current);
  const [own, setOwn] = useState(current.length > 1);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [stat, setStat] = useState("points");
  const [group, setGroup] = useState("all");
  const [busy, setBusy] = useState(false);
  const [showTaken, setShowTaken] = useState(false);
  // A row opens their sheet with the pick at its foot (the drill pass, 2026-11-17: look before claiming, the draft's way).
  const [looking, setLooking] = useState<WaiverFace | null>(null);
  const full = useSeasonStats(seasonId, couchId);
  const ranged = useSeasonStats(seasonId, couchId, range, !!range);
  const after = useAfterWaivers();
  const out = drop.out != null;
  const d = (range && ranged.data) || full.data;
  const byName = new Map((d?.cast ?? []).map((c) => [c.name, c]));
  // A game scored by moments: its own points, as the page and My team count them (lane 3 part 5: the season's stats read another
  // game's table).
  const ownPts = week.weeksThrough != null;
  const value = (f: WaiverFace) => {
    const c = byName.get(f.name);
    return stat === "points" ? (ownPts ? f.points : (c?.points ?? f.points)) : (c?.counts[stat] ?? 0);
  };
  const unit = stat === "points" ? "points" : (d?.stats.find((s) => s.key === stat)?.unit ?? "");
  const pool = week.free.filter((f) => !taken.includes(f.id));
  const groups = [...new Set(pool.map((f) => f.group?.name).filter((g): g is string => !!g))].sort();
  const rows = pool.filter((f) => group === "all" || f.group?.name === group).sort((a, b) => value(b) - value(a) || b.points - a.points);
  const max = Math.max(1, ...rows.map(value));
  const through = full.data?.through ?? 0;
  // Four or fewer free: nothing to rank or filter, so no episodes, Ranked by or Show (lane 3 part 5, Impeccable distill).
  const few = pool.length <= 4;
  const weeksOf = (f: WaiverFace) => {
    if (ownPts) return f.weeks ?? [];
    const c = byName.get(f.name);
    return c ? c.perEp.slice(-8) : [];
  };
  const weekMax = Math.max(1, ...rows.flatMap((f) => weeksOf(f).map((v) => v ?? 0)));
  const due = week.period?.due ? airTime(Date.parse(week.period.due)) : null;
  const tap = (id: string) => {
    const k = list.indexOf(id);
    if (!own || week.shared) setList(k >= 0 ? [] : [id]);
    else setList(k >= 0 ? list.filter((x) => x !== id) : [...list, id]);
  };
  const save = async (adds: string[]) => {
    setBusy(true);
    try {
      await write.pick(week.leagueId, drop.id, adds);
      await after();
      const add = pool.find((f) => f.id === adds[0]);
      // In a run (moves-run.tsx) the run says "Saved" and opens what's next.
      if (runSaved()) return onClose();
      toast(
        adds.length
          ? `${nm(add?.name ?? "They")} comes in for ${nm(drop.name)}${week.shared ? "" : `, unless someone ahead of you takes ${nm(add?.name ?? "them")} first`}`
          : out
            ? `Cleared${week.fallback ? `. Forget, and ${nm(drop.name)}'s spot gets the most points left` : ""}`
            : `${nm(drop.name)} stays`
      );
      onClose();
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const lk = looking ? list.indexOf(looking.id) : -1;
  const backup = own && !week.shared && list.length > 0;
  return (
    <>
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Who comes in for ${nm(drop.name)}?`}
      bar={bar}
      subtitle={`${out ? `Replaces ${nm(drop.name)}` : `Optional add/drop · ${nm(drop.name)} goes back to free agents`}${due ? ` · due ${due}` : ""}`}
    >
      <div data-wv-picker>
        {through > 1 && !few && (
          <EpisodeSlider
            key={`${through}:${range ?? "all"}`}
            max={through}
            range={range ?? [1, through]}
            onChange={(r) => setRange(r[0] === 1 && r[1] === through ? null : r)}
          />
        )}
        {!few && (
        <div className="mb-2.5 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-2">
          {/* Each stat as the stats table names it (docs/PLAN-player-stats.md R3: one stat, one name): its short name and its part. */}
          <Select label="Ranked by" value={stat} options={(d?.stats ?? [{ key: "points", name: "Points", unit: "" }]).map((s) => [s.key, statName(d, s.key, s.name)])} onChange={setStat} main />
          <Select label="Show" value={group} options={[["all", "Everyone free"], ...groups.map((g) => [g, g] as [string, string])]} onChange={setGroup} />
        </div>
        )}
        {rows.length ? (
          <ul className="flex flex-col">
            {rows.map((f, i) => {
              const k = list.indexOf(f.id);
              const v = value(f);
              return (
                <li key={f.id} className="relative">
                  <button
                    type="button"
                    data-fa={f.name}
                    aria-pressed={k >= 0}
                    onClick={() => tap(f.id)}
                    className={`nd-press flex w-full items-center gap-2.5 rounded-[3px] px-1.5 py-2 text-left ${k === 0 ? "bg-foreground/10 outline-2 -outline-offset-2 outline-foreground" : k > 0 ? "outline-1 -outline-offset-1 outline-input" : ""}`}
                  >
                    <span className="type-num w-6 flex-none text-center text-num-row">
                      {k === 0 && !(own && list.length > 1) ? <Check className="mx-auto size-[18px]" strokeWidth={3} aria-hidden /> : k >= 0 ? k + 1 : i + 1}
                    </span>
                    <span className="size-11 flex-none" aria-hidden />
                    <span className="min-w-0 flex-1">
                      {/* The name whole; Your pick and Backup on the line under it (round e3r check: "Aubry B…"). */}
                      <b className="block text-row leading-snug">{f.name}</b>
                      {k === 0 && <span className="type-kicker mr-1.5 inline-block rounded-[2px] bg-secondary px-1 text-foreground">Your pick</span>}
                      {k > 0 && <span className="type-kicker mr-1.5 inline-block rounded-[2px] px-1 outline-1 -outline-offset-1 outline-input">Backup</span>}
                      {f.tag ? <small className="line-clamp-2 block text-[12.5px] font-semibold text-good">{f.tag}</small> : <small className="block text-detail text-muted-foreground">{[role(f.name), f.group?.name].filter(Boolean).join(" · ")}</small>}
                      {stat !== "points" && (
                        <span className="mt-1 block h-1 rounded-[2px] bg-border">
                          <i className="block h-1 rounded-[2px] bg-foreground" style={{ width: `${Math.max(4, (v / max) * 100)}%` }} />
                        </span>
                      )}
                    </span>
                    {stat === "points" && <WeekBars values={weeksOf(f)} max={weekMax} />}
                    <span className="flex-none text-right">
                      <b className="type-num block text-num leading-none">{Math.round(v * 10) / 10}</b>
                      <small className="text-badge text-muted-foreground">{unit || (v === 1 ? "time" : "times")}</small>
                    </span>
                  </button>
                  {/* Their photo opens their sheet with the pick at its foot (the drill pass, 2026-11-17: look before claiming); a
                      sibling over the row's spot for it (6px padding + the 24px number + the 10px gap), as a button can't hold one. */}
                  <button
                    type="button"
                    data-door-cast={f.name}
                    aria-label={`${f.name}: their season`}
                    onClick={() => setLooking(f)}
                    className="nd-press absolute inset-y-0 left-10 my-auto size-11 rounded-[3px]"
                  >
                    <Face src={f.photo} name={f.name} className="size-11 rounded-[3px]" />
                    {/* Who else has them (a shared game: anyone can have anyone), as Who's free shows it. */}
                    <HolderFaces who={week.holders[f.id] ?? []} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-[3px] bg-background p-3 text-sm text-muted-foreground">
            Nobody free fits.{" "}
            <button type="button" className="font-bold text-foreground" onClick={() => setGroup("all")}>
              Show everyone
            </button>
          </p>
        )}
        {/* An exclusive game's taken castaways at the list's foot, greyed with whose (one team each: lane 2, the user's third question). */}
        {!week.shared && week.taken.length > 0 && (
          <div data-wv-sheet-taken className="mt-3">
            {/* Folded to one line (lane 3 part 5: nine greyed faces outweighed the two you can have); a tap shows whose. */}
            <button type="button" data-wv-taken-toggle aria-expanded={showTaken} onClick={() => setShowTaken(!showTaken)} className="nd-press flex min-h-11 w-full items-center gap-2 text-left text-detail text-muted-foreground">
              <span className="flex-1">
                <b className="font-semibold text-foreground">{week.taken.length} taken</b> · one team each
              </span>
              <ChevronDown className={`size-4 flex-none transition-transform ${showTaken ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {showTaken && (
              <ul className="mt-2 flex flex-wrap gap-x-1.5 gap-y-3">
                {week.taken.map((f) => (
                  <PoolTile key={f.id} f={f} week={week} taken />
                ))}
              </ul>
            )}
          </div>
        )}
        {/* Backups only when there's a choice past your pick (two free: the other is who you'd get anyway). */}
        {!week.shared && pool.length > 2 && (
          <button
            type="button"
            data-wv-own
            aria-pressed={own}
            onClick={() => {
              setOwn(!own);
              if (own) setList(list.slice(0, 1));
            }}
            className="mt-3 flex w-full items-center gap-3 rounded-[3px] bg-background p-3 text-left"
          >
            <span className={`relative h-6 w-10 flex-none rounded-full transition-colors ${own ? "bg-good" : "bg-secondary"}`} aria-hidden>
              <i className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${own ? "translate-x-[18px]" : "translate-x-0.5"}`} />
            </span>
            <span>
              <b className="block text-row">Choose backups</b>
              <small className="block text-detail text-muted-foreground">{own ? "Tap your pick first, then backups in order" : "Off: if your pick's taken, you get the best one left"}</small>
            </span>
          </button>
        )}
        <Btn data-wv-save tone="must" wide className="mt-3" disabled={!list.length || busy} action={() => save(list)}>
          {busy
            ? "Saving…"
            : !list.length
              ? "Choose someone"
              : own && list.length > 1
                ? `Save ${nm(pool.find((f) => f.id === list[0])?.name ?? "")} + ${list.length - 1} backup${list.length > 2 ? "s" : ""}`
                : `Bring in ${nm(pool.find((f) => f.id === list[0])?.name ?? "")}`}
        </Btn>
        {current.length > 0 && (
          <Btn data-wv-clear wide className="mt-2" disabled={busy} action={() => save([])}>
            {out ? "Clear my pick" : `Keep ${nm(drop.name)}`}
          </Btn>
        )}
      </div>
    </Sheet>
    <WaiverFaceSheet
      seasonId={seasonId}
      show={show}
      leagueId={week.leagueId}
      face={looking}
      onClose={() => setLooking(null)}
      foot={
        looking ? (
          <Btn
            wide
            data-wv-sheet-pick
            tone={lk >= 0 ? "optional" : "must"}
            onClick={() => {
              tap(looking.id);
              setLooking(null);
            }}
          >
            {lk >= 0 ? `Take ${nm(looking.name)} out` : backup ? `Add ${nm(looking.name)} as a backup` : `Pick ${nm(looking.name)}`}
          </Btn>
        ) : null
      }
    />
    </>
  );
}

// ---------- free agency: instant, first come, first served ----------

function FreeAgencySheet({ seasonId, show, open, onOpenChange, week, pick = null }: { seasonId: string; show: ShowData; open: boolean; onOpenChange: (o: boolean) => void; week: WaiverWeek; pick?: WaiverFace | null }) {
  const nm = useContext(CastNames);
  const role = useContext(CastRoles);
  // Opened on someone (the page's Swap in): straight to who goes for them.
  const [add, setAdd] = useState<WaiverFace | null>(pick);
  const [looking, setLooking] = useState<WaiverFace | null>(null);
  const [busy, setBusy] = useState(false);
  const after = useAfterWaivers();
  const owed = week.team.filter((f) => week.replace.includes(f.id));
  const can = owed.length > 0 || week.swapsLeft > 0;
  const drops = week.team.filter((f) => week.replace.includes(f.id) || (f.out == null && week.swapsLeft > 0));
  const until = week.period?.until ? airTime(Date.parse(week.period.until)) : null;
  const go = async (drop: WaiverFace) => {
    if (!add) return;
    setBusy(true);
    try {
      await write.freeAgency(week.leagueId, add.id, drop.id);
      await after();
      toast(`${nm(add.name)}'s on your team · ${nm(drop.name)} ${drop.out != null ? "is replaced" : "is a free agent"}`);
      setAdd(null);
      onOpenChange(false);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setAdd(null);
        onOpenChange(o);
      }}
      title={add ? `Who goes for ${nm(add.name)}?` : "Free agency"}
      subtitle={add ? "They go back to free agents" : `Instant${until ? ` until ${until}` : ""} · first come, first served`}
    >
      <div data-wv-fa-sheet>
        {!add ? (
          <>
            <ul className="flex flex-col">
              {week.free.map((f) => (
                <li key={f.id} className="flex min-h-[56px] items-center gap-2.5 border-t border-border py-1.5 first:border-t-0">
                  <button type="button" data-door-cast={f.name} aria-label={`${f.name}: their season`} onClick={() => setLooking(f)} className="nd-press grid min-h-11 flex-none place-items-center">
                    <Face src={f.photo} name={f.name} className="size-10 rounded-[3px]" />
                  </button>
                  <span className="min-w-0 flex-1">
                    <b className="block text-row">{f.name}</b>
                    <small className="block text-detail text-muted-foreground">
                      {[role(f.name), f.group?.name, `${f.points} points`].filter(Boolean).join(" · ")}
                    </small>
                  </span>
                  {can && (
                    <Btn data-fa-add={f.name} className="h-10 px-3" onClick={() => setAdd(f)}>
                      Add
                    </Btn>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-detail text-muted-foreground">
              {can ? (owed.length ? `Replace ${names(owed.map((f) => nm(f.name)))}, or use a swap.` : `${week.swapsLeft} swap${week.swapsLeft === 1 ? "" : "s"} left this week.`) : "Nothing left to move this week."}
            </p>
          </>
        ) : (
          <ul className="flex flex-col">
            {drops.map((f) => (
              <li key={f.id} className="relative">
                <button type="button" data-fa-drop={f.name} disabled={busy} onClick={() => go(f)} className="nd-press flex min-h-[56px] w-full items-center gap-2.5 border-t border-border py-1.5 text-left">
                  <Face src={f.photo} name={f.name} out={f.out != null} className="size-10 flex-none rounded-[3px]" />
                  <span className="min-w-0 flex-1">
                    <b className="block text-row">{f.name}</b>
                    <small className="block text-detail text-muted-foreground">{f.out != null ? `Out · Episode ${f.out}` : `${f.points} points`}</small>
                  </span>
                </button>
                <span className="pointer-events-none absolute left-0 top-1/2 size-10 -translate-y-1/2 [&>button]:pointer-events-auto">
                  <WhoMark small name={nm(f.name)} onOpen={() => setLooking(f)} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
      <WaiverFaceSheet
        seasonId={seasonId}
        show={show}
        leagueId={week.leagueId}
        face={looking}
        onClose={() => setLooking(null)}
        foot={
          !looking || (!add && !can) ? null : (
            <Btn
              wide
              data-fa-card-pick
              disabled={busy}
              onClick={() => {
                setLooking(null);
                if (add) void go(looking);
                else setAdd(looking);
              }}
            >
              {add ? `Send ${nm(looking.name)} back` : `Add ${nm(looking.name)}`}
            </Btn>
          )
        }
      />
    </>
  );
}

// ---------- How waivers work here: three answers, then when moves happen ----------

export function WaiversHow({ open, onOpenChange, how, gameName }: { open: boolean; onOpenChange: (o: boolean) => void; how: WaiverWeek["how"]; gameName: string }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="How waivers work here" subtitle={gameName}>
      <WaiversHowBody how={how} />
    </Sheet>
  );
}

/** The three answers and When moves happen (also under a game's rules on the Games tab). */
export function WaiversHowBody({ how }: { how: WaiverWeek["how"] }) {
  const L = how.lanes;
  const lane = (name: string, on: boolean[]) => (
    <div className="flex items-center gap-1">
      <span className="type-label w-16 flex-none text-muted-foreground">{name}</span>
      {L.episodes.map((n, i) => (
        <i key={n} className={`h-5 flex-1 rounded-[2px] ${on[i] ? "bg-good" : "bg-secondary"} ${n <= L.now ? "opacity-50" : ""} ${n === L.now ? "outline-2 outline-foreground" : ""}`} />
      ))}
    </div>
  );
  return (
    <div data-wv-how-sheet className="flex flex-col gap-3">
        {(
          [
            ["Someone of yours voted out?", how.out],
            ["Drop someone still in for someone free?", how.swap],
            ["Two of you want the same person?", how.order],
          ] as const
        ).map(([q, a]) => (
          <div key={q} className="rounded-[3px] bg-background p-3">
            <b className="block text-row">{q}</b>
            <span className="text-detail leading-snug text-muted-foreground">{a}</span>
          </div>
        ))}
        <p className="type-caption mt-1 text-row tracking-[0.04em]">When moves happen</p>
        <div className="flex flex-col gap-1.5" data-wv-lanes>
          {lane("Replace", L.replace)}
          {lane("Add/drop", L.swap)}
          <div className="flex items-center gap-1">
            <span className="w-16 flex-none" />
            {L.episodes.map((n) => (
              <b key={n} className={`type-num flex-1 text-center text-[12px] ${n === L.now ? "text-foreground" : "text-muted-foreground"}`}>
                {n}
              </b>
            ))}
          </div>
        </div>
        <p className="flex items-center gap-2 text-detail text-muted-foreground">
          <i className="size-3 rounded-[2px] bg-good" aria-hidden />
          Open after that episode&apos;s results, until the next one airs
        </p>
        <p className="text-detail leading-relaxed text-muted-foreground">Picks are private until they run, then free agency until airtime. In between, teams play as they are.</p>
    </div>
  );
}

// ---------- the run plays like an episode ----------

/** The run's reveal (the mock's wvReveal): `?page=waivers-run&wv=<league>`, back closes it. Mounted on Tonight and Waivers. */
export function WaiverRunScreen({ seasonId, weeks }: { seasonId: string; weeks: WaiverWeek[] | null }) {
  const page = usePushedPage("waivers-run", ["wv"]);
  const markSeen = useMarkRunSeen(seasonId);
  const wv = useSearchParams().get("wv");
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const week = weeks?.find((w) => w.leagueId === wv && w.run) ?? null;
  if (!mounted) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-hidden={!page.open}
      aria-label="Waivers ran"
      className={`dark nd-fixed-x fixed inset-y-0 z-[75] flex flex-col bg-[#0b0a10] text-foreground transition-[opacity,visibility] duration-300 motion-reduce:transition-none ${page.open ? "visible opacity-100" : "invisible opacity-0"}`}
    >
      {page.open && week?.run && <RunBeats key={week.run.periodId} week={week} onSeen={() => markSeen(week.leagueId, week.run!.periodId)} onClose={page.close} />}
    </div>,
    document.body
  );
}

function Kick({ children }: { children: ReactNode }) {
  return <span className="type-label mb-3 block text-muted-foreground">{children}</span>;
}

function RunBeats({ week, onSeen, onClose }: { week: WaiverWeek; onSeen: () => void; onClose: () => void }) {
  const nm = useContext(CastNames);
  const [k, setK] = useState(0);
  const run = week.run!;
  const mine = run.moves.filter((m) => m.you && m.outcome === "got" && m.add);
  const lost = mine.find((m) => (m.choice ?? 1) > 1 && !week.shared);
  const got = run.moves.filter((m) => m.outcome === "got");
  const beats: { key: string; node: ReactNode }[] = [
    {
      key: "open",
      node: (
        <div>
          <Kick>
            {week.name} · after Episode {run.episode}
          </Kick>
          <h2 className="type-caption text-[64px] leading-[.9]">
            Waivers
            <br />
            ran
          </h2>
          <p className="mt-3 text-muted-foreground">Tap anywhere to go on</p>
        </div>
      ),
    },
    ...(mine.length
      ? [
          {
            key: "yours",
            node: (
              <div>
                <Kick>{mine.length > 1 ? "Your add/drops" : "You got"}</Kick>
                {mine.map((m) => (
                  <div key={m.add!.id} className="mb-3 flex items-center gap-3">
                    <Face src={m.add!.photo} name={m.add!.name} className="size-24 flex-none rounded-[4px]" />
                    <span>
                      <b className="type-caption name-gap block text-[34px] leading-[.95]">{m.add!.name}</b>
                      <small className="block text-row text-muted-foreground">
                        For {m.drop ? nm(m.drop.name) : "a spot"}
                        {week.shared ? "" : ` · your ${ordinal(m.choice ?? 1)} choice`}
                      </small>
                    </span>
                  </div>
                ))}
              </div>
            ),
          },
        ]
      : []),
    ...(lost
      ? [
          {
            key: "why",
            node: (
              <div>
                <Kick>Why not your first choice</Kick>
                <p className="text-[22px] leading-snug">{lost.why.replace(/^\d+\w+ choice: /, "")}. You got the best one left.</p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "everyone",
      node: (
        <div>
          <Kick>Everyone&apos;s moves</Kick>
          {got.length ? <MovesList moves={got} shared={week.shared} /> : <p className="text-[18px] text-muted-foreground">Nobody moved this time.</p>}
        </div>
      ),
    },
    ...(week.freeAgency && week.stage === "processed"
      ? [
          {
            key: "fa",
            node: (
              <div>
                <Kick>{week.period?.until ? `Until ${airTime(Date.parse(week.period.until))}` : "Until airtime"}</Kick>
                <h2 className="type-caption text-[48px] leading-[.9]">
                  Free agency
                  <br />
                  is open
                </h2>
                <p className="mt-3 text-muted-foreground">{week.free.length ? `${names(week.free.slice(0, 2).map((f) => nm(f.name)))} ${week.free.length > 1 ? "are" : "is"} still free. ` : ""}First come, first served.</p>
              </div>
            ),
          },
        ]
      : []),
  ];
  const last = k >= beats.length - 1;
  const done = () => {
    onSeen();
    onClose();
  };
  return (
    <>
      <div className="flex h-14 flex-none items-center justify-between px-4 pt-[env(safe-area-inset-top,0px)]">
        <span className="type-label text-muted-foreground">Waivers</span>
        {!last ? (
          <button type="button" onClick={() => setK(beats.length - 1)} className="h-11 px-2 text-row font-bold">
            Skip
          </button>
        ) : (
          <button type="button" onClick={done} className="h-11 px-2 text-row font-bold">
            Close
          </button>
        )}
      </div>
      <button type="button" data-stage aria-label={last ? "The last beat" : "Next"} onClick={() => !last && setK((x) => x + 1)} className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden px-4 text-left">
        <div key={beats[k].key} data-beat={beats[k].key} className="nd-beat w-full">
          {beats[k].node}
        </div>
      </button>
      <div className="flex flex-none flex-col gap-2.5 px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
        <div className="mb-2 flex justify-center gap-1.5" aria-hidden>
          {beats.map((b, i) => (
            <i key={b.key} className={`h-1 w-[22px] rounded-[2px] transition-colors ${i <= k ? "bg-foreground" : "bg-secondary"}`} />
          ))}
        </div>
        {last && (
          <Btn data-wv-done tone="ink" wide onClick={done}>
            Done
          </Btn>
        )}
      </div>
    </>
  );
}

/** One move as a card: who left (faded, and when) → who came in (still in, or since gone), and why where order mattered. */
function SwapCard({ m, shared }: { m: WaiverMove; shared: boolean }) {
  const nm = useContext(CastNames);
  const add = m.add!;
  const why = !shared && m.why && m.why !== "1st choice" && m.why !== "Free agency" ? m.why : m.why === "Free agency" ? "Free agency" : null;
  return (
    <li data-wv-move={m.name} className="flex items-center gap-2 rounded-[4px] bg-card py-2 pl-2 pr-2.5">
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {m.drop ? (
          <>
            <Face src={m.drop.photo} name={m.drop.name} className="size-10 flex-none rounded-[3px] text-sm opacity-55 grayscale" />
            <span className="min-w-0">
              <b className="block text-row font-semibold text-muted-foreground">
                <FitName px={15}>{nm(m.drop.name)}</FitName>
              </b>
              <small className="block text-[12px] text-muted-foreground">{m.drop.out ? `Out Ep ${m.drop.out}` : m.kind === "swap" ? "Swapped out" : "Out"}</small>
            </span>
          </>
        ) : (
          <small className="text-detail text-muted-foreground">An open spot</small>
        )}
      </span>
      <ArrowRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <Face src={add.photo} name={add.name} className="size-11 flex-none rounded-[3px] text-sm" />
        <span className="min-w-0">
          <b className="block text-row font-semibold">
            <FitName px={15}>{nm(add.name)}</FitName>
          </b>
          <small className={`block text-[12px] leading-tight ${add.out ? "text-muted-foreground" : "text-good"}`}>{add.out ? `Out Ep ${add.out}` : "Still in"}</small>
          {why && <small className="block text-[12px] leading-tight text-muted-foreground">{why}</small>}
        </span>
      </span>
    </li>
  );
}

/**
 * A run's own page, like an episode's (the mock's wvRunPage; redrawn 2026-10-31): each player's moves as cards, you first (in
 * picking order where there is one), then who made none and why. `?run=` picks the week (Episodes' rows), else the latest.
 */
export function WaiverRunPage({ weeks }: { weeks: WaiverWeek[] | null }) {
  const page = usePushedPage("waivers-ran", ["wv", "run"]);
  const params = useSearchParams();
  const wv = params.get("wv");
  const asked = params.get("run");
  const week = weeks?.find((w) => w.leagueId === wv && w.runs.length) ?? null;
  const run = (asked && week?.runs.find((r) => r.periodId === asked)) || week?.run || null;
  const { players, missed } = run ? byPlayer(run) : { players: [], missed: [] };
  const count = run ? movesIn(run) : 0;
  // The week's still going (free agency until airtime) only for the latest run, while its week is.
  const going = !!week && !!run && week.period?.id === run.periodId && week.stage === "processed";
  return (
    <PushedPage open={page.open && !!run} onClose={page.close} title={run ? `Waivers · after Episode ${run.episode}` : "Waivers"}>
      {week && run && (
        <div data-wv-run-page className="px-4 pb-12 pt-4">
          <p className="type-caption text-body-small tracking-[0.04em]" style={{ color: gameColour(week.gameName) }}>
            {week.name}
          </p>
          <p className="mt-1 text-detail text-muted-foreground">
            Ran {airTime(Date.parse(run.at))} · {count} {count === 1 ? "move" : "moves"}
            {week.shared ? " · castaways can be on several teams, so nobody's pick was taken" : " · picks went through in picking order"}
          </p>
          {players.map((p) => (
            <section key={p.playerId} data-wv-player={p.you ? "you" : p.name} className="mt-6">
              <div className="mb-2 flex items-center gap-2.5">
                <Avatar id={p.userId ?? p.playerId} name={p.name} size={28} />
                <b className="min-w-0 flex-1 truncate text-body">{p.you ? "You" : p.name}</b>
                <small className="text-detail text-muted-foreground">
                  {p.moves.length} {p.moves.length === 1 ? "move" : "moves"}
                </small>
              </div>
              <ul className="flex flex-col gap-1.5">
                {p.moves.map((m, i) => (
                  <SwapCard key={`${m.add!.id}-${i}`} m={m} shared={week.shared} />
                ))}
              </ul>
            </section>
          ))}
          {players.length === 0 && <p className="mt-6 text-row text-muted-foreground">Nobody moved this week.</p>}
          {missed.length > 0 && (
            <p data-wv-missed className="mt-6 border-t border-border pt-3 text-detail leading-snug text-muted-foreground">
              No change: {missed.map((m) => `${m.you ? "you" : m.name} (${m.why.toLowerCase()})`).join(", ")}.
            </p>
          )}
          {going && (
            <p className="mt-4 flex items-center gap-1.5 text-detail text-muted-foreground">
              <RefreshCw className="size-3.5" aria-hidden />
              Then free agency until airtime.
            </p>
          )}
        </div>
      )}
    </PushedPage>
  );
}
