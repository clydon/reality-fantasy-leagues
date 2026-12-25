"use client";

import { draftRoomPage, draftSoonWords, draftWhen, startWords } from "../show/draft-words";
import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Gamepad2, Hourglass, Link2, Plus, RotateCcw, Tv } from "lucide-react";
import { dueTitle } from "@/lib/game/due-words.js";
import { airTime, calmWhen, comingTime, dayDiff, hourOf, lockTime, ticks } from "../clock";
import { START_EARLY_MS } from "@/lib/game/watch-along";
import { UNFRAMED } from "@/lib/art-frame";
import {
  plansApi,
  useInviteCode,
  useSetPlans,
  type Couch,
  type CouchHub,
  type FeedItem,
  type Home,
  type HomeShow,
  type Move,
  type PlayingGame,
  type WatchPlan,
  type WatchingNow,
} from "../data";
import { openCouchSheet } from "../couch/couch-sheets";
import { plainName } from "../couch/where";
import { openStartGame } from "../couch/start-game";
import { midLine, useFinalLine } from "../final-words";
import { ordinal, ownName } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Avatar, useNow } from "../ui/bars";
import { Btn, SectionHead } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { NoSignal } from "../show/getting-ready";
import { gameDoor, toTheMove } from "../sports/sheets";
import { useGlances, useResults } from "../sports/results";
import { lineupDueLine } from "@/lib/sports/lineup-words";
import { LeagueCard, useLeagueCards } from "./league-cards";
import { GamesMark } from "./games-mark";
import { openWatching } from "../watching/sheets";
import { useOpenTogether } from "../show/watch-open";
import { usePracticeShows } from "../tour/practice-shows";
import { epName, showWords, type GameLabel } from "@/lib/game/show-words";
import { moveCard } from "../show/moves";
import { TeamMark } from "../sports/parts";
import { useNextGame } from "./sports-day";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { plateRows, verbOf, type PlateRow } from "./plate-rows";
import { someNamed } from "@/lib/game/people-named";
import { moveHref } from "./move-href";
import { missedHere } from "@/lib/hub/missed";
import { movesByDue, nextShow, revealing, showOfMove } from "./next-show";
import { seasonTail, seasonWord } from "@/lib/game/season-name.js";

export { movesByDue, nextShow, showOfMove };

// The hub's sections (the mock's index.html hub, refine.js wireHub, hubplus.js, watching.js, fresh.js), in the order
// screens/home.tsx lays them out. Real (step 8): the status line and Up next (results to reveal first, then what's due,
// then the soonest airing), your shows (each poster's best place, flipping to your games), On the couch (the feed) and
// what the grows-with-you hub promises; who's on now since step 13 part 2, Up next's planned night since part 3.

const showName = (s: HomeShow) => s.show.name.replace(/^The /, "");

// ---------- your moves, in words ----------

const MOVE_TAG: Record<string, string> = {
  lineup: "Lineup",
  pick: "Pick",
  calls: "Call it",
  questions: "Sheet",
  pickup: "Waivers",
  twist: "Twist",
  draftTurn: "Draft",
  blindDraft: "Draft",
  lateJoin: "Start",
  results: "Results",
  invite: "Invite",
};

/** A sport's season's game by its episode ("Bills at Chiefs": its game names' short form), else null (a show, or a slate's week). */
function gameNameOf(show: HomeShow, episode: number | null | undefined): string | null {
  if (show.show.kind !== "sport" || episode == null) return null;
  return show.gameNames?.[episode]?.short ?? null;
}

/** "your Survivor lineup locks Wed 8:05 PM", from the move and its show. */
export function moveLine(m: Move, show?: HomeShow) {
  const name = show ? showName(show) : m.leagueName;
  const when = m.deadline ? comingTime(Date.parse(m.deadline)) : null;
  if (m.kind === "lineup") return `your ${name} lineup ${when ? `locks ${when}` : "is due"}`;
  if (m.kind === "pick") return `your ${name} pick ${when ? `locks ${when}` : "is due"}`;
  if (m.kind === "calls") return `your ${name} calls ${when ? `close ${when}` : "are due"}`;
  if (m.kind === "questions") return `your ${name} sheet ${when ? `locks ${when}` : "is due"}`;
  if (m.kind === "squares") return `your ${name} squares ${when ? `lock ${when}` : "are open"}`;
  if (m.kind === "twist") return `your ${name} twist ${when ? `closes ${when}` : "is yours to choose"}`;
  if (m.asYouGo) return `${m.text.charAt(0).toLowerCase()}${m.text.slice(1)} on ${name}${m.watch ? " before you watch on" : when ? ` by ${when}` : ""}`;
  if (m.kind === "pickup") return `${name} waivers ${when ? `close ${when}` : "are open"}`;
  return m.text.charAt(0).toLowerCase() + m.text.slice(1);
}

/**
 * One line, what needs you first: results in to reveal (a show's, and how many moves are due besides), else the moves
 * due and the first, else the morning update's final scores (good news, teal), else that you're all set. Taps through
 * to that show.
 */
export function StatusLine({ home }: { home: Home }) {
  const moves = movesByDue(home.moves);
  const reveal = revealing(home)[0];
  // When the early results' episode has its final ones (final-words.ts).
  const finalWords = useFinalLine(reveal?.results.reveal?.stage, reveal?.results.reveal?.finalAt);
  const first = moves[0];
  const morning = home.shows.find((s) => s.results?.final);
  const show = reveal ?? (first && showOfMove(home, first)) ?? morning;
  const kind = reveal ? "reveal" : first ? "moves" : morning ? "final" : "set";
  const due = `${moves.length} ${moves.length === 1 ? "move" : "moves"} due`;
  const body = (
    <>
      <i className={`size-2 flex-none rounded-full ${kind === "reveal" || kind === "moves" ? "bg-chyron-line" : "bg-good"}`} aria-hidden />
      <span className="flex-1">
        {kind === "reveal" ? (
          <>
            <b className="text-foreground">{reveal.results.reveal!.stage === "early" ? "Early results are in" : "Final results are in"}</b> · {showName(reveal)} {epName({ episode: "Episode", names: reveal.gameNames }, reveal.results.reveal!.episode)}
            {reveal.results.reveal!.stage === "early" && finalWords ? ` · ${midLine(finalWords)}` : ""}
            {moves.length ? ` · ${due}` : ""}
          </>
        ) : kind === "moves" ? (
          <>
            <b className="text-foreground">{due}</b> · {moveLine(first, show)}
          </>
        ) : kind === "final" ? (
          <>
            <b className="text-foreground">Final results are in</b> · {showName(morning!)} {epName({ episode: "Episode", names: morning!.gameNames }, morning!.results.final!.episode)}
          </>
        ) : (
          <>
            <b className="text-foreground">You&rsquo;re all set</b> · nothing due this week
          </>
        )}
      </span>
      <ChevronRight className="size-5 flex-none" aria-hidden />
    </>
  );
  const cls = "nd-press mx-4 mb-3 mt-1 flex items-center gap-2.5 rounded-[3px] bg-card px-3 py-2.5 text-left text-sm text-muted-foreground";
  return show ? (
    <NavLink href={paths.show(show.seasonId)} data-status={kind} className={cls}>
      {body}
    </NavLink>
  ) : (
    <div data-status={kind} className={cls}>
      {body}
    </div>
  );
}

// ---------- Up next ----------

export { moveHref };

/** A sport's games of yours on Home's hero: each with how it stands as the league's Games tab says it (held, only what you've seen), and
 *  whether it's over. */
function useSportRows(show: HomeShow): SportPlateRow[] {
  const league = show.sportsLeague ?? "";
  const res = useResults(league, null, !!league);
  const now = useNow(false);
  const said = useGlances(league, res, now);
  if (!league || !res.ready) return [];
  return res.seen
    .filter((x) => show.games.some((g) => g.leagueId === x.r.leagueId && !g.archived))
    .map((x) => ({ row: { id: x.r.leagueId, name: x.kind ?? x.r.name, glance: said.get(x.r.leagueId)?.line ?? "", danger: false, to: paths.gamePage(show.seasonId, x.r.leagueId) }, over: x.r.over && !x.held, begun: x.games.length > 0 && x.games.every((g) => !!g.at && Date.parse(g.at) <= now), on: x.games.length === 1 && x.games[0].sides.length === 2 ? `${x.games[0].sides[0].short} at ${x.games[0].sides[1].short}` : null }));
}

/**
 * The next thing (the design round's step 7, docs/design-round/step7-hub-spec.md): the show on next on its art, its episode and
 * when said once, and on a caption plate the one thing it needs from you, needs-you first: results to reveal, else your due move
 * (opening its editor in one tap), else the morning update's final scores (teal), else all set (quiet, no yellow). The plate is
 * the strip's object (step 3): its tag the episode, its title the move, its line who's in and a lock only when it isn't the
 * airtime. Moves due on other shows are one line under it. Who's set is a count (the faces are Your people's, under On TV).
 * Watch along only when there's something out to watch. The whole card opens the show (the user, 2026-10-30): the name's link
 * stretches over it, and the plate, a planned night and Watch along sit above it with their own taps.
 */
