"use client";

// What the pages of a game played with films are made of: every award one's up for as a piece along its foot, a hand that fills the screen, and everybody's side by side.
import type { CSSProperties } from "react";
import type { Friend } from "../model";
import { useApp } from "../app";
import { Face, FitLine, Lettering, Thumb } from "../parts";
import { filmsIn, isOver, stands, wonOf, type Film, type Films } from "./films";

/** Every award it's up for, a piece each: bright where it's the favorite, green once it's won, all but gone once somebody else has. */
export function Pieces({ x, f, who, h = 6, className = "" }: { x: Films; f: Film; who?: Friend | null; h?: number; className?: string }) {
  return <span aria-hidden className={`flex gap-[2px] ${className}`}>{f.up.map((a) => { const s = stands(x, a, f, who); return <i key={a.key} data-piece={s} className={`min-w-0 max-w-[26px] flex-1 -skew-x-[20deg] ${s === "won" ? "bg-good" : s === "lost" ? "bg-foreground/10" : f.favorite.includes(a) ? "bg-foreground" : "bg-foreground/[.38]"}`} style={{ height: h }} />; })}</span>;
}

/** One of yours, on your page: itself, its name, and every award it's up for along the foot. `many`: how many there are along its row. */
function Tile({ x, f, who, many, onClick, i }: { x: Films; f: Film; who: Friend | null; many: number; onClick: () => void; i: number }) {
  const n = wonOf(x, f, who), done = isOver(f) && !n, tall = many > 2;
  return (
    <button type="button" data-film={f.key} data-won={n} onClick={onClick} aria-label={`${f.n.name}: up for ${f.up.length} ${f.up.length === 1 ? "award" : "awards"}${n ? `, won ${n}` : ""}`} className="bal-tile relative block min-w-0 flex-1 overflow-hidden text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground" style={{ animationDelay: `${i * 40}ms` }}>
      <Thumb n={f.n} still={!!f.n.still} named={false} className={`absolute inset-0 ${done ? "opacity-30 grayscale" : ""}`} />
      <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.1),rgba(6,9,14,.06)_34%,rgba(6,9,14,.88))]" />
      {!!n && <i aria-hidden className="absolute inset-x-0 top-0 h-[4px] bg-good" />}
      <b className={`type-num absolute left-0 top-0 py-[3px] pl-1.5 pr-3 [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)] ${n ? "bg-good text-good-foreground" : "bg-background/[.84]"} ${tall ? "text-body" : "text-num"}`}>{n ? "+" : ""}{n || f.up.length}</b>
      <span className={`absolute bottom-2 block ${tall ? "inset-x-2" : "inset-x-3"} ${done ? "opacity-50" : ""}`}>
        <Lettering n={f.n} w={[230, 154, 102, 76][many - 1]} h={tall ? 34 : 50} left short />
        {f.up.length > 1 ? <Pieces x={x} f={f} who={who} className="mt-2" h={tall ? 5 : 6} /> : <span className="mt-1.5 block text-[#dfe5f0]"><FitLine two="first" least={10} leading={1.1} className="font-semibold" sizes={[12, 11.5, 11]}>{f.up[0]?.short ?? ""}</FitLine></span>}
      </span>
    </button>
  );
}
const ROWS: Record<number, number[]> = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [1, 1, 2], 5: [1, 2, 2], 6: [1, 2, 3], 7: [1, 3, 3], 8: [1, 3, 4] };
/** More than eight (an award show with a great many of them, and two people): the one up for the most over rows of three. */
const rowsFor = (n: number): number[] => ROWS[n] ?? [1, ...Array.from({ length: Math.ceil((n - 1) / 3) }, (_, i) => Math.min(3, n - 1 - i * 3))];
/** A hand, filling whatever it's given: the one up for the most across the top, and the rest in rows under it. */
export function Hand({ x, films, who, onTap }: { x: Films; films: Film[]; who: Friend | null; onTap: (key: string) => void }) {
  const rows = rowsFor(films.length), lines = rows.map((k, r) => { const from = rows.slice(0, r).reduce((t, y) => t + y, 0); return films.slice(from, from + k); });
  return <div data-hand={films.length} className="flex h-full flex-col gap-[3px]" style={{ minHeight: rows.length * 92 }}>{lines.map((l, r) => <div key={r} className="flex min-h-0 gap-[3px]" style={{ flex: r ? (rows[r] > 2 ? 1 : 1.1) : 1.35 }}>{l.map((f, i) => <Tile key={f.key} x={x} f={f} who={who} many={l.length} i={r * 2 + i} onClick={() => onTap(f.key)} />)}</div>)}</div>;
}

