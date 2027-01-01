"use client";

// "Three people for $100. Change one each episode.", drawn (docs/design-round/salary-cap-spec.md): the money as one bar, a share each as wide as they cost; the tag with
// a price on a face; and everybody playing as a bar. One number on a face, what was paid, and one on the bar, what's left. Every sum is the server's.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, UserRound, X } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import { calledOf } from "@/lib/game/cast-name.js";
import { cash, linesOf, num, type CapRead, type CapRow, type Stand } from "@/lib/game/cap/page";
import { FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import { PersonTile } from "../people-look";
import { MONEY } from "./cost";

const INK = "#14120d";
export const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Who's who: the cast by id, and the people playing, each by the shortest of their names nobody else here has. */
export interface Who {
  cast: (id: string) => { id: string; name: string; photo: string | null; out: number | null };
  seat: (id: string) => string;
}
export function whoOf(g: Pick<GameView, "cast" | "table">): Who {
  const count = (l: string[]) => l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>());
  const called = count(g.cast.map((c) => calledOf(c))), first = (name: string) => name.trim().split(/\s+/)[0], firsts = count(g.table.map((r) => first(r.name)));
  const cast = new Map(g.cast.map((c) => [c.id, { id: c.id, name: called.get(calledOf(c))! > 1 ? c.name : calledOf(c), photo: c.photo, out: c.won || c.finish ? null : c.out }]));
  const seats = new Map(g.table.map((r) => [r.playerId, r.you ? "You" : firsts.get(first(r.name))! > 1 ? r.name : first(r.name)]));
  return { cast: (id) => cast.get(id) ?? { id, name: "Somebody", photo: null, out: null }, seat: (id) => seats.get(id) ?? "Somebody" };
}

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
      // (Where it's going is said as it is: a dancer's 25.4 isn't a whole number.)
      const v = k < 1 ? Math.round(a + (to - a) * (1 - (1 - k) ** 3)) : to;
      was.current = v;
      setAt(v);
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to, ms]);
  return <span data-to={to}>{`${at < 0 ? "−" : ""}${sign}${num(Math.abs(at))}`}</span>;
}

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
    const room = 100 - [...held].reduce((t, i) => t + of[i].least, 0), all = of.reduce((t, x, i) => t + (held.has(i) ? 0 : x.v), 0) || 1;
    const thin = of.findIndex((x, i) => !held.has(i) && (x.v * room) / all < x.least - 1e-9);
    if (thin < 0) return of.map((x, i) => (held.has(i) ? x.least : (x.v * room) / all));
    held.add(thin);
  }
}
/** All the money there is: a share each as wide as they cost, and what's in nobody. `open`: how many there are to buy, a place each side by side, the money between them. `turn`: it's
 *  just changed hands, and nothing slides. `under`: what's said under a face, in the face's own width. `set`: it's there as it comes, nothing slides in (a name in it is measured). */
