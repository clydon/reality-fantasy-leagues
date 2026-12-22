"use client";

// Castaways › Stats › By episode (docs/design-round/episodes-round2.md, §1 and §6): the same table as Totals, cut by episode instead of by
// stat, with its own chips, who's listed and span. Two versions: the grid (every number, the whole season on one screen) and the lines (one
// person's season against everyone's). A square opens that person's night, from which a moment is fixed. Development only.
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { m, useReducedMotion } from "@/components/motion";
import type { SeasonStats } from "../../data";
import type { Lab } from "../../show/tonight/data";
import { EASE, T } from "../../show/tonight/motion";
import { FaceWall } from "../../show/cast";
import { CalmChoices, CalmTop, SpanPanel, StatTable, presetsOf, rangeWords } from "../../stats/stat-table";
import { TwoWay } from "../../stats/stats-table";
import { Sheet } from "../../ui/sheet";
import type { Ctx } from "./fix";
import { NightSheet } from "./episodes";
import { Pic } from "./pieces";
import { nightOf, nth, partsOf, signed, startedBy, sum } from "./moments";

/** The app's green in five steps by lightness (validated as an ordered ramp on the night ground: dataviz, §6), each with the ink that
 *  reads on it. */
const RAMP = ["#1d5a45", "#237458", "#2f9b75", "#39b98a", "#4fdba6"];
const INK = ["#f3f6fb", "#f3f6fb", "#04130d", "#04130d", "#04130d"];

/** What a square counts. A kind has two marks: the bigger thing (won it, played it) full, the smaller (their tribe won, got one) outlined. */
interface Kind {
  key: string;
  label: string;
  full?: { types: string[]; word: string };
  part?: { types: string[]; word: string };
}
/** The show's own chips as kinds: each part's first moment full, a second worth saying outlined. (The words are the rulebook's marks.) */
function kindsOf(stats: SeasonStats, points: boolean): Kind[] {
  const has = (id: string) => stats.table.chips.some((c) => c.cols.some((x) => x.id === id));
  const known: Kind[] = [
    { key: "immunity", label: "Immunity", full: { types: ["individualImmunity"], word: "Won it alone" }, part: { types: ["tribeImmunity"], word: "Won it together" } },
    { key: "reward", label: "Reward", full: { types: ["rewardWin"], word: "Won it" }, part: { types: ["chosenForReward"], word: "Chosen to join" } },
    { key: "idols", label: "Idols", full: { types: ["idolPlayed"], word: "Played one" }, part: { types: ["idolFound"], word: "Got one" } },
  ].filter((k) => has(k.full.types[0]) || has(k.part.types[0]));
  // A show without those: its four moments that happened most, of the ones only some of the cast had.
  const often = (id: string) => sum(stats.cast.map((c) => c.counts[id] ?? 0));
  const cols = [...new Map(stats.table.chips.flatMap((c) => c.cols).map((c) => [c.id, c])).values()];
  const rest: Kind[] = known.length ? [] : cols.filter((c) => often(c.id) > 1).sort((a, b) => often(b.id) - often(a.id)).slice(0, 4).map((c) => ({ key: c.id, label: c.short || c.label, full: { types: [c.id], word: c.label } }));
  return [...(points ? [{ key: "points", label: "Points" }] : []), ...known, ...rest];
}

type Cell = { v: number; full: boolean; part: boolean };

