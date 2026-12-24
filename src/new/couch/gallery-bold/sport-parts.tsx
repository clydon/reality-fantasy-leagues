"use client";

import { useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Spec } from "@/lib/game/start-gallery/index.js";
import { toast } from "../../ui/toast";
import { TeamMark } from "../../sports/parts";
import { lockWords, type Input } from "./model";
import { FOCUS, PICKED } from "./parts";
import { Group, Opened, PartLabel, Pick, Row, Seg, SettleLine } from "./setup";
import type { Mark } from "./sport";
import { weekCount } from "@/lib/sports/week-count";

// A sport's own content in Start a game's setup (docs/PLAN-create-a-game.md B5, decisions 12 and 21; frames e-stats, e-cats, e-week;
// the page spec: docs/design-round/create-a-game-b5-spec.md): points for each stat (presets first, every stat under them), a
// categories game's stat columns, when lineups or picks lock, and a week's pick'em (its games, how picks score). On the sheet's own
// parts; every value through the catalog's controls (start-gallery index.js `stats`, `lock`) or our check.

type GM = typeof GalleryModule;
type PG = Input["pg"];
type Stat = { key: string; says?: string; label?: string; one?: string; short?: string };

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const statsOf = (pg: PG): Stat[] => ((pg as { ctx?: { stats?: Stat[] } }).ctx?.stats ?? []) as Stat[];
/** A stat in a fan's words ("Passing yards"), from the sport's page. */
export const statName = (pg: PG, key: string) => {
  const x = statsOf(pg).find((s) => s.key === key);
  return cap(String(x?.label ?? x?.says ?? x?.one ?? x?.short ?? key));
};
/** A yard's (or any fine-grained count's) points read as "1 per 25"; the rest as "+4", "−2", "0.5". */
const perOf = (v: number) => (v > 0 && v <= 0.2 && Math.abs(1 / v - Math.round(1 / v)) < 0.01 ? Math.round(1 / v) : null);
const pointWords = (v: number) => {
  const per = perOf(v);
  if (per) return `1 per ${per}`;
  if (!Number.isInteger(v)) return String(Math.round(v * 100) / 100);
  return v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0";
};
/** One step up or down: a "1 per N" steps its N by 5 (25 to 30: fewer points), a half-point stat by 0.5, the rest by 1. */
function stepped(v: number, up: boolean): number {
  const per = perOf(v);
  if (per) {
    const n = up ? Math.max(5, per - 5) : per + 5;
    return Math.round((1 / n) * 10000) / 10000;
  }
  const g = Number.isInteger(v) ? 1 : 0.5;
  const out = Math.round((v + (up ? g : -g)) * 100) / 100;
  return out;
}

/** − value + for a stat's points (the mock's .step, with the value said as a fan says it). */
function PointStep({ value, onSet, label, data }: { value: number; onSet: (v: number) => void; label: string; data: string }) {
  const btn = `grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-35 ${FOCUS}`;
  return (
    <span data-setup-stepper={data} className="flex flex-none items-center gap-1">
      <button type="button" aria-label={`Fewer points: ${label}`} onClick={() => onSet(stepped(value, false))} className={btn}>
        <Minus className="size-4" aria-hidden />
      </button>
      <b aria-live="polite" className="type-caption min-w-[88px] text-center text-[26px] normal-case leading-none tabular-nums">
        {pointWords(value)}
      </b>
      <button type="button" aria-label={`More points: ${label}`} onClick={() => onSet(stepped(value, true))} className={btn}>
        <Plus className="size-4" aria-hidden />
      </button>
    </span>
  );
}

/**
 * Points for each stat (e-stats): Standard · Half PPR · PPR where catches count, then each stat that scores with − and +, the rest a
 * tap away; Another stat adds one at a point. Only on a draft scored by the sport's stats (the catalog's `stats` change).
 */