export function Bar({ of, total, open = 0, height = 100, turn = 0, least = 14, set = false, under }: { of: Share[]; total: number; open?: number; height?: number; turn?: number; least?: number; set?: boolean; under?: (x: Share) => ReactNode }) {
  const rest = Math.max(0, total - of.reduce((t, x) => t + x.cost, 0)), pieces = open > 0 ? open : rest > 0 ? 1 : 0;
  // (However many a team is, they fit beside each other.)
  const w = widths([...of.map((x) => ({ v: x.cost, least: Math.min(least, 96 / Math.max(1, of.length + open)) })), ...Array.from({ length: pieces }, () => ({ v: rest / pieces, least: open ? Math.min(least, 96 / (of.length + open)) : 1.4 }))]);
  return (
    <div data-bar={rest} data-open={open} className="flex w-[calc(100%+2px)] overflow-hidden">
      {of.map((x, i) => {
        const inside = (
          <span className="relative block size-full overflow-hidden rounded-[2px] bg-secondary">
            {/* (Across half a phone a photo's a strip of somebody's forehead, or of the shirt of somebody standing further off: their face is as wide as a photo is, and the
                photo goes on behind it, out of focus.) */}
            {x.photo && <i aria-hidden className={`absolute -inset-3 bg-cover bg-[center_22%] blur-[10px] brightness-[.6] ${x.gone ? "grayscale" : ""}`} style={{ backgroundImage: `url(${JSON.stringify(x.photo)})` }} />}
            <Face src={x.photo} name={x.name} out={x.gone} className={`absolute inset-y-0 left-0 h-full w-full text-headline-card ${x.photo ? "cap-face" : ""} ${x.gone ? "opacity-60" : ""}`} style={{ maxWidth: x.photo ? Math.round(height * 1.35) : undefined }} />
            {x.onDrop && <span aria-hidden className="absolute right-1 top-1 grid size-6 place-items-center rounded-[2px] bg-[rgba(8,10,16,.78)]"><X className="size-4" strokeWidth={3} /></span>}
            <Tag n={x.cost} size={w[i] >= 21 ? "m" : "s"} className="absolute bottom-1 right-1" />
            {x.gone && <i aria-hidden className="cap-pay absolute inset-0" style={{ background: MONEY }} />}
          </span>
        );
        return (
          <span key={x.id} className={`${set ? "" : "cap-share"} block flex-none overflow-hidden pr-[2px]`} style={{ width: `${w[i]}%` }}>
            {x.onDrop ? (
              <button type="button" data-share={x.cost} data-drop={x.id} aria-label={`Take out ${x.name}, ${cash(x.cost)}`} onClick={x.onDrop} className="relative block w-full outline-offset-[-3px]" style={{ height }}>{inside}</button>
            ) : (
              <span data-share={x.cost} role="img" aria-label={`${x.name}, ${cash(x.cost)}`} className="relative block w-full" style={{ height }}>{inside}</span>
            )}
            {under?.(x)}
          </span>
        );
      })}
      {Array.from({ length: pieces }, (_, i) => (
        <span key={`money${turn}.${i}`} aria-hidden data-money className="cap-money block flex-none pr-[2px]" style={{ width: `${w[of.length + i]}%` }}>
          <i className="grid place-items-center overflow-hidden rounded-[2px]" style={{ background: MONEY, color: INK, height }}>{open > 0 && <UserRound className="size-9 max-w-full flex-none opacity-40" strokeWidth={2} />}</i>
        </span>
      ))}
    </div>
  );
}

/** The money over the bar, the biggest thing on any page you buy on: what's left and how many it's for. `nudge`: somebody there's no buying was tapped. */
export function Plate({ of, total, open, nudge = 0, turn, className = "" }: { of: Share[]; total: number; open: number; nudge?: number; turn?: number; className?: string }) {
  const rest = Math.max(0, total - of.reduce((t, x) => t + x.cost, 0)), say = open ? `for ${open} ${open === 1 ? "person" : "people"}` : "left", shake = nudge ? (nudge % 2 ? "cap-nudge" : "cap-nudge-b") : "";
  return (
    <section data-plate className={`bg-plate px-4 pb-3 pt-2.5 ${className}`} aria-label={`${cash(rest)} ${say}`}>
      <p className="type-caption mb-2 flex h-10 items-baseline gap-2.5 whitespace-nowrap italic tabular-nums">
        <b className="text-headline" style={{ color: MONEY }} data-left={rest}><Count to={rest} sign="$" ms={300} /></b>
        <span className="text-num-lead">{say}</span>
      </p>
      <div className={shake}><Bar of={of} total={total} open={open} turn={turn} /></div>
    </section>
  );
}

/** Somebody's three in an episode: their faces as wide as they cost, and under each who they are and what they made. */
export function TheirThree({ cap, row, n, who, team, height = 72, onCast }: { cap: CapRead; row?: CapRow; n?: number; who: Who; /** Who they've got for an episode there's been none of yet: what each cost, and nothing made. */ team?: { id: string; cost: number }[]; height?: number; onCast?: (id: string) => void }) {
  const lines = team ? team.map((h) => ({ id: h.id, paid: h.cost, points: null })) : linesOf(cap, row!, n!);
  const under = (x: Share) => {
    const made = lines.find((l) => l.id === x.id)!.points;
    return (
      <>
        <span className="block pt-2 text-body-small leading-tight"><span className="mr-1.5 block"><FitName px={14} least={11}>{x.name}</FitName></span></span>
        {made !== null && <b className="type-num block pt-1 text-num">{num(made)}</b>}
      </>
    );
  };
  return (
    <Bar
      of={lines.map((l) => ({ id: l.id, cost: l.paid, name: who.cast(l.id).name, photo: who.cast(l.id).photo }))}
      total={cap.total}
      height={height}
      least={lines.length > 4 ? 14 : 20}
      set
      under={(x) => (onCast ? <button type="button" data-theirs-cast={x.id} onClick={() => onCast(x.id)} className="nd-press block w-full text-left">{under(x)}</button> : under(x))}
    />
  );
}

