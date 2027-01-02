"use client";

// Home below its first screen (docs/design-round/home-below.md): what's on this week, a day at a time, with Add on whatever isn't mine yet, and each
// of us with the best thing they're on. It's the TV guide too: a day's row ends in the rest of that day, one plain list. What they say is
// lib/hub/below.ts's.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight } from "lucide-react";
import { farOf, hasNew, isLeague, saysOf, toAdd, weekOn, whoSays, type Lately, type OnCard, type OnDay, type OnLeague, type PersonOn } from "@/lib/hub/below";
import { awardNight, canAsk, type Hub, type Person, type Watch } from "@/lib/hub/channels";
import { hitOfListing, type WeekListing } from "@/lib/game/tv-listings";
import { hourOf } from "../../clock";
import { guide, useCouchTeams, useLeagueNames, useListingsWeek, useOnNow, useSetGuideHidden, useWatchAsk, type Couch, type Home } from "../../data";
import { TeamsFollowed } from "../../couch/person-sheet";
import { followedHere, personSheet, personShows, seasonLabel } from "../../couch/where";
import { openPlan } from "../../couch/watch-plans";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { failWords } from "../../ui/busy";
import { useShown } from "../../ui/loaded";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { WhenStrip } from "../../ui/when-strip";
import { openWatching } from "../../watching/sheets";
import { ListingsCredit } from "../../watching/search";
import { hides } from "../guide-shows";
import { Face, Faces, sized } from "./parts";
import { plainField } from "../../ui/plain-field";
import { AskPill, type Asking } from "./talk";

const PILL = "nd-press flex h-11 flex-none items-center rounded-full bg-foreground/10 px-4 text-body-small font-bold";

/** One of ours on my list: where I am in it is asked in the same breath. */
function addSeason(home: Home, w: Watch) {
  const s = home.couchShows.find((x) => x.seasonId === w.id);
  if (!s) return;
  openWatching({
    kind: "where",
    target: {
      seasonId: w.id, label: seasonLabel(s), show: w.name, artUrl: s.show.artUrl, artPosition: "center", wideUrl: s.show.backdropUrl, aired: w.out, total: s.episodeCount, next: s.upNext && !s.upNext.live ? { number: s.upNext.number, airAt: s.upNext.airAt } : null, lastAt: s.latestAt, episodeWord: w.word,
      status: s.status === "upcoming" || s.status === "completed" ? s.status : "airing", premiere: s.premiereDate, seen: 0, following: false, plays: false,
    },
  });
}
/** How to add what's on a card; null where that isn't what there is to do with it. */
const adding = (c: OnCard, home: Home): (() => void) | null => (!toAdd(c) ? null : c.listing ? () => openWatching({ kind: "listing", hit: hitOfListing(c.listing!) }) : c.w ? () => addSeason(home, c.w!) : null);

function Art({ src, name, id }: { src: string | null; name: string; id: string }) {
  const [broken, setBroken] = useState(false);
  return src && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element -- a season's own poster, or its listing's, any host
    <img src={sized(src, 342)} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} className="size-full object-cover" />
  ) : (
    <span className="type-caption grid size-full place-items-center px-2 text-center text-row leading-none text-white" style={{ background: plainField(id) }}>
      {name}
    </span>
  );
}

/** What's done with one, under its picture and never on it: a quiet bar the picture stands on, the same place on every card. (`--bar`: taller beside a card with a strip between the two,
 *  so that they all end together and the names are in a line.) */
const BAR = "flex h-[var(--bar,44px)] w-full items-center justify-center rounded-b-[4px] text-body-small font-bold";

