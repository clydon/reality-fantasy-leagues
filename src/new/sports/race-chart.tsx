"use client";

// The race graph (lane 6 part 2; docs/design-round/l6-graph-shape.md; the user, 2026-12-20: "having some faded lines of other players
// (or something similar) could help the user track there strength and compare at the same time"): everyone's running total, yours the
// one white line read first, the field faded behind it in one solid grey, the leader a step stronger, each line ending in that person's
// face and total (ties share a label; labels pushed apart: lib/sports/race.ts spreadLabels). A row of the standings beneath lights a
// person's line in their colour (`lit`). From 9 people the field is a band. Drawn only from what the viewer has seen: the caller
// gives it nothing while anything it rests on is hidden. Part 3 (the main session's notes on part 2): the floor drawn 6 px under the
// data, so a line on 0 never reads as the axis; a step may be labelled by any node (a Pick'em's two logos a game); `RaceSwatch` ties a
// row elsewhere on the page to its line. The canonical race graph: the show side's season graph is to take it (src/new/show).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { nextUp } from "@/lib/game/next-up";
import { leadersOf, spreadLabels, type Race } from "@/lib/sports/race";
import { Avatar } from "../ui/bars";
import { useLookOrNull } from "../show/people-look";

const PLOT = 120;
const PAD = 8;
const PITCH = 22;
/** The run between the plot's end and the end labels, for a leader to a label pushed off its line's end. */
const LEAD = 8;
// The ground it sits on: the page by default, a card when it sits in one (--race-ground), so the field mixes into what is behind it.
const GROUND = "var(--race-ground, var(--background))";
const FIELD = `color-mix(in oklab, var(--muted-foreground) 32%, ${GROUND})`;
const FIELD_DIM = `color-mix(in oklab, var(--muted-foreground) 20%, ${GROUND})`;
const LEADER = "var(--edge)";
const BAND_FROM = 9;

const numOf = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
const num = numOf;

/** Each line's stroke as the graph draws it: yours white, the lit in their colour, the leader a step up from the field (no second
 *  step when you lead), the field dimmer while one is lit; past 8 people a field line isn't drawn (it's the band). */
export function raceTone(race: Race, lit: string | null, colour: (id: string) => string | undefined) {
  const you = race.lines.find((l) => l.you) ?? null;
  const leaders = leadersOf(race);
  const youLead = !!you && leaders.has(you.id);
  const leaderIds = youLead ? new Set<string>() : new Set([...leaders].slice(0, 2));
  const band = race.lines.length >= BAND_FROM;
  return (id: string): { stroke: string; width: number; drawn: boolean } => {
    if (you && id === you.id) return { stroke: "var(--race-you)", width: 2.5, drawn: true };
    if (id === lit) return { stroke: colour(id) ?? LEADER, width: 2, drawn: true };
    if (leaderIds.has(id)) return { stroke: lit ? FIELD_DIM : LEADER, width: 2, drawn: true };
    return { stroke: lit ? FIELD_DIM : FIELD, width: 2, drawn: !band };
  };
}

/** A row's 20 px piece of its person's line (the main session, part 2's check: rows didn't say they light a line). Retired in lane 6
 *  part 10 for both lanes (beside a total it read as a minus sign): a row's face carries the link, ringed in the couch colour when lit. */
export function RaceSwatch({ tone }: { tone: { stroke: string; width: number; drawn: boolean } }) {
  // A short run of the line, set by the row's total (before the name it read as a dash, "1st — Riley"; with an end dot, an arrow).
  return <span aria-hidden data-race-swatch className="block h-0 w-5 rounded-full transition-[border-color] duration-150 motion-reduce:transition-none" style={{ borderTop: `${tone.width}px solid ${tone.drawn ? tone.stroke : "transparent"}` }} />;
}

