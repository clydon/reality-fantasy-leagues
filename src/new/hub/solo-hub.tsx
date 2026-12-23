"use client";

import { useSolo, type Home, type SoloSeason } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { SectionHead } from "../ui/parts";
import { PoolCard, poolShown } from "../show/solo";
import { NextUp } from "./next-thing";
import { Foot, nextShow, StatusLine, UpNext, YourShows } from "./sections";
import { OnTvRow } from "./guide";
import { ScoresStrip } from "./scores-strip";

// The solo hub (docs/PLAN-new-design.md step 9 part 3; docs/PLAN-front-door.md part 2): someone on no couch. What's due and Up next when
// something is, the one next thing (next-thing.tsx: what they watch, who with, a first game), the guide, their shows, and a season's public
// pool, which needs no couch. It used to sell the app to somebody already in it: that's gone.

export function SoloHub({ home }: { home: Home }) {
  const due = home.moves.length > 0 || home.shows.some((s) => s.results?.reveal || s.results?.final);
  const up = nextShow(home);
  return (
    <div data-solo-hub>
      {/* The design round's step 7: the next thing (the status line folded into it), then On TV. */}
      {up && (due || up.upNext) ? <UpNext home={home} show={up} couch={null} /> : due && <StatusLine home={home} />}
      <NextUp home={home} couch={null} />
      {home.shows.length > 0 && <OnTvRow home={home} couch={null} />}
      {/* Your teams' games and the games you play, under the guide bar (docs/PLAN-sports-couch.md A1). */}
      {home.sports !== false && <ScoresStrip home={home} couch={null} />}
      {home.shows.length > 0 && <YourShows home={home} hub={undefined} />}
      <PlayOnYourOwn home={home} />
      <Foot />
    </div>
  );
}

/** Each of your shows' public pool (two at most here, soonest first). */
export function PlayOnYourOwn({ home }: { home: Home }) {
  const nav = useNav();
  const { data } = useSolo();
  if (!data) return <div aria-busy className="mx-4 mt-8 h-44 animate-pulse rounded-[4px] bg-card" />;
  const pools = data.seasons.filter((s) => poolShown(s.pool)).slice(0, 2);
  if (!pools.length) return null;
  const art = (s: SoloSeason) => home.shows.find((h) => h.seasonId === s.seasonId)?.show.artUrl ?? null;
  return (
    <section className="mt-8" data-play-solo>
      <SectionHead title="Play on your own" aside="No couch needed" />
      <div className="px-4">
        {pools.map((s) => (
          <PoolCard key={s.seasonId} info={s.pool} art={art(s)} onOpen={() => nav.push(`${paths.show(s.seasonId, "games")}?page=pool`)} />
        ))}
      </div>
    </section>
  );
}
