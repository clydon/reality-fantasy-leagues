"use client";

import { useMemo, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { shortFact, dueWords } from "@/lib/game/your-words";
import { yourRow, type RowGame, type YourItem } from "@/lib/game/your-row";
import { matchupWords } from "@/lib/sports/game-glance";
import { leagueName } from "@/lib/sports/matchup";
import { sportsGameName } from "@/lib/sports/play-name";
import { openStartGame } from "../couch/start-game";
import { useMySportsGames, type Couch, type Home, type useCouchHub } from "../data";
import { isDanger } from "../hub/plate-rows";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { SportGlanceChip, SportGlanceLine, SportRowMarks } from "../sports/glance-words";
import { useGlances, useResults } from "../sports/results";
import { useGameScores, useNow } from "../sports/scores";
import { PlaceChip } from "../ui/place-chip";

// Your games in one row at the top of Games (docs/PLAN-play.md, "Games, as built"): what each is on, where you are. One that needs you says
// what it needs, with the app's yellow dot; the move itself is Home's. A sport's games on one matchup are one card (lib/game/your-row.ts has
// the order), whose tap opens the matchup with all of them on it. The whole list, the finished ones too, is at the row's end.

export type Hub = NonNullable<ReturnType<typeof useCouchHub>["data"]>;
type HubGame = Hub["games"][number];

const CARD = "nd-press relative flex h-[84px] flex-none overflow-hidden rounded-[4px] bg-card p-3";

/** What it needs, after the app's yellow dot. */
function Due({ children }: { children: ReactNode }) {
  return (
    <b data-games-due className="flex min-w-0 items-center gap-2 text-body-small font-bold">
      <i aria-hidden className="size-2.5 flex-none rounded-full bg-chyron-line" />
      <span className="truncate">{children}</span>
    </b>
  );
}

/** A card's words: what it is and what it's on, then where you are in it. */
function Words({ name, under, line, end }: { name: string; under: ReactNode; line: ReactNode; end: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col justify-between">
      <span className="min-w-0">
        <b className="block truncate text-row font-bold leading-tight">{name}</b>
        <span className="block truncate text-detail text-muted-foreground">{under}</span>
      </span>
      <span className="flex items-baseline justify-between gap-2">
        {line}
        {end}
      </span>
    </span>
  );
}
const quiet = (x: ReactNode) => <span className="min-w-0 truncate text-detail text-muted-foreground">{x}</span>;

export function YourRow({ home, hub, couch }: { home: Home | undefined; hub: Hub | undefined; couch: Couch | null }) {
  const now = useNow();
  // (Somebody who follows no sport and tapped a winner or two has nothing of it on Home, api/me/home: here is their way back to it.)
  const sporty = !!home && (home.sports !== false || !!hub?.games.some((g) => g.picks && !g.archived));
  const mine = useMySportsGames(sporty);
  const glance = useMemo(() => new Map((hub?.games ?? []).map((g) => [g.leagueId, g])), [hub]);
  const items = useMemo(() => {
    const shows = home?.shows ?? [];
    const sport = new Set(shows.filter((s) => s.show.kind === "sport").map((s) => s.seasonId));
    // On a couch, that couch's (another's are one tap away, on it), and any you're a guest in, which is on none of yours; on none, your own.
    const sports = shows.filter((s) => s.show.kind === "sport").flatMap((s) => s.games.filter((g) => !g.archived && (!couch || g.couchId === couch.id || g.guest)).map((g): RowGame => ({ leagueId: g.leagueId, seasonId: s.seasonId, what: g.on?.what ?? null, name: sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null }).split(" · ")[0], season: s.sportsSlate && s.sportsLeague ? leagueName(s.sportsLeague) : s.show.name })));
    const all = (hub?.games ?? []).filter((g) => !g.archived && !sport.has(g.seasonId) && !g.when);
    const tapped = all.flatMap((g): RowGame[] => (g.picks ? [{ leagueId: g.leagueId, seasonId: g.seasonId, what: g.label, name: sportsGameName({ name: g.name, gameName: g.gameName, on: { what: g.label } }).split(" · ")[0], season: leagueName(g.picks) }] : []));
    const going = all.filter((g) => g.life !== "archived" && g.life !== "end" && !g.picks);
    // (Filling in a result is whoever runs it's, and Home's alone.)
    const due = (home?.moves ?? []).filter((m) => m.kind !== "results").map((m) => ({ leagueId: m.leagueId, text: dueWords(m.text), deadline: m.deadline ?? null }));
    return yourRow({ shows: going.map((g) => ({ leagueId: g.leagueId, seasonId: g.seasonId, what: g.label })), sports: [...sports, ...tapped], times: mine.data?.times ?? [], due, now });
  }, [home, hub, couch, mine.data, now]);
  // Nothing's guessed and then moved: the row waits for your sports games too, where you have any.
  if (!home || (couch && !hub) || (sporty && mine.isLoading)) return <div aria-busy className="ml-4 mt-2 flex h-[84px] gap-2 overflow-hidden">{[0, 1].map((i) => <span key={i} className="h-full w-[210px] flex-none animate-pulse rounded-[4px] bg-card" />)}</div>;
  const any = (hub?.games.length ?? 0) + (mine.data?.times.length ?? 0) > 0;
  if (!any) return null;
  const one = items.length === 1;
  return (
    <section aria-label="Your games" data-games-yours={items.length} className="relative z-10 mt-2">
      <div className="flex gap-2 overflow-x-auto px-4 pb-1 [scroll-padding-inline:16px] [scrollbar-width:none]">
        {items.map((x) => (x.kind === "matchup" ? <MatchupCard key={x.key} x={x} one={one} couch={!!couch} now={now} /> : x.kind === "sport" ? <SportCard key={x.key} x={x} one={one} /> : <ShowCard key={x.key} x={x} one={one} g={glance.get(x.key)!} />))}
        <button type="button" data-games-all onClick={() => openStartGame({ couchId: couch?.id ?? null })} className={`${CARD} items-center gap-1 text-left ${items.length ? "w-[104px]" : "!h-14 w-full justify-between"}`}>
          <span className="text-body-small font-bold leading-snug">All your games</span>
          <ChevronRight className="ml-auto size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      </div>
    </section>
  );
}

