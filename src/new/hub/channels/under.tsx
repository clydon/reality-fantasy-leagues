"use client";

// The page under Channels' first view (docs/design-round/home-below.md), past each league's line (league-line.tsx): what's on this week and each of
// us (below.tsx), the couch's talk (talk.tsx), how I stand in each game of mine, a number when one surprises, and the one next thing while it's
// still filling up. All at once when its reads are in (ui/loaded.tsx): it starts under the fold. The hub's other pages have no list here: each is
// where somebody would look for it (the couch's name, a show's faces, your picture).
import { memo, startTransition, useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { gamesOf, oneGame, type Hub } from "@/lib/hub/channels";
import { hasNew, peopleOn } from "@/lib/hub/below";
import { useHubNumber, useSolo, type Couch, type CouchHub, type Home } from "../../data";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { PoolCard, poolShown } from "../../show/solo";
import { Loaded } from "../../ui/loaded";
import { SectionHead } from "../../ui/parts";
import { isDanger, PlaceChip } from "../../ui/place-chip";
import { NextUp } from "../next-thing";
import { sized } from "./parts";
import { People, Talked, Week } from "./below";
import { Life, type Asking } from "./talk";

export const Under = memo(function Under({ home, couch, hub, h, asking, asked = false }: { home: Home; couch: Couch | null; hub: CouchHub | undefined; h: Hub; asking: Asking; /** The page has the one next thing at its top (first-page.tsx), and no row over this. */ asked?: boolean }) {
  // Half of all there is to draw, out of sight, and on a first visit the couch's read is still to come: made once the first view's on screen.
  const [made, setMade] = useState(!!hub || !couch);
  const people = useMemo(() => peopleOn(h, couch), [h, couch]);
  useEffect(() => {
    if (made) return;
    let t: ReturnType<typeof setTimeout>;
    const f = requestAnimationFrame(() => (t = setTimeout(() => startTransition(() => setMade(true)))));
    return () => (cancelAnimationFrame(f), clearTimeout(t));
  }, [made]);
  if (!made) return <UnderLoading />;
  return (
    <Loaded fallback={<UnderLoading />}>
      {/* The first thing under the row shows its head at the screen's foot, where no league's line does: there's more below. */}
      <div className={h.leagues.length || asked ? "" : "[&>:first-child]:!mt-0 [&>:first-child]:!pt-2"}>
      <Week h={h} home={home} couch={couch} />
      {couch && <Life h={h} people={people.length ? <People people={people} h={h} home={home} couch={couch} asking={asking} /> : null} />}
      {!hasNew(people) && <Talked h={h} home={home} />}
      <Games h={h} hub={hub} />
      <BigNumber h={h} />
      {/* (Not to somebody here for one game of somebody else's: it asked who watches "Texans, 2026 season" with them.) */}
      {!asked && !oneGame(home, h.row) && <NextUp home={home} couch={couch} className="mx-4 mt-12" quiet />}
      {/* (Not to somebody here for a game a friend asked them to: a pool of strangers isn't what they came for.) */}
      {!couch && !oneGame(home, h.row) && <PlayOnYourOwn home={home} />}
      </div>
      <Foot />
    </Loaded>
  );
});

/** On no couch: each of your shows' public pool (two at most here, soonest first). */
function PlayOnYourOwn({ home }: { home: Home }) {
  const nav = useNav();
  const { data } = useSolo();
  if (!data) return <div aria-busy className="mx-4 mt-8 h-44 animate-pulse rounded-[4px] bg-card" />;
  const pools = data.seasons.filter((s) => poolShown(s.pool)).slice(0, 2);
  if (!pools.length) return null;
  return (
    <section className="mt-8" data-play-solo>
      <SectionHead title="Play on your own" aside="No couch needed" />
      <div className="px-4">
        {pools.map((s) => (
          <PoolCard key={s.seasonId} info={s.pool} art={home.shows.find((h) => h.seasonId === s.seasonId)?.show.artUrl ?? null} onOpen={() => nav.push(`${paths.show(s.seasonId, "games")}?page=pool`)} />
        ))}
      </div>
    </section>
  );
}

/** The page's foot, said quietly (the user, 2026-12-24: "a subtle small text footer ... so I can show people"): the front page, which answers anybody at
 *  its own address, signed in or not; what this is; what's kept about you; the terms. */
const Foot = () => (
  <footer data-foot className="mt-12 flex justify-center gap-2 text-detail text-muted-foreground">
    {/* A plain link: the front page is a file of its own (src/lib/server/front.ts), so a whole load. */}
    <a href={paths.welcome} className="nd-press flex min-h-11 items-center px-2.5">Game Your Show</a>
    <NavLink href={paths.about} className="nd-press flex min-h-11 items-center px-2.5">About</NavLink>
    <NavLink href={paths.privacy} className="nd-press flex min-h-11 items-center px-2.5">Privacy</NavLink>
    <NavLink href={paths.terms} className="nd-press flex min-h-11 items-center px-2.5">Terms</NavLink>
  </footer>
);

const UnderLoading = () => (
  <div aria-hidden className="animate-pulse px-4 pt-2 motion-reduce:animate-none">
    <div className="h-8 w-52 rounded-[3px] bg-foreground/10" />
    {[0, 1, 2].map((k) => (
      <div key={k} className="mt-5 flex gap-4">
        <div className="h-[63px] w-[42px] rounded-[3px] bg-foreground/10" />
        <div className="mt-3 h-6 flex-1 rounded-[3px] bg-foreground/10" />
      </div>
    ))}
  </div>
);

/** Each show I play on, and how I stand in each game there: my place, what's between me and the next, how far I moved with the last episode
 *  I've seen. The first view has one line for all of them. */
function Games({ h, hub }: { h: Hub; hub: CouchHub | undefined }) {
  const on = gamesOf(h, hub?.games ?? []);
  if (!on.length) return null;
  return (
    <section data-my-games className="px-4 pt-12">
      <h2 className="type-section ch-head">Your games</h2>
      {on.map(({ w, over, games, rest }) => (
        <div key={w.id} data-my-games-on={w.id} className="mt-4 flex items-start gap-4">
          <span className="mt-1 h-[63px] w-[42px] flex-none overflow-hidden rounded-[3px] bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
            {w.poster && <img src={sized(w.poster, 154)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />}
          </span>
          <div className="min-w-0 flex-1">
            <span className="block text-detail font-semibold text-foreground/80">{over ? `${w.full}, how it ended` : w.name}</span>
            {games.map((g) => (
              <NavLink key={g.leagueId} href={paths.gamePage(g.seasonId, g.leagueId)} data-my-game={g.leagueId} className="nd-press flex min-h-[56px] items-center gap-3 border-t border-border py-2 [span+&]:border-t-0">
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-row font-bold">{g.name}</b>
                  <span className="line-clamp-2 text-detail leading-snug text-muted-foreground">{(g.fact || g.line || "").replace(/ · /g, ", ")}</span>
                </span>
                {!!g.moved && !g.ended && <Moved by={g.moved} />}
                {g.chip && <PlaceChip form={g.chip} tone={g.won ? "good" : g.out || g.ended ? "muted" : isDanger(g.chip) ? "danger" : "ink"} />}
                {g.chip && <span className="sr-only">{g.chip}</span>}
              </NavLink>
            ))}
            {rest > 0 && (
              <NavLink href={paths.show(w.id, "games")} data-my-games-more className="nd-press flex min-h-11 items-center gap-1 border-t border-border text-body-small font-semibold text-muted-foreground">
                {rest} more here
                <ChevronRight className="size-4 flex-none" aria-hidden />
              </NavLink>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

/** How far my place moved: a caret and how many, up in green. */
const Moved = ({ by }: { by: number }) => (
  <span data-moved={by} className={`type-num flex flex-none items-center gap-1 text-detail ${by > 0 ? "text-good" : "text-muted-foreground"}`}>
    <svg viewBox="0 0 10 8" aria-hidden className={`size-2 ${by > 0 ? "" : "rotate-180"}`}>
      <path d="M5 0 10 8H0z" fill="currentColor" />
    </svg>
    <span className="sr-only">{by > 0 ? "up" : "down"} </span>
    {Math.abs(by)}
  </span>
);

/** One number, larger than anything else down here, with whose it is standing in it: only when one surprises (lib/hub/number.ts). A tap has
 *  everyone's. */
function BigNumber({ h }: { h: Hub }) {
  const nav = useNav();
  const x = useHubNumber().data?.number;
  const w = x && h.watches.find((y) => y.id === x.seasonId);
  if (!x || !w) return null;
  const photo = x.photo && (/^(https?:|\/)/.test(x.photo) ? sized(x.photo, 500) : `/${x.photo}`);
  return (
    <button type="button" data-number={x.key} aria-label={`${x.name}, ${w.name}: ${x.goes}, ${x.n}. ${x.why}`} onClick={() => nav.push(paths.stat(x.seasonId, x.key))} className="dark nd-press relative isolate mt-14 block h-[330px] w-full overflow-hidden text-left text-foreground">
      <span aria-hidden className="type-score ch-number absolute -left-1 top-3 -z-[2] text-foreground">
        {x.n}
      </span>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo, any host
        <img src={photo} alt="" loading="lazy" draggable={false} onError={(e) => (e.currentTarget.style.display = "none")} className="absolute bottom-0 right-0 -z-[1] h-[300px] w-[230px] object-cover object-[50%_12%] [mask-composite:intersect] [mask-image:linear-gradient(90deg,transparent,#000_34%),linear-gradient(0deg,transparent_4%,#000_40%,#000_80%,transparent)]" />
      )}
      <span className="absolute inset-x-0 bottom-0 block bg-[linear-gradient(0deg,rgba(8,10,16,.92)_30%,transparent)] px-4 pb-4 pt-20">
        <b className="ch-quote block max-w-[300px] text-balance">{x.name}</b>
        <span className="mt-1.5 flex items-center gap-1 text-body-small text-white/85">
          {x.goes}, {w.name}. {x.why}
          <ChevronRight className="size-4 flex-none" aria-hidden />
        </span>
      </span>
    </button>
  );
}
