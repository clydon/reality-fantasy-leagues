"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { SpanRange, TableSpan } from "@/lib/server/sports/leaders";

// Which games the Players tab counts (the user, 2026-11-30: "adjustable time frames rather than just whole season and 4 weeks"):
// the presets as chips, then a two-thumb range over what the league has played, the weeks that are over (football's) or the season's
// days (a daily sport's), its span written large above it. A change applies a moment after the thumb stops (one read, not one a
// step); the whole season back is the season's own table (the provider's leaders, no box scores). Span ids are the server's
// (leaders.ts windowOf): w<a>-<b> by week number, d<YYYYMMDD>-<YYYYMMDD> by Eastern day.

const DAY = 86_400_000;
const utc = (ymd: string) => Date.parse(`${ymd}T12:00:00Z`);
const ymdOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const short = (ymd: string) => new Date(utc(ymd)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** The range's stops: each week, or each day, with the id piece and the words it's said in. */
function stopsOf(range: SpanRange): { key: string; label: string; tick: string }[] {
  if (range.unit === "week") return range.weeks.map((w) => ({ key: String(w.n), label: w.label, tick: /^Week (\d+)$/.exec(w.label)?.[1] ?? String(w.n) }));
  const out: { key: string; label: string; tick: string }[] = [];
  for (let t = utc(range.first); t <= utc(range.last); t += DAY) {
    const d = ymdOf(t);
    out.push({ key: d.replace(/-/g, ""), label: short(d), tick: short(d) });
  }
  return out;
}

/** A span id as two stops on the range ([a, b], positions), or null for one that isn't a run of stops (a preset of days). */
function stopsFor(id: string | null, range: SpanRange, stops: { key: string }[]): [number, number] | null {
  const last = stops.length - 1;
  if (!id) return [0, last];
  if (range.unit === "week") {
    const m = /^w(\d+)-(\d+)$/.exec(id);
    if (m) return [Math.max(0, stops.findIndex((s) => s.key === m[1])), Math.max(0, stops.findIndex((s) => s.key === m[2]))];
    const n = id === "w1" ? 1 : id === "w4" ? 4 : null;
    return n ? [Math.max(0, last - n + 1), last] : null;
  }
  const m = /^d(\d{8})-(\d{8})$/.exec(id);
  if (m) return [Math.max(0, stops.findIndex((s) => s.key === m[1])), Math.max(0, stops.findIndex((s) => s.key === m[2]))];
  const n = /^d(\d+)$/.exec(id)?.[1];
  return n ? [Math.max(0, last - Number(n) + 1), last] : null;
}

/** The words a span shows on its button, from its id alone (so it's right while its table loads): the season, a preset's label,
 *  or the run itself ("Weeks 3–9", "Nov 2 – Nov 20"). */
export function spanLabel(id: string | null, spans: TableSpan[]): string {
  if (!id) return "This season";
  const preset = spans.find((s) => s.id === id);
  if (preset) return preset.label;
  const w = /^w(\d+)-(\d+)$/.exec(id);
  if (w) return w[1] === w[2] ? `Week ${w[1]}` : `Weeks ${w[1]}–${w[2]}`;
  const d = /^d(\d{4})(\d\d)(\d\d)-(\d{4})(\d\d)(\d\d)$/.exec(id);
  if (d) {
    const [x, y] = [short(`${d[1]}-${d[2]}-${d[3]}`), short(`${d[4]}-${d[5]}-${d[6]}`)];
    return x === y ? x : `${x} – ${y}`;
  }
  return "Some games";
}

/** The which-games button that opens the panel under it: outlined, and drawn as chosen once a span or the panel is on. `compact`: a
 *  sheet's row beside a scope switch (a pick's Stats side), not the Players tab's half-width menu. */
export function SpanButton({ span, spans, open, onToggle, compact = false }: { span: string | null; spans: TableSpan[]; open: boolean; onToggle: () => void; compact?: boolean }) {
  const label = spanLabel(span, spans);
  return (
    <button
      type="button"
      data-span-filter={span ?? "all"}
      aria-expanded={open}
      aria-label={`Which games: ${label}`}
      onClick={onToggle}
      className={`flex min-w-0 items-center gap-2 rounded-[6px] font-semibold ${compact ? "h-9 px-2.5 text-[13.5px]" : "h-11 px-3 text-[14.5px]"} ${span || open ? "text-foreground outline-2 -outline-offset-2 outline-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
    >
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      <ChevronDown className={`size-4 flex-none transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

/** While a span's games are still being read: how many, and how many are in. */
export function SpanFilling({ filling }: { filling: { have: number; of: number } | null | undefined }) {
  if (!filling) return null;
  return (
    <div data-filling role="status" className="mb-2 rounded-[6px] bg-secondary px-3 py-2.5 text-[13.5px]">
      <p>
        Adding up {filling.of} games · <span className="type-num">{filling.have}</span> in so far
      </p>
      <i aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-edge">
        <b className="block h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${Math.round((filling.have / Math.max(1, filling.of)) * 100)}%` }} />
      </i>
    </div>
  );
}

/** The game on now as When's first quick pick (the live view's Players card, docs/PLAN-watch-along-split.md W3): `on` while it's
 *  chosen (its words in place of the range's, the range hidden: this game isn't a week that's over), `note` saying how far it counts
 *  ("Counted to your Q2 2:19"). */
export type SpanGame = { on: boolean; note: string; onPick: () => void };

export function SpanPanel({ value, spans, range, onPick, game = null, bare = false }: { value: string | null; spans: TableSpan[]; range: SpanRange; onPick: (id: string | null) => void; game?: SpanGame | null; bare?: boolean }) {
  const stops = useMemo(() => stopsOf(range), [range]);
  const last = stops.length - 1;
  const [ab, setAb] = useState<[number, number]>(() => stopsFor(value, range, stops) ?? [0, last]);
  // What was last applied: a preset chip applies at once and moves the thumbs itself; the thumbs' own moves wait for the pause below.
  const said = useRef(value);
  const idOf = ([a, b]: [number, number]): string | null => {
    if (a === 0 && b === last) return null;
    return `${range.unit === "week" ? "w" : "d"}${stops[a].key}-${stops[b].key}`;
  };
  // Applied a moment after the last move: one read for a drag, not one a step.
  useEffect(() => {
    const id = idOf(ab);
    // Thumbs where the chosen span already is (a preset just picked: Last 4 weeks is Weeks 8–11) aren't a change.
    const now = stopsFor(said.current, range, stops);
    if (id === said.current || (now && now[0] === ab[0] && now[1] === ab[1])) return;
    const t = setTimeout(() => {
      said.current = id;
      onPick(id);
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ab]);
  const [a, b] = ab;
  const words = a === 0 && b === last ? "The whole season" : a === b ? stops[a].label : range.unit === "week" ? `Weeks ${stops[a].tick}–${stops[b].tick}` : `${stops[a].label} – ${stops[b].label}`;
  const pct = (i: number) => (last ? (i / last) * 100 : 0);
  const chips = [{ id: null as string | null, label: "This season" }, ...spans.map((s) => ({ id: s.id as string | null, label: s.label }))];
  const onGame = !!game?.on;
  const thumb =
    "pointer-events-none absolute inset-x-0 top-0 h-11 w-full appearance-none bg-transparent focus-visible:outline-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-7 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:shadow-[0_0_0_4px_var(--background),0_2px_6px_rgba(0,0,0,.4)] focus-visible:[&::-webkit-slider-thumb]:shadow-[0_0_0_4px_var(--background),0_0_0_6px_var(--chyron-line)] [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-7 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-foreground";
  return (
    <div data-span-panel className={bare ? "pb-1 pt-3" : "mt-2 rounded-[8px] bg-secondary px-3 pb-3 pt-3"}>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Quick picks">
        {game && (
          <button type="button" role="radio" aria-checked={onGame} data-span-chip="game" onClick={game.onPick} className={`h-9 rounded-full px-3.5 text-[14px] font-semibold ${onGame ? "bg-foreground text-background" : "text-foreground outline-1 -outline-offset-1 outline-edge"}`}>
            This game
          </button>
        )}
        {chips.map((c) => {
          const on = !onGame && c.id === value;
          return (
            <button
              key={c.id ?? "season"}
              type="button"
              role="radio"
              aria-checked={on}
              data-span-chip={c.id ?? "season"}
              onClick={() => {
                said.current = c.id;
                onPick(c.id);
                const next = stopsFor(c.id, range, stops);
                if (next) setAb(next);
              }}
              className={`h-9 rounded-full px-3.5 text-[14px] font-semibold ${on ? "bg-foreground text-background" : "text-foreground outline-1 -outline-offset-1 outline-edge"}`}
            >
              {c.label}
            </button>
          );
        })}
      </div>
      <p className="mt-4 flex items-baseline justify-between gap-2">
        <b data-span-words className="type-num text-[22px] leading-none">
          {onGame ? "This game" : words}
        </b>
        <small className="text-right text-[12.5px] text-muted-foreground">{onGame ? game!.note : range.unit === "week" ? "weeks that are over" : "days played"}</small>
      </p>
      {!onGame && (
      <>
      <div className="relative mt-2 h-11" data-span-range>
        <i aria-hidden className="absolute inset-x-[14px] top-1/2 block h-1 -translate-y-1/2 rounded-full bg-edge" />
        <i aria-hidden className="absolute top-1/2 block h-1 -translate-y-1/2 rounded-full bg-foreground" style={{ left: `calc(14px + (100% - 28px) * ${pct(a) / 100})`, right: `calc(14px + (100% - 28px) * ${1 - pct(b) / 100})` }} />
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={a}
          aria-label={range.unit === "week" ? "From week" : "From day"}
          aria-valuetext={stops[a].label}
          data-span-from
          onChange={(e) => setAb(([, y]) => [Math.min(Number(e.target.value), y), y])}
          className={thumb}
        />
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={b}
          aria-label={range.unit === "week" ? "To week" : "To day"}
          aria-valuetext={stops[b].label}
          data-span-to
          onChange={(e) => setAb(([x]) => [x, Math.max(Number(e.target.value), x)])}
          className={thumb}
        />
      </div>
      <div aria-hidden className="mt-0.5 flex justify-between px-[2px] text-[12px] text-muted-foreground">
        <span>{range.unit === "week" ? `Week ${stops[0].tick}` : stops[0].label}</span>
        {last >= 2 && <span>{range.unit === "week" ? `Week ${stops[Math.round(last / 2)].tick}` : stops[Math.round(last / 2)].label}</span>}
        <span>{range.unit === "week" ? `Week ${stops[last].tick}` : stops[last].label}</span>
      </div>
      </>
      )}
    </div>
  );
}