/** A poster on its bar, with what's said of it under them. `bar`: Add's, where there's something to add; else what stands in its place. */
function Card({ id, name, art, href, tag, live, faces, said, add, bar, level, children }: { /** Another in its day has a strip under its picture. */ level?: boolean; bar: ReactNode; /** For whoever hears it: its state and who's on it. */ said?: string; id: string; name: string; art: string | null; href: string | null; tag?: string | null; live?: boolean; faces?: Person[]; add?: (() => void) | null; children: ReactNode }) {
  const poster = (
    <>
      <span className="relative block h-[189px] overflow-hidden rounded-t-[4px] bg-card">
        <Art src={art} name={name} id={id} />
        {!!faces?.length && (
          <span className="absolute bottom-1.5 left-1.5">
            <Faces who={faces} size={30} max={2} count={false} />
          </span>
        )}
      </span>
      {(live || tag) && <WhenStrip live={live}>{live ? "On now" : tag}</WhenStrip>}
    </>
  );
  return (
    <div data-below-card={name} className={`w-[126px] flex-none snap-start ${level && !live && !tag ? "[--bar:64px]" : ""}`}>
      <span className="block">
        {href ? (
          <NavLink href={href} channel aria-label={[name, live ? "on now" : tag && "a season starts", said].filter(Boolean).join(", ")} className="nd-press relative block">
            {poster}
          </NavLink>
        ) : (
          // Nowhere to go yet: the picture is Add's too, and a screen reader hears it once.
          <button type="button" tabIndex={-1} aria-hidden onClick={add ?? undefined} className="nd-press relative block w-full text-left">
            {poster}
          </button>
        )}
        {add && (
          <button type="button" data-below-add={name} aria-label={`Add ${name}`} onClick={add} className={`nd-press bg-foreground/[.13] ${BAR}`}>
            Add
          </button>
        )}
        {!add && bar}
      </span>
      <span className="mt-2.5 block pr-1">
        <b className="block text-row font-bold leading-tight [overflow-wrap:anywhere]">{name}</b>
        {children}
      </span>
    </div>
  );
}

/** Nothing to do with it here: said, not a button. */
const BarNote = ({ children }: { children: ReactNode }) => <span className={`${BAR} bg-foreground/[.05] font-semibold text-muted-foreground`}>{children}</span>;

const Sub = ({ children }: { children: ReactNode }) => <span className="mt-1 block text-detail leading-snug text-muted-foreground">{children}</span>;

// ---------- the week ----------

/** Who follows which team here, for a league's line; nothing's asked for somebody with no sport of theirs. */
function useTeamsHere(h: Hub, home: Home, couch: Couch | null) {
  const follows = useCouchTeams(h.sports && couch ? couch.id : null).data;
  return useMemo(() => {
    if (!h.sports) return [];
    if (couch) return follows ? followedHere(home, couch, follows) : [];
    return h.sports.teams.map((t) => ({ league: t.league, id: t.id, followers: [{ id: h.you.id, name: h.you.name }] }));
  }, [h.sports, h.you, home, couch, follows]);
}

/** Whether one of its posters has a strip under it ("On now", "Starts"). */
const stripped = (d: OnDay) => d.cards.some((c) => c.live || c.starts);
/** Counted where there's more of the day than its posters; with none of those, it's whatever's on. */
const seeAll = (d: OnDay) => (d.cards.length && d.list.length > d.cards.length ? `See all ${d.list.length}` : "See all");
const dayName = (d: OnDay) => (d.offset < 2 ? d.title.toLowerCase() : d.title);

