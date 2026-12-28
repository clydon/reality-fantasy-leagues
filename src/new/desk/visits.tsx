"use client";

import { useState } from "react";
import { ChevronRight, Footprints } from "lucide-react";
import { colourOf } from "@/lib/people";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { Avatar, useNow } from "../ui/bars";
import { EmptyState } from "../ui/parts";
import { AboutThem } from "./crowd";
import { useDesk, type HereNow, type PersonVisits } from "./data";
import { agoOf, DeskHeader, DeskRow, IconLead, LowerThird, Section } from "./parts";

// What they've been doing (docs/RELEASE-ARRIVALS.md; the user, 2026-12-23: "doesn't have to be overly designed"): somebody's last thirty days,
// one list, newest first: the day, each visit's hours and what on, then a time and a plain line for each thing. The alert opens it, so does
// their page on the desk, and so does Here now over People. Server: src/lib/server/desk-visits.ts, which says what's never in it.

const FIRST = 6;
const MORE = 12;

const at = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dayKey = (t: number) => new Date(t).toDateString();

function dayOf(t: number, now: number): string {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey(t) === dayKey(now)) return "Today";
  if (dayKey(t) === yesterday.toDateString()) return "Yesterday";
  return new Date(t).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}

/** "28 minutes", "1 hr 5 min"; nothing for a visit of a moment. */
function longOf(ms: number): string | null {
  const m = Math.round(ms / 60_000);
  if (m < 1) return null;
  if (m < 60) return m === 1 ? "1 minute" : `${m} minutes`;
  return `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;
}

export function VisitsPage({ id }: { id: string }) {
  const q = useDesk<PersonVisits>(`/people/${id}/visits`);
  const now = useNow(false);
  const [shown, setShown] = useState(FIRST);
  const back = { label: q.data?.name ?? "Person", href: paths.deskItem("person", id) };
  if (q.error)
    return (
      <>
        <DeskHeader title="Visits" back={back} name={null} />
        <EmptyState title="Not here" line={(q.error as Error).message} />
      </>
    );
  if (!q.data)
    return (
      <>
        <DeskHeader title="Visits" back={back} name={null} />
        <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />
      </>
    );
  const p = q.data;
  const visits = p.visits.slice(0, shown);
  const left = p.visits.length - visits.length;
  return (
    <div className="pb-16" data-desk-visits={p.name}>
      <DeskHeader title="Visits" back={back} name={`${p.name}, visits`} />
      <LowerThird
        lead={
          <span className="flex-none shadow-plate">
            <Avatar id={p.id} name={p.name} size={64} colour={colourOf(p.id, p.colour)} />
          </span>
        }
        tag={p.here ? "Here now" : "Visits"}
        tone="you"
        title={p.name}
        detail={p.here || !p.visits.length ? undefined : `Last here ${agoOf(new Date(p.visits[0].to).toISOString(), now)}`}
      />
      <AboutThem about={p.about} came={p.came} />
      {!p.visits.length && <EmptyState title={`Nothing in ${p.days} days`} line="Once they open the site, it's here." />}
      {visits.map((v, i) => {
        const first = !i || dayKey(visits[i - 1].from) !== dayKey(v.from);
        const on = !i && p.here;
        const about = [on ? null : longOf(v.to - v.from), v.devices.join(" and ") || null, v.place].filter(Boolean).join(" · ");
        return (
          <Section key={v.from} title={first ? dayOf(v.from, now) : undefined} className={first ? "" : "!mt-5"}>
            <div data-visit className="flex flex-wrap items-baseline justify-between gap-x-3 pb-2">
              <b className="text-row font-semibold">{on ? `Since ${at(v.from)}` : at(v.from) === at(v.to) ? at(v.from) : `${at(v.from)} to ${at(v.to)}`}</b>
              {about && <span className="text-detail text-muted-foreground">{about}</span>}
            </div>
            <ul className="border-b border-border">
              {v.lines.map((l, k) => (
                <li key={k} data-visit-line className="flex gap-3 border-t border-border py-2.5">
                  <time dateTime={new Date(l.at).toISOString()} className="w-[68px] flex-none text-detail leading-[1.45] tabular-nums text-muted-foreground">
                    {at(l.at)}
                  </time>
                  <span className="min-w-0 flex-1 text-row leading-snug [overflow-wrap:anywhere]">{l.text}</span>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
      {left > 0 && (
        <div className="px-4">
          <button
            type="button"
            data-visits-more
            onClick={() => setShown((n) => n + MORE)}
            className="nd-press mt-5 flex h-12 w-full items-center justify-center rounded-[3px] bg-card text-body-small font-bold outline-1 -outline-offset-1 outline-input"
          >
            Show earlier visits
          </button>
        </div>
      )}
      {p.visits.length > 0 && left <= 0 && <p className="mt-5 px-4 text-detail leading-snug text-muted-foreground">That&rsquo;s everything from the last {p.days} days.</p>}
    </div>
  );
}

/** On their page on the desk: the way to it. */
export function VisitsRow({ id, you, activeAt }: { id: string; you: boolean; activeAt: string | null }) {
  return (
    <div className="border-y border-border">
      <DeskRow data="visits" href={paths.deskVisits(id)} lead={<IconLead icon={Footprints} />} title={you ? "What you've been doing" : "What they've been doing"} line={you ? "Your visits, as another site admin sees them" : activeAt ? `Last here ${agoOf(activeAt)}` : "Never been here"} />
    </div>
  );
}

/** Who's here now, over everybody (People): each opens what they've been doing. Nobody here, nothing said. */
export function HereNowList() {
  const q = useDesk<{ here: HereNow[] }>("/people/here");
  const here = q.data?.here ?? [];
  if (!here.length) return null;
  return (
    <Section title="Here now" className="mt-4">
      <div data-here-now className="border-b border-border">
        {here.map((p) => (
          <NavLink key={p.id} href={paths.deskVisits(p.id)} data-here={p.name} className="nd-press flex min-h-[62px] items-center gap-3 border-t border-border py-2.5 first:border-t-0">
            <Avatar id={p.id} name={p.name} size={40} colour={colourOf(p.id, p.colour)} />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-row font-semibold leading-snug">{p.name}</b>
              {p.on && <small className="mt-0.5 line-clamp-2 block text-detail leading-snug text-muted-foreground">{p.on}</small>}
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </NavLink>
        ))}
      </div>
    </Section>
  );
}
