"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { CastStats } from "@/lib/game/cast-stats";
import { gameKind } from "@/lib/game/game-kind";
import type { RaceSeat } from "@/lib/game/game-race";
import { epTitle, isOneNight, showWords } from "@/lib/game/show-words";
import { seasonTail } from "@/lib/game/season-name.js";
import { gapOf, standOf } from "@/lib/game/your-words";
import { yourGames, type RowGame, type ShowRow, type YourItem } from "@/lib/game/your-row";
import { NOW_KINDS } from "@/lib/hub/words";
import { matchupWords } from "@/lib/sports/game-glance";
import { leagueName } from "@/lib/sports/matchup";
import { sportsGameName } from "@/lib/sports/play-name";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { dayPoint } from "@/lib/game/day-only";
import { airTime, dayDiff, hourOf } from "../clock";
import type { CoverSeat, CoverTeam, CoverWorld } from "../covers/cast";
import { Cover, COVER_H } from "../covers/cover";
import { CoverProvider } from "../covers/parts";
import { drawingOf } from "../covers/draw";
import { seatsOf, useShowWorld, useSportWorld } from "../covers/use-world";
import { useMySportsGames, useSeasonStats, type Couch, type CouchHub, type Home, type HomeShow, type Move } from "../data";
import { moveHref } from "../hub/move-href";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { moveCard } from "../show/moves";
import { gameDoor, toTheMove } from "../sports/door";
import { useGlances, useResults } from "../sports/results";
import { useNow } from "../sports/scores";
import { FitLine } from "../ui/fit-line";
import { anyWon } from "../won/door";
import { Race } from "./race";

// Your games on the Games page: a card each, in a row that shows part of the next one. What it is, drawn as its kind's own cover on that show or league; your place, and how far from whom; everybody
// in it on one line (race.tsx); then what it needs of you, in yellow, or what's next. All of it as far as you've seen: a show's from the couch's read of it at your mark, a sport's from its
// results where its score isn't one you're saving. A tap on it opens the game; one on the yellow, the move itself. What needs you is first (lib/game/your-row.ts has the order).

type HubGame = CouchHub["games"][number];

