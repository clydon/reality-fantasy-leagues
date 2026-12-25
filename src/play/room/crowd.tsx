"use client";

// Everybody who's come, standing on the two teams' ground as their animals (docs/design-round/guests-shape.md, "The idea"; drawn in the lab:
// src/new/dev/guests-lab/room.tsx). They land one by one, stand on each other, and what somebody's just said is over the pile, where nobody stands.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { heightOf, topOf, type Piles } from "../../../rooms/src/piles";
import { Pet } from "../pet";

export interface Standing {
  id: string;
  name: string;
  you?: boolean;
  /** Their connection's gone. */
  gone?: boolean;
}
const GAP = 4;
const LABEL = 20;
/** Kept at the top of the ground for what's said. */
const BAND = 46;
/** Past this many, nobody has their name under them. */
export const NAMED = 12;
const perRow = (w: number, s: number) => Math.max(1, Math.floor((w + GAP) / (s + GAP)));
/** Sized for a few more than there are, so everyone doesn't shrink a little each time somebody walks in. */
const STEPS = [2, 4, 5, 8, 12, 16, 25, 40, 61, 100, 250];
const roomFor = (n: number) => STEPS.find((x) => x >= n) ?? n;
/** Smaller than this an animal's a dot: on a short phone a few of a crowd stand for it, and how many there are is said over them. */
const LEAST = 18;

function sizeFor(n: number, w: number, h: number, named: boolean): number {
  const label = named ? LABEL : 0;
  // Two or three is how most rooms are: they're the picture, not a corner of it.
  let s = named ? (n <= 2 ? 112 : n <= 4 ? 96 : 68) : n <= 12 ? 58 : n <= 30 ? 48 : 38;
  while (s > 14 && Math.ceil(n / perRow(w, s)) * (s + GAP + label) > h) s--;
  return s;
}
/** Up to this many stand up by the letters rather than down at the foot. */
const FEW = 4;
/** From the front, and from the middle out, so whoever's first (you) is front and centre. */
function places(people: Standing[], s: number, w: number, h: number, named: boolean, up = true) {
  const step = s + GAP;
  const tall = step + (named ? LABEL : 0);
  const per = perRow(w, s);
  const at = new Map<string, { x: number; y: number }>();
  // Room's left over them for one on another's head, and for what's said.
  const lift = up && people.length <= FEW ? Math.max(0, h - tall - s - BAND) * 0.45 : 0;
  for (let r = 0; r * per < people.length; r++) {
    const row = people.slice(r * per, (r + 1) * per);
    const cols = row.map((_, i) => i).sort((a, b) => Math.abs(a - (row.length - 1) / 2) - Math.abs(b - (row.length - 1) / 2) || a - b);
    row.forEach((g, i) => at.set(g.id, { x: (w - row.length * step + GAP) / 2 + cols[i] * step, y: h - lift - (r + 1) * tall + GAP }));
  }
  return at;
}

/** The run to trivia's answers: whoever's gone is on their side, piled in the order they went; whoever hasn't waits over them, as they stood. */
function running(people: Standing[], run: Run, s: number, w: number, h: number, named: boolean) {
  const half = w / 2 - 12;
  const tall = s + GAP + (named ? LABEL : 0);
  const ran = run.order.flatMap((id) => people.find((g) => g.id === id) ?? []);
  const on = [0, 1].map((k) => ran.filter((g) => run.side.get(g.id) === k));
  const at = new Map<string, { x: number; y: number }>();
  on.forEach((xs, k) => places(xs, s, half, h, named, false).forEach((p, id) => at.set(id, { x: p.x + (k ? w - half : 0), y: p.y })));
  const per = perRow(half, s);
  const front = Math.max(...on.map((xs) => Math.ceil(xs.length / per))) * tall;
  const stood = places(people, s, w, h, named, false);
  const rows = [...new Set([...stood.values()].map((p) => p.y))].sort((a, b) => b - a);
  const close = Math.min(tall, Math.max(12, (h - front - 8) / rows.length));
  return new Map(people.map((g) => [g.id, run.gone.has(g.id) ? at.get(g.id)! : { x: stood.get(g.id)!.x, y: Math.max(0, h - front - 8 - (rows.indexOf(stood.get(g.id)!.y) + 1) * close + GAP) }]));
}
type Run = { order: string[]; gone: ReadonlySet<string>; side: ReadonlyMap<string, 0 | 1> };

