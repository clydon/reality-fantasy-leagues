"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Plus, RotateCcw, type LucideIcon } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import { spanName } from "@/lib/game/spans";
import { GAME_NAMES } from "@/lib/server/league-season";
import { joinable, JoinButton, JoinGameSheet } from "../couch/join-game";
import { openStartGame } from "../couch/start-game";
import { airTime, lockTime } from "../clock";
import { useCouchGames, useCouchOthers, useSeasonArchive, useSeasonWaivers, useStartOptions, type DraftGame, type GameView, type JoinGame } from "../data";
import { ownName } from "../games";
import { paths } from "../routes";
import { episodesOf, seasonOver, type ShowData } from "./use-show";
import { usePushedPage } from "../ui/page";
import { GameCard, JoinChip } from "./board";
import { dueTitle } from "@/lib/game/due-words.js";
import { foldGames, LINES_FROM, orderGames, waitingWords } from "./card-words";
import { GameLines } from "./game-lines";
import { IfYouLike, likes } from "./if-you-like";
import { playsWaivers } from "./waivers";
import { moveCard } from "./moves";
import { stripState } from "./strip";
import type { Door } from "./game-sheets";
import { latestSeen, QuickResults, quickName } from "./night";
import { hasPacePlate } from "./pace-plate";
import { Block } from "./parts";
import { oneGame } from "./this-week";
import { useOpenWatch } from "./watch-open";
import { useRevealStakes } from "./seen-it";
import { useMe } from "../session";
import { WonHere } from "../won/door";
import { SeasonWon } from "../won/page";
import { AgainLine, askOf, LaunchRow, People, QuickRow, sortGames, startWords } from "./whats-on";
import type { YourMove } from "./your-move";

// A show's Games tab (docs/PLAN-tonight-a2.md part 3; docs/design-round/tonight-a2/games-shape.md, "The tab's order"): your games, one card
// each (board.tsx GameCard; a one-episode game for the next episode, its row in a card), then the games that ended with the last one, the
// couch's to join, Start a game, each episode's extras, your finished games. Someone who only watches: the couch's games where yours
// would be. A sport's tab is whats-on.tsx WhatsOn, as it was.

/** A one-episode game's row, in the cards' own frame. */
const InCard = ({ children }: { children: ReactNode }) => <div className="rounded-[4px] bg-card px-3.5 py-1 outline-1 -outline-offset-1 outline-border">{children}</div>;

