"use client";

// Direction 1, The week (hub-r2-shape.md): the couch's nights, filed by when. Asked by a grandma's question: the calendar on the fridge
// with the family's shows written in. The next night leads, edge to edge; every other night, ahead or behind, hangs from one column of
// large italic dates down the left edge. Dev only.
import { ChevronRight, Plus } from "lucide-react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { SectionHead } from "../../ui/parts";
import { useNow } from "../../ui/bars";
import { usePushedPage } from "../../ui/page";
import { dayDiff } from "../../clock";
import { Photo } from "../../show/tonight/parts";
import { andNames, bestStat, type HubModel, type HubShow } from "./data";
import { Art, Bring, Ep, gameless, HowFar, OneNumber, Owe, Person, Ready, SeenBy, SoFar, SportPresence, startOn, StartOne, Talk, WASH, WatchTonight, whenLine, YourShows, hourOf } from "./parts";
import { ScoresStrip } from "../../hub/scores-strip";

const DOW = (t: number) => new Date(t).toLocaleDateString("en-US", { weekday: "short" });
const MON = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short" });

/** A night's date, set like a calendar's page: the day over the number; a night over a week off carries its month. */
function DateMark({ t, now, big = false }: { t: number; now: number; big?: boolean }) {
  const far = Math.abs(dayDiff(t, now)) > 6;
  return (
    <span className="flex flex-none flex-col items-center" style={{ width: big ? 100 : 52 }}>
      <span className={`type-caption leading-none ${big ? "text-num" : "text-body-small text-muted-foreground"}`}>{far ? MON(t) : DOW(t)}</span>
      <b className={big ? "type-score" : "type-num"} style={{ fontSize: big ? 60 : 32, marginTop: big ? 2 : 3 }}>
        {new Date(t).getDate()}
      </b>
    </span>
  );
}

/** On a show night the date gives way to the time left. */
function Minutes({ ms }: { ms: number }) {
  const m = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(m / 60);
  return (
    <span className="flex flex-none flex-col items-start" style={{ minWidth: 84 }}>
      <b className="type-score" style={{ fontSize: 72 }}>
        {h ? `${h}:${String(m % 60).padStart(2, "0")}` : m}
      </b>
      <span className="type-caption text-num leading-none">{h ? "hours to go" : "minutes to go"}</span>
    </span>
  );
}

/** The people on a night: three across with where each is; past four, the first three and how many more. */
function Band({ show, model }: { show: HubShow; model: HubModel }) {
  const here = new Set(model.watching.filter((w) => w.seasonId === show.seasonId).map((w) => w.userId));
  const marks = [...show.marks].sort((a, b) => +b.you - +a.you || +here.has(b.id) - +here.has(a.id) || b.seen - a.seen);
  const shown = marks.length > 4 ? marks.slice(0, 3) : marks;
  const more = marks.length - shown.length;
  return (
    <span className="flex border-t border-white/15 bg-[rgba(11,14,21,.6)]" data-lab-band={marks.length}>
      {shown.map((m) => (
        <span key={m.id} className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2.5">
          <Person id={m.id} name={m.name} you={m.you} size={36} />
          <span className="min-w-0">
            <b className="block text-body-small font-semibold leading-tight">{m.name}</b>
            {here.has(m.id) ? (
              <span className="flex items-center gap-1 whitespace-nowrap text-detail font-semibold">
                <i className="size-[7px] rounded-full bg-live" aria-hidden />
                Here now
              </span>
            ) : (
              <Ep n={m.seen} className="text-num-row text-white/85" />
            )}
          </span>
        </span>
      ))}
      {more > 0 && <span className="grid flex-none place-items-center px-3 text-detail font-semibold">{more} more</span>}
    </span>
  );
}

