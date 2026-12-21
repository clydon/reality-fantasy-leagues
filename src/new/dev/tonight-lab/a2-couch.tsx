"use client";

// Tonight A 2.0 (docs/design-round/tonight-a2/: the spec, the first view, the shape): the couch-first Tonight the user picked (A),
// remade with the parts they chose from the other directions (2026-12-21 11:30): the full-method A's plain answer line and named couch,
// this A's season strip (now zoomed in and swiped, 11:50), recap cards that say who went out with the box score one tap down, the
// couch's talk, trivia always on, B's roster and Gone (small greyed faces) and Best on the night, B's final order at the end, and the
// season's stats with whole names. Dev only (the lab).
import { useSeasonStats } from "../../data";
import { useMe } from "../../session";
import { Avatar, useNow } from "../../ui/bars";
import type { ShowData } from "../../screens/show-space";
import { first, type Lab } from "./data";
import { ArtField, Due, GlassBar, Head, MarkDoor, RollWords, WatchRow } from "./parts";
import { LastOnTheCouch } from "./a-couch";
import { EpisodeFocus, SeasonStrip } from "./a2-strip";
import { A2Pager } from "./a2-pager";
import { BestOnTheNight, FinalOrder, Roster, StatsBoard, Trivia } from "./a2-sections";
import { Enter, Rise } from "./motion";

/** The answer, in two lines: what's next and when (caps, the title's size), then where you are and how long until. */
export function answerOf(lab: Lab, now: number): { big: string; door: string; after: string | null } {
  const total = lab.show.total;
  if (lab.stage === "complete") return { big: "The season's over", door: `Watched all ${total}`, after: null };
  const door = lab.mark ? `Watched Ep ${lab.mark}` : "Not started";
  const n = lab.next;
  if (!n) return { big: lab.mark ? `Ep ${lab.mark + 1} · date to come` : "Date to come", door, after: null };
  // Behind the airings (Sam): the next one for you is already out.
  if (n.n > lab.mark + 1) return { big: `Ep ${lab.mark + 1} is out`, door, after: `Ep ${n.n} airs ${when(n.at, now)}` };
  const name = n.n === 1 ? "Premiere" : `Ep ${n.n}`;
  if (n.live) return { big: `${name} · on now`, door, after: null };
  if (n.at == null) return { big: `${name} · date to come`, door, after: null };
  // Tonight: the episode and "tonight" carry the title; the hour and how long until go on the line under it.
  if (new Date(n.at).toDateString() === new Date(now).toDateString()) return { big: `${name} tonight`, door, after: `${clock(n.at)} · ${until(n.at, now)}` };
  return { big: `${name} · ${when(n.at, now)}`, door, after: until(n.at, now) };
}

const clock = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");

/** How long until, in words a glance reads ("in 3 hr 2 min", "in 6 days"), never a bare clock like "3:01:36". */
function until(at: number, now: number): string {
  const ms = Math.max(0, at - now);
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 30) return `in ${Math.round(ms / 86_400_000)} days`;
  if (h >= 1) return `in ${h} hr${m ? ` ${m} min` : ""}`;
  return `in ${Math.max(1, m)} min`;
}

/** "Tonight 8 PM", "Wed 8 PM", "Wed Dec 23 8 PM" (more than a week off). */
function when(at: number | null, now: number): string {
  if (at == null) return "date to come";
  const d = new Date(at);
  const time = clock(at);
  if (d.toDateString() === new Date(now).toDateString()) return `tonight ${time}`;
  const days = (at - now) / 86_400_000;
  const day = d.toLocaleDateString("en-US", days < 6.5 ? { weekday: "short" } : { weekday: "short", month: "short", day: "numeric" }).replace(",", "");
  return `${day} ${time}`;
}