/** The graph's sentence, for its accessible name and the tests: "You're 2nd with 4, 1 behind Jordan." */
export function raceSentence(race: Race, unit: string): string {
  const ends = race.lines.map((l) => ({ l, t: l.totals.at(-1) ?? 0 })).sort((a, b) => b.t - a.t);
  const you = ends.find((e) => e.l.you) ?? null;
  const top = ends[0]?.t ?? 0;
  const head = `${unit} after each of ${race.steps.length} ${race.steps.length === 1 ? "step" : "steps"}.`;
  if (ends.length > 1 && ends.every((e) => e.t === top)) return `${head} Everyone's level on ${num(top)}.`;
  if (!you) {
    const next = ends.find((e) => e.t < top);
    return `${head} ${ends[0].l.name} leads with ${num(top)}${next ? `, ${num(top - next.t)} ahead of ${next.l.name}` : ""}.`;
  }
  const place = 1 + ends.filter((e) => e.t > you.t).length;
  const level = ends.filter((e) => e !== you && e.t === you.t);
  const above = nextUp(ends.map((e) => ({ ...e, place: 1 + ends.filter((o) => o.t > e.t).length })), you.t, (e) => e.t, (e) => e.l.name);
  const below = ends.find((e) => e.t < you.t) ?? null;
  const ord = ["", "1st", "2nd", "3rd"][place] ?? `${place}th`;
  if (place === 1 && !level.length) return `${head} You lead with ${num(you.t)}${below ? `, ${num(you.t - below.t)} ahead of ${below.l.name}` : ""}.`;
  const tied = level.length ? `tied ${ord} with ${level.length === 1 ? level[0].l.name : `${level.length} others`} on ${num(you.t)}` : `${ord} with ${num(you.t)}`;
  return `${head} You're ${tied}${above ? `, ${num(above.by)} behind ${above.who}` : ""}.`;
}

