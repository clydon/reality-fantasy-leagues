"use client";

import { useState } from "react";
import { ChevronRight, Gamepad2, MessageCircle } from "lucide-react";
import { openMakeGame } from "./make-open";
// Called on a tap only, so the cycle with sheets.tsx (which shows GameView) never runs at load.
import { openSports } from "./sheets";
import { useCouchGames, useGameSeasons, useHome, useLaps, useMySportsGames, useRoomCounts, useSetRecording, useSetWatching, useSportRail, useWatching, type JoinGame, type TeamSchedule } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import { openCouchSheet } from "../couch/couch-sheets";
import { joinable, JoinGameSheet } from "../couch/join-game";
import { useWeekGame } from "./game-bug";
import { useGameCards } from "../screens/league-page";
import { MoreAction, OpenRow, PlayPlate, SportsLabel, type TeamGame } from "./parts";
import { useOpenSportLive } from "./live-view";
import { clockOf, dayOf, showScore, useGameScore, useNow } from "./scores";
import { useStartSport } from "./start";
import { WatchingRow } from "./fan-call";
import { MatchupFold } from "./matchup-panel";
import { CallsRow, useGameCalls } from "./call-card";
import { EpisodeGifStrip } from "../show/react";
import { kindOf } from "@/lib/game/spans";
import { LapPrompt, VictoryLaps, useLapShown, useOpenLap } from "./lap";

// A team's games' parts (the team's page, docs/PLAN-sports-couch.md B2, is src/new/screens/team-page.tsx; it replaced the team's
// sheet): what Start a game on is asked for (StartWhen), a schedule game as a game row's moment, "vs Cowboys", and one game's sheet:
// the game, the couch line, the couch's games on it, Play (the one-game types, one decision), Go bigger (B4).

export type StartWhen =
  | { kind: "next" }
  | { kind: "season" }
  | { kind: "games"; games: string[] }
  | { kind: "meetings"; against: string };

export interface TeamRef {
  league: string;
  team: string;
}


type Game = TeamSchedule["games"][number];
export const asRow = (g: Game): TeamGame => ({
  id: g.id,
  at: g.at,
  state: g.state,
  final: g.final,
  called: g.calledOff ? "postponed" : null,
  home: g.home,
  opponent: g.opponent,
  score: g.score,
  result: g.result,
  note: g.note,
});

/** "vs Cowboys", "at Cowboys". */
export const versus = (g: Pick<Game, "home" | "opponent">) => `${g.home === false ? "at" : "vs"} ${g.opponent?.short ?? "To be decided"}`;

/**
 * One game's sheet (docs/PLAN-sports-couch.md B4; the design: docs/design-round/game-sheet-spec.md, -first-view.md, -shape.md): the
 * game as the shared scorebug; the couch line (whose team each side is, in names); the couch's games that already cover it (Join,
 * Open), above Play so nobody starts a second one; Play: the sport's one-game types as tiles, Pick'em chosen, and one decision (Start
 * the chosen type, or Join the couch's game of that kind, PFD's R5), its lock words in full; Go bigger (the series, the team's season,
 * this week's games) and More options (Start a game's screens). Once it's on or over: the score through hiding, your games on it, the
 * couch's talk about it.
 */