/** Everybody playing, a bar each as long as their points, you first and the rest by where they stand; anybody else's opens to who they had and what they paid. `n`: the episode it's
 *  after. `most`: no more rows than this (whoever's first, and you), with `rest` under them for the others. */
export function Table({ cap, standing, n, who, late, most = 12, rest, onCast }: { cap: CapRead; standing: Stand<GameView["table"][number]>[]; n: number; who: Who; /** What a seat's still to watch, where it is. */ late?: (row: GameView["table"][number]) => string | null; most?: number; rest?: ReactNode; onCast?: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const you = standing.filter((x) => x.row.you), others = standing.filter((x) => !x.row.you), cut = standing.length > most, rows = [...you, ...(cut ? others.slice(0, most - 2) : others)];
  const top = Math.max(1, ...standing.map((x) => x.total)), many = standing.length > 3;
  // One width for everybody's name, as wide as the longest wants and no more than leaves the bars room.
  const wide = Math.min(many ? 84 : 104, Math.max(44, ...rows.map((x) => Math.max(...who.seat(x.row.playerId).split(/[\s-]/).map((s) => s.length)) * 9 + 4)));
  // Who they had is never left behind what's at the foot.
  const theirs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) theirs.current?.scrollIntoView({ block: "nearest", behavior: still() ? "instant" : "smooth" });
  }, [open]);
  return (
    <div data-cap-table className="rounded-[4px] bg-card">
      {rows.map(({ row: r, place, total }) => {
        const mine = r.you, on = open === r.playerId, waits = late?.(r) ?? null, had = r.weeks.some((w) => w.episode === n && w.started.length > 0);
        const inside = (
          <>
            {many && <b className={`type-num w-5 flex-none text-right text-row ${mine ? "" : "text-muted-foreground"}`}>{place}</b>}
            <span className="flex-none px-1"><PersonTile id={r.userId ?? r.playerId} name={r.name} size={32} you={mine} bot={r.bot} /></span>
            <span style={{ width: wide }} className="flex-none text-left leading-tight"><b className={`block text-body ${mine ? "font-extrabold" : "font-semibold"}`}><FitName px={16} least={11}>{who.seat(r.playerId)}</FitName></b>{r.bot && <small className="block text-detail text-muted-foreground">bot</small>}</span>
            <span className="min-w-0 flex-1 text-left">
              <i className={`cap-grow block h-4 min-w-[3px] rounded-[1px] ${mine ? "bg-foreground" : "bg-edge"}`} style={{ width: `${(Math.max(0, total) / top) * 100}%` }} />
              {waits && <small data-late className="mt-1 block text-detail leading-tight text-muted-foreground">{waits}</small>}
            </span>
            <b data-total={r.playerId} className="type-num min-w-11 flex-none text-right text-num"><Count to={total} ms={500} /></b>
            <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform ${mine || !had ? "invisible" : ""} ${on ? "rotate-180" : ""}`} />
          </>
        );
        const cls = "flex min-h-[48px] w-full items-center gap-2 px-3 py-1.5";
        return (
          <div key={r.playerId} data-seat={mine ? "you" : r.playerId} className="border-t border-border first:border-t-0">
            {mine || !had ? <div className={cls}>{inside}</div> : <button type="button" data-who={r.playerId} aria-expanded={on} onClick={() => setOpen(on ? null : r.playerId)} className={cls}>{inside}</button>}
            {on && had && (
              <div ref={theirs} className="scroll-mb-[200px] px-3 pb-3" data-theirs={r.playerId}>
                <TheirThree cap={cap} row={r} n={n} who={who} onCast={onCast} />
              </div>
            )}
          </div>
        );
      })}
      {cut && rest}
    </div>
  );
}
