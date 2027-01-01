"use client";

// What the salary cap to play is made of: the money as one bar, a share each as wide as they cost; the tag with a price on a face; who counts double; and the three
// of you as bars. The drawing's own parts (src/new/dev/money-lab/parts.tsx), kept free of the app's sign-in and server so the page opens by itself.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { FitName } from "../../ui/fit-line";
import { faceUri } from "../../ui/face-art";
import { TOTAL, type Who } from "./rules";

export const MONEY = "var(--nd-amount)";
const INK = "#14120d";
export const cash = (n: number) => `$${n}`;
export const num = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n)}`;
export const NAMES: Record<Who, string> = { you: "You", kim: "Kim", dev: "Dev" };
const LOOKS: Record<Who, [string, string]> = { you: ["round.cap.open.smile", "#5089c9"], kim: ["bot.bun.happy.smile", "#a76bb0"], dev: ["bot.cap.open.grin", "#f2804b"] };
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
  <span aria-hidden className={`block flex-none overflow-hidden rounded-[3px] ${who === "you" ? "ring-2 ring-foreground" : ""}`} style={{ width: size, height: size }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL) */}
    <img src={faceUri(LOOKS[who][0], LOOKS[who][1], size)} alt="" draggable={false} className="size-full" />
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
/** How much of the bar each has, in hundredths of it: what it is of $100, but a face never so thin that you can't see who it is or put a thumb on it. */
function widths(of: { v: number; least: number }[]): number[] {
  const held = new Set<number>();
  for (;;) {
    const room = 100 - [...held].reduce((t, i) => t + of[i].least, 0), all = of.reduce((t, x, i) => t + (held.has(i) ? 0 : x.v), 0);
    const thin = of.findIndex((x, i) => !held.has(i) && (x.v * room) / all < x.least - 1e-9);
    if (thin < 0) return of.map((x, i) => (held.has(i) ? x.least : (x.v * room) / all));
    held.add(thin);
  }
}
/** All $100 of it: a share each as wide as they cost, and the money itself, in as many pieces as there are people to buy. `turn`: it's just changed hands, and
 *  nothing slides. */
export function Bar({ of, open = 1, height = 100, turn = 0 }: { of: Share[]; open?: number; height?: number; turn?: number }) {
  const rest = TOTAL - of.reduce((t, x) => t + x.cost, 0), pieces = rest > 0 ? Math.max(1, open) : 0;
  const w = widths([...of.map((x) => ({ v: x.cost, least: 14 })), ...Array.from({ length: pieces }, () => ({ v: rest / pieces, least: 1.4 }))]);
  const cls = "cap-share relative block h-full flex-none overflow-hidden pr-[2px]";
  return (
    <div data-bar={rest} className="flex w-[calc(100%+2px)] overflow-hidden" style={{ height }}>
      {of.map((x, i) => {
        const inside = (
          <span className="relative block size-full overflow-hidden rounded-[2px] bg-secondary">
            <Face src={x.photo} out={x.gone} className="absolute inset-0 size-full !object-[center_34%]" />
            {x.onDrop && <span aria-hidden className="absolute right-1 top-1 grid size-5 place-items-center rounded-[2px] bg-[rgba(8,10,16,.78)]"><X className="size-3.5" strokeWidth={3} /></span>}
            <Tag n={x.cost} size={x.cost >= 18 ? "m" : "s"} className="absolute bottom-1 right-1" />
            {x.gone && <i aria-hidden className="cap-pay absolute inset-0" style={{ background: MONEY }} />}
          </span>
        );
        return x.onDrop ? (
          <button key={x.id} type="button" data-share={x.cost} aria-label={`Put ${x.name} back, ${cash(x.cost)}`} onClick={x.onDrop} className={cls} style={{ width: `${w[i]}%` }}>{inside}</button>
        ) : (
          <span key={x.id} data-share={x.cost} role="img" aria-label={`${x.name}, ${cash(x.cost)}`} className={cls} style={{ width: `${w[i]}%` }}>{inside}</span>
        );
      })}
      {Array.from({ length: pieces }, (_, i) => <span key={`money${turn}.${i}`} aria-hidden data-money className="cap-money block h-full flex-none pr-[2px]" style={{ width: `${w[of.length + i]}%` }}><i className="block size-full rounded-[2px]" style={{ background: MONEY }} /></span>)}
    </div>
  );
}

/** What's left and who it's for, over the bar: the biggest thing on any page you buy on. `nudge`: somebody too dear was tapped. */
export function Plate({ of, open, nudge = 0, say, height, turn }: { of: Share[]; open: number; nudge?: number; say: string; height?: number; turn?: number }) {
  const rest = TOTAL - of.reduce((t, x) => t + x.cost, 0);
  return (
    <section data-plate className="bg-plate px-4 pb-3.5 pt-2.5" aria-label={`${cash(rest)} ${say}`}>
      <p key={nudge} className={`mb-2 flex items-baseline gap-2.5 ${nudge ? "cap-nudge" : ""}`}>
        <b className="type-score text-headline" style={{ color: MONEY }} data-left={rest}><Count to={rest} sign="$" ms={300} /></b>
        <span className="type-caption text-num-lead">{say}</span>
      </p>
      <Bar of={of} open={open} height={height} turn={turn} />
    </section>
  );
}

/** Which of the three counts double: one group, the chosen one lifted with a white line. */
export function Double({ of, on, title, pick }: { of: { id: string; name: string }[]; on: string | null; title: string; pick: (id: string) => void }) {
  return (
    <div role="group" aria-label={title} className="mb-2.5">
      <p className="mb-1.5 text-row font-semibold">{title}</p>
      <div className="flex gap-px overflow-hidden rounded-[3px] bg-card">
        {of.map((x) => (
          <button key={x.id} type="button" data-double={x.name} aria-pressed={on === x.id} onClick={() => pick(x.id)} className={`nd-press flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 text-body font-semibold ${on === x.id ? "chosen" : "text-muted-foreground"}`}>
            <span className={`min-w-0 text-center leading-none ${on === x.id ? "max-w-[calc(100%-30px)]" : "w-full"}`}><FitName px={16} least={11}>{x.name}</FitName></span>
            {on === x.id && <b aria-hidden className="type-num text-num text-foreground">×2</b>}
          </button>
        ))}
      </div>
    </div>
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
