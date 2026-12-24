"use client";

// The hub's scores strip (docs/PLAN-sports-couch.md A1; the shape: docs/design-round/hub-scorebug-shape.md, idea round 3): your
// games, live and coming up, right under the guide bar and at its exact height (88 px), never taller. Its form is the guide bar's
// own: a slanted lead tile ("Scores", the live count and the total) and a row of broadcast scorebugs that scroll-snap behind its
// slant, the next one peeking under a fade, swiped by hand (nothing moves by itself: the user, 2026-11-15). It replaces the
// Scoreboard that sat inside Your shows and the sports cards in On TV's reel, so a game is on the hub once.
//
// Which games and their order are strip.ts's (yours only: your teams' and the games you play; its Scores sheet adds the rest of your
// leagues' games on now, today and just finished: the user, 2026-11-29). Nothing here tells a game to
// someone it's hidden from (Sports scores too, or watching it as if live: hide.ts's rule, the user's 2026-11-09 call): a hidden
// game that has begun says "Started" and its time, never live or final, a clock, a score or a record; a tap asks first.

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { NavLink } from "../nav";
import { paths } from "../routes";
import {
  useCouchTeams,
  useMySportsGames,
  useSportsRecordings,
  useYourTeams,
  type Couch,
  type Home,
  type WeekGame,
} from "../data";
import { Sheet } from "../ui/sheet";
import { Scorebug, type Bug, type Fan } from "../sports/scorebug";
import { BoardMark, Rows, ValueRow } from "../settings/rows";
import { seenBefore, useAccountHides, useGameScores, useNow } from "../sports/scores";
import { useWeekWithScores } from "../sports/week-scores";
import { aroundGames, needsLaterWeek, stripGames } from "@/lib/sports/strip";
import type { MyGame } from "@/lib/server/sports/mine";

const localDay = (at: string | number) => new Date(at).toLocaleDateString("en-CA");
const plusDays = (now: number, n: number) => localDay(now + n * 86_400_000);