/** By when a move is due, as short as it can be said beside what it is: "by 8 PM", "by Wed 8 PM", "now". */
function bySoon(m: Move, now: number): string {
  if (m.late) return "before you watch";
  const t = m.deadline ? Date.parse(m.deadline) : NaN;
  if (Number.isNaN(t)) return NOW_KINDS.has(m.kind) ? "now" : "before you watch";
  if (t <= now) return "now";
  const d = dayDiff(t, now);
  return d === 0 ? `by ${hourOf(t)}` : d < 7 ? `by ${airTime(t)}` : `by ${new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}
/** "tonight", "Thursday", "Jan 14". */
const dayWord = (t: number, now: number) => ((d) => (d === 0 ? (new Date(dayPoint(t)).getHours() >= 17 ? "tonight" : "today") : d === 1 ? "tomorrow" : d > 1 && d < 7 ? new Date(t).toLocaleDateString("en-US", { weekday: "long" }) : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" })))(dayDiff(t, now));

/** A show's name on a card's corner: "Survivor 51". */
const onOf = (s: HomeShow) => `${s.show.name.replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${seasonTail(s)}`;
const wordsOf = (s: HomeShow | undefined) => showWords(s?.show.terms ?? null, s?.gameNames);
const behindOn = (s: HomeShow) => s.seenThrough !== null && s.seenThrough < s.latestAired;
/** What's next for it, where nothing's asked: the one you haven't watched, else the next to air. */
function nextOf(s: HomeShow | undefined, now: number): string | null {
  if (!s) return null;
  const ep = (n: number) => epTitle(wordsOf(s), n, "long");
  if (behindOn(s)) return `${ep(s.seenThrough! + 1)} is yours to watch`;
  const up = s.upNext;
  if (!up) return null;
  const t = up.airAt ? Date.parse(up.airAt) : NaN;
  if (up.live) return `${ep(up.number)} is on now`;
  if (isOneNight(wordsOf(s))) return t ? `On ${dayWord(t, now)}`.replace(/^On (today|tonight|tomorrow)$/, (_, w: string) => w.replace(/^./, (c) => c.toUpperCase())) : null;
  return t ? `${ep(up.number)}, ${dayWord(t, now)}` : ep(up.number);
}

interface CardProps {
  id: string;
  href: string;
  cover: ReactNode;
  corner: string;
  name: string;
  place: string | null;
  line: string;
  race: ReactNode;
  due?: { href: string; what: string; by: string } | null;
  next: string | null;
  /** The only one: as wide as the page. */
  one: boolean;
}
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

function Card({ id, href, cover, corner, name, place, line, race, due, next, one }: CardProps) {
  return (
    <article data-game={id} className={`relative flex flex-none snap-start flex-col overflow-hidden rounded-[4px] bg-card ${one ? "w-full" : "w-[min(300px,calc(100vw-56px))]"}`}>
      <NavLink href={href} data-game-open={id} className={`nd-press flex w-full flex-1 flex-col text-left ${FOCUS}`}>
        <span className="relative block w-full flex-none" style={{ height: COVER_H.card }}>
          {cover}
          <b className="type-kicker absolute left-2 top-2 max-w-[calc(100%-16px)] truncate rounded-[2px] bg-background/80 px-1.5 py-1 leading-none">{corner}</b>
        </span>
        <span className="flex w-full items-start gap-3 px-3 pt-2.5">
          <span className="min-w-0 flex-1">
            <b className="type-caption block italic leading-none">
              <FitLine sizes={[23, 21, 19, 17, 15]} leading={1} className="name-gap">
                {name}
              </FitLine>
            </b>
            <span data-game-line className="mt-1.5 block truncate text-body-small font-semibold leading-5 text-muted-foreground">{line || "\u00a0"}</span>
          </span>
          {place && <b data-game-place className="type-num flex-none leading-none" style={{ fontSize: place.length > 4 ? 25 : 34 }}>{place}</b>}
        </span>
        <span className="block w-full px-3 pb-3 pt-2.5"><span className="block h-[30px]">{race}</span></span>
        {!due && <span data-game-next className="mt-auto flex h-11 w-full items-center border-t border-border px-3 text-body-small font-semibold text-muted-foreground"><span className="truncate">{next ?? "Nothing to do just now"}</span></span>}
      </NavLink>
      {due && (
        <NavLink href={due.href} data-game-due={id} className={`nd-press relative isolate flex h-11 w-full flex-none items-center justify-between gap-2 px-3 text-chyron-foreground ${FOCUS}`}>
          <span aria-hidden className="absolute inset-0 -z-10 bg-chyron" />
          <b className="type-caption min-w-0 flex-1 leading-none">
            <FitLine two sizes={[19, 17, 15]} leading={0.95}>
              {due.what}
            </FitLine>
          </b>
          <b className="flex-none text-body-small font-bold">{due.by}</b>
        </NavLink>
      )}
    </article>
  );
}

const inPlace = (what: string) => <span className="absolute inset-0 bg-secondary" data-cover-waiting={what} />;

/** `near`: in sight or a swipe from it. Its people are the show's own read of its cast, which is asked for then. */
function ShowCover({ kind, show, couchId, seats, near, one, n }: { kind: string; show: HomeShow; couchId: string | null; seats: CoverSeat[]; near: boolean; one: boolean; n?: number }) {
  const stats = useSeasonStats(show.seasonId, couchId, null, near).data as CastStats | undefined;
  const world = useShowWorld({ seasonId: show.seasonId, art: show.show.backdropUrl || show.show.artUrl, stats, seats });
  return near ? (
    <CoverProvider value={world}>
      <Cover kind={kind} size={one ? "whole" : "card"} n={n} />
    </CoverProvider>
  ) : (
    inPlace(kind)
  );
}

/** Drawn from the two teams alone: no player is asked for. */
const TEAMS_ONLY = new Set(["winner", "margin", "every", "wins", "squares", "ou", "bets", "bracket"]);
interface SportCoverProps {
  kind: string;
  league: string;
  sides: { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null }[];
  tonight: boolean;
  couchId: string | null;
  seats: CoverSeat[];
  near: boolean;
  one: boolean;
}
function SportCover(p: SportCoverProps) {
  const teams = useMemo<CoverTeam[]>(() => p.sides.map((s) => ({ abbr: s.abbreviation ?? s.short.slice(0, 3).toUpperCase(), color: s.color, alt: s.alt, key: teamKeyOf(p.league, s.id) })), [p.sides, p.league]);
  if (!p.near) return inPlace(p.kind);
  return TEAMS_ONLY.has(drawingOf(p.kind)) ? <TeamsCover {...p} teams={teams} /> : <PlayersCover {...p} teams={teams} />;
}
function TeamsCover({ kind, seats, one, teams }: SportCoverProps & { teams: CoverTeam[] }) {
  const world = useMemo<CoverWorld>(() => ({ sport: true, art: null, people: [], gone: [], couch: seats, teams, line: null }), [seats, teams]);
  return (
    <CoverProvider value={world}>
      <Cover kind={kind} size={one ? "whole" : "card"} />
    </CoverProvider>
  );
}
function PlayersCover({ kind, league, sides, tonight, couchId, seats, one, teams }: SportCoverProps & { teams: CoverTeam[] }) {
  const ids = useMemo(() => sides.map((s) => s.id), [sides]);
  const world = useSportWorld({ league, teams, sides: ids, line: null, points: null, tonight, couchId, seats });
  return (
    <CoverProvider value={world}>
      <Cover kind={kind} size={one ? "whole" : "card"} />
    </CoverProvider>
  );
}

const SKELETON = (
  <div aria-busy className="flex gap-2 overflow-hidden px-4">
    {[0, 1].map((i) => (
      <span key={i} className="h-[259px] w-[min(300px,calc(100vw-56px))] flex-none animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
    ))}
  </div>
);

/** The way to who's won, once anybody has. */
export const WhosWon = ({ hub }: { hub: CouchHub | undefined }) =>
  anyWon(hub) ? (
    <NavLink href={`${paths.home}?page=won`} data-games-won className={`nd-press ml-auto mr-2 flex h-11 items-center gap-0.5 text-body-small font-bold text-muted-foreground ${FOCUS}`}>
      Who’s won
      <ChevronRight className="size-4" strokeWidth={2.5} aria-hidden />
    </NavLink>
  ) : null;

/** Your games that are going, in order; null till they're all known, so nothing's guessed and then moved. */
export function useYourItems(home: Home, hub: CouchHub | undefined, couch: Couch | null): YourItem[] | null {
  const now = useNow();
  // (Somebody who follows no sport and tapped a winner or two has nothing of it on Home, api/me/home: here is their way back to it.)
  const sporty = (home.sports !== false || !!hub?.games.some((g) => g.picks && !g.archived));
  const mine = useMySportsGames(sporty);
  const at = useMemo(() => new Map((hub?.games ?? []).map((g) => [g.leagueId, g])), [hub]);
  const items = useMemo(() => {
    const shows = home.shows;
    const by = new Map(shows.map((s) => [s.seasonId, s]));
    const sport = new Set(shows.filter((s) => s.show.kind === "sport").map((s) => s.seasonId));
    // On a couch, that couch's (another's are one tap away, on it), and any you're a guest in, which is on none of yours; on none, your own.
    const sports = shows.filter((s) => s.show.kind === "sport").flatMap((s) => s.games.filter((g) => !g.archived && (!couch || g.couchId === couch.id || g.guest)).map((g): RowGame => ({ leagueId: g.leagueId, seasonId: s.seasonId, what: g.on?.what ?? null, name: sportsGameName({ name: g.name, gameName: g.gameName, on: g.on ?? null }).split(" · ")[0], season: s.sportsLeague ? leagueName(s.sportsLeague) : s.show.name })));
    const all = (hub?.games ?? []).filter((g) => !g.archived && !sport.has(g.seasonId) && !g.when);
    const tapped = all.flatMap((g): RowGame[] => (g.picks ? [{ leagueId: g.leagueId, seasonId: g.seasonId, what: g.label, name: sportsGameName({ name: g.name, gameName: g.gameName, on: { what: g.label } }).split(" · ")[0], season: leagueName(g.picks) }] : []));
    const going = all.filter((g) => g.life !== "archived" && g.life !== "end" && !g.ended && !g.picks);
    // (Filling in a result is whoever runs it's, and Home's alone.)
    const due = home.moves.filter((m) => m.kind !== "results").map((m) => ({ leagueId: m.leagueId, text: m.text, deadline: m.deadline ?? null }));
    const rows = going.map((g): ShowRow => ((s) => ({ leagueId: g.leagueId, seasonId: g.seasonId, what: g.label, next: s?.upNext?.airAt ?? null, on: !!s?.upNext?.live, behind: !!s && behindOn(s) }))(by.get(g.seasonId)));
    // One of a show's you're only in as a guest, or on no couch: no couch's read has it, so it's here by its name, with what it needs of you.
    const alone = shows.filter((s) => s.show.kind !== "sport").flatMap((s) => s.games.filter((g) => !g.archived && g.plays !== false && (g.guest || !couch) && !at.has(g.leagueId)).map((g): ShowRow => ({ leagueId: g.leagueId, seasonId: s.seasonId, what: null, next: s.upNext?.airAt ?? null, on: !!s.upNext?.live, behind: behindOn(s) })));
    return yourGames({ shows: [...rows, ...alone], sports: [...sports, ...tapped], times: mine.data?.times ?? [], due, now });
  }, [home, hub, at, couch, mine.data, now]);
  // (It waits for your sports games too, where you have any. Nobody with none waits to be told so: Home's own read has every game somebody's in.)
  const none = !home.shows.some((s) => s.games.some((g) => !g.archived)) && !hub?.games.length;
  if (none) return NO_ITEMS;
  return (couch && !hub) || (sporty && mine.isLoading) ? null : items;
}
const NO_ITEMS: YourItem[] = [];

/** `items`: useYourItems. Their heading is the page's (games-page.tsx). */
export function YourGames({ items, home, hub, couch }: { items: YourItem[] | null; home: Home; hub: CouchHub | undefined; couch: Couch | null }) {
  const now = useNow();
  const at = useMemo(() => new Map((hub?.games ?? []).map((g) => [g.leagueId, g])), [hub]);
  const seats = useMemo(() => seatsOf(home, couch?.id), [home, couch]);
  // The first two and part of the next are in sight; the rest once somebody's moved the row.
  const [moved, setMoved] = useState(false);
  if (!items) return <section aria-label="Your games" className="pb-7">{SKELETON}</section>;
  if (!items.length) return null;
  const one = items.length === 1;
  const showOf = (id: string) => home.shows.find((s) => s.seasonId === id);
  const shared = { couchId: couch?.id ?? null, seats, one, me: home.user.id, now, moves: home.moves };
  return (
    <section aria-label="Your games" data-your-games={items.length} className="pb-7">
      <div onScroll={moved ? undefined : () => setMoved(true)} className={one ? "px-4" : "flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 [scrollbar-width:none]"}>
        {items.map((x, i) => {
          const near = moved || i < 3;
          return x.kind === "show" ? <ShowGame key={x.key} x={x} g={at.get(x.key)} show={showOf(x.game.seasonId)} near={near} {...shared} /> : <SportGame key={x.key} x={x} show={showOf((x.kind === "matchup" ? x.games[0] : x.game).seasonId)} near={near} {...shared} hub={at} />;
        })}
      </div>
    </section>
  );
}

interface Shared {
  couchId: string | null;
  seats: CoverSeat[];
  one: boolean;
  me: string;
  now: number;
  moves: Move[];
  near: boolean;
}
/** The soonest of its moves: what it asks, by when, and the way straight to it. */
function dueOf(moves: Move[], ids: string[], seasonId: string, words: ReturnType<typeof wordsOf>, sport: boolean, now: number): { href: string; what: string; by: string } | null {
  const m = moves.filter((x) => x.kind !== "results" && ids.includes(x.leagueId)).sort((a, b) => (a.deadline ? Date.parse(a.deadline) : 0) - (b.deadline ? Date.parse(b.deadline) : 0))[0];
  if (!m) return null;
  const card = moveCard(m, sport ? "" : seasonId, false, false, words.episode, words.names);
  const href = moveHref(m, seasonId);
  return { href: sport ? toTheMove(gameDoor(href, seasonId, m.leagueId), m.kind) : href, what: card.title.replace(/ · \+\d+$/, "").replace(/'/g, "’"), by: bySoon(m, now) };
}

function ShowGame({ x, g, show, couchId, seats, one, me, now, moves, near }: Shared & { x: Extract<YourItem, { kind: "show" }>; g: HubGame | undefined; show: HomeShow | undefined }) {
  const { place, line } = g ? standOf(g) : { place: null, line: "" };
  const ref = show?.games.find((y) => y.leagueId === x.key);
  const name = g?.name ?? ref?.name ?? "";
  const kind = g?.kind ?? gameKind({ name, gameType: g?.gameType ?? ref?.gameType }) ?? "own";
  // A pot of chips is yours to see at a glance; a race's finish is its name's.
  const mine = kind === "bank" ? g?.race?.find((r) => r.you)?.n : undefined;
  return (
    <Card
      id={x.key}
      href={paths.gamePage(x.game.seasonId, x.key)}
      cover={show ? <ShowCover kind={kind} show={show} couchId={couchId} seats={seats} near={near} one={one} n={mine} /> : inPlace(kind)}
      corner={show ? onOf(show) : (g?.label ?? "")}
      name={name.replace(/ · (Episode|Week|Ep) \d+$/, "").replace(/'/g, "’")}
      place={place}
      line={line}
      race={g?.race ? <Race race={g.race} me={me} /> : null}
      due={dueOf(moves, [x.key], x.game.seasonId, wordsOf(show), false, now)}
      next={nextOf(show, now)}
      one={one}
    />
  );
}

const NO_RACE: RaceSeat[] | null = null;
/** A sport's: a season, a week, one game on a matchup, or every game you have on one. Its place and its line are its league's own words for it (sports/results.tsx), and none while a score in
 *  it is one you're saving. */
function SportGame({ x, hub, show, couchId, seats, one, me, now, moves, near }: Shared & { x: Exclude<YourItem, { kind: "show" }>; hub: Map<string, HubGame>; show: HomeShow | undefined }) {
  const res = useResults(x.league, null);
  const glances = useGlances(x.league, res, now);
  const games = x.kind === "matchup" ? x.games : [x.game];
  const g0 = games[0];
  const many = games.length > 1;
  const ids = games.map((g) => g.leagueId);
  const seen = res.seen.filter((s) => ids.includes(s.r.leagueId));
  const saved = new Set(seen.flatMap((s) => s.r.events).filter((e) => res.heldOf(e))).size;
  const said = ids.map((id) => glances.get(id)).filter((y) => y !== undefined);
  const r = seen[0]?.r;
  const glance = said[0];
  const call = /^(Right|Wrong|Won|Winning|Losing)/.exec(glance?.chip ?? "");
  const stand = saved
    ? { place: null, line: saved === 1 ? "You’re saving the score" : `You’re saving ${saved} scores` }
    : many
      ? { place: null, line: said.length ? matchupWords(said).replace(/^\d+ (games|picks?) · /, "").replace(/^./, (c) => c.toUpperCase()) : "" }
      : glance
        ? standOf({ life: r?.you.place || call ? "mid" : "before", chip: glance.chip, fact: glance.chip && (call || r?.you.place) ? glance.fact : glance.line, rank: call ? null : r?.you.rank, of: r?.players ?? 1 })
        : { place: null, line: "" };
  // Whose colours it's in: the one game's two, or the next of its games' (the last of them, once they've all begun).
  const event = seen.flatMap((s) => s.r.events).map((e) => res.byId.get(e)).filter((e) => !!e && e.sides.length === 2).sort((a, b) => Date.parse(a!.at ?? "") - Date.parse(b!.at ?? ""));
  const shown = event.find((e) => e!.at && Date.parse(e!.at) > now) ?? event.at(-1) ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the same two teams till it's another game
  const sides = useMemo(() => (shown ? [...shown.sides].sort((a, b) => Number(!!a.home) - Number(!!b.home)) : []), [shown?.id]);
  const kind = many ? "sp-pickem-team" : (hub.get(g0.leagueId)?.kind ?? gameKind({ name: g0.name ?? g0.what ?? "", sport: true }) ?? "sp-pickem-team");
  const at = x.kind === "matchup" ? x.at : x.next;
  const next = x.on ? "On now" : at && Date.parse(at) > now ? ((t) => `${dayWord(t, now).replace(/^./, (c) => c.toUpperCase())}, ${hourOf(t)}`)(Date.parse(at)) : null;
  const league = g0.season ?? leagueName(x.league);
  const race = many || saved ? NO_RACE : (r?.race ?? NO_RACE);
  // (Its league's words for it say how the picks went; beside a place, how far from whom comes first.)
  const line = stand.place && race && /^\d/.test(stand.place) ? (gapOf(race) ?? stand.line) : stand.line;
  return (
    <Card
      id={x.key}
      href={x.kind === "matchup" && many ? paths.matchup(x.league, x.event) : paths.gamePage(g0.seasonId, g0.leagueId)}
      cover={<SportCover kind={kind} league={x.league} sides={sides as SportCoverProps["sides"]} tonight={x.kind === "matchup"} couchId={couchId} seats={seats} near={near} one={one} />}
      corner={many || !g0.what || g0.what === league ? league : `${league} · ${g0.what}`}
      name={(many ? (g0.what ?? league) : (g0.name ?? g0.what ?? league)).replace(/'/g, "’")}
      place={many ? null : stand.place}
      line={line}
      race={race ? <Race race={race} me={me} /> : many ? <span className="flex h-full items-center"><span className="truncate text-body-small font-bold">{games.map((g) => g.name).join(" · ")}</span></span> : null}
      due={dueOf(moves, ids, g0.seasonId, wordsOf(show), true, now)}
      next={next}
      one={one}
    />
  );
}