export interface Bubble {
  id: number;
  who: string;
  text: string;
}
export function Crowd({ people: all, grey, run, fate, falls, on, hops = {}, onTap, tapWords = "Stand on them", bubbles, onBubble, cheer = false, className = "" }: { /** Still thinking. */ grey?: ReadonlySet<string>; /** The run to the answers. */ run?: Run | null; /** It's over: who's right jumps, who's wrong goes through the floor. */ fate?: ReadonlyMap<string, "up" | "down"> | null; falls?: Record<string, number>; /** You first, then as they came. */ people: Standing[]; /** Who's on whom. */ on: Piles; hops?: Record<string, number>; onTap?: (id: string) => void; /** What a tap on somebody is, where it isn't getting on top of them. */ tapWords?: string; /** What's just been said, oldest first; given at all, there's room kept for it. */ bubbles?: Bubble[]; onBubble?: (who: string) => void; cheer?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number] | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setSize([el.clientWidth, el.clientHeight]);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const wants = all.length <= NAMED;
  const n = roomFor(all.length);
  const band = bubbles ? BAND : 0;
  // Names while there's room to read them: on a short phone faces matter more, and a tap says who anybody is.
  const [s, named, few] = useMemo((): [number, boolean, number] => {
    if (!size) return [0, wants, Infinity];
    // With trivia on, there's a row kept over the answers for whoever hasn't run.
    const most = (named: boolean, n: number) => {
      const w = sizeFor(n, size[0], size[1] - band, named);
      if (grey && n <= NAMED) {
        // The biggest that stands two deep and a row over: a table of five is the picture before the game.
        let s = Math.min(w, n <= FEW ? 84 : 999);
        while (s > 14 && (Math.ceil(n / 2 / perRow(size[0] / 2 - 12, s)) + 1) * (s + GAP + (named ? LABEL : 0)) + 8 > size[1]) s--;
        return s;
      }
      return grey ? Math.min(w, Math.floor((size[1] - 8) / (Math.ceil(n / 2 / perRow(size[0] / 2 - 12, w)) + 1)) - GAP - (named ? LABEL : 0)) : w;
    };
    const w = most(wants, n);
    if (wants) return w < 34 ? [Math.max(14, most(false, n)), false, Infinity] : [w, wants, Infinity];
    for (const k of [...STEPS].reverse()) if (k <= n && k >= NAMED && most(false, k) >= LEAST) return [most(false, k), false, k < n ? k : Infinity];
    return [Math.max(14, w), false, Infinity];
  }, [size, n, wants, band, grey]);
  // Whoever's just said something is one of the few.
  const people = useMemo(() => {
    if (all.length <= few) return all;
    const shown = all.slice(0, few);
    (bubbles ?? []).forEach((b, i) => ((p) => p && !shown.includes(p) && (shown[few - 1 - i] = p))(all.find((p) => p.id === b.who)));
    return shown;
  }, [all, few, bubbles]);
  const quiz = !!grey;
  const at = useMemo(() => (size && s ? (run ? running(people, run, s, size[0], size[1], named) : places(people, s, size[0], size[1], named, !quiz)) : null), [size, s, people, named, run, quiz]);
  const talking = bubbles?.at(-1)?.who ?? null;
  return (
    <div ref={box} data-crowd={all.length} className={`relative ${className}`}>
      {at &&
        people.map((g) => {
          const high = heightOf(on, g.id);
          let foot = g.id;
          for (let i = 0; i < high; i++) foot = on[foot];
          const base = at.get(foot) ?? at.get(g.id)!;
          // A tall pile closes up before it leaves the ground it's on, with room over it for a name and a hop.
          const most = heightOf(on, topOf(on, foot));
          const p = high ? { x: base.x, y: base.y - high * Math.min(s * 0.86, Math.max(8, (base.y - 38) / most)) } : base;
          // In a pile only whoever's on top wears a name, over their head.
          const top = !Object.values(on).includes(g.id);
          return (
            <span key={g.id} data-guest={g.name} data-high={high} className="gl-move absolute left-0 top-0 block" style={{ transform: `translate(${p.x}px, ${p.y}px)`, width: s, zIndex: talking === g.id ? 25 : high ? 10 + high : g.you ? 5 : 1 }}>
              {onTap && <button type="button" data-tap={g.name} aria-label={g.you ? "You. Hop" : `${g.name}. ${tapWords}`} onClick={() => onTap(g.id)} className="absolute inset-0 z-10 block rounded-[3px] focus-visible:outline-2 focus-visible:outline-white" />}
              <span key={falls?.[g.id] ?? 0} className={`block ${fate?.get(g.id) === "down" ? "gl-fall" : "gl-land"}`} style={fate?.get(g.id) === "down" ? ({ animationDelay: `${Math.round(p.x * 7 + p.y * 3) % 170}ms`, "--gl-spin": `${(Math.round(p.x) % 2 ? 1 : -1) * (30 + (Math.round(p.x + p.y) % 60))}deg` } as CSSProperties) : undefined}>
                <span key={`${high}:${hops[g.id] ?? 0}`} className={`relative block ${cheer || fate?.get(g.id) === "up" ? "gl-cheer" : high || hops[g.id] ? "gl-hop" : ""}`} style={cheer ? { animationDelay: `${Math.round(p.x + p.y) % 260}ms` } : undefined}>
                  <span className={`block rounded-[3px] transition-transform duration-200 ${g.gone ? "opacity-45 grayscale" : ""} ${g.you ? "outline-[2.5px] outline-offset-[1.5px] outline-white" : ""} ${talking === g.id ? `relative z-10 shadow-[0_6px_18px_rgba(0,0,0,.55)] ${people.length > FEW ? "scale-[1.22]" : ""}` : ""}`}>
                    <span className="gl-think block" data-grey={grey?.has(g.id) || undefined}>
                      <Pet id={g.id} size={s} />
                    </span>
                  </span>
                  {named && top && <span className={high ? "absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-[#06080c] px-1.5 py-0.5 text-detail font-bold leading-none" : "-mx-1 mt-1 block truncate text-center text-detail font-semibold leading-[1.2]"}>{g.you ? "You" : g.name}</span>}
                </span>
              </span>
            </span>
          );
        })}
      {at && size && bubbles && <Said bubbles={bubbles} names={named && new Set([...at.values()].map((p) => p.y)).size === 1 ? null : new Map(people.map((g) => [g.id, g.name]))} at={at} on={on} s={s} w={size[0]} onBubble={onBubble} />}
    </div>
  );
}