function Hero({ model, show, now }: { model: HubModel; show: HubShow; now: number }) {
  const at = show.next!.at!;
  const left = at - now;
  const tonight = left < 12 * 3600_000;
  return (
    <NavLink href={paths.show(show.seasonId)} channel data-lab-hero={show.seasonId} className="dark nd-press relative isolate mt-1 flex min-h-[312px] flex-col justify-end overflow-hidden text-white">
      <Art show={show} className="absolute inset-0 -z-[2] size-full" />
      <span aria-hidden className="absolute inset-0 -z-[1]" style={{ background: WASH }} />
      <span className="flex items-end gap-3.5 px-4 pb-3.5 pt-24">
        {tonight ? <Minutes ms={left} /> : <DateMark t={at} now={now} big />}
        <span className="min-w-0 flex-1 pb-0.5">
          <span className="block type-row">{show.next!.live ? "On now" : whenLine(at, now)}</span>
          <b className="type-title mt-1.5 block" style={{ fontSize: show.name.length > 14 ? 34 : 44 }}>
            {show.name.replace(/^The /, "")}
          </b>
          <span className="mt-1.5 block type-row text-white/85">
            {show.season ? `Season ${show.season}, ` : ""}Episode {show.next!.n}
          </span>
        </span>
      </span>
      <Band show={show} model={model} />
    </NavLink>
  );
}

/** The night a quiet week leads with. */
function quietLead(model: HubModel): HubShow | null {
  const mine = new Set(model.shows.map((s) => s.name));
  return model.theirs.filter((x) => x.next?.at).sort((a, b) => +mine.has(b.name) - +mine.has(a.name) || a.next!.at! - b.next!.at!)[0] ?? null;
}

/** Nothing of mine is on: the next season with a date of a show I've watched, else the soonest night of the couch's. */
function QuietHero({ model, now }: { model: HubModel; now: number }) {
  const s = quietLead(model);
  if (!s) return null;
  const at = s.next!.at!;
  return (
    <NavLink href={paths.show(s.seasonId)} data-lab-hero="quiet" className="dark nd-press relative isolate mt-1 flex min-h-[288px] flex-col justify-end overflow-hidden text-white">
      <Art show={s} className="absolute inset-0 -z-[2] size-full" />
      <span aria-hidden className="absolute inset-0 -z-[1]" style={{ background: WASH }} />
      <span className="flex items-end gap-3.5 px-4 pb-4 pt-24">
        <DateMark t={at} now={now} big />
        <span className="min-w-0 flex-1 pb-0.5">
          <span className="block type-row">{s.next!.n === 1 ? `A new season in ${dayDiff(at, now)} days` : whenLine(at, now)}</span>
          <b className="type-title mt-1.5 block" style={{ fontSize: s.label.length > 14 ? 34 : 44 }}>
            {s.label.replace(/^The /, "")}
          </b>
          <span className="mt-1.5 block type-row text-white/85">
            {andNames(s.marks.map((m) => m.name))} {s.marks.length > 1 ? "are" : "is"} {s.latest ? "watching it" : "waiting for it too"}
          </span>
        </span>
      </span>
    </NavLink>
  );
}

/** A night ahead. */
function Ahead({ show, now, mine, first }: { show: HubShow; now: number; mine: boolean; first: boolean }) {
  const with_ = show.marks.filter((m) => !m.you).map((m) => m.name);
  return (
    <NavLink href={paths.show(show.seasonId)} channel data-lab-ahead={show.seasonId} className={`nd-press flex min-h-[80px] items-center gap-3 pr-4 ${first ? "" : "border-t border-border"}`}>
      <DateMark t={show.next!.at!} now={now} />
      <span className="min-w-0 flex-1 py-3">
        <b className={`block type-caption text-num ${mine ? "" : "text-muted-foreground"}`}>{show.name.replace(/^The /, "")}</b>
        <span className="mt-1 block type-small text-muted-foreground">
          {[hourOf(show.next!.at!), `Episode ${show.next!.n}`].join(" · ")}
          {show.moves.length > 0 && <i className="ml-1.5 inline-block size-[7px] rounded-full bg-chyron-line align-[1px]" aria-label="You owe a move" />}
        </span>
        {with_.length > 0 && <span className="block type-small text-muted-foreground">{`${andNames(with_)} ${with_.length > 1 ? "watch" : "watches"} ${mine ? "too" : "this"}`}</span>}
      </span>
      <span className="relative h-[56px] w-[92px] flex-none overflow-hidden rounded-[3px] bg-card">
        <Art show={show} className={`absolute inset-0 size-full ${mine ? "" : "opacity-60"}`} />
      </span>
    </NavLink>
  );
}