export function GameView({ g, s, onStart, onStarted, onSlate }: { g: Game; s: TeamSchedule; onStart: (when: StartWhen) => void; onStarted?: () => void; onSlate?: () => void }) {
  const row = asRow(g);
  const now = useNow();
  const wg = useWeekGame(g, s);
  const card = useGameCards(s.league);
  const sc = useGameScore(row);
  const { couch } = useStartSport();
  const home = useHome().data;
  const meId = home?.user.id ?? "";
  const nav = useNav();
  const [joining, setJoining] = useState<JoinGame | null>(null);
  const openLive = useOpenSportLive();
  const couchGames = useCouchGames(couch?.id ?? null, !!couch).data?.games ?? [];
  const callsHere = useGameCalls(couch?.id ?? null, s.league, g.id).calls.length;
  const seasons = useGameSeasons(s.league, g.id).data?.seasons ?? [];
  // The game's home team's season (else the first team's): where the couch's GIFs for the game are kept.
  const homeId = g.home ? s.team.id : (g.opponent?.id ?? null);
  const gifSeason = seasons.find((x) => x.team && x.team === homeId) ?? seasons.find((x) => x.team) ?? null;
  const gameLabel = g.opponent ? (g.home ? `${g.opponent.short} at ${s.team.short}` : `${s.team.short} at ${g.opponent.short}`) : s.team.short;
  const rail = (useSportRail(s.league, 1).data?.games ?? []).filter((t) => !t.why && t.id !== "bestBall").slice(0, 4);
  const talk = useRoomCounts(s.league, couch?.id ?? null).data?.counts?.[g.id] ?? 0;
  const started = sc.started || g.state !== "pre";
  const called = g.calledOff;
  const over = g.final || g.state === "post";
  // Held from you (scores hidden, watching it as if live, behind on your own clock, or a final you haven't seen): the sheet says so,
  // and nothing on it gives the result away (no laps, no thread), BACKLOG 306.
  const held = started && !sc.open;
  // Three things on a game that's on said one thing (the user, 2026-11-29: "I don't know the difference between these three
  // buttons"): Watch along is the one, its chat is the couch's talk, and opening it tells the couch you're watching. I'm watching
  // stays, under it, for watching on the TV without the app. Watch along is on every game that has begun (BACKLOG 306): held, it
  // opens on Watch from (where you are, kickoff unless you say); over and seen, on its recap.
  const alongShown = started && !called;
  const setRecording = useSetRecording();
  const showIt = () => {
    showScore(g.id, s.league);
    if (sc.recording) void setRecording(g.id, s.league, false);
  };
  const alongTitle = over && !held ? "The watch along" : "Watch along";
  const alongLine = sc.place
    ? `Back to where you are: ${sc.place.words ?? "your own clock"}`
    : held
      ? `Pick where you are: kickoff unless you say. The score stays held`
      : over
        ? "The recap: the couch's chat, Reddit's best, how your games went"
        : `The plays and the couch's chat, live${talk ? ` · ${talk} ${talk === 1 ? "message" : "messages"}` : ""}`;
  const watchingQ = useWatching(couch?.id ?? null, s.league);
  const setWatching = useSetWatching(couch?.id ?? null, s.league);
  const meWatching = (watchingQ.data?.watching ?? []).some((w) => w.game === g.id && w.userId === meId);
  // `live`: straight in live (a call just made to answer: BACKLOG 308's Calls row); else as the watch along opens.
  const watchAlong = (live = false) => {
    if (couch && !meWatching && !over) void setWatching(g.id, true).catch(() => {});
    // The live view is pushed, then the sheet goes down in the same tap (sheets sit above the live view, for its own sheets; the
    // walk of 2026-11-30 found this one left over it): Back from the live view comes to the page under the sheet.
    openLive(s.league, g.id, { live });
    onStarted?.();
  };
  // C3: once it's final, the winning fan's victory lap and the couch's laps on it (nothing while its result is hidden from you).
  const lapsQ = useLaps(couch && g.final ? couch.id : null, s.league, [s.team.id, ...(g.opponent ? [g.opponent.id] : [])]);
  const myLap = useOpenLap(lapsQ.data?.open, { event: g.id });
  const lapsShown = useLapShown(g.final && !held ? { event: g.id, at: g.at } : null);
  const lapsHere = lapsShown ? (lapsQ.data?.laps ?? []).filter((l) => l.event === g.id) : [];


  // The couch's games that cover this game: a season this game is in, inside the game's span, not over.
  const covering = couchGames.filter((c) => {
    if (c.ended || !c.seasonId) return false;
    const at = seasons.find((x) => x.seasonId === c.seasonId);
    if (!at) return false;
    const from = c.span?.from ?? c.start ?? 1;
    const to = c.span?.to ?? Infinity;
    return at.episode >= from && at.episode <= to;
  });
  const oneGame = (c: JoinGame) => !!c.span && c.span.from === c.span.to;
  const chosenType = rail.find((t) => t.id === "pickem") ?? rail[0] ?? null;
  const sameKind = (c: JoinGame) => !!chosenType && oneGame(c) && (c.gameName ?? "").toLowerCase().includes(chosenType.name.toLowerCase());
  const yours = covering.filter((c) => c.you?.playing);
  const moveOf = (c: JoinGame) => home?.moves.find((m) => m.leagueId === c.leagueId) ?? null;
  const toJoin = covering.find((c) => sameKind(c) && !c.you?.playing && joinable(c)) ?? null;
  const mineSame = yours.find((c) => sameKind(c)) ?? null;
  // Your week's Pick'em (one sheet for every game of the week): its door names the week, never this game's pick alone (the user,
  // 2026-12-06: "it looks like each game has a call needed"). The card above makes this game's pick in it.
  const myGames = useMySportsGames(!!mineSame).data?.games;
  const weekSheet = !!mineSame && (myGames ?? []).some((m) => m.leagueId === mineSame.leagueId && m.games > 1);
  const when = g.at ? `${dayOf(g.at)} ${clockOf(g.at)}` : "when its time is set";
  const lockWhen = `${chosenType?.id === "pickem" ? "Picks lock" : `${chosenType?.name ?? "It"} locks`} at kickoff, ${when}`;

  // Go bigger: the series this game is in (still to finish), the season of the couch's side (else home's), this week's games.
  const series = s.series.find((x) => x.state !== "past" && x.games.length >= 2 && x.games.includes(g.id)) ?? null;
  const left = s.games.filter((x) => !x.calledOff && x.at && Date.parse(x.at) > now).length;

  return (
    <div data-game-sheet={g.id} data-game-view={g.id}>
      {/* The game as its card, as on This week (docs/PLAN-sports-polish.md step 3): the call in a tap, each side's fans and callers,
          the time, channel and line in its top line. No line of its own to open the sheet: this is the sheet. */}
      <div data-game-card-sheet>{card(wg, { inSheet: true })}</div>
      {/* The matchup, folded (the week's picks' own): who's hot, who's hurt, the odds, before or during the game. */}
      {!called && !over && <MatchupFold league={s.league} g={wg} />}
      {/* The live view (docs/PLAN-live-view.md slice 1): while it's on and its score is yours to see. Its chat is the couch's talk on
          this game (the count, when there is some), and opening it tells the couch you're watching. */}
      {alongShown && (
        <div data-game-live className="mt-4">
          <PlayPlate data="game-live" title={alongTitle} line={alongLine} onClick={() => watchAlong()} />
          {held && <MoreAction data="show-score" title="Show the score" line="Shows it now, on every screen" onClick={showIt} />}
        </div>
      )}
      {/* One Start a game on this one (docs/PLAN-create-a-game.md B5, decision 16: it replaces "Make a game on this one" and "Start a
          game on · This game"): Start a game on the league's week, on This game with this matchup. While it's on, Make a game on the
          rest of it, at your moment (the sports watch along). Outlined: Watch along (or the pick) keeps the one yellow. */}
      {couch && !called && !g.final && g.state !== "post" &&
        (started ? (
          <MakeDoor league={s.league} game={g.id} on />
        ) : (
          <StartDoor onClick={() => openSports({ kind: "start", target: { kind: "slate", league: s.league, leagueName: s.leagueName ?? s.league, event: g.id }, back: { kind: "game", league: s.league, team: s.team.id, game: g.id } })} />
        ))}
      {/* C2: I'm watching, from the hour before it starts until it's over (presence, for the couch): under Watch along once it's on. */}
      {couch && !called && g.state !== "post" && !g.final && g.at && Date.parse(g.at) - now < 3_600_000 && <WatchingRow league={s.league} game={g.id} couchId={couch.id} meId={meId} />}
      {/* C3: the winning fan's ask, under the couch line (the bug above says the score). */}
      {couch && g.final && !held && <LapPrompt lap={myLap && !lapsHere.some((l) => l.userId === meId) ? myLap : null} league={s.league} couchId={couch.id} gifs={!!lapsQ.data?.gifs} />}
      {/* The couch's GIFs for the game (decisions.md 2026-11-30: moved here from its team season's Tonight), once it's over and yours to
          see, kept on its home team's season as they were. */}
      {couch && over && !held && gifSeason && (
        <div data-game-gifs className="mt-4">
          <EpisodeGifStrip target={{ seasonId: gifSeason.seasonId, couchId: couch.id, episode: gifSeason.episode, label: gameLabel, solo: false, name: gameLabel }} ep="game" />
        </div>
      )}

      {(covering.length > 0 || callsHere > 0) && (
        <section data-on-couch>
          <SportsLabel>On the couch</SportsLabel>
          {/* The game's calls (BACKLOG 308): one row, never a row a call; it opens the watch along, where the cards are. */}
          <CallsRow couchId={couch?.id ?? null} league={s.league} event={g.id} held={held} over={over} onOpen={(live) => watchAlong(live)} />
          {covering.slice(0, 2).map((c) => (
            <CouchGameRow
              key={c.leagueId}
              c={c}
              started={started}
              spans={!oneGame(c)}
              // Your week's picks: the plate below says the move (the screen's one yellow), so the row doesn't say it again.
              move={weekSheet && c.leagueId === mineSame?.leagueId ? null : (moveOf(c)?.text ?? null)}
              joinBelow={!started && c.leagueId === toJoin?.leagueId}
              onOpen={() => nav.push(paths.gamePage(c.seasonId!, c.leagueId))}
              // A rivalry's or a call's game is joined by picking on This week's card (a side, a back or a fade), not a join sheet.
              onJoin={() => (c.picked ? nav.push(paths.league(s.league)) : setJoining(c))}
            />
          ))}
          {couch && !started && toJoin && !(mineSame && moveOf(mineSame)) && (
            <PlayPlate data="game-join" title={`Join ${couchName(toJoin)}`} line={`${toJoin.players} in · ${lockWhen}`} onClick={() => setJoining(toJoin)} />
          )}
          {covering.length > 2 && <p className="mt-2 text-[13px] text-muted-foreground">+{covering.length - 2} more on the Games tab</p>}
        </section>
      )}

      {called ? (
        <p className="mt-5 text-[14px] text-muted-foreground">Postponed: its makeup is a game of its own.</p>
      ) : !started ? (
        <section data-play-section>
          {!couch ? (
            // Solo: a sports game is played on a couch for now (C4 brings solo play); the one move there is, the yellow.
            <div data-game-solo className="mt-5">
              <PlayPlate data="game-couch" title="Start a couch" line="A sports game is played on a couch for now" onClick={() => openCouchSheet({ kind: "new" })} />
              <button type="button" onClick={() => openCouchSheet({ kind: "join" })} className="nd-press mt-1 inline-flex h-11 items-center text-[14px] font-semibold underline underline-offset-[3px]">
                Join one with a code
              </button>
            </div>
          ) : (
            <>
              {mineSame && moveOf(mineSame) && (
                <PlayPlate
                  data="game-move"
                  title={weekSheet ? moveOf(mineSame)!.text.replace(/\s*\(([^)]+)\)$/, "") : "Make your pick"}
                  line={
                    weekSheet
                      ? [/\(([^)]+)\)$/.exec(moveOf(mineSame)!.text)?.[1], mineSame.name, "each locks at its kickoff"].filter(Boolean).join(" · ")
                      : `You're in ${couchName(mineSame)} · ${lockWhen}`
                  }
                  onClick={() => nav.push(weekSheet ? `${paths.gamePage(mineSame.seasonId!, mineSame.leagueId)}?to=move` : paths.gamePage(mineSame.seasonId!, mineSame.leagueId))}
                />
              )}
              {/* Start a game on its lengths, shortest first (casual-r1-spec.md "A day or a game tapped"; docs/PLAN-sport-show.md slice 4):
                  each row goes to Start a game with the length filled. A call on this game is its card's pill (one tap: This week,
                  Schedule), so the sheet doesn't start one itself. */}
              <section data-start-on>
                {(series || onSlate || left > 1) && <SportsLabel>Or a bigger game</SportsLabel>}
                {series && (
                  <OpenRow data="start-series" title="The series" line={`${series.games.length} games${series.from && series.to ? ` · ${seriesDates(series.from, series.to)}` : ""} · both teams' players`} onClick={() => onStart({ kind: "games", games: series.games })} />
                )}
                {onSlate && (
                  <OpenRow data="start-week" title={s.league.startsWith("football/") ? "The week's games" : "The day's games"} line="Every game still to come in the league" onClick={onSlate} />
                )}
                {left > 1 && <OpenRow data="start-season" title={`The ${s.team.short}' season`} line={`${left} games left · a draft, a lineup every week`} onClick={() => onStart({ kind: "season" })} />}
              </section>
            </>
          )}
        </section>
      ) : (
        <>
          {couch && !held && (over || !alongShown) && (
            <NavLink
              href={`${paths.league(s.league, "chat")}?thread=${encodeURIComponent(g.id)}`}
              data-game-thread
              className="nd-press mt-3 inline-flex h-11 items-center gap-1.5 text-[14px] font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
            >
              <MessageCircle className="size-4" aria-hidden />
              {talk ? `${talk} ${talk === 1 ? "message" : "messages"} in its thread` : "Talk about it"}
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </NavLink>
          )}
          {g.state === "in" && covering.length > 0 && <p className="mt-2 text-[14px] text-muted-foreground">Picks closed at kickoff.</p>}
          <VictoryLaps laps={lapsHere} meId={meId} />
        </>
      )}
      {couch && <JoinGameSheet couchId={couch.id} game={joining} onOpenChange={(o) => !o && setJoining(null)} />}
    </div>
  );
}

