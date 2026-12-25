"use client";

// The lobby's trivia (docs/design-round/guests-shape.md, "Trivia in the lobby"): the question, and the two answers everybody runs to stand on. When it's
// over the wrong one drops open under whoever's on it. And who you're rooting for, asked once in the same place. Local development only.
import { Check } from "lucide-react";
import type { Side } from "../../sports/live-strip";
import { Face } from "../../show/parts";
import { Pet } from "./pet";
import type { Question } from "./trivia";

/** -1: nobody. */
export type Rooting = 0 | 1 | -1;
const Tick = ({ className }: { className: string }) => (
  <i className={`grid size-5 place-items-center rounded-full bg-good text-good-foreground ${className}`}>
    <Check className="size-3.5" strokeWidth={4} aria-hidden />
  </i>
);
const CUT = ["polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)", "polygon(14px 0,100% 0,100% 100%,0 100%)"];

/** What's asked, sitting on its answers: one block with them, its time running along its own top edge. */
export const Asked = ({ id, text, left, small = false }: { id: string; text: string; /** 0 to 1; null: no clock on it. */ left: number | null; small?: boolean }) => (
  <div className="relative flex-none bg-[#0b1018]/95" data-asked={id}>
    <span aria-hidden className={`absolute inset-x-0 top-0 block h-1 overflow-hidden bg-white/20 ${left == null ? "invisible" : ""}`}>
      <i className="block h-full origin-left bg-white" style={{ transform: `scaleX(${left ?? 0})` }} />
    </span>
    <div className={`flex items-center justify-center px-4 text-center ${small ? "min-h-[56px] pb-1.5 pt-2.5" : "min-h-[72px] pb-2.5 pt-3.5"}`}>
      <b key={id} className={`gl-in block text-balance font-bold leading-[1.18] ${text.length > 62 || small ? "gl-17" : "gl-20"}`}>{text}</b>
    </div>
  </div>
);

