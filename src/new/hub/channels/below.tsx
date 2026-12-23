"use client";

// Home below its first screen (docs/design-round/home-below.md): what's on this week, a + on whatever isn't mine yet, and what each of us is on.
// What they say is lib/hub/below.ts's. Two ways of it, for the user to pick from: `Week` with `People` under it, or `Shelf`.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Plus, Tv } from "lucide-react";
import { canAsk, type Hub, type Person, type Watch } from "@/lib/hub/channels";
import { farOf, hasNew, peopleOn, saysOf, weekOn, type Lately, type OnCard, type OnDay, type PersonOn } from "@/lib/hub/below";
import { hitOfListing } from "@/lib/game/tv-listings";
import { useListingsWeek, type Couch, type Home } from "../../data";
import { openCouchSheet } from "../../couch/couch-sheets";
import { seasonLabel } from "../../couch/where";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { usePushedPage } from "../../ui/page";
import { openWatching } from "../../watching/sheets";
import { Face, Faces, sized } from "./parts";
import { plainField } from "./stage";
import { AskPill, type Asking } from "./talk";

/** One of ours on my list: where I am in it is asked in the same breath. */
export function addSeason(home: Home, w: Watch) {
  const s = home.couchShows.find((x) => x.seasonId === w.id);
  if (!s) return;
  openWatching({
    kind: "where",
    target: {
      seasonId: w.id, label: seasonLabel(s), show: w.name, artUrl: s.show.artUrl, artPosition: "center", aired: w.out, episodeWord: w.word,
      status: s.status === "upcoming" || s.status === "completed" ? s.status : "airing", premiere: s.premiereDate, seen: 0, following: false, plays: false,
    },
  });
}

