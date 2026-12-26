"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { seasonTail } from "@/lib/game/season-name.js";
import type { Would } from "@/lib/game/what-if-words";
import type { LeagueNow } from "@/lib/sports/league-now";
import { leagueName } from "@/lib/sports/matchup";
import { sportsApi, useCatalog, useCouchPicks, useLeaguesNow, useWhatIfs, useWizardOptions, useYourTeams, type Couch, type Home, type HomeShow } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useUpcomingGames } from "../screens/league-page";
import { TeamMark } from "../sports/parts";
import { useLeagueTarget } from "../sports/us/start-league";
import { usePicksDoor } from "../sports/us/picks-door";
import { teamField } from "../sports/team-field";
import { OnPageProvider, type OnPage } from "../start/on-page";
import { WallWaiting } from "../start/stop";
import type { StartCtx } from "../start/start";
import { FitLine } from "../ui/fit-line";
import { ShowArt } from "../ui/show-bar";
import { LIT } from "../start/lit";

// Play something new, on the Games page: what to play it on, by its own poster, then Start a game's wall itself for it (src/new/start: the same lengths, the same pictures in the same order, the
// same foot), standing on this page and not over it (start/on-page.ts). A tap on a picture opens Start a game's own page of it. A kind already played back for a couch this size says how it
// would be going, as far as you've seen (lib/game/what-if-words.ts); the rest say what they are.

const StartGame = dynamic(() => import("../start/start").then((m) => m.StartGame), { loading: () => <WallWaiting /> });

/** Something to play on: a show's season, or a league. */
export type On = { id: string; name: string; art: string | null; seasonId: string | null; league?: string; lnow?: LeagueNow };

const short = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "");
const left = (s: HomeShow) => (s.episodeCount ? s.episodeCount - Math.min(s.seenThrough ?? s.latestAired, s.latestAired) : null);
/** A show with something left to play it for: one you're part of, not seen to its end. */
const plays = (s: HomeShow) => s.show.kind !== "sport" && (s.following || s.games.length > 0) && left(s) !== 0 && !(s.status === "completed" && s.seenThrough === null);

/** What's on now first: a show that's airing by when its next one is, then what's coming, then what's over and yours to finish. */
function inOrder(shows: HomeShow[]): HomeShow[] {
  const rank = (s: HomeShow) => (s.ready === false ? 3 : 0) + (s.upNext?.live ? 0 : s.status === "airing" ? 1 : s.upNext ? 2 : 3);
  const at = (s: HomeShow) => (s.upNext?.airAt ? Date.parse(s.upNext.airAt) : Infinity);
  return [...shows].sort((a, b) => rank(a) - rank(b) || at(a) - at(b) || Date.parse(b.movedAt ?? "0") - Date.parse(a.movedAt ?? "0"));
}

/** What there is to play on, in order: your shows and leagues; with neither, what's on in the library. Null till that's known. */
export function useOns(home: Home | undefined): On[] | null {
  const sporty = !!home && home.sports !== false;
  const read = useYourTeams(sporty);
  const follows = read.data;
  const leagues = useMemo(() => [...new Set([...(home?.shows ?? []).flatMap((s) => (s.sportsLeague && (s.following || s.games.some((g) => !g.archived)) ? [s.sportsLeague] : [])), ...(follows?.leagues ?? []), ...(follows?.teams ?? []).map((t) => t.league)])], [home, follows]);
  const nows = useLeaguesNow(leagues);
  const shows = useMemo(() => inOrder((home?.shows ?? []).filter(plays)), [home]);
  const none = !!home && !shows.length && (home.sports === false || (!!follows && !leagues.length));
  const library = useCatalog(none).data?.seasons;
  const known = nows.map((q) => (q.data ? `${q.data.on}${q.data.pre}` : q.isLoading ? "?" : "-")).join();
  return useMemo(() => {
    if (!home) return null;
    const ofShows = shows.map((s): On => ({ id: s.seasonId, name: short(s.show.name), art: s.show.artUrl, seasonId: s.seasonId }));
    // (In together: a league that came in after would push the shows along from under a thumb. From Home it's all here already.)
    if (sporty && (read.isLoading || known.includes("?"))) return null;
    const ofLeagues = leagues.flatMap((league, i): On[] => ((n) => (n && (n.on || n.pre) ? [{ id: league, name: n.leagueName ?? leagueName(league), art: null, seasonId: null, league, lnow: n }] : []))(nows[i].data));
    // Two seasons of one show say which.
    const twice = new Set(ofShows.map((o) => o.name).filter((n, i, all) => all.indexOf(n) !== i));
    const named = ofShows.map((o, i) => (twice.has(o.name) ? { ...o, name: `${o.name}${seasonTail(shows[i])}` } : o));
    // A league stands after the show that's on now: the two things somebody most likely came for.
    const airing = shows.findIndex((s) => s.status !== "airing" || s.ready === false);
    const cut = Math.min(1, airing < 0 ? shows.length : airing);
    if (named.length || ofLeagues.length) return [...named.slice(0, cut), ...ofLeagues, ...named.slice(cut)];
    return library ? library.filter((s) => s.status === "airing").concat(library.filter((s) => s.status === "upcoming")).slice(0, 12).map((s) => ({ id: s.seasonId, name: short(s.show), art: s.artUrl, seasonId: s.seasonId })) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `known` is what of `nows` this goes by; the list itself is new each time
  }, [home, shows, leagues, known, library, sporty, read.isLoading]);
}

