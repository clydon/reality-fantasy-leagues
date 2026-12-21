"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useLeaguesNow, type Home } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { placeWords, useGlances, useResults } from "../sports/results";
import { matchupWords, type SportGlance } from "@/lib/sports/game-glance";
import { ShowButton, useNow } from "../sports/scores";
import { useShown } from "../ui/loaded";
import { HeldHead, HeldShow, SportRowMarks } from "../sports/glance-words";
import { ShowArt } from "../ui/show-bar";
import { ordinal } from "@/lib/sports/team-season";
import { leagueName } from "@/lib/sports/matchup";
import { FOLD_FROM, foldTally, foldTitle } from "@/lib/sports/fold-line";

// BACKLOG 471, 10 and 11 (round e3x's review: "The Home first view never mentions your Game-night draft"; at the final, "Home says
// nothing of the game's result"): under the scores, each sports game of yours whose game is on or just over, by place: your place so
// far while it's played, who won once it's over, Held while its score is held for you (the same hold as its score: results.tsx). A
// game of picks is here too since lane 6 (docs/design-round/l6-glance-spec.md: "Your pick: Eagles · score hidden", "You were right ·
// Eagles won by 7", "Tied 2nd · 1 point behind Jordan"), in the words the league's Games tab says it in (lib/sports/game-glance.ts).

/** How long after its last game's start a finished game stays here: the morning after an evening game. */
const KEEP_MS = 36 * 3_600_000;

/**
 * Whether a game of yours on this season can have a row here: one of its games has started, and the season isn't long over. Until
 * then its league's results aren't asked for (BACKLOG 475: the hub's slowest read, asked on every load for a row shown only while a
 * game of yours is on or just over). From the home's own times: the latest game that's started, and its games around this week (the
 * home sends those from about a day back, so a finished season's row stays the morning after, a little under KEEP_MS).
 */
function mayShow(s: Home["shows"][number], now: number): boolean {
  const started = s.week.some((e) => !!e.airAt && Date.parse(e.airAt) <= now);
  if (!started && s.latestAired < 1) return false;
  return s.status !== "completed" || started;
}

export function YourSportGames({ home }: { home: Home }) {
  const now = useNow();
  const leagues = [...new Set(home.shows.filter((s) => s.show.kind === "sport" && s.games.some((g) => !g.archived) && !!s.sportsLeague && mayShow(s, now)).map((s) => s.sportsLeague!))];
  if (!leagues.length) return null;
  return (
    <>
      {leagues.map((l) => (
        <LeagueRows key={l} league={l} art={home.shows.find((s) => s.sportsLeague === l)?.show.artUrl ?? null} />
      ))}
    </>
  );
}

/** A held row (lane 6, BACKLOG 590 (b)): its link and, where its chevron goes, Show (asks first), side by side; else the link alone. */
function Held({ on, league, ids, children }: { on: boolean; league: string; ids: string[]; children: ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <div className="flex items-center gap-2 border-t border-border pr-3.5 first:border-t-0">
      {children}
      <HeldShow league={league} leagueIds={ids} fallback={<ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />} />
    </div>
  );
}

// Folded (release 1.2; the user, 2026-12-21: "an expander collapsed by default because it takes up too much vertical real estate"): three
// rows or more fold to one line, the league, how many games and what you've seen of them (lib/sports/fold-line.ts), Show all beside it
// while anything's held. Opening it shows the rows as they are, held ones still held. Open or folded is kept on this phone, per league.
const FOLD_KEY = "gys-sports-fold";

function useKeptOpen(league: string): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return !!(JSON.parse(localStorage.getItem(FOLD_KEY) ?? "{}") as Record<string, boolean>)[league];
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setOpen((was) => {
      try {
        const kept = JSON.parse(localStorage.getItem(FOLD_KEY) ?? "{}") as Record<string, boolean>;
        if (was) delete kept[league];
        else kept[league] = true;
        localStorage.setItem(FOLD_KEY, JSON.stringify(kept));
      } catch {
        // A private window: it stays as you left it for the visit.
      }
      return !was;
    });
  return [open, toggle];
}

/** The live dot goes only beside words that say a game is on, never beside a tally (red reads as a loss: the main session). */
const ON_WORDS = /under way|on now|winning|losing|^tied at| up \d+$| lead by \d+$/i;