function Art({ src, name, id }: { src: string | null; name: string; id: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- a season's own poster, or its listing's, any host
    <img src={sized(src, 342)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
  ) : (
    <span className="type-caption grid size-full place-items-center px-2 text-center text-row leading-none text-white" style={{ background: plainField(id) }}>
      {name}
    </span>
  );
}

/** The + on what isn't mine: always the poster's same corner. */
const Add = ({ name, onClick, small }: { name: string; onClick: () => void; small?: boolean }) => (
  <button type="button" data-below-add={name} aria-label={`Add ${name}`} onClick={onClick} className={`nd-press absolute z-[1] grid size-12 place-items-center ${small ? "-bottom-3 -right-3" : "-bottom-1 -right-1"}`}>
    <span className={`grid place-items-center rounded-full bg-white text-[#0b0e15] shadow-[0_2px_10px_rgba(0,0,0,.55)] ${small ? "size-7" : "size-9"}`}>
      <Plus className={small ? "size-4" : "size-5"} strokeWidth={2.75} aria-hidden />
    </span>
  </button>
);

/** A poster with what's said of it under it. */
function Card({ id, name, art, href, tag, live, faces, add, lines }: { id: string; name: string; art: string | null; href: string | null; tag?: string | null; live?: boolean; faces?: Person[]; add?: (() => void) | null; lines: ReactNode }) {
  const poster = (
    <>
      <span className="block h-[189px] overflow-hidden rounded-[4px] bg-card">
        <Art src={art} name={name} id={id} />
      </span>
      {(live || tag) && (
        <span className={`type-caption absolute left-0 top-2 py-1 pl-2 pr-3.5 text-detail [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)] ${live ? "bg-live text-live-foreground" : "bg-[rgba(8,10,16,.86)] text-white"}`}>{live ? "On now" : tag}</span>
      )}
      {!!faces?.length && (
        <span className="absolute -bottom-2 left-1.5">
          <Faces who={faces} size={30} max={2} count={false} />
        </span>
      )}
    </>
  );
  return (
    <div data-below-card={name} className="w-[126px] flex-none snap-start">
      <span className="relative block">
        {href ? (
          <NavLink href={href} channel aria-label={name} className="nd-press relative block">
            {poster}
          </NavLink>
        ) : (
          <button type="button" aria-label={name} onClick={add ?? undefined} className="nd-press relative block w-full text-left">
            {poster}
          </button>
        )}
        {add && <Add name={name} onClick={add} />}
      </span>
      <span className="mt-3.5 block pr-1">
        <b className="line-clamp-3 text-row font-bold leading-tight">{name}</b>
        {lines}
      </span>
    </div>
  );
}

const Sub = ({ children }: { children: ReactNode }) => <span className="mt-1 block text-detail leading-snug text-muted-foreground">{children}</span>;

function OnTvCard({ c, home }: { c: OnCard; home: Home }) {
  const add = c.yours ? null : c.listing ? () => openWatching({ kind: "listing", hit: hitOfListing(c.listing!) }) : () => addSeason(home, c.w!);
  return <Card id={c.w?.id ?? c.key} name={c.name} art={c.art} href={c.w ? paths.show(c.w.id) : null} live={c.live} tag={c.starts ? "Starts" : null} faces={c.who} add={add} lines={<Sub>{c.line}</Sub>} />;
}

const useWeek = (h: Hub, home: Home) => {
  const listings = useListingsWeek().data?.listings;
  return useMemo(() => weekOn(h, home, listings ?? []), [h, home, listings]);
};

function Guide() {
  const page = usePushedPage("guide");
  return (
    <button type="button" data-way="guide" data-guide onClick={() => page.show()} className="nd-press -my-2 flex h-11 flex-none items-center gap-0.5 text-body-small font-bold">
      TV guide
      <ChevronRight className="size-4" aria-hidden />
    </button>
  );
}

/** The week in one row of posters: slid, its title is the day they're on; a day tapped goes there. */
function Days({ days, home, title }: { days: OnDay[]; home: Home; /** The day it stands at, and its way to the guide. */ title: (d: OnDay) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const d = days[Math.min(at, days.length - 1)];
  const firsts = () => [...(box.current?.querySelectorAll<HTMLElement>("[data-day-first]") ?? [])];
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    // The day of the first poster that's more than half in sight; at the row's end, the last.
    const x = el.scrollLeft + 80;
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    const k = end ? days.length - 1 : firsts().reduce((n, e, i) => (e.offsetLeft - 16 <= x ? i : n), 0);
    if (k !== at) setAt(k);
  };
  const go = (k: number) => {
    const el = firsts()[k];
    if (el) box.current?.scrollTo({ left: el.offsetLeft - 16, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  if (!d) return null;
  return (
    <>
      {title(d)}
      <div role="tablist" aria-label="This week" className="mt-3 flex gap-1 px-4">
        {days.map((x, k) => (
          <button key={x.offset} type="button" role="tab" aria-selected={k === at} data-below-day={x.offset} onClick={() => go(k)} className={`nd-press relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[3px] ${k === at ? "bg-foreground/[.14] text-foreground" : "text-muted-foreground"}`}>
            <span className="text-detail font-semibold leading-none">{x.offset ? x.short : "Today"}</span>
            <span className="type-num ch-ep leading-none">{x.date}</span>
          </button>
        ))}
      </div>
      <div ref={box} data-below-week onScroll={onScroll} className="relative mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none]">
        {days.map((x, i) =>
          x.cards.map((c, k) => (
            <span key={`${x.offset}|${c.key}`} data-day-first={k ? undefined : x.offset} className={`flex-none ${i && !k ? "ml-3 border-l border-border pl-5" : ""}`}>
              <OnTvCard c={c} home={home} />
            </span>
          ))
        )}
      </div>
    </>
  );
}

// ---------- way 1: the week, then each of us ----------

export function Week({ h, home }: { h: Hub; home: Home }) {
  const days = useWeek(h, home);
  if (!days.length) return null;
  return (
    <section data-below="week" className="pt-12">
      <Days
        days={days}
        home={home}
        title={(d) => (
          <div className="flex items-baseline justify-between px-4">
            <h2 aria-live="polite" className="type-section ch-head">{d.title}</h2>
            <Guide />
          </div>
        )}
      />
    </section>
  );
}

/** How many of a crowd have a row of their own. */
const FEW = 4;

/** Each of us, by what's most worth knowing: a show I haven't got has its + here, one we've both seen, Ask. */
export function People({ people, h, home, couch, asking }: { people: PersonOn[]; h: Hub; home: Home; couch: Couch; asking: Asking }) {
  const [all, setAll] = useState(false);
  const shown = all ? people : people.slice(0, FEW + (people.length === FEW + 1 ? 1 : 0));
  return (
    <div data-below="people" className="mb-6 mt-3">
      {shown.map((x) => (
        <PersonRow key={x.p.id} x={x} h={h} home={home} couch={couch} asking={asking} />
      ))}
      {people.length > shown.length && (
        <button type="button" data-below-all onClick={() => setAll(true)} className="nd-press flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left">
          <span className="grid w-12 flex-none place-items-center">
            <Faces who={people.slice(shown.length).map((x) => x.p)} size={26} max={2} count={false} />
          </span>
          <span className="flex-1 text-row font-semibold">{people.length - shown.length} more</span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
      {!hasNew(people) && <AskThem people={people} />}
    </div>
  );
}

/** Nobody shares a thing I haven't got: the one way to find out is to ask, and their own Home asks them. */
function AskThem({ people }: { people: PersonOn[] }) {
  const [asked, setAsked] = useState(false);
  return (
    <div data-below-ask className="mx-4 mt-3 flex min-h-[84px] items-center gap-3.5 rounded-[4px] bg-card px-4 py-3">
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold">What else do they watch?</b>
        <span className="mt-0.5 block text-detail leading-snug text-muted-foreground">{asked ? `${people.length > 1 ? "Their Homes ask them" : `${people[0].p.name}’s Home asks`} next time they’re on` : "They tap a few posters, and it’s here"}</span>
      </span>
      <button type="button" disabled={asked} onClick={() => setAsked(true)} className="nd-press flex h-11 flex-none items-center rounded-full bg-foreground/[.14] px-4 text-body-small font-bold">
        {asked ? "Asked" : people.length > 1 ? "Ask them" : `Ask ${people[0].p.name}`}
      </button>
    </div>
  );
}

function PersonRow({ x, h, home, couch, asking }: { x: PersonOn; h: Hub; home: Home; couch: Couch; asking: Asking }) {
  const { p, lately, all } = x;
  const { does, under } = saysOf(lately, h.now);
  const { w, n } = lately;
  const more = all.length - 1;
  return (
    <div data-below-person={p.id} className="flex min-h-[84px] items-center gap-3.5 px-4 py-2">
      <button type="button" onClick={() => openCouchSheet({ kind: "person", couchId: couch.id, userId: p.id })} className="nd-press flex min-w-0 flex-1 items-center gap-3.5 text-left">
        <Face p={p} size={48} ring="none" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-row leading-snug">
            <b className="font-bold">{p.name}</b> {does}
          </span>
          <span className="mt-0.5 block text-detail text-muted-foreground">
            {under}
            {more > 0 && <span className="text-foreground/80">{under ? ". " : ""}{more} more {more === 1 ? "show" : "shows"}</span>}
          </span>
        </span>
      </button>
      {!w.yours ? (
        <span className="relative mr-1 block h-[66px] w-11 flex-none">
          <NavLink href={paths.show(w.id)} channel aria-label={w.name} className="nd-press block size-full overflow-hidden rounded-[3px] bg-card">
            <Art src={w.poster} name={w.name} id={w.id} />
          </NavLink>
          <Add small name={w.name} onClick={() => addSeason(home, w)} />
        </span>
      ) : canAsk(p, w, n) ? (
        <AskPill a={{ p, w, n }} short asking={asking} className="nd-press flex h-11 flex-none items-center rounded-full bg-foreground/10 px-4 text-body-small font-bold" />
      ) : null}
    </div>
  );
}

// ---------- way 2: one shelf, whose it is changed by a tap ----------

/** The row of us, and TV: whoever's lit has their shows on the shelf. It opens on whoever has the freshest thing I haven't got, else on tonight's TV. */
export function Shelf({ h, home, couch }: { h: Hub; home: Home; couch: Couch | null }) {
  const days = useWeek(h, home);
  const people = useMemo(() => peopleOn(h, couch), [h, couch]);
  const first = hasNew(people) ? (people.find((x) => x.all.some((y) => !y.w.yours))?.p.id ?? "tv") : "tv";
  const [picked, setPicked] = useState<string | null>(null);
  const on = picked ?? first;
  const x = people.find((y) => y.p.id === on);
  const tiles = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    shelf.current?.scrollTo({ left: 0 });
  }, [on]);
  if (!days.length && !people.length) return null;
  const tile = (id: string, name: string, face: ReactNode, news: boolean) => (
    <button key={id} type="button" role="tab" aria-selected={on === id} data-shelf-of={name} onClick={() => setPicked(id)} className="nd-press relative flex w-[66px] flex-none flex-col items-center gap-1.5 pt-1">
      <span className={`relative grid size-14 place-items-center rounded-full transition-shadow ${on === id ? "shadow-[0_0_0_3px_var(--background),0_0_0_5.5px_var(--foreground)]" : ""}`}>
        {face}
        {news && on !== id && <i aria-hidden className="absolute right-0 top-0 size-3.5 rounded-full border-[2.5px] border-background bg-good" />}
      </span>
      <span className={`mt-1 w-full truncate text-center text-detail ${on === id ? "font-bold" : "font-semibold text-muted-foreground"}`}>{name}</span>
    </button>
  );
  const says = x && saysOf(x.lately, h.now);
  return (
    <section data-below="shelf" className="pt-12">
      <div ref={tiles} role="tablist" aria-label="Whose shows" className="flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {tile("tv", "On TV", <span className="grid size-14 place-items-center rounded-full bg-secondary"><Tv className="size-6" aria-hidden /></span>, false)}
        {people.map((y) => tile(y.p.id, y.p.name, <Face p={y.p} size={56} ring="none" />, y.all.some((z) => !z.w.yours && z.at != null)))}
      </div>
      <div className="mt-5">
        {x && says ? (
          <>
            <button type="button" onClick={() => couch && openCouchSheet({ kind: "person", couchId: couch.id, userId: x.p.id })} className="nd-press block w-full px-4 text-left">
              <h2 className="type-section ch-head">{x.p.name}</h2>
              <span className="mt-1 block text-row">
                {does(says.does)}
                <span className="text-muted-foreground">. {says.under}</span>
              </span>
            </button>
            <div ref={shelf} className="mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none]">
              {x.all.map((y) => (
                <TheirCard key={y.w.id} y={y} home={home} />
              ))}
            </div>
          </>
        ) : (
          <Days
            days={days}
            home={home}
            title={(d) => (
              <div className="flex items-baseline justify-between px-4">
                <h2 className="type-section ch-head">{d.title}</h2>
                <Guide />
              </div>
            )}
          />
        )}
      </div>
    </section>
  );
}
const does = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TheirCard = ({ y, home }: { y: Lately; home: Home }) => (
  <Card id={y.w.id} name={y.w.name} art={y.w.poster} href={paths.show(y.w.id)} add={y.w.yours ? null : () => addSeason(home, y.w)} lines={<Sub>{farOf(y)}{y.w.yours ? `, you’re ${y.w.mine === y.n ? "level" : y.w.mine! > y.n ? `${y.w.mine! - y.n} ahead` : `${y.n - y.w.mine!} behind`}` : ""}</Sub>} />
);
