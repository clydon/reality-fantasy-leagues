"use client";

// What the salary cap to play is made of: the money as one bar, a share each as wide as they cost; the tag with a price on a face; and everybody playing
// as a bar. The drawing's own parts (src/new/dev/money-lab/parts.tsx), kept free of the app's sign-in and server so the page opens by itself.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { UserRound, X } from "lucide-react";
import { faceUri } from "../../ui/face-art";
import { left, type Who, YOU } from "./rules";

export const MONEY = "var(--nd-amount)";
const INK = "#14120d";
export const cash = (n: number) => `$${n}`;
export const num = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n)}`;
const WHO: Record<Who, [name: string, face: string, color: string]> = {
  you: ["You", "round.cap.open.smile", "#5089c9"],
  kim: ["Kim", "bot.bun.happy.smile", "#a76bb0"],
  dev: ["Dev", "bot.cap.open.grin", "#f2804b"],
  lou: ["Lou", "bot.beanie.open.smile", "#4fa88a"],
  bea: ["Bea", "bot.bun.open.grin", "#d4a13a"],
  gus: ["Gus", "bot.cowboy.happy.smile", "#c9605f"],
  ivy: ["Ivy", "bot.bow.happy.grin", "#6d7fd6"],
  nell: ["Nell", "bot.party.happy.grin", "#3f9fb5"],
  otis: ["Otis", "bot.tophat.happy.grin", "#8a9a4b"],
  pam: ["Pam", "bot.headphones.open.grin", "#c7739c"],
  roy: ["Roy", "bot.mohawk.open.smile", "#9a7b5e"],
  zoe: ["Zoe", "bot.halo.open.smile", "#7c68b8"],
};
export const nameOf = (who: Who) => WHO[who][0];
/** The computers, in the order they join. */
export const BOTS: Who[] = Object.keys(WHO).filter((w) => w !== YOU);
export const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that counts to where it's going. */
export function Count({ to, ms = 420, from, sign = "" }: { to: number; ms?: number; from?: number; sign?: string }) {
  const [at, setAt] = useState(from ?? to);
  const was = useRef(from ?? to);
  useEffect(() => {
    const a = was.current;
    if (a === to) return;
    let id = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = still() ? 1 : Math.min(1, Math.max(0, (t - t0) / ms));
      const v = Math.round(a + (to - a) * (1 - (1 - k) ** 3));
      was.current = v;
      setAt(v);
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to, ms]);
  return <span data-to={to}>{`${at < 0 ? "−" : ""}${sign}${Math.abs(at)}`}</span>;
}

export const Face = ({ src, out = false, className = "" }: { src: string | null; out?: boolean; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a page of its own, with its pictures beside it
  <img src={src ?? undefined} alt="" draggable={false} className={`block bg-secondary object-cover object-[center_20%] transition-[filter,opacity] duration-300 ${out ? "opacity-60 grayscale" : ""} ${className}`} />
);
export const Look = ({ who, size }: { who: Who; size: number }) => (
  <span aria-hidden className={`block flex-none overflow-hidden rounded-[3px] ${who === YOU ? "ring-2 ring-foreground" : ""}`} style={{ width: size, height: size }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL) */}
    <img src={faceUri(WHO[who][1], WHO[who][2], size)} alt="" draggable={false} className="size-full" />
  </span>
);

type Size = "s" | "m" | "l";
const TAG: Record<Size, string> = { s: "h-5 pl-[11px] pr-1.5 text-row", m: "h-6 pl-[13px] pr-2 text-body", l: "h-8 pl-[18px] pr-2.5 text-num-lead" };
/** What somebody costs. `off`: more than there is to spend. */
export const Tag = ({ n, size = "m", off = false, className = "" }: { n: number; size?: Size; off?: boolean; className?: string }) => (
  <b data-tag={n} className={`type-num inline-flex flex-none items-center !not-italic ${TAG[size]} ${className.includes("absolute") ? "" : "relative"} ${className}`} style={{ clipPath: "polygon(7px 0, 100% 0, 100% 100%, 7px 100%, 0 50%)", background: off ? "#2b3142" : MONEY, color: off ? "#aab3c6" : INK }}>
    {off && <i aria-hidden className="absolute left-2.5 right-1 top-1/2 h-[2px] -translate-y-1/2 -rotate-6 bg-current" />}
    {cash(n)}
  </b>
);

export interface Share {
  id: string;
  name: string;
  photo: string | null;
  cost: number;
  /** Gone home: their money's on its way back. */
  gone?: boolean;
  onDrop?: () => void;
}
/** How much of the bar each has, in hundredths of it: what it is of the money, but a face never so thin that you can't see who it is or put a thumb on it. */
function widths(of: { v: number; least: number }[]): number[] {
  const held = new Set<number>();
  for (;;) {
    const room = 100 - [...held].reduce((t, i) => t + of[i].least, 0), all = of.reduce((t, x, i) => t + (held.has(i) ? 0 : x.v), 0);
    const thin = of.findIndex((x, i) => !held.has(i) && (x.v * room) / all < x.least - 1e-9);
    if (thin < 0) return of.map((x, i) => (held.has(i) ? x.least : (x.v * room) / all));
    held.add(thin);
  }
}
/** All the money there is: a share each as wide as they cost, and what's in nobody. `open`: how many there are to buy, a place each side by side, the money between
 *  them. `turn`: it's just changed hands, and nothing slides. `under`: what's said under a face, in the face's own width. `set`: it's there as it comes, nothing
 *  slides in (a name in it is measured). */
export function Bar({ of, open = 0, height = 100, turn = 0, least = 14, set = false, under }: { of: Share[]; open?: number; height?: number; turn?: number; least?: number; set?: boolean; under?: (x: Share) => ReactNode }) {
  const rest = left(of.map((x) => ({ paid: x.cost }))), pieces = rest > 0 ? Math.max(1, open) : 0;
  const w = widths([...of.map((x) => ({ v: x.cost, least })), ...Array.from({ length: pieces }, () => ({ v: rest / pieces, least: open ? least : 1.4 }))]);
  return (
    <div data-bar={rest} data-open={open} className="flex w-[calc(100%+2px)] overflow-hidden">
      {of.map((x, i) => {
        const inside = (
          <span className="relative block size-full overflow-hidden rounded-[2px] bg-secondary">
            <Face src={x.photo} out={x.gone} className="absolute inset-0 size-full !object-[center_34%]" />
            {x.onDrop && <span aria-hidden className="absolute right-1 top-1 grid size-6 place-items-center rounded-[2px] bg-[rgba(8,10,16,.78)]"><X className="size-4" strokeWidth={3} /></span>}
            <Tag n={x.cost} size={w[i] >= 21 ? "m" : "s"} className="absolute bottom-1 right-1" />
            {x.gone && <i aria-hidden className="cap-pay absolute inset-0" style={{ background: MONEY }} />}
          </span>
        );
        return (
          <span key={x.id} className={`${set ? "" : "cap-share"} block flex-none overflow-hidden pr-[2px]`} style={{ width: `${w[i]}%` }}>
            {x.onDrop ? (
              <button type="button" data-share={x.cost} data-drop={x.name} aria-label={`Take out ${x.name}, ${cash(x.cost)}`} onClick={x.onDrop} className="relative block w-full" style={{ height }}>{inside}</button>
            ) : (
              <span data-share={x.cost} role="img" aria-label={`${x.name}, ${cash(x.cost)}`} className="relative block w-full" style={{ height }}>{inside}</span>
            )}
            {under?.(x)}
          </span>
        );
      })}
      {Array.from({ length: pieces }, (_, i) => (
        <span key={`money${turn}.${i}`} aria-hidden data-money className="cap-money block flex-none pr-[2px]" style={{ width: `${w[of.length + i]}%` }}>
          <i className="grid place-items-center overflow-hidden rounded-[2px]" style={{ background: MONEY, color: INK, height }}>{open > 0 && <UserRound className="size-9 flex-none opacity-40" strokeWidth={2} />}</i>
        </span>
      ))}
    </div>
  );
}

/** The money over the bar, the biggest thing on any page you buy on: what's left and how many it's for. One letter for the words and the number. `nudge`: somebody
 *  there's no buying was tapped. */
export function Plate({ of, open, nudge = 0, say, turn }: { of: Share[]; open: number; nudge?: number; say: string; turn?: number }) {
  const rest = left(of.map((x) => ({ paid: x.cost }))), shake = nudge ? (nudge % 2 ? "cap-nudge" : "cap-nudge-b") : "";
  return (
    <section data-plate className="bg-plate px-4 pb-3 pt-2.5" aria-label={`${cash(rest)} ${say}`}>
      <p className="type-caption mb-2 flex h-10 items-baseline gap-2.5 whitespace-nowrap italic tabular-nums">
        <b className="text-headline" style={{ color: MONEY }} data-left={rest}><Count to={rest} sign="$" ms={300} /></b>
        <span className="text-num-lead">{say}</span>
      </p>
      <div className={shake}><Bar of={of} open={open} turn={turn} /></div>
    </section>
  );
}

export const Play = ({ children, off = false, tone = "must", ...rest }: { children: ReactNode; off?: boolean; tone?: "must" | "quiet"; onClick: () => void }) => (
  <button type="button" {...rest} disabled={off} className={`nd-press flex h-[54px] w-full items-center justify-center rounded-[3px] px-4 text-body font-bold ${off ? "bg-secondary text-plate-muted" : tone === "must" ? "bg-chyron text-chyron-foreground" : "bg-card outline-1 -outline-offset-1 outline-input"}`}>
    {children}
  </button>
);
/** `wait`: what's above it is still being told. `still`: it's only just come, and a second tap isn't for it. */
export const Foot = ({ children, wait = false, still: held = false }: { children: ReactNode; wait?: boolean; still?: boolean }) => (
  <div data-foot className={`sticky bottom-0 z-10 mt-auto border-t border-border bg-background px-4 pb-3.5 pt-3 transition-opacity duration-200 ${wait ? "opacity-30" : ""} ${wait || held ? "pointer-events-none" : ""}`}>{children}</div>
);

/** Something carried from where it was to where it is, once: the money somebody hands back. */
export function useCarried(go: boolean, from: () => Element | null | undefined) {
  const ref = useRef<HTMLSpanElement>(null);
  const was = useRef(go);
  useLayoutEffect(() => {
    if (was.current === go) return;
    was.current = go;
    const a = from()?.getBoundingClientRect(), el = ref.current;
    if (!go || !a || !el || still() || !el.animate) return;
    const b = el.getBoundingClientRect();
    el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.3, 0, .1, 1)" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it goes
  }, [go]);
  return ref;
}
