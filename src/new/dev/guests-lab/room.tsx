"use client";

// The room (docs/design-round/guests-shape.md): two teams' fields, and everyone who's come standing on them as their animals. They land one
// by one, walk to the side they say, and jump when somebody wins. Local development only.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Pet } from "./pet";
import type { Guest } from "./night";

// Shared with the page that's built (gameyourshow.com/play).
export { Bar, Fields, Fit } from "../../../play/parts";

const NOBODY: Piles = {};
const GAP = 4;
const perRow = (w: number, s: number) => Math.max(1, Math.floor((w + GAP) / (s + GAP)));
const LABEL = 20;

/** One size for everybody: the largest that fits when nobody's chosen and when the last of them has. */
function sizeFor(all: Guest[], w: number, h: number, named: boolean, cap?: number, /** Rows to keep for whoever hasn't said while the rest have: where words go over them too. */ behind = 0): number {
  const half = w / 2 - 12;
  const label = named ? LABEL : 0;
  const most = Math.max(...[0, 1].map((k) => all.filter((g) => g.side === k).length));
  let s = cap ?? (named ? (all.length <= 4 ? 80 : 68) : all.length <= 12 ? 58 : all.length <= 30 ? 48 : 38);
  while (s > 14 && Math.max(Math.ceil(all.length / perRow(w, s)), Math.ceil(most / perRow(half, s)) + behind) * (s + GAP + label) > h) s--;
  return s;
}

/** Where everyone stands: whoever's said a side is on it, from the front; whoever hasn't keeps their own column behind them, a row's people
 *  moving together as the front fills. So each person walks once and hardly anyone shuffles; only with no room left do they close up. */
function standing(people: Guest[], said: Set<string> | null, s: number, w: number, h: number, named: boolean) {
  const half = w / 2 - 12;
  const step = s + GAP;
  const tall = step + (named ? LABEL : 0);
  const at = new Map<string, { x: number; y: number }>();
  const place = (xs: Guest[], left: number, width: number, base: number) => {
    const per = perRow(width, s);
    for (let r = 0; r * per < xs.length; r++) {
      const row = xs.slice(r * per, (r + 1) * per);
      // From the middle out, so whoever came first (you) is front and centre.
      const cols = row.map((_, i) => i).sort((a, b) => Math.abs(a - (row.length - 1) / 2) - Math.abs(b - (row.length - 1) / 2) || a - b);
      row.forEach((g, i) => at.set(g.id, { x: left + (width - row.length * step + GAP) / 2 + cols[i] * step, y: base - (r + 1) * tall + GAP }));
    }
    return Math.ceil(xs.length / per) * tall;
  };
  const chose = people.filter((g) => said?.has(g.id));
  const front = Math.max(...[0, 1].map((k) => place(chose.filter((g) => g.side === k), k ? w - half : 0, half, h)));
  const waiting = people.filter((g) => !said?.has(g.id));
  if (!waiting.length) return at;
  const kept = new Map(at);
  place(people, 0, w, h);
  if (front) {
    const rows = [...new Set(waiting.map((g) => at.get(g.id)!.y))].sort((a, b) => b - a);
    const base = h - front - 8;
    if (rows.length * tall > base) place(waiting, 0, w, Math.max(base, Math.ceil(waiting.length / perRow(w, s)) * tall));
    else for (const g of waiting) at.set(g.id, { x: at.get(g.id)!.x, y: base - (rows.indexOf(at.get(g.id)!.y) + 1) * tall + GAP });
  }
  for (const [id, p] of kept) at.set(id, p);
  return at;
}

/** The run to the answers: whoever's gone is where they'll end up, piled in the order they went; whoever hasn't yet waits over them, as they stood. */
function running(people: Guest[], order: string[], gone: Set<string>, s: number, w: number, h: number, named: boolean) {
  const by = new Map(people.map((g) => [g.id, g]));
  const ran = order.map((id) => by.get(id)).filter((g) => !!g);
  const end = standing([...ran, ...people.filter((g) => !order.includes(g.id))], new Set(ran.map((g) => g.id)), s, w, h, named);
  const stood = standing(people, null, s, w, h, named);
  const front = Math.max(0, ...ran.map((g) => h - end.get(g.id)!.y));
  const rows = [...new Set([...stood.values()].map((p) => p.y))].sort((a, b) => b - a);
  const tall = Math.min(s + GAP + (named ? LABEL : 0), (h - front - 8) / rows.length);
  return new Map(people.map((g) => [g.id, gone.has(g.id) ? end.get(g.id)! : { x: stood.get(g.id)!.x, y: h - front - 8 - (rows.indexOf(stood.get(g.id)!.y) + 1) * tall + GAP }]));
}

/** Who's standing on whom, and how high each is: 0 on the ground. The whole toy is this one small map, so the answer everyone gets once a
 *  second carries it, and whoever arrives late sees the piles as they stand. */
