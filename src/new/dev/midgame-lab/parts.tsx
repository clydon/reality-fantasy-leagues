"use client";

import { Check, X } from "lucide-react";
import { Avatar } from "@/new/ui/bars";
import { TeamMark } from "@/new/sports/parts";
import type { Side } from "@/new/sports/live-strip";
import type { Question, Standing } from "./questions";

// Dev only: what the three looks share (docs/design-round/midgame-calls.md, 3): the picture, the pair of answers with everyone's faces, the
// climb to the number, and the words a call ends in.

export interface Who {
  id: string;
  name: string;
  you?: boolean;
  bot?: boolean;
}
/** Everyone's answers on one question, as far as you may see them. */
export type Said = { who: Who; answer: string }[];

/** Whose question it is about: a player's face, a side's mark, or both sides'. */
export function Mark({ q, sides, league, size = 40 }: { q: Question; sides: Side[]; league: string; size?: number }) {
  const club = sides.find((s) => s.id === q.team);
  if (q.person)
    return (
      <span className="relative flex-none" style={{ width: size, height: size }} aria-hidden>
      <span className="absolute inset-0 overflow-hidden rounded-full bg-secondary">
        {/* eslint-disable-next-line @next/next/no-img-element -- ESPN's headshots, as the live view's own cards */}
        <img src={`https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${q.person}.png&w=120&h=88`} alt="" className="size-full object-cover object-top" />
      </span>
      {club && size >= 30 && (
        <span className="absolute -bottom-1 -right-1 origin-bottom-right" style={{ transform: `scale(${(size * 0.5) / 26})` }}>
          <TeamMark abbr={club.abbr} color={club.color} size="xs" team={`team:${league}:${club.id}`} />
        </span>
      )}
      </span>
    );
  const one = sides.find((s) => s.id === q.team);
  const mark = (s: Side) => <TeamMark key={s.id} abbr={s.abbr} color={s.color} size={size >= 38 ? "sm" : "xs"} team={`team:${league}:${s.id}`} />;
  if (one) return <span className="grid flex-none place-items-center" style={{ width: size }}>{mark(one)}</span>;
  // Both sides' question: the two marks overlapped in the one picture's room.
  return (
    <span className="relative flex-none" style={{ width: size, height: size }} aria-hidden>
      {sides.map((s, i) => (
        <span key={s.id} className={`absolute ${i ? "bottom-0 right-0" : "left-0 top-0"}`} style={{ transform: `scale(${(size * 0.66) / 26})`, transformOrigin: i ? "bottom right" : "top left" }}>
          <TeamMark abbr={s.abbr} color={s.color} size="xs" team={`team:${league}:${s.id}`} />
        </span>
      ))}
    </span>
  );
}

const names = (xs: Who[]) => xs.map((x) => (x.you ? "You" : x.name)).join(", ");

/** The two answers, one connected pair on the forward slant (DESIGN.md, Answer pairs). Before you answer, buttons and nobody's answer;
 *  after, yours lifted under the white rule and everyone's faces with their names; once it's known, the right one ticked. */
