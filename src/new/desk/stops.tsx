"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FEWEST, PATH, PATHS, SPANS, type DeskStops, type PathId, type Span, type StopRow, type Told } from "@/lib/steps";
import { paths } from "../routes";
import { Chip, EmptyState } from "../ui/parts";
import { deskGet } from "./data";
import { DeskHeader, Section } from "./parts";

// Where people stop (lib/steps.ts; docs/PLAN-lobbies.md): the place most of them do, said in words at the top, then the path's steps down the page, how many got to each and how many went no further. It's
// visits that are counted, and nobody's in it. Server: src/lib/server/steps.ts.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const SPAN_SAID: Record<Span, string> = { 1: "Today", 7: "7 days", 30: "30 days" };
const IN_THEM: Record<Span, string> = { 1: "today", 7: "in 7 days", 30: "in 30 days" };
const told = (parts: Told[]) => parts.map((p) => `${p.n} ${p.said}`).join(" · ");
/** Shows offered before the rest are asked for. */
const SHOWN = 5;

/** One step: its bar on the path's one scale, "18 of 40" where it's out of the step before, and how many went no further. */
function Step({ r, most, worst }: { r: StopRow; most: number; worst: boolean }) {
  // Out of the step before it, where anybody was there.
  const of = r.before?.n ? r.before : null;
  return (
    <li data-stop={r.key} data-worst={worst || undefined} className="border-b border-border py-3 last:border-b-0">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 text-row font-semibold leading-snug">{r.said}</span>
        <span className="flex-none text-detail text-muted-foreground">
          <b className="type-num text-num-row text-foreground">{of ? of.on : r.n}</b>
          {of && ` of ${of.n}`}
        </span>
      </div>
      <div className="mt-1.5 h-2 rounded-r-[4px] bg-secondary" aria-hidden>
        {r.n > 0 && <div className="h-full rounded-r-[4px] bg-foreground/70" style={{ width: `${Math.max(1.5, (r.n / most) * 100)}%` }} />}
      </div>
      {(r.skipped > 0 || r.straight > 0 || r.parts.length > 0 || r.wrong.length > 0 || r.stopped > 0 || r.elsewhere > 0) && (
        <div className="mt-1.5 flex flex-col gap-0.5 text-detail leading-snug text-muted-foreground">
          {r.skipped > 0 && <p data-skipped>{r.skipped} more skipped the step before</p>}
          {r.straight > 0 && <p data-straight>{r.straight} {of ? "more came" : "came"} straight here</p>}
          {r.parts.length > 0 && <p>{told(r.parts)}</p>}
          {r.wrong.length > 0 && <p>Links that weren’t good: {told(r.wrong)}</p>}
          {r.elsewhere > 0 && <p>{r.elsewhere} made a private lobby, an account or a show from here</p>}
          {r.stopped > 0 && <p data-stopped={r.stopped} className={worst ? "font-bold text-foreground" : ""}>{r.stopped} stopped here</p>}
        </div>
      )}
    </li>
  );
}

function Shows({ of, on, onPick }: { of: DeskStops["shows"]; on: string | null; onPick: (id: string | null) => void }) {
  const [all, setAll] = useState(false);
  // The one that's chosen is always there, however few it has.
  const shown = all ? of : of.filter((s, i) => i < SHOWN || s.id === on);
  return (
    <div data-stops-shows role="group" aria-label="Which show" className="mt-2 flex flex-wrap gap-1.5">
      <Chip on={!on} data-show="all" onClick={() => onPick(null)} className="!h-11">
        All shows
      </Chip>
      {shown.map((s) => (
        <Chip key={s.id} on={s.id === on} data-show={s.id} onClick={() => onPick(s.id)} className="!h-auto min-h-11 text-left">
          {s.name}
        </Chip>
      ))}
      {of.length > shown.length && (
        <Chip onClick={() => setAll(true)} className="!h-11">
          {of.length - shown.length} more
        </Chip>
      )}
    </div>
  );
}

export function StopsPage() {
  const [path, setPath] = useState<PathId>("lobby");
  const [days, setDays] = useState<Span>(7);
  const [show, setShow] = useState<string | null>(null);
  const url = `/people/stops?path=${path}&days=${days}${show ? `&show=${encodeURIComponent(show)}` : ""}`;
  // What's on the page stays till the next is in, so nothing jumps as a day or a show's chosen.
  const q = useQuery({ queryKey: ["new-design", "desk", url], queryFn: () => deskGet<DeskStops>(url), staleTime: 15_000, placeholderData: keepPreviousData });
  const d = q.data?.path === path ? q.data : undefined;
  const most = Math.max(1, ...(d?.rows.map((r) => r.n) ?? []));
  return (
    <div className="pb-16" data-desk-stops={d && !q.isPlaceholderData ? "ready" : "loading"}>
      <DeskHeader title="Where people stop" back={{ label: "People", href: paths.deskPeople() }} />
      <div className="mt-4 px-4">
        <div role="group" aria-label="Which path" className="grid grid-cols-2 gap-1.5">
          {PATHS.map((p) => (
            <Chip
              key={p}
              on={p === path}
              data-path={p}
              className="!h-11 justify-center"
              onClick={() => {
                setPath(p);
                setShow(null);
              }}
            >
              {PATH[p].name}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label="How many days" className="mt-4 grid grid-cols-3 gap-1.5">
          {SPANS.map((s) => (
            <Chip key={s} on={s === days} data-days={s} onClick={() => setDays(s)} className="!h-11 justify-center">
              {SPAN_SAID[s]}
            </Chip>
          ))}
        </div>
        {d && (d.shows.length > 1 || show) && <Shows key={path} of={d.shows} on={show} onPick={setShow} />}
      </div>
      {!d ? (
        q.error ? (
          <EmptyState title="Can’t read it" line={(q.error as Error).message} />
        ) : (
          <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />
        )
      ) : d.people < FEWEST ? (
        <div data-few={d.people}>
          <EmptyState title={d.people ? "Too few to say yet" : "Nobody yet"} line={d.people ? `${plural(d.people, "person", "people")} ${IN_THEM[days]}. This needs ${FEWEST}.` : `This needs ${FEWEST} people.`} />
        </div>
      ) : (
        <>
          <section data-worst-said className="mt-6 px-4">
            <h2 className="type-caption text-balance text-headline-card leading-[1.02]">{d.worst?.title ?? "Everybody gets to the end"}</h2>
            {d.worst && <p className="mt-2 text-row font-semibold">{d.worst.line}.</p>}
          </section>
          <Section className="!mt-4">
            <ol className="border-y border-border">
              {d.rows.map((r) => (
                <Step key={r.key} r={r} most={most} worst={r.key === d.worst?.key} />
              ))}
            </ol>
            <p className="mt-3 text-detail leading-snug text-muted-foreground">
              {plural(d.people, "person", "people")} {IN_THEM[days]}: {d.phone} on a phone, {d.people - d.phone} on a computer.{path !== "account" && ` ${d.member || "Nobody"} signed in.`} Somebody who comes twice is counted twice.
            </p>
          </Section>
        </>
      )}
      {d?.back && d.back.made > 0 && (
        <Section title="Came back another day">
          <p data-back className="text-row font-semibold">
            {d.back.back} of {plural(d.back.made, "new account", "new accounts")}
          </p>
          <p className="mt-1 text-detail leading-snug text-muted-foreground">Made {IN_THEM[days]}, not counting today&rsquo;s.</p>
        </Section>
      )}
    </div>
  );
}
