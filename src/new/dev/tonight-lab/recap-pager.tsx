"use client";

// The last episode, led by its write-up, and every episode before it you've seen one swipe back (the user, 2026-12-21: "recap of the
// last episode, maybe swipe between recaps you already seen, highlight moments/stats"). One card an episode, oldest to newest, opening
// on your last: the one before it peeks at the left edge, and arrows and the episode numbers under the cards say there's more (a swipe
// is plain to see or it isn't there). Never past your mark: only episodes you've seen are cards. Each card works whoever left: nobody
// (Below Deck), one, several (a double boot), or the finale's finalists and winner, who never read as gone. Dev only (the lab).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Crown } from "lucide-react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { m } from "@/components/motion";
import { aired, first, names, nth, type Lab } from "../../show/tonight/data";
import { Photo, Tag } from "../../show/tonight/parts";
import { EASE, STEP, T, useLook } from "../../show/tonight/motion";

// The swipe's depth (the motion pass): each card's place on the rail is its own timeline (a scroll-driven view timeline, so it
// follows the finger exactly and runs off the main thread): the card you're on is whole, the one peeking at the edge steps back
// (dimmer, a touch smaller, its outer edge held where it was so the peek stays the same width). Transform and opacity only; none
// under reduced motion, and a browser without view timelines simply shows every card whole.
const DEPTH = `
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    [data-recap-depth] > article { animation: recap-depth linear both; animation-timeline: view(inline); }
  }
}
@keyframes recap-depth {
  0% { opacity: .5; transform: translateX(-9px) scale(.95); }
  40%, 58% { opacity: 1; transform: none; }
  100% { opacity: .5; transform: translateX(9px) scale(.95); }
}`;

type Out = NonNullable<EpisodeRow["out"]>[number];

/** How someone left, in the show's order: the winner crowned, a finalist kept in colour, everyone else out. */
const kind = (c: Out): "won" | "final" | "out" => (c.place === 1 ? "won" : !c.knocked || /final tribal|jury|runner/i.test(c.method ?? "") ? "final" : "out");

