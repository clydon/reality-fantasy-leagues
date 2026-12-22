"use client";

// Play's lab (docs/design-round/play-shape.md): a game's season as one picture, for its card. Each is drawn from the game itself (a
// GameView: what the card already has), at whatever episode it's at, so handing it Episode 1's game, then 2's, then 3's plays the
// season, and handing it tonight's after a reveal plays tonight. Dev only.
//   CutRun     people go: a column each, as tall as their points; the blade rests on the lowest, and falls
//   WorthRun   money: everyone's worth as a line, their face at its end; under it, whom you hold and what each is worth
//   CatsRun    a sport by categories: a column each, filled from below by you and from above by them
import type { GameView } from "../../data";
import { m } from "@/components/motion";
import { Avatar } from "../../ui/bars";
import { castName } from "../../show/moves";

export const EASE = [0.16, 1, 0.3, 1] as const;
type Seat = GameView["table"][number];
const first = (n: string) => n.split(" ")[0];
/** The same people in the same places every week: you first, then as they sat down. */
const seats = (g: GameView) => [...g.table].sort((a, b) => +b.you - +a.you || a.name.localeCompare(b.name));
const said = (x: Seat) => (x.you ? "You" : first(x.name));

export function Who({ x, size, className = "", dim = false }: { x: { userId?: string | null; playerId: string; name: string }; size: number; className?: string; dim?: boolean }) {
  return (
    <span className={`block flex-none overflow-hidden rounded-full transition-[filter,opacity] duration-500 ${dim ? "opacity-60 grayscale" : ""} ${className}`} style={{ width: size, height: size }}>
      <Avatar id={x.userId ?? x.playerId} name={x.name} size={size} />
    </span>
  );
}
const outAt = (x: Seat) => (x as Seat & { outAt?: number }).outAt ?? null;

// ---------- people go ----------

/**
 * Each week starts level: everyone's column is what they scored that night, the blade comes to rest on the lowest of those still in, and
 * they fall. `cut` false: the week's points are in and the blade hasn't fallen yet.
 */
export function CutRun({ g, cut = true, rest = false, height = 250 }: { g: GameView; cut?: boolean; /** The season has run: nothing is falling. */ rest?: boolean; height?: number }) {
  const n = g.through, bot = (x: Seat) => x.playerId.startsWith("bot-"), xs = seats(g).sort((a, b) => +bot(a) - +bot(b));
  const gone = (x: Seat) => outAt(x) !== null && (outAt(x)! < n || cut), now = (x: Seat) => outAt(x) === n;
  const still = xs.filter((x) => outAt(x) === null || outAt(x)! >= n), pts = (x: Seat) => Math.max(0, x.week ?? 0);
  const size = xs.length > 5 ? 38 : 60, foot = 22, room = height - size - foot - 34;
  const top = Math.max(6, ...still.map(pts));
  const h = (x: Seat) => Math.round(8 + (pts(x) / top) * room);
  const low = n > 0 && still.length > 1 ? (still.find(now) ?? still.reduce((a, b) => (pts(b) < pts(a) ? b : a))) : null;
  return (
    <div data-run="cut" className="relative" style={{ height }}>
      <ol className="absolute inset-0 flex items-end">
        {xs.map((x) => {
          const out = gone(x);
          return (
            <li key={x.playerId} data-out={out || undefined} className="relative h-full min-w-0 flex-1">
              <m.span className="absolute inset-x-0 z-[2] flex flex-col items-center" style={{ bottom: foot + 6 }} initial={false} animate={{ y: out ? size * 0.28 : n ? -h(x) - 4 : 0, rotate: out ? -14 : 0, scale: out ? 0.62 : 1, opacity: out ? 0.55 : 1 }} transition={out && now(x) ? { duration: 0.24, ease: [0.55, 0, 1, 0.45] } : { duration: 0.26, ease: EASE }}>
                <Who x={x} size={size} dim={out} className={x.you ? "shadow-[0_0_0_3px_#fff]" : ""} />
              </m.span>
              <span className="absolute inset-x-[3px] overflow-hidden" style={{ bottom: foot + 6, height: room + 8 }}>
                <m.i className={`absolute inset-0 block origin-bottom ${x.you ? "bg-white" : "bg-white/40"}`} initial={false} animate={{ scaleY: out || !n ? 0 : h(x) / (room + 8) }} transition={{ duration: 0.26, ease: EASE }} />
              </span>
              <b className={`absolute inset-x-0 bottom-0 truncate text-center text-badge font-bold ${out ? "text-white/45" : "text-white"}`}>{said(x)}</b>
            </li>
          );
        })}
      </ol>
      {/* The blade: across everyone, at the height of the lowest. */}
      {low && (
        <m.span aria-hidden data-blade className="absolute inset-x-0 z-[3] block" style={{ bottom: foot + 6 }} initial={false} animate={{ y: -h(low) - (cut ? 0 : 8) }} transition={{ duration: 0.22, ease: EASE }}>
          <i className={`block h-[3px] ${cut && !rest && still.some(now) ? "bg-white shadow-[0_0_24px_7px_rgba(255,60,50,.95)]" : "bg-live shadow-[0_0_14px_2px_rgba(255,60,50,.8)]"}`} />
        </m.span>
      )}
    </div>
  );
}