export type Piles = Record<string, string>;
export function heightOf(on: Piles, id: string): number {
  let h = 0;
  for (let at: string | undefined = on[id]; at && h < 40; at = on[at]) h++;
  return h;
}
/** The top of the pile somebody's in: where you land when you tap any of them. */
export function topOfPile(on: Piles, id: string): string {
  let at = id;
  for (let i = 0; i < 40; i++) {
    const up = Object.keys(on).find((k) => on[k] === at);
    if (!up) return at;
    at = up;
  }
  return at;
}
export const tallest = (on: Piles) => (Object.keys(on).length ? Math.max(...Object.keys(on).map((id) => heightOf(on, id))) + 1 : 1);

/** What somebody's just said, over the pile: at the top of the ground, where nobody stands, so it's never on anybody's face. Whoever said it
 *  stands out in the pile, and in a crowd, where nobody has a name, it's in the words. The newest is lowest; the one before is over it, going. */
export interface Bubble {
  id: string;
  who: string;
  text: string;
  /** Where nobody's name is under them. */
  name?: string;
}
const BAND = 46;

export function Crowd({ grey, run, tag, fate, falls, bubbles, onBubble, people, all, said, named: wantsNames = false, photos = false, cheer = false, on = NOBODY, hops, onTap, cap, className = "" }: { /** Still thinking. */ grey?: Set<string> | null; /** The run to the answers: everybody who will, first to last, and who's gone. */ run?: { order: string[]; gone: Set<string> } | null; /** Words over one of them, wherever they are. */ tag?: { id: string; text: string } | null; /** Trivia's over for this one: who's right jumps, who's wrong goes through the floor. */ fate?: Map<string, "up" | "down"> | null; /** How often each has fallen already: they come back in from the top. */ falls?: Record<string, number>; /** What's just been said, oldest first; given at all, there's room kept for it. */ bubbles?: Bubble[]; onBubble?: (who: string) => void; /** The largest a face goes, where the ground's all theirs. */ cap?: number; /** The toy: who's on whom. */ on?: Piles; /** How often each has hopped. */ hops?: Record<string, number>; onTap?: (id: string) => void; /** Who's here now. */ people: Guest[]; /** Everyone who'll come: sizes them once. */ all: Guest[]; said: Set<string> | null; /** Friends, by name; a public party's are only their animals. */ named?: boolean; /** Nobody's own picture in a room: four letters open it, and anyone could guess them. */ photos?: boolean; cheer?: boolean; className?: string }) {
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
  const band = bubbles ? BAND : 0;
  // Names while there's room to read them: on a short phone faces matter more, and a tap says who anybody is.
  const [s, named] = useMemo((): [number, boolean] => {
    if (!size) return [0, wantsNames];
    const fit = (n: boolean) => sizeFor(all, size[0], size[1] - band, n, cap, band && size[1] > 230 ? 1 : 0);
    const withNames = fit(wantsNames);
    return wantsNames && withNames < 34 ? [fit(false), false] : [withNames, wantsNames];
  }, [size, all, wantsNames, cap, band]);
  const at = useMemo(() => (size && s ? (run ? running(people, run.order, run.gone, s, size[0], size[1], named) : standing(people, said, s, size[0], size[1], named)) : null), [size, s, people, said, named, run]);
  const talking = bubbles?.at(-1)?.who ?? null;
  return (
    <div ref={box} data-crowd={people.length} className={`relative ${className}`} role="img" aria-label={`${people.length} here`}>
      {at &&
        people.map((g) => {
          const high = heightOf(on, g.id);
          let foot = g.id;
          for (let i = 0; i < high; i++) foot = on[foot];
          const base = at.get(foot) ?? at.get(g.id)!;
          // A tall pile closes up before it leaves the ground it's on, with room over it for a name and a hop.
          const most = heightOf(on, topOfPile(on, foot));
          const p = high ? { x: base.x, y: base.y - high * Math.min(s * 0.86, Math.max(8, (base.y - 38) / most)) } : base;
          // In a pile only whoever's on top wears a name, over their head.
          const top = !Object.values(on).includes(g.id);
          const label = "block truncate text-center text-detail font-semibold leading-[1.2] -mx-1 mt-1";
          const chose = !!said?.has(g.id);
          return (
            <span key={g.id} data-guest={g.id} className="gl-move absolute left-0 top-0 block" style={{ transform: `translate(${p.x}px, ${p.y}px)`, width: s, zIndex: talking === g.id || tag?.id === g.id ? 25 : high ? 10 + high : g.you ? 5 : 1 }}>
              {onTap && <button type="button" data-tap={g.id} aria-label={g.you ? "Hop" : "Stand on them"} onClick={() => onTap(g.id)} className="absolute inset-0 z-10 block rounded-[3px] focus-visible:outline-2 focus-visible:outline-white" />}
              <span key={falls?.[g.id] ?? 0} className={`block ${fate?.get(g.id) === "down" ? "gl-fall" : "gl-land"}`} style={fate?.get(g.id) === "down" ? ({ animationDelay: `${Math.round(p.x * 7 + p.y * 3) % 170}ms`, "--gl-spin": `${(Math.round(p.x) % 2 ? 1 : -1) * (30 + (Math.round(p.x + p.y) % 60))}deg` } as React.CSSProperties) : undefined}>
                <span key={`${chose}:${high}:${hops?.[g.id] ?? 0}`} className={`relative block ${cheer || fate?.get(g.id) === "up" ? "gl-cheer" : chose || high || hops?.[g.id] ? "gl-hop" : ""}`} style={cheer || fate?.get(g.id) === "up" ? { animationDelay: `${Math.round(p.x + p.y) % 260}ms` } : undefined}>
                  <span className={`block rounded-[3px] transition-transform duration-200 ${g.you ? "outline-[2.5px] outline-offset-[1.5px] outline-white" : ""} ${talking === g.id ? "relative z-10 scale-[1.22] shadow-[0_6px_18px_rgba(0,0,0,.55)]" : ""}`}>
                    <span className="gl-think block" data-grey={grey?.has(g.id) || undefined}>
                      <Pet id={g.id} name={g.name} size={s} photo={photos} />
                    </span>
                  </span>
                  {tag?.id === g.id && <span data-took={tag.text} className={`gl-in absolute bottom-[calc(100%+6px)] z-40 whitespace-nowrap ${size && p.x > size[0] * 0.5 ? "right-0" : "left-0"} rounded-[3px] bg-white px-2 py-1 text-body-small font-bold leading-none text-[#06080c]`}>{tag.text}</span>}
                  {named && top && <span className={high ? "absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-[#06080c] px-1.5 py-0.5 text-detail font-bold leading-none" : label}>{g.you ? "You" : g.name}</span>}
                </span>
              </span>
            </span>
          );
        })}
      {at && size && bubbles && <Said bubbles={named ? bubbles : bubbles.map((b) => ({ ...b, name: people.find((g) => g.id === b.who)?.name }))} at={at} on={on} s={s} w={size[0]} onBubble={onBubble} />}
    </div>
  );
}

