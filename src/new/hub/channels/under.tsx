"use client";

// The page under Channels' first view (docs/design-round/hub-channels.md), past each league's line (league-line.tsx): how I stand in each game of
// mine, where everyone is on everything, the couch's life (talk.tsx), the one next thing while it's still filling up, and the hub's other pages, each with what's in it now. All at once when its reads are in (ui/loaded.tsx): it starts under the fold.
import { memo, startTransition, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { gamesOf, isShow, type Hub } from "@/lib/hub/channels";
import { peopleOn } from "@/lib/hub/below";
import { dayOf } from "../../clock";
import { useHubNumber, type Couch, type CouchHub, type Home } from "../../data";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { useStatsPage } from "../../show/stats";
import { Loaded } from "../../ui/loaded";
import { usePushedPage } from "../../ui/page";
import { openWatching } from "../../watching/sheets";
import { PlaceChip } from "../../ui/place-chip";
import { NextUp } from "../next-thing";
import { isDanger } from "../plate-rows";
import { PlayOnYourOwn } from "../solo-hub";
import { sized } from "./parts";
import { Season } from "./sheets";
import { People, Shelf, Week } from "./below";
import { Life, type Asking } from "./talk";

export const Under = memo(function Under({ home, couch, hub, h, onWho, asking }: { home: Home; couch: Couch | null; hub: CouchHub | undefined; h: Hub; onWho: (id: string) => void; asking: Asking }) {
  // Half of all there is to draw, out of sight, and on a first visit the couch's read is still to come: made once the first view's on screen.
  const [made, setMade] = useState(!!hub || !couch);
  const way = useSearchParams().get("below");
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
      <div className={h.leagues.length ? "" : "[&>:first-child]:!mt-0 [&>:first-child]:!pt-2"}>
      {way === "1" && <Week h={h} home={home} />}
      {way === "2" && <Shelf h={h} home={home} couch={couch} />}
      {way && couch && <Life h={h} asking={asking} people={way === "1" && people.length ? <People people={people} h={h} home={home} couch={couch} asking={asking} /> : null} />}
      <Games h={h} hub={hub} />
      {!way && <Everyone h={h} onWho={onWho} />}
      {!way && couch && <Life h={h} asking={asking} />}
      <BigNumber h={h} />
      <NextUp home={home} couch={couch} className="mx-4 mt-12" />
      {!couch && <PlayOnYourOwn home={home} />}
      {!way && <More home={home} hub={hub} h={h} />}
      </div>
    </Loaded>
  );
});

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

/** Every show with somebody on it, its season as a line and us along it. Not for one show, nor for someone on their own: it's said above. */
function Everyone({ h, onWho }: { h: Hub; onWho: (id: string) => void }) {
  const rows = h.row.flatMap((c) => (isShow(c) ? [c.w] : [])).filter((w) => w.out > 0 && w.who.length > 0);
  if (!h.friends.length || rows.length < 2) return null;
  return (
    <section data-everyone className="px-4 pt-12">
      <h2 className="type-section ch-head">Where everyone is</h2>
      <div className="mt-2">
        {rows.map((w) => (
          <button key={w.id} type="button" data-show-row={w.id} onClick={() => onWho(w.id)} className="nd-press flex min-h-[84px] w-full items-center gap-4 text-left">
            <span className={`h-[63px] w-[42px] flex-none overflow-hidden rounded-[3px] bg-card ${w.yours ? "" : "opacity-60"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
              {w.poster && <img src={sized(w.poster, 154)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-detail font-semibold text-foreground/80">{w.name}</span>
              <Season w={w} size={26} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** One number, larger than anything else down here, with whose it is standing in it: only when one surprises (lib/hub/number.ts). A tap has
 *  everyone's. */
function BigNumber({ h }: { h: Hub }) {
  const stats = useStatsPage();
  const x = useHubNumber().data?.number;
  const w = x && h.watches.find((y) => y.id === x.seasonId);
  if (!x || !w) return null;
  const photo = x.photo && (/^(https?:|\/)/.test(x.photo) ? sized(x.photo, 500) : `/${x.photo}`);
  return (
    <button type="button" data-number={x.key} aria-label={`${x.name}, ${w.name}: ${x.goes}, ${x.n}. ${x.why}`} onClick={() => stats.openAt(x.key, x.seasonId)} className="dark nd-press relative isolate mt-14 block h-[330px] w-full overflow-hidden text-left text-foreground">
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

// ---------- the rest of the hub ----------

function Way({ k, title, line, onClick, guide }: { k: string; title: string; line: ReactNode; onClick: () => void; guide?: boolean }) {
  return (
    <button type="button" data-way={k} data-guide={guide || undefined} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-4 border-t border-border text-left first:border-t-0">
      <b className="type-caption ch-more flex-none">{title}</b>
      <span className="min-w-0 flex-1 text-right text-body-small leading-snug text-muted-foreground">{line}</span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
function PageWay({ k, title, line }: { k: string; title: string; line: string }) {
  const page = usePushedPage(k);
  return <Way k={k} title={title} line={line} guide={k === "guide"} onClick={() => page.show()} />;
}

/** Each of the hub's own pages with what's in it now, once it has something. Games has its place at the top of the page. */
function More({ home, hub, h }: { home: Home; hub: CouchHub | undefined; h: Hub }) {
  const nav = useNav();
  const r = hub?.rankings;
  const top = r ? (r.year ?? r.all)[0] : null;
  const t = hub?.trophies;
  const week = h.watches.filter((w) => w.next?.at != null && w.next.at > h.now && w.next.at < h.now + 7 * 86_400_000).sort((a, b) => a.next!.at! - b.next!.at!).slice(0, 2);
  const started = home.shows.filter((s) => s.following && s.seenThrough !== 0).length;
  return (
    <section data-more-couch className="px-4 pt-12">
      <h2 className="type-section ch-head">More</h2>
      <div className="mt-2">
        <PageWay k="guide" title="TV guide" line={week.length ? week.map((w) => `${w.name} ${dayOf(w.next!.at!)}`).join(", ") : "The week, on every channel"} />
        <Way k="add" title="Add a show" line="Or a team" onClick={() => openWatching({ kind: "add" })} />
        <Way k="yours" title="Your shows" line="Take one off, or hide it" onClick={() => nav.push(`${paths.settings}?page=yours`)} />
        {r && <PageWay k="rankings" title="Couch points" line={top?.total ? `${top.userId === h.you.id ? "You lead" : `${top.name} leads`} with ${top.total}` : "Who joins in most"} />}
        {started > 0 && <PageWay k="previously" title="Previously on" line="The story, up to where you are" />}
        <PageWay k="numbers" title="By the numbers" line="Who leads every stat" />
        {t && <PageWay k="trophies" title="Trophies" line={`${t.titles} ${t.titles === 1 ? "title" : "titles"}`} />}
      </div>
    </section>
  );
}