export function StatPoints({ gm, spec, pg, onSpec, bare = false, presets = true }: { gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void; bare?: boolean; presets?: boolean }) {
  const c = gm.changeStates(spec, "scoring", pg).find((x) => x.id === "stats" && x.on);
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  // A stat added here joins the list at its end, in view, and nothing already shown moves (B5's check: an added stat took its catalog
  // place and pushed a shown one into the fold).
  const [added, setAdded] = useState<string[]>([]);
  if (!c) return null;
  const preset = c.controls.find((k) => k.id === "preset");
  const points = c.controls.find((k) => k.id === "points");
  const rows = ((points?.options ?? []) as unknown as [string, string, number][]).map(([key, , v]) => ({ key, name: statName(pg, key), v: Number(v) || 0 }));
  const zero = rows.filter((r) => r.v === 0);
  const base = rows.filter((r) => r.v !== 0 && !added.includes(r.key));
  const mine = added.map((k) => rows.find((r) => r.key === k && r.v !== 0)).filter(Boolean) as typeof rows;
  const scoring = [...base, ...mine];
  const FIRST = 8;
  const shown = all ? scoring : [...base.slice(0, FIRST), ...mine];
  const set = (key: string, v: number) => onSpec(gm.setControl(spec, "stats", "points", { key, points: v }, pg));
  return (
    // `bare`: under What scores (round e3x: your-way.tsx), which heads it; `presets` off for Your own.
    <section data-setup-stats className={bare ? "mt-2.5" : "mt-[22px]"}>
      {!bare && <PartLabel aside="the box score settles it">Points for each stat</PartLabel>}
      {preset && presets && (
        <div className="mb-2.5">
          <Seg
            label="Scoring"
            data="stats-preset"
            value={preset.value as string}
            onPick={(v) => onSpec(gm.setControl(spec, "stats", "preset", v, pg))}
            options={(preset.options as [string, string][]).filter(([v]) => v !== "own").map(([v, n]) => [v, n])}
          />
        </div>
      )}
      <Group data="stats">
        {shown.map((r) => (
          <Row key={r.key} data={`stat-${r.key}`} label={perOf(r.v) ? r.name.replace(/(yard|point|base)$/i, "$1s") : r.name} control value={<PointStep data={`stat-${r.key}`} label={r.name} value={r.v} onSet={(v) => set(r.key, v)} />} />
        ))}
        {base.length > FIRST && <Row data="stats-all" label={all ? "Fewer" : `All ${scoring.length} that score`} sub={all ? null : base.slice(FIRST, FIRST + 4).map((r) => r.name.toLowerCase()).join(", ") + "…"} open={all} onClick={() => setAll(!all)} />}
        {zero.length > 0 && (
          <>
            <Row data="stats-another" label="Another stat" sub={zero.slice(0, 3).map((r) => r.name.toLowerCase()).join(", ")} open={adding} onClick={() => setAdding(!adding)} />
            {adding && (
              <Opened data="stats-another">
                <Pick
                  label="Another stat"
                  data="stats-another"
                  value={null}
                  items={zero.map((r) => ({ id: r.key, name: r.name }))}
                  onPick={(key) => {
                    const was = spec;
                    set(key, /YDS/.test(key) ? 0.1 : 1);
                    setAdding(false);
                    setAdded((a) => [...a.filter((k) => k !== key), key]);
                    toast(`Added: ${statName(pg, key)}`, { undo: () => (onSpec(was), setAdded((a) => a.filter((k) => k !== key))) });
                  }}
                />
              </Opened>
            )}
          </>
        )}
      </Group>
    </section>
  );
}

/** The columns a categories game can compare: the sport's categories where its page names them, else its stats. */
function columnsOf(pg: PG): { key: string; name: string }[] {
  const ctx = (pg as { ctx?: { categories?: (string | { key: string; label?: string })[] } }).ctx ?? {};
  const cats = Array.isArray(ctx.categories) ? ctx.categories : null;
  if (cats?.length) return cats.map((x) => (typeof x === "string" ? { key: x, name: x } : { key: x.key, name: x.key }));
  return statsOf(pg).map((s) => ({ key: s.key, name: String(s.short ?? s.key) }));
}

/**
 * The stat columns (e-cats): a categories or roto game's, as chips, the chosen lifted with a bone edge; "N chosen". A column on or off
 * is checked by the engine (its most and its least), and says why when it can't be.
 */