/** The two floors everybody stands on. Everybody runs at once, when the time's up. `over`: how many stood on each, and the wrong one's open. */
export function Floors({ q, mine, over, shut = false, onPick, small = false }: { /** Time's up. */ shut?: boolean; q: Question; mine: 0 | 1 | null; over: [number, number] | null; onPick: (k: 0 | 1) => void; small?: boolean }) {
  return (
    <section aria-label="Trivia" data-trivia={over ? "over" : "ask"} className="flex-none">
      <div role="group" className="relative flex bg-[#0b1018]/95" style={{ perspective: 700 }}>
        {q.answers.map((a, i) => {
          const on = mine === i;
          const right = !!over && q.right === i;
          const wrong = !!over && !right;
          return (
            <button
              key={`${q.id}${i}`}
              type="button"
              data-answer={i}
              data-right={right || undefined}
              aria-pressed={on}
              disabled={!!over || shut}
              onClick={() => onPick(i as 0 | 1)}
              style={{ clipPath: CUT[i], background: right ? "color-mix(in oklab, var(--good) 34%, #0b1018)" : on ? "#3a4457" : "#141a26", transformOrigin: i ? "100% 0" : "0 0" }}
              className={`relative flex ${small ? "h-[58px]" : "h-[70px]"} min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none ${i ? "-ml-[11px] flex-row-reverse pl-7 pr-3 text-right" : "pl-3 pr-6"} ${wrong ? "gl-trap" : "nd-press"}`}
            >
              <span aria-hidden className={`absolute inset-x-0 top-0 block ${right ? "h-1 bg-good" : on ? "h-1 bg-white" : "h-px bg-white/50"}`} />
              {a.photo && (
                <span className="relative block flex-none">
                  <Face src={a.photo} name={a.label} alt="" className={`block rounded-[2px] bg-white/10 ${small ? "size-10" : "size-[50px]"}`} />
                  {right && <Tick className={`absolute -top-1.5 ${i ? "-left-1.5" : "-right-1.5"}`} />}
                </span>
              )}
              <span className={`min-w-0 flex-1 ${a.photo ? "" : "text-center"}`}>
                <b className={`type-caption block truncate leading-none ${a.photo ? (a.label.length > 7 ? "gl-17" : "gl-22") : a.label.length > 12 ? "gl-17" : over ? "gl-22" : "gl-26"}`}>
                  {a.label}
                  {right && !a.photo && <Tick className="ml-1.5 inline-grid align-middle" />}
                </b>
                {over && (
                  <span className={`gl-roll mt-1.5 flex items-baseline gap-2 whitespace-nowrap leading-none ${a.photo ? (i ? "justify-end" : "") : "justify-center"}`}>
                    {a.n && <b className="type-num gl-22 leading-none">{a.n}</b>}
                    <span className="text-detail font-semibold text-white/85">{over[i]} of you</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Asked once, on the way in, and never the same as who you think will win. */
export function RootFor({ sides, onPick, small = false }: { sides: Side[]; onPick: (k: Rooting) => void; small?: boolean }) {
  const h = small ? "h-[58px]" : "h-[70px]";
  const btn = (k: Rooting, label: string, clip: string, className: string) => (
    <button key={k} type="button" data-root={k} onClick={() => onPick(k)} style={{ clipPath: clip }} className={`nd-press relative flex ${h} min-w-0 items-center justify-center bg-[#141a26] ${className}`}>
      <span aria-hidden className="absolute inset-x-0 top-0 block h-px bg-white/50" />
      <span className={`type-caption truncate leading-none ${k < 0 ? "gl-17 text-white/85" : "gl-22"}`}>{label}</span>
    </button>
  );
  return (
    <section aria-label="Who are you rooting for?" className="flex-none">
      <div role="group" className="flex bg-[#0b1018]/95">
        {btn(0, sides[0].short, CUT[0], "flex-1")}
        {btn(-1, "Nobody", "polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)", "-mx-[11px] w-[104px] flex-none")}
        {btn(1, sides[1].short, CUT[1], "flex-1")}
      </div>
    </section>
  );
}

/** How each side's doing, on its own average; yours is lit, and a tap changes it. */
export function SidesLine({ labels, mine, onChange }: { labels: { k: Rooting; name: string; share: number | null }[]; mine: Rooting | null; onChange?: () => void }) {
  return (
    <button type="button" data-sides={labels.map((l) => l.share ?? "").join("-")} onClick={onChange} aria-label="Who you’re rooting for. Tap to change it" className="nd-press flex h-10 w-full items-center justify-between gap-2 text-body-small font-semibold text-white/85">
      {labels.map((l, i) => (
        <span key={l.k} className={`flex min-w-0 flex-col leading-tight ${i === 1 ? "items-center" : i ? "items-end" : ""} ${mine === l.k ? "text-white" : ""}`}>
          <span className={`truncate ${mine === l.k ? "font-bold underline decoration-2 underline-offset-[3px]" : ""}`}>{l.name}</span>
          <span key={l.share ?? "none"} className={`text-detail ${l.share == null ? "invisible" : "gl-roll"}`}>{l.share ?? 0}% right</span>
        </span>
      ))}
    </button>
  );
}

/** On a show it's a person, or nobody. */
export function RootFace({ name, photo, onChange }: { name: string | null; photo: string | null; onChange?: () => void }) {
  return (
    <button type="button" data-root-face={name ?? "nobody"} onClick={onChange} className="nd-press flex h-9 w-full items-center gap-2 text-body-small font-semibold text-white/75">
      {name ? <Face src={photo} name={name} alt="" className="size-6 rounded-[2px]" /> : null}
      <span>
        Rooting for <b className="text-white">{name ?? "nobody"}</b>
      </span>
      <span className="ml-auto underline underline-offset-4">Change</span>
    </button>
  );
}

/** Whoever's in front, where the hint was: their crown, and how many. */
export const Front1 = ({ id, name, right, you }: { id: string; name: string; right: number; you: boolean }) => (
  <span key={id} data-front={name} className="gl-roll flex items-center gap-2 text-body-small font-bold">
    <Pet id={id} size={24} crown />
    {you ? "You" : name}, {right} right
  </span>
);