export function UpNext(p: UpNextIn) {
  // A sport's reads are asked for a sport alone.
  return p.show.show.kind === "sport" ? <SportUpNext {...p} /> : <UpNextOf {...p} sportRows={[]} />;
}

type UpNextIn = { home: Home; show: HomeShow; couch: Couch | null; hub?: CouchHub };
/** `begun`: every one of its games has started, so it isn't about the one that's next; `on`: the one it's on ("Steelers at Jaguars"). */
type SportPlateRow = { row: PlateRow; over: boolean; begun: boolean; on: string | null };

function SportUpNext(p: UpNextIn) {
  return <UpNextOf {...p} sportRows={useSportRows(p.show)} />;
}

/** By when a show's move is yours, on the move itself (the walk, 2026-12-23: Home named it and left the time to the show's name over it), in the
 *  strip's and the push's words: "by 8 PM tonight", "choose by Tue 8 PM", "before you start watching". */
const byLine = (m: Move, at: number | null) => (m.late || m.watch || (at == null && (m.kind === "lineup" || m.kind === "pick")) ? "before you start watching" : at == null ? null : `${(m.kind === "pickup" && !m.asYouGo) || m.kind === "twist" ? "choose by" : "by"} ${lockTime(at)}`);

function UpNextOf({ home, show, couch, hub, sportRows }: UpNextIn & { sportRows: SportPlateRow[] }) {
  const up = show.upNext;
  const reveal = show.results?.reveal ?? null;
  const final = !reveal ? (show.results?.final ?? null) : null;
  const due = movesByDue(home.moves);
  const here = (m: Move) => show.games.some((g) => g.leagueId === m.leagueId);
  const move = due.find(here);
  const moreHere = due.filter((m) => here(m) && m !== move).length;
  // A sport's move never counts in a show's more line (Home's round: it's the Scores strip's).
  const sportMove = (m: Move) => showOfMove(home, m)?.show.kind === "sport";
  const elsewhere = due.filter((m) => !here(m) && (show.show.kind === "sport" || !sportMove(m)));
  const otherShow = elsewhere.length ? showOfMove(home, elsewhere[0]) : undefined;
  // Who's in: in the game of the move on the plate ("0 of 4 picked"), else in this couch's game here (a lineup's before a pick's).
  const couchHere = show.progress.filter((p) => !couch || couch.games.some((g) => g.leagueId === p.leagueId));
  const pool = couchHere.length ? couchHere : show.progress;
  const progress =
    (move && pool.find((p) => p.leagueId === move.leagueId)) ?? [...pool].sort((a, b) => Number(a.label !== "lineups set") - Number(b.label !== "lineups set"))[0];
  const t = up?.airAt ? Date.parse(up.airAt) : null;
  const now = useNow(t != null && ticks(t));
  const finalWords = useFinalLine(reveal?.stage, reveal?.finalAt);
  // A team's season by the game the move or the next episode is ("Bills at Chiefs"), never "Chiefs, 2026 season" (BACKLOG 424 g).
  const name = gameNameOf(show, move?.episode ?? up?.number ?? null) ?? showName(show);
  const href = paths.show(show.seasonId);
  // A sports game (the user, 2026-11-15: three lines for "Cowboys at Eagles, Nov 17 · Tue 10:07 PM · in 2 days"): the matchup with
  // its two marks on one line, the teams' colours behind it when there's no art, no repeated date or "Game 1".
  const game = useNextGame(home, couch, show);
  const words = showWords(show.show.terms, show.gameNames);
  // A one-letter short form (a sport's "G") reads as the word in full here.
  const ep = words.ep.length > 1 ? words.ep : words.episode;
  // A team's game by its name ("KC @ BUF"), else "Ep 4".
  const tagOf = (n: number, form: "tag" | "short" = "tag") => epName({ episode: words.episode, ep, names: words.names }, n, form);
  const live = !reveal && !!up?.live;
  const playing = show.games.length > 0;
  // A game here whose draft hasn't started (the home's draft-soon.ts read), for the plate when nothing of yours is due.
  const soonGame = show.games.find((g) => g.draftSoon && !g.draftSoon.waits && g.yourRole) ?? null;
  // A couch game on the show you could join (you're in none here): the plate's join, when nothing else is on it.
  const joinHere = !playing && couch ? (couch.games.find((g) => g.seasonId === show.seasonId && !g.archived && !g.yourRole && !g.solo) ?? null) : null;
  // Your games here, a row each in its own unit (lane 7 part 3): the ones going on, then any that ended with the last episode you watched,
  // told until the next one (part 13; it left Home the night it ended).
  // A sport's are its results read's, the league's Games tab's own words (lane 6 part 61: the hub reads a show's episodes, and said
  // "Starts Ep 1" of a season league in its last week).
  const sport = show.show.kind === "sport";
  const mine = sport ? [] : (hub?.games ?? []).filter((g) => g.seasonId === show.seasonId && !g.archived);
  const going = mine.filter((g) => g.life !== "end" && g.life !== "archived" && (g.chip || g.fact || g.line));
  const ended = going.length ? mine.filter((g) => g.life === "end" && g.through === (show.seenThrough ?? show.latestAired)) : [];
  const listed = sport ? sportRows.map((x) => x.row) : plateRows([...going, ...ended], show.seasonId, (id) => verbOf(show.games.find((g) => g.leagueId === id)));
  const kind = reveal ? "reveal" : move ? "move" : final ? "final" : live ? "live" : playing && up ? "set" : "none";
  // A night the couch planned on this show (the soonest you can watch: never past your next episode) takes Watch along's place.
  const next = show.seenThrough == null ? Number.POSITIVE_INFINITY : show.seenThrough + 1;
  const night = couch ? ((home.plans ?? []).find((p) => p.seasonId === show.seasonId && p.couchId === couch.id && p.episode <= next) ?? null) : null;
  // Partway through a show, what's next is yours, never the show's next airing (docs/design-round/partway-spec.md: "Ep 12 · Mon 8 PM" to
  // somebody on Ep 4). A sport's games aren't watched in turn.
  const behindBy = show.show.kind !== "sport" && show.seenThrough != null && !live ? show.latestAired - show.seenThrough : 0;
  const mineNext = behindBy > 0 ? show.seenThrough! + 1 : null;
  // Something out to watch: on now, or an aired episode past your mark.
  const toWatch = live || (show.seenThrough != null && show.seenThrough < show.latestAired);
  const card = move ? moveCard(move, show.seasonId, false, false, words.episode, words.names) : null;
  const moveEp = move?.episode ?? up?.number ?? null;
  const lockAt = move?.deadline ? Date.parse(move.deadline) : null;
  // The lock in words only when it isn't the airtime (the head says the airtime: R1, each fact once).
  const lock = move && lockAt != null && lockAt !== t ? `${move.asYouGo ? "By" : move.kind === "pickup" ? "Due" : move.nextLock ? "Next game locks" : "Locks"} ${calmWhen(lockAt, now)}` : null;
  // The couch's count left the plate (Home's round: it read two ways); who's set waits for the ticked faces (BACKLOG 573).
  type Plate = { tag: string; tone: "due" | "good" | "set" | "soon"; title: string; line: string | null; to: string; rows?: PlateRow[]; more?: number; tick?: boolean };
  let plate: Plate | null = null;
  if (reveal) {
    const waiting = due.filter(here).length;
    const then = waiting ? `then ${waiting} ${waiting === 1 ? "move" : "moves"}` : null;
    // How many games it reveals (l1-views-shape.md §4: "3 games · every game at once"); one game by its own name.
    const yours = show.games.filter((g) => !g.archived);
    const count = yours.length > 1 ? `${yours.length} games` : (yours[0] ? ownName(yours[0]) : null);
    const why = reveal.stage === "early" ? (finalWords ? midLine(finalWords) : "Final results later") : yours.length > 1 ? "every game at once" : null;
    // The next one to watch, on Tonight, with having seen it beside it (partway-spec.md: the yellow is never the one that gives it away). A
    // sport's week, or a mark that isn't known: the results, never the yellow; its tap asks before anything shows.
    if (mineNext != null) plate = { tag: tagOf(mineNext), tone: "due", title: `Watch ${epName({ ...words, ep }, mineNext)}`, line: [behindBy > 1 ? `${behindBy} to watch` : reveal.stage === "early" ? "Early results wait until you've seen it" : "Results wait until you've seen it", behindBy > 1 ? count : null].filter(Boolean).join(" · "), to: paths.show(show.seasonId, "tonight") };
    else plate = {
      tag: tagOf(reveal.episode),
      tone: "good",
      title: show.show.kind === "sport" ? (reveal.stage === "early" ? "Show the early results" : "Show the results") : reveal.stage === "early" ? "Early results are in. Seen it?" : "Results are in. Seen it?",
      line: [count, why, then].filter(Boolean).join(" · "),
      to: `${paths.show(show.seasonId, "tonight")}?page=reveal&ep=${reveal.episode}`,
    };
  } else if (move && card) {
    const draft = move.kind === "draftStart" || move.kind === "draftTurn" || move.kind === "blindDraft";
    // How much is left on a sheet ("2 to go", "7 games"), said on the plate (round 21: "Finish your picks" said nothing of it).
    const todo = move.kind === "questions" ? (/\(([^)]+)\)$/.exec(move.text)?.[1] ?? null) : null;
    plate = {
      tag: draft
        ? "Draft"
        : move.needs?.length // (its title says the week)
          ? MOVE_TAG.lineup
        : moveEp != null && !game && up && moveEp !== up.number && lockAt != null
          ? new Date(lockAt).toLocaleDateString("en-US", { weekday: "short" })
          : moveEp != null && !game
            ? tagOf(moveEp)
            : (MOVE_TAG[move.kind] ?? "Your move"),
      tone: "due",
      title: card.title,
      line:
        move.kind === "draftStart"
          ? `${move.draftLate ? "It's set for after it airs" : startWords(move.draft).line} · ${move.leagueName}`
          : move.kind === "draftTurn"
            ? move.leagueName
            : move.needs?.length
              ? // A sport's lineup says why and its lock, as its game's page does (lineup-words.ts), the head's time or not: that's a start.
                `${move.leagueName} · ${lineupDueLine(move.needs, comingTime)}`
            : move.budget
              ? `${move.leagueName} · $${move.budget.total} to spend`
            : // "Couch Cup · Mon 8:00 PM": the game by its own name and the lock on one line (Home's round), the couch's count when
              // the lock is the airtime the head already says.
              // The episode it's for counts more: said beside the game (lane 7 part 17), since the move is the title.
              [move.leagueName, todo, (hub?.games ?? []).find((h) => h.leagueId === move.leagueId)?.counts?.replace(/^Ep \d+ /, "").replace(/^F/, "f") ?? null, show.sportsLeague ? (lock && lockAt != null ? `${move.kind === "pickup" ? "Due" : "Locks"} ${comingTime(lockAt)}` : null) : byLine(move, lockAt)].filter(Boolean).join(" · "),
      // A sport's game opens its own page (its season's Tonight is the league's page: round 21's two taps to the picks), on the move.
      // The rest of your games under it (part 13's check: one pick due hid how every other game stood, a last life among them): two at
      // most, in danger first, never one whose own move is due (that's the "Also" line's).
      ...((rest) => ({ rows: rest.length ? rest.slice(0, 2) : undefined, more: Math.max(0, rest.length - 2) }))(show.show.kind === "sport" ? [] : listed.filter((r) => !r.starts && !due.some((m) => m.leagueId === r.id))),
      to: show.sportsLeague ? toTheMove(gameDoor(moveHref(move, show.seasonId), show.seasonId, move.leagueId), move.kind) : moveHref(move, show.seasonId),
    };
  } else if (final) {
    plate = { tag: tagOf(final.episode), tone: "good", title: "Final results are in", line: "Every point counted", to: href };
  } else if (kind === "set" && soonGame?.draftSoon) {
    // A draft that hasn't started (docs/design-round/draft-start-spec.md): who it waits for, or when it starts, never "All set".
    const w = draftSoonWords(soonGame.draftSoon, soonGame.yourRole === "commissioner", (iso) => draftWhen(iso, now), ep);
    plate = { tag: "Draft", tone: w.due ? "due" : "soon", title: w.title, line: soonGame.name, to: w.backstage ? paths.backstage(show.seasonId) : `${paths.showPage(show.seasonId, draftRoomPage(soonGame.draftSoon.kind))}?game=${soonGame.leagueId}` };
  } else if (kind === "set" && up) {
    // At your own pace a move waits until you start watching (round e3r §8; E3 fixed the show's screens, the hub said airtime still).
    const own = show.games.length > 0 && show.games.every((g) => g.ownPace);
    // A sport's week locks player by player (round e3n's check: the strip said "until it airs").
    const setLine = progress ? `${progress.done} of ${progress.of} ${progress.label}` : null;
    // The finale (l1-views-shape.md §4): "All set for the finale", the game it hangs on with where you stand (the couch's hub read:
    // "Couch Cup · 2 points ahead of Jordan"; "you win if ..." waits for finale scenarios at a glance, the shape's A2).
    // A sport's last week is a week by its name, never a finale.
    const finale = !sport && !game && show.episodeCount != null && up.number === show.episodeCount;
    const atFinale = finale ? (hub?.games ?? []).find((g) => g.seasonId === show.seasonId && g.life === "final" && g.fact) : undefined;
    // "All set" only where a move exists and is made (the main session, 2026-12-20): a game that asks nothing this episode (best ball,
    // Outlast after its draft, Out of a hat) says where you stand instead, "2nd · 4 points behind Jordan", as its card does.
    const yours = show.games.filter((g) => !g.archived && g.yourRole);
    // A game you can't score in any more asks nothing either (lane 7 part 12).
    const gone = new Set([...(sport ? [] : (hub?.games ?? [])).filter((g) => g.out || g.life === "end").map((g) => g.leagueId), ...sportRows.filter((x) => x.over).map((x) => x.row.id)]);
    // Nor does one whose draft you're in for: your sheet is made and the draft waits on the others, with no team yet to be set.
    for (const g of hub?.games ?? []) if (g.life === "draft") gone.add(g.leagueId);
    const asks = yours.some((g) => !gone.has(g.leagueId) && (g.asks === undefined || g.asks === "each" || (g.asks === "finale" && finale)));
    // The next one's moves open with the last one's results: nothing to do, and nothing done, till they're in (the walk, 2026-12-23: "All set for
    // Ep 7" with no pick made for it, minutes after Ep 6). The strip's words.
    const weekly = yours.filter((g) => !gone.has(g.leagueId) && show.progress.some((p) => p.leagueId === g.leagueId));
    const pending = !sport && !own && weekly.length > 0 && show.progress.every((p) => p.episode < up.number) && !yours.some((g) => !gone.has(g.leagueId) && !weekly.includes(g) && ["questions", "weekly-calls"].includes(g.gameType));
    // Every game waiting on the same first episode says it once, on the head ("3 games start Ep 6"); each row then what its game asks.
    const starts = listed.length > 1 ? [...new Set(listed.map((r) => r.starts ?? "-"))] : [];
    const together = starts.length === 1 && starts[0] !== "-" ? (up.number === Number(starts[0]) ? `${listed.length} games start` : `${listed.length} games start Ep ${starts[0]}`) : null;
    const rows = together ? listed.map((r) => ({ ...r, glance: r.asks || r.glance })) : listed;
    // A game of yours that isn't on the one that's next says which it was ("Final · You were wrong · Jaguars won by 6 · Who wins, Steelers at Jaguars"):
    // under Texans at Eagles, tagged HOU @ PHI, last week's result read as this week's.
    const past = rows.length === 1 ? sportRows.find((x) => x.row.id === rows[0].id && x.begun) : undefined;
    plate = pending ? {
      tag: tagOf(up.number),
      tone: "set",
      title: "Nothing to do yet",
      line: `Your ${tagOf(up.number, "short")} ${show.progress.some((p) => p.label === "picked") ? "pick" : "lineup"} opens after ${tagOf(up.number - 1, "short")}'s results`,
      to: href,
      rows: rows.length > 1 ? rows.slice(0, 3) : undefined,
      more: Math.max(0, rows.length - 3),
      tick: false,
    } : !asks && rows.length <= 1 && !together ? {
      tag: past ? (past.over ? "Final" : "Started") : tagOf(up.number),
      tone: "set",
      title: rows[0]?.glance ? rows[0].glance : `${tagOf(up.number, "short")} next`,
      line: rows[0] ? [rows[0].name, past?.on].filter(Boolean).join(" · ") : yours[0] && !gone.has(yours[0].leagueId) ? ownName(yours[0]) : null,
      to: href,
      // No move, so nothing to tick (part 15: a tick beside "under 6.5 is wrong").
      tick: false,
    } : {
      tag: tagOf(up.number),
      tone: "set",
      title: !asks ? `Nothing to set for ${tagOf(up.number, "short")}` : finale ? "All set for the finale" : `All set for ${tagOf(up.number, "short")}`,
      // One game says its standing on the line (the couch's count left the plate: Home's round); more say it a row each.
      line: own ? "Change anything until you start" : together ? together : rows.length === 1 ? [rows[0].name, rows[0].glance].filter(Boolean).join(" · ") : rows.length ? null : atFinale ? `${atFinale.name} · ${atFinale.fact!.replace(/^Finale next(?: · )?/, "") || "finale next"}` : hub ? setLine : null, // never the couch's count while the rows are on their way
      to: href,
      rows: rows.length > 1 ? rows.slice(0, 3) : undefined,
      more: Math.max(0, rows.length - 3),
      // The tick says a move was made; "Nothing to set" has none to tick (the check).
      tick: asks,
    };
  } else if (!playing && joinHere) {
    // In no game on the show and one of the couch's takes you (Home's round): the join, on its page (piece 3's JoinStart).
    plate = { tag: up ? tagOf(up.number) : "Join", tone: "due", title: `Join ${ownName(joinHere)}`, line: null, to: paths.gamePage(show.seasonId, joinHere.leagueId) };
  }
  // Before the couch's read is in, the rows its games will take hold their place (part 15: they came a beat later and pushed the page
  // down), wordless: which games, and in what order, is the read's to say.
  if (!hub && couch && plate && !plate.rows && show.show.kind !== "sport") {
    const here_ = show.games.filter((g) => !g.archived && g.yourRole && couch.games.some((c) => c.leagueId === g.leagueId) && !(kind === "move" && due.some((m) => m.leagueId === g.leagueId))).length;
    const most = kind === "move" ? 2 : 3;
    if (kind === "move" ? here_ > 0 : kind === "set" && plate.tone === "set" && here_ > 1) {
      plate.rows = Array.from({ length: Math.min(most, here_) }, (_, i) => ({ id: `wait-${i}`, name: "", glance: "", danger: false, to: href, wait: true }));
      plate.more = Math.max(0, here_ - most);
    }
  }
  const head = game ? null : mineNext != null ? tagOf(mineNext) : reveal ? tagOf(reveal.episode) : up ? tagOf(up.number) : null;
  // The season line, unless it only repeats the name (a sport's game: "Cowboys at Eagles, Nov 17").
  const season = game ? "" : show.seasonNumber ? seasonWord(show) : show.seasonName && show.seasonName !== show.show.name ? show.seasonName : "";
  // More moves: the show's own (Tonight's strip lists them) and other shows' (the first one's move, or that show).
  const more = moreHere + elsewhere.length;
  const moreTo = moreHere
    ? paths.show(show.seasonId, "tonight")
    : elsewhere.length === 1 && otherShow
      ? moveHref(elsewhere[0], otherShow.seasonId)
      : otherShow
        ? paths.show(otherShow.seasonId)
        : href;
  // "Also Pool Party": the next move's game by its own name (Home's round); never "+N", which means points (PFD R14).
  const others = [...new Map(due.filter((m) => m !== move && m.leagueId !== move?.leagueId && (here(m) || elsewhere.includes(m))).map((m) => [m.leagueId, m])).values()];
  const nextMove = others[0];
  // On the same show it's a row of its own right under the first, with its verb and its time (the walk's critique, 2026-12-23: "Also Pool Party", below a
  // game with nothing to do, said neither).
  const second = kind === "move" && !sport && nextMove && here(nextMove) && plate ? nextMove : null;
  if (second && plate) {
    const c = moveCard(second, show.seasonId, false, false, words.episode, words.names);
    plate.rows = [{ id: `then-${second.leagueId}`, name: `Then ${dueTitle(c.title).replace(/^./, (x) => x.toLowerCase())}`, glance: [second.leagueName, byLine(second, second.deadline ? Date.parse(second.deadline) : null)].filter(Boolean).join(" · "), danger: false, due: true, to: moveHref(second, show.seasonId) }, ...(plate.rows ?? [])].slice(0, 3);
  }
  const left = second ? more - due.filter((m) => m.leagueId === second.leagueId && here(m)).length : more;
  const moreWords = second ? `And ${left} more to do` : nextMove ? `${nextMove.kind === "draftTurn" ? `Your turn in ${nextMove.leagueName}` : `Also ${nextMove.leagueName}`}${others.length > 1 ? ` and ${others.length - 1} more` : ""}` : `${more} more ${more === 1 ? "move" : "moves"}`;
  const missed = plate ? null : missedHere(show, home.moves, hub?.games, home.user.id);
  // A long name (past 14 letters) at 34 px, DESIGN.md's title card rule.
  const long = name.length > 14;
  return (
    // Over the show's header art, as its page's show bar (desk parity 7b: the Header's Up next crop), else its cards'.
    <section
      data-art-scope
      data-upnext={kind}
      className={`dark relative isolate mx-4 mt-1 flex flex-col overflow-hidden rounded-[4px] text-foreground shadow-[0_18px_40px_rgba(0,0,0,.45)] ${plate?.rows ? "bg-background" : ""} ${game ? "min-h-[224px]" : plate ? "min-h-[280px]" : "min-h-[220px]"}`}
    >
      {/* With rows the picture keeps the size and place it has without them (part 13): grown with the plate, its face slid under the name. */}
      <span className={`absolute -z-[2] overflow-hidden ${plate?.rows ? "inset-x-0 top-0 h-[280px] [mask-image:linear-gradient(#000_55%,transparent)]" : "inset-0"}`}>
        <ShowArt
          seasonId={show.seasonId}
          artUrl={show.show.backdropUrl || show.show.artUrl}
          name={show.show.name}
          position={show.show.backdropUrl ? `${UNFRAMED.header.x}% ${UNFRAMED.header.y}%` : "center"}
          // Still (the user, 2026-11-15: no slow pan).
          className="size-full"
          // No art: the dark ground alone, never a faint copy of the name under the real one.
          bare
        />
      </span>
      {game && !(show.show.backdropUrl || show.show.artUrl) && (
        <span
          aria-hidden
          className="absolute inset-0 -z-[1] opacity-60"
          style={{ background: `linear-gradient(105deg, ${game.sides[0].color ? `#${game.sides[0].color}` : "transparent"} 0%, transparent 50%, ${game.sides[1].color ? `#${game.sides[1].color}` : "transparent"} 100%)` }}
        />
      )}
      <span
        aria-hidden
        className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(16,14,21,.3)_0%,rgba(16,14,21,.15)_28%,rgba(16,14,21,.86)_66%,rgba(16,14,21,.97)_100%)]"
      />
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex items-center gap-2">
          <span
            className={`type-caption flex items-center gap-1.5 py-[5px] pl-[9px] pr-[18px] text-detail tracking-[0.06em] [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)] ${
              live ? "bg-live text-live-foreground" : "bg-secondary text-foreground"
            }`}
          >
            {live && <i className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden />}
            {reveal && mineNext == null ? "Results are in" : live ? "On now" : "Up next"}
          </span>
          {/* One episode in the hero (PFD R1): the plate's own when it names one. */}
          <span className="text-detail font-semibold text-white [text-shadow:0_1px_6px_rgba(0,0,0,.6)]">{[season, plate && /\d/.test(plate.tag) ? null : head].filter(Boolean).join(" · ")}</span>
        </div>
        {game ? (
          <h2 className="type-caption mt-auto text-[26px] [text-shadow:0_2px_20px_rgba(0,0,0,.5)]">
            <NavLink href={href} channel data-upnext-open className="flex min-w-0 items-center gap-2 after:absolute after:inset-0">
              <TeamMark abbr={game.sides[0].abbreviation ?? game.sides[0].short.slice(0, 3)} color={game.sides[0].color} size="sm" team={teamKeyOf(game.league, game.sides[0].id)} />
              <span className="truncate">{game.sides[0].short}</span>
              <span className="flex-none text-[17px] text-white/65">at</span>
              <TeamMark abbr={game.sides[1].abbreviation ?? game.sides[1].short.slice(0, 3)} color={game.sides[1].color} size="sm" team={teamKeyOf(game.league, game.sides[1].id)} />
              <span className="truncate">{game.sides[1].short}</span>
              <ChevronRight className="size-6 flex-none" strokeWidth={3} aria-hidden />
            </NavLink>
          </h2>
        ) : (
          <h2 className={`type-caption mt-auto [text-shadow:0_2px_20px_rgba(0,0,0,.5)] ${long ? "text-[34px]" : "text-[44px]"}`}>
            <NavLink href={href} channel data-upnext-open className="inline-flex items-center gap-1 after:absolute after:inset-0">
              {name}
              <ChevronRight className="size-7" strokeWidth={3} aria-hidden />
            </NavLink>
          </h2>
        )}
        {!reveal && mineNext != null && !plate && (
          <div className="type-caption -mt-1.5 text-num tracking-[0.02em]" data-upnext-to-watch={behindBy}>
            {behindBy} to watch
          </div>
        )}
        {!reveal && t != null && !live && mineNext == null && (          <div className="type-caption -mt-1.5 text-[20px] tracking-[0.02em]" data-upnext-when>
            {/* The day and time, no countdown beside it (PFD R1: each time once, in one form). */}
            {show.show.kind !== "sport" && dayDiff(t) === 0 ? `${new Date(t).getHours() >= 17 ? "Tonight" : "Today"} ${hourOf(t)}` : comingTime(t)}
          </div>
        )}
        {plate?.rows && kind === "set" ? (
          <PlateWithRows plate={plate} rows={plate.rows} more={plate.more ?? 0} tick={plate.tick !== false} couchId={couch?.id ?? null} />
        ) : plate && (
          <div className="relative z-[1] flex flex-col">
          <NavLink
            href={plate.to}
            channel={plate.to === href}
            data-upnext-plate={kind}
            // The first-time tour's "Your moves" step taps this (tour/tour.tsx visit: a[data-status]).
            data-status={kind === "move" ? "moves" : kind === "reveal" ? "reveal" : undefined}
            className={`nd-press relative z-[1] flex min-h-14 w-full items-stretch overflow-hidden text-left ${plate.rows ? "rounded-t-[3px]" : "rounded-[3px]"} ${
              plate.tone === "set" || plate.tone === "soon" ? "bg-[rgba(16,14,21,.78)] text-white outline-1 -outline-offset-1 outline-white/20 backdrop-blur-sm" : "bg-plate text-plate-foreground shadow-plate"
            }`}
          >
            <span
              className={`type-caption -mr-[13px] flex items-center gap-1.5 whitespace-nowrap py-0 pl-[11px] pr-[22px] text-row tracking-[0.04em] [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)] ${
                plate.tone === "due" ? "bg-chyron text-chyron-foreground" : plate.tone === "good" ? "bg-good text-good-foreground" : "bg-secondary text-foreground"
              }`}
            >
              {plate.tone === "set" && plate.tick !== false && <Check className="size-4" strokeWidth={3} aria-hidden />}
              {plate.tone === "soon" && <Hourglass className="size-4" strokeWidth={2.5} aria-hidden />}
              {plate.tag}
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] py-[7px] pl-5 pr-1">
              <b data-upnext-title className="text-row font-bold leading-tight">
                {plate.title}
              </b>
              {plate.line && <small className={`text-body-small leading-tight ${plate.tone === "set" || plate.tone === "soon" ? "text-white/70" : "text-plate-muted"}`}>{plate.line}</small>}
            </span>
            <span className="grid flex-none place-items-center px-2.5">
              <ChevronRight className="size-5" aria-hidden />
            </span>
          </NavLink>
          {plate.rows && (
            <div className="overflow-hidden rounded-b-[3px] bg-[rgba(16,14,21,.78)] text-white outline-1 -outline-offset-1 outline-white/20 backdrop-blur-sm">
              <PlateRowList rows={plate.rows} more={plate.more ?? 0} couchId={couch?.id ?? null} />
            </div>
          )}
          </div>
        )}
        {night && (
          <div className="relative z-[1]">
            <PlannedNight plan={night} me={home.user.id} names={show.gameNames} />
          </div>
        )}
        {(left > 0 || (!night && toWatch && !(reveal && mineNext != null))) && (
          <div className="flex min-h-11 items-center justify-between gap-2.5">
            {left > 0 ? (
              <NavLink
                href={moreTo}
                data-upnext-more={more}
                className="relative z-[1] flex min-h-11 min-w-0 items-center gap-1.5 text-row font-semibold text-white [text-shadow:0_1px_6px_rgba(0,0,0,.6)]"
              >
                <i className="size-[7px] flex-none rounded-full bg-chyron-line" aria-hidden />
                <span className="truncate">{moreWords}</span>
                <ChevronRight className="size-4 flex-none" aria-hidden />
              </NavLink>
            ) : missed ? (
              // Too late for this one: said once, where the due one was, with nothing to tap (the card opens the show).
              <p data-upnext-missed className="type-small min-w-0 text-pretty leading-snug text-white/75 [text-shadow:0_1px_6px_rgba(0,0,0,.6)]">
                <span className="block font-semibold text-white">{missed.title}</span>
                {missed.line}
              </p>
            ) : (
              <span />
            )}
            {/* (Not when the plate over it says it already.) */}
            {!night && toWatch && !(reveal && mineNext != null) && (
              <NavLink
                href={paths.watch(show.seasonId)}
                data-upnext-watch
                className="relative z-[1] flex h-11 flex-none items-center gap-1.5 whitespace-nowrap rounded-[3px] bg-[rgba(16,14,21,.7)] px-3 text-row font-bold text-white outline-1 -outline-offset-1 outline-white/25 backdrop-blur-sm"
              >
                <Tv className="size-4" aria-hidden />
                {mineNext != null ? `Watch ${tagOf(mineNext, "short")}` : "Watch along"}
              </NavLink>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** The set plate with your games under its head (l7-p3-home-shape.md): the head opens the show, a row its game, the count the Games
 *  sheet. Quiet throughout: no yellow (nothing's due); a game in danger says so in Live Red. */
function PlateWithRows({ plate, rows, more, tick, couchId }: { plate: { tag: string; title: string; line: string | null; to: string }; rows: PlateRow[]; more: number; tick: boolean; couchId: string | null }) {
  return (
    <div
      data-upnext-plate="set"
      data-plate-rows={rows.length}
      className="relative z-[1] flex w-full flex-col overflow-hidden rounded-[3px] bg-[rgba(16,14,21,.78)] text-white outline-1 -outline-offset-1 outline-white/20 backdrop-blur-sm"
    >
      <NavLink href={plate.to} channel className="nd-press flex min-h-14 items-stretch text-left">
        <span className="type-caption -mr-[13px] flex items-center gap-1.5 whitespace-nowrap bg-secondary py-0 pl-[11px] pr-[22px] text-row tracking-[0.04em] text-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
          {tick && <Check className="size-4" strokeWidth={3} aria-hidden />}
          {plate.tag}
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px] py-[7px] pl-5 pr-1">
          <b data-upnext-title className="text-row font-bold leading-tight">
            {plate.title}
          </b>
          {plate.line && <small className="text-body-small leading-tight text-white/70">{plate.line}</small>}
        </span>
        <span className="grid flex-none place-items-center px-2.5">
          <ChevronRight className="size-5" aria-hidden />
        </span>
      </NavLink>
      <PlateRowList rows={rows} more={more} couchId={couchId} />
    </div>
  );
}

/** The plate's rows: each its game's own way in, then the count (the Games sheet). */
function PlateRowList({ rows, more, couchId }: { rows: PlateRow[]; more: number; couchId: string | null }) {
  return (
      <ul className="border-t border-white/15">
        {rows.map((r) => r.wait ? (
          <li key={r.id} aria-hidden data-plate-row="wait" className="border-b border-white/10 last:border-b-0">
            <span className="flex min-h-11 flex-col gap-px py-2 pl-3 pr-2.5">
              <b className="text-row leading-tight"><i className="inline-block h-3 w-28 rounded-[2px] bg-white/10 align-middle" /></b>
              <small className="text-body-small leading-snug"><i className="inline-block h-2.5 w-44 rounded-[2px] bg-white/10 align-middle" /></small>
            </span>
          </li>
        ) : (
          <li key={r.id} className="border-b border-white/10 last:border-b-0">
            <NavLink href={r.to} data-plate-row={r.danger ? "danger" : "game"} className="nd-press flex min-h-11 items-center gap-2 py-2 pl-3 pr-2.5">
              <span className="flex min-w-0 flex-1 flex-col gap-px">
                <b className="text-row font-bold leading-tight text-white">{r.due && <i className="mr-2 inline-block size-[7px] -translate-y-0.5 rounded-full bg-chyron-line" aria-hidden />}{r.name}</b>
                <small className="text-body-small leading-snug text-pretty text-white/70">
                  {r.word && <b className="font-bold text-live">{r.word}</b>}
                  {r.word && r.glance ? " · " : ""}
                  {r.glance}
                </small>
              </span>
              <ChevronRight className="size-4 flex-none text-white/70" aria-hidden />
            </NavLink>
          </li>
        ))}
        {more > 0 && (
          <li className="border-t border-white/10">
            <button
              type="button"
              data-plate-more={more}
              onClick={() => openStartGame({ couchId })}
              className="nd-press flex min-h-11 w-full items-center gap-1 pl-3 pr-2.5 text-left text-body-small font-semibold text-white/70"
            >
              {rows[0]?.wait ? <i aria-hidden className="h-2.5 w-28 rounded-[2px] bg-white/10" /> : <>and {more} more {more === 1 ? "game" : "games"}<ChevronRight className="size-4 flex-none" aria-hidden /></>}
            </button>
          </li>
        )}
      </ul>
  );
}

/**
 * Up next's planned night (step 13 part 3, from Noticed): "Watch along · 3 going", when and how, and Join (you're in, and once it's
 * due, its watch along together) or Open once you're in.
 */
/** The wall clock, read when Join is tapped (never while drawing). */
const wallClock = () => Date.now();

function PlannedNight({ plan, me, names }: { plan: WatchPlan; me: string; names?: Record<number, GameLabel> | null }) {
  const setPlans = useSetPlans();
  const openTogether = useOpenTogether();
  const [busy, setBusy] = useState(false);
  const at = Date.parse(plan.startsAt);
  const going = plan.people.filter((x) => x.answer === "in").length;
  const yours = plan.you === "host" || plan.you === "in";
  const join = async () => {
    if (yours) return openTogether(plan);
    setBusy(true);
    try {
      setPlans((await plansApi.answer(plan.id, "in")).plans);
      if (at - (plan.how === "live" ? 0 : START_EARLY_MS) <= wallClock()) openTogether(plan);
      else toast(`You're in · ${epName({ episode: "Episode", names }, plan.episode)}, ${airTime(at)}`);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-upnext-plan={plan.id} data-plan-you={plan.you ?? "none"} className="flex min-h-12 items-center gap-2.5 rounded-[3px] bg-[rgba(16,14,21,.72)] py-1.5 pl-3 pr-1.5 outline-1 -outline-offset-1 outline-good/50 backdrop-blur-sm">
      <Tv className="size-4 flex-none text-good" aria-hidden />
      <span className="min-w-0 flex-1">
        <b className="block text-detail font-bold text-white">
          Watch along · {going} going
        </b>
        <small className="block truncate text-xs text-white/75">
          {epName({ episode: "Episode", ep: "Ep", names }, plan.episode, "tag")} · {airTime(at)} · {plan.how === "live" ? "the live airing" : "starting together"}
          {plan.you === "invited" ? ` · ${plan.host.userId === me ? "you" : plan.host.name} asked you` : ""}
        </small>
      </span>
      <button
        type="button"
        data-upnext-join={yours ? "open" : "join"}
        disabled={busy}
        onClick={() => void join()}
        className="nd-press h-9 flex-none rounded-[3px] bg-good px-3.5 text-detail font-bold text-good-foreground disabled:opacity-50"
      >
        {yours ? "Open" : "Join"}
      </button>
    </div>
  );
}

// ---------- Your shows ----------

/** "T2" → 2. */
const placeOf = (rank: string) => Number(rank.replace(/^T/, ""));

/**
 * A show on your shelf: its art, name, season and night, the games you play on it, a dot if a move is due, and your
 * best place in them as far as you've seen. The corner flips it over to your games and where you stand in each (the
 * mock's poster rear); the rest of it opens the show.
 */
function Poster({ show, due, places }: { show: HomeShow; due: boolean; places: PlayingGame[] }) {
  const [flipped, setFlipped] = useState(false);
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short" });
  // A streaming season (step 14): the day it drops, then the service it's on (the mock's poster).
  const night =
    show.release === "binge"
      ? show.upNext?.airAt
        ? `drops ${day(show.upNext.airAt)}`
        : (show.show.network ?? null)
      : show.upNext?.airAt
        ? day(show.upNext.airAt)
        : null;
  const ranked = places.filter((p) => p.rank);
  const best = ranked.length ? Math.min(...ranked.map((p) => placeOf(p.rank!))) : null;
  const face = "absolute inset-0 overflow-hidden rounded-[4px] shadow-[0_12px_26px_rgba(0,0,0,.45)] [backface-visibility:hidden]";
  return (
    <div data-poster={show.seasonId} className="relative h-[232px] w-[164px] flex-none snap-start [perspective:900px]">
      <div
        data-flipped={flipped || undefined}
        className={`relative size-full transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] [transform-style:preserve-3d] motion-reduce:transition-none ${flipped ? "[transform:rotateY(180deg)]" : ""}`}
      >
        <div className={face} aria-hidden={flipped} inert={flipped}>
          <NavLink href={paths.show(show.seasonId)} channel className="nd-press relative isolate flex size-full flex-col justify-end p-[11px] text-white">
            <ShowArt seasonId={show.seasonId} artUrl={show.show.artUrl} name={show.show.name} className="absolute inset-0 -z-[2] size-full" />
            {/* Getting it ready (show/getting-ready.tsx): a no-signal card until its rules, cast and episodes are in. */}
            {show.filling === "going" && <NoSignal seasonId={show.seasonId} />}
            <span aria-hidden className="absolute inset-0 -z-[1] bg-[linear-gradient(180deg,rgba(10,8,14,0)_35%,rgba(10,8,14,.9)_100%)]" />
            {best && (
              <span data-best className="type-caption absolute left-[9px] top-[9px] bg-plate py-1 pl-[7px] pr-3 text-xs text-plate-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
                Best {ordinal(best)}
              </span>
            )}
            {/* One the first-time tour's practice added (tour/practice-shows.ts): here for the tour, not saved. */}
            {show.seasonId.startsWith("tour-") && (
              <span data-practice-tag className="type-caption absolute left-[9px] top-[9px] bg-quiet-tag py-1 pl-[7px] pr-3 text-xs text-quiet-tag-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
                Practice
              </span>
            )}
            {show.games.length > 0 && <GamesMark due={due} className="absolute right-[9px] top-[9px]" />}
            <b className="type-caption text-[28px] leading-[.92]">{showName(show)}</b>
            {/* The games' chips left the front in the design round's step 7: the corner turns it over to each game and your place. */}
            <span className={`mt-1 text-xs font-semibold opacity-90 ${places.length ? "pr-8" : ""}`}>
              {show.seasonNumber ? seasonWord(show) : show.seasonName}
              {night ? ` · ${night}` : ""}
            </span>
          </NavLink>
          {places.length > 0 && (
            <button
              type="button"
              data-flip
              onClick={() => setFlipped(true)}
              aria-label={`Your games on ${showName(show)}`}
              className="absolute bottom-0 right-0 grid size-11 place-items-center"
            >
              <span className="grid size-[26px] place-items-center rounded-full bg-[rgba(10,8,14,.6)] text-white backdrop-blur-sm">
                <RotateCcw className="size-3.5" aria-hidden />
              </span>
            </button>
          )}
        </div>
        {places.length > 0 && (
          <div className={`${face} flex flex-col bg-card p-[11px] outline-1 -outline-offset-1 outline-border [transform:rotateY(180deg)]`} aria-hidden={!flipped} inert={!flipped}>
            <div className="mb-1 flex items-center justify-between">
              <b className="type-caption truncate text-[17px]">{showName(show)}</b>
              <button type="button" data-unflip onClick={() => setFlipped(false)} aria-label="Flip back" className="-mr-2 -mt-1.5 grid size-10 flex-none place-items-center rounded-[3px]">
                <RotateCcw className="size-4" aria-hidden />
              </button>
            </div>
            {places.map((p) => (
              <NavLink key={p.leagueId} href={paths.show(show.seasonId, "games")} className="flex min-h-11 items-center justify-between gap-2 border-t border-border">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name || p.gameName}</span>
                  <small className="block truncate text-badge text-muted-foreground">
                    {p.of} playing
                  </small>
                </span>
                <span className="type-num text-num">{p.rank ? (p.rank.startsWith("T") ? p.rank : ordinal(placeOf(p.rank))) : "–"}</span>
              </NavLink>
            ))}
            <NavLink href={paths.show(show.seasonId)} channel className="mt-auto grid h-10 place-items-center rounded-[3px] bg-foreground text-sm font-bold text-background">
              Open
            </NavLink>
          </div>
        )}
      </div>
    </div>
  );
}

/** A game's going on this show (games-mark.tsx, shared with the league's band). */
export { GamesMark };

/**
 * Finished, for the whole couch (the user, 2026-11-15: a season stays while anyone's catching up): it's all aired, you've seen it
 * all, every game of yours on it is over, and everyone on the couch who watches it and shares Where I am is through the last
 * episode. Someone who doesn't share it can't hold it open.
 */
export function finishedFor(home: Home, couch: Couch | null, hub: CouchHub | undefined, s: HomeShow): boolean {
  if (s.status !== "completed") return false;
  const total = Math.max(s.episodeCount ?? 0, s.latestAired);
  if (!total || (s.seenThrough != null && s.seenThrough < total)) return false;
  if ((hub?.games ?? []).some((g) => g.seasonId === s.seasonId && !g.ended)) return false;
  for (const m of couch?.members ?? []) {
    if (m.userId === home.user.id || !m.watching.includes(s.seasonId)) continue;
    const at = m.at?.[s.seasonId];
    if (at != null && at < total) return false;
  }
  return true;
}

/** "Finished · 2 seasons", a fold at the foot of Your shows. */
export function FinishedFold({ n, open, onToggle }: { n: number; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-finished-fold={n}
      aria-expanded={open}
      onClick={onToggle}
      className="nd-press mx-4 flex min-h-11 w-[calc(100%-32px)] items-center justify-between border-y border-border text-left text-row font-semibold"
    >
      <span>
        Finished <span className="font-normal text-muted-foreground">· {n} {n === 1 ? "season" : "seasons"}</span>
      </span>
      <ChevronDown className={`size-5 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** Your shelf's order: what's on soonest first, then the rest, the newest season first. */
export function shelfOrder(shows: HomeShow[]) {
  const at = (s: HomeShow) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  return [...shows].sort((a, b) => at(a) - at(b) || (b.premiereDate ?? "").localeCompare(a.premiereDate ?? "") || (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0));
}

export function YourShows({ home, hub, couch = null }: { home: Home; hub: CouchHub | undefined; couch?: Couch | null }) {
  const due = new Set(home.moves.map((m) => showOfMove(home, m)?.seasonId).filter(Boolean));
  const [openFinished, setOpenFinished] = useState(false);
  // The first-time tour's demo shows (tour/practice-shows.ts), on the shelf while it shows where shows you add go.
  const practice = usePracticeShows();
  // Each league you follow through a team, or play in, is a card under the shelf (docs/PLAN-sports-couch.md A2), and a sports
  // season it holds leaves the posters, as it does the bands.
  const cards = useLeagueCards(home, couch, hub) ?? [];
  const carded = new Set(cards.flatMap((c) => c.seasons));
  const all = (practice.length ? [...home.shows, ...practice] : home.shows).filter((s) => !carded.has(s.seasonId));
  // Finished for the whole couch folds away at the foot (the design round's step 7, the user's rule).
  const shows = all.filter((s) => !finishedFor(home, couch, hub, s));
  const finished = all.filter((s) => finishedFor(home, couch, hub, s));
  const poster = (s: HomeShow) => <Poster key={s.seasonId} show={s} due={due.has(s.seasonId)} places={(hub?.games ?? []).filter((p) => p.seasonId === s.seasonId)} />;
  return (
    <section className="mt-8" data-your-shows>
      <SectionHead title="Your shows" />
      {cards.length > 0 && (
        <div data-league-cards className="mb-3 flex flex-col gap-2.5 px-4">
          {[...cards].sort((a, b) => a.at - b.at).map((c) => (
            <LeagueCard key={c.league} card={c} />
          ))}
        </div>
      )}
      <div className="flex gap-3 overflow-x-auto px-4 pb-[18px] pt-1 [scroll-snap-type:x_mandatory] [scrollbar-width:none]">
        {shelfOrder(shows).map((s) => (
          <Poster key={s.seasonId} show={s} due={due.has(s.seasonId)} places={(hub?.games ?? []).filter((p) => p.seasonId === s.seasonId)} />
        ))}
        <button
          type="button"
          data-add-show-poster
          onClick={() => openWatching({ kind: "add" })}
          className="nd-press flex h-[232px] w-[164px] flex-none snap-start flex-col items-center justify-center gap-2 rounded-[4px] p-3 text-center text-muted-foreground outline-2 -outline-offset-2 outline-dashed outline-input"
        >
          <span className="grid size-11 place-items-center rounded-[3px] bg-card text-foreground">
            <Plus className="size-6" aria-hidden />
          </span>
          <b className="type-caption text-[22px] text-foreground">Add a show or team</b>
          <small className="text-detail leading-snug">Tell the couch what you&rsquo;re watching.</small>
        </button>
      </div>
      {finished.length > 0 && (
        <>
          <FinishedFold n={finished.length} open={openFinished} onToggle={() => setOpenFinished((o) => !o)} />
          {openFinished && (
            <div data-finished className="nd-rise flex gap-3 overflow-x-auto px-4 pb-[18px] pt-3 [scrollbar-width:none]">
              {shelfOrder(finished).map(poster)}
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ---------- You both watch ----------

/** "jordan", "riley and jordan", "riley, jordan and 2 more". */
export function namesOf(who: string[]) {
  return someNamed(who);
}

/** Who else on the couch openly watches a season (and shares Where I am: guard.ts; each member's `at` says how far they are). */
export const watchersOn = (couch: Couch | null, meId: string, seasonId: string) => (couch?.members ?? []).filter((m) => m.userId !== meId && m.watching.includes(seasonId));

/**
 * The one show to nudge about (the mock's watching.js nudgeHTML): one you follow that someone else on the couch watches too,
 * still airing or coming up, with no game on the couch and none of yours, and not answered before. The most people first,
 * then the soonest.
 */
export function nudgeShow(home: Home, couch: Couch | null): { show: HomeShow; with: string[] } | null {
  if (!couch) return null;
  const at = (s: HomeShow) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  const list = home.shows
    .filter((s) => s.following && !s.nudgeOff && !s.games.length && s.status !== "completed" && !couch.games.some((g) => g.seasonId === s.seasonId))
    .map((s) => ({ show: s, with: watchersOn(couch, home.user.id, s.seasonId).map((m) => m.name) }))
    .filter((x) => x.with.length > 0)
    .sort((a, b) => b.with.length - a.with.length || at(a.show) - at(b.show));
  return list[0] ?? null;
}

// ---------- On the couch: the feed ----------

/** "now", "5m", "3h", "2d", then the date. */
function ago(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 24 * 60) return `${Math.round(m / 60)}h`;
  if (m < 7 * 24 * 60) return `${Math.round(m / (24 * 60))}d`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

/** `mine`: your games on the couch, by id: one you're already in (your own, or a friend's you joined) is no invitation. */
function FeedRow({ e, mine }: { e: FeedItem; mine: Set<string> }) {
  const did =
    e.kind === "revealed"
      ? `revealed Episode ${e.episode}`
      : e.kind === "joined"
        ? "joined the couch"
        : e.kind === "watching"
          ? // "added", not "started watching": "is watching" is someone watching now (the critique: three meanings of watching).
            `added ${e.label}`
          : e.kind === "started"
            ? `started ${/^[AEIOU]/.test(e.text ?? "") ? "an " : "a "}${e.text}${mine.has(e.id.replace(/^start-/, "")) ? "" : " · tap to join"}`
            : e.kind === "planned"
              ? "planned a watch along"
              : e.kind === "bingo"
                ? `got a bingo line in Ep ${e.episode}`
                : null;
  const body = (
    <>
      <Avatar id={e.userId ?? e.name} name={e.name} size={34} />
      <div className="min-w-0 flex-1 text-sm leading-[1.4]">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1">
            <b className="font-bold">{e.name}</b> {did}
          </span>
          <small className="flex-none text-xs text-muted-foreground">{ago(e.at)}</small>
        </span>
        {(e.kind === "revealed" || e.kind === "started" || e.kind === "bingo") && <span className="mt-0.5 block text-xs text-muted-foreground">{e.label}</span>}
        {e.kind === "planned" && (
          <span data-feed-plan className="mt-0.5 block text-xs text-muted-foreground">
            {e.label} · Ep {e.episode} · {e.how === "live" ? "the live airing" : "starting together"} · {e.startsAt ? airTime(Date.parse(e.startsAt)) : ""} · {e.going} going
          </span>
        )}
        {e.kind === "said" && (
          <>
            {e.gif ? (
              // eslint-disable-next-line @next/next/no-img-element -- a GIF from KLIPY's own hosts (0156)
              <img src={e.gif.url} alt={e.gif.title || "GIF"} data-feed-gif className="mt-[5px] block max-h-[120px] w-[150px] rounded-[3px] object-cover" style={{ aspectRatio: `${e.gif.w} / ${e.gif.h}` }} />
            ) : (
              <span className="mt-[5px] block break-words rounded-[3px] bg-card px-2.5 py-2 text-row">{e.text}</span>
            )}
            <span className="mt-0.5 block text-xs text-muted-foreground">{e.label}</span>
            {!!e.reactions?.length && (
              <span className="mt-2 flex flex-wrap gap-1.5">
                {e.reactions.map((r) => (
                  <span
                    key={r.emoji}
                    className={`flex h-[30px] items-center gap-1 rounded-[3px] px-2 text-detail font-bold ${r.mine ? "bg-chyron-line/10 outline-1 -outline-offset-1 outline-chyron-line" : "bg-card"}`}
                  >
                    <span aria-hidden>{r.emoji}</span>
                    {r.n}
                  </span>
                ))}
              </span>
            )}
          </>
        )}
      </div>
    </>
  );
  const cls = FEED_ROW;
  if (!e.seasonId) return <div data-feed={e.kind} className={cls}>{body}</div>;
  return (
    <NavLink
      data-feed={e.kind}
      href={
        e.kind === "bingo"
          ? `${paths.show(e.seasonId, "tonight")}?bingo=${e.episode}&of=${encodeURIComponent(e.userId ?? "")}`
          : paths.show(e.seasonId, e.kind === "watching" || e.kind === "planned" ? "tonight" : e.kind === "started" ? "games" : "chat")
      }
      className={`${cls} nd-press`}
    >
      {body}
    </NavLink>
  );
}

const FEED_ROW = "flex items-start gap-2.5 border-t border-border py-[11px] text-left first:border-t-0";

/**
 * Someone on the couch watching something right now (couch-hub.ts watching, watching-now.ts): the top of On the couch, a show or a
 * game, live or at their own pace, and never a score (docs/design-round/couch-quiet-journey.md). One line, the presence line (the
 * redesign's piece 3, piece3-pfd.md R12): their face first, "Riley is watching", what (a game by its short name, "Eagles at Jets"),
 * then Live with its dot or Own pace; 8 words or fewer, and no team colour or mark (the couch is shielded from sports). A show opens
 * its Tonight; a game its matchup screen (which, for someone in no game on it, puts what they can join right under Watch along).
 */
function WatchingRow({ w, sports = true }: { w: WatchingNow; sports?: boolean }) {
  const href =
    w.kind === "show" && w.seasonId
      ? paths.show(w.seasonId, "tonight")
      : w.kind === "sport" && w.league && w.game
        ? paths.matchup(w.league, w.game)
        : w.league
          ? paths.league(w.league, "schedule")
          : null;
  const how = w.live ? "live" : "at their own pace";
  const body = (
    <>
      <Avatar id={w.userId} name={w.name} size={34} />
      <span className="min-w-0 flex-1 text-sm leading-[1.4]">
        <b className="font-bold">{w.name}</b> is watching <span className="font-semibold">{w.kind === "sport" && !sports && w.league ? `the ${w.league.split("/").pop()!.toUpperCase()}` : w.what}</span>
        <span aria-hidden className="text-muted-foreground">
          {" · "}
        </span>
        {w.live ? (
          <span data-watching-live className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-foreground">
            <i aria-hidden className="size-[7px] rounded-full bg-live" />
            Live
          </span>
        ) : (
          <span className="whitespace-nowrap text-muted-foreground">Own pace</span>
        )}
      </span>
    </>
  );
  const label = `${w.name} is watching ${w.what}, ${how}.${href ? (w.kind === "show" ? " Opens the show." : w.game ? " Opens the game." : " Opens the league.") : ""}`;
  if (!href)
    return (
      <div data-feed="now" data-watching={w.kind} aria-label={label} className={WATCH_ROW}>
        {body}
      </div>
    );
  return (
    <NavLink data-feed="now" data-watching={w.kind} aria-label={label} href={href} className={`${WATCH_ROW} nd-press`}>
      {body}
    </NavLink>
  );
}

/** The presence line's row: a feed row's, its one line centred on the face. */
const WATCH_ROW = FEED_ROW.replace("items-start", "items-center");

/** Watching lines first: three, then the rest a tap on. */
const WATCHING_FEW = 3;

/**
 * What the couch has been up to and said lately (couch-hub.ts), folded past where you are as the chat is. Shielded from sports: a
 * league's talk, its games and laps stay in the league; the one sports line here is who's watching now (the user, 2026-12-06).
 * `sports`: you follow a league, so the empty feed says where its talk went.
 */
/** The feed's first few; the rest one tap on (the user, 2026-11-15: "bloated... could just show 4 and maybe a show more"). */
const FEED_FEW = 4;

export function Feed({ hub, sports = false }: { hub: CouchHub | undefined; sports?: boolean }) {
  const chat = hub?.feed.find((e) => e.kind === "said" && e.seasonId);
  const [all, setAll] = useState(false);
  const [allWatching, setAllWatching] = useState(false);
  // "Revealed Ep 5" lines are where everyone is, which the hub shows already (the people row, a band's faces): left out.
  const feed = (hub?.feed ?? []).filter((e) => e.kind !== "revealed");
  const shown = all ? feed : feed.slice(0, FEED_FEW);
  const mine = new Set((hub?.games ?? []).map((g) => g.leagueId));
  const now = hub?.watching ?? [];
  const nowShown = allWatching ? now : now.slice(0, WATCHING_FEW);
  return (
    <section className="mt-8" data-feed-list>
      <SectionHead
        title="On the couch"
        aside={
          chat?.seasonId ? (
            <NavLink href={paths.show(chat.seasonId, "chat")} className="nd-press -my-2 flex h-11 items-center text-[12.5px] font-bold tracking-[0.03em] text-foreground">
              Open chat
            </NavLink>
          ) : undefined
        }
      />
      <div className="flex flex-col px-4 pt-1">
        {!hub ? (
          <div className="h-24 animate-pulse rounded-[4px] bg-card" aria-busy />
        ) : feed.length || now.length ? (
          <>
            {now.length > 0 && (
              <div data-watching-now={now.length} className="flex flex-col">
                <p className="type-label pt-1 text-muted-foreground">Watching now</p>
                {nowShown.map((w) => (
                  <WatchingRow key={w.userId} w={w} sports={sports} />
                ))}
                {now.length > WATCHING_FEW && (
                  <button
                    type="button"
                    data-watching-more
                    aria-expanded={allWatching}
                    onClick={() => setAllWatching((a) => !a)}
                    className="nd-press flex min-h-11 items-center gap-1 pl-[44px] text-body-small font-semibold text-muted-foreground"
                  >
                    {allWatching ? "Fewer" : `${now.length - WATCHING_FEW} more watching`}
                    <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${allWatching ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                )}
              </div>
            )}
            <div className={`flex flex-col ${now.length && feed.length ? "border-t border-border" : ""}`}>
              {shown.map((e) => (
                <FeedRow key={e.id} e={e} mine={mine} />
              ))}
            </div>
            {feed.length > FEED_FEW && (
              <button
                type="button"
                data-feed-more
                aria-expanded={all}
                onClick={() => setAll((a) => !a)}
                className="nd-press flex min-h-11 items-center justify-center gap-1 text-row font-semibold text-muted-foreground"
              >
                {all ? "Show less" : `Show ${feed.length - FEED_FEW} more`}
                <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${all ? "rotate-180" : ""}`} aria-hidden />
              </button>
            )}
          </>
        ) : (
          <p className="py-3 text-sm leading-normal text-muted-foreground">
            {sports
              ? "Quiet so far. What the couch says about its shows shows up here; sports talk is in each league’s Chat."
              : "Quiet so far. What the couch says and does shows up here."}
          </p>
        )}
      </div>
    </section>
  );
}