export function StatColumns({ gm, spec, pg, onSpec }: { gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void }) {
  const [more, setMore] = useState(false);
  const score = (spec.score ?? {}) as { by?: string; categories?: string[] };
  const chosen = Array.isArray(score.categories) ? score.categories : null;
  if (score.by !== "stats" || !chosen) return null;
  const cols = columnsOf(pg);
  const known = new Set(cols.map((c) => c.key));
  const every = [...cols, ...chosen.filter((k) => !known.has(k)).map((k) => ({ key: k, name: k }))];
  // The box score's own columns come first in the sport's list; the play-by-play's counts after them wait behind More stats.
  const FIRST = 20;
  const all = more ? every : every.filter((c, i) => i < FIRST || chosen.includes(c.key));
  const flip = (key: string) => {
    const next = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key];
    const s = { ...spec, score: { ...score, categories: next } } as Spec;
    const v = gm.check(s, pg);
    if (!v.ok) return toast.quiet(v.problems[0] ?? "That many columns doesn't play");
    onSpec(s);
  };
  return (
    <section data-setup-columns className="mt-[22px]">
      <PartLabel aside={`${chosen.length} chosen`}>The stat columns</PartLabel>
      <div role="group" aria-label="The stat columns" className="flex flex-wrap gap-2">
        {all.map((c) => {
          const on = chosen.includes(c.key);
          return (
            <button key={c.key} type="button" aria-pressed={on} data-setup-column={c.key} title={statName(pg, c.key)} onClick={() => flip(c.key)} className={`nd-press h-11 min-w-11 rounded-full px-3.5 text-row font-extrabold ${FOCUS} ${on ? PICKED : "text-muted-foreground outline-[1.5px] -outline-offset-[1.5px] outline-edge/70"}`}>
              {c.name}
            </button>
          );
        })}
        {every.length > all.length || more ? (
          <button type="button" data-setup-columns-more aria-expanded={more} onClick={() => setMore(!more)} className={`nd-press h-11 rounded-full px-3.5 text-row font-bold text-muted-foreground underline decoration-edge underline-offset-[3px] ${FOCUS}`}>
            {more ? "Fewer" : `More stats · ${every.length - all.length}`}
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** A lock in a fan's words: a draft's lineup by each player's own game, the day's first or the week's first; `start` is each part's
 *  (a week's, a day's) for a lineup, each game's own for a pick of each game. */
const lockWords2 = (v: string, ep: string, picks: boolean) =>
  ({ game: "Each player's game", daily: "Each day's first game", weekly: `The ${ep}'s first game`, start: picks ? "At each game's start" : `As each ${ep} starts` })[v] ?? v;

/** When moves lock (e-stats, e-cats, e-week): the catalog's `lock` change as a row with its value, its ways opening in place. */
export function LockRow({ gm, spec, pg, onSpec, label, open, onToggle, ep, picks = false, mark }: { mark?: ReactNode;  gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void; label: string; open: boolean; onToggle: () => void; ep: string; picks?: boolean }) {
  const c = gm.changeStates(spec, "details", pg).find((x) => x.id === "lock");
  const k = c?.controls.find((x) => x.id === "closes");
  const opts = ((k?.options ?? []) as unknown as [string, string, string?][]).map(([v]) => v);
  if (!k || opts.length < 2) return null;
  const value = String(k.value ?? "start");
  return (
    <>
      <Row data="lock" mark={mark} label={label} value={lockWords2(value, ep, picks)} open={open} onClick={onToggle} />
      {open && (
        <Opened data="lock">
          <Seg label={label} data="lock" value={value} cols={opts.length > 2 ? 2 : opts.length} onPick={(v) => onSpec(gm.setControl(spec, "lock", "closes", v, pg))} options={opts.map((v) => [v, lockWords2(v, ep, picks)] as [string, string])} />
        </Opened>
      )}
    </>
  );
}

/** A sport's pick'em: one question, who wins, asked of each game (each 'game'). */
export const isWeekPicks = (spec: Spec) => {
  const asks = (Array.isArray(spec.ask) ? spec.ask : []) as { each?: string; settle?: { take?: string } }[];
  return asks.length === 1 && asks[0].each === "game" && asks[0].settle?.take === "winner";
};

/**
 * A week's pick'em (e-week): which games (the week's, every one, three shown then the rest in place), how picks score (who wins ·
 * confidence · against the spread, dashed: coming), when picks lock, and who settles it.
 */
export function WeekPicks({ gm, spec, pg, input, games, toStart = null, marks, onSpec, lockRow }: { gm: GM; spec: Spec; pg: PG; input: Input; games: { id?: string; episode: number; at?: string; sides: { id: string; name: string; home?: true }[]; started: boolean }[]; toStart?: Record<number, number> | null; marks: Map<string, Mark>; onSpec: (s: Spec) => void; lockRow: ReactNode }) {
  const [more, setMore] = useState(false);
  const asks = (Array.isArray(spec.ask) ? spec.ask : []) as Record<string, unknown>[];
  const q = asks[0] ?? {};
  const conf = !!q.confidence;
  const span = (spec.span ?? {}) as { from?: number; to?: number | null };
  const inSpan = games.filter((g) => !g.started && (span.from == null || g.episode >= span.from) && (span.to == null || g.episode <= span.to));
  const shown = more ? inSpan : inSpan.slice(0, 3);
  // Counted whole: the pack lists only the next few games, so a long week's count is its own (release 1.1: "all 15" of 53).
  const counted = toStart ? weekCount(toStart, span) : 0;
  const n = Math.max(inSpan.length, counted);
  const markOf = (s: { id: string; name: string }) => marks.get(s.id) ?? { abbr: s.name.split(" ").pop()!.slice(0, 3).toUpperCase(), color: null, short: s.name.split(" ").pop()! };
  const setConf = (on: boolean) => {
    const next = { ...spec, ask: asks.map((x, i) => (i ? x : on ? { ...x, confidence: true, ask: "Who wins? Rank your picks, surest first" } : Object.fromEntries(Object.entries({ ...x, ask: "Who wins?" }).filter(([key]) => key !== "confidence")))) } as Spec;
    const v = gm.check(next, pg);
    if (!v.ok) return toast.quiet(v.problems[0] ?? "That doesn't play here");
    onSpec(next);
  };
  const ways: { id: string; name: string; line: string; why?: string }[] = [
    { id: "who", name: "Who wins", line: "A point for each right pick" },
    { id: "conf", name: "Confidence", line: n > 1 ? `Rank them ${n} to 1; a right pick scores its rank` : "Rank your picks; a right one scores its rank" },
    { id: "ats", name: "Against the spread", line: "Coming: it needs each game's spread", why: "The engine keeps each game's total, not its spread" },
  ];
  return (
    <div data-setup-weekpicks className="flex flex-col">
      <PartLabel aside={n ? `all ${n}` : undefined}>Which games</PartLabel>
      <Group data="week-games">
        {shown.map((g) => {
          const sides = [...g.sides].sort((x, y) => Number(!!x.home) - Number(!!y.home));
          return (
            <div key={g.id ?? g.episode} data-week-game={g.id} className="flex min-h-[60px] items-center gap-2.5 px-3.5 py-2">
              <span className="flex flex-none items-center gap-1" aria-hidden>
                {sides.map((s) => {
                  const m = markOf(s);
                  return <TeamMark key={s.id} abbr={m.abbr} color={m.color} size="sm" />;
                })}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-bold">{sides.map((s) => markOf(s).short).join(" at ")}</b>
                {g.at && <span className="block text-detail text-muted-foreground">{lockWords(g.at)}</span>}
              </span>
            </div>
          );
        })}
        {!n && <p className="px-3.5 py-3 text-detail text-muted-foreground">No games left to pick in this {input.ep}.</p>}
        {n > 3 && <Row data="week-more" label={more ? (n > inSpan.length ? `and ${n - inSpan.length} more on the ${input.ep}'s page` : "Fewer") : `and ${n - 3} more`} open={more} onClick={() => setMore(!more)} />}
      </Group>
      <p className="mt-1.5 text-detail leading-snug text-muted-foreground">Every game of the {input.ep} still to come is picked.</p>

      <div className="mt-[22px]">
        <PartLabel>How picks score</PartLabel>
        <div role="radiogroup" aria-label="How picks score" data-setup-pick="week-score" className="overflow-hidden rounded-[14px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border/70">
          {ways.map((w) => {
            const on = (w.id === "conf") === conf && w.id !== "ats";
            const off = !!w.why;
            return (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-disabled={off || undefined}
                data-option={w.id}
                onClick={() => (off ? toast.quiet(`${w.name}: ${w.line.replace(/^Coming: /, "coming, ")}`) : setConf(w.id === "conf"))}
                className={`flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2 text-left ${FOCUS} ${on ? "bg-foreground/[0.1]" : ""}`}
              >
                <span aria-hidden className={`size-[22px] flex-none rounded-full ${off ? "outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge" : on ? "shadow-[inset_0_0_0_6px_var(--color-foreground)]" : "shadow-[inset_0_0_0_2px_var(--color-edge)]"}`} />
                <span className={`min-w-0 ${off ? "opacity-60" : ""}`}>
                  <b className="block text-row font-bold leading-snug">{w.name}</b>
                  <span className="block text-detail leading-snug text-muted-foreground">{w.line}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {lockRow && (
        <Group data="week-lock" className="mt-[22px]">
          {lockRow}
        </Group>
      )}
      <div className="mt-2.5">
        <SettleLine data="week" by="box" lead="The box score settles it" rest=" at each final whistle, then everyone's told." />
      </div>
    </div>
  );
}