export function Pair({ q, sides, league, mine, said, right, onAnswer, tight = false }: { q: Question; sides: Side[]; league: string; mine: string | null; said: Said; right?: string | null; onAnswer?: (v: string) => void; tight?: boolean }) {
  return (
    <div role="group" aria-label={`${q.lead}. ${q.ask}`} className="flex gap-[3px]" data-mid-pair>
      {q.answers.map((a, i) => {
        const on = mine === a.value;
        const side = a.team ? sides.find((s) => s.id === a.team) : null;
        const in_ = said.filter((x) => x.answer === a.value).map((x) => x.who);
        const cut = i === 0 ? "polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)" : "polygon(8px 0,100% 0,100% 100%,0 100%)";
        const tick = right === a.value;
        return (
          <button
            key={a.value}
            type="button"
            data-mid-answer={a.value}
            aria-pressed={on}
            disabled={!onAnswer}
            onClick={() => onAnswer?.(a.value)}
            style={{ clipPath: cut }}
            className={`nd-press relative min-w-0 flex-1 bg-edge p-px text-left transition-opacity duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${mine && !on && !in_.length && !onAnswer ? "opacity-55" : ""}`}
          >
            {/* The edge is a sheet under the face: a cut corner takes no outline. */}
            <span className={`flex size-full flex-col justify-center bg-plate ${tight ? "min-h-11" : "min-h-[58px]"} ${i === 0 ? "pl-3 pr-4" : "pl-5 pr-3"} ${on ? "[background-image:linear-gradient(color-mix(in_oklab,var(--foreground)_14%,transparent),color-mix(in_oklab,var(--foreground)_14%,transparent))] [box-shadow:inset_0_2px_0_var(--foreground)]" : ""}`} style={{ clipPath: cut }}>
            <span className="flex items-center gap-2">
              {side && <TeamMark abbr={side.abbr} color={side.color} size="xs" team={`team:${league}:${side.id}`} />}
              <b className="type-row truncate font-bold">{a.label}</b>
              {tick && <Check className="size-4 flex-none stroke-[3] text-good" aria-label="What happened" />}
            </span>
            {in_.length > 0 && (
              <span className="mt-1 flex items-center gap-1.5">
                <span className="flex flex-none gap-0.5">
                  {in_.map((w, n) => (
                    <span key={w.id} className="motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]" style={{ animationDelay: `${120 + n * 60}ms` }}>
                      <Avatar id={w.id} name={w.name} size={18} bot={w.bot} />
                    </span>
                  ))}
                </span>
                <small className="truncate text-detail text-muted-foreground">{names(in_)}</small>
              </span>
            )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The climb: from the number when it was asked to the one asked for, drawn as the field's own strip, the line to gain at its end. */
export function Climb({ q, s, tall = false }: { q: Question; s: Standing; tall?: boolean }) {
  const t = q.track;
  if (!t) return null;
  const now = s.value ?? t.from;
  const share = Math.max(0, Math.min(1, now / t.to));
  const then = Math.max(0, Math.min(1, t.from / t.to));
  const won = s.answer === "yes";
  const done = !!s.answer;
  return (
    <span className="flex min-w-0 items-center gap-2" data-mid-climb={now} aria-label={`${now} of ${t.to} ${t.unit}`}>
      {!won && <b key={now} className={`type-num flex-none motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both] ${tall ? "text-num" : "text-num-row"} ${done && !won ? "text-muted-foreground" : ""}`}>{now}</b>}
      <span aria-hidden className={`relative min-w-0 flex-1 overflow-hidden rounded-[1px] bg-secondary ${tall ? "h-2" : "h-1.5"}`}>
        <i className={`absolute inset-0 origin-left transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${won ? "bg-good" : done ? "bg-muted-foreground" : "bg-foreground"}`} style={{ transform: `scaleX(${share})` }} />
        {!won && <i className="absolute inset-y-0 left-0 border-r-2 border-plate bg-edge" style={{ width: `${then * 100}%` }} />}
      </span>
      <b className={`type-num flex-none ${tall ? "text-num" : "text-num-row"} ${won ? "text-good" : "text-muted-foreground"}`}>{won ? now : t.to}</b>
    </span>
  );
}

/** What happened, in a line, and how it went for you. */
export function resultWords(q: Question, s: Standing, sides: Side[], mine: string | null): { what: string; how: string; right: boolean | null } {
  const side = sides.find((x) => x.id === s.answer);
  const yes = s.answer === "yes";
  const t = q.track;
  const what =
    q.kind === "player" ? (yes ? `${q.title.split(":")[0]} got to ${t!.to}` : `${q.title.split(":")[0]} got to ${s.value}, ${t!.to - (s.value ?? 0)} short`)
    : q.kind === "points" ? (yes ? `Both teams got to ${t!.to}` : `Both teams got to ${s.value}, ${t!.to - (s.value ?? 0)} short`)
    : q.kind === "drive" ? `${sides.find((x) => x.id === q.team)?.short} ${yes ? "scored" : "didn't score"}`
    : q.kind === "again" ? `${sides.find((x) => x.id === q.team)?.short} ${yes ? "scored again" : "didn't score again"}`
    : q.kind === "touchdown" ? (yes ? "A touchdown before halftime" : "No touchdown before halftime")
    : s.answer === "off" ? "Level: it counts for nobody"
    : `${side?.short} ${q.kind === "half" ? "scored more" : "scored next"}`;
  const right = !mine || s.answer === "off" ? null : mine === s.answer;
  const label = q.answers.find((a) => a.value === mine)?.label;
  return { what, right, how: right == null ? "" : right ? "You called it" : `Not this time. You said ${label}` };
}

/** Put away: the 44 px corner. */
export function Away({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" data-mid-away aria-label="Put this away" onClick={onClick} className="-mr-1.5 -mt-1.5 grid size-11 flex-none place-items-center rounded-full text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground">
      <X className="size-4" aria-hidden />
    </button>
  );
}
