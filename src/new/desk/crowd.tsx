"use client";

import { useState, type ReactNode } from "react";
import { DoorOpen, Globe, MapPin, Smartphone, type LucideIcon } from "lucide-react";
import { deviceSaid, fromSaid, localeSaid, placeSaid, zoneSaid, type About } from "@/lib/whereabouts";
import type { Counted, Crowd } from "@/lib/server/desk-crowd";
import { paths } from "../routes";
import { EmptyState } from "../ui/parts";
import { useDesk } from "./data";
import { dateOf, DeskHeader, Section, TallyRow } from "./parts";

// Who people are, as far as their phones say (server/whereabouts.ts: what's kept, how long, and that site admins alone see it): one person's on their page and over their Visits, and everybody's together at
// Find › People › All together. Small numbers are said as they are, people and never percentages, and whoever hasn't said is counted as that.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Fact({ icon: Icon, name, data, children, more }: { icon: LucideIcon; name: string; data: string; children: ReactNode; more?: ReactNode }) {
  return (
    <div data-about-fact={data} className="flex gap-3 border-t border-border py-2.5 first:border-t-0">
      <dt className="flex-none pt-px">
        <Icon className="size-5 text-muted-foreground" aria-hidden />
        <span className="sr-only">{name}</span>
      </dt>
      <dd className="min-w-0 flex-1 text-row font-semibold leading-snug [overflow-wrap:anywhere]">
        {children}
        {more && <span className="block text-detail font-normal text-muted-foreground">{more}</span>}
      </dd>
    </div>
  );
}

/** One person: roughly where, how their phone's set, what it is, and how they came. What nobody knows isn't there; with nothing at all, that it comes. */
export function AboutThem({ about, came }: { about: About | null; came: string | null }) {
  const place = about && placeSaid(about);
  const [language, zone, device] = about ? [localeSaid(about.locale), zoneSaid(about.tz), deviceSaid(about.device, about.app)] : [];
  // An invite says how they came by itself; the site it was tapped on is beside it.
  const site = about && fromSaid(about.cameFrom);
  if (!about && !came) return <p data-about="none" className="mt-3 px-4 text-detail leading-snug text-muted-foreground">Where they are and what they&rsquo;re on comes with their next visit.</p>;
  return (
    <dl data-about="some" className="mx-4 mt-3 rounded-[4px] bg-card px-3.5 py-1">
      {place && (
        <Fact icon={MapPin} name="Where" data="place" more="Roughly, by their connection">
          {place}
        </Fact>
      )}
      {(language || zone) && (
        <Fact icon={Globe} name="Language and time" data="language" more={language && zone}>
          {language ?? zone}
        </Fact>
      )}
      {device && (
        <Fact icon={Smartphone} name="On" data="device">
          {device}
        </Fact>
      )}
      {(came || site) && (
        <Fact icon={DoorOpen} name="How they came" data="came" more={came && site && !came.startsWith("From") ? site : null}>
          {came ?? site}
        </Fact>
      )}
    </dl>
  );
}

const SHOWN = 8;

/** The most first, each a bar on one scale; past eight, the rest on a tap. */
function Tally({ title, rows, note }: { title: string; rows: Counted[]; note?: ReactNode }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <Section title={title}>
      <div data-crowd-tally={title} className="-mt-1">
        {shown.map((r) => (
          <TallyRow key={r.name} data={r.name} name={r.name} n={r.n} of={rows[0].n} note={null} />
        ))}
      </div>
      {rows.length > shown.length && (
        <button type="button" data-crowd-all onClick={() => setAll(true)} className="mt-1 inline-flex min-h-11 items-center text-body-small font-bold underline decoration-input underline-offset-[3px]">
          {rows.length - shown.length} more
        </button>
      )}
      {note && <p className="mt-2 text-detail leading-snug text-muted-foreground">{note}</p>}
    </Section>
  );
}

