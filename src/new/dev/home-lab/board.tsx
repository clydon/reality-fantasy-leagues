"use client";

// Direction 2, Who's where (hub-r2-shape.md): the couch as a scoreboard. Three faces across the top, a band of art a show, and in each
// square the episode that person is on. Asked by a grandma's question: "has Jordan seen it yet, can I ring them?" Under the board, what
// I owe, then a card a person: the last thing they said, what the two of you have both seen, and one thing to do together. Past four
// people a row groups them by episode. Dev only.
import { useState, type ReactNode } from "react";
import { CalendarPlus, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { SectionHead } from "../../ui/parts";
import { useNow } from "../../ui/bars";
import { usePushedPage } from "../../ui/page";
import { openCouchSheet } from "../../couch/couch-sheets";
import { openPlan } from "../../couch/watch-plans";
import { openWatching } from "../../watching/sheets";
import { ScoresStrip } from "../../hub/scores-strip";
import { dayDiff } from "../../clock";
import { Photo } from "../../show/tonight/parts";
import { andNames, bestStat, between, type HubModel, type HubShow, type Mark } from "./data";
import { airTime, Art, Bring, Ep, HowFar, inDays, OneNumber, Owe, Person, SoFar, SportPresence, hourOf, tonightOf, WatchTonight } from "./parts";

const LEFT = 128;

/** When a show's next episode is, in a short line for the board's edge. */
function When({ show, now }: { show: HubShow; now: number }) {
  if (show.over) return <span className="block type-small text-white/75">Season over</span>;
  const at = show.next?.at;
  if (!at) return null;
  const near = dayDiff(at, now) <= 1;
  if (dayDiff(at, now) > 6) return <span className="block type-small text-white/75">Starts {new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>;
  return (
    <span className={`block type-small leading-tight ${near ? "font-semibold text-white" : "text-white/75"}`}>
      {show.next!.live ? "On now" : near ? `${inDays(at, now)} ${hourOf(at)}` : airTime(at)}
    </span>
  );
}

/** A square: the episode someone is on; behind says by how many. */
function Square({ show, m, here, add = false, asked = false }: { show: HubShow; m: Mark | undefined; here: boolean; add?: boolean; asked?: boolean }) {
  // Someone new hasn't said how far they are yet: the question over the board asks.
  if (asked && m) return <b className="type-num text-num-lead text-white/60">?</b>;
  // A show the couch watches and I don't: my square is the way in.
  if (!m && add)
    return (
      <span className="flex flex-col items-center gap-1 text-detail font-bold text-white">
        <Plus className="size-5" aria-hidden />
        Watch too
      </span>
    );
  if (!m) return <span role="img" aria-label="Not on it, or not shared" className="block h-px w-4 bg-white/25" />;
  if (!show.latest) return <span className="type-small text-white/75">Waiting</span>;
  const gap = show.latest - m.seen;
  return (
    <span className={`grid grid-rows-[auto_13px] justify-items-center gap-1 pt-1 ${gap > 0 && !m.you ? "text-white/60" : "text-white"}`}>
      <Ep n={m.seen} size={34} />
      {here ? (
        <small className="flex items-center gap-1 whitespace-nowrap text-detail font-semibold leading-none text-white">
          <i className="size-[7px] rounded-full bg-live" aria-hidden />
          Here now
        </small>
      ) : (
        gap > 0 && m.seen > 0 && <small className={`text-detail leading-none ${m.you ? "font-semibold text-white" : ""}`}>{show.over ? `of ${show.total}` : m.you ? `${gap} to watch` : `${gap} behind`}</small>
      )}
    </span>
  );
}

/** One show's band: its art and name at the left, a square a person. On its night it opens: the minutes left, and Watch along. */
function BandRow({ show, model, now, columns }: { show: HubShow; model: HubModel; now: number; columns: HubModel["people"] | null }) {
  const at = show.next?.at ?? null;
  const tonight = tonightOf(model, now) === show;
  const here = new Set(model.watching.filter((w) => w.seasonId === show.seasonId).map((w) => w.userId));
  const mins = at ? Math.round((at - now) / 60_000) : 0;
  const mine = show.marks.some((m) => m.you);
  // The season number only where two of the couch's shows share a name.
  const twin = [...model.shows, ...model.theirs].filter((s) => s.name === show.name).length > 1;
  const cls = `nd-press flex w-full items-stretch text-left ${tonight ? "min-h-[136px]" : "min-h-[84px]"}`;
  const inside = (
    <>
      <span className="flex flex-none flex-col justify-center gap-1 py-2.5 pl-4 pr-1" style={{ width: columns ? LEFT : 150 }}>
        <b className={`type-caption text-num leading-[.95] ${mine ? "" : "text-white/75"}`}>{(twin ? show.label : show.name).replace(/^The /, "")}</b>
        {tonight ? (
          // Its night leads the board: the time left is the largest thing on the page.
          mins < 60 ? (
            <span className="mt-0.5 block">
              <span className="block type-row leading-tight">Starts in</span>
              <b className="type-score mt-1 block" style={{ fontSize: 44 }}>
                {mins}
              </b>
              <span className="mt-0.5 block type-row leading-tight">minutes</span>
            </span>
          ) : (
            <span className="type-row leading-tight">Tonight {hourOf(at!)}</span>
          )
        ) : (
          <When show={show} now={now} />
        )}
      </span>
      {columns ? (
        columns.map((p) => (
          <span key={p.id} className="grid flex-1 place-items-center">
            <Square show={show} m={show.marks.find((m) => m.id === p.id)} here={here.has(p.id)} add={p.you} asked={p.you && model.fresh} />
          </span>
        ))
      ) : (
        <Groups show={show} />
      )}
    </>
  );
  return (
    <div className="dark relative isolate border-t border-background text-white first:border-t-0" data-lab-row={show.seasonId}>
      <span aria-hidden className="absolute inset-0 -z-[2] overflow-hidden bg-card">
        <Art show={show} className={`absolute inset-y-0 left-0 h-full ${tonight ? "" : "opacity-80"} [mask-image:linear-gradient(90deg,#000_30%,transparent)] ${columns ? "w-[72%]" : "w-full"}`} position="50% 22%" />
      </span>
      <span aria-hidden className={`absolute inset-0 -z-[1] ${tonight ? "bg-[linear-gradient(90deg,rgba(11,14,21,.5)_0%,rgba(11,14,21,.55)_40%,rgba(19,24,36,.8)_70%)]" : "bg-[linear-gradient(90deg,rgba(11,14,21,.62)_0%,rgba(11,14,21,.72)_34%,rgba(19,24,36,.9)_60%)]"}`} />
      <span aria-hidden className="absolute inset-x-0 bottom-0 z-[1] h-[3px] bg-white/10">
        {show.total > 0 && <i className="block h-full bg-white/55" style={{ width: `${(show.latest / show.total) * 100}%` }} />}
      </span>
      {mine ? (
        <NavLink href={paths.show(show.seasonId)} channel className={cls}>
          {inside}
        </NavLink>
      ) : (
        <button type="button" onClick={() => openWatching({ kind: "add" })} aria-label={`${show.label}: ${andNames(show.marks.map((m) => m.name))} on it. Add it to your shows`} className={cls}>
          {inside}
        </button>
      )}
    </div>
  );
}

/** Past four people: who's caught up and who isn't, in groups by where they are, the furthest first. */
function Groups({ show }: { show: HubShow }) {
  const by = [...new Set(show.marks.map((m) => m.seen))].sort((a, b) => b - a);
  const top = by.slice(0, 2);
  const under = show.marks.filter((m) => !top.includes(m.seen));
  const groups = [...top.map((n) => ({ n: n as number | null, people: show.marks.filter((m) => m.seen === n) })), ...(under.length ? [{ n: null, people: under }] : [])];
  return (
    <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-2.5 pr-3">
      {groups.map((g) => (
        <span key={g.n ?? "rest"} className="flex items-baseline gap-2.5">
          <span className="w-[50px] flex-none text-right">{g.n != null ? <Ep n={g.n} className="text-num" /> : g.people.length === 1 ? <Ep n={g.people[0].seen} className="text-num" /> : <span className="type-small text-white/75">Earlier</span>}</span>
          <span className={`min-w-0 flex-1 type-small leading-tight ${g.people.some((p) => p.you) ? "font-semibold" : "text-white/85"}`}>
            {andNames(g.people.map((p) => p.name), 3)}
            {g.people.some((p) => p.you && p.seen < show.latest) && ` · ${show.latest - g.people.find((p) => p.you)!.seen} to watch`}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Straight under the board: what I owe, then on a show night the way in. */
export function Under({ model, now }: { model: HubModel; now: number }) {
  const tonight = tonightOf(model, now);
  return (
    <>
      <Owe model={model} className="mt-3.5" />
      {tonight && <WatchTonight model={model} show={tonight} className="mt-2.5" />}
    </>
  );
}

export function Board({ model, now, onGuide, under }: { model: HubModel; now: number; onGuide: () => void; under?: ReactNode }) {
  const few = model.people.length <= 4;
  const [open, setOpen] = useState(false);
  // Mine that are on, and the couch's I don't watch (on, or someone partway through), by the next airing; mine that are over fold away.
  // The board is the couch's, so a week with nothing of mine on still has everyone else on it.
  const partway = (s: HubShow) => s.over && s.marks.some((m) => m.seen < s.total);
  const on = [...model.shows.filter((s) => !s.over || partway(s)), ...model.theirs.filter((s) => !s.over || partway(s))].sort((a, b) => (a.next?.at ?? 9e15) - (b.next?.at ?? 9e15));
  const done = model.shows.filter((s) => s.over && !partway(s));
  const most = few ? 5 : 4;
  const kept = on.some((s) => s.marks.some((m) => m.you)) ? [] : done.slice(0, Math.max(0, most - on.length));
  const rows = [...on.slice(0, most), ...kept];
  const over = [...on.slice(most), ...done.filter((s) => !kept.includes(s))];
  const more = on.length > most ? `${over.length} more` : `${over.length} finished`;
  return (
    <section data-lab-board={rows.length} className="mt-2">
      <div className="relative">
        {few && (
          <div className="flex items-end pb-2.5">
            {/* The cold read: "nothing says Ep 5 means watched". Said once, in the board's own corner. */}
            <span className="flex-none pb-0.5 pl-4 type-small leading-tight text-muted-foreground" style={{ width: LEFT }}>
              The episode
              <br />
              we&apos;ve each seen
            </span>
            {model.people.map((p) => (
              <button key={p.id} type="button" disabled={!model.couch} onClick={() => model.couch && openCouchSheet({ kind: "person", couchId: model.couch.id, userId: p.id })} className="nd-press relative z-[1] flex flex-1 flex-col items-center gap-1.5 pt-3">
                <Person id={p.id} name={p.name} size={52} />
                <b className="type-row leading-none">{p.you ? "You" : p.name}</b>
              </button>
            ))}
          </div>
        )}
        <div className="relative">
          {rows.map((s) => (
            <BandRow key={s.seasonId} show={s} model={model} now={now} columns={few ? model.people : null} />
          ))}
        </div>
        {/* My column: the chosen lift, its white rule over my face, all the way down (Yours is white). */}
        {few && <span aria-hidden className="chosen pointer-events-none absolute inset-y-0" style={{ left: LEFT, width: `calc((100% - ${LEFT}px) / ${model.people.length})` }} />}
      </div>
      {/* What I owe, straight under the board, so it's in the first view on a short phone too. */}
      {under}
      {/* The board's foot: every show, on or finished, a way to add one, and the guide. */}
      <div className="flex items-center px-4 type-row">
        <button type="button" onClick={() => openWatching({ kind: "add" })} className="nd-press flex h-12 items-center gap-1.5">
          <Plus className="size-4" aria-hidden />
          Another show
        </button>
        {over.length > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="nd-press ml-auto flex h-12 items-center gap-1 text-muted-foreground">
            {more}
            <ChevronDown className={`size-4 ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
        <button type="button" onClick={onGuide} className={`nd-press flex h-12 items-center gap-0.5 ${over.length > 0 ? "ml-4" : "ml-auto"}`}>
          TV guide
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
      {open && over.map((s) => <BandRow key={s.seasonId} show={s} model={model} now={now} columns={few ? model.people : null} />)}
    </section>
  );
}

/** One of the couch: what they last said or sent that you may hear, what you've both seen, and one thing to do about it. */
function PersonCard({ model, p, now }: { model: HubModel; p: HubModel["people"][number]; now: number }) {
  const said = model.shows
    .flatMap((s) => (s.story ? s.story.talk.filter((l) => l.who.id === p.id).map((l) => ({ l, s })) : []))
    .sort((a, b) => b.l.at - a.l.at)[0];
  const sent = model.shows.flatMap((s) => (s.story ? s.story.gifs.filter((g) => g.who.id === p.id).map((g) => ({ g, s })) : [])).filter((x) => !said || x.s === said.s)[0];
  const both = between(model.shows, p.id);
  // One thing to do together: level on a show with an episode to come, soonest first: plan it.
  const level = both.filter((b) => b.level && !b.show.over).sort((a, b) => (a.show.next?.at ?? 9e15) - (b.show.next?.at ?? 9e15))[0];
  if (!both.length && !said) return null;
  const from = said?.s ?? sent?.s;
  const night = level?.show.next?.at ? inDays(level.show.next.at, now) : null;
  return (
    <section data-lab-person={p.name} className="mx-4 mt-3 overflow-hidden rounded-[4px] bg-card">
      <button type="button" onClick={() => model.couch && openCouchSheet({ kind: "person", couchId: model.couch.id, userId: p.id })} className="nd-press flex w-full items-center gap-3.5 px-3.5 pt-3.5 text-left">
        <Person id={p.id} name={p.name} size={60} />
        <span className="min-w-0 flex-1">
          <b className="block type-caption text-num-lead">{p.name}</b>
          {!both.length && <span className="mt-1 block type-small text-muted-foreground">You don&apos;t watch anything together yet</span>}
        </span>
        <ChevronRight className="size-5 flex-none self-start text-muted-foreground" aria-hidden />
      </button>
      {from && (
        <NavLink href={paths.show(from.seasonId, "chat")} className="nd-press mt-3 flex items-start gap-3 px-3.5">
          {sent && (
            // eslint-disable-next-line @next/next/no-img-element -- KLIPY's own picture
            <img src={sent.g.url} alt={`GIF: ${sent.g.title}`} className="h-[84px] w-[96px] flex-none rounded-[3px] object-cover" />
          )}
          <span className="min-w-0 flex-1">
            {said && <span className="block type-body leading-snug">{said.l.text}</span>}
            <small className="mt-1 block type-small text-muted-foreground">
              {from.label}, Ep {from.story!.n}
            </small>
          </span>
        </NavLink>
      )}
      {/* What the two of you can talk about: how far you've both got, a cell a show. */}
      {both.length > 0 && (
        <div className="mx-3.5 mt-3.5" data-lab-both={both.length}>
          <span className="type-label text-muted-foreground">You&apos;ve both seen</span>
          <span className="mt-1.5 flex overflow-hidden rounded-[3px] bg-secondary">
            {both.slice(0, 3).map((b, i) => (
              <NavLink key={b.show.seasonId} href={paths.show(b.show.seasonId, "chat")} className={`nd-press min-w-0 flex-1 px-2.5 py-2 ${i ? "border-l border-card" : ""}`}>
                <Ep n={b.n} className="block text-num" />
                <small className="mt-1 block type-small leading-tight text-muted-foreground">{b.show.name.replace(/^The /, "")}</small>
              </NavLink>
            ))}
          </span>
        </div>
      )}
      {night && model.couch ? (
        <button type="button" onClick={() => openPlan({ kind: "new", seasonId: level.show.seasonId, couchId: model.couch!.id, episode: level.show.next!.n })} className="nd-press mt-3.5 flex min-h-12 w-full items-center gap-2.5 border-t border-border px-3.5 text-left type-row">
          <CalendarPlus className="size-[18px] flex-none" aria-hidden />
          <span className="min-w-0 flex-1">
            Watch {level.show.name.replace(/^The /, "")} Ep {level.show.next!.n} together {/^T/.test(night) && night !== "Tuesday" && night !== "Thursday" ? night.toLowerCase() : `on ${night}`}
          </span>
        </button>
      ) : (
        <span className="block h-3.5" />
      )}
    </section>
  );
}

/** One thing to do with someone: whoever is level with you on the show that's on soonest, and its next episode together. */
export function Together({ model, now, className = "" }: { model: HubModel; now: number; className?: string }) {
  const s = model.shows.find((x) => !x.over && x.next?.at && x.next.at - now > 12 * 3600_000 && x.seen === x.latest && x.marks.some((m) => !m.you && m.seen === x.seen));
  if (!s || !model.couch || model.fresh) return null;
  const level = s.marks.filter((m) => !m.you && m.seen === s.seen);
  const id = model.couch.id;
  return (
    <button type="button" onClick={() => openPlan({ kind: "new", seasonId: s.seasonId, couchId: id, episode: s.next!.n })} data-lab-together={s.seasonId} className={`nd-press mx-4 flex min-h-[64px] w-[calc(100%-32px)] items-center gap-3 rounded-[4px] bg-card px-3.5 text-left ${className}`}>
      <span className="flex flex-none -space-x-1.5">
        {level.slice(0, 3).map((m) => (
          <span key={m.id} className="rounded-[3px] shadow-[0_0_0_2px_var(--card)]">
            <Person id={m.id} name={m.name} size={36} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1 py-2.5">
        <b className="block type-row leading-tight">
          Watch {s.name.replace(/^The /, "")} with {andNames(level.map((m) => m.name))}
        </b>
        <small className="mt-0.5 block type-small text-muted-foreground">
          Episode {s.next!.n}, {inDays(s.next!.at!, now).replace("Tomorrow", "tomorrow")} {hourOf(s.next!.at!)}
        </small>
      </span>
      <span className="flex h-9 flex-none items-center gap-1.5 rounded-[2px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
        <CalendarPlus className="size-4" aria-hidden />
        Plan it
      </span>
    </button>
  );
}

export function BoardDirection({ model }: { model: HubModel; ready?: boolean }) {
  const now = useNow(false);
  const guide = usePushedPage("guide", ["day"]);
  const others = model.people.filter((p) => !p.you);
  const stat = bestStat(model.shows);
  const last = model.shows.filter((s) => s.story).sort((a, b) => (b.story!.at ?? 0) - (a.story!.at ?? 0))[0];
  return (
    <div data-lab-direction="board">
      {model.fresh && <HowFar model={model} className="mb-6" />}
      <Board model={model} now={now} onGuide={() => guide.show()} under={<Under model={model} now={now} />} />
      {model.home.sports ? <ScoresStrip home={model.home} couch={model.couch} /> : <SportPresence model={model} />}
      {!model.fresh && (
        <div className="mt-6" data-lab-people>
          {others.length > 4 && <SectionHead title="Lately" />}
          {others.slice(0, 4).map((p) => (
            <PersonCard key={p.id} model={model} p={p} now={now} />
          ))}
        </div>
      )}
      {last && (
        <NavLink href={`${paths.show(last.seasonId, "episodes")}?ep=${last.story!.n}`} className="nd-press mx-4 mt-6 flex items-center gap-3.5" data-lab-last>
          <span className="flex flex-none gap-1">
            {last.story!.faces.slice(0, 2).map((f) => (
              <Photo key={f.name} c={{ name: f.name, photo: f.photo, tribe: null }} size={60} />
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block type-head">{last.story!.headline}</b>
            <small className="mt-0.5 block type-small text-muted-foreground">
              {last.label}, Episode {last.story!.n}
            </small>
          </span>
        </NavLink>
      )}
      {stat && <OneNumber show={stat} className="mx-4 mt-6 w-[calc(100%-32px)]" />}
      <Bring model={model} />
      <SoFar model={model} />
    </div>
  );
}
