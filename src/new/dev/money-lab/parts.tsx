"use client";

// Money in a game (docs/design-round/salary-cap-spec.md), one look wherever there's any: the bar that's all of it, a share each as wide as they cost and what's
// left at the end of it, and the tag with somebody's price, on their face wherever their face is. Money's one colour is the app's amount colour, and nothing
// else here wears it.
import type { ReactNode } from "react";
import { FitName } from "../../ui/fit-line";
import { Face } from "../../show/parts";
import { cash, num, round, SEASON } from "./model";

export const INK = "#14120d";
export const MONEY = "var(--nd-amount)";
type Size = "s" | "m" | "l";
const TAG: Record<Size, string> = { s: "h-[18px] pl-[11px] pr-1.5 text-body-small", m: "h-[22px] pl-[13px] pr-[7px] text-body", l: "h-8 pl-[19px] pr-2.5 text-num-lead" };
const SHAPE = { clipPath: "polygon(7px 0, 100% 0, 100% 100%, 7px 100%, 0 50%)" };
/** What somebody costs. `off`: more than there is to spend. */
export function Tag({ n, size = "m", off = false, className = "" }: { n: number; size?: Size; off?: boolean; className?: string }) {
  return (
    <b data-tag={n} data-off={off || undefined} className={`type-num ${className.includes("absolute") ? "" : "relative"} inline-flex flex-none items-center !not-italic ${TAG[size]} ${className}`} style={{ ...SHAPE, background: off ? "#2b3142" : MONEY, color: off ? "#aab3c6" : INK }}>
      {off && <i aria-hidden className="absolute left-2.5 right-1 top-1/2 h-[2px] -translate-y-1/2 -rotate-6 bg-current" />}
      {cash(n)}
    </b>
  );
}

export interface Share {
  id: string;
  name: string;
  photo: string | null;
  cost: number;
  /** Not yours yet: it's what this one would do. */
  would?: boolean;
}
/** All of it, and the money itself in as many pieces as there are people still to buy (`open`). */
export function Bar({ of, total = SEASON.total, height = 92, tags = true, tag = "m", open = 1 }: { of: Share[]; total?: number; height?: number; tags?: boolean; tag?: Size; open?: number }) {
  const rest = round(total - of.reduce((t, x) => t + x.cost, 0));
  return (
    <div role="img" aria-label={`${of.map((x) => `${x.name} ${cash(x.cost)}`).join(", ")}${of.length ? ". " : ""}${cash(Math.max(0, rest))} left of ${cash(total)}`} data-bar={rest} className="flex w-full gap-[2px] overflow-hidden rounded-[4px]" style={{ height }}>
      {of.map((x) => (
        <span key={x.id} data-share={x.cost} className={`relative min-w-[9px] overflow-hidden bg-secondary ${x.would ? "outline-[3px] -outline-offset-[3px] outline-foreground" : ""}`} style={{ flex: `${x.cost} 1 0` }}>
          <Face src={x.photo} name={x.name} className="absolute inset-0 size-full text-num" />
          {x.would && <i aria-hidden className="absolute inset-0 border-[3px] border-foreground" />}
          {tags && x.cost / total >= 0.13 && <Tag n={x.cost} size={tag} className={`absolute ${x.would ? "bottom-[7px] right-[7px]" : "bottom-1 right-1"}`} />}
        </span>
      ))}
      {rest > 0 && (
        <span data-rest={rest} className="flex min-w-[5px] gap-[2px]" style={{ flex: `${rest} 1 0` }}>
          {Array.from({ length: Math.max(1, open) }, (_, i) => <i key={i} className="flex-1" style={{ background: MONEY }} />)}
        </span>
      )}
    </div>
  );
}