/** The newest two of them. */
function Said({ bubbles, at, on, s, w, onBubble }: { bubbles: Bubble[]; at: Map<string, { x: number; y: number }>; on: Piles; s: number; w: number; onBubble?: (who: string) => void }) {
  // The highest anybody stands: words go over that.
  const high = Math.min(...[...at].filter(([id]) => !on[id]).map(([id, p]) => p.y - heightOf(on, topOfPile(on, id)) * s * 0.86));
  const shown = bubbles.filter((b) => at.has(b.who)).slice(-2);
  return (
    <>
      {shown.map((b, i) => {
        const newest = i === shown.length - 1;
        let foot = b.who;
        for (let k = heightOf(on, b.who); k > 0; k--) foot = on[foot];
        const p = at.get(foot)!;
        const mid = p.x + s / 2;
        const wide = Math.min(w * 0.82, 54 + (b.text.length + (b.name ? b.name.length + 1 : 0)) * 7.9);
        const left = Math.max(0, Math.min(w - wide, mid - wide / 2));
        const base = Math.max(38, high - 8) - (newest ? 0 : 40);
        if (base < 30) return null;
        return (
          <span key={b.id} data-bubble={b.who} data-newest={newest} className={`gl-said pointer-events-none absolute inset-0 block transition-opacity duration-300 ${newest ? "z-30" : "z-20 opacity-60"}`}>
            {newest && <i aria-hidden className="absolute block size-2.5 rotate-45 bg-[#2b3447]" style={{ left: Math.max(left + 8, Math.min(left + wide - 18, mid - 5)), top: base - 5 }} />}
            <button type="button" data-said-by={b.who} onClick={() => onBubble?.(b.who)} className="pointer-events-auto absolute flex h-[36px] items-center gap-1.5 rounded-[4px] bg-[#2b3447] pl-1.5 pr-2.5 text-left shadow-[0_6px_16px_rgba(0,0,0,.4)]" style={{ left, top: base - 36, width: wide }}>
              <Pet id={b.who} size={22} />
              <span className="min-w-0 truncate text-body-small font-bold">
                {b.name && <span className="mr-1.5 text-white/75">{b.name}</span>}
                {b.text}
              </span>
            </button>
          </span>
        );
      })}
    </>
  );
}

/** Whose room it is: the host's face and name, the only one here with a mark. */
export function Whose({ name, id, handle }: { name: string; id: string; /** Their own username, the one thing nobody else can have. */ handle?: string }) {
  return (
    <span className="flex h-11 min-w-0 items-center gap-2.5 text-body font-bold">
      <Pet id={id} name={name} size={30} />
      <span className="min-w-0 truncate">{name}&rsquo;s room</span>
      {handle && <span className="flex-none text-body-small font-semibold text-white/75">{handle}</span>}
    </span>
  );
}

/** A clock for the films: how many ms since this began, a step at a time; still at 0 without one. */
export function useFilm(on: boolean, step = 100): number {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now();
    // The drawing check (guests-lab-draws.js) has the page work once a second, as the build will: a film works it twenty times.
    const id = setInterval(() => setT(performance.now() - t0), (window as { __filmStep?: number }).__filmStep ?? step);
    return () => clearInterval(id);
  }, [on, step]);
  return t;
}