const wide = (one: boolean, w: string) => (one ? "min-w-0 !flex-1" : w);

function ShowCard({ x, g, one }: { x: Extract<YourItem, { kind: "show" }>; g: HubGame; one: boolean }) {
  return (
    <NavLink href={paths.gamePage(g.seasonId, g.leagueId)} data-games-one={g.leagueId} className={`${CARD} ${wide(one, "w-[238px]")}`}>
      <Words
        name={g.name}
        under={g.label}
        line={x.due.length ? <Due>{x.due[0].text}</Due> : quiet(g.fact ? shortFact(g.fact, !!g.chip) : "")}
        end={g.chip ? <PlaceChip form={g.chip} tone={g.won ? "good" : g.out ? "muted" : isDanger(g.chip) ? "danger" : "ink"} /> : null}
      />
    </NavLink>
  );
}

/** A sport's longer game: a season, a week's picks. Its place is said as its league says it, held where its scores are. */
function SportCard({ x, one }: { x: Extract<YourItem, { kind: "sport" }>; one: boolean }) {
  return (
    <NavLink href={paths.gamePage(x.game.seasonId, x.game.leagueId)} data-games-one={x.game.leagueId} className={`${CARD} ${wide(one, "w-[238px]")}`}>
      <Words
        name={x.game.name ?? x.game.what ?? ""}
        under={x.game.what && !x.game.name?.includes(x.game.what) ? x.game.what : x.game.season}
        line={x.due.length ? <Due>{x.due[0].text}</Due> : quiet(<SportGlanceLine league={x.league} leagueId={x.game.leagueId} fallback={null} />)}
        end={<SportGlanceChip league={x.league} leagueId={x.game.leagueId} />}
      />
    </NavLink>
  );
}

/** Your games on one matchup: both teams, when it's played (never that it's on or over where its score is held from you), how your games on
 *  it stand, and how many there are. */
function MatchupCard({ x, one, couch, now }: { x: Extract<YourItem, { kind: "matchup" }>; one: boolean; couch: boolean; now: number }) {
  const res = useResults(x.league, null);
  const scores = useGameScores();
  const glances = useGlances(x.league, res, now);
  const g = res.byId.get(x.event);
  const n = x.games.length;
  const said = x.games.map((y) => glances.get(y.leagueId)).filter((y) => y !== undefined);
  const s = scores({ id: x.event, league: x.league, at: g?.at ?? x.at, final: g?.final ?? false, state: g?.final ? "post" : x.at && Date.parse(x.at) <= now ? "in" : "pre" });
  // The count is the card's end, so its line says only how they stand; one game's own words, whole, before that its score is hidden.
  const all = said.length ? matchupWords(said, { final: g?.final && s.open }) : "";
  const line = (n === 1 ? all.replace(/ · game score hidden$/, "") : all.replace(/^\d+ (games|picks?) · /, "")).replace(/^game score hidden$/i, "score hidden");
  // In the room beside the count: past it, the last thing it says, whole.
  const fits = line.length > 22 ? line.split(" · ").at(-1)! : line;
  const words = fits.charAt(0).toUpperCase() + fits.slice(1);
  // Both names whole, or both short: never half of one.
  const what = x.what.length > 22 && g?.sides.length === 2 ? g.sides.map((y) => y.abbreviation ?? y.short).join(" at ") : x.what;
  const first = x.games[0];
  return (
    <NavLink href={couch ? paths.matchup(x.league, x.event) : paths.gamePage(first.seasonId, first.leagueId)} data-games-matchup={x.event} data-games-on={n} className={`${CARD} items-stretch gap-2.5 ${wide(one, "w-[272px]")}`}>
      <span className="flex flex-none items-center">
        <SportRowMarks league={x.league} leagueIds={x.games.map((y) => y.leagueId)} fallback={<span aria-hidden className="size-11 rounded-[3px] bg-secondary" />} />
      </span>
      <Words
        name={what}
        under={
          s.open && s.when === "On now" ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <i aria-hidden className="size-[7px] rounded-full bg-live" />
              On now
            </span>
          ) : (
            s.when
          )
        }
        line={x.due.length ? <Due>{x.due.length > 1 ? `${x.due.length} need you` : x.due[0].text}</Due> : quiet(words)}
        end={<PlaceChip form={`${n} ${n === 1 ? "game" : "games"}`} />}
      />
    </NavLink>
  );
}