/** Start a game on a game still to come (B5): the one door, the sheet on This game with this matchup. */
function StartDoor({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-start-door
      onClick={onClick}
      className="nd-press mt-3 flex min-h-[72px] w-full items-center gap-3 rounded-[4px] px-3.5 py-2.5 text-left outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground"
    >
      <Gamepad2 className="size-6 flex-none" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="type-caption block text-[22px] leading-tight">Start a game on this one</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">A draft, pick&rsquo;em, the total, a player&rsquo;s line, squares or your own</span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Make a game's door on a game's sheet: "on the rest of it" while it's on (before, Start a game's StartDoor). */
function MakeDoor({ league, game, on }: { league: string; game: string; on: boolean }) {
  return (
    <button
      type="button"
      data-make-door={game}
      onClick={() => openMakeGame({ league, event: game })}
      className="nd-press mt-3 flex min-h-[72px] w-full items-center gap-3 rounded-[4px] px-3.5 py-2.5 text-left outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground"
    >
      <Gamepad2 className="size-6 flex-none" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="type-caption block text-[22px] leading-tight">{on ? "Make a game on the rest of it" : "Make a game on this one"}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{on ? "A pool on a stat, an over/under, who wins what’s left" : "Your words: how many, what counts, when"}</span>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** A couch game by its maker ("Riley's Pick'em"), not the engine's name for it ("Pick'em · Game 12"). */
export function couchName(c: JoinGame): string {
  // A rivalry's or a fan's call is named by its people already ("Riley vs Andrew", "Andrew's call").
  if (c.picked) return c.name.replace(/\s*·\s*(Game|Week|Episode)\s*\d+.*$/i, "");
  // Its kind alone ("Pick'em", "Over/under · 2nd half"): this game's sheet already says which game (decisions.md 2026-11-30).
  const kind = kindOf((c.gameName || c.name).replace(/\s*·\s*(Game|Week|Episode)\s*\d+.*$/i, ""));
  return c.runners[0] ? `${c.runners[0]}'s ${kind}` : kind;
}

/** "Nov 23–24", "Nov 30–Dec 2". */
function seriesDates(from: string, to: string): string {
  const d = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
  const [a, b] = [d(from), d(to)];
  return a.split(" ")[0] === b.split(" ")[0] ? `${a}–${b.split(" ")[1]}` : `${a}–${b}`;
}

/** A couch game that covers this game: its name, who's in, and its action (Join, Open, or Full). */
export function CouchGameRow({ c, started, spans, move, joinBelow, onOpen, onJoin }: { c: JoinGame; started: boolean; spans: boolean; move: string | null; joinBelow: boolean; onOpen: () => void; onJoin: () => void }) {
  const playing = !!c.you?.playing;
  const names = c.faces.map((f) => f.name);
  const who = names.length ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` +${names.length - 2}` : ""} · ${c.players} in` : `${c.players} in`;
  // A rivalry's or a call's game is joined by picking on This week's card (C1, C2): its words say what you'd do there.
  const join = c.picked === "call" ? "Back or fade" : c.picked === "rivalry" ? "Pick a side" : "Join";
  const action = playing ? (move ? <span className="font-semibold text-chyron-line">{move}</span> : "Open") : !started && (joinable(c) || !!c.picked) && !joinBelow ? join : null;
  return (
    <button
      type="button"
      data-couch-game={c.leagueId}
      onClick={playing ? onOpen : !started && joinable(c) ? onJoin : onOpen}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      <span className="flex flex-none -space-x-1.5">
        {c.faces.slice(0, 3).map((f) => (
          <Avatar key={f.userId} id={f.userId} name={f.name} size={24} />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-semibold">{couchName(c)}</span>
        <span className="mt-[3px] block truncate text-[13px] text-muted-foreground">
          {playing ? "You're in" : who}
          {spans ? " · this game counts in it" : ""}
        </span>
      </span>
      {action && <span className="flex flex-none items-center gap-0.5 text-[14px] font-bold">{action}<ChevronRight className="size-4 text-muted-foreground" aria-hidden /></span>}
    </button>
  );
}