/** A night behind: what happened, the faces of who left, and what the couch said. */
function Behind({ show, now, first }: { show: HubShow; now: number; first: boolean }) {
  const st = show.story!;
  return (
    <div data-lab-behind={show.seasonId} className={`flex gap-3 pr-4 ${first ? "" : "border-t border-border"}`}>
      <span className="pt-4">{st.at ? <DateMark t={st.at} now={now} /> : <span className="block w-[52px]" />}</span>
      <span className="min-w-0 flex-1 py-4">
        <NavLink href={`${paths.show(show.seasonId, "episodes")}?ep=${st.n}`} className="nd-press flex items-start gap-3">
          <span className="min-w-0 flex-1">
            <small className="block type-small text-muted-foreground">
              {show.label}, Episode {st.n}
            </small>
            <b className="mt-0.5 block type-head text-balance">{st.headline}</b>
          </span>
          <span className="flex flex-none gap-1">
            {st.faces.slice(0, 2).map((f) => (
              <Photo key={f.name} c={{ name: f.name, photo: f.photo, tribe: f.colour ? { name: "", colour: f.colour } : null }} size={56} className={st.out ? "saturate-[.35]" : ""} />
            ))}
          </span>
        </NavLink>
        <SeenBy show={show} n={st.n} className="mt-1.5 block text-muted-foreground" />
        <Talk show={show} story={st} className="mt-3" />
      </span>
    </div>
  );
}

export function WeekDirection({ model }: { model: HubModel }) {
  const now = useNow(false);
  const guide = usePushedPage("guide", ["day"]);
  const ahead = [...model.shows.filter((s) => s.next?.at).map((s) => ({ s, mine: true })), ...model.theirs.filter((s) => s.next?.at).map((s) => ({ s, mine: false }))].sort((a, b) => a.s.next!.at! - b.s.next!.at!);
  const lead = model.fresh ? null : (ahead.find((x) => x.mine)?.s ?? null);
  const quiet = !lead && !model.fresh;
  const first = lead ?? (quiet ? quietLead(model) : null);
  const rest = ahead.filter((x) => x.s !== first);
  const ready = model.shows.filter((s) => s.ready && !model.fresh);
  const behind = model.shows.filter((s) => s.story).sort((a, b) => (b.story!.at ?? 0) - (a.story!.at ?? 0)).slice(0, 4);
  const stat = bestStat(model.shows);
  const start = gameless(model);
  const tonight = !!lead && lead.next!.at! - now < 12 * 3600_000;
  return (
    <div data-lab-direction="week">
      {model.fresh ? <HowFar model={model} /> : lead ? <Hero model={model} show={lead} now={now} /> : <QuietHero model={model} now={now} />}
      <Owe model={model} className="mt-3" />
      {tonight && <WatchTonight model={model} show={lead!} className="mt-2.5" />}
      {model.home.sports ? <ScoresStrip home={model.home} couch={model.couch} /> : <SportPresence model={model} />}
      <Ready shows={ready} />
      {quiet && <StartOne model={model} />}
      {rest.length > 0 && (
        <section className="mt-7" data-lab-nights>
          <SectionHead
            title={quiet || model.fresh ? "On the couch's calendar" : "Coming up"}
            aside={
              <button type="button" onClick={() => guide.show()} className="nd-press -my-2 -mr-1 flex h-11 items-center gap-0.5 text-detail font-bold text-foreground">
                TV guide
                <ChevronRight className="size-4" aria-hidden />
              </button>
            }
          />
          <div className="pl-2">
            {rest.map(({ s, mine }, i) => (
              <Ahead key={s.seasonId} show={s} now={now} mine={mine} first={!i} />
            ))}
          </div>
        </section>
      )}
      {behind.length > 0 && (
        <section className="mt-7" data-lab-past>
          <SectionHead title="What happened" />
          <div className="pl-2">
            {behind.map((s, i) => (
              <Behind key={s.seasonId} show={s} now={now} first={!i} />
            ))}
          </div>
        </section>
      )}
      {stat && <OneNumber show={stat} className="mx-4 mt-4 w-[calc(100%-32px)]" />}
      <Bring model={model} />
      <SoFar model={model} />
      <YourShows model={model} />
      {start && (
        <button type="button" onClick={() => startOn(model, start)} className="nd-press mx-4 mt-4 flex min-h-11 items-center gap-2 type-row text-muted-foreground">
          <Plus className="size-4" aria-hidden />
          Start a game on {start.label}
        </button>
      )}
    </div>
  );
}