/** What's left, and the bar under it: the head of every page with money on it. */
export function Money({ of, total = SEASON.total, was = null, open = 1, children }: { of: Share[]; total?: number; open?: number; /** What there is now, where this is what there would be. */ was?: number | null; children?: ReactNode }) {
  const rest = round(total - of.reduce((t, x) => t + x.cost, 0));
  return (
    <section data-money={rest} className="bg-plate px-4 pb-4 pt-3.5">
      <p className="mb-2.5 flex items-baseline gap-2">
        {was !== null && was !== rest && <s className="type-score text-num-lead text-muted-foreground decoration-2">{cash(was)}</s>}
        <b className="type-score text-headline" style={{ color: MONEY }} data-left>{cash(rest)}</b>
        <span className="type-caption text-num-lead">left</span>
        <span className="ml-auto text-row text-plate-muted">{`of ${cash(total)}`}</span>
      </p>
      <Bar of={of} total={total} open={open} />
      {children}
    </section>
  );
}

/** Somebody with their price on them. */
export function Priced({ src, name, n, size = 52, tag = "s", off = false, out = false }: { src: string | null; name: string; n: number; size?: number; tag?: Size; off?: boolean; out?: boolean }) {
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }}>
      <Face src={src} name={name} out={out} className={`size-full rounded-[3px] ${off ? "opacity-40" : ""}`} />
      <Tag n={n} size={tag} off={off} className="absolute -bottom-1 -right-1" />
    </span>
  );
}

export const Title = ({ aside, children }: { aside?: ReactNode; children: ReactNode }) => (
  <div className="mb-2 flex items-baseline justify-between gap-3">
    <h2 className="type-section">{children}</h2>
    {aside && <span className="type-small text-muted-foreground">{aside}</span>}
  </div>
);
export const GroupHead = ({ aside, children }: { aside?: ReactNode; children: ReactNode }) => (
  <h3 className="flex items-baseline justify-between border-b border-border pb-1.5 text-muted-foreground">
    <span className="type-label">{children}</span>
    {aside && <span className="text-detail">{aside}</span>}
  </h3>
);

/** Their nights, a bar each, the last of them in the ink. */
export function Nights({ of, top, height = 18 }: { of: number[]; top: number; height?: number }) {
  const low = Math.min(0, ...of);
  const px = (v: number) => (Math.abs(v) / Math.max(1, top - low)) * height;
  return (
    <span aria-hidden className="flex items-stretch gap-[2px]">
      {of.map((p, i) => (
        <span key={i} className="relative block w-[10px]" style={{ height: height + 2 }}>
          <i className={`absolute inset-x-0 rounded-[1px] ${i === of.length - 1 ? "bg-foreground" : "bg-edge"}`} style={p >= 0 ? { bottom: px(low), height: px(p) + 2 } : { top: height + 2 - px(low), height: px(p), opacity: 0.6 }} />
        </span>
      ))}
    </span>
  );
}

/** What somebody cost and what they made, from the middle out: the money one way and the points the other. Short then long is a bargain. */
export function BuyRow({ photo, name, by, paid, made, maxPaid, maxMade, say, gone = false }: { photo: string | null; name: string; by?: ReactNode; paid: number; made: number; maxPaid: number; maxMade: number; say?: string | null; gone?: boolean }) {
  return (
    <div data-buy={`${paid}:${made}`} className="border-t border-border py-2.5 first:border-t-0">
      {say && <p className="type-label mb-1.5 text-foreground">{say}</p>}
      <div className="grid grid-cols-[1fr_48px_1fr] items-center gap-x-2.5">
        <span className="flex items-center justify-end gap-2">
          <b className="type-num text-num" style={{ color: MONEY }}>{cash(paid)}</b>
          <i aria-hidden className="h-4 min-w-[3px] rounded-[1px]" style={{ width: `${(paid / maxPaid) * 62}%`, background: MONEY }} />
        </span>
        <Face src={photo} name={name} className="size-12 rounded-[3px]" />
        <span className="flex items-center gap-2">
          <i aria-hidden className={`h-4 min-w-[3px] rounded-[1px] ${made < 0 ? "bg-edge" : "bg-foreground"}`} style={{ width: `${(Math.max(0, made) / maxMade) * 62}%` }} />
          <b className={`type-num text-num ${made > 0 ? "" : "text-muted-foreground"}`}>{num(made)}</b>
        </span>
      </div>
      <div className="mt-1 flex items-center justify-center gap-1.5 text-row">
        <b className={`font-semibold ${gone ? "text-muted-foreground" : ""}`}><FitName px={15}>{name}</FitName></b>
        {by}
      </div>
    </div>
  );
}
