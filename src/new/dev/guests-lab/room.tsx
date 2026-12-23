"use client";

// The room (docs/design-round/guests-shape.md): two teams' fields, and everyone who's come standing on them as their animals. They land one
// by one, walk to the side they say, and jump when somebody wins. Local development only.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Side } from "../../sports/live-strip";
import { colourField } from "../../sports/team-field";
import { Pet } from "./pet";
import type { Guest } from "./night";

/** One line as large as its box is wide, never past `max` (the hub's own: home-round-b kit.tsx Fit). */
export function Fit({ children, max = 64, className = "" }: { children: string; max?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const guess = Math.min(max, 358 / (children.length * 0.47));
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const fit = () => {
      el.style.fontSize = "100px";
      const w = el.offsetWidth;
      el.style.fontSize = `${Math.min(max, Math.floor((95 * box.clientWidth) / w))}px`;
    };
    fit();
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      on = false;
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [children, max]);
  return (
    <span ref={ref} className={`inline-block whitespace-nowrap ${className}`} style={{ fontSize: guess }}>
      {children}
    </span>
  );
}

/** The two teams' fields on the house's forward slant (their colours alone, never a logo: this page is for strangers). `lit`: yours. `parted`: the curtain, drawn. */
export function Fields({ sides, lit = null, parted = false }: { sides: Side[]; lit?: 0 | 1 | "both" | null; parted?: boolean }) {
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden">
      {sides.map((s, i) => (
        <span
          key={s.id}
          className={`gl-part absolute inset-y-0 block overflow-hidden ${i ? "left-[calc(50%-28px)] right-0 [clip-path:polygon(56px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[calc(50%-28px)]"}`}
          style={{ transform: parted ? `translateX(${i ? 115 : -115}%)` : "none", background: colourField(`#${s.color}`, "rest", !i) }}
        >
          <span className="absolute inset-0 block transition-opacity duration-300" style={{ opacity: lit === i || lit === "both" ? 1 : 0.42, background: `linear-gradient(${i ? 250 : 110}deg, ${colourField(`#${s.color}`, "lit", !i)}, transparent 92%)` }} />
        </span>
      ))}
      <span className={`absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.5),rgba(6,8,12,.12)_34%,rgba(6,8,12,.3)_70%,rgba(6,8,12,.72))] transition-opacity duration-300 ${parted ? "opacity-0" : ""}`} />
    </span>
  );
}

const NOBODY: Piles = {};
const GAP = 4;
const perRow = (w: number, s: number) => Math.max(1, Math.floor((w + GAP) / (s + GAP)));
const LABEL = 20;

/** One size for everybody: the largest that fits when nobody's chosen and when the last of them has. */
function sizeFor(all: Guest[], w: number, h: number, named: boolean, cap?: number): number {
  const half = w / 2 - 12;
  const label = named ? LABEL : 0;
  const most = Math.max(...[0, 1].map((k) => all.filter((g) => g.side === k).length));
  let s = cap ?? (named ? (all.length <= 4 ? 80 : 68) : all.length <= 12 ? 58 : all.length <= 30 ? 48 : 38);
  while (s > 14 && Math.max(Math.ceil(all.length / perRow(w, s)), Math.ceil(most / perRow(half, s))) * (s + GAP + label) > h) s--;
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

export function Crowd({ people, all, said, named = false, photos = false, cheer = false, on = NOBODY, hops, onTap, cap, className = "" }: { /** The largest a face goes, where the ground's all theirs. */ cap?: number; /** The toy: who's on whom. */ on?: Piles; /** How often each has hopped. */ hops?: Record<string, number>; onTap?: (id: string) => void; /** Who's here now. */ people: Guest[]; /** Everyone who'll come: sizes them once. */ all: Guest[]; said: Set<string> | null; /** Friends, by name; a public party's are only their animals. */ named?: boolean; /** Nobody's own picture in a room: four letters open it, and anyone could guess them. */ photos?: boolean; cheer?: boolean; className?: string }) {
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
  const s = useMemo(() => (size ? sizeFor(all, size[0], size[1], named, cap) : 0), [size, all, named, cap]);
  const at = useMemo(() => (size && s ? standing(people, said, s, size[0], size[1], named) : null), [size, s, people, said, named]);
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
            <span key={g.id} data-guest={g.id} className="gl-move absolute left-0 top-0 block" style={{ transform: `translate(${p.x}px, ${p.y}px)`, width: s, zIndex: high ? 10 + high : g.you ? 5 : 1 }}>
              {onTap && <button type="button" data-tap={g.id} aria-label={g.you ? "Hop" : "Stand on them"} onClick={() => onTap(g.id)} className="absolute inset-0 z-10 block rounded-[3px] focus-visible:outline-2 focus-visible:outline-white" />}
              <span className="gl-land block">
                <span key={`${chose}:${high}:${hops?.[g.id] ?? 0}`} className={`relative block ${cheer ? "gl-cheer" : chose || high || hops?.[g.id] ? "gl-hop" : ""}`} style={cheer ? { animationDelay: `${Math.round(p.x + p.y) % 260}ms` } : undefined}>
                  <span className={`block rounded-[3px] ${g.you ? "outline-[2.5px] outline-offset-[1.5px] outline-white" : ""}`}>
                    <Pet id={g.id} name={g.name} size={s} photo={photos} />
                  </span>
                  {named && top && <span className={high ? "absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-[#06080c] px-1.5 py-0.5 text-detail font-bold leading-none" : label}>{g.you ? "You" : g.name}</span>}
                </span>
              </span>
            </span>
          );
        })}
    </div>
  );
}

/** The one thing to do: the hub's own bar, cut on the forward slant. */
export function Bar({ title, line, tone = "must", onClick, end, disabled, type = "button", data }: { title: string; line?: ReactNode; tone?: "must" | "glass"; onClick?: () => void; end?: ReactNode; disabled?: boolean; type?: "button" | "submit"; data?: string }) {
  const must = tone === "must";
  return (
    <button type={type} data-bar={data} disabled={disabled} onClick={onClick} className={`nd-press relative isolate flex min-h-[66px] w-full items-center gap-3 px-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50 ${must ? "text-chyron-foreground" : "text-white"}`}>
      <span aria-hidden className={`absolute inset-0 -z-10 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] ${must ? "bg-chyron" : "bg-white/[.24]"}`} />
      <span className="min-w-0 flex-1">
        <b className="type-caption gl-26 block whitespace-nowrap">{title}</b>
        {line && <span className={`mt-1 block text-body-small font-semibold leading-tight ${must ? "opacity-80" : "text-white/85"}`}>{line}</span>}
      </span>
      {end && <span className="mr-3 flex-none">{end}</span>}
    </button>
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
    const id = setInterval(() => setT(performance.now() - t0), step);
    return () => clearInterval(id);
  }, [on, step]);
  return t;
}