export function RecapPager({ lab, open, className = "" }: { lab: Lab; open: (name: string) => void; className?: string }) {
  const cards = lab.seen;
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(cards.length - 1);
  const { active, reduced } = useLook();
  // The episodes you've swiped to (each one's highlights cascade in the first time it arrives, never again in this look).
  const [arrived, setArrived] = useState<Set<number>>(() => new Set());
  // Open on the newest (the last episode you've seen), before the first paint.
  useLayoutEffect(() => {
    const el = rail.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [cards.length]);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const onScroll = () => {
      const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth;
      setAt(Math.max(0, Math.min(cards.length - 1, Math.round((el.scrollLeft + 18) / (w + 10)))));
    };
    // A card has arrived when the rail comes to rest on it (the critique: an arrow's jump across three cards spent their cascades
    // unseen); the first card you open on never counts.
    let start = el.scrollLeft;
    const onEnd = () => {
      if (Math.abs(el.scrollLeft - start) < 4) return;
      start = el.scrollLeft;
      const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth;
      const i = Math.max(0, Math.min(cards.length - 1, Math.round((el.scrollLeft + 18) / (w + 10))));
      setArrived((s) => (s.has(i) ? s : new Set(s).add(i)));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", onEnd);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", onEnd);
    };
  }, [cards.length]);
  // The rail stands as tall as the card you're on (a short card leaves no hollow under it; the peeking ones are only their edges).
  useLayoutEffect(() => {
    const el = rail.current;
    const card = el?.children[at] as HTMLElement | undefined;
    if (el && card) el.style.height = `${card.offsetHeight + 4}px`;
  });
  const go = (i: number) => {
    const el = rail.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 34, behavior: "smooth" });
  };
  if (!cards.length) return null;
  return (
    <div className={className} data-recap-pager>
      {active && <style>{DEPTH}</style>}
      <div ref={rail} data-recap-depth={active ? "" : undefined} className="flex snap-x snap-mandatory items-start gap-2.5 overflow-y-hidden overflow-x-auto transition-[height] duration-300 ease-[cubic-bezier(.16,1,.3,1)] scroll-pl-[34px] px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Episodes you've seen" role="group">
        {cards.map((e, i) => (
          <RecapCard key={e.number} e={e} title={lab.titles[e.number] ?? null} moments={lab.moments[e.number] ?? []} open={open} arrive={active && !reduced && arrived.has(i)} />
        ))}
        {/* Room after the last card, so it can stand where every card stands (the one before it peeking at the left). */}
        <span aria-hidden className="w-3 flex-none" />
      </div>
      {cards.length > 1 && (
        <div className="mt-2 flex items-center gap-1 px-2">
          <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label={at > 0 ? `Episode ${cards[at - 1].number}` : "No earlier episode"} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] text-foreground disabled:text-muted-foreground/40">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <ol className="flex min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden">
            {cards.map((e, i) => {
              // The first, the last and the four around where you are; a gap says so (an ellipsis), never a jump in the numbers.
              const shown = (k: number) => Math.abs(k - at) <= 2 || k === 0 || k === cards.length - 1;
              if (!shown(i)) return shown(i - 1) ? <li key={e.number} aria-hidden className="px-0.5 text-muted-foreground">…</li> : null;
              return (
              <li key={e.number}>
                <button type="button" onClick={() => go(i)} aria-current={i === at ? "true" : undefined} aria-label={`Episode ${e.number}`} className={`nd-press grid h-11 min-w-8 place-items-center rounded-[3px] px-1 type-num text-num-row ${i === at ? "text-foreground" : "text-muted-foreground"}`}>
                  <span className="relative pb-1">
                    {e.number}
                    {/* Where you are, gliding from number to number with the swipe (one mark, moved: never two at once). */}
                    {i === at && (active ? <m.i aria-hidden layoutId="recap-at" className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" transition={{ duration: T.standard, ease: EASE }} /> : <i aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />)}
                  </span>
                </button>
              </li>
              );
            })}
          </ol>
          <button type="button" onClick={() => go(at + 1)} disabled={at === cards.length - 1} aria-label={at < cards.length - 1 ? `Episode ${cards[at + 1].number}` : "Your last episode"} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] text-foreground disabled:text-muted-foreground/40">
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

/** One episode: when and what it's called, its headline and write-up, who left, what stood out, the best of the night. */
function RecapCard({ e, title, moments, open, arrive }: { e: EpisodeRow; title: string | null; moments: Lab["moments"][number]; open: (name: string) => void; arrive: boolean }) {
  const [more, setMore] = useState(false);
  const outs = e.out ?? [];
  const gone = outs.filter((c) => kind(c) === "out");
  const ends = outs.filter((c) => kind(c) !== "out").sort((a, b) => (a.place ?? 9) - (b.place ?? 9));
  const highs = (e.happened ?? []).filter((h) => h.winners.length);
  const top = (e.scorers ?? []).slice(0, 3);
  return (
    <article className="w-[calc(100%-40px)] flex-none snap-start rounded-[4px] bg-card px-4 pb-4 pt-3.5 outline-1 -outline-offset-1 outline-border">
      {/* The headline leads; without one, the episode's title; without that, its number (never said twice). */}
      <h3 className="type-caption text-headline-card leading-[1.02]">{e.headline ?? (title ? `“${title}”` : `Episode ${e.number}`)}</h3>
      <p className="mt-1 type-small text-muted-foreground">
        {[`Episode ${e.number}`, e.headline && title ? `“${title}”` : null, aired(e.airAt)].filter(Boolean).join(" · ")}
      </p>
      {e.summary ? (
        <div className="mt-2">
          <p className={`type-body leading-[1.5] text-foreground/90 ${more ? "" : "line-clamp-5"}`}>{e.summary}</p>
          {!more && e.summary.length > 260 && (
            <button type="button" onClick={() => setMore(true)} className="nd-press -ml-1 mt-0.5 h-11 px-1 type-row underline decoration-1 underline-offset-4">
              Read it all
            </button>
          )}
        </div>
      ) : (
        <p className="mt-2 type-small text-muted-foreground">No write-up for this one yet.</p>
      )}
      <div className="mt-3 border-t border-border pt-3">
        {ends.length > 0 && (
          <ul className="mb-2 flex flex-col gap-2">
            {ends.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => open(c.name)} className="nd-press flex min-h-11 w-full items-center gap-2.5 text-left">
                  <Photo c={c} size={40} />
                  <span className="min-w-0 flex-1">
                    <b className="block type-row">{c.name}</b>
                    <small className="block type-small text-muted-foreground">{kind(c) === "won" ? "Won the season" : `Finalist · ${c.place ? nth(c.place) : ""}`}</small>
                  </span>
                  {kind(c) === "won" ? <Crown className="size-5 text-good" aria-label="Winner" /> : <Tag tone="quiet">Finalist</Tag>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {gone.length ? (
          <ul className="flex flex-col gap-2">
            {gone.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => open(c.name)} className="nd-press flex min-h-11 w-full items-center gap-2.5 text-left">
                  <Photo c={c} size={40} gone />
                  <span className="min-w-0 flex-1">
                    <b className="block type-row">{c.name}</b>
                    <small className="block type-small text-muted-foreground">{[c.method, c.place ? `${nth(c.place)}` : null].filter(Boolean).join(" · ")}</small>
                  </span>
                  <Tag tone="live">Out</Tag>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          !ends.length && <p className="type-row text-muted-foreground">Nobody left this episode</p>
        )}
      </div>
      {(highs.length > 0 || top.length > 0 || moments.length > 0) && (
        // The night's highlights, as a list arriving as a list the first time you swipe to the episode (a micro cascade, its rows a
        // beat apart from the card's landing): re-keyed once, so it plays once.
        <dl key={arrive ? "arrived" : "here"} className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
          {highs.map((h, k) => (
            <Cascade key={h.label} i={k} play={arrive} className="flex items-start gap-3">
              <dt className="w-[76px] flex-none pt-0.5 type-label text-muted-foreground">{h.label}</dt>
              <dd className="min-w-0 flex-1 type-row">{names(h.winners.map((w) => (w.members ? w.name : first(w.name))), 3)}</dd>
            </Cascade>
          ))}
          {moments.length > 0 && (
            <Cascade i={highs.length} play={arrive} className="flex flex-col gap-1.5">
              {moments.map((m) => (
                <div key={m.label} className="type-row">
                  <dt className="inline text-muted-foreground">{m.label}: </dt>
                  <dd className="inline">{names(m.who, 3)}</dd>
                </div>
              ))}
            </Cascade>
          )}
          {top.length > 0 && (
            <Cascade i={highs.length + 1} play={arrive} className="flex items-start gap-3">
              <dt className="w-[76px] flex-none pt-0.5 type-label text-muted-foreground">Most points</dt>
              <dd className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">
                {top.map((s) => (
                  <span key={s.name} className="type-row">
                    {first(s.name)} <span className="type-num text-num-row">{s.points}</span>
                  </span>
                ))}
              </dd>
            </Cascade>
          )}
        </dl>
      )}
    </article>
  );
}

/** One highlight row arriving: up 6px and in, a micro cascade's beat after the one before (the budget stays under 200ms). */
function Cascade({ i, play, className, children }: { i: number; play: boolean; className?: string; children: React.ReactNode }) {
  return (
    <m.div className={className} initial={play ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: T.quick + 0.04, delay: 0.08 + i * STEP.micro * 1.5, ease: EASE }}>
      {children}
    </m.div>
  );
}