function LeagueRows({ league, art }: { league: string; art: string | null }) {
  // Asked once the page is on screen (ui/loaded.tsx): the league's results are the hub's slowest read, and these rows sit under the
  // strip, so they come in after the page rather than hold it (BACKLOG 475).
  const res = useResults(league, null, useShown());
  const now = useNow();
  const glance = useGlances(league, res, now);
  const [open, toggle] = useKeptOpen(league);
  // The league as its show is named ("NFL"), as the held head says it.
  const label = useLeaguesNow([league])[0]?.data?.leagueName ?? leagueName(league);
  if (!res.ready) return null;
  const rows = res.seen.filter((x) => {
    if (x.r.asks ? !glance.has(x.r.leagueId) : x.r.players < 2) return false;
    // A game by place with nothing scored yet (a season league still to draft, held or not): nothing to say of it here; its draft is
    // the Games sheet's move (lane 6 part 2: alex's Home said "On now · nothing scored yet" before the draft).
    // Squares you hold are said before a pay too (lane 6 part 19: "5 picks" while holding 22): its matchup's row folds them in.
    if (!x.r.asks && !x.r.over && !x.r.seats?.length && !(x.r.squares && x.r.squares.mine > 0)) return false;
    const begun = x.games.some((g) => !!g.at && Date.parse(g.at) <= now);
    return begun && (!x.r.over || (!!x.r.at && now - Date.parse(x.r.at) < KEEP_MS));
  });
  if (!rows.length) return null;
  // A game night's one-game picks (a Call it, the total, a half, a leader) fold into one row a matchup (organize by the game: the
  // user, 2026-12-06), its words matchupWords'; a longer game, or a matchup with one pick, keeps a row of its own.
  const byEvent = new Map<string, typeof rows>();
  for (const x of rows) if ((x.r.asks || x.r.squares) && x.r.events.length === 1) byEvent.set(x.r.events[0], [...(byEvent.get(x.r.events[0]) ?? []), x]);
  const grouped = new Set([...byEvent.values()].filter((xs) => xs.length > 1).flat());
  const matchups = [...byEvent.entries()].filter(([, xs]) => xs.length > 1).map(([event, xs]) => {
    const g = res.byId.get(event);
    const title = g && g.sides.length === 2 ? `${g.sides.find((s) => !s.home)?.short ?? g.sides[0].short} at ${g.sides.find((s) => s.home)?.short ?? g.sides[1].short}` : xs[0].name;
    const words = xs.map((x) => glance.get(x.r.leagueId)).filter((w): w is SportGlance => !!w);
    // Under a final, a pick still to settle says so (matchupWords' `final`: "1 settling", "2 picks · settling").
    const said = matchupWords(words, { final: !!g?.final });
    return { event, title, ids: xs.map((x) => x.r.leagueId), words: said, live: !!g && !g.final && !!g.at && Date.parse(g.at) <= now && !xs[0].held, held: xs.some((x) => x.held) };
  });
  // Several held: one Show all at the card's head (part 4's check: three Show buttons stacked), its rows their chevrons; one held
  // keeps Show in its own slot.
  const heldRows = matchups.filter((m) => m.held).length + rows.filter((x) => !grouped.has(x) && x.held).length;
  // A row each: a matchup's picks are one (its game on TV), as the opened card shows them.
  const rowCount = matchups.length + rows.filter((x) => !grouped.has(x)).length;
  const folds = rowCount >= FOLD_FROM;
  // Folded, the line carries Show all whenever anything's held, so its rows keep their chevrons.
  const head = folds ? heldRows > 0 : heldRows > 1;
  const heldIds = [...new Set(rows.flatMap((x) => x.r.events))].filter((e) => res.heldOf(e));
  const heldGame = heldIds.length === 1 ? res.byId.get(heldIds[0]) : null;
  const tally = { games: rowCount, right: 0, wrong: 0, hidden: heldIds.length, live: 0 };
  for (const x of rows) {
    const gl = x.held ? undefined : glance.get(x.r.leagueId);
    if (!gl || gl.shape === "place" || gl.noContest) continue;
    if (gl.count && gl.count.right != null) {
      tally.right += gl.count.right;
      tally.wrong += gl.count.picks - gl.count.right;
    } else if (gl.outcome === "right") tally.right++;
    else if (gl.outcome === "wrong") tally.wrong++;
  }
  // On now: a game you show, begun and not final (a held game's state at your moment is the shield's, never said).
  tally.live = new Set(rows.filter((x) => !x.held).flatMap((x) => x.games.filter((g) => !g.final && !!g.at && Date.parse(g.at) <= now).map((g) => g.id))).size;
  const body = (
    <>
      {matchups.map((m) => (
        <Held key={m.event} on={m.held && !head} league={league} ids={m.ids}>
        <NavLink href={paths.matchup(league, m.event)} data-your-sport-matchup={m.event} className={`nd-press flex min-h-14 items-center gap-3 px-3.5 py-2 ${m.held && !head ? "min-w-0 flex-1 pr-0" : "border-t border-border first:border-t-0"}`}>
          {/* The game's two logos, as the Games sheet's row draws the same game (one game, one look: the main session's critique). */}
          <SportRowMarks league={league} leagueIds={m.ids} fallback={<ShowArt seasonId={`home-s-${m.event}`} artUrl={art} name={m.title ?? ""} bare className="size-11 flex-none rounded-[3px]" />} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-row font-semibold">{m.title}</b>
            <small className={`line-clamp-2 text-detail leading-snug ${/hidden$/.test(m.words) ? "text-muted-foreground" : "text-foreground"}`}>
              {m.live && ON_WORDS.test(m.words) && <i aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full bg-live align-middle" />}
              {/* Held, Show score beside it says so: the line keeps its room for the picks. Two lines before a cut (lane 6 part 26: "126.9
                  points ahe…" beside Show). */}
              {m.held ? m.words.replace(/ · game score hidden$/, "") : m.words}
            </small>
          </span>
          {!(m.held && !head) && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
        </NavLink>
        </Held>
      ))}
      {rows.filter((x) => !grouped.has(x)).map((x) => {
        const gl = glance.get(x.r.leagueId);
        const words = gl
          ? gl.line
          : x.held
          ? "Game score hidden"
          : x.r.over
            ? (placeWords(x.r) ?? "Over")
            : x.r.you.place != null
              ? `${ordinal(x.r.you.place)} of ${x.r.players} · ${(Math.round(x.r.you.points * 10) / 10).toLocaleString("en-US")} so far`
              : "On now · nothing scored yet";
        const won = gl ? gl.outcome === "right" || (gl.chip === "Won") : !x.held && x.r.over && x.r.winners.some((w) => w.you) && !x.r.level;
        return (
          <Held key={x.r.leagueId} on={x.held && !head} league={league} ids={[x.r.leagueId]}>
          <NavLink
            href={paths.gamePage(x.r.seasonId, x.r.leagueId)}
            data-your-sport-game={x.r.leagueId}
            className={`nd-press flex min-h-14 items-center gap-3 px-3.5 py-2 ${x.held && !head ? "min-w-0 flex-1 pr-0" : "border-t border-border first:border-t-0"}`}
          >
            <SportRowMarks league={league} leagueIds={[x.r.leagueId]} fallback={<ShowArt seasonId={`home-s-${x.r.leagueId}`} artUrl={art} name={x.name ?? ""} bare className="size-11 flex-none rounded-[3px]" />} />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-row font-semibold">{x.name}</b>
              <small className={`line-clamp-2 text-detail leading-snug ${won ? "font-semibold text-good" : x.held ? "text-muted-foreground" : "text-foreground"}`}>
                {!x.r.over && !x.held && ON_WORDS.test(words) && <i aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full bg-live align-middle" />}
                {words}
              </small>
            </span>
            {!(x.held && !head) && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
          </NavLink>
          </Held>
        );
      })}
    </>
  );
  return (
    <section data-your-sport-games={league} aria-label="Your games" className="mx-4 mt-2 overflow-hidden rounded-[4px] bg-card">
      {folds ? (
        <div data-sports-fold={open ? "open" : "closed"} className="flex items-center gap-2 pr-3.5">
          <button
            type="button"
            data-sports-fold-line
            aria-expanded={open}
            aria-controls={`sports-fold-${league}`}
            onClick={toggle}
            className="nd-press flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left"
          >
            <ShowArt seasonId={`home-fold-${league}`} artUrl={art} name={label} bare className="size-11 flex-none rounded-[3px]" />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-row font-semibold">{foldTitle(label, tally.games)}</b>
              {/* No outcome colour folded (a glance at Home never spoils by its colour): the rows say right and wrong in theirs. */}
              <small data-sports-fold-tally className="block truncate text-detail leading-snug text-muted-foreground">
                {foldTally(tally)}
              </small>
            </span>
            <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {heldIds.length > 0 && (
            <ShowButton ids={heldIds} league={league} name={heldGame && heldGame.sides.length === 2 ? `${heldGame.sides.find((s) => !s.home)?.short ?? heldGame.sides[0].short} at ${heldGame.sides.find((s) => s.home)?.short ?? heldGame.sides[1].short}` : null} data={{ "data-held-head": league }} />
          )}
        </div>
      ) : (
        head && <HeldHead league={league} leagueIds={rows.map((x) => x.r.leagueId)} className="pl-3.5 pr-2" />
      )}
      {folds ? (
        <div
          id={`sports-fold-${league}`}
          inert={!open}
          aria-hidden={!open || undefined}
          className={`grid transition-[grid-template-rows,opacity] duration-[340ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${open ? "opacity-100" : "opacity-0"}`}
          style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="border-t border-border">{body}</div>
          </div>
        </div>
      ) : (
        body
      )}
    </section>
  );
}