// ---------- the foot, and the new couch's extras ----------

/** The hub's foot: start a game (step 10 part 2b: pick the show, then a game that fits) or join another couch with a code. */
export function Foot({ couchId = null }: { couchId?: string | null }) {
  return (
    <div className="mx-4 mt-8 grid grid-cols-2 gap-2.5">
      {/* The same sheet as the bar's door, by its name (piece 3: the games to join, then starting one). */}
      <Btn wide data-foot-start onClick={() => openStartGame({ couchId })}>
        <Gamepad2 className="size-5" aria-hidden />
        Games
      </Btn>
      <Btn data-foot-join onClick={() => openCouchSheet({ kind: "join" })}>
        <Link2 className="size-5" aria-hidden />
        Join a couch
      </Btn>
    </div>
  );
}

/** The show a new couch's first game would be on: the soonest of yours that's a game, still to finish, with none of the couch's on it. */
export function startShow(home: Home, couch: Couch | null): HomeShow | null {
  const at = (s: HomeShow) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  return (
    home.shows
      .filter(
        (s) =>
          (s.following || s.games.length) &&
          s.ready !== false &&
          s.status !== "completed" &&
          s.release !== "binge" &&
          s.show.kind !== "talk" &&
          !(couch?.games ?? []).some((g) => g.seasonId === s.seasonId && !g.archived)
      )
      .sort((a, b) => at(a) - at(b))[0] ?? null
  );
}