const hourSaid = (h: number) => (h === 0 ? "Midnight" : h === 12 ? "Noon" : `${h % 12} ${h < 12 ? "AM" : "PM"}`);
const HIGH = 96;

/** The day by the hour: a column each, the busiest said till another's tapped. */
function Hours({ hours }: { hours: number[] }) {
  const all = hours.reduce((a, n) => a + n, 0);
  const most = Math.max(...hours);
  const [at, setAt] = useState<number | null>(null);
  if (!all) return null;
  const on = at ?? hours.indexOf(most);
  return (
    <Section title="When they come">
      <p data-crowd-hour={on} aria-live="polite" className="text-row font-semibold">
        {hourSaid(on)} <span className="font-normal text-muted-foreground">· {plural(hours[on], "visit", "visits")}</span>
      </p>
      <div className="mt-3 flex items-end border-b border-input" style={{ height: HIGH }} onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}>
        {hours.map((n, h) => (
          <button
            key={h}
            type="button"
            data-hour={h}
            aria-label={`${hourSaid(h)}: ${plural(n, "visit", "visits")}`}
            aria-pressed={h === on}
            onClick={() => setAt(h)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setAt(h)}
            className="flex h-full min-w-0 flex-1 items-end justify-center px-px focus-visible:outline-2 focus-visible:outline-foreground"
          >
            <span className={`block w-full max-w-[20px] rounded-t-[2px] ${h === on ? "bg-foreground" : "bg-foreground/40"}`} style={{ height: n ? Math.max(3, (n / most) * (HIGH - 4)) : 0 }} />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 grid grid-cols-4 text-detail text-muted-foreground">
        {[0, 6, 12, 18].map((h) => (
          <span key={h}>{hourSaid(h)}</span>
        ))}
      </div>
      <p className="mt-2 text-detail leading-snug text-muted-foreground">
        {plural(all, "visit", "visits")} in thirty days, each by that person&rsquo;s own clock.{all < 30 ? " Too few to lean on yet." : ""}
      </p>
    </Section>
  );
}

export function CrowdPage() {
  const q = useDesk<Crowd>("/people/crowd");
  const back = { label: "People", href: paths.deskPeople() };
  if (!q.data)
    return (
      <>
        <DeskHeader title="All together" back={back} />
        {q.error ? <EmptyState title="Not here" line={(q.error as Error).message} /> : <div aria-busy className="mx-4 mt-6 h-64 animate-pulse rounded-[4px] bg-card" />}
      </>
    );
  const c = q.data;
  const placed = c.places.reduce((a, r) => a + r.n, 0);
  const quiet = c.people - placed;
  return (
    <div className="pb-16" data-desk-crowd>
      <DeskHeader title="All together" back={back} />
      <dl className="mt-5 grid grid-cols-3 gap-2 px-4">
        {(
          [
            [c.people, c.people === 1 ? "person" : "people"],
            [c.fresh, "new this week"],
            [c.here, "here this week"],
          ] as const
        ).map(([n, what]) => (
          <div key={what} data-crowd={what} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-detail leading-snug text-muted-foreground">{what}</dt>
            <dd className="type-num text-headline-card leading-none">{n}</dd>
          </div>
        ))}
      </dl>
      {!c.said && <EmptyState title="Nothing said yet" line="Where people are and what they're on comes in with each one's next visit." />}
      <Tally title="Where they are" rows={c.places} note={quiet > 0 ? `${plural(quiet, "person hasn’t", "people haven’t")} said yet: it comes with their next visit.` : null} />
      <Tally title="What they’re on" rows={c.devices} note={c.said ? `${c.installed ? plural(c.installed, "has", "have") : "Nobody has"} the app installed.` : null} />
      <Tally title="How they came" rows={c.ways} note={c.since ? `Accounts made since ${dateOf(c.since)}.` : null} />
      <Hours hours={c.hours} />
      {c.languages.length > 1 && <Tally title="Their language" rows={c.languages} />}
    </div>
  );
}
