"use client";

// The top of Games: playing live, for somebody signed in (the user, 2026-12-28: "We just need a how many people are playing (and it links to the homepage), then scrolling tiles to open lobbies"). One line, whose right is how many
// real people are playing this minute (lib/server/playing-now.ts) and the way to the lobbies' own front page, where any other's joined, a private one's made and a friend's code goes in; and under it the open lobbies in a row that
// scrolls sideways, each tile the door to its own (lib/play-live-top.ts has their order). Nothing in it is yellow: a game that needs them, further down, is what is.
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { tileArt } from "@/lib/game/adding";
import { howMany, lobbyPaths, nameSaid, others } from "@/lib/lobbies";
import { hourSaid, topTiles, type Follows, type MineTile, type OpenTile, type TopTile } from "@/lib/play-live-top";
import { Versus } from "@/lib/team-look/view";
import { useYourTeams, type Home } from "../data";
import { dotsOf } from "../lobbies/dots";
import { Dots } from "../lobbies/row";
import { NavLink } from "../nav";
import { useRejoin } from "../sports/rejoin";
import { FitLine } from "../ui/fit-line";
import { RejoinGame, useBacks } from "../ui/rejoin";
import { ShowArt } from "../ui/show-bar";

const ask = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`It didn’t answer (${r.status})`);
  return (await r.json()) as T;
};
/** A minute: the server keeps its own answer about as long. */
const FRESH = 60_000;
const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