/** A league on its tile: its next game's two teams. */
function LeagueArt({ on }: { on: On }) {
  const mine = new Set((useYourTeams().data?.teams ?? []).filter((t) => t.league === on.league).map((t) => t.id));
  const up = useUpcomingGames(on.league!, on.lnow ?? null).filter((g) => g.sides.length === 2);
  const g = up.find((x) => x.sides.some((s) => mine.has(s.id))) ?? up[0];
  const sides = g ? [...g.sides].sort((a, b) => Number(!!a.home) - Number(!!b.home)) : [];
  if (sides.length < 2) return <span className="absolute inset-0 grid place-items-center bg-secondary"><b className="type-caption" style={{ fontSize: 19 }}>{on.name}</b></span>;
  return (
    <span className="absolute inset-0" style={{ background: `linear-gradient(104deg, ${teamField(sides[0].color, "lit")} 50%, ${teamField(sides[1].color, "lit", true)} 50.2%)` }}>
      {sides.map((s, i) => (
        <span key={s.id} className={`absolute grid size-[34px] place-items-center ${i ? "bottom-3 right-1" : "left-1 top-3"}`}>
          <span className="block scale-[.85]"><TeamMark abbr={s.abbreviation ?? s.short.slice(0, 3)} color={s.color} size="md" team={teamKeyOf(on.league!, s.id)} /></span>
        </span>
      ))}
    </span>
  );
}

/** What to play it on: each by its own poster, the one it's on lit. */
function Posters({ ons, at, onPick }: { ons: On[]; at: string; onPick: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Play it on" data-play-on={at} className="flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scroll-padding-inline:16px] [scrollbar-width:none]">
      {ons.map((o) => (
        <button key={o.id} type="button" role="radio" data-on={o.id} aria-checked={o.id === at} onClick={() => onPick(o.id)} className={`nd-press w-[78px] flex-none overflow-hidden rounded-[4px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${o.id === at ? LIT : "bg-card"}`}>
          <span className="relative block h-[84px] w-full overflow-hidden">
            {o.league ? <LeagueArt on={o} /> : <ShowArt seasonId={`on-${o.id}`} artUrl={o.art} name={o.name} bare className="absolute inset-0 size-full" position="50% 30%" />}
            {o.id !== at && <span className="absolute inset-0 bg-background/35" />}
          </span>
          <b className={`flex h-[30px] items-center px-1 text-center font-bold leading-none ${o.id === at ? "" : "text-muted-foreground"}`}>
            <span className="block w-full min-w-0"><FitLine two sizes={[13, 12, 11]} leading={1} className="align-top">{o.name}</FitLine></span>
          </b>
        </button>
      ))}
    </div>
  );
}

/** Which it was on, for the way back from a game. */
let last: { couchId: string | null; on: string } | null = null;
const NONE: ReadonlyMap<string, Would> = new Map();