export function RaceChart({ race, caption, unit, top, floor: lo = 0, xLabels, lit, onLit, aside = null, height: PLOT_H = PLOT, paint, money = false, finish = null, span, drawn: had = 0, at = null, onAt }: {
  race: Race;
  /** Names the measure ("Right picks, game by game"): the graph's only y label. */
  caption: string;
  /** For the sentence ("Right picks"). */
  unit: string;
  /** The y top (a Pick'em's finals seen: the top line is every pick right); else the highest total. */
  top?: number;
  /** The y bottom (lane 2: a bank's race starts at its bank, so 500 to 660 doesn't sit in the top of an empty plot); else 0. Its
   *  number is written on the floor's line. */
  floor?: number;
  /** A label under some steps (index 1..n; the start is 0), null elsewhere: words (11 px caps), or any node (a game's logos). */
  xLabels: (ReactNode | null)[];
  lit: string | null;
  /** Left out, the graph is a picture: nothing on it takes a tap (the reveal's slides, whose tap goes on). */
  onLit?: (id: string | null) => void;
  /** A control on the caption's line, at its right (a season's Wins | Points). */
  aside?: ReactNode;
  /** The plot's height (120): the reveal's end slide gives it the screen it has. */
  height?: number;
  /** Some lines in a colour of the caller's, by person (the end slide's: the winner's, and whoever its line is about); yours stays white. */
  paint?: Record<string, string>;
  /** Totals are dollars (a market's worth). */
  money?: boolean;
  /** The top is a finish to reach (a race's target): its line in the ink, said by this word. */
  finish?: string | null;
  /** Steps the plot is wide, where the lines haven't got that far yet (a card's picture playing a season); else as many as there are. */
  span?: number;
  /** Already drawn through this step: only what follows draws itself (tonight's leg after a reveal); at the last, nothing does. */
  drawn?: number;
  /** The step picked (1 to n; null: now), and what picks one: the plot is a slider (a tap, a drag, the arrow keys). */
  at?: number | null;
  onAt?: (step: number | null) => void;
}) {
  const look = useLookOrNull();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(358);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = race.steps.length;
  const big = Math.max(0, ...race.lines.flatMap((l) => l.totals));
  // Totals past 1,000 end whole (the check: "1,353.3" ran off the card); the rows below keep the tenths.
  const num = (v: number) => `${money ? "$" : ""}${big >= 1000 ? Math.round(v).toLocaleString("en-US") : numOf(v)}`;
  // The ends say the picked step's totals (lane 8 part 4's check: the rows went back to Ep 9 and the faces stayed at Ep 12).
  const end = at ?? n;
  const endOf = (l: { totals: number[] }) => l.totals[end] ?? l.totals.at(-1) ?? 0;
  const pairs = race.lines.some((l, i) => race.lines.some((m, j) => j !== i && endOf(m) === endOf(l)));
  // The labels sit LEAD px past the plot, room for a leader's run (a steep one read as the line dropping at its end).
  const gutter = (big >= 100 ? 64 : 56) + (money ? 8 : 0) + (pairs ? 22 : 0) + LEAD;
  const pw = Math.max(120, w - gutter);
  const yTop = Math.max(lo + 1, top ?? big);
  const wide = Math.max(1, span ?? n);
  const x = (i: number) => 2 + (i * (pw - 6)) / wide;
  const y = (v: number) => PAD + (1 - (v - lo) / (yTop - lo)) * (PLOT_H - PAD * 2);
  // The floor, 6 px under 0 (the check: a line along 0 read as the axis); the top's gridline carries the scale's one number.
  const floor = y(lo) + 6;
  const nodes = xLabels.some((s) => s !== null && typeof s !== "string");
  const xH = nodes ? 30 : 16;

  const you = race.lines.find((l) => l.you) ?? null;
  const leaders = leadersOf(race);
  const youLead = !!you && leaders.has(you.id);
  const band = race.lines.length >= BAND_FROM;
  const others = race.lines.filter((l) => !l.you);
  const levelAll = race.lines.length > 1 && race.lines.every((l) => l.totals.every((v, i) => v === race.lines[0].totals[i]));
  // Who gets a line: everyone (the field), or past 8 people yours, the leader (two at most) and the lit.
  const leaderIds = youLead ? new Set<string>() : new Set([...leaders].slice(0, 2));
  const drawn = levelAll ? [] : band ? others.filter((l) => leaderIds.has(l.id) || l.id === lit) : others;
  const toneOf = raceTone(race, lit, (id) => look?.colour(id));
  const tone = (id: string) => paint?.[id] ?? toneOf(id).stroke;
  const order = [...drawn].sort((a, b) => Number(!!paint?.[a.id]) - Number(!!paint?.[b.id]) || Number(a.id === lit) - Number(b.id === lit) || Number(leaderIds.has(a.id)) - Number(leaderIds.has(b.id)));
  // Lines level at a point are spread 3.5 px apart there (the main session's note: two people tied all the way read as one line under
  // two faces), yours kept exact, so two who took one path show as two lines; the start, where everyone is 0, stays one point.
  const onPlot = [...(you ? [you] : []), ...drawn];
  const SPREAD = [0, 3.5, -3.5, 7, -7];
  const INWARD = [0, 3.5, 7, 10.5, 14];
  const nudge = (id: string, i: number) => {
    if (i === 0) return 0;
    const v = onPlot.find((l) => l.id === id)?.totals[i];
    const level = onPlot.filter((l) => l.totals[i] === v);
    if (level.length < 2) return 0;
    const k = level.findIndex((l) => l.id === id);
    // At 0 the others go up (y down in px), at the top down: a tie never leaves the plot (the check: Jordan dipped below 0).
    return v === lo ? -INWARD[k % INWARD.length] : v === yTop ? INWARD[k % INWARD.length] : SPREAD[k % SPREAD.length];
  };
  const path = (l: { id: string; totals: number[] }) => l.totals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${(y(v) + nudge(l.id, i)).toFixed(1)}`).join("");

  // How much of a line is there already: its legs through `had`, by their length on the plot.
  const drawnBy = (l: { id: string; totals: number[] }) => {
    if (!had) return {};
    const leg = (i: number) => Math.hypot(x(i) - x(i - 1), y(l.totals[i]) + nudge(l.id, i) - y(l.totals[i - 1]) - nudge(l.id, i - 1));
    const legs = l.totals.slice(1).map((_, i) => leg(i + 1));
    const all = legs.reduce((a, b) => a + b, 0);
    return { "--race-had": all ? 1 - legs.slice(0, had).reduce((a, b) => a + b, 0) / all : 0 } as React.CSSProperties;
  };
  // The next leg is a new line to draw.
  const leg = had ? `-${n}` : "";

  // End labels: one a total (ties share), pushed apart; past the room, the least needed go (yours, the leader, the lit kept first).
  const labelled = levelAll ? race.lines : band ? race.lines.filter((l) => l.you || leaderIds.has(l.id) || l.id === lit || leaders.has(l.id)) : race.lines;
  const groups = new Map<number, typeof race.lines>();
  for (const l of labelled) groups.set(endOf(l), [...(groups.get(endOf(l)) ?? []), l]);
  const room = Math.floor((PLOT_H - PAD * 2) / PITCH) + 1;
  const mine = you ? endOf(you) : 0;
  const rank = ([t, ls]: [number, typeof race.lines]) => (ls.some((l) => l.you) ? 0 : ls.some((l) => leaders.has(l.id)) ? 1 : ls.some((l) => l.id === lit) ? 2 : 3 + Math.abs(t - mine) / (yTop || 1));
  const kept = [...groups.entries()].sort((a, b) => rank(a) - rank(b)).slice(0, room);
  const ys = spreadLabels(kept.map(([t]) => y(t)), PITCH, PAD, PLOT_H - PAD);

  // The band: each step's lowest to highest of everyone but you.
  const bandPath = band && n > 0
    ? (() => {
        const low = race.steps.map((_, i) => Math.min(...others.map((l) => l.totals[i + 1])));
        const hi = race.steps.map((_, i) => Math.max(...others.map((l) => l.totals[i + 1])));
        const start = others[0]?.totals[0] ?? 0;
        const pts = [[0, start] as [number, number], ...hi.map((v, i) => [i + 1, v] as [number, number])];
        const back = [...low.map((v, i) => [i + 1, v] as [number, number])].reverse().concat([[0, start]]);
        return [...pts, ...back].map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("") + "Z";
      })()
    : null;

  const sentence = raceSentence(race, unit) + (lit ? ` Showing ${race.lines.find((l) => l.id === lit)?.name ?? ""}'s line: ${num(race.lines.find((l) => l.id === lit)?.totals.at(-1) ?? 0)}.` : "");
  return (
    <figure data-race className="mt-3">
      {/* First draw: the lines left to right in 400 ms, yours 120 ms after; reduced motion, just there. */}
      <style>{`.race-draw{stroke-dasharray:1;stroke-dashoffset:var(--race-had,1);animation:race-draw 400ms ease-out forwards}.race-draw-late{animation-delay:120ms}@keyframes race-draw{to{stroke-dashoffset:0}}@media (prefers-reduced-motion:reduce){.race-draw{animation:none;stroke-dashoffset:0}}`}</style>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
        <figcaption className="type-label text-muted-foreground">
          {caption}
          {levelAll && " · everyone level"}
        </figcaption>
        {aside}
      </div>
      <div ref={box} className="relative" style={{ height: PLOT_H + xH }}>
        <svg role="img" aria-label={sentence} width={pw} height={PLOT_H} className="absolute left-0 top-0 overflow-visible" onClick={onLit ? () => lit && onLit(null) : undefined}>
          <line x1={0} x2={pw} y1={floor} y2={floor} stroke="var(--border)" strokeWidth={1} />
          <line x1={0} x2={pw} y1={y(yTop)} y2={y(yTop)} stroke={finish ? "var(--foreground)" : "var(--border)"} strokeWidth={finish ? 2 : 1} />
          {/* The scale's one number, unless the leader's label already says it (the main session's note: "1,231" twice). */}
          {!(top == null && kept.some(([t]) => t === yTop)) && (
            <text x={0} y={y(yTop) - 3} className="type-num fill-muted-foreground" fontSize={11}>
              {num(yTop)}
              {finish ? ` ${finish}` : ""}
            </text>
          )}
          {at != null && at < n && <line data-race-at={at} x1={x(at)} x2={x(at)} y1={y(yTop)} y2={floor} stroke="var(--foreground)" strokeWidth={1.5} />}
          {lo !== 0 && (
            // Over its line, as the top's number sits over its gridline: under it, it shared the steps' row and met the first step's
            // label on a long season (x(1) about 19 px at 17 steps; the main session's note, part 17).
            <text x={0} y={floor - 3} className="type-num fill-muted-foreground" fontSize={11}>
              {num(lo)}
            </text>
          )}
          {bandPath && <path d={bandPath} fill="var(--muted-foreground)" fillOpacity={0.1} />}
          {order.map((l) => (
            <g key={l.id} data-race-line={l.id} data-race-tone={l.id === lit ? "lit" : leaderIds.has(l.id) ? "leader" : "field"}>
              {l.id === lit && <path d={path(l)} fill="none" stroke={GROUND} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
              <path d={path(l)} fill="none" stroke={tone(l.id)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pathLength={1} key={`d${leg}`} style={drawnBy(l)} className="race-draw transition-[stroke] duration-150 motion-reduce:transition-none" />
              <circle cx={x(end)} cy={y(endOf(l)) + nudge(l.id, end)} r={2} fill={tone(l.id)} />
            </g>
          ))}
          {/* A label pushed off its line's end is tied back to it: a 1 px leader in the line's own tone from the end point to the label
              (lane 1's cold read: at 60 and 62 the nudged labels couldn't be told apart). */}
          {kept.map(([t, ls], k) => {
            if (end !== n || n < wide || Math.abs(ys[k] - y(t)) <= 3) return null;
            const isYou = ls.some((l) => l.you);
            const first = ls.find((l) => l.id === lit) ?? ls[0];
            const ink = isYou ? "var(--race-you)" : drawn.some((l) => l.id === first.id) ? tone(first.id) : FIELD;
            // An elbow: flat out of the end point, down the gutter, then into the label (part 4's check: a straight run read as a crash).
            return <path key={`lead-${t}`} data-race-leader d={`M${(x(n) + 4).toFixed(1)},${y(t).toFixed(1)}H${(pw + LEAD / 2).toFixed(1)}V${ys[k].toFixed(1)}H${(pw + LEAD + 2).toFixed(1)}`} fill="none" stroke={ink} strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />;
          })}
          {you && (
            <g data-race-line="you">
              <path d={path(you)} fill="none" stroke={GROUND} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
              <path d={path(you)} fill="none" stroke="var(--race-you)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" pathLength={1} key={`d${leg}`} style={drawnBy(you)} className={`race-draw ${had ? "" : "race-draw-late"}`} />
              <circle cx={x(end)} cy={y(mine)} r={2.5} fill="var(--race-you)" />
            </g>
          )}
        </svg>
        {onAt && n > 1 && (
          <input
            type="range"
            min={1}
            max={n}
            step={1}
            value={at ?? n}
            aria-label={`${caption}: pick a step to see the standings then`}
            aria-valuetext={race.steps[(at ?? n) - 1]}
            onChange={(e) => onAt(Number(e.target.value) >= n ? null : Number(e.target.value))}
            className="absolute left-0 top-0 m-0 cursor-pointer touch-pan-y appearance-none bg-transparent opacity-0"
            style={{ width: pw, height: PLOT_H }}
          />
        )}
        {/* The ends: a face (stacked where totals tie) and the total, by its line, a leader line where it was moved. */}
        {kept.map(([t, ls], k) => {
          const faces = [...ls].sort((a, b) => Number(b.you) - Number(a.you) || Number(b.id === lit) - Number(a.id === lit));
          const isYou = ls.some((l) => l.you);
          const isLit = ls.some((l) => l.id === lit);
          // Playing a season, each end glides to its next place; else it's just there.
          const place = span ? { left: pw + LEAD + 4, top: 0, transform: `translateY(${ys[k] - 11}px)` } : { left: pw + LEAD + 4, top: ys[k] - 11 };
          const end = (
            <>
              <span className="flex items-center">
                {faces.slice(0, 3).map((l, i) => (
                  <span key={l.id} className={`rounded-[3px] ${i ? (faces.length === 2 ? "ml-0.5" : "-ml-[10px]") : ""} ${l.you ? "outline-[1.5px] outline-offset-1 outline-[var(--race-you)]" : ""}`} style={{ zIndex: 3 - i, ...(l.id === lit ? { outline: `1.5px solid ${look?.colour(l.id) ?? LEADER}`, outlineOffset: 1 } : {}) }}>
                    <Avatar id={l.id} name={l.name} size={20} />
                  </span>
                ))}
                {faces.length > 3 && <span className="ml-0.5 text-badge font-semibold text-muted-foreground">+{faces.length - 3}</span>}
              </span>
              <b className={`type-num leading-none ${isYou ? "text-[17px] text-[var(--race-you)]" : isLit ? "text-row text-foreground" : "text-row text-muted-foreground"}`}>{num(t)}</b>
            </>
          );
          if (!onLit)
            return (
              <span key={span ? faces[0].id : t} aria-hidden data-race-end={isYou ? "you" : ls.map((l) => l.id).join(",")} className={`absolute flex h-[22px] items-center gap-1 ${span ? "transition-transform duration-[280ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none" : ""}`} style={place}>
                {end}
              </span>
            );
          return (
            <button
              key={t}
              type="button"
              data-race-end={isYou ? "you" : ls.map((l) => l.id).join(",")}
              onClick={() => (isYou ? onLit(null) : onLit(faces[0].id === lit ? null : faces[0].id))}
              aria-label={`${ls.map((l) => l.name).join(", ")}: ${num(t)}`}
              aria-pressed={isYou ? undefined : isLit}
              className="nd-press absolute flex h-[22px] items-center gap-1 rounded-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--race-you)]"
              style={place}
            >
              {end}
            </button>
          );
        })}
        {/* The steps' labels: a few, 11 px caps, the ones the caller named. */}
        {xLabels.map((s, i) =>
          // The one before the last goes where the two would touch (320 px).
          s === null || (typeof s === "string" && i + 1 < n && typeof xLabels[n - 1] === "string" && x(n) - 40 - x(i + 1) < 22) ? null : typeof s === "string" ? (
            <span key={i} aria-hidden className="absolute text-[12px] font-semibold text-muted-foreground" style={{ top: PLOT_H + 2, left: x(i + 1), transform: i + 1 === n ? "translateX(-100%)" : "translateX(-50%)" }}>
              {s}
            </span>
          ) : (
            <span key={i} aria-hidden className="absolute" style={{ top: PLOT_H + 2, left: x(i + 1), transform: "translateX(-50%)" }}>
              {s}
            </span>
          )
        )}
      </div>
    </figure>
  );
}