/** The strip's games: yours (your teams' and the games you play), from the couch's teams or, solo, your own follows. */
export function useStripGames(home: Home, couch: Couch | null) {
  const now = useNow();
  const couchTeamsQ = useCouchTeams(couch?.id ?? null);
  const ownTeamsQ = useYourTeams(!couch);
  const couchTeams = couchTeamsQ.data?.teams;
  const ownTeams = ownTeamsQ.data?.teams;
  const me = { id: home.user.id, name: home.user.name };
  const teams = useMemo(
    () => (couch ? (couchTeams ?? []) : (ownTeams ?? []).map((t) => ({ ...t, followers: [me], you: true, plays: false }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [couch, couchTeams, ownTeams, me.id]
  );
  const mineQ = useMySportsGames(true);
  const mine = mineQ.data?.games;
  const yours = useMemo(() => new Set(teams.filter((t) => t.you).map((t) => `${t.league}|${t.id}`)), [teams]);
  const leagues = [...new Set([...teams.filter((t) => t.you).map((t) => t.league), ...(mine ?? []).map((g) => g.league)])];
  // Once your teams and your games are both in: the week is asked once, for all its leagues (BACKLOG 475: asked as each landed, a
  // game in a league none of your teams is in read the week twice).
  const any = (couch ? couchTeamsQ.isFetched : ownTeamsQ.isFetched) && mineQ.isFetched && (yours.size > 0 || (mine?.length ?? 0) > 0);
  // From yesterday: a game that finished last night is still just finished. Its schedule, then (once the page is up) the results of
  // the games you may see (sports/week-scores.ts: a held score is never asked for).
  const first = useWeekWithScores(plusDays(now, -1), leagues, any);
  const firstGames = first.games;
  // A team of yours with nothing left this week (a bye): the week after, for its next game.
  const later = useWeekWithScores(plusDays(now, 6), leagues, any && first.isFetched && firstGames.length > 0 && needsLaterWeek(firstGames, yours, now));
  // Begun, yours to see, its result not in yet (or not to be had): only "started" till it is, as a held game is.
  const waiting = (id: string) => first.waiting.has(id) || later.waiting.has(id);
  const loading = first.loading || later.loading;
  const recordings = useSportsRecordings(any).data?.recordings;
  // Held as every sports screen holds it (scores.tsx useGameScores: the spoiler shield's window, your shown games, as if live, your own
  // clock), so the hub and a league's page always agree (BACKLOG 427).
  const score = useGameScores();
  const heldNow = (g: (typeof firstGames)[number]) => {
    if (waiting(g.id)) return true;
    const s = score(g);
    return s.started && !s.open;
  };
  const games = [...firstGames, ...later.games];
  const played = new Map((mine ?? []).map((m) => [m.event, m]));
  const recorded = new Set((recordings ?? []).map((r) => r.game));
  const listed = stripGames({
    games,
    yours,
    played,
    hidden: (g) => recorded.has(g.id) || heldNow(g),
    seen: seenBefore,
    now,
    dayOf: localDay,
  });
  const byKey = new Map(teams.map((t) => [`${t.league}|${t.id}`, t]));
  const fansOf = (g: WeekGame, i: number): Fan[] => {
    const f = byKey.get(`${g.league}|${g.sides[i].id}`)?.followers ?? [];
    return [...f.filter((x) => x.id === me.id), ...f.filter((x) => x.id !== me.id)];
  };
  const moveOn = (p: MyGame | null) => !!p && home.moves.some((m) => m.leagueId === p.leagueId && (m.episode == null || m.episode === p.episode));
  // A game's own dot only for a move on that game alone: a week's Pick'em is one move for all its games (its sheet, the hub's Up
  // next), never a dot on each of them (the user, 2026-12-06: "it looks like each game has a call needed"). Its games show your pick.
  const bugs: Bug[] = listed.map(({ g, bucket }) => {
    const p = played.get(g.id) ?? null;
    return { g, bucket, fans: [fansOf(g, 0), fansOf(g, 1)], played: p, due: moveOn(p) && (p?.games ?? 1) <= 1, pending: loading && waiting(g.id) };
  });
  // The lead tile's count: moves, not games (a week's sheet is one).
  const moves = new Set(listed.map(({ g }) => played.get(g.id) ?? null).filter((p) => moveOn(p)).map((p) => `${p!.leagueId}|${p!.episode}`)).size;
  // The rest of your leagues' games, for the sheet only (the strip stays yours), hidden the same way.
  const around: Bug[] = aroundGames({ games, skip: new Set(listed.map((x) => x.g.id)), hidden: (g) => recorded.has(g.id) || heldNow(g), now, dayOf: localDay }).map(({ g, bucket }) => ({
    g,
    bucket,
    fans: [fansOf(g, 0), fansOf(g, 1)],
    played: null,
    due: false,
    pending: loading && waiting(g.id),
  }));
  return { bugs, around, now, meId: me.id, moves };
}

export function ScoresStrip({ home, couch }: { home: Home; couch: Couch | null }) {
  const { bugs, around, now, meId, moves: due } = useStripGames(home, couch);
  const [all, setAll] = useState(false);
  // Until you've touched it, the row stands at its start. A result landing, or a game starting, reorders the games, and a snapped row
  // stays on the one it was on: the live game went in off its left edge, a day-old final showing first (the user, 2026-12-21).
  const reel = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const order = bugs.map((b) => b.g.id).join();
  useLayoutEffect(() => {
    if (!touched.current && reel.current) reel.current.scrollLeft = 0;
  }, [order]);
  const touch = () => void (touched.current = true);
  if (!bugs.length) return null;
  const live = bugs.filter((b) => b.bucket === "live").length;
  const total = `${bugs.length} ${bugs.length === 1 ? "game" : "games"}`;
  return (
    <section data-scores-strip={bugs.length} data-live={live || undefined} aria-label="Scores" className="mx-4 mt-2 flex h-[88px] items-stretch overflow-hidden rounded-[4px] bg-card">
      {/* The lead tile, the guide bar's own: its count is the "there's more" (the user's ask), its chevron the way to every game, and
          a move due anywhere on the strip shows here too (the check: what's yours was off screen behind the first bugs). Live's
          words in the foreground, its dot red (red text this small misses 4.5:1). Its ring is inset: the slant clips an outline. */}
      <button
        type="button"
        data-scores-open
        onClick={() => setAll(true)}
        aria-label={`Scores: ${total}${live ? `, ${live} live` : ""}${due ? `, ${due} ${due === 1 ? "move" : "moves"} due` : ""}. Open them all`}
        className="nd-press relative z-[1] flex w-[100px] flex-none flex-col justify-center gap-1 bg-secondary pl-3 pr-5 text-left [clip-path:polygon(0_0,100%_0,calc(100%_-_10px)_100%,0_100%)] focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--foreground)]"
      >
        <span className="type-caption flex items-center whitespace-nowrap text-[20px] leading-none">
          Scores
          <ChevronRight className="size-4 flex-none" strokeWidth={2.6} aria-hidden />
        </span>
        <span className="flex flex-col whitespace-nowrap text-detail font-semibold leading-[1.2] text-muted-foreground">
          {live > 0 && (
            <span data-scores-live className="flex items-center gap-1 font-bold text-foreground">
              <i className="size-[7px] flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
              {live} live
            </span>
          )}
          {due > 0 && (
            <span data-scores-due className="flex items-center gap-1 text-foreground">
              <i className="size-[7px] flex-none rounded-full bg-chyron-line" aria-hidden />
              {due} due
            </span>
          )}
          <span>{total}</span>
        </span>
      </button>
      {/* A spacer at the end lets the last bug snap flush to the slant too, so no fragment of the one before sits behind the fade. */}
      <div
        ref={reel}
        data-scores-reel
        onPointerDown={touch}
        onWheel={touch}
        onFocus={touch}
        className="-ml-2 flex min-w-0 flex-1 snap-x snap-mandatory scroll-pl-3.5 items-center gap-2 overflow-x-auto py-1 pl-3.5 [scrollbar-width:none] [mask-image:linear-gradient(90deg,transparent,#000_14px,#000_calc(100%_-_36px),transparent)]"
      >
        {bugs.map((b) => (
          <Scorebug key={b.g.id} bug={b} meId={meId} now={now} />
        ))}
        {/* The reel's width less a bug and the gap: room for the last bug to snap to the start. */}
        {bugs.length > 1 && <span aria-hidden className="h-px w-[calc(100%_-_216px)] flex-none" />}
      </div>
      <AllScores open={all} onOpenChange={setAll} bugs={bugs} around={around} meId={meId} now={now} total={total} live={live} />
    </section>
  );
}

/** Every game of the strip's, by league, then the rest of that league's games on now, today and just finished (or its next game
 *  day's), and the way to its whole schedule: the tile's tap. */
function AllScores({ open, onOpenChange, bugs, around, meId, now, total, live }: { open: boolean; onOpenChange: (o: boolean) => void; bugs: Bug[]; around: Bug[]; meId: string; now: number; total: string; live: number }) {
  const leagues = [...new Set([...bugs, ...around].map((b) => b.g.leagueName))];
  const hidden = useAccountHides();
  const leagueOf = (l: string) => [...bugs, ...around].find((b) => b.g.leagueName === l)?.g.league ?? null;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Scores" subtitle={live ? `${live} live · ${total}` : total}>
      <div data-scores-all className="flex flex-col gap-5 pb-2">
        {leagues.map((l) => (
          <section key={l}>
            <h3 className="type-caption mb-2 text-[17px] text-muted-foreground">{l}</h3>
            <div className="flex flex-col gap-2">
              {bugs
                .filter((b) => b.g.leagueName === l)
                .map((b) => (
                  <Scorebug key={b.g.id} bug={b} meId={meId} now={now} wide onOpened={() => onOpenChange(false)} />
                ))}
            </div>
            {around.some((b) => b.g.leagueName === l) && (
              <div data-scores-around={l} className="mt-3 flex flex-col gap-2">
                <h4 className="text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">{bugs.some((b) => b.g.leagueName === l) ? "Around the league" : "Today"}</h4>
                {around
                  .filter((b) => b.g.leagueName === l)
                  .map((b) => (
                    <Scorebug key={b.g.id} bug={b} meId={meId} now={now} wide onOpened={() => onOpenChange(false)} />
                  ))}
              </div>
            )}
            {leagueOf(l) && (
              <NavLink href={paths.league(leagueOf(l)!, "schedule")} onClick={() => onOpenChange(false)} data-scores-schedule={l} className="nd-press mt-1 flex h-11 items-center gap-1 text-body-small font-semibold">
                {l}&rsquo;s whole schedule <ChevronRight className="size-4" aria-hidden />
              </NavLink>
            )}
          </section>
        ))}
        {/* Where they're hidden or shown is one tap from where they are (the cold walk looked for it here first, as ESPN's reflex). */}
        <Rows flat data="scores">
          <ValueRow data="hide-scores" mark={<BoardMark covered={hidden} />} title="Hide sports scores" value={hidden ? "On" : "Off"} href={paths.settings} />
        </Rows>
      </div>
    </Sheet>
  );
}