/** The newest two of them: the newest lowest, the one before it over it and going. Never on anybody's face. Past one row of people a tail points at
 *  whoever's behind them, so it says the name instead. */
function Said({ bubbles, names, at, on, s, w, onBubble }: { bubbles: Bubble[]; names: Map<string, string> | null; at: Map<string, { x: number; y: number }>; on: Piles; s: number; w: number; onBubble?: (who: string) => void }) {
  const high = Math.min(...[...at].filter(([id]) => !on[id]).map(([id, p]) => p.y - heightOf(on, topOf(on, id)) * s * 0.86));
  const shown = bubbles.filter((b) => at.has(b.who)).slice(-2);
  return shown.map((b, i) => {
    const newest = i === shown.length - 1;
    let foot = b.who;
    for (let k = heightOf(on, b.who); k > 0; k--) foot = on[foot];
    const p = at.get(foot)!;
    const mid = p.x + s / 2;
    const name = names?.get(b.who);
    const wide = Math.min(w * 0.82, 54 + (b.text.length + (name ? name.length + 1 : 0)) * 7.3);
    const left = Math.max(0, Math.min(w - wide, mid - wide / 2));
    const base = Math.max(38, high - 8) - (newest ? 0 : 40);
    if (base < 30) return null;
    return (
      <span key={b.id} data-bubble={b.text} className={`gl-said pointer-events-none absolute inset-0 block transition-opacity duration-300 ${newest ? "z-30" : "z-20 opacity-60"}`}>
        {newest && !names && <i aria-hidden className="absolute block size-2.5 rotate-45 bg-[#2b3447]" style={{ left: Math.max(left + 8, Math.min(left + wide - 18, mid - 5)), top: base - 5 }} />}
        <button type="button" onClick={() => onBubble?.(b.who)} className="pointer-events-auto absolute flex h-[36px] items-center gap-1.5 rounded-[4px] bg-[#2b3447] pl-1.5 pr-2.5 text-left shadow-[0_6px_16px_rgba(0,0,0,.4)]" style={{ left, top: base - 36, width: wide }}>
          <Pet id={b.who} size={22} />
          <span className="min-w-0 truncate text-body-small font-bold">
            {name && <span className="mr-1.5 text-white/75">{name}</span>}
            {b.text}
          </span>
        </button>
      </span>
    );
  });
}