/** Under this, a finger misses it. */
const LEAST = 44;
/** ...and a poster under this is only a strip of one. */
const LEAST_POSTER = 62;
/** Everybody's, side by side: a column each, the ones up for the most at the top and larger. Up to four of you have a great many each, so theirs go two or three across. Past six people it's a row each. */
export function Table({ rows, onTap, deal, h, lit, fit, slots }: {
  rows: { f: Friend; films: Film[]; /** beside their face, where it's a row each */ n?: number }[]; onTap?: (key: string) => void;
  /** they're landing now: how long after the start each round comes, in ms */ deal?: number[]; h?: number; /** yours bright, and the rest a step back */ lit?: boolean; /** past six people: as tall as it takes for all of them to be on the screen */ fit?: boolean; /** how many places each has */ slots?: number;
}) {
  const x = filmsIn(useApp().b)!, most = slots ?? Math.max(...rows.map((r) => r.films.length), 1), wide = rows.length > 6;
  const across = rows.length < 3 ? (most > 12 ? 3 : 2) : rows.length < 5 && most > 9 ? 2 : 1, under = Math.ceil((most - 1) / across);
  const tall = (k: number) => (most > 5 ? [1.75, 1.3] : [1.35, 1.1])[k] ?? 1;
  const least = onTap && h === undefined ? across > 1 ? Math.ceil((1.35 + under) * LEAST_POSTER) : Math.ceil(Array.from({ length: most }, (_, k) => tall(k)).reduce((t, y) => t + y, 0) * (LEAST + 1) + (most - 1) * 3) : undefined; // (On a short phone it scrolls a little instead.)
  const cell = (f: Film | undefined, r: (typeof rows)[number], c: number, k: number, cls: string, style: CSSProperties) => {
    // Wider than it's tall, a poster would be a strip of one: a picture from it, and its name.
    const broad = !wide && (across > 1 ? !k : rows.length < 4) && !!f?.n.still, [x0, y0] = across > 1 && k ? [c * across + ((k - 1) % across), 1 + Math.floor((k - 1) / across)] : [c, k];
    const n = f ? wonOf(x, f, r.f) : 0, dim = f && isOver(f) && !n ? "opacity-30 grayscale" : "";
    const inside = f && <><Thumb n={f.n} still={broad} named={!broad} size={rows.length < 4 && across === 1 ? "w342" : "w185"} className="absolute inset-0" />{broad && <><i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgba(6,9,14,.8))]" /><span className="absolute bottom-1.5 left-2 right-8 block"><Lettering n={f.n} w={across === 1 ? 76 : rows.length < 3 ? 120 : rows.length < 4 ? 84 : 66} h={across === 1 ? 24 : 34} left short /></span></>}{!!n && <><i aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-good" /><b className="type-num absolute bottom-0 right-0 bg-good px-1.5 py-[2px] text-body text-good-foreground">{n}</b></>}</>;
    const from = deal && ({ animationDelay: `${deal[k] + c * 60}ms`, "--x": `${wide ? (most / 2 - k - 0.5) * 100 : ((rows.length * (k ? across : 1)) / 2 - x0 - 0.5) * 100}%`, "--y": `${(wide ? rows.length - c : 1 + under - y0) * 100 + 160}%`, "--r": `${(c % 2 ? 1 : -1) * 14}deg` } as CSSProperties);
    return (
      <span key={k} className={`relative block bg-card ${cls}`} style={style}>
        {f && (onTap ? <button type="button" data-cell={f.key} aria-label={`${f.n.name}, ${r.f.you ? "yours" : r.f.name}`} onClick={() => onTap(f.key)} className={`absolute inset-0 block w-full overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${dim}`}>{inside}</button> : <span data-cell={f.key} className={`absolute inset-0 block overflow-hidden ${deal ? "bal-deal z-20" : ""} ${dim}`} style={from}>{inside}</span>)}
      </span>
    );
  };
  if (wide)
    return (
      <div data-table className={`flex flex-col gap-[3px] px-3 ${fit ? "h-full" : ""}`}>
        {rows.map((r, c) => (
          <div key={r.f.id} data-row-of={r.f.id} className={`flex items-stretch gap-[3px] transition-opacity duration-500 ${fit ? "max-h-[62px] min-h-[38px] flex-1" : "h-[62px] flex-none"} ${lit && !r.f.you ? "opacity-40" : ""}`}>
            <span className={`flex flex-none items-center gap-1.5 ${r.n === undefined ? "w-[46px]" : "w-[72px]"}`}><Face f={r.f} size={34} />{r.n !== undefined && <b className="type-num text-num">{r.n}</b>}</span>
            {Array.from({ length: most }, (_, k) => cell(r.films[k], r, c, k, "min-w-0", { flex: k ? 1 : 1.4 }))}
          </div>
        ))}
      </div>
    );
  return (
    <div data-table className={`flex px-2 min-[400px]:px-3 ${across > 1 ? (rows.length > 3 ? "gap-2" : "gap-2.5") : "gap-0.5 min-[400px]:gap-1"}`} style={{ height: h ?? "100%", minHeight: least }}>
      {rows.map((r, c) => (
        <div key={r.f.id} data-column={r.f.id} className={`min-w-0 flex-1 gap-[3px] transition-opacity duration-500 ${across > 1 ? "grid" : "flex flex-col"} ${r.f.you ? "shadow-[0_-3px_0_var(--foreground)]" : lit ? "opacity-40" : ""}`} style={across > 1 ? { gridTemplateColumns: `repeat(${across},minmax(0,1fr))`, gridTemplateRows: `minmax(0,1.35fr) repeat(${under},minmax(0,1fr))` } : undefined}>
          {Array.from({ length: most }, (_, k) => cell(r.films[k], r, c, k, "min-h-0 w-full", across > 1 ? (k ? {} : { gridColumn: "1 / -1" }) : { flex: tall(k) }))}
        </div>
      ))}
    </div>
  );
}