/** "Survival Pool needs no draft: Survivor 51 can start with Episode 6 on Wednesday." */
function startLineOf(s: HomeShow): string {
  const label = `${plainName(s.show.name).replace(/^The /, "")}${seasonTail(s)}`;
  const when = s.upNext ? ` with ${epName({ episode: "Episode", names: s.gameNames }, s.upNext.number)}${s.upNext.airAt ? ` on ${new Date(s.upNext.airAt).toLocaleDateString("en-US", { weekday: "long" })}` : ""}` : " with the next episode";
  if (s.show.kind === "series") return `Weekly Lineup on ${label}: draft the cast, and it can start${when}.`;
  if (s.show.kind === "sport") return `Weekly Lineup on ${label}: draft from the whole field, and it can start with the next event.`;
  return `Survival Pool needs no draft: ${label} can start${when}.`;
}

/** One of Get the couch going's steps: its number (the first is the one yellow: it's what to do now), title and line. */
function GoStep({ n, title, line, onClick }: { n: number; title: string; line: string; onClick?: () => void }) {
  return (
    <button type="button" data-go-step={n} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2.5 text-left">
      <span className="type-num grid size-10 flex-none place-items-center rounded-[3px] bg-secondary text-num text-foreground">{n}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{title}</b>
        <small className="block text-detail leading-snug text-muted-foreground">{line}</small>
      </span>
      <ChevronRight className="size-5 flex-none" aria-hidden />
    </button>
  );
}

