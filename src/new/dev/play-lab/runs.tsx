"use client";

// Play's lab (docs/design-round/play-shape.md): a game's season as one picture, for its card. Each is drawn from the game itself (a
// GameView: what the card already has), at whatever episode it's at, so handing it Episode 1's game, then 2's, then 3's plays the
// season, and handing it tonight's after a reveal plays tonight. Dev only.
//   CutRun     people go: a column each, as tall as their points; the blade rests on the lowest, and falls
//   WorthRun   money: everyone's worth as a line, their face at its end; under it, whom you hold and what each is worth
//   CatsRun    a sport by categories: a pull between two people, a row a stat
//   PicksRun   a pick a week: everyone's faces, standing or fallen
//   LivesRun   together: the lives left     RaceRun   points: everyone's line, the picture of a game with none of its own
import { useEffect, useRef, useState } from "react";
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
/** The width a chart has, so its faces sit on its lines at any size. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(304);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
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
  const size = xs.length > 8 ? 30 : xs.length > 5 ? 38 : 60, foot = 22, room = height - size - foot - 34;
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
              <b className={`absolute inset-x-0 bottom-0 truncate text-center text-badge font-bold ${out ? "text-white/45" : "text-white"}`}>{xs.length > 8 && !x.you ? "" : said(x)}</b>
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
  const w = g.season?.worth, xs = seats(g), start = g.prices?.budget ?? 100, pad = 20, [box, width] = useWidth(), W = width - 30;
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
      <div ref={box} className="relative mt-2" style={{ height }}>
        <svg className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <line x1={0} x2={width} y1={Y(start)} y2={Y(start)} stroke="rgba(255,255,255,.22)" strokeWidth={1} />
          {rows.map(({ x, v }) => (
            <polyline key={x.playerId} points={v.map((n, i) => `${X(i)},${Y(n)}`).join(" ")} fill="none" stroke={x.you ? "#fff" : "rgba(255,255,255,.42)"} strokeWidth={x.you ? 5 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </svg>
        {[...rows].sort((a, b) => +!!a.x.you - +!!b.x.you).map(({ x, v }) => (
          <m.span key={x.playerId} className="absolute left-0 top-0 block" initial={false} animate={{ x: X(v.length - 1) - (x.you ? 4 : 1), y: tip.get(x.playerId)! - (x.you ? 17 : 14) }} transition={{ duration: 0.28, ease: EASE }}>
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
            <b className={`type-num block text-num-row ${p === null || b === null || p === b ? "" : p > b ? "text-good" : "text-live"}`}>{p === null ? "\u00a0" : money(p)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------- a sport's categories ----------

type Cat = { stat: string; a: number | null; b: number | null; won: string | null };
/** A stat as people say it, where its own label is a stat sheet's. */
const PLAIN: Record<string, string> = { "FG%": "Shooting", "FT%": "Free throws", "3PM": "Threes" };
/** A pull between two people, a row a stat: both numbers, and the bar dragged to whoever leads it. */
export function CatsRun({ g, nameOf }: { g: GameView; /** The sport's own word for a stat. */ nameOf: (stat: string) => string }) {
  const v = g.categories, week = v?.weeks?.at(-1) as { a: string; b: string; cats: Cat[] } | undefined;
  const you = g.table.find((x) => x.you) ?? g.table[0], them = g.table.find((x) => x !== you);
  const stats: string[] = v?.stats ?? [];
  const cats = stats.map((stat) => {
    const c = week?.cats.find((k) => k.stat === stat), flip = week && week.a !== you.playerId, rate = !!v?.rates?.includes(stat);
    const us = c ? (flip ? c.b : c.a) : null, they = c ? (flip ? c.a : c.b) : null;
    const lower = v?.better?.[stat] === "lower", x = us ?? 0, y = they ?? 0;
    // Where the rope stands: the better side has more of it; a rate's small gaps are opened up so they can be seen.
    const share = x + y === 0 ? 0.5 : (lower ? y : x) / (x + y);
    const open = 0.5 + Math.max(-0.44, Math.min(0.44, (share - 0.5) * (rate ? 4 : 1.7)));
    const say = (n: number | null) => (n == null ? "" : rate ? `${Math.round(n * 100)}%` : String(Math.round(n)));
    return { stat, us: say(us), they: say(they), open, mine: !c || x === y ? null : lower ? x < y : x > y };
  });
  const mine = cats.filter((c) => c.mine === true).length, theirs = cats.filter((c) => c.mine === false).length;
  return (
    <div data-run="cats">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center">
        <Side x={you} n={mine} />
        <span className="px-2" />
        {them && <Side x={them} n={theirs} right />}
      </div>
      <ul className="mt-2 grid gap-[9px] pb-1">
        {cats.map((c) => (
          <li key={c.stat} data-cat={c.stat} data-mine={c.mine ?? undefined}>
            <span className="grid h-[17px] grid-cols-[52px_1fr_52px] items-center">
              <b className={`type-num text-num-row transition-opacity duration-300 ${c.mine === false ? "opacity-60" : ""}`}>{c.us}</b>
              <span className="text-center text-body-small font-semibold leading-none">{PLAIN[c.stat] ?? nameOf(c.stat)}</span>
              <b className={`type-num text-right text-num-row transition-opacity duration-300 ${c.mine ? "opacity-60" : ""}`}>{c.they}</b>
            </span>
            <span className="relative mt-[2px] block h-[6px] overflow-hidden rounded-full bg-white/20">
              <m.i className={`absolute inset-y-0 left-0 block w-full origin-left transition-colors duration-300 ${c.mine === false ? "bg-white/45" : "bg-white"}`} initial={false} animate={{ scaleX: c.open }} transition={{ duration: 0.34, ease: EASE }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
function Side({ x, n, right = false }: { x: Seat; n: number; right?: boolean }) {
  return (
    <span className={`flex items-center gap-3 ${right ? "flex-row-reverse" : ""}`}>
      <Who x={x} size={44} className={x.you ? "shadow-[0_0_0_3px_#fff]" : "shadow-[0_0_0_2px_rgba(255,255,255,.35)]"} />
      <b className="type-score leading-[.8]" style={{ fontSize: 56 }}>
        {n}
      </b>
    </span>
  );
}

// ---------- a pick a week ----------

/** Everyone's picks, a face a week, landing as the weeks pass: still in, it stands; gone home, it falls and takes a life. */
export function PicksRun({ g, of }: { g: GameView; of: number }) {
  const xs = seats(g), lives = (g.page.facts.lives as number | null) ?? 1;
  return (
    <div data-run="picks" className="grid gap-3.5">
      {xs.map((x) => {
        const picks = (g.plays.rows[x.playerId] ?? []) as { episode: number; pick?: { id: string; correct: boolean | null } | null }[], last = picks.at(-1);
        const wrong = picks.filter((k) => k.pick?.correct === false).length;
        return (
          <div key={x.playerId} className="grid grid-cols-[44px_1fr] items-center gap-3">
            <Who x={x} size={44} className={x.you ? "shadow-[0_0_0_3px_#fff]" : ""} dim={outAt(x) !== null} />
            <ol className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${of}, minmax(0, 1fr))` }}>
              {Array.from({ length: of }, (_, i) => {
                const k = picks[i], c = k?.pick ? g.cast.find((y) => y.id === k.pick!.id) : null, no = k?.pick?.correct === false;
                return (
                  <li key={i} className="relative">
                    <span className="block aspect-[4/5] rounded-[3px] bg-white/8" />
                    {c && (
                      <m.span className={`absolute inset-0 block overflow-hidden rounded-[3px] ${no ? "grayscale" : ""}`} initial={k === last ? { y: -16, opacity: 0 } : false} animate={{ y: no ? 7 : 0, rotate: no ? -9 : 0, opacity: no ? 0.6 : 1 }} transition={{ duration: 0.28, ease: EASE }}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- the season's own photo of them */}
                        {c.photo && <img src={c.photo} alt={castName(c, g)} className="size-full object-cover object-top" />}
                      </m.span>
                    )}
                    {no && <i aria-hidden className="absolute -inset-x-[2px] top-1/2 block h-[3px] -rotate-[24deg] bg-live" />}
                  </li>
                );
              })}
            </ol>
            <span className="col-start-2 -mt-2 text-detail text-white/80">
              <b className="font-semibold text-white">{said(x)}</b> {wrong ? `${picks.length - wrong} right, ${wrong} wrong` : `${picks.length} right`}
              {lives > 1 && (
                <span className="ml-2 inline-flex translate-y-[2px] gap-[3px]" aria-label={`${Math.max(0, lives - wrong)} lives left`}>
                  {Array.from({ length: lives }, (_, i) => (
                    <svg key={i} viewBox="0 0 24 22" className={`w-3.5 ${i < lives - wrong ? "text-white" : "text-white/25"}`} aria-hidden>
                      <path fill="currentColor" d="M12 21.4 2.6 12A6 6 0 0 1 11 3.5l1 1 1-1a6 6 0 0 1 8.4 8.5z" />
                    </svg>
                  ))}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------- a team, kept ----------

/** Everyone's team and what it has made: whoever has gone home greys where they stand. The picture of a game you draft once. */
export function TeamsRun({ g }: { g: GameView }) {
  const xs = seats(g), n = g.through, most = Math.max(...xs.map((x) => x.team.length)), many = xs.length > 4;
  return (
    <div data-run="teams" className="grid gap-2.5">
      {xs.map((x) => (
        <div key={x.playerId} className="grid grid-cols-[40px_1fr_auto] items-center gap-3">
          <Who x={x} size={40} className={x.you ? "shadow-[0_0_0_3px_#fff]" : ""} />
          <ol className="flex gap-1.5">
            {x.team.map((id) => {
              const c = g.cast.find((y) => y.id === id), out = c?.out != null && c.out <= n;
              return (
                <m.li key={id} className="block flex-none overflow-hidden rounded-[3px] bg-white/8" style={{ width: Math.min(52, 196 / most - 6), aspectRatio: "4 / 5" }} initial={false} animate={{ y: out ? 5 : 0, rotate: out ? -7 : 0, opacity: out ? 0.4 : 1 }} transition={{ duration: 0.3, ease: EASE }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the season's own photo of them */}
                  {c?.photo && <img src={c.photo} alt={castName(c, g)} className={`size-full object-cover object-top ${out ? "grayscale" : ""}`} />}
                </m.li>
              );
            })}
          </ol>
          <b className={`type-num text-num-lead ${x.you ? "" : "text-white/75"}`}>{many ? Math.round(x.total) : x.total}</b>
        </div>
      ))}
    </div>
  );
}

// ---------- points ----------

/** Everyone's totals over the season as a race: the picture of any game without one of its own. `series`: each seat's total after each
 *  episode, the start first. */
export function RaceRun({ g, series, at, height = 214 }: { g: GameView; series: Record<string, number[]>; at: number; height?: number }) {
  const xs = seats(g), pad = 18, [box, width] = useWidth(), W = width - 30, of = Math.max(1, (Object.values(series)[0]?.length ?? 2) - 1), rowsOf = (x: Seat) => series[x.playerId] ?? [0];
  const all = xs.flatMap(rowsOf), top = Math.max(1, ...all), foot = Math.min(...all);
  const flat = top === foot, X = (i: number) => (i / Math.max(1, of)) * W, Y = (v: number) => (flat ? height / 2 - 26 : pad + ((top - v) / (top - foot)) * (height - pad * 2));
  const rows = xs.map((x) => ({ x, v: rowsOf(x).slice(0, at + 1) }));
  const tip = new Map<string, number>();
  let above = -99;
  for (const r of [...rows].sort((a, b) => b.v[b.v.length - 1] - a.v[a.v.length - 1])) {
    above = Math.max(above + 26, Y(r.v[r.v.length - 1]));
    tip.set(r.x.playerId, above);
  }
  return (
    <div ref={box} data-run="race" className="relative" style={{ height }}>
      <svg className="absolute inset-0 size-full overflow-visible" aria-hidden>
        {rows.map(({ x, v }) => (
          <polyline key={x.playerId} points={v.map((n, i) => `${X(i)},${Y(n)}`).join(" ")} fill="none" stroke={x.you ? "#fff" : "rgba(255,255,255,.42)"} strokeWidth={x.you ? 5 : 2.5} strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </svg>
      {[...rows].sort((a, b) => +!!a.x.you - +!!b.x.you).map(({ x, v }) => (
        <m.span key={x.playerId} className="absolute left-0 top-0 flex items-center gap-1.5" initial={false} animate={{ x: X(v.length - 1) - (x.you ? 4 : 1), y: tip.get(x.playerId)! - 16 }} transition={{ duration: 0.28, ease: EASE }}>
          <Who x={x} size={x.you ? 34 : 28} className={x.you ? "shadow-[0_0_0_3px_#fff]" : "shadow-[0_0_0_2px_rgba(11,14,21,.7)]"} />
        </m.span>
      ))}
    </div>
  );
}

/** Together: the lives, and each night one kept or lost. */
export function LivesRun({ g }: { g: GameView }) {
  const c = g.coop as { lives: number; of: number; nights: { episode: number; saved: boolean; answers: { answer: string }[] }[] } | null;
  if (!c) return null;
  // What most of them said that night.
  const most = (xs: { answer: string }[]) => xs.map((x) => x.answer).sort((a, b) => xs.filter((y) => y.answer === b).length - xs.filter((y) => y.answer === a).length)[0];
  return (
    <div data-run="lives" className="pb-2">
      <div className="flex items-center justify-center gap-4 py-4">
      {Array.from({ length: c.of }, (_, i) => {
        const on = i < c.lives;
        return (
          <m.svg key={i} viewBox="0 0 24 22" className={`w-[84px] ${on ? "text-white" : "text-white/20"}`} initial={false} animate={{ scale: on ? 1 : 0.82, rotate: on ? 0 : -8 }} transition={{ duration: 0.3, ease: EASE }} aria-hidden>
            <path fill="currentColor" d="M12 21.4 2.6 12A6 6 0 0 1 11 3.5l1 1 1-1a6 6 0 0 1 8.4 8.5z" />
          </m.svg>
        );
      })}
      </div>
      <p className="mb-2 text-center text-detail text-white/75">Who you said would go home</p>
      <ol className="flex justify-center gap-2">
        {c.nights.map((n) => {
          const who = g.cast.find((x) => x.id === most(n.answers));
          return (
            <li key={n.episode} className="w-[62px] text-center">
              <span className="relative block aspect-square">
                <span className="block size-full overflow-hidden rounded-[4px] bg-white/8">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the season's own photo of them */}
                  {who?.photo && <img src={who.photo} alt="" className="size-full object-cover object-top" />}
                </span>
              </span>
              <b className="mt-1.5 block text-detail font-semibold">{who ? castName(who, g) : ""}</b>
              <span className="block text-detail text-white/75">{n.saved ? "went" : "stayed"}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