/** Start a game, Play it again, Make a game on an episode: one row each, a plus (or its own sign) on the raised fill. */
function StartLine({ icon: Icon = Plus, data, title, sub, onClick }: { icon?: LucideIcon; data: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" data-start-row={data} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 py-1.5 text-left">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block">{title}</b>
        <small className="type-small block text-muted-foreground">{sub}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** The ways to start one here: any length from one row (the wizard asks), an episode that's out and not seen (Make a game on it), and once
 *  the season's out, at your own pace and Play it again on the next. */
function Starts({ show }: { show: ShowData }) {
  const openWatch = useOpenWatch();
  const h = show.header;
  const seasonId = h?.seasonId;
  const couchId = show.couch?.id ?? null;
  const over = !!h && (h.status === "completed" || (seasonOver(show) && !show.upNext));
  const opts = useStartOptions(seasonId ?? null, couchId, null, over);
  const next = over ? (opts.data?.nextSeason ?? null) : null;
  const finished = (show.play ?? []).find((g) => !g.solo);
  // The episode on now, or the first one out you haven't seen: a game on it, from your point.
  const live = show.upNext?.live ? show.upNext.number : null;
  const mine = (show.seenThrough ?? show.latestAired) + 1;
  const out = live ?? (!over && mine <= show.latestAired ? mine : null);
  return (
    <section className="mt-4 px-4">
      {out !== null && <StartLine data="make" title={`Make a game on ${epName(show.words, out, "short")}`} sub={`${live ? "On now" : "Out now"} · from your point on, anyone on the couch can join`} onClick={() => openWatch(out, { make: true })} />}
      <StartLine
        data={over ? "pace" : "start"}
        title={over ? "Start a game at your own pace" : "Start a game"}
        sub={over ? "Pick before each episode, reveal after. Anyone on the couch joins from wherever they are" : `For one ${show.words.episode.toLowerCase()}, a run of them, or the season`}
        onClick={() => openStartGame({ seasonId, couchId })}
      />
      {next && <StartLine icon={RotateCcw} data="again" title={`Play it again on ${next.label}`} sub={`${finished ? ownName(finished) : "The same game"}, from its first episode. The couch hears about it`} onClick={() => openStartGame({ seasonId: next.seasonId, couchId, again: finished?.leagueId ?? null })} />}
    </section>
  );
}

/** A fold's row: how many more, and which. */
function MoreRow({ n, names, data, onClick }: { n: number; names: string[]; data: Record<string, number>; onClick: () => void }) {
  return (
    <button type="button" {...data} onClick={onClick} className="nd-press flex min-h-14 w-full items-center gap-2.5 py-2 text-left">
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{`${n} more games`}</b>
        <small className="mt-0.5 block text-detail text-muted-foreground">{names.join(" · ")}</small>
      </span>
      <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

export function ShowGames({ show, moves, drafts, extras: oneNight, open, asked }: { show: ShowData; moves: Map<string, YourMove[]>; drafts: DraftGame[]; extras: ReactNode; open: (d: Door) => void; asked: { game: string | null; ep: number | null } }) {
  const me = useMe();
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const playing = show.games.some((g) => g.yourRole);
  const seen = latestSeen(show);
  const onCouch = !!couchId && !show.solo && !show.readOnly;
  const archive = useSeasonArchive(seasonId, couchId, !!seasonId);
  const couchGames = useCouchGames(couchId, onCouch);
  // The couch's games you're not in, at your own mark; an ended one stays until it's archived.
  const others = useCouchOthers(seasonId, onCouch ? couchId : null, true);
  const page0 = archive.data?.pages[0];
  const door = usePushedPage("archive");
  // Someone in no games sees the episode's extras open: the lightest thing to play.
  const [extras, setExtras] = useState(!playing);
  const [all, setAll] = useState(false);
  const [allCouch, setAllCouch] = useState(false);
  const [allWaiting, setAllWaiting] = useState(false);
  const [joinSheet, setJoinSheet] = useState<JoinGame | null>(null);

  // ---- yours ----
  const { nights } = sortGames(show);
  const airing = show.latestAired + 1;
  // A game in stages drafts for the stage it's on, never for one still to come (the card said nothing of when it starts: lane 7 part 16).
  const stageOn = (g: GameView) => (show.play ?? []).filter((x) => x.stageOf === g.leagueId && !x.over).sort((a, b) => (a.from ?? 999) - (b.from ?? 999))[0]?.leagueId ?? g.leagueId;
  const draftOf = (g: GameView) => drafts.find((d) => (d.leagueId === g.leagueId || d.leagueId === stageOn(g)) && d.phase !== "done") ?? null;
  const dueOf = (g: GameView) => !g.done && (!!moves.get(g.leagueId)?.some((m) => m.due) || (!!g.sheet && g.sheet.of > 0 && g.sheet.answered < g.sheet.of) || show.moves.some((m) => m.kind === "calls" && m.leagueId === g.leagueId));
  const yours = orderGames(
    (show.play ?? [])
      // A one-episode game that's over is its episode's (below), then the archive's.
      .filter((g) => !g.stageOf && !(oneGame(g) && g.over))
      .map((g) => ({ id: g.leagueId, g, due: !g.archived && !g.over && (dueOf(g) || dueOf((show.play ?? []).find((x) => x.leagueId === stageOn(g)) ?? g)), archived: !!g.archived, over: g.over, quick: nights.includes(g), waits: !!draftOf(g) || (hasPacePlate(g) && !g.over), started: g.from !== null && g.from <= airing, from: g.from, end: g.to ?? episodesOf(show) })),
    seen
  );
  // What's due in the order the strip and the run take them.
  const nth = (id: string) => ((i) => (i < 0 ? Infinity : i))(show.moves.findIndex((m) => m.leagueId === id));
  const dues = yours.filter((x) => x.due).sort((a, b) => (nth(a.id) === nth(b.id) ? 0 : nth(a.id) - nth(b.id)));
  yours.splice(0, dues.length, ...dues);
  // One-episode games with nothing to do now (answered and waiting on your reveal, or opening after one): a row for all of them, after
  // the games you're playing, never nine cards above them.
  const waits = yours.filter((x) => x.quick && !dueOf(x.g) && x.id !== asked.game && ((x.g.from as number) <= show.latestAired || !!x.g.sheet?.behind));
  const waiting = waits.length ? waitingWords(waits.map((x) => x.g.from as number), show.latestAired, show.words.ep) : null;
  // From four season games on, a line each, one open at a time; the finished ones (but what ended with the last episode) are one line under them.
  const season = yours.filter((x) => !x.quick);
  const asLines = season.filter((x) => !x.over && !x.archived).length >= LINES_FROM;
  const done = season.filter((x) => (x.over && !(seen != null && x.end >= seen)) || x.archived);
  const fold = asLines || done.length > 1 ? done.filter((x) => x.id !== asked.game) : [];
  const { shown, folded } = foldGames(yours.filter((x) => !waits.includes(x) && !(fold.length > 1 && fold.includes(x))), (x) => dueOf(x.g) || x.id === asked.game, all, asLines ? 14 : 5);
  const [allDone, setAllDone] = useState(false);
  // What the show's own list calls a due move, for its game's line.
  const verbIn = (g: GameView) => {
    const ids = [g.leagueId, stageOn(g)];
    const m = show.moves.find((x) => ids.includes(x.leagueId) && x.kind !== "results");
    if (m) return dueTitle(moveCard(m, seasonId, false, false, show.words.episode, show.words.names).title);
    const own = moves.get(stageOn(g))?.find((x) => x.due);
    return own ? own.title : null;
  };
  const liked = likes(useSeasonWaivers(seasonId, couchId, playsWaivers(show)).data?.games ?? []).map((w) => w.leagueId);
  // Its own name (Start a game names it after what was made: E2's review, BACKLOG 447), its kind's only where it has none.
  const nameOf = (g: GameView) => (g.solo === "public" ? "Everyone" : g.name?.trim() || (GAME_NAMES[g.gameName] ?? g.gameName));
  const held = yours.filter((x) => !x.over && !x.archived && !x.g.done && x.g.revealFirst !== null && !moves.get(x.id)?.some((m) => m.due)).map((x) => x.g.revealFirst as number);
  const revealFirst = held.length ? Math.min(...held) : null;
  const stakes = useRevealStakes(show, revealFirst !== null);
  const stage = seen === null ? null : (show.episodes?.episodes.find((e) => e.number === seen)?.stage ?? null);
  const behind = seen !== null && seen < show.latestAired;
  // Early results (the final ones land at noon the next day), or held at your mark: said once, beside the count.
  const aside = (n: number) => [`${n} ${n === 1 ? "game" : "games"}`, stage === "early" ? "early results" : behind ? `at ${epName(show.words, seen!, "short")}` : null].filter(Boolean).join(" · ");
  // Three or fewer season games going: each closed card has room for its whole picture; more, and the list holds its height. (A finished or
  // archived one draws none, so it doesn't count.)
  const few = (xs: { quick?: boolean; over: boolean; archived?: boolean }[]) => xs.filter((x) => !x.quick && !x.over && !x.archived).length <= 3;
  const tall = few(yours);
  // The open strip's own game (strip.tsx ToDo): its card, first under it, doesn't ask the same again.
  const top = stripState(show);
  const lead = top?.tone === "due" ? (top.todo?.leagueId ?? null) : null;
  const card = (g: GameView, under = false) => (
    <GameCard key={g.leagueId} show={show} g={g} name={nameOf(g)} moves={moves.get(stageOn(g))} draft={draftOf(g)} open={open} tall={tall || under} under={under} liked={liked.includes(stageOn(g))} asked={!under && lead === stageOn(g)} startOpen={asked.game === g.leagueId && asked.ep !== null} />
  );

  const quick = (g: GameView) => (
    <InCard key={g.leagueId}>
      <QuickRow show={show} g={g} move={moves.get(g.leagueId)?.[0] ?? null} length={epName(show.words, g.from as number, "short")} />
    </InCard>
  );

  // ---- what ended with the last episode ----
  // Every game that ended with it and has no card above (a short game leaves the running read once it's over).
  const results = (page0?.games ?? []).filter((a) => a.ended === seen && !!a.you && !yours.some((x) => x.id === a.leagueId));
  const newest = page0?.games.length ? Math.max(...page0.games.map((g) => g.ended)) : null;
  const last = newest === null ? [] : (page0?.games ?? []).filter((g) => g.ended === newest && g.from === g.to);

  // ---- the couch's ----
  const joins = (couchGames.data?.games ?? []).filter((j) => j.seasonId === seasonId);
  const joinOf = new Map(joins.map((j) => [j.leagueId, j]));
  const fromOf = (j: JoinGame) => (j.ownPace ? epName(show.words, (seen ?? 0) + 1, "short") : j.underway ? epName(show.words, j.latest + 1, "short") : null);
  const openTo = joins.filter(joinable);
  const next = (show.seenThrough ?? show.latestAired) + 1;
  const quickTo = openTo.filter((j) => !!j.span && j.span.from === j.span.to && j.span.from >= next && j.span.from <= Math.max(next, airing)).sort((a, b) => a.span!.from - b.span!.from);
  const longTo = openTo.filter((j) => !(j.span && j.span.from === j.span.to));
  const views = orderGames(
    (others.data?.games ?? [])
      .filter((v) => !v.stageOf && !oneGame(v))
      .map((g) => ({ id: g.leagueId, g, archived: !!g.archived, over: g.over, quick: false, waits: false, started: g.from !== null && g.from <= airing, from: g.from, end: g.to ?? episodesOf(show) })),
    // (What you could still join first: nobody here finished anything.)
    null
  ).map((x) => x.g);
  // Someone who plays none sees every one of the couch's; someone who plays, the ones they could join.
  const theirs = playing ? views.filter((v) => longTo.some((j) => j.leagueId === v.leagueId)) : views;
  // One the couch's read doesn't have yet keeps its plain row.
  const plain = longTo.filter((j) => !views.some((v) => v.leagueId === j.leagueId));
  const couchShown = foldGames(theirs, (v) => v.leagueId === asked.game, allCouch);
  const joinName = (j: JoinGame) => j.name?.trim() || (GAME_NAMES[j.gameName] ?? j.gameName);
  const E = show.words.ep;
  const when = show.upNext?.airAt ? airTime(Date.parse(show.upNext.airAt)) : null;
  const joinRow = (j: JoinGame, quick: boolean) => (
    <InCard key={j.leagueId}>
      <LaunchRow
        data={{ "data-join-row": j.leagueId, "data-quick-join": quick ? j.leagueId : undefined, "data-join-game": quick ? undefined : j.gameName }}
        name={quick ? quickName(j.name) : joinName(j)}
        length={quick ? epName(show.words, j.span!.from, "short") : j.span ? spanName(j.span.from, j.span.to, { singular: E, plural: `${E}s` }) : "Season"}
        // Its page opens for someone not in it (slice 3, BACKLOG 319): look before joining.
        href={paths.gamePage(seasonId, j.leagueId)}
        second={
          <>
            <People faces={j.faces.map((f) => ({ id: f.userId, name: f.name }))} />
            <small className="min-w-0 text-detail text-muted-foreground">{quick ? `${askOf(j)} · before you watch` : startWords(j, E, show.words.names)}</small>
          </>
        }
        right={couchId ? <JoinButton couchId={couchId} g={j} onJoin={setJoinSheet} /> : null}
      />
    </InCard>
  );
  const couch = (theirs.length > 0 || plain.length > 0 || quickTo.length > 0) && (
    <Block title={playing ? "Games to join" : "The couch's games"} aside={playing ? (quickTo.length ? when : null) : views.length ? aside(views.length) : undefined}>
      <div data-games-couch data-couch-games={playing ? undefined : (seen ?? 0)} className="flex flex-col gap-2.5">
        {quickTo.map((j) => joinRow(j, true))}
        {couchShown.shown.map((v) => {
          const j = joinOf.get(v.leagueId);
          return <GameCard key={v.leagueId} show={show} g={v} name={v.name} watcher tall={few(theirs)} open={open} among={others.data?.games ?? null} join={couchId && j ? <JoinChip couchId={couchId} g={j} from={fromOf(j)} onJoin={setJoinSheet} /> : null} startOpen={asked.game === v.leagueId && asked.ep !== null} />;
        })}
        {plain.map((j) => joinRow(j, false))}
        {couchShown.folded.length > 0 && <MoreRow n={couchShown.folded.length} names={couchShown.folded.map((v) => v.name)} data={{ "data-games-couch-fold": couchShown.folded.length }} onClick={() => setAllCouch(true)} />}
      </div>
    </Block>
  );

  return (
    <div data-whats-on="show">
      {playing && <IfYouLike show={show} />}
      {yours.length > 0 && (
        <Block title="Your games" aside={aside(yours.length)}>
          {/* Behind, or at your own pace: no card asks for a move until the next results are seen, so it's said once. */}
          {revealFirst !== null && (
            <p className="type-small -mt-1 mb-3 text-muted-foreground">
              {`Your next moves open once you've seen ${epName(show.words, revealFirst, "short")}: who went home decides who you can pick.`}
              {stakes && (
                <span data-games-stakes className="mt-1 block">
                  {stakes.lead}
                  <b className="font-bold text-foreground">{lockTime(Date.parse(stakes.at))}</b>
                  {stakes.rest}
                </span>
              )}
            </p>
          )}
          <div data-games-season className="flex flex-col gap-2.5">
            {asLines ? (
              <>
                {shown.filter((x) => x.quick).map((x) => quick(x.g))}
                <GameLines show={show} ep={seen || null} asked={asked.game} games={shown.filter((x) => !x.quick).map((x) => ({ g: x.g, name: nameOf(x.g), draft: draftOf(x.g), due: x.due ? verbIn(x.g) : null }))} card={(g) => card(g, true)} />
              </>
            ) : (
              shown.map((x) => (x.quick ? quick(x.g) : card(x.g)))
            )}
            {fold.length > 1 &&
              (allDone ? (
                fold.map((x) => card(x.g))
              ) : (
                <button type="button" data-games-done={fold.length} onClick={() => setAllDone(true)} className="nd-press flex min-h-12 w-full items-center gap-2.5 px-3.5 text-left">
                  <span className="type-row min-w-0 flex-1">Finished games</span>
                  <span className="type-num text-num-row text-muted-foreground">{fold.length}</span>
                  <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
                </button>
              ))}
            {folded.length > 0 && <MoreRow n={folded.length} names={folded.map((x) => nameOf(x.g))} data={{ "data-games-fold": folded.length }} onClick={() => setAll(true)} />}
            {waiting &&
              (allWaiting ? (
                waits.map((x) => quick(x.g))
              ) : (
                <button type="button" data-games-waiting={waits.length} onClick={() => setAllWaiting(true)} className="nd-press flex min-h-14 w-full items-center gap-2.5 rounded-[4px] bg-card px-3.5 py-2.5 text-left outline-1 -outline-offset-1 outline-border">
                  <span className="min-w-0 flex-1">
                    <b className="type-row block font-bold">{waiting.title}</b>
                    <small className="type-small mt-0.5 block text-muted-foreground">{waiting.line}</small>
                  </span>
                  <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
                </button>
              ))}
          </div>
        </Block>
      )}
      {!yours.length && !couch && (onCouch && others.isPending ? (
        <div aria-busy className="mx-4 mt-[26px] h-48 motion-safe:animate-pulse rounded-[4px] bg-card" />
      ) : (
        <Block title={playing ? "Your games" : "The couch's games"}>
          <p data-games-none className="type-small -mt-1 text-muted-foreground">{`No game on this show yet. One ${show.words.episode.toLowerCase()} is enough to start.`}</p>
        </Block>
      ))}
      {(results.length > 0 || last.length > 0) && (
        <section className="mt-5 px-4" data-night-results={seen ?? undefined}>
          {results.length > 0 && (
            <>
              <h3 className="type-label pb-1.5 text-muted-foreground">{`Ended with ${epName(show.words, seen!, "short")}`}</h3>
              <QuickResults quick={results} show={show} n={seen!} open={open} />
            </>
          )}
          <AgainLine show={show} games={last.filter((a) => ![...nights.map((g) => g.name), ...quickTo.map((g) => g.name)].some((x) => quickName(x) === quickName(a.kind)))} />
        </section>
      )}
      {couch}
      {!show.solo && show.ready && <Starts show={show} />}
      <section className="mt-3 px-4">
        <div data-night-extras={extras ? "open" : "closed"} className="border-t border-border">
          <button type="button" aria-expanded={extras} onClick={() => setExtras(!extras)} className="flex min-h-12 w-full items-center gap-1.5 text-left text-body-small font-semibold text-muted-foreground">
            {`Also each ${show.words.episode.toLowerCase()}: bingo, trivia, calls and polls`}
            <ChevronDown className={`size-4 flex-none transition-transform duration-200 motion-reduce:transition-none ${extras ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {extras && oneNight}
        </div>
      </section>
      <WonHere won={page0?.won} others={others.data?.games} me={me.id} onClick={door.show} />
      {couchId && <JoinGameSheet couchId={couchId} game={joinSheet} onOpenChange={(o) => !o && setJoinSheet(null)} />}
      <SeasonWon seasonId={seasonId} couchId={onCouch ? couchId : null} own={page0?.won} />
    </div>
  );
}
