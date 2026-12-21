"use client";

// Direction A, "The couch" (the Impeccable-only Tonight pass: the roll's lead, the Couch Living Room structure). The show is had with
// friends, so Tonight opens on the couch riding the season: every episode a tick across the art's foot, each one's boot under it,
// each person's face standing on the episode they're up to (the signature: the couch as a course over the season's terrain). Then
// what's yours to do, then the last episode as the couch had it (their words, their GIFs) before what happened in it.
import { useLayoutEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { m } from "@/components/motion";
import { useCouchChat } from "../../data";
import { useMe } from "../../session";
import { Avatar, useNow } from "../../ui/bars";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { EpisodeGifStrip, showLabel } from "../../show/react";
import { EpisodeExtras } from "../../show/night";
import { StatOfTheWeek, StatsCard } from "../../show/stats";
import type { ShowData } from "../../screens/show-space";
import { countdown, first, whereWords, type Lab } from "../../show/tonight/data";
import { RecapPager } from "./recap-pager";
import { ArtField, Due, FinalsLine, GlassBar, Head, MarkDoor, Photo, RollWords, Tag, WatchRow } from "../../show/tonight/parts";
import { ColourShift, Draw, EASE, Enter, Rise, STEP, T, useLook } from "../../show/tonight/motion";

export function CouchDirection({ show, lab, open }: { show: ShowData; lab: Lab; open: (name: string) => void }) {
  const seasonId = show.header!.seasonId;
  const last = lab.last;
  const now = useNow(true);
  const where = whereWords(lab, now);
  const night = lab.next?.at ? countdown(lab.next.at, now) : null;
  return (
    <>
      <ArtField show={show} wash="side" className="min-h-[352px] pb-4">
        <GlassBar />
        <div className="px-4 pt-5">
          <h1 className="type-title [text-shadow:0_2px_20px_rgba(0,0,0,.45)]">
            <Rise>{lab.show.name}</Rise>
          </h1>
          <Enter delay={0.08} y={6}>
            <p className="mt-1.5 type-row text-white/85">Season {lab.show.season}</p>
          </Enter>
          {/* The first answer: where you are, then what's next and when (the user, 2026-12-21). Its number rolls up from your last
              look's (motion.tsx): the answer says you moved, not only where you are. */}
          <Enter delay={0.14} y={6}>
            <MarkDoor show={show} className="mt-3 text-white">
              <RollWords text={where.watched} delay={0.3} />
            </MarkDoor>
          </Enter>
          {where.next && (
            <b className="type-caption block text-headline-card leading-none">
              <Rise delay={0.2}>{where.next}</Rise>
            </b>
          )}
          {where.when && (
            <Enter delay={0.28} y={6}>
              <small className="mt-1 block type-small text-white/80">{where.when}</small>
            </Enter>
          )}
        </div>
        <CouchTrack show={show} lab={lab} />
      </ArtField>
      {lab.stage === "complete" && lab.winner && <Crowned lab={lab} open={open} />}
      <div className="mt-3">
        <Due show={show} />
      </div>
      {lab.stage === "complete" && lab.finals.length > 0 && (
        <div className="mt-3 px-4">
          <FinalsLine lab={lab} seasonId={seasonId} />
        </div>
      )}
      {lab.stage !== "complete" && lab.next && (
        <div className="mt-2 px-4">
          <WatchRow n={lab.next.n} sub={night ? `Opens at ${night.small} · the couch's reactions in step with yours` : "Opens at airtime"} />
        </div>
      )}
      {last && (
        <section className="mt-7">
          <Head className="px-4" aside={lab.seen.length > 1 ? `${lab.seen.length} episodes · swipe back` : undefined}>
            Last time
          </Head>
          <RecapPager lab={lab} open={open} className="mt-3" />
        </section>
      )}
      {last && <LastOnTheCouch show={show} lab={lab} />}
      {last && (
        <div className="mt-6 flex flex-col gap-2.5 px-4">
          <StatOfTheWeek seasonId={seasonId} show={show} />
          <EpisodeExtras show={show} n={last.number} />
        </div>
      )}
      <StatsCard seasonId={seasonId} show={show} />
    </>
  );
}

/**
 * The signature: the season as a row of episodes along the art's foot. An episode you've seen holds who went home in it (their photo,
 * greyed, a red foot); the next is the lit slot; the rest are ticks. Each person's face stands on the episode they're up to, yours
 * ringed in white; nobody's mark ever goes past yours with anything but their face (spoiler-safe: a face, no results).
 */
function CouchTrack({ show, lab }: { show: ShowData; lab: Lab }) {
  const me = useMe();
  const total = lab.show.total || 13;
  const mine = show.seenThrough ?? 0;
  const people = (show.people ?? []).map((p) => ({ id: p.userId, name: p.userId === me.id ? "You" : p.name, at: p.userId === me.id ? mine : (p.seen ?? null), you: p.userId === me.id }));
  const at = new Map<number, typeof people>();
  for (const p of people) if (p.at != null) at.set(p.at, [...(at.get(p.at) ?? []), p].sort((a, b) => Number(b.you) - Number(a.you)));
  // Everyone knocked out in an episode (a double boot is two: the critique), never a finalist or the winner.
  const outAt = new Map(lab.seen.map((e) => [e.number, (e.out ?? []).filter((o) => o.knocked)]));
  const behind = people.filter((p) => !p.you && p.at != null && p.at < mine);
  const level = people.filter((p) => !p.you && p.at === mine);
  const { look, ride, priorMark, priorPeople } = useLook();
  // One episode's step across the track, measured before the first paint (a face rides whole steps).
  const grid = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useLayoutEffect(() => {
    const w = grid.current?.offsetWidth ?? 0;
    setStep(w ? (w + 3) / total : 0);
  }, [total]);
  // The wave across the ticks keeps inside the skill's stagger budget (under half a second) at 13 episodes or 30.
  const wave = Math.min(STEP.micro, 0.36 / Math.max(1, total - 1));
  const ticksDone = 0.2 + wave * (total - 1) + T.quick;
  // The couch's faces ride in one after another (the others first, yours last: the punctuation), each from its last look's mark.
  const riders = people.filter((p) => p.at != null).sort((a, b) => Number(a.you) - Number(b.you));
  const order = new Map(riders.map((p, i) => [p.id, i]));
  const priorOf = (p: (typeof people)[number]) => (p.you ? priorMark : (priorPeople[p.id] ?? null));
  // The news lands with the faces, not after them (the critique: the strip and the riders shouldn't upstage it), and not at the
  // finale, where the winner's bloom is the news and a drain beside it would pull the other way.
  const newsAt = ticksDone;
  const drains = lab.stage !== "complete";
  // A news look (or a ride) waits the one layout pass it takes to measure a step, so each face mounts at its last look's mark.
  const ready = (look !== "news" && !ride) || step > 0;
  return (
    <div className="mt-5 px-4" data-couch-track>
      <div ref={grid} className="grid items-end gap-[3px]" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const here = at.get(n) ?? [];
          return (
            <div key={n} className="flex flex-col items-center gap-[3px]">
              {ready && here.map((p, k) => {
                const from = priorOf(p);
                // At most three episodes' ride (the 1/3 rule: a face never crosses a third of the screen in one move).
                const back = from == null ? 0 : Math.max(-3, Math.min(3, from - n));
                // Only the couch moved: just the faces that moved ride, straight away; everything else is as it was.
                const plays = look === "news" || (ride && back !== 0);
                const delay = (look === "news" ? ticksDone - 0.1 : 0.1) + (order.get(p.id) ?? 0) * STEP.standard;
                return (
                  <m.span
                    key={p.id}
                    className={`rounded-[3px] ${p.you ? "shadow-[0_0_0_2px_#fff]" : "shadow-[0_0_0_2px_rgba(11,14,21,.9)]"}`}
                    style={{ zIndex: 10 - k }}
                    // A face appears where it stood last time, holds a beat there, then rides to where it is now (a face that
                    // hasn't moved just arrives). Reduced: a fade, in place.
                    initial={plays ? { x: back * step, opacity: 0, y: back ? 0 : 6 } : look === "reduced" ? { opacity: 0 } : false}
                    animate={plays && back ? { x: [back * step, back * step, 0], opacity: [0, 1, 1], y: 0 } : { x: 0, y: 0, opacity: 1 }}
                    transition={plays ? (back ? { duration: 0.56, times: [0, 0.3, 1], delay, ease: EASE } : { duration: T.standard, delay, ease: EASE }) : { duration: T.quick }}
                  >
                    <Avatar id={p.id} name={p.name} size={22} />
                  </m.span>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const outs = n <= mine ? (outAt.get(n) ?? []) : [];
          const next = lab.next && n === lab.next.n;
          // The episode you just watched carries the news: who left drains to grey, their red foot drawn after (the departure's
          // weight); nobody leaving draws its quiet dash. Once the faces have arrived, so the news is the last beat.
          const news = look === "news" && drains && n === lab.mark;
          return (
            <div key={n} className="flex flex-col items-center">
              {/* The season drawn in: each tick rising from the art's foot in a wave, left to right (the season's direction). */}
              <m.span
                className="block w-full origin-bottom"
                initial={look === "news" ? { scaleY: 0.2, opacity: 0 } : look === "reduced" ? { opacity: 0 } : false}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ duration: T.quick, delay: look === "news" ? 0.2 + i * wave : 0, ease: EASE }}
              >
                {outs.length ? (
                  // Who left, said as well as shown (the critique: a screen reader heard "Nobody left" and nothing for a boot); two
                  // the same night share the tile, one above the other, and drain together.
                  <span role="img" aria-label={`Episode ${n}: ${outs.map((o) => o.name).join(" and ")} left`} className="relative grid aspect-[3/4] w-full overflow-hidden rounded-[2px] bg-secondary" style={{ gridTemplateRows: `repeat(${Math.min(outs.length, 2)}, minmax(0, 1fr))` }}>
                    {outs.slice(0, 2).map((o) =>
                      o.photo ? (
                        <ColourShift key={o.id} src={o.photo} mode="drain" to={0} delay={newsAt} play={news} className="relative min-h-0" imgClassName={outs.length > 1 ? "object-[50%_18%]" : "object-top"} greyClassName="opacity-55" />
                      ) : (
                        <span key={o.id} className="min-h-0 bg-secondary" />
                      )
                    )}
                    <Draw className="absolute inset-x-0 bottom-0 h-[3px] bg-live" delay={newsAt + 0.3} play={news} />
                  </span>
                ) : (
                  <span role={n <= mine && !next ? "img" : undefined} aria-label={n <= mine && !next ? `Episode ${n}: nobody left` : undefined} className={`relative grid aspect-[3/4] w-full place-items-center rounded-[2px] ${next ? "bg-white/[.16]" : n <= mine ? "bg-white/20" : "bg-white/[.07] outline-1 -outline-offset-1 outline-white/15"}`}>
                    {/* The next episode's lit edge, drawn once the season is in. */}
                    {next && <Draw className="absolute inset-x-0 top-0 h-[2px] bg-white" delay={ticksDone} />}
                    {/* Seen, and nobody left in it (Below Deck most weeks): said, so it never reads as still loading. */}
                    {n <= mine && !next && <Draw className="h-[2px] w-2.5 rounded-[1px] bg-white/70" delay={newsAt} play={news} />}
                  </span>
                )}
              </m.span>
              <span className={`mt-1 type-num text-badge ${next ? "text-white" : n <= mine ? "text-white/80" : "text-white/40"}`}>{n}</span>
            </div>
          );
        })}
      </div>
      <Enter delay={ticksDone + riders.length * STEP.standard} y={4}>
      <p className="mt-2 type-small text-white/80">
        {lab.stage === "complete"
          ? behind.length
            ? `${level.length ? `${level.map((p) => first(p.name)).join(", ")} and you have` : "You've"} seen the finale · ${behind.map((p) => first(p.name)).join(", ")} still watching`
            : "The whole couch has seen the finale"
          : [level.length ? `${level.map((p) => first(p.name)).join(", ")} ${level.length === 1 ? "is" : "are"} with you on ${mine}` : null, behind.length ? `${behind.map((p) => first(p.name)).join(", ")} behind` : null].filter(Boolean).join(" · ")}
      </p>
      </Enter>
    </div>
  );
}

/** The last episode as the couch had it: their newest words about it (never past your mark: the chat folds what isn't yours yet),
 *  the GIFs, and the door into the talk. */
export function LastOnTheCouch({ show, lab }: { show: ShowData; lab: Lab }) {
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const me = useMe();
  const chat = useCouchChat(seasonId, couchId, null);
  const n = lab.last!.number;
  const lines = (chat.data && "messages" in chat.data ? chat.data.messages : []).filter((m) => m.type === "message" && m.text && !m.folded).slice(-3);
  const target = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, name: show.words.names?.[n]?.short };
  return (
    <section className="mt-7 px-4">
      <Head aside={lab.stage === "after" ? "Last night" : lab.stage === "complete" ? "The finale" : undefined}>{`Episode ${n} on the couch`}</Head>
      {!lines.length && <p className="mt-2 type-small text-muted-foreground">{show.solo ? "Just you on this one so far." : "Nobody's said anything about it yet."}</p>}
      {lines.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {lines.map((m) => (
            <li key={m.id} className="flex items-start gap-2.5">
              {m.userId && <Avatar id={m.userId} name={m.name} size={28} />}
              <span className="min-w-0 rounded-[3px] bg-card px-3 py-2">
                <b className="block text-detail font-semibold text-muted-foreground">{m.userId === me.id ? "You" : first(m.name)}</b>
                <span className="block type-body leading-snug">{m.text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <EpisodeGifStrip target={target} ep={show.words.ep} />
      </div>
      {!show.solo && (
        <NavLink href={paths.show(seasonId, "chat")} className="nd-press mt-3 flex h-12 items-center justify-center gap-2 rounded-[4px] font-bold outline-1 -outline-offset-1 outline-edge">
          <MessageCircle className="size-[18px]" aria-hidden />
          Talk about Episode {n}
        </NavLink>
      )}
    </section>
  );
}

/** The season's end: the winner, crowned, on the couch's own page. */
function Crowned({ lab, open }: { lab: Lab; open: (name: string) => void }) {
  const w = lab.winner!;
  // The season's end: the plate rises in under the track, the winner's colour blooms (the bloom is the celebration: no confetti),
  // her name rises, and the green tag snaps in last.
  return (
    <Enter delay={0.55} y={16} duration={T.slow} className="mx-4 mt-1">
      <button type="button" onClick={() => open(w.name)} className="nd-press flex w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left shadow-plate">
        {w.photo ? (
          <span className="relative w-[96px] flex-none overflow-hidden rounded-[2px]">
            <ColourShift src={w.photo} mode="bloom" delay={0.75} className="absolute inset-0" imgClassName="object-top" />
            {w.tribe?.colour && <Draw className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: w.tribe.colour }} delay={1.1} />}
          </span>
        ) : (
          <Photo c={w} className="w-[96px] flex-none" />
        )}
        <span className="flex flex-1 flex-col justify-center gap-1.5 py-3 pl-4 pr-3">
          <Enter as="span" delay={0.9} x={-16} className="self-start">
            <Tag tone="good">Sole Survivor</Tag>
          </Enter>
          <b className="type-caption text-headline-card leading-none">
            <Rise delay={0.7}>{w.name}</Rise>
          </b>
          <small className="type-small text-plate-muted">Season {lab.show.season} · outlasted {lab.cast.length - 1}</small>
        </span>
      </button>
    </Enter>
  );
}
