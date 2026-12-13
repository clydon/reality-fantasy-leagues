"use client";

import { ChevronRight } from "lucide-react";
import type { Home } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { placeWords, useResults } from "../sports/results";
import { useNow } from "../sports/scores";
import { useShown } from "../ui/loaded";
import { ordinal } from "@/lib/sports/team-season";

// BACKLOG 471, 10 and 11 (round e3x's review: "The Home first view never mentions your Game-night draft"; at the final, "Home says
// nothing of the game's result"): under the scores, each sports game of yours whose game is on or just over, by place: your place so
// far while it's played, who won once it's over, Held while its score is held for you (the same hold as its score: results.tsx). A
// game of picks says its picks on the Games tab; a game alone has no place.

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
        <LeagueRows key={l} league={l} />
      ))}
    </>
  );
}

function LeagueRows({ league }: { league: string }) {
  // Asked once the page is on screen (ui/loaded.tsx): the league's results are the hub's slowest read, and these rows sit under the
  // strip, so they come in after the page rather than hold it (BACKLOG 475).
  const res = useResults(league, null, useShown());
  const now = useNow();
  if (!res.ready) return null;
  const rows = res.seen.filter((x) => {
    if (x.r.asks || x.r.players < 2) return false;
    const begun = x.games.some((g) => !!g.at && Date.parse(g.at) <= now);
    return begun && (!x.r.over || (!!x.r.at && now - Date.parse(x.r.at) < KEEP_MS));
  });
  if (!rows.length) return null;
  return (
    <section data-your-sport-games={league} aria-label="Your games" className="mx-4 mt-2 overflow-hidden rounded-[4px] bg-card">
      {rows.map((x) => {
        const words = x.held
          ? "Held · its score shows it"
          : x.r.over
            ? (placeWords(x.r) ?? "Over")
            : x.r.you.place != null
              ? `${ordinal(x.r.you.place)} of ${x.r.players} · ${Math.round(x.r.you.points * 10) / 10} so far`
              : "On now · nothing scored yet";
        const won = !x.held && x.r.over && x.r.winners.some((w) => w.you) && !x.r.level;
        return (
          <NavLink
            key={x.r.leagueId}
            href={paths.gamePage(x.r.seasonId, x.r.leagueId)}
            data-your-sport-game={x.r.leagueId}
            className="nd-press flex min-h-14 items-center gap-3 border-t border-border px-3.5 py-2 first:border-t-0"
          >
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px] font-semibold">{x.name}</b>
              <small className={`block truncate text-[13px] ${won ? "font-semibold text-good" : x.held ? "text-muted-foreground" : "text-foreground"}`}>
                {!x.r.over && !x.held && <i aria-hidden className="mr-1.5 inline-block size-[7px] rounded-full bg-live align-middle" />}
                {words}
              </small>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </NavLink>
        );
      })}
    </section>
  );
}
