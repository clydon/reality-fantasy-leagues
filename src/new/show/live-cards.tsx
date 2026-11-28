"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import type { LiveGames } from "../data";

// The live view's game cards (docs/PLAN-community-scoring.md slice 3b), as the chosen design draws them: Round 2c's Elevator with
// bars (the user, 2026-11-27: "I like B overall, I just wish it had A's bars"). You held on the yellow plate in a window of the
// table at any size; the bars say how far apart everyone is; a result that moves you runs move, bar, number (the user's order).
// Every number is a draft of tonight from the results you can see (live-games.ts), marked Draft; your other games are cards you
// swipe to, with dots.

type Game = LiveGames["games"][number];
type Row = Game["rows"][number];

const ROW = 44;
const WINDOW = 5;
const fmt = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${Math.round(n * 10) / 10}`);
const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

/** The rows in view: you held in the middle where the table allows (the Elevator), the leader always first. */
function windowOf(rows: Row[]): Row[] {
  if (rows.length <= WINDOW) return rows;
  const at = Math.max(0, rows.findIndex((r) => r.you));
  const start = Math.min(Math.max(1, at - 1), rows.length - (WINDOW - 1));
  return [rows[0], ...rows.slice(start, start + WINDOW - 1)];
}

/** A number that counts to its new value after the move (the user: "the numbers should move afterwards too"). */
function Count({ value, delay }: { value: number; delay: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  // The delay as the value changed (a move ending must not cancel the count it started).
  const wait = useRef(delay);
  useEffect(() => {
    wait.current = delay;
  });
  useEffect(() => {
    const a = from.current;
    from.current = value;
    if (a === value) return;
    let raf = 0;
    const t0 = performance.now() + wait.current;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 600));
      setShown(Math.round((a + (value - a) * (1 - (1 - k) ** 3)) * 10) / 10);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      setShown(value);
    };
  }, [value]);
  return <>{fmt(shown)}</>;
}

function Card({ game }: { game: Game }) {
  const rows = game.rows;
  const me = rows.find((r) => r.you) ?? null;
  const max = Math.max(1, ...rows.map((r) => r.total));
  const shown = windowOf(rows);
  // Where each row was: a row that moves slides to its new place first, then its bar and number move (move, bar, number).
  const was = useRef(new Map<string, number>());
  const [moving, setMoving] = useState(false);
  const order = shown.map((r) => r.playerId).join(",");
  useLayoutEffect(() => {
    const ids = order.split(",");
    const before = was.current;
    const moved = ids.some((id, i) => before.has(id) && before.get(id) !== i);
    was.current = new Map(ids.map((id, i) => [id, i]));
    if (!moved) return;
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 450);
    return () => clearTimeout(t);
  }, [order]);
  const above = me ? rows.filter((r) => r.total > me.total).at(-1) : null;
  const below = me ? rows.find((r) => r.total < me.total) : null;
  const level = me ? rows.filter((r) => !r.you && r.total === me.total) : [];
  const gap = !me ? "" : above ? `${fmt(above.total - me.total)} behind ${above.name}` : level.length ? `level with ${level[0].name}` : below ? `${fmt(me.total - below.total)} ahead of ${below.name}` : "";
  const unit = game.measure === "pts" ? "" : ` ${game.measure}`;
  return (
    <section data-game-card={game.leagueId} className="w-[calc(100%-26px)] flex-none snap-start rounded-[12px] bg-card p-4">
      <header className="flex items-center justify-between gap-2">
        <b className="truncate text-[15.5px]">{game.name}</b>
        <span className="flex flex-none items-center gap-1 rounded-[4px] px-2 py-[3px] text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-muted-foreground/60" title="A draft from tonight's results you can see. Research's results replace it.">
          Draft
          <Info className="size-3.5" aria-hidden />
        </span>
      </header>
      {me && (
        <div className="mt-1.5 flex items-end gap-2">
          <span className="type-num text-[44px] leading-[.9]" data-game-place={me.place}>
            {me.place}
            <sup className="text-[20px]">{ord(me.place)}</sup>
          </span>
          <span className="pb-1 text-[15px] text-muted-foreground">of {rows.length}</span>
          <span className="ml-auto truncate pb-1 text-[14px] text-muted-foreground">{gap}</span>
        </div>
      )}
      <ol className="relative mt-3" style={{ height: shown.length * ROW }} aria-label={`${game.name} standings`}>
        {shown.map((r, i) => (
          <li
            key={r.playerId}
            data-row={r.name}
            data-you={r.you ? "1" : undefined}
            className={`absolute inset-x-0 grid grid-cols-[34px_24px_1fr_70px_44px] items-center gap-2 rounded-[6px] px-2 transition-[top] duration-[450ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${r.you ? "z-[1] bg-chyron text-chyron-foreground" : "border-b border-border"}`}
            style={{ top: i * ROW, height: ROW - (r.you ? 4 : 0), marginTop: r.you ? 2 : 0 }}
          >
            <span className={`type-num text-right text-[20px] ${r.you ? "" : "text-muted-foreground"}`}>{r.rank}</span>
            <span className="grid size-6 place-items-center rounded-[4px] text-[12px] font-extrabold text-[#121018]" style={{ background: r.you ? "#121018" : r.color, color: r.you ? "#ffc531" : undefined }}>
              {r.you ? "Y" : r.name[0]?.toUpperCase()}
            </span>
            <span className={`truncate text-[15px] ${r.you ? "font-extrabold" : ""}`}>{r.you ? "You" : r.name}</span>
            <span className={`h-2 overflow-hidden rounded-full ${r.you ? "bg-[#121018]/20" : "bg-secondary"}`}>
              <i
                className={`block h-full rounded-full transition-[width] duration-[600ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${r.you ? "bg-[#121018]" : "bg-muted-foreground/70"}`}
                style={{ width: `${(Math.max(0, r.total) / max) * 100}%`, transitionDelay: moving ? "450ms" : "0ms" }}
              />
            </span>
            <span className={`text-right text-[15px] tabular-nums ${r.you ? "font-extrabold" : ""}`}>
              <Count value={r.total} delay={moving ? 900 : 300} />
              {unit && <span className="sr-only">{unit}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Your games on this show as cards you swipe, the first in full and the next peeking; the dots say where you are. */
export function GameCards({ games }: { games: LiveGames["games"] }) {
  const [at, setAt] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  if (!games.length) return null;
  return (
    <div data-game-cards className="mt-3">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const w = el.firstElementChild ? (el.firstElementChild as HTMLElement).offsetWidth + 10 : el.offsetWidth;
          setAt(Math.round(el.scrollLeft / w));
        }}
        className="flex snap-x snap-mandatory items-start gap-2.5 overflow-x-auto px-4 [scrollbar-width:none]"
      >
        {games.map((g) => (
          <Card key={g.leagueId} game={g} />
        ))}
      </div>
      {games.length > 1 && (
        <div className="mt-2.5 flex justify-center gap-1.5" aria-hidden>
          {games.map((g, i) => (
            <i key={g.leagueId} className={`h-1.5 rounded-full transition-[width] ${i === at ? "w-4 bg-foreground" : "w-1.5 bg-muted-foreground/50"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
