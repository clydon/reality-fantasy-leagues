"use client";

import { Fragment, type ReactNode } from "react";
import { usePersonColour } from "../../ui/bars";
import { useWidth } from "../../ui/use-width";
import { Seat } from "./seat";
import { aheadOf } from "@/lib/game/clearly-ahead";

// A season between us (docs/design-round/league-games-spec.md, 3 and 5): who's ahead as it went, who won each turn of it, and how often each of us is
// right. It knows nothing of what's counted; whoever draws it hands the people, the turns (weeks, episodes) and what each heading says.

export interface Turn {
  key: string;
  /** "Week 14", and where there's no room for it "14". */
  label: string;
  short: string;
}
export interface RaceLine {
  id: string;
  name: string;
  you?: boolean;
  /** Everything of theirs so far, after each turn. */
  at: number[];
  /** The turn before their first: their line starts there, not at nothing for weeks they weren't in. */
  from: number;
  /** One line too many for a face: it's drawn faint, with nobody's name to it. */
  quiet?: boolean;
}

/** A unit is a pixel, whatever the phone: drawn to a fixed width and shrunk, the numbers were too small on a narrow one and the faces ran together. */
const H = 200;
/** A face at the end of a line, and the room a thin line to it takes. */
const [FACE, LEAD] = [20, 22];
function Line({ l, x, y }: { l: RaceLine; x: (i: number) => number; y: (n: number) => number }) {
  const colour = usePersonColour(l.id);
  const points = l.at.flatMap((n, i) => (i < l.from ? [] : [`${x(i).toFixed(1)},${y(n).toFixed(1)}`])).join(" ");
  return <polyline fill="none" stroke={l.you ? "var(--foreground)" : colour} strokeWidth={l.you ? 3.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" opacity={l.quiet ? 0.35 : 1} points={points} />;
}
/** From a line's end to whose it is: the faces need more room apart than the lines have. */
function Lead({ l, from, to, at }: { l: RaceLine; from: { x: number; y: number }; to: number; at: number }) {
  const colour = usePersonColour(l.id);
  return <path fill="none" stroke={l.you ? "var(--foreground)" : colour} strokeWidth={1.25} opacity={0.75} d={`M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${(from.x + 5).toFixed(1)} ${from.y.toFixed(1)}L${to.toFixed(1)} ${at.toFixed(1)}`} />;
}
const said = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US").replace("-", "−");
/** Everybody's number added up, turn by turn, a line each; their face and their number at its end. `start`: what everybody had before the first turn, where
 *  that was something (a bank, lives): the lines begin there, on a turn of its own. `more`: under the lines, in the same panel. */
export function AddedUp({ title, turns, lines, start = null, more }: { title: string; turns: Turn[]; lines: RaceLine[]; start?: number | null; more?: ReactNode }) {
  const [box, W] = useWidth();
  const cols = start === null ? turns : [{ key: "start", label: "Start", short: "Start" }, ...turns];
  const drawn = start === null ? lines : lines.map((l) => ({ ...l, at: [start, ...l.at], from: 0 }));
  const all = drawn.flatMap((l) => l.at.slice(l.from));
  if (cols.length < 2 || !all.length) return null;
  const end = (l: RaceLine) => l.at[l.at.length - 1];
  const hi = start === null ? Math.max(1, ...all) : Math.max(...all);
  const lo = start === null ? Math.min(0, ...all) : Math.min(...all);
  const named = drawn.filter((l) => !l.quiet);
  // The numbers have room for the longest of them, and the lines have what's left.
  const wide = Math.max(32, 6 + 8.5 * Math.max(...named.map((l) => said(end(l)).length)));
  const last = W - 12 - wide - 8 - FACE - LEAD;
  const x = (i: number) => 14 + (i / (cols.length - 1)) * (last - 14);
  const y = (n: number) => 12 + (1 - (n - lo) / Math.max(1, hi - lo)) * (H - 42);
  // The faces at the ends, each with room; then all of them back up by half of what that moved them, so each stays by its line.
  const ends = named.map((l) => ({ l, at: y(end(l)) })).sort((a, b) => a.at - b.at);
  ends.forEach((e, i) => (e.at = i ? Math.max(e.at, ends[i - 1].at + 23) : Math.max(e.at, 14)));
  const low = ends[ends.length - 1];
  const up = Math.min(Math.max((low.at - y(end(low.l))) / 2, low.at - (H - 22)), Math.max(0, ends[0].at - 14));
  const step = Math.max(1, Math.ceil(turns.length / 8));
  return (
    <div data-added-up={lines.length} className="overflow-hidden rounded-[4px] bg-card">
      <h2 className="px-3.5 pb-2 pt-3 text-body-small font-semibold">{title}</h2>
      <div ref={box} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`So far: ${[...drawn].sort((a, b) => end(b) - end(a)).map((l) => `${l.name} ${said(end(l))}`).join(", ")}`}>
          {[...drawn].sort((a, b) => Number(!!a.you) - Number(!!b.you)).map((l) => (
            <Line key={l.id} l={l} x={x} y={y} />
          ))}
          {ends.map(({ l, at }) => (
            <Lead key={l.id} l={l} from={{ x: x(cols.length - 1), y: y(end(l)) }} to={last + LEAD - 5} at={at - up} />
          ))}
          {cols.map((t, i) =>
            i === 0 ? (
              <text key={t.key} x={10} y={H - 6} fontSize={11} fill="var(--muted-foreground)">
                {t.label}
              </text>
            ) : (cols.length - 1 - i) % step === 0 && x(i) > 52 ? (
              <text key={t.key} x={x(i)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
                {t.short}
              </text>
            ) : null
          )}
        </svg>
        {ends.map(({ l, at }) => (
          <span key={l.id} className="absolute right-3 flex -translate-y-1/2 items-center gap-2" style={{ top: `${((at - up) / H) * 100}%` }}>
            <Seat id={l.id} name={l.name} you={l.you} size={FACE} />
            <b data-line-end={l.id} className="type-num text-right text-body" style={{ width: wide }}>{said(end(l))}</b>
          </span>
        ))}
      </div>
      {more}
    </div>
  );
}

/** Who had the best of each turn: their face over its number, every one of them where they were level. A tap opens that turn, where it's one to open.
 *  `level`: what a dash is, on a turn that was nobody's ("You were level"); none: it's left empty. `bare`: inside another panel. */
export function WonEach({ title, turns, onOpen, level, bare }: { title: string; turns: (Turn & { who: { id: string; name: string }[] })[]; onOpen?: (key: string) => void; level?: string; bare?: boolean }) {
  if (turns.length < 2) return null;
  const size = turns.length > 12 ? 19 : 24;
  const most = Math.min(3, Math.max(1, ...turns.map((t) => t.who.length)));
  return (
    <div data-won-each={turns.length} className={`px-2 pb-1 pt-3 ${bare ? "border-t border-border" : "rounded-[4px] bg-card"}`}>
      <div className="flex items-center justify-between gap-3 px-1.5">
        <h2 className="text-body-small font-semibold">{title}</h2>
        {level && turns.some((t) => !t.who.length) && (
          <span aria-hidden className="flex flex-none items-center gap-1.5 text-detail text-muted-foreground">
            <Dash /> {level}
          </span>
        )}
      </div>
      <div className="flex overflow-x-auto pt-2 [scrollbar-width:none]">
        {turns.map((t) => (
          <button key={t.key} type="button" data-won={t.key} disabled={!onOpen} aria-label={`${t.label}: ${t.who.map((p) => p.name).join(" and ") || (level ?? "nobody")}`} onClick={() => onOpen?.(t.key)} className={`${onOpen ? "nd-press " : ""}flex min-w-[22px] flex-1 flex-col items-center justify-end gap-1 pb-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
            <span className="flex flex-col items-center justify-end gap-[3px]" style={{ minHeight: most * (size + 3) }}>
              {t.who.slice(0, 3).map((p) => (
                <Seat key={p.id} id={p.id} name={p.name} you={p.name === "You"} size={size} />
              ))}
              {level && !t.who.length && <span className="grid place-items-center" style={{ height: size }}><Dash /></span>}
            </span>
            <span className="whitespace-nowrap text-badge text-muted-foreground">{t.short}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const Dash = () => <i className="block h-[3px] w-3 flex-none rounded-full bg-foreground/[0.14]" />;

export interface OftenLine {
  key: string;
  /** The question, as it's asked out loud ("Picking the underdog"). */
  name: ReactNode;
  /** One a person, in their order; `null`: still being asked. */
  cells: ({ right: number; of: number } | null)[];
}
/** How often each of us is right, a question a line, each share with the count it's made of. Whoever's clearly ahead is lit, and nobody where it's close; a
 *  question none of us has anything to say to isn't asked. */
export function HowOften({ title, people, lines }: { title: string; people: { id: string; name: string }[]; lines: OftenLine[] }) {
  const cell = people.length > 3 ? "w-[62px]" : "w-[72px]";
  return (
    <div data-how-often={people.length} className="overflow-hidden rounded-[4px] bg-card">
      <div className="flex items-baseline px-3.5 pb-1.5 pt-3">
        <h2 className="min-w-0 flex-1 text-body-small font-semibold">{title}</h2>
        {people.map((p) => (
          <span key={p.id} className={`${cell} flex-none truncate text-right text-detail font-semibold`}>
            {p.name}
          </span>
        ))}
      </div>
      {lines.filter((l) => l.cells.some((c) => c === null || c.of > 0)).map((l) => {
        const best = aheadOf(l.cells);
        return (
          <div key={l.key} data-often={l.key} className="flex min-h-[56px] items-center border-t border-border px-3.5 py-2">
            <span className="min-w-0 flex-1 text-pretty pr-2 text-body-small font-semibold leading-tight">{l.name}</span>
            {l.cells.map((c, i) => (
              <span key={people[i].id} className={`${cell} flex-none text-right`}>
                {c === null ? (
                  <span aria-hidden className="ml-auto block h-6 w-10 animate-pulse rounded-[3px] bg-secondary motion-reduce:animate-none" />
                ) : (
                  <Fragment>
                    <b className={`type-num block text-num ${best === null || best === i ? "" : "text-foreground/60"}`}>{c.of ? `${Math.round((c.right / c.of) * 100)}%` : " "}</b>
                    <span className="text-badge text-muted-foreground">{c.of ? `${c.right} of ${c.of}` : "none"}</span>
                  </Fragment>
                )}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