// ---------- money ----------

const money = (n: number) => `$${Math.round(n)}`;
export function WorthRun({ g, of, full = null, height = 164 }: { g: GameView; /** How many episodes the picture is wide. */ of: number; /** The season's worth to its end, for the picture's range. */ full?: NonNullable<GameView["season"]>["worth"] | null; height?: number }) {
  const w = g.season?.worth, xs = seats(g), start = g.prices?.budget ?? 100, W = 326, pad = 20;
  const at = w?.episodes.length ?? 0;
  const rows = xs.map((x) => ({ x, v: [start, ...(w?.seats[x.playerId] ?? [])].slice(0, at + 1) }));
  // The whole season's own range, so the picture never rescales as it runs.
  const all = xs.flatMap((x) => [start, ...(full?.seats[x.playerId] ?? w?.seats[x.playerId] ?? [])]), top = Math.max(...all), foot = Math.min(...all);
  const X = (i: number) => (i / Math.max(1, of)) * W, Y = (v: number) => pad + ((top - v) / Math.max(1, top - foot)) * (height - pad * 2);
  // Two faces at the same worth stand apart.
  const tip = new Map<string, number>();
  let above = -99;
  for (const r of [...rows].sort((a, b) => b.v[b.v.length - 1] - a.v[a.v.length - 1])) {
    above = Math.max(above + 27, Y(r.v[r.v.length - 1]));
    tip.set(r.x.playerId, above);
  }
  const you = rows.find((r) => r.x.you) ?? rows[0], now = you.v[at] ?? start, was = you.v[at - 1] ?? start;
  const held = (g.table.find((r) => r.you) ?? g.table[0]).team.map((id) => ({ c: g.cast.find((c) => c.id === id), p: w?.prices[id]?.[at - 1] ?? null, b: at > 1 ? (w?.prices[id]?.[at - 2] ?? null) : null }));
  return (
    <div data-run="worth">
      <p className="flex items-end justify-between px-1">
        <b className="type-score leading-[.8]" style={{ fontSize: 76 }}>
          {money(now)}
        </b>
        {at > 0 && (
          <span className={`type-num pb-1 text-num-lead ${now >= was ? "text-good" : "text-live"}`}>
            {now >= was ? "+" : "−"}
            {money(Math.abs(now - was)).slice(1)}
          </span>
        )}
      </p>
      <div className="relative mt-2" style={{ height }}>
        <svg viewBox={`0 0 ${W + 34} ${height}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <line x1={0} x2={W + 34} y1={Y(start)} y2={Y(start)} stroke="rgba(255,255,255,.22)" strokeWidth={1} />
          {rows.map(({ x, v }) => (
            <polyline key={x.playerId} points={v.map((n, i) => `${X(i)},${Y(n)}`).join(" ")} fill="none" stroke={x.you ? "#fff" : "rgba(255,255,255,.42)"} strokeWidth={x.you ? 5 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </svg>
        {[...rows].sort((a, b) => +!!a.x.you - +!!b.x.you).map(({ x, v }) => (
          <m.span key={x.playerId} className="absolute left-0 top-0 block" initial={false} animate={{ x: X(v.length - 1) * (358 / (W + 34)) - (x.you ? 17 : 14), y: tip.get(x.playerId)! - (x.you ? 17 : 14) }} transition={{ duration: 0.28, ease: EASE }}>
            <Who x={x} size={x.you ? 34 : 28} className={x.you ? "shadow-[0_0_0_3px_#fff]" : "shadow-[0_0_0_2px_rgba(11,14,21,.7)]"} />
          </m.span>
        ))}
      </div>
      <ol data-shares className="mt-3 grid grid-cols-5 gap-2">
        {held.slice(0, 5).map(({ c, p, b }, i) => (
          <li key={i} className="text-center">
            <span className={`block aspect-square overflow-hidden rounded-[4px] bg-card transition-[filter,opacity] duration-300 ${p === 0 ? "opacity-55 grayscale" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the season's own photo of them */}
              {c?.photo && <img src={c.photo} alt="" className="size-full object-cover object-top" />}
            </span>
            <b className="mt-1 block truncate text-detail font-semibold">{castName(c, g)}</b>
            <b className={`type-num block text-num-row ${p === null || b === null || p === b ? "" : p > b ? "text-good" : "text-live"}`}>{p === null ? "" : money(p)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- a sport's categories ----------

type Cat = { stat: string; a: number | null; b: number | null; won: string | null };
export function CatsRun({ g, height = 190 }: { g: GameView; height?: number }) {
  const v = g.categories, week = v?.weeks?.at(-1) as { a: string; b: string; cats: Cat[] } | undefined;
  const you = g.table.find((x) => x.you) ?? g.table[0], them = g.table.find((x) => x !== you);
  const stats: string[] = v?.stats ?? [];
  const cats = stats.map((stat) => {
    const c = week?.cats.find((k) => k.stat === stat);
    const flip = week && week.a !== you.playerId;
    const us = c ? (flip ? c.b : c.a) : null, they = c ? (flip ? c.a : c.b) : null;
    const lower = v?.better?.[stat] === "lower", x = us ?? 0, y = they ?? 0;
    // How the column is shared: the better side has more of it, a rate's small gaps opened up so they can be seen.
    const share = x + y === 0 ? 0.5 : (lower ? y : x) / (x + y);
    const open = 0.5 + Math.max(-0.42, Math.min(0.42, (share - 0.5) * (v?.rates?.includes(stat) ? 5 : 1.9)));
    return { stat, us, they, open, mine: x === y ? null : lower ? x < y : x > y };
  });
  const mine = cats.filter((c) => c.mine === true).length, theirs = cats.filter((c) => c.mine === false).length;
  return (
    <div data-run="cats">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center">
        <Side x={you} n={mine} />
        <span className="type-row px-2 text-white/75">to</span>
        {them && <Side x={them} n={theirs} right />}
      </div>
      <ol className="mt-3 grid grid-cols-9 gap-[5px]" style={{ height }}>
        {cats.map((c) => (
          <li key={c.stat} aria-label={`${c.stat}: ${c.mine === null ? "level" : c.mine ? "yours" : "theirs"}`} className="relative overflow-hidden rounded-[3px] bg-white/14">
            <m.i className={`absolute inset-0 block origin-bottom transition-colors duration-300 ${c.mine ? "bg-white" : "bg-white/45"}`} initial={false} animate={{ scaleY: c.open }} transition={{ duration: 0.36, ease: EASE }} />
            <b className={`absolute inset-x-0 bottom-1.5 text-center text-badge font-bold ${c.mine ? "text-[#0b0e15]" : "text-white"}`}>{c.stat}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
function Side({ x, n, right = false }: { x: Seat; n: number; right?: boolean }) {
  return (
    <span className={`flex items-center gap-3 ${right ? "flex-row-reverse" : ""}`}>
      <Who x={x} size={44} className={x.you ? "shadow-[0_0_0_3px_#fff]" : "shadow-[0_0_0_2px_rgba(255,255,255,.35)]"} />
      <b className="type-score leading-[.8]" style={{ fontSize: 76 }}>
        {n}
      </b>
    </span>
  );
}