/**
 * A new couch's first steps (the mock's fresh.js): start a game (step 10), add the shows you watch (step 10), invite
 * people (your code, and how many are on it).
 */
export function GetGoing({ home, couch }: { home: Home; couch: Couch | null }) {
  const code = useInviteCode(couch?.id ?? null).data?.code;
  const next = startShow(home, couch);
  const startLine = next ? startLineOf(next) : "Pick a show the couch watches. Survival Pool needs no draft.";
  return (
    <section className="mx-4 mt-6" data-get-going>
      <h2 className="type-caption text-[24px]">Get the couch going</h2>
      {couch && <small className="block text-detail text-muted-foreground">A new couch · {couch.name}</small>}
      <div className="mt-2 border-b border-border">
        <GoStep n={1} title="Start a game" line={startLine} onClick={() => openStartGame({ seasonId: next?.seasonId ?? null, couchId: couch?.id ?? null })} />
        <GoStep n={2} title="Add the other shows you watch" line="The couch sees what everyone's watching. That's where games start." onClick={() => openWatching({ kind: "add" })} />
        {couch ? (
          <GoStep
            n={3}
            title="Invite more people"
            line={`${code ? `Send ${code}. ` : ""}${couch.members.length} on the couch so far.`}
            onClick={() => openCouchSheet({ kind: "invite", couchId: couch.id })}
          />
        ) : (
          <GoStep n={3} title="Bring your people" line="Start a couch and send the code, or join one with a code" onClick={() => openCouchSheet({ kind: "switch" })} />
        )}
      </div>
    </section>
  );
}