export function CastTab({ ctx, lab, stats, version, view, at, by: byAt }: { ctx: Ctx; lab: Lab; stats: SeasonStats; version: "both" | "grid" | "lines"; view: "faces" | "stats"; /** Opened on someone (their season's door). */ at: string | null; by: "totals" | "episode" }) {
  const [side, setSide] = useState(view);
  const [by, setBy] = useState(byAt);
  const w = ctx.show.words;
  return (
    <section data-cast-lab={version} className="mx-4 mt-4 pb-4">
      <TwoWay value={side} label={`Show the ${w.people.toLowerCase()} as`} data="cast-view" onPick={setSide} options={[{ id: "faces", label: "Faces" }, { id: "stats", label: "Stats" }]} />
      {side === "faces" ? (
        <div className="mt-4">
          <FaceWall d={stats} people={stats.cast} onTap={() => {}} />
        </div>
      ) : (
        <>
          <div role="tablist" aria-label="Count by" className="mt-3 flex gap-6 border-b border-border">
            {(["totals", "episode"] as const).map((k) => (
              <button key={k} type="button" role="tab" data-by={k} aria-selected={by === k} onClick={() => setBy(k)} className={`nd-press type-row relative h-11 ${by === k ? "font-bold" : "text-muted-foreground"}`}>
                {k === "totals" ? "Totals" : "By episode"}
                {by === k && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-foreground" />}
              </button>
            ))}
          </div>
          {by === "totals" ? (
            <div className="mt-3">
              <StatTable seasonId={ctx.seasonId} couchId={ctx.couchId} who={[{ id: "all", label: "Everyone" }, { id: "in", label: "Still in" }]} surface="page" latest={lab.mark} onOpen={() => {}} />
            </div>
          ) : (
            <ByEpisode ctx={ctx} lab={lab} stats={stats} version={version} at={at} />
          )}
        </>
      )}
    </section>
  );
}

function ByEpisode({ ctx, lab, stats, version, at }: { ctx: Ctx; lab: Lab; stats: SeasonStats; version: "both" | "grid" | "lines"; at: string | null }) {
  const { game, facts, call } = ctx;
  const kinds = useMemo(() => kindsOf(stats, !!game), [stats, game]);
  const [kindKey, setKind] = useState(kinds[0].key);
  const kind = kinds.find((k) => k.key === kindKey) ?? kinds[0];
  const [who, setWho] = useState<"all" | "in">("all");
  const [span, setSpan] = useState<[number, number]>([1, lab.mark]);
  const [season, setSeason] = useState<string | null>(version === "both" ? at : null);
  const [night, setNight] = useState<{ name: string; ep: number } | null>(null);
  const eps = Array.from({ length: span[1] - span[0] + 1 }, (_, i) => span[0] + i);
  const all = useMemo(() => Array.from({ length: lab.mark }, (_, i) => i + 1), [lab.mark]);
  const out = useMemo(() => new Map(stats.cast.filter((c) => c.out != null).map((c) => [c.name, { ep: c.out!, home: !c.finish }])), [stats.cast]);
  const read = useMemo(() => {
    const of = new Map<string, Cell[]>();
    for (const c of stats.cast)
      of.set(
        c.name,
        all.map((ep) => {
          if (kind.key === "points") return { v: nightOf(game, ep, c.name), full: false, part: false };
          const here = facts.filter((f) => f.ep === ep && f.name === c.name && f.kind === "event");
          const full = here.some((f) => kind.full?.types.includes(f.type));
          const part = here.some((f) => kind.part?.types.includes(f.type));
          return { v: Number(full) + Number(part), full, part };
        })
      );
    return of;
  }, [stats.cast, all, kind, game, facts]);
  const cell = (n: string, ep: number) => read.get(n)![ep - 1];
  const total = (n: string) => sum(eps.map((e) => cell(n, e).v));
  const names = stats.cast
    .filter((c) => who === "all" || c.out == null || !!c.finish)
    .map((c) => c.name)
    .sort((a, b) => total(b) - total(a) || (out.get(b)?.ep ?? 99) - (out.get(a)?.ep ?? 99) || a.localeCompare(b));
  const presets = presetsOf(lab.mark, stats.turns);
  const preset = presets.find(([, a, b]) => a === span[0] && b === span[1]);
  const lasts = (n: string) => out.get(n)?.ep ?? lab.mark;
  const props = { ctx, lab, kind, names, eps, cell, total, out, onCell: (name: string, ep: number) => setNight({ name, ep }) };
  const rows = night
    ? partsOf(facts, night.ep, ctx.sc, game)
        .flatMap((p) => p.moments)
        .filter((x) => x.units.some((u) => u.people.includes(night.name)))
    : [];
  return (
    <div data-by-episode={kind.key}>
      <div role="tablist" aria-label="What's counted" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-[5px] pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {kinds.map((k) => (
          <button key={k.key} type="button" role="tab" aria-selected={k.key === kind.key} data-kind={k.key} onClick={() => setKind(k.key)} className={`relative h-[34px] flex-none whitespace-nowrap rounded-[3px] px-3.5 text-row font-semibold after:absolute after:inset-x-0 after:-inset-y-[5px] ${k.key === kind.key ? "chosen" : "bg-secondary"}`}>
            {k.label}
          </button>
        ))}
      </div>
      <CalmTop
        ground="page"
        who={{ words: who === "all" ? "Everyone" : "Still in", narrowed: who !== "all", label: "Who's listed", panel: <CalmChoices label="Who" data="lab-who" value={who} options={[{ id: "all", label: "Everyone" }, { id: "in", label: "Still in" }]} onPick={setWho} /> }}
        when={{ words: preset?.[0] === "Season so far" && lab.stage === "complete" ? "Whole season" : (preset?.[0] ?? rangeWords(span[0], span[1])), narrowed: !(span[0] === 1 && span[1] === lab.mark), label: "When", bare: true, panel: <SpanPanel span={span} seen={lab.mark} latest={lab.mark} turns={stats.turns} pad={12} presets={presets} onPick={setSpan} /> }}
      />
      {version === "lines" ? <Lines {...props} at={at} /> : <Grid {...props} at={at} onName={version === "both" ? setSeason : undefined} />}
      {season && !night && (
        <Sheet
          open
          onOpenChange={(o) => !o && setSeason(null)}
          title={call(season)}
          subtitle={placeOf(season, props)}
          stepper={{ prev: names[names.indexOf(season) - 1] ? call(names[names.indexOf(season) - 1]) : null, next: names[names.indexOf(season) + 1] ? call(names[names.indexOf(season) + 1]) : null, onStep: (d) => setSeason(names[names.indexOf(season) + d]) }}
        >
          <OneSeason {...props} name={season} />
        </Sheet>
      )}
      {night && (
        <NightSheet
          ctx={ctx}
          name={night.name}
          ep={night.ep}
          night={rows}
          toEpisode
          noSeason={version !== "both" || !!season}
          stepper={{ prev: night.ep > 1 ? `Episode ${night.ep - 1}` : null, next: night.ep < lasts(night.name) ? `Episode ${night.ep + 1}` : null, onStep: (d) => setNight({ name: night.name, ep: night.ep + d }) }}
          onMoment={() => ctx.go({ tab: "episodes", ep: night.ep })}
          onClose={() => setNight(null)}
        />
      )}
      <span className="sr-only">{call(names[0] ?? "")}</span>
    </div>
  );
}

/** Opened on someone (their season's door): their row comes to the middle. */
const bring = (el: HTMLElement | null) => void (el && !el.dataset.brought && ((el.dataset.brought = "1"), setTimeout(() => el.scrollIntoView({ block: el.tagName === "LI" ? "start" : "center" }), 60)));

interface ViewProps {
  ctx: Ctx;
  lab: Lab;
  kind: Kind;
  names: string[];
  eps: number[];
  cell: (n: string, ep: number) => Cell;
  total: (n: string) => number;
  out: Map<string, { ep: number; home: boolean }>;
  onCell: (n: string, ep: number) => void;
}

/** What the marks say, in words, over the picture they're in. */
function Key({ kind, ctx, points, foot }: { kind: Kind; ctx: Ctx; points: string; foot?: boolean }) {
  return (
    <div data-key className="type-small mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-muted-foreground">
      {kind.key === "points" ? (
        <span className="flex items-center gap-2">
          {points}
        </span>
      ) : (
        <>
          {kind.full && (
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="block size-3.5 rounded-[2px]" style={{ background: RAMP[3] }} />
              {kind.full.word}
            </span>
          )}
          {kind.part && (
            <span className="flex items-center gap-1.5">
              <i aria-hidden className="block size-3.5 rounded-[2px]" style={{ boxShadow: `inset 0 0 0 2px ${RAMP[2]}` }} />
              {kind.part.word}
            </span>
          )}
        </>
      )}
      {ctx.game && (
        <span className="flex items-center gap-1.5">
          <i aria-hidden className="block h-[2px] w-4 bg-white" />
          Yours
        </span>
      )}
      {foot && (
        <span className="flex items-center gap-1.5">
          <i aria-hidden className="block h-[3px] w-4 bg-live" />
          Went home
        </span>
      )}
    </div>
  );
}

// ---------- the grid ----------

const ROW = 46;
const NAMES = 112;

/**
 * Every person down the side, every episode across, the whole season on one screen: the colour says how much before the number is read, the
 * number's always there, and the row stops at the red foot of the episode they left in. A tap on an episode's number sorts by it (as a head does in
 * Totals); narrowing the span makes the squares bigger.
 */
function Grid({ ctx, lab, kind, names, eps, cell, total, out, onCell, at, onName }: ViewProps & { at: string | null; /** Their name opens their season. */ onName?: (n: string) => void }) {
  const calm = useReducedMotion();
  const [sort, setSort] = useState<number | null>(null);
  const W = Math.max(21, Math.floor((390 - NAMES - 8) / eps.length));
  const wide = W >= 30;
  const top = Math.max(1, ...names.flatMap((n) => eps.map((e) => cell(n, e).v)));
  const step = (v: number) => Math.min(4, Math.max(0, Math.ceil((v / top) * 5) - 1));
  const order = sort != null && eps.includes(sort) ? names.slice().sort((a, b) => cell(b, sort).v - cell(a, sort).v || names.indexOf(a) - names.indexOf(b)) : names;
  const started = new Map(eps.map((e) => [e, new Set(startedBy(ctx.game, e))]));
  const place = new Map(order.map((n, i) => [n, i]));
  return (
    <>
      <Key kind={kind} ctx={ctx} points={`Points in ${ctx.game?.name ?? ""}`} foot={[...out.values()].some((x) => x.home)} />
      <div data-season-grid className="-mx-4 mt-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max min-w-full">
          <span className="sticky left-0 z-10 flex h-11 flex-none items-center bg-background pl-4" style={{ width: NAMES }} />
          {eps.map((e) => (
            <button key={e} type="button" data-grid-ep={e} aria-label={`Sort by Episode ${e}`} aria-pressed={sort === e} onClick={() => setSort(sort === e ? null : e)} className={`type-num relative grid h-11 flex-none place-items-center text-num-row ${sort === e ? "text-foreground" : "text-muted-foreground"}`} style={{ width: W }}>
              {e}
              {sort === e && <ChevronDown className="absolute bottom-0 size-3" strokeWidth={3} aria-hidden />}
            </button>
          ))}
        </div>
        <div className="relative w-max min-w-full" style={{ height: names.length * ROW }}>
          {names.map((n) => {
            const left = out.get(n);
            const last = left?.ep ?? lab.mark;
            return (
              <div key={n} data-grid-row={n} ref={n === at ? bring : undefined} className="absolute inset-x-0 top-0 flex items-stretch border-t border-border" style={{ height: ROW, transform: `translateY(${place.get(n)! * ROW}px)`, transition: calm ? undefined : "transform 420ms cubic-bezier(.16,1,.3,1)" }}>
                <button type="button" data-season-of={n} disabled={!onName} onClick={() => onName?.(n)} className={`${onName ? "nd-press " : ""}sticky left-0 z-10 flex flex-none items-center gap-1.5 bg-background pl-4 text-left`} style={{ width: NAMES }}>
                  <Pic name={n} ctx={ctx} size={28} gone={left?.home} />
                  <span className="min-w-0 flex-1">
                    <b className={`block truncate text-detail font-semibold leading-tight ${onName ? "underline decoration-input underline-offset-[3px]" : ""}`}>{ctx.call(n)}</b>
                    <b className="type-num block text-num-row leading-tight">{signed(total(n)).replace("+", "")}</b>
                  </span>
                </button>
                {eps.filter((e) => e <= last).map((e) => {
                  const c = cell(n, e);
                  const yours = started.get(e)!.has(n);
                  const home = left?.home && left.ep === e;
                  const s = step(c.v);
                  const filled = kind.key === "points" ? c.v > 0 : c.full;
                  return (
                    <button key={e} type="button" data-cell={`${n}:${e}`} onClick={() => onCell(n, e)} aria-label={`${ctx.call(n)}, Episode ${e}: ${kind.key === "points" ? c.v : c.full ? kind.full!.word : c.part ? kind.part!.word : "nothing"}${yours ? ", in your lineup" : ""}${home ? ", went home" : ""}`} className="nd-press relative flex-none py-px pr-px" style={{ width: W }}>
                      <m.span
                        key={kind.key}
                        initial={calm ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: T.quick }}
                        className={`type-num relative grid size-full place-items-center overflow-hidden rounded-[1px] ${wide ? "text-row" : "text-badge"}`}
                        style={filled ? { background: kind.key === "points" ? RAMP[s] : c.part ? `linear-gradient(180deg, transparent 46%, ${RAMP[3]} 46%)` : RAMP[3], color: kind.key === "points" ? INK[s] : INK[3], boxShadow: c.part ? `inset 0 0 0 2px ${RAMP[2]}` : undefined } : c.part ? { boxShadow: `inset 0 0 0 2px ${RAMP[2]}` } : undefined}
                      >
                        {kind.key === "points" ? c.v ? <span className={c.v < 0 ? "text-muted-foreground" : ""}>{signed(c.v).replace("+", "")}</span> : <Dot /> : filled || c.part ? null : <Dot />}
                        {yours && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-white" />}
                      </m.span>
                      {home && <i aria-hidden className="absolute bottom-px left-0 right-px h-[3px] bg-live" />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
const Dot = () => <i aria-hidden className="block size-[3px] rounded-full bg-muted-foreground/50" />;

// ---------- the lines ----------

/** "12th of 21 · Out in Ep 8", "Tied 1st with Mike". */
function placeOf(n: string, { ctx, names, total, out }: ViewProps): string {
  const [mine, same] = [total(n), names.filter((x) => x !== n && total(x) === total(n))];
  const rank = nth(1 + names.filter((x) => total(x) > mine).length);
  const gone = out.get(n);
  return [same.length ? `Tied ${rank} with ${same.length > 2 ? `${same.length} others` : same.map(ctx.call).join(" and ")}` : `${rank} of ${names.length}`, gone?.home ? `Out in Ep ${gone.ep}` : null].filter(Boolean).join(" · ");
}

/** Everyone's season drawn once: `chart` with one person's lit over the rest in grey, `bars` a person's episodes on the scale everyone shares. */
function drawSeasons({ ctx, lab, kind, names, eps, cell, out, onCell }: ViewProps, calm: boolean) {
  const run = (n: string) => {
    let t = 0;
    return eps.filter((e) => e <= (out.get(n)?.ep ?? lab.mark)).map((e) => (t += cell(n, e).v));
  };
  const runs = new Map(names.map((n) => [n, run(n)]));
  const flat = [...runs.values()].flat();
  const [lo, hi] = [Math.min(0, ...flat), Math.max(1, ...flat)];
  const [W, H, R] = [358, 208, 34];
  const x = (i: number) => 4 + (i / Math.max(1, eps.length - 1)) * (W - R - 8);
  const y = (v: number) => H - 24 - ((v - lo) / (hi - lo)) * (H - 42);
  const path = (n: string) => runs.get(n)!.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const best = Math.max(1, ...names.flatMap((n) => eps.map((e) => cell(n, e).v)));
  const worst = Math.min(0, ...names.flatMap((n) => eps.map((e) => cell(n, e).v)));
  const bars = (n: string, h: number, tap: boolean) => {
    const zero = (best / (best - worst)) * h;
    return eps.map((e) => {
      const last = out.get(n)?.ep ?? lab.mark;
      const c = e <= last ? cell(n, e) : null;
      const v = c?.v ?? 0;
      const len = Math.max(v ? 2 : 0, (Math.abs(v) / (best - worst)) * h);
      const body = c && (
        <>
          {v ? <i aria-hidden className="absolute inset-x-[1px] rounded-t-[1px]" style={{ height: len, top: v > 0 ? zero - len : zero, background: v < 0 ? "var(--muted-foreground)" : kind.key !== "points" && !c.full ? "transparent" : tap ? RAMP[4] : RAMP[2], boxShadow: kind.key !== "points" && v > 0 && !c.full ? `inset 0 0 0 1.5px ${RAMP[2]}` : undefined }} /> : <i aria-hidden className="absolute left-1/2 size-[2px] -translate-x-1/2 rounded-full bg-muted-foreground/60" style={{ top: zero - 1 }} />}
        </>
      );
      if (!tap) return <span key={e} className="relative h-full flex-1">{body}</span>;
      return (
        <button key={e} type="button" data-cell={`${n}:${e}`} disabled={!c} onClick={() => onCell(n, e)} aria-label={`${ctx.call(n)}, Episode ${e}: ${v}`} className="nd-press relative flex-1 pb-5" style={{ height: h + 38 }}>
          <span className="absolute inset-x-0 top-4" style={{ height: h }}>
            {body}
            {!!v && kind.key === "points" && <b className={`type-num absolute inset-x-[-4px] text-center text-badge ${v < 0 ? "text-muted-foreground" : ""}`} style={{ top: v > 0 ? zero - len - 13 : zero + len + 1 }}>{signed(v).replace("+", "")}</b>}
          </span>
          <b className={`type-num absolute inset-x-0 bottom-0 text-center text-num-row ${c ? "text-muted-foreground" : "text-muted-foreground/40"}`}>{e}</b>
        </button>
      );
    });
  };
  const chart = (one: string) => {
    const mine = runs.get(one)!;
    const end = { x: x(mine.length - 1), y: y(mine[mine.length - 1] ?? 0) };
    return (
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Everyone's running total by episode; ${ctx.call(one)} lit`} className="block w-full overflow-visible">
        <line x1="0" x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--border)" />
        {eps.map((e, i) => (
          <text key={e} x={x(i)} y={H - 2} textAnchor="middle" className="type-num fill-muted-foreground text-badge">{e}</text>
        ))}
        {names.map((n) => (
          <path key={n} d={path(n)} fill="none" stroke="var(--edge)" strokeOpacity={0.55} strokeWidth={1.25} strokeLinejoin="round" />
        ))}
        {names.filter((n) => out.get(n)?.home).map((n) => {
          const r = runs.get(n)!;
          return <circle key={n} cx={x(r.length - 1)} cy={y(r[r.length - 1] ?? 0)} r={2} fill="var(--edge)" />;
        })}
        <m.g key={`${one}:${kind.key}:${eps.length}`} initial={calm ? false : { opacity: 0.2, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: T.slow, ease: EASE }}>
          <path d={path(one)} fill="none" stroke="var(--background)" strokeWidth={7} strokeLinejoin="round" />
          <path data-lit d={path(one)} fill="none" stroke={RAMP[4]} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        </m.g>
        <foreignObject x={Math.min(end.x + 5, W - 30)} y={Math.max(0, end.y - 15)} width={30} height={30}>
          <Pic name={one} ctx={ctx} size={30} gone={out.get(one)?.home} />
        </foreignObject>
      </svg>
    );
  };
  return { chart, bars };
}

/** One person's whole season, opened from their name: their line against everyone's, and every episode's number, each a tap to that night. */
function OneSeason({ name, ...p }: ViewProps & { name: string }) {
  const { chart, bars } = drawSeasons(p, !!useReducedMotion());
  return (
    <div data-one-season={name}>
      <div className="-mx-4 flex items-end gap-3 px-4 pb-1">
        <Pic name={name} ctx={p.ctx} size={64} gone={p.out.get(name)?.home} />
        <b className="type-score text-headline leading-none">{signed(p.total(name)).replace("+", "")}</b>
        <span className="type-small pb-1 text-muted-foreground">{p.kind.key === "points" ? `points in ${p.ctx.game?.name}` : p.kind.label}</span>
      </div>
      {chart(name)}
      {p.kind.key !== "points" && <Key kind={p.kind} ctx={{ ...p.ctx, game: undefined }} points="" />}
      <p className="type-label pb-1 pt-4 text-muted-foreground">Episode by episode</p>
      <div className="flex">{bars(name, 64, true)}</div>
    </div>
  );
}

/** One person's season against everyone's: every season a grey line from Episode 1 to where it ended, theirs lit. Under it everyone, each a
 *  small chart on one scale; a tap lights theirs and opens their row, its episodes bars to tap. The chart stays while the list goes by. */
function Lines({ at, ...p }: ViewProps & { at: string | null }) {
  const { ctx, kind, names, total, out } = p;
  const [lit, setLit] = useState<string>(at && names.includes(at) ? at : names[0]);
  const one = names.includes(lit) ? lit : names[0];
  const { chart, bars } = drawSeasons(p, !!useReducedMotion());
  return (
    <div data-season-lines>
      <div className="sticky top-[94px] z-10 -mx-4 bg-background px-4 pb-3 pt-3">
        {chart(one)}
        <Key kind={kind.key === "points" ? { key: "points", label: "" } : kind} ctx={{ ...ctx, game: undefined }} points={`Points in ${ctx.game?.name ?? ""}, added up`} />
      </div>
      <ul>
        {names.map((n) => {
          const on = n === one;
          const gone = out.get(n);
          return (
            <li key={n} ref={n === at ? bring : undefined} className={`-mx-4 border-t border-border px-4 scroll-mt-[346px] ${on ? "bg-card pb-3" : ""}`}>
              <button type="button" data-line-row={n} aria-pressed={on} onClick={() => setLit(n)} className={`nd-press flex w-full items-center gap-2.5 text-left ${on ? "h-[72px]" : "h-[52px]"}`}>
                <Pic name={n} ctx={ctx} size={on ? 52 : 32} gone={gone?.home} />
                <span className={`min-w-0 ${on ? "flex-1" : "w-[82px] flex-none"}`}>
                  <b className={on ? "type-caption block text-num-lead leading-none" : "type-row block truncate"}>{ctx.call(n)}</b>
                  {on && (
                    <span className="type-small mt-1 block text-muted-foreground">
                      {placeOf(n, p)}
                    </span>
                  )}
                </span>
                {!on && <span className="flex h-8 min-w-0 flex-1">{bars(n, 32, false)}</span>}
                <b className={`type-num flex-none text-right ${on ? "text-num-lead" : "w-9 text-num-row"}`}>{signed(total(n)).replace("+", "")}</b>
              </button>
              {on && <div className="flex">{bars(n, 56, true)}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
