"use client";

// A real game as its two teams meeting, the hour on the bug between them (docs/design-round/league-games-spec.md, "The look"): the app's own halves
// (sports/team-half.tsx: the couch's picture for a team, or its letters, their colours blending where they meet) at the three sizes these pages have: a
// line of a big day, a night's card, and the last two standing. Whoever's team it is stands by its name, which is all that makes a game between two of
// you yours. A held score says it's hidden and nothing more; once it's over and may be told, whoever lost fades.

import { Seat } from "../../couch/us/seat";
import { useLiveNow, type WeekGame } from "../../data";
import { useOutbox } from "../../outbox";
import { CatchingUp, OLD, STEP } from "../catching-up";
import { teamsClose } from "../matchup/split-bar";
import { periodOf } from "../scorebug";
import { clockOf, dayOf, useGameScore, useNow } from "../scores";
import { facing } from "@/lib/team-look/colours";
import { sportOf } from "@/lib/team-look/draw";
import { SportMark } from "@/lib/team-look/view";
import { HalfLogo, blendOf } from "../team-half";

export interface Fan {
  id: string;
  name: string;
  you?: boolean;
}
const SIZE = {
  strip: { tall: 64, logo: 84, name: "text-body", pad: "px-3 pb-2", bug: "top-2.5 min-w-[78px] px-3 py-1.5", hour: "text-body", face: 20 },
  card: { tall: 104, logo: 128, name: "text-num", pad: "px-3 pb-2.5", bug: "top-4 min-w-[104px] px-4 pb-2 pt-3", hour: "text-num", face: 22 },
  big: { tall: 176, logo: 208, name: "text-headline-card", pad: "px-4 pb-4", bug: "top-7 min-w-[148px] px-6 pb-3 pt-5", hour: "text-headline-card", face: 32 },
} as const;

/** What the bug between them says: the hour, the score, or that it's hidden; and a line under it. */
export interface Between {
  /** The two scores, away first, where they may be told. */
  score: [string, string] | null;
  hour: string;
  under: string;
}

/** `fans`: whose team each is, away's first. `under`: what's said under the hour in place of the network ("Christmas Day"). */
export function Fields({ g, size, fans = [[], []], under = null }: { g: WeekGame; size: keyof typeof SIZE; fans?: [Fan[], Fan[]]; under?: string | null }) {
  const now = useNow();
  const s = useGameScore(g);
  const z = SIZE[size];
  // In the colours they face each other in (team-look/colours.ts).
  const [away, home] = facing(g.sides[0], g.sides[1]);
  const over = s.started && s.open && (g.final || g.state === "post");
  const lost = (x: typeof away) => over && x.winner === false;
  // Its own light read while it's on and may be told: the week's can be minutes behind it.
  const { data: on, old } = useLiveNow(g.league, g.id, s.started && s.open && !s.recording && !over && !g.called);
  const { lost: signal } = useOutbox();
  const it = on?.status === "in" ? on : null;
  const clock = it ? { period: it.period, display: it.clock, detail: it.detail, half: it.half } : g.clock;
  const told = (x: typeof away) => String(it?.scores[x.id] ?? x.score ?? "0");
  const between: Between =
    g.called && g.called !== "suspended"
      ? { score: null, hour: "Off", under: g.called === "canceled" ? "Canceled" : "Postponed" }
      : !s.started
        ? { score: null, hour: g.tbd || !g.at ? "Time to be set" : clockOf(g.at), under: under ?? (g.at && dayOf(g.at, now) !== "Today" ? dayOf(g.at, now) : (g.network ?? "Today")) }
        : !s.open || s.recording
          ? { score: null, hour: "Started", under: "Score hidden" }
          : { score: [told(away), told(home)], hour: "", under: over ? "Final" : ((p) => `${clock?.display && !clock.half ? `${clock.display} left · ` : ""}${p.words}`)(periodOf(g.league, clock?.period ?? null, !!clock?.half, clock?.detail ?? null)) };
  const half = (x: typeof away, i: 0 | 1) => (
    <span className={`relative flex min-w-0 flex-1 items-end overflow-hidden ${i ? "justify-end" : "justify-start"}`}>
      <HalfLogo league={g.league} id={x.id} abbr={x.abbreviation} color={x.color} alt={x.alt} state={lost(x) ? "lost" : "rest"} edge={i ? "right" : "left"} size={z.logo} faded={lost(x)} rest />
      <span className={`relative flex min-w-0 items-center gap-2 ${i ? "flex-row-reverse" : ""} ${z.pad} ${lost(x) ? "opacity-60" : ""}`}>
        {fans[i].slice(0, 3).map((f) => (
          <Seat key={f.id} id={f.id} name={f.name} you={f.you} size={z.face} />
        ))}
        <b className={`type-caption min-w-0 truncate text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)] ${z.name}`}>{x.short}</b>
      </span>
    </span>
  );
  const step = teamsClose(away.color, home.color);
  return (
    <span data-fields={g.id} data-size={size} className="relative flex w-full" style={{ height: z.tall, background: blendOf({ color: away.color, state: lost(away) ? "lost" : "rest", step }, { color: home.color, state: lost(home) ? "lost" : "rest" }) }}>
      {half(away, 0)}
      {half(home, 1)}
      {size !== "strip" && ((sport) => sport && <SportMark sport={sport} size={size === "big" ? 36 : 24} ring className={`absolute left-1/2 z-[1] -translate-x-1/2 ${size === "big" ? "top-2.5" : "top-1"}`} />)(sportOf(g.league))}
      <span data-between className={`absolute left-1/2 -translate-x-1/2 bg-background text-center shadow-[0_8px_20px_rgba(0,0,0,.45)] [clip-path:polygon(9px_0,100%_0,calc(100%_-_9px)_100%,0_100%)] ${z.bug}`}>
        {between.score ? (
          <span className={`type-score flex items-center justify-center gap-3 ${STEP} ${old ? OLD : ""} ${z.hour}`}>
            <span className={lost(away) ? "opacity-55" : ""}>{between.score[0]}</span>
            <span className={lost(home) ? "opacity-55" : ""}>{between.score[1]}</span>
          </span>
        ) : (
          <span className={`type-num block whitespace-nowrap ${z.hour}`}>{between.hour}</span>
        )}
        {size !== "strip" && <span className="mt-1 block whitespace-nowrap text-badge text-muted-foreground">
            {old ? (
              // (In the clock's own room, held under it, so the bug doesn't change its width and back.)
              <span className="grid justify-items-center">
                <span className="invisible [grid-area:1/1]">{between.under}</span>
                <span className="[grid-area:1/1]"><CatchingUp signal={signal} /></span>
              </span>
            ) : (
              between.under
            )}
          </span>}
      </span>
    </span>
  );
}
