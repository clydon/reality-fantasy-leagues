"use client";

// Start a room: what are you watching? (docs/design-round/guests-shape.md, "Start a room"; drawn in the lab: tonight.tsx.) The games on now or
// within the hour, every sport's, then finished ones to play back together, which are football's alone. A show is the search.
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import type { GameOn } from "../../../rooms/src/protocol";
import { bySport, gameOf, saidOf, type Card } from "../board";
import { Fit, Halves } from "../parts";
import { leagueName } from "../sports";

const HOUR = 3_600_000;
/** The half hour after a game should have begun, it still might. */
const LATE_MS = 30 * 60_000;
export { gameOf };

export function StartRoom({ list, busy, why, onBack, onPick }: { /** Null while ESPN's being asked. */ list: { live: Card[]; back: Card[]; next: Card[] } | null; /** The one that's being opened. */ busy: string | null; /** Why there's no room. */ why: string | null; onBack: () => void; onPick: (c: Card) => void }) {
  const [now] = useState(() => Date.now());
  useEffect(() => void scrollTo(0, 0), []);
  const soon = (list?.next ?? []).filter((c) => c.starts - now < HOUR && c.starts > now - LATE_MS);
  const later = (list?.next ?? []).find((c) => c.starts - now >= HOUR);
  const nothing = list && !list.live.length && !soon.length;
  return (
    <main data-start-room={list ? "list" : "looking"} className="dark min-h-[100svh] bg-[#06080c] pb-[calc(28px+env(safe-area-inset-bottom,0px))] text-white">
      <button type="button" data-back onClick={onBack} className="nd-press flex h-12 items-center gap-1 px-3 pt-[env(safe-area-inset-top,0px)] text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
        <ChevronLeft className="size-5" aria-hidden />
        Back
      </button>
      <div className="px-4">
        <h1 className="type-title mb-4 mt-1">
          <Fit max={64}>What are you watching?</Fit>
        </h1>
        <p className="-mt-1.5 mb-5 text-body text-white/85">Tap a game. You get four letters to send.</p>
        {why && (
          <p role="alert" className="gl-in mb-4 rounded-[3px] bg-white/[.14] px-3.5 py-3 text-body font-semibold leading-snug">
            {why}
          </p>
        )}
        <Part title="On now" live cards={list?.live} busy={busy} onPick={onPick} />
        <Part title="In the next hour" soon cards={soon} busy={busy} onPick={onPick} />
        {!list && <p role="status" className="text-body text-white/85">Looking for what’s on</p>}
        {nothing && <p className="mb-6 text-body text-white/85">{later ? `Nothing’s on right now. Next is ${later.teams.map((t) => t.name).join(" at ")}, ${later.when.replace(/^T/, "t")}.` : "Nothing’s on right now."}</p>}
        <Part title={nothing ? "Play one back together" : "Or play one back together"} line="A replay of the whole game in 20 minutes. No TV needed" cards={list?.back.slice(0, 4)} busy={busy} onPick={onPick} />
      </div>
    </main>
  );
}

function Part({ title, line, soon = false, live = false, cards, busy, onPick }: { title: string; line?: string; soon?: boolean; live?: boolean; cards: Card[] | undefined; busy: string | null; onPick: (c: Card) => void }) {
  if (!cards?.length) return null;
  // A night with several sports is a sport at a time, each under its name.
  const sports = bySport(cards);
  const several = sports.length > 1;
  return (
    <section className="gl-fade mb-7">
      <h2 className={`gl-20 flex items-center gap-2 font-bold ${line ? "" : "mb-2.5"}`}>
        {live && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
        {title}
      </h2>
      {line && <p className="mb-2.5 mt-0.5 text-body-small text-white/85">{line}</p>}
      {sports.map(([league, games]) => (
        <div key={league} className="[&+&]:mt-4">
          {several && <h3 className="mb-1.5 text-row font-bold">{leagueName(league)}</h3>}
          <ul className="grid grid-cols-2 gap-1.5">
            {games.map((c, i) => {
              const wide = i === 0 && games.length % 2 === 1;
              return (
                <li key={c.event} className={wide ? "col-span-2" : ""}>
                  <button type="button" data-watching={c.event} disabled={!!busy} onClick={() => onPick(c)} className={`nd-press relative isolate flex h-full w-full flex-col justify-end overflow-hidden rounded-[3px] px-3 py-2.5 text-left transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${wide ? "min-h-[92px]" : "min-h-[84px]"} ${busy && busy !== c.event ? "opacity-45" : ""}`}>
                    <Halves teams={c.teams} />
                    <b className={`type-caption flex-none leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)] ${wide ? "gl-26" : "gl-20 line-clamp-2"}`}>{c.teams.map((t) => t.name).join(" at ")}</b>
                    <span className="mt-1.5 text-detail font-semibold">{busy === c.event ? "Opening it" : ((w) => (several ? w : saidOf(c, w)))(soon ? c.when.replace(/^Today, /, "Starts at ") : c.when)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