export function CouchDirection2({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const now = useNow(true);
  const a = answerOf(lab, now);
  const stats = useSeasonStats(seasonId, show.couch?.id ?? null, null, show.known);
  const complete = lab.stage === "complete";
  const night = lab.next?.at ? new Date(lab.next.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "") : null;
  return (
    <EpisodeFocus start={lab.last?.number ?? null}>
      {/* At least the phone's height less the moves and the tab bar (PFD R5, the check: the recap's headline peeking in the first
          view said the night's departure a second time), the strip at its foot and the show's art in the room above it. */}
      <ArtField show={show} wash="side" className={`flex flex-col pb-3 ${show.movesDue > 0 ? "min-h-[calc(100svh-300px)]" : "min-h-[calc(100svh-200px)]"}`}>
        <GlassBar title={`${lab.show.name}${lab.show.season ? ` ${lab.show.season}` : ""}`} />
        <div className="px-4 pt-4" data-a2-answer>
          {/* The answer first, at the title's size (PFD R1): the next episode and when. */}
          <h1 className="type-title [text-shadow:0_2px_20px_rgba(0,0,0,.45)]">
            <Rise delay={0.05}>{a.big}</Rise>
          </h1>
          <Enter delay={0.16} y={6} className="mt-1 flex flex-wrap items-center gap-x-2">
            {a.after && <span className="type-row text-white/85">{a.after.replace(/^./, (c) => c.toUpperCase())} ·</span>}
            <MarkDoor show={show} className="text-white">
              <RollWords text={a.door} delay={0.3} />
            </MarkDoor>
          </Enter>
        </div>
        <div className="mt-auto">
          <SeasonStrip show={show} lab={lab} now={now} />
          <CouchWords show={show} lab={lab} />
        </div>
      </ArtField>
      <div className="mt-3">
        <Due show={show} />
      </div>
      {!complete && lab.next && (
        <div className="mt-1 px-4">
          <WatchRow n={lab.next.n} sub={lab.next.live ? "On now, with the couch" : night ? `Opens at ${night}, with the couch` : "Opens at airtime"} />
        </div>
      )}
      {complete && <FinalOrder lab={lab} open={open} seasonId={seasonId} />}
      {lab.last && (
        <section className="mt-8">
          <Head className="px-4" aside={lab.seen.length > 1 ? `${lab.seen.length} episodes · swipe back` : undefined}>
            Last time
          </Head>
          <A2Pager lab={lab} open={open} className="mt-3" />
        </section>
      )}
      {lab.last && <LastOnTheCouch show={show} lab={lab} />}
      <Trivia show={show} lab={lab} />
      {!complete && <Roster show={show} lab={lab} open={open} />}
      {lab.last && <BestOnTheNight lab={lab} open={open} />}
      <StatsBoard d={stats.data ?? null} lab={lab} open={open} complete={complete} />
    </EpisodeFocus>
  );
}

/** The couch in words under the strip (PFD R4: once as a picture, once in words): who's with you in one sentence, then a named line for
 *  each person elsewhere ("Sam · Ep 6 · 2 behind"; ahead of you, a face and a number only). */
function CouchWords({ show, lab }: { show: ShowData; lab: Lab }) {
  const me = useMe();
  const mine = lab.mark;
  const people = (show.people ?? []).filter((p) => p.userId !== me.id && (p.watching || p.playing.length));
  if (!people.length) return null;
  const level = people.filter((p) => (p.seen ?? 0) === mine);
  const elsewhere = people.filter((p) => (p.seen ?? 0) !== mine).sort((a, b) => (a.seen ?? 0) - (b.seen ?? 0));
  const names = (ps: typeof people) => {
    const n = ps.map((p) => first(p.name));
    return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0];
  };
  const together = !mine
    ? `${names(level)} ${level.length === 1 ? "hasn't" : "haven't"} started either`
    : lab.stage === "complete"
      ? `${names(level)} ${level.length === 1 ? "has" : "have"} seen the finale too`
      : `${names(level)} ${level.length === 1 ? "is" : "are"} with you on ${mine}`;
  return (
    <Enter delay={0.7} y={4} className="mt-2.5 px-4" data-a2-couch>
      {level.length > 0 && <p className="type-small text-white/85">{together}</p>}
      {elsewhere.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1">
          {elsewhere.map((p) => {
            const at = p.seen ?? 0;
            const gap = Math.abs(at - mine);
            return (
              <li key={p.userId} className="flex items-center gap-2 type-small text-white/85">
                <Avatar id={p.userId} name={p.name} size={20} />
                <span>
                  <b className="font-semibold text-white">{first(p.name)}</b> · {at ? `Ep ${at}` : "not started"} · {gap} {at < mine ? "behind" : "ahead"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Enter>
  );
}