/** Asked as the page opens and each half minute while it's looked at. With nobody but them it's the same door by its own name; nothing's said till it's known which. */
function PlayingNow() {
  const { data, isPending } = useQuery({ queryKey: ["lobbies", "playing"], queryFn: () => ask<{ n: number }>("/api/lobbies/playing"), refetchInterval: 30_000, staleTime: 10_000, gcTime: 30_000, retry: false });
  const n = data?.n ?? 0;
  return (
    // (The front page is a file of its own: a whole load.)
    <a data-all-lobbies data-playing-now={n} href={lobbyPaths.front} aria-label={n ? `${n} playing now. All lobbies` : "All lobbies"} className={`nd-press flex h-11 items-center gap-1.5 whitespace-nowrap px-3 text-body-small font-bold ${FOCUS}`}>
      {!isPending && (
        <>
          {n > 0 && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
          {n > 0 ? `${n.toLocaleString("en-US")} playing now` : "All lobbies"}
          <ChevronRight className="-ml-0.5 size-4" strokeWidth={2.75} aria-hidden />
        </>
      )}
    </a>
  );
}

export function PlayLive({ home }: { home: Home }) {
  const wall = useQuery({ queryKey: ["lobbies", "wall"], queryFn: () => ask<{ tiles: OpenTile[] }>("/api/lobbies/wall"), staleTime: FRESH, retry: 1 });
  const mine = useQuery({ queryKey: ["lobbies", "mine"], queryFn: () => ask<{ lobbies: MineTile[] }>("/api/lobbies?mine=1"), staleTime: FRESH, retry: 1 });
  // (Somebody who follows none of it isn't asked for.)
  const sporty = home.sports !== false;
  const teams = useYourTeams(sporty);
  const tiles = useMemo(() => {
    const follows: Follows = {
      seasons: new Set(home.shows.filter((s) => s.following || s.games.length).map((s) => s.seasonId)),
      teams: new Set((teams.data?.teams ?? []).map((t) => `${t.league}|${t.id}`)),
      leagues: new Set([...(teams.data?.leagues ?? []), ...home.shows.flatMap((s) => (s.sportsLeague && s.games.length ? [s.sportsLeague] : []))]),
    };
    return topTiles(wall.data?.tiles ?? [], mine.data?.lobbies ?? [], follows);
  }, [wall.data, mine.data, teams.data, home.shows]);
  // All of them together, so no tile changes places under a thumb.
  const waiting = wall.isPending || mine.isPending || (sporty && teams.isPending);
  return (
    <section data-play-live aria-labelledby="play-live" className="mb-6">
      <div className="flex items-center justify-between pl-4 pr-1">
        <h2 id="play-live" className="type-section leading-none">Play live</h2>
        <PlayingNow />
      </div>
      {(waiting || tiles.length > 0) && (
        <div data-open-lobbies aria-busy={waiting || undefined} className="flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {waiting ? [0, 1, 2].map((i) => <span key={i} className={`${TILE} animate-pulse bg-card motion-reduce:animate-none`} />) : tiles.map((t) => <Tile key={t.key} t={t} />)}
        </div>
      )}
    </section>
  );
}

const TILE = "h-[230px] w-[150px] flex-none snap-start rounded-[4px]";
/** Its picture, with when it's on where that's now or tonight; the game; what it's on; and what a tap does, with how many. */
function Tile({ t }: { t: TopTile }) {
  const { lobby, match: m, season: s } = t;
  const n = howMany(lobby);
  const plate = t.when === "live" ? "Live" : t.when === "tonight" ? (t.at ? hourSaid(t.at) : "Tonight") : null;
  return (
    <NavLink data-lobby={lobby.kind} data-on={t.on} href={t.href} className={`nd-press relative flex flex-col overflow-hidden bg-[#1b2233] text-left ${TILE} ${FOCUS}`}>
      <span className="relative block w-full flex-none">
        <span className="relative block h-[92px] overflow-hidden">
          {m ? <Versus g={{ league: m.league, away: m.away, home: m.home }} w={150} h={92} letters={30} mark={28} lay="corners" pad={9} className="!size-full" /> : <ShowArt seasonId={`lobby-${s!.id}`} artUrl={tileArt({ wide: s!.backdropUrl, poster: s!.artUrl })} name={s!.name} bare className="absolute inset-0 size-full" position="50% 30%" />}
        </span>
        {/* (A show's name runs right across its picture, so when it's on goes under that and never over it; two teams' letters keep to their corners.) */}
        {plate && (
          <span data-plate={t.when} className={`flex items-center gap-1.5 text-detail font-extrabold leading-none ${m ? "absolute right-0 top-1.5 py-1 pl-3.5 pr-2 [clip-path:polygon(7px_0,100%_0,100%_100%,0_100%)]" : "h-5 px-2"} ${t.when === "live" ? "bg-live text-live-foreground" : "bg-[rgba(8,10,16,.86)] text-white"}`}>
            {t.when === "live" && <i aria-hidden className="size-[7px] rounded-full bg-current" />}
            {plate}
          </span>
        )}
      </span>
      <span className="block min-w-0 flex-1 px-2 pt-2">
        <b className="block">
          <FitLine sizes={[18, 17, 16, 15, 14]} leading={1} className="type-title !leading-none" style={{ wordSpacing: ".08em", letterSpacing: 0 }}>
            {nameSaid(lobby)}
          </FitLine>
        </b>
        <span className="mt-1 block text-balance text-detail font-medium leading-[1.2] text-foreground/80">
          {t.on}
          {t.ep && <>, <span className="whitespace-nowrap">{t.ep}</span></>}
        </span>
      </span>
      <span data-join={n || undefined} className="relative mx-1.5 mb-1.5 flex h-[42px] flex-none items-center justify-center rounded-[3px] bg-[#33405f] text-body-small font-bold leading-none">
        {lobby.yours ? (
          "You’re in"
        ) : lobby.watch ? (
          n ? `${n.toLocaleString("en-US")} watching` : "Watch"
        ) : (
          <span className="flex items-baseline gap-1">
            Join
            <b className="type-num leading-none" style={{ fontSize: n > 99 ? 19 : 22 }}>{n.toLocaleString("en-US")}</b>
            {others(n)}
          </span>
        )}
        <Dots n={dotsOf(lobby)} />
      </span>
    </NavLink>
  );
}

/** The one you were just in, before anything else on the page. */
export function RejoinHere() {
  const all = useBacks();
  const rejoin = useRejoin();
  return all.length ? (
    <div className="mx-4 mb-4 mt-1 grid gap-1.5">
      {all.map((b, i) => (
        <RejoinGame key={b.id} b={b} quiet={i > 0} onClick={() => rejoin(b)} />
      ))}
    </div>
  ) : null;
}
