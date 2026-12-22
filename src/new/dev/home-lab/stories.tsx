"use client";

// Direction 3, What happened (hub-r2-shape.md): the couch's shows as covers. One line of what's next, what I owe, then the newest
// episode I've seen as a story: the faces of who left edge to edge, its headline across their foot, who's seen it, what the couch said.
// An episode I haven't seen is there too, closed. One story a show, newest first; it ends. Dev only.
import { ChevronRight, Play } from "lucide-react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { Avatar, useNow } from "../../ui/bars";
import { usePushedPage } from "../../ui/page";
import { ScoresStrip } from "../../hub/scores-strip";
import { dayDiff, dayOf } from "../../clock";
import { andNames, type HubModel, type HubShow } from "./data";
import { Art, Bring, Closed, Cover, HowFar, OneNumber, Owe, Say, SeenBy, SoFar, SportPresence, StartOne, Talk, WASH, YourShows, hourOf } from "./parts";

/** What's next, a cell a show: the day, the hour, the show. Four at most; the guide has the rest. */
function NextLine({ model, now }: { model: HubModel; now: number }) {
  const guide = usePushedPage("guide", ["day"]);
  const xs = model.shows.filter((s) => s.next?.at).slice(0, 4);
  if (!xs.length) return null;
  return (
    <div className="mx-4 mt-2 flex overflow-hidden rounded-[4px] bg-card" data-lab-next={xs.length}>
      {xs.map((s, i) => {
        const d = dayDiff(s.next!.at!, now);
        return (
          <NavLink key={s.seasonId} href={paths.show(s.seasonId)} channel className={`nd-press flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2.5 py-2.5 ${i ? "border-l border-border" : ""}`}>
            <b className="type-caption text-body">
              {d === 0 ? "Tonight" : d === 1 && xs.length < 4 ? "Tomorrow" : dayOf(s.next!.at!)}
              {s.moves.length > 0 && <i className="ml-1.5 inline-block size-[7px] rounded-full bg-chyron-line align-[2px]" aria-label="You owe a move" />}
            </b>
            <span className="type-small leading-tight">{s.name.replace(/^The /, "")}</span>
            <small className="type-small leading-tight text-muted-foreground">{hourOf(s.next!.at!)}</small>
          </NavLink>
        );
      })}
      <button type="button" onClick={() => guide.show()} aria-label="TV guide" className="nd-press grid w-11 flex-none place-items-center border-l border-border text-muted-foreground">
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/** A show night takes the cover: tonight, and who's in. */
function TonightCover({ show, model, now }: { show: HubShow; model: HubModel; now: number }) {
  const mins = Math.max(0, Math.round((show.next!.at! - now) / 60_000));
  const here = model.watching.filter((w) => w.seasonId === show.seasonId);
  return (
    <section className="dark relative isolate mt-3 flex min-h-[360px] flex-col justify-end overflow-hidden text-white" data-lab-cover="tonight">
      <Art show={show} className="absolute inset-0 -z-[2] size-full" />
      <span aria-hidden className="absolute inset-0 -z-[1]" style={{ background: WASH }} />
      <NavLink href={paths.show(show.seasonId)} channel className="nd-press block px-4 pt-28">
        <span className="block type-row">
          {show.label}, Episode {show.next!.n}
        </span>
        <b className="type-title mt-1.5 block" style={{ fontSize: 48 }}>
          {mins < 60 ? `In ${mins} minutes` : `Tonight at ${hourOf(show.next!.at!)}`}
        </b>
      </NavLink>
      {here.length > 0 && (
        <p className="mt-3 flex items-center gap-2.5 px-4 type-row">
          {here.map((w) => (
            <Avatar key={w.userId} id={w.userId} name={w.name} size={36} />
          ))}
          {andNames(here.map((w) => w.name))} {here.length > 1 ? "are" : "is"} here now
        </p>
      )}
      <div className="px-4 pb-4 pt-3.5">
        <NavLink href={paths.watch(show.seasonId)} data-lab-watch className={`nd-press flex h-[52px] items-center justify-center gap-2 rounded-[3px] type-button ${model.moves.length ? "bg-[rgba(11,14,21,.7)] outline-1 -outline-offset-1 outline-white/40" : "bg-chyron text-chyron-foreground"}`}>
          <Play className="size-4 fill-current" aria-hidden />
          Watch along
        </NavLink>
      </div>
    </section>
  );
}

export function StoryCard({ show, lead, number, skip }: { show: HubShow; lead: boolean; number: boolean; skip?: string }) {
  const st = show.story!;
  const long = st.headline.length > 34;
  return (
    <article data-lab-story={show.seasonId} data-lead={lead || undefined}>
      <NavLink href={`${paths.show(show.seasonId, "episodes")}?ep=${st.n}`} className="dark nd-press relative block text-white">
        <Cover show={show} faces={st.faces} className={lead ? "h-[340px]" : "h-[248px]"} />
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,21,.28)_0%,transparent_26%,rgba(11,14,21,.5)_60%,var(--background)_100%)]" />
        <span className="absolute inset-x-4 bottom-1">
          <span className="block type-row [text-shadow:0_1px_6px_rgba(0,0,0,.6)]">
            {show.label}, Episode {st.n} · you&apos;ve seen it
          </span>
          <h3 className="mt-1.5 block type-title text-balance [text-shadow:0_2px_16px_rgba(0,0,0,.55)]" style={{ fontSize: lead ? (long ? 34 : 40) : 30, lineHeight: 0.92 }}>
            {st.headline}
          </h3>
        </span>
      </NavLink>
      <div className="px-4 pt-2">
        <SeenBy show={show} n={st.n} className="block text-muted-foreground" />
        <Talk show={show} story={st} skip={skip} className="mt-3.5" />
        <Say show={show} n={st.n} className="mt-3.5" />
        {number && <OneNumber show={show} className="mt-3.5 w-full" />}
      </div>
    </article>
  );
}

export function StoriesDirection({ model }: { model: HubModel; ready?: boolean }) {
  const now = useNow(false);
  const tonight = model.fresh ? null : (model.shows.find((s) => s.next?.at && s.next.at > now && s.next.at - now < 12 * 3600_000) ?? null);
  const stories = model.shows.filter((s) => s.story).sort((a, b) => (b.story!.at ?? 0) - (a.story!.at ?? 0));
  const closed = model.shows.filter((s) => s.ready && !model.fresh);
  const quiet = !model.fresh && model.shows.every((s) => s.over);
  return (
    <div data-lab-direction="stories">
      {model.fresh && <HowFar model={model} />}
      <NextLine model={model} now={now} />
      <Owe model={model} className="mt-2.5" />
      {tonight && <TonightCover show={tonight} model={model} now={now} />}
      {model.home.sports ? <ScoresStrip home={model.home} couch={model.couch} /> : <SportPresence model={model} />}
      <div className={`flex flex-col gap-9 ${tonight ? "mt-9" : "mt-3"}`}>
        {stories.map((s, i) => (
          <div key={s.seasonId} className="contents">
            <StoryCard show={s} lead={!i && !tonight} number={i < 2} />
            {/* What you haven't seen sits after the first story, closed. */}
            {!i && closed.length > 0 && (
              <div className="flex flex-col gap-2.5 px-4" data-lab-ready={closed.length}>
                {closed.map((c) => (
                  <Closed key={c.seasonId} show={c} tall />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {quiet && <StartOne model={model} />}
      <Bring model={model} />
      <SoFar model={model} />
      <YourShows model={model} />
    </div>
  );
}