export function NewGame({ couch, ons, shuffle }: { couch: Couch | null; ons: On[] | null; /** Surprise me, further up the page: what the foot's Shuffle does. */ shuffle?: () => void }) {
  const couchId = couch?.id ?? null;
  const [picked, setPicked] = useState<string | null>(() => (last?.couchId === couchId ? last.on : null));
  const on = ons?.find((o) => o.id === picked) ?? ons?.[0] ?? null;
  const pick = (id: string) => ((last = { couchId, on: id }), setPicked(id));
  const wall = useRef<HTMLDivElement>(null);
  return (
    // (Finding one is from the foot, wherever the page is: what it finds is up on the wall.)
    <section aria-label="Play something new" data-new-game={on?.id ?? "none"} onFocusCapture={(e) => (e.target as Element).matches("[data-find]") && wall.current?.scrollIntoView({ block: "start" })}>
      <h2 className="type-section mb-2.5 px-4">Play something new</h2>
      {on && ons ? (
        <>
          <Posters ons={ons} at={on.id} onPick={pick} />
          <div ref={wall} className="mt-2 scroll-mt-3 px-4">{on.league ? <LeagueWall key={on.id} on={on} couch={couch} /> : <Wall key={on.id} seasonId={on.seasonId!} couchId={couchId} shuffle={shuffle} />}</div>
        </>
      ) : (
        <Holding>
          <span className="mb-2 flex gap-1.5 overflow-hidden px-4">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-[114px] w-[78px] flex-none animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />)}</span>
          <div className="px-4"><WallWaiting /></div>
        </Holding>
      )}
    </section>
  );
}
const WAITING: OnPage = { would: NONE };
const Holding = ({ children }: { children: ReactNode }) => <OnPageProvider value={WAITING}>{children}</OnPageProvider>;

/** Start a game's wall for one season, on this page. */
function Wall({ seasonId, couchId, sport, shuffle }: { shuffle?: () => void; seasonId: string; couchId: string | null; sport?: Pick<StartCtx, "event" | "also" | "instead"> }) {
  const [late, setLate] = useState(false);
  const [catchUp, setCatchUp] = useState<number | "here" | null>("here");
  const wiz = useWizardOptions(seasonId, couchId, true, late, catchUp, null);
  const going = useWhatIfs(sport ? null : seasonId, couchId).data?.kinds;
  const page = useMemo<OnPage>(() => ({ would: new Map((going ?? []).flatMap((k) => (k.would ? [[k.id, k.would] as const] : []))), ...(shuffle ? { shuffle } : {}) }), [going, shuffle]);
  // Started, or shut: the wall again as it first was.
  const [n, setN] = useState(0);
  return (
    <OnPageProvider value={page}>
      <StartGame key={n} open onOpenChange={(o) => !o && setN((x) => x + 1)} o={wiz.data} loading={wiz.isLoading || (wiz.isPlaceholderData && wiz.isFetching)} error={(wiz.error as Error | null) ?? null} couchId={couchId} seasonId={seasonId} start={{ late, setLate, catchUp, setCatchUp, again: null, screen: null, length: sport ? "season" : null, door: "games", ...sport }} />
    </OnPageProvider>
  );
}

/** A league's: its own season, made or found and shared by everybody (as Start a game on it does: sports/start-handoff.tsx), its one game yours or whatever's next. */
function LeagueWall({ on, couch }: { on: On; couch: Couch | null }) {
  const league = on.league!;
  const lnow = on.lnow ?? null;
  const nav = useNav();
  const season = useQuery({ queryKey: ["new-design", "slate-season", league], queryFn: () => sportsApi.addSlate(league, {}, false), staleTime: 30 * 60_000, retry: 1 });
  const t = useCouchPicks(couch?.id ?? null, league).data;
  const next = useUpcomingGames(league, lnow)[0]?.id ?? null;
  const toPicks = usePicksDoor(league, couch?.id ?? null, t?.due ?? null, next, () => nav.push(paths.league(league, "games")));
  const target = useLeagueTarget({ league, name: on.name, lnow, onPicks: couch && t?.unit === "week" ? () => void toPicks() : null })();
  // (Its one game is settled on as the wall comes up: another landing a moment later would take what's being looked at from under them.)
  const event = useRef(target.event);
  const [held, setHeld] = useState<string | undefined>(target.event);
  useEffect(() => {
    if (!event.current && target.event) setHeld((event.current = target.event));
  }, [target.event]);
  if (season.error) return <p className="rounded-[4px] bg-card px-3.5 py-4 text-row leading-snug">{(season.error as Error).message}</p>;
  if (!season.data) return <Holding><WallWaiting /></Holding>;
  return <Wall seasonId={season.data.seasonId} couchId={couch?.id ?? null} sport={{ event: held ?? null, also: target.also, instead: target.instead }} />;
}
