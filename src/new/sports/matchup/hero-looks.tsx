"use client";

import { Check, Lock } from "lucide-react";
import type { MatchupGame, MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { usePerson } from "../../data";
import { colourOf } from "@/lib/people";
import type { LookId } from "@/lib/look-round";
import { TeamMark } from "../parts";
import { clockOf, dayOf } from "../scores";
import type { Moment } from "./model";

// The look round's heroes (docs/design-round/look-round-shape.md): the same two sides, the same moment between them and the same pick,
// drawn in Prime Time (A: each team's colour as its half of the screen, meeting on a slanted seam, the moment in a bug on the seam), The
// Big Board (B: two lit tiles on a stage, the couch at podiums, the moment in the board's well) and The Pool Sheet (C: the sheet's two
// columns either side of one rule, your pick ringed in your own marker colour). hero.tsx keeps every rule (what a tap writes, what's
// held, what a final says); this only draws. Development only until one look is chosen.

export type LookPicker = { userId: string; name: string; side: string; you: boolean };
export type LookSideState = "open" | "picked" | "plain" | "won" | "lost";

const hexOk = (c: string | null | undefined): c is string => !!c && /^[0-9a-f]{6}$/i.test(c);
/** A team's colour as a field white type holds on (any team: a yellow, a white or a navy): deepened toward the ground by `keep`. */
const field = (c: string | null | undefined, keep: number, ground: string) => (hexOk(c) ? `color-mix(in oklab, #${c} ${keep}%, ${ground})` : `color-mix(in oklab, #59627a ${keep}%, ${ground})`);
/** The same colour lifted for a line or a rim on a dark ground (a navy still reads). */
const lifted = (c: string | null | undefined) => (hexOk(c) ? `oklch(from #${c} clamp(0.6, l, 0.82) max(c, 0.08) h)` : "#8b93a8");

const namesOf = (faces: LookPicker[]) => (faces.length ? `${faces.slice(0, 2).map((f) => f.name).join(" · ")}${faces.length > 2 ? ` +${faces.length - 2}` : ""}` : "");

export interface LookSideProps {
  look: Exclude<LookId, "today">;
  t: MatchupTeam;
  side: "away" | "home";
  league: string;
  faces: LookPicker[];
  recordShown: boolean;
  state: LookSideState;
  mine: boolean;
  ball: boolean;
  busy: boolean;
  tab: false | "open" | "locked";
  onPick: (() => void) | null;
  /** Whose pick this side carries for the ring (C): yours, in your marker colour. */
  meId: string;
}

function YourTab({ tab, className = "" }: { tab: "open" | "locked"; className?: string }) {
  return (
    <span data-matchup-yours className={`lk-tab-out pointer-events-none absolute z-[2] whitespace-nowrap text-[11px] font-bold uppercase leading-[18px] tracking-[0.08em] ${className}`}>
      {tab === "locked" && <Lock aria-hidden className="-mt-px mr-1 inline size-2.5 stroke-[3]" />}
      Your pick
    </span>
  );
}

/** A: Prime Time. The team's half of the screen in its colour; at rest deepened, yours at full colour with a white rule on top. */
function SideA({ t, side, league, faces, recordShown, state, ball, tab }: LookSideProps) {
  const lit = state === "picked" || state === "won";
  // The check: at the final the lit field and its rule must not read as "your pick" moving to the winner. The winner keeps its lit
  // colour with the right answer's green rule; yours is your ringed face and the line under the pair.
  const rule = state === "won" ? "bg-good" : "bg-white";
  // At rest the team's colour sits deep (its hue, dimmed); yours comes up to a lightness floor, so even a navy team visibly lights,
  // and white type still holds (large type 3:1 or better at the ceiling).
  const bg = !hexOk(t.color)
    ? field(t.color, lit ? 92 : 60, "#0b0e15")
    : state === "lost"
      ? `oklch(from #${t.color} clamp(0.18, calc(l * 0.5), 0.26) calc(c * 0.6) h)`
      : lit
        ? `oklch(from #${t.color} clamp(0.46, l, 0.6) max(c, 0.1) h)`
        : `oklch(from #${t.color} clamp(0.22, calc(l * 0.62), 0.32) calc(c * 0.8) h)`;
  const away = side === "away";
  return (
    <>
      <span
        aria-hidden
        className="absolute inset-y-0 transition-[background-color] duration-200 ease-out motion-reduce:transition-none"
        style={{
          background: bg,
          [away ? "left" : "right"]: 0,
          width: "calc(100% + 8px)",
          clipPath: away ? "polygon(0 0, 100% 0, calc(100% - 16px) 100%, 0 100%)" : "polygon(19px 0, 100% 0, 100% 100%, 3px 100%)",
        }}
      />
      {lit && <span aria-hidden className={`absolute inset-x-0 top-0 z-[1] h-[3px] ${rule}`} style={away ? { right: -8, clipPath: "polygon(0 0,100% 0,calc(100% - 1px) 100%,0 100%)" } : { left: -5 }} />}
      {tab && <YourTab tab={tab} className={`top-[3px] bg-white px-2 text-[#0b0e15] ${away ? "right-1" : "left-3"}`} />}
      <span className={`relative flex h-full flex-col ${away ? "items-start pl-4 pr-12 text-left" : "items-end pl-12 pr-4 text-right"} pt-5`}>
        <span className={`flex items-center gap-2 ${away ? "" : "flex-row-reverse"} ${state === "lost" ? "opacity-60" : ""}`}>
          <TeamMark abbr={t.abbreviation} color={t.color} size="sm" team={`team:${league}:${t.id}`} />
          {ball && <span aria-label="Has the ball" className="size-2 rounded-full bg-white" />}
        </span>
        <span className={`type-caption mt-2.5 text-[30px] leading-[0.92] text-white [text-shadow:0_1px_2px_rgba(0,0,0,.35)] ${state === "lost" ? "opacity-60" : ""}`}>
          {t.name}
          {state === "won" && <Check className="ml-1 inline size-6 -translate-y-0.5 stroke-[3.5] text-white" aria-label="Won" />}
        </span>
        <span className="mt-1.5 h-4 text-[13px] font-semibold tabular-nums text-white/75">{recordShown && t.record ? t.record : null}</span>
      </span>
      {/* The couch on this side, on a dark band at the field's foot so small names hold on any team's colour. */}
      <span data-matchup-faces={t.id} className={`absolute inset-x-0 bottom-0 flex min-h-[52px] flex-col justify-center gap-1 bg-black/35 py-1.5 ${away ? "items-start pl-4 pr-10" : "items-end pl-10 pr-4"}`}>
        <span className={`flex gap-1 ${away ? "" : "flex-row-reverse"}`}>
          {faces.slice(0, 4).map((f) => (
            <span key={f.userId} className={`roll-in relative rounded-[3px] ${f.you ? "outline-2 outline-offset-1 outline-white" : ""}`}>
              <Avatar id={f.userId} name={f.name} size={22} />
            </span>
          ))}
          {!faces.length && <span className="h-[22px]" />}
        </span>
        <span data-matchup-names={t.id} className="max-w-full truncate text-[12px] font-semibold text-white/85">{namesOf(faces) || " "}</span>
      </span>
    </>
  );
}

/** B: The Big Board. A lit tile: its team's colour on the board's face, a lit rim and a row of bulbs once it's yours. */
function SideB({ t, league, faces, recordShown, state, ball, tab }: LookSideProps) {
  const lit = state === "picked" || state === "won";
  return (
    <>
      <span
        aria-hidden
        className={`absolute inset-0 rounded-[12px] transition-[box-shadow] duration-200 ${state === "lost" ? "opacity-55" : ""}`}
        style={{
          background: `linear-gradient(180deg, ${field(t.color, 78, "#1c1b52")} 0%, ${field(t.color, 46, "#1c1b52")} 100%)`,
          boxShadow: state === "won"
            ? "inset 0 0 0 3px var(--good), inset 0 1px 0 4px rgba(255,255,255,.14), 0 10px 24px rgba(4,3,20,.55)"
            : lit
            ? "inset 0 0 0 3px var(--lk-lit), inset 0 1px 0 4px rgba(255,255,255,.14), 0 10px 24px rgba(4,3,20,.55)"
            : "inset 0 0 0 2px #0c0b2c, inset 0 2px 0 2px rgba(255,255,255,.12), 0 8px 18px rgba(4,3,20,.45)",
        }}
      />
      {tab && <YourTab tab={tab} className="-top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-(--lk-lit) px-2.5 text-[#1d1204]" />}
      <span className={`relative flex flex-col items-center px-2 pt-4 text-center ${state === "lost" ? "opacity-60" : ""}`}>
        <TeamMark abbr={t.abbreviation} color={t.color} size="md" team={`team:${league}:${t.id}`} />
        <span className="type-caption mt-2.5 flex max-w-full items-center gap-1 text-[16px] leading-none text-white [font-stretch:100%] [text-shadow:0_1px_2px_rgba(0,0,0,.4)]">
          {ball && <span aria-label="Has the ball" className="size-1.5 rounded-full bg-(--lk-lit)" />}
          {t.name}
          {state === "won" && <Check className="size-4 stroke-[3.5] text-good" aria-label="Won" />}
        </span>
        <span className="mt-1.5 h-4 text-[12.5px] font-semibold tabular-nums text-white/70">{recordShown && t.record ? t.record : null}</span>
      </span>
      {/* The bulbs: dark at rest, chasing on when it's yours (the set's light coming on). */}
      <span aria-hidden className="relative mt-2 flex h-[5px] justify-center gap-[7px]">
        {state === "picked" &&
          Array.from({ length: 7 }, (_, i) => <i key={i} className="lk-bulb size-[5px] rounded-full bg-(--lk-lit)" style={{ animationDelay: `${i * 40}ms` }} />)}
      </span>
      {/* The couch at their podiums: a face over its name plate. */}
      <span data-matchup-faces={t.id} className="relative mt-2.5 flex min-h-[46px] justify-center gap-1 px-1.5 pb-3">
        {faces.slice(0, 3).map((f) => (
          <span key={f.userId} className="lk-drop flex w-[50px] flex-col items-center">
            <span className={`relative rounded-[7px] ${f.you ? "outline-2 outline-offset-1 outline-(--lk-lit)" : ""}`}>
              <span className="block overflow-hidden rounded-[7px]">
                <Avatar id={f.userId} name={f.name} size={24} />
              </span>
            </span>
            <span className="mt-1 max-w-full truncate rounded-[3px] bg-(--lk-well) px-1 text-[9.5px] font-bold uppercase leading-[14px] tracking-[0.02em] text-white/90 [font-stretch:80%]">{f.name}</span>
          </span>
        ))}
        {faces.length > 3 && <span className="self-start pt-1 text-[11px] font-bold text-white/80">+{faces.length - 3}</span>}
      </span>
      <span data-matchup-names={t.id} className="sr-only">{namesOf(faces)}</span>
    </>
  );
}

/** C: The Pool Sheet. A column of the sheet; your pick ringed in your own marker colour, drawn as a hand draws it. */
function SideC({ t, side, league, faces, recordShown, state, ball, tab, meId }: LookSideProps) {
  const me = usePerson(meId);
  const pen = colourOf(meId, me?.colour);
  const ringed = state === "picked" || (state === "won" && faces.some((f) => f.you)) || (state === "lost" && faces.some((f) => f.you));
  const away = side === "away";
  return (
    <>
      {tab && <YourTab tab={tab} className={`top-1.5 ${away ? "left-3" : "right-3"} text-[10px]`} />}
      <span className="relative mt-6 flex flex-col items-center px-2 text-center">
        <span className="relative grid place-items-center px-4 py-2">
          {ringed && (
            // The marker ring: one hand-drawn loop, overshooting where it started (the drawn stroke is the look's signature).
            <svg aria-hidden viewBox="0 0 160 110" preserveAspectRatio="none" className={`pointer-events-none absolute -inset-x-1 -inset-y-1 h-[calc(100%+8px)] w-[calc(100%+8px)] overflow-visible ${state === "lost" ? "opacity-50" : ""}`} style={{ color: pen }}>
              <path
                key={`${state}`}
                className="lk-draw"
                style={{ ["--lk-len" as string]: 520 }}
                d="M 30 14 C 70 2, 132 4, 150 30 C 166 56, 148 96, 92 104 C 44 110, 8 92, 8 58 C 8 30, 34 12, 74 10 C 96 9, 112 12, 122 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="4.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          <TeamMark abbr={t.abbreviation} color={t.color} size="md" team={`team:${league}:${t.id}`} />
          <span className={`type-caption relative mt-2 inline-flex items-center gap-1.5 text-[23px] leading-none ${state === "lost" ? "text-muted-foreground" : ""}`}>
            {state === "won" && (
              // What came true gets the highlighter, swiped behind it.
              <span aria-hidden className="lk-swipe absolute -inset-x-1.5 bottom-[-1px] top-[52%] rounded-[2px] bg-(--lk-hi)/60" />
            )}
            {ball && <span aria-label="Has the ball" className="relative size-2 rounded-full bg-foreground" />}
            <span className="relative">{t.name}</span>
            {state === "lost" && (
              // What didn't happen is struck through, in ink.
              <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" className="absolute inset-x-[-4px] top-1/2 h-2.5 w-[calc(100%+8px)] -translate-y-1/2 overflow-visible text-foreground/80">
                <path className="lk-draw" style={{ ["--lk-len" as string]: 120 }} d="M 2 6 C 30 3, 70 7, 98 4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
          </span>
        </span>
        <span className="mt-1 h-4 text-detail tabular-nums text-muted-foreground">{recordShown && t.record ? t.record : null}</span>
      </span>
      {/* The couch's marks on this column: each face with its marker colour under it, the name beside. */}
      <span data-matchup-faces={t.id} className="relative mt-3 flex min-h-[48px] flex-col items-center gap-1 px-2 pb-3">
        <span className="flex gap-1.5">
          {faces.slice(0, 4).map((f) => (
            <span key={f.userId} className={`roll-in rounded-[3px] ${f.you ? "outline-2 outline-offset-1" : ""}`} style={f.you ? { outlineColor: pen } : undefined}>
              <Avatar id={f.userId} name={f.name} size={24} />
            </span>
          ))}
          {!faces.length && <span className="h-[30px]" />}
        </span>
        <span data-matchup-names={t.id} className="max-w-full truncate text-detail text-muted-foreground">{namesOf(faces) || " "}</span>
      </span>
    </>
  );
}

export function LookSide(p: LookSideProps) {
  const body = p.look === "a" ? <SideA {...p} /> : p.look === "b" ? <SideB {...p} /> : <SideC {...p} />;
  const cls =
    p.look === "a"
      ? "relative block h-[214px] min-w-0 overflow-visible text-left"
      : p.look === "b"
        ? "relative flex min-w-0 flex-col items-stretch"
        : "relative flex min-w-0 flex-col items-stretch";
  if (!p.onPick)
    return (
      <div data-matchup-side={p.t.id} className={cls}>
        {body}
      </div>
    );
  return (
    <button
      type="button"
      data-matchup-pick={p.t.id}
      aria-pressed={p.mine}
      aria-label={p.mine ? `Your pick: the ${p.t.name}. Tap to take it back.` : `Pick the ${p.t.name}`}
      disabled={p.busy}
      onClick={p.onPick}
      className={`nd-press ${cls} focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-100`}
    >
      {body}
    </button>
  );
}

/** The moment between the sides, in each look's own frame: A's bug on the seam, B's board well, C's printed box. */
export function LookMiddle({ look, g, moment, held, liveClock }: { look: Exclude<LookId, "today">; g: MatchupGame; moment: Moment; held: boolean; liveClock: string }) {
  const [a, h] = g.sides;
  const pre = moment === "pre" || held;
  const frame =
    look === "a"
      ? "bg-[#0b0e15] px-5 py-2 shadow-[0_8px_20px_rgba(0,0,0,.45)] [clip-path:polygon(10px_0,100%_0,calc(100%-10px)_100%,0_100%)]"
      : look === "b"
        ? "rounded-[10px] bg-(--lk-well) px-3 py-2.5 shadow-[inset_0_2px_6px_rgba(0,0,0,.6),0_0_0_2px_#2b2a78]"
        : "border-y border-foreground/25 px-2 py-2";
  const big = look === "a" ? "text-[44px]" : look === "b" ? "text-[34px]" : "text-[50px]";
  if (pre)
    return (
      <span data-matchup-when={held ? "held" : "pre"} className={`flex flex-col items-center gap-0.5 text-center ${frame}`}>
        <b className={look === "c" ? "lk-head" : "text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground"}>{held ? "Started" : g.at ? dayOf(g.at) : "Time to be set"}</b>
        {g.at && <b className={`lk-num leading-none ${look === "a" ? "text-[26px]" : look === "b" ? "text-[18px] [font-stretch:100%]" : "text-[24px]"}`}>{clockOf(g.at)}</b>}
        {!held && g.network && <span className="text-[11px] font-semibold text-muted-foreground">{g.network}</span>}
      </span>
    );
  const lose = (s: typeof a) => moment === "final" && s.winner === false;
  // A new score arrives in each look's own way: A rolls up through the bug, B flips like the board's card, C is written in.
  const arrive = look === "a" ? "count-roll" : look === "b" ? "lk-flip inline-block" : "lk-rise inline-block";
  return (
    <span data-matchup-score className={`flex flex-col items-center gap-1 text-center ${frame}`}>
      <span className="flex items-center gap-2.5">
        <b key={`a${a.score}`} className={`${arrive} lk-num ${big} leading-none ${lose(a) ? "opacity-45" : ""}`}>{a.score ?? 0}</b>
        <span aria-hidden className={`h-[3px] w-2.5 rounded-full ${look === "b" ? "bg-(--lk-lit)" : "bg-muted-foreground"}`} />
        <b key={`h${h.score}`} className={`${arrive} lk-num ${big} leading-none ${lose(h) ? "opacity-45" : ""}`}>{h.score ?? 0}</b>
      </span>
      {moment === "final" ? (
        <b className={look === "c" ? "lk-head !text-foreground" : `text-[12px] font-black uppercase tracking-[0.14em] ${look === "b" ? "text-(--lk-lit)" : ""}`}>{g.detail && /OT/i.test(g.detail) ? "Final · OT" : "Final"}</b>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-bold">
          <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          {liveClock}
        </span>
      )}
    </span>
  );
}

export { lifted as liftedTeam };