/** The week in one row of posters: slid, its title is the day they're on; a day tapped goes there; and a day's row ends in the rest of it. */
export function Week({ h, home, couch }: { h: Hub; home: Home; couch: Couch | null }) {
  const week = useListingsWeek();
  const listings = week.data?.listings;
  const trending = week.data?.trending;
  const teams = useTeamsHere(h, home, couch);
  const days = useMemo(() => weekOn(h, home, couch, listings ?? [], teams, trending), [h, home, couch, listings, teams, trending]);
  const top = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // The day it's on, by how far off it is: which days there are changes as the listings land.
  const [day, setDay] = useState(0);
  const at = Math.max(0, days.findIndex((x) => x.offset === day));
  const setAt = (k: number) => days[k] && setDay(days[k].offset);
  const [open, setOpen] = useState<number | null>(null);
  const firsts = () => [...(box.current?.querySelectorAll<HTMLElement>("[data-guide-day]") ?? [])];
  // A day tapped is the day it says, wherever its row could stop (the last few stand side by side at its end), till a finger moves it on.
  const tapped = useRef(false);
  const byHand = () => (tapped.current = false);
  const onScroll = () => {
    const el = box.current;
    if (!el || tapped.current) return;
    // The day of the first poster that's more than half in sight; at the row's end, the last.
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    const k = end ? days.length - 1 : firsts().reduce((n, e, i) => (e.offsetLeft - 16 <= el.scrollLeft + 80 ? i : n), 0);
    if (k !== at) setAt(k);
  };
  const go = useCallback((offset: number, still = false) => {
    const el = box.current?.querySelector<HTMLElement>(`[data-guide-day="${offset}"]`);
    if (!el) return;
    tapped.current = true;
    setDay(offset);
    // (Its first card, where the row stops of itself: the day's name before it is for whoever's sliding there.)
    const first = el.querySelector<HTMLElement>(".snap-start") ?? el;
    box.current?.scrollTo({ left: el.previousElementSibling ? first.offsetLeft - 16 : 0, behavior: still || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  /** Picked by keyboard or by ear, the day's own first thing is next. */
  const into = (offset: number) => box.current?.querySelector<HTMLElement>(`[data-guide-day="${offset}"] a, [data-guide-day="${offset}"] button:not([aria-hidden])`)?.focus({ preventScroll: true });
  // The TV guide's old address (?page=guide&day=2) is here, at that day.
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get("page") === "guide" ? Number(params.get("day") ?? 0) || 0 : null;
  const aim = useRef<number | null>(null);
  const ready = days.length > 0 && !week.isPending;
  const shown = useShown();
  useEffect(() => {
    if (asked != null) {
      // The address is Home's own first: changing it puts the page back at its top.
      aim.current = asked;
      return router.replace(paths.home, { scroll: false });
    }
    // (Made out of sight till everything under the first screen is in, ui/loaded.tsx: there's nowhere to go to before that. Then it stays put till
    // the page has stood there a moment.)
    if (aim.current == null || !ready || !shown) return;
    let f = 0;
    let stood = 0;
    const there = () => {
      const el = top.current;
      if (el) {
        if (!stood) go(aim.current!, true);
        if (Math.abs(el.getBoundingClientRect().top) > 40) el.scrollIntoView({ block: "start" });
        if (++stood > 20) return void (aim.current = null);
      }
      f = requestAnimationFrame(there);
    };
    f = requestAnimationFrame(there);
    return () => cancelAnimationFrame(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it's asked for
  }, [asked, ready, shown]);
  const d = days[at];
  // (Whole from the first: posters put in before the ones it stands on would carry the row along with them.)
  if (!d || week.isPending) return null;
  return (
    <section ref={top} data-below="week" data-guide aria-label="What’s on this week" className="scroll-mt-2 pt-12">
      <div className="flex items-baseline justify-between gap-3 px-4">
        <h2 className="type-section ch-head">{d.title}</h2>
        {(d.list.length > d.cards.length || d.more.length > 0) && <button type="button" data-week-all aria-label={`${seeAll(d)}, ${dayName(d)}`} onClick={() => setOpen(d.offset)} className="nd-press -my-2 flex h-11 flex-none items-center gap-0.5 text-body-small font-bold">
          {seeAll(d)}
          <ChevronRight className="size-4" aria-hidden />
        </button>}
      </div>
      <div role="group" aria-label="This week" className="mt-3 flex gap-1 px-4 max-[359px]:gap-0 max-[359px]:px-2">
        {days.map((x, k) => (
          <button key={x.offset} type="button" aria-pressed={k === at} aria-label={`${x.title}, ${x.full}`} data-below-day={x.offset} onClick={(e) => (go(x.offset), !e.detail && into(x.offset))} className={`nd-press relative flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[3px] ${k === at ? "bg-foreground/[.14] text-foreground" : "text-muted-foreground"}`}>
            <span className="text-detail font-semibold leading-none">{x.offset ? x.short : "Today"}</span>
            <span className="type-num ch-ep leading-none">{x.date}</span>
          </button>
        ))}
      </div>
      <div ref={box} data-below-week data-guide-reel onScroll={onScroll} onTouchStart={byHand} onWheel={byHand} onPointerDown={byHand} onKeyDown={byHand} className="relative mt-4 flex snap-x scroll-pl-4 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none]">
        {days.map((x, i) => (
          <div key={x.offset} data-guide-day={x.offset} role="group" aria-label={`${x.title}, ${x.full}`} className={`flex flex-none gap-3 ${i ? "ml-3 border-l border-border pl-3" : ""}`}>
            {/* (Beside a short night the next day's posters are in sight already, and they aren't tonight's.) */}
            {i > 0 && (
              <span aria-hidden data-day-mark className="flex w-8 flex-none flex-col items-center gap-0.5 pt-1 text-muted-foreground">
                <span className="text-detail font-semibold leading-none">{x.short}</span>
                <span className="type-num ch-ep leading-none">{x.date}</span>
              </span>
            )}
            {x.cards.map((c) => (
              <OnTv key={c.key} c={c} level={stripped(x)} home={home} together={couch && couch.members.length > 1 ? couch.id : null} />
            ))}
            <Rest d={x} onOpen={() => setOpen(x.offset)} />
          </div>
        ))}
      </div>
      <DaySheet days={days} at={open} home={home} couch={couch} onStep={setOpen} onClose={() => setOpen(null)} />
    </section>
  );
}

function OnTv({ c, level, home, together }: { c: OnCard; level: boolean; home: Home; /** The couch a night of it can be planned with. */ together: string | null }) {
  return (
    <span data-guide-card={c.key} className="contents">
      <Card id={c.w?.id ?? c.key} name={c.name} art={c.art} href={c.w ? paths.show(c.w.id) : null} live={c.live} level={level} tag={c.starts ? "Starts" : null} faces={c.who} said={c.who.length ? whoSays(c.who, "watches", "watch") : undefined} add={adding(c, home)} bar={together && (c.plan || canPlan(c)) ? <PlanIt x={c} couchId={together} small /> : <BarNote>On your list</BarNote>}>
        <Sub>{c.line}</Sub>
        {c.who.length > 0 && <Sub>{whoSays(c.who, "watches", "watch")}{c.yours ? " too" : ""}</Sub>}
      </Card>
    </span>
  );
}

/** Where a day's row ends: that day by the hour, with whatever isn't among its posters. A day with nothing worth a poster is this alone, and says so. */
function Rest({ d, onOpen }: { d: OnDay; onOpen: () => void }) {
  const more = d.list.length - d.cards.length;
  const quiet = !d.cards.length;
  return (
    <button type="button" data-week-rest={d.offset} onClick={onOpen} className={`nd-press flex ${stripped(d) ? "h-[253px]" : "h-[233px]"} w-[126px] flex-none snap-start flex-col justify-end rounded-[4px] bg-card p-3 text-left`}>
      <b className="text-row font-bold leading-tight">{quiet ? `No big shows ${d.offset < 2 ? "" : "on "}` : more > 0 ? "The rest of " : "All of "}{dayName(d)}</b>
      <span className="mt-1 flex items-center gap-0.5 text-detail text-muted-foreground">
        {quiet ? "See all" : more > 0 ? `${more} more` : "By the hour"}
        <ChevronRight className="size-4" aria-hidden />
      </span>
    </button>
  );
}

// ---------- a day, all of it ----------

/** One day of TV as a plain list, by the hour: mine and ours among what's worth it, a league in a line, and at its foot everything else that's on, shut till
 *  it's asked for. ‹ and › are the days either side. */
function DaySheet({ days, at, home, couch, onStep, onClose }: { days: OnDay[]; at: number | null; home: Home; couch: Couch | null; onStep: (offset: number) => void; onClose: () => void }) {
  // The day it was opened on stays in it as it goes.
  const [last, setLast] = useState(at);
  if (at != null && at !== last) setLast(at);
  const k = days.findIndex((d) => d.offset === (at ?? last));
  const d = days[k];
  const names = useLeagueNames(d?.list.flatMap((x) => (isLeague(x) ? [x.league] : [])) ?? []);
  return (
    <Sheet
      open={at != null && !!d}
      onOpenChange={(o) => !o && onClose()}
      title={d?.title ?? ""}
      subtitle={d?.full}
      stepper={{ prev: days[k - 1]?.title ?? null, next: days[k + 1]?.title ?? null, ends: ["Nothing earlier", "That’s the week"], onStep: (dir) => days[k + dir] && onStep(days[k + dir].offset) }}
    >
      {d && (
        <div data-day-list={d.offset}>
          <Lines xs={d.list} home={home} couch={couch} names={names} />
          {d.more.length > 0 && <Everything key={d.offset} xs={d.more} alone={!d.list.length} home={home} couch={couch} />}
          <Hidden home={home} />
          <ListingsCredit />
        </div>
      )}
    </Sheet>
  );
}

/** By the hour, then what has none. */
function Lines({ xs, home, couch, names }: { xs: (OnCard | OnLeague)[]; home: Home; couch: Couch | null; names: Record<string, string | null> }) {
  const timed = xs.filter((x) => isLeague(x) || !x.any);
  const any = xs.filter((x) => !isLeague(x) && x.any);
  return (
    <>
      {timed.map((x, i) => (
        <Line key={x.key} x={x} time={i && hourOf(timed[i - 1].at) === hourOf(x.at) ? null : hourOf(x.at)} home={home} couch={couch} names={names} />
      ))}
      {any.length > 0 && <h3 className={`text-row font-bold ${timed.length ? "mt-7" : ""}`}>Any time</h3>}
      {any.map((x) => (
        <Line key={x.key} x={x} time={undefined} home={home} couch={couch} names={names} />
      ))}
    </>
  );
}

/** Everything else on that evening: one row that opens where it is. `alone`: there's nothing over it, so it's open already. */
function Everything({ xs, alone, home, couch }: { xs: OnCard[]; alone: boolean; home: Home; couch: Couch | null }) {
  const [open, setOpen] = useState(alone);
  return (
    <div data-day-more={open ? "open" : "shut"} className={alone ? "" : "mt-7"}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-[56px] w-full items-center gap-3 border-y border-border text-left">
        <b className="min-w-0 flex-1 text-row font-bold">Everything else on TV</b>
        <span className="type-num flex-none text-body-small text-muted-foreground">{xs.length}</span>
        <ChevronDown className={`size-5 flex-none text-muted-foreground ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="mt-2">
          <Lines xs={xs} home={home} couch={couch} names={{}} />
        </div>
      )}
    </div>
  );
}

/** `time`: null where it's the row's above; undefined where there's none to say. */
function Line({ x, time, home, couch, names }: { x: OnCard | OnLeague; time: string | null | undefined; home: Home; couch: Couch | null; names: Record<string, string | null> }) {
  const hour = time !== undefined && (
    <span className={`w-[70px] flex-none pt-[18px] text-body-small font-semibold ${!isLeague(x) && x.live ? "text-live" : "text-muted-foreground"}`}>
      {!isLeague(x) && x.live ? "On now" : time ?? <span className="sr-only">{hourOf(x.at)}</span>}
    </span>
  );
  if (isLeague(x))
    return (
      <div data-day-league={x.league} className="flex items-start">
        {hour}
        <NavLink href={paths.league(x.league)} className="nd-press flex min-h-[60px] min-w-0 flex-1 items-center gap-3 border-t border-border py-2.5">
          <Said name={names[x.league] ?? " "} who={x.who} does={["follows them", "follow them"]}>
            {x.games.map((g) => (
              <span key={g} className="block">
                {g}
              </span>
            ))}
          </Said>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      </div>
    );
  const add = adding(x, home);
  const said = <Said name={x.name} who={x.who} does={x.yours ? ["watches too", "watch too"] : ["watches", "watch"]} plain={x.yours}>{x.short}</Said>;
  const act = "flex min-h-[60px] min-w-0 flex-1 items-center py-2.5 text-left";
  return (
    <div data-day-row={x.key} data-yours={x.yours || undefined} className="flex items-start">
      {hour}
      <div className="flex min-w-0 flex-1 items-center gap-3 border-t border-border">
        {x.w ? (
          <NavLink href={paths.show(x.w.id)} channel className={`nd-press ${act}`}>
            {said}
          </NavLink>
        ) : (
          <span className={act}>{said}</span>
        )}
        {add ? (
          <button type="button" data-day-add={x.name} aria-label={`Add ${x.name}`} onClick={add} className={PILL}>
            Add
          </button>
        ) : (
          couch && couch.members.length > 1 && <PlanIt x={x} couchId={couch.id} />
        )}
      </div>
    </div>
  );
}

const Said = ({ name, who, does, plain, children }: { name: string; who: Person[]; does: [string, string]; /** In words alone: something wide stands beside it. */ plain?: boolean; children: ReactNode }) => (
  <>
    <span className="min-w-0 flex-1">
      <b className="block text-row font-bold leading-tight [overflow-wrap:anywhere]">{name}</b>
      <span className="mt-0.5 block text-detail leading-snug text-muted-foreground">
        {children}
        {who.length > 0 && <span className="block">{whoSays(who, ...does)}</span>}
      </span>
    </span>
    {who.length > 0 && !plain && (
      <span className="ml-2 flex-none">
        <Faces who={who} size={26} max={2} count={false} />
      </span>
    )}
  </>
);

/** A night of it with the couch, planned from its own row; one that's planned already, opened. */
const canPlan = (x: OnCard) => x.yours && !!x.w && x.n != null && !x.live;
function PlanIt({ x, couchId, small }: { x: OnCard; couchId: string; /** Under its poster. */ small?: boolean }) {
  const look = small ? `nd-press bg-foreground/[.13] ${BAR}` : PILL;
  if (x.plan)
    return (
      <button type="button" data-day-plan={x.plan.id} aria-label={`Watch along for ${x.name}, ${x.plan.going.length} going: open it`} onClick={() => openPlan({ kind: "plan", planId: x.plan!.id })} className={`${look} text-good`}>
        {x.plan.going.length} going
      </button>
    );
  // One that's on now is watched along from its own page.
  if (!canPlan(x)) return null;
  return (
    <button type="button" data-day-plan="new" aria-label={`Watch together: plan a night of ${x.name}`} onClick={() => openPlan({ kind: "new", seasonId: x.w!.id, couchId, episode: x.n! })} className={look}>
      Watch together
    </button>
  );
}

/** What I hid from the guide while it was a page of its own: still left out, and one tap brings it all back. */
function Hidden({ home }: { home: Home }) {
  const setHidden = useSetGuideHidden();
  const mine = home.shows.filter((s) => s.following || s.games.length).map((s) => s.show);
  const hidden = (home.guideHidden ?? []).filter((h) => !mine.some((s) => hides(h, s)));
  if (!hidden.length) return null;
  const back = async () => {
    try {
      for (const h of hidden) setHidden((h.showId ? await guide.hide({ showId: h.showId }, false) : await guide.hideListing(h.tvmazeId!, h.name, false)).hidden);
      toast("They’re back");
    } catch (e) {
      toast.quiet(failWords(e));
    }
  };
  return (
    <div data-day-hidden className="mt-6 flex items-center gap-3">
      <span className="min-w-0 flex-1 text-detail text-muted-foreground">
        You hid {hidden[0].name}
        {hidden.length > 1 ? ` and ${hidden.length - 1} more` : ""}
      </span>
      <Btn className="h-11 flex-none px-4" action={back}>
        Show {hidden.length > 1 ? "them" : "it"}
      </Btn>
    </div>
  );
}

// ---------- each of us ----------

/** How many of a crowd have a row of their own. */
const FEW = 4;

/** Each of us, by what's most worth knowing: a show I haven't got has Add, one we've both seen, Ask. A tap opens everything they're on, there. */
export function People({ people, h, home, couch, asking }: { people: PersonOn[]; h: Hub; home: Home; couch: Couch; asking: Asking }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  // "7 more" opens in its own place: by keyboard, the first of them is next.
  const after = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!all || after.current == null) return;
    list.current?.querySelectorAll<HTMLElement>("[data-below-person] [aria-expanded]")[after.current]?.focus();
    after.current = null;
  }, [all]);
  const shown = all ? people : people.slice(0, FEW + (people.length === FEW + 1 ? 1 : 0));
  return (
    <div ref={list} data-below="people" className="mb-6 mt-3">
      {shown.map((x) => (
        <PersonRow key={x.p.id} x={x} h={h} home={home} couch={couch} asking={asking} open={open === x.p.id} onOpen={() => setOpen(open === x.p.id ? null : x.p.id)} />
      ))}
      {people.length > shown.length && (
        <button type="button" data-below-all onClick={(e) => (setAll(true), !e.detail && (after.current = shown.length))} className="nd-press flex min-h-[60px] w-full items-center gap-3.5 px-4 text-left">
          <span className="grid w-12 flex-none place-items-center">
            <Faces who={people.slice(shown.length).map((x) => x.p)} size={26} max={2} count={false} />
          </span>
          <span className="flex-1 text-row font-semibold">{people.length - shown.length} more</span>
          <ChevronDown className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
      {!hasNew(people) && (asked || home.askable?.includes(couch.id)) && <AskThem people={people} couch={couch} asked={asked} onAsked={() => setAsked(true)} />}
    </div>
  );
}

function PersonRow({ x, h, home, couch, asking, open, onOpen }: { x: PersonOn; h: Hub; home: Home; couch: Couch; asking: Asking; open: boolean; onOpen: () => void }) {
  const { p, lately, all } = x;
  const { does, under } = saysOf(lately, h.now);
  const { w, n } = lately;
  const more = all.length - 1;
  return (
    <div data-below-person={p.id}>
      <div className="flex min-h-[84px] items-center gap-3.5 px-4 py-2">
        <button type="button" aria-expanded={open} onClick={onOpen} className="nd-press flex min-h-[68px] min-w-0 flex-1 items-center gap-3.5 text-left">
          <Face p={p} size={48} ring={open ? "you" : "none"} />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-row leading-snug">
              <b className="font-bold">{p.name}</b> {does}
            </span>
            <span className="mt-0.5 block text-detail text-muted-foreground">
              {under && <span className="mr-1 inline-block">{under}{more > 0 ? "." : ""}</span>}
              <span className="whitespace-nowrap font-semibold text-foreground/80">
                {more > 0 && `${more} more ${more === 1 ? "show" : "shows"}`}
                <ChevronDown className={`ml-0.5 inline size-3.5 align-[-2px] transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
              </span>
            </span>
          </span>
        </button>
        {open ? null : !w.yours ? (
          <button type="button" data-below-add={w.name} aria-label={`Add ${w.name}`} onClick={() => addSeason(home, w)} className="nd-press relative block h-[92px] w-11 flex-none overflow-hidden rounded-[4px] bg-card">
            <span className="block h-[66px]">
              <Art src={w.poster} name="" id={w.id} />
            </span>
            <span className="absolute inset-x-0 bottom-0 grid h-[26px] place-items-center bg-[#2a303d] text-detail font-bold">Add</span>
          </button>
        ) : canAsk(p, w, n) ? (
          <AskPill a={{ p, w, n }} asking={asking} className={PILL} />
        ) : null}
      </div>
      {open && <PersonShelf x={x} home={home} couch={couch} />}
    </div>
  );
}

/** Everything one of us shares: their shows on a shelf, then a line a league with the teams they follow there (where.ts personSheet, as their own
 *  sheet has it). */
function PersonShelf({ x, home, couch }: { x: PersonOn; home: Home; couch: Couch }) {
  const follows = useCouchTeams(couch.id).data;
  const on = useOnNow(couch.id).data?.now;
  const { leagues } = useMemo(() => personSheet(personShows(home, couch, x.p.id, on ?? []), x.p.id, follows), [home, couch, x.p.id, on, follows]);
  const names = useLeagueNames(leagues.map((l) => l.league));
  const [first, ...rest] = [x.lately, ...x.all.filter((y) => y !== x.lately)];
  return (
    <div data-below-shelf={x.p.id} className="pb-4 pt-1 motion-safe:animate-[ch-rise_.3s_cubic-bezier(.16,1,.3,1)_both]">
      <div className="flex snap-x scroll-pl-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none]">
        {[first, ...rest].map((y) => (
          <Card key={y.w.id} id={y.w.id} name={y.w.name} art={y.w.poster} href={paths.show(y.w.id)} add={y.w.yours ? null : () => addSeason(home, y.w)} bar={<BarNote>{meTo(y)}</BarNote>}>
            <Sub>{farOf(y)}</Sub>
          </Card>
        ))}
      </div>
      {leagues.map((l) => (
        <NavLink key={l.league} href={paths.league(l.league)} data-shelf-league={l.league} className="nd-press mx-4 mt-3 flex min-h-[52px] items-center gap-3 border-t border-border py-2">
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold">{names[l.league] ?? " "}</b>
            {l.teams.length > 0 && <TeamsFollowed teams={l.teams} />}
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
      ))}
    </div>
  );
}
/** Them beside me: about them, whoever's further on. */
const meTo = ({ w, n, now }: Lately) => (w.mine === n && !now ? "Same as you" : awardNight(w) ? (w.mine ? "You’ve seen it" : "You haven’t") : `${Math.abs(w.mine! - n)} ${w.mine! > n ? "behind" : "ahead of"} you`);

/** Nobody shares a thing I haven't got: the one way to find out is to ask, and their own Home asks them, once (hub/watch-ask.tsx). */
function AskThem({ people, couch, asked, onAsked }: { people: PersonOn[]; couch: Couch; asked: boolean; onAsked: () => void }) {
  const watch = useWatchAsk();
  const one = people.length === 1 ? people[0].p.name : null;
  const ask = async () => {
    await watch.ask(couch.id);
    // (Said here till Home's left; the Home that's kept knows at once there's nobody left to ask.)
    onAsked();
    watch.asked(couch.id);
  };
  return (
    <div data-below-ask className="mx-4 mt-3 flex min-h-[84px] items-center gap-3.5 rounded-[4px] bg-card px-4 py-3">
      <span className="min-w-0 flex-1" role="status">
        <b className="block text-row font-bold">What else {one ? `does ${one}` : "do they"} watch?</b>
        <span className="mt-0.5 block text-detail leading-snug text-muted-foreground">{asked ? `Asked. ${one ? "Their Home asks" : "Their Homes ask"} next time they’re on` : "They tap a few posters, and it’s here"}</span>
      </span>
      {!asked && (
        <Btn className="h-11 flex-none rounded-full px-4" action={ask}>
          {one ? `Ask ${one}` : "Ask them"}
        </Btn>
      )}
    </div>
  );
}

// ---------- when the couch is quiet ----------

/** What everybody else talked about last night: which shows, and how much. Never what was said, nor the thread's own title. Only for somebody whose
 *  couch has nothing new to them, or who's on none. */
export function Talked({ h, home }: { h: Hub; home: Home }) {
  const week = useListingsWeek().data;
  const rows = (week?.talk ?? []).flatMap((t) => {
    const l = week!.listings.find((x) => x.tvmazeId === t.tvmazeId);
    const mine = [...home.shows, ...home.couchShows].some((s) => s.show.tvmazeId === t.tvmazeId);
    return l && !mine ? [{ ...t, l }] : [];
  });
  if (!rows.length || !h.now) return null;
  const add = (l: WeekListing) => openWatching({ kind: "listing", hit: hitOfListing(l) });
  return (
    <section data-below="talked" className="px-4 pt-12">
      <h2 className="type-section ch-head">Talked about last night</h2>
      {rows.slice(0, 3).map(({ l, comments }) => (
        <div key={l.tvmazeId} data-talked={l.tvmazeId} className="flex min-h-[84px] items-center gap-4">
          <span className="h-[63px] w-[42px] flex-none overflow-hidden rounded-[3px] bg-card">
            <Art src={l.art} name="" id={String(l.tvmazeId)} />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold leading-tight">{l.name}</b>
            <span className="mt-0.5 block text-detail text-muted-foreground">{comments.toLocaleString("en-US")} comments on Reddit</span>
          </span>
          <button type="button" aria-label={`Add ${l.name}`} onClick={() => add(l)} className={PILL}>
            Add
          </button>
        </div>
      ))}
    </section>
  );
}
