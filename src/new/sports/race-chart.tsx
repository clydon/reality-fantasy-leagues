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
import { leadersOf, spreadLabels, type Race } from "@/lib/sports/race";
import { Avatar } from "../ui/bars";
import { useLookOrNull } from "../show/people-look";

const PLOT_H = 120;
const PAD = 8;
const PITCH = 22;
// The ground it sits on: the page by default, a card when it sits in one (--race-ground), so the field mixes into what is behind it.
const GROUND = "var(--race-ground, var(--background))";
const FIELD = `color-mix(in oklab, var(--muted-foreground) 32%, ${GROUND})`;
const FIELD_DIM = `color-mix(in oklab, var(--muted-foreground) 20%, ${GROUND})`;
const LEADER = "var(--edge)";
const BAND_FROM = 9;

const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

/** Each line's stroke as the graph draws it: yours white, the lit in their colour, the leader a step up from the field (no second
 *  step when you lead), the field dimmer while one is lit; past 8 people a field line isn't drawn (it's the band). */
export function raceTone(race: Race, lit: string | null, colour: (id: string) => string | undefined) {
  const you = race.lines.find((l) => l.you) ?? null;
  const leaders = leadersOf(race);
  const youLead = !!you && leaders.has(you.id);
  const leaderIds = youLead ? new Set<string>() : new Set([...leaders].slice(0, 2));
  const band = race.lines.length >= BAND_FROM;
  return (id: string): { stroke: string; width: number; drawn: boolean } => {
    if (you && id === you.id) return { stroke: "#fff", width: 2.5, drawn: true };
    if (id === lit) return { stroke: colour(id) ?? LEADER, width: 2, drawn: true };
    if (leaderIds.has(id)) return { stroke: lit ? FIELD_DIM : LEADER, width: 2, drawn: true };
    return { stroke: lit ? FIELD_DIM : FIELD, width: 2, drawn: !band };
  };
}

/** A row's 20 px piece of its person's line (the main session, part 2's check: rows didn't say they light a line). */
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
  const above = ends.filter((e) => e.t > you.t).at(-1) ?? null;
  const below = ends.find((e) => e.t < you.t) ?? null;
  const ord = ["", "1st", "2nd", "3rd"][place] ?? `${place}th`;
  if (place === 1 && !level.length) return `${head} You lead with ${num(you.t)}${below ? `, ${num(you.t - below.t)} ahead of ${below.l.name}` : ""}.`;
  const tied = level.length ? `tied ${ord} with ${level.length === 1 ? level[0].l.name : `${level.length} others`} on ${num(you.t)}` : `${ord} with ${num(you.t)}`;
  return `${head} You're ${tied}${above ? `, ${num(above.t - you.t)} behind ${above.l.name}` : ""}.`;
}

export function RaceChart({ race, caption, unit, top, floor: lo = 0, xLabels, lit, onLit }: {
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
  onLit: (id: string | null) => void;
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
  const pairs = race.lines.some((l, i) => race.lines.some((m, j) => j !== i && (m.totals.at(-1) ?? 0) === (l.totals.at(-1) ?? 0)));
  const gutter = (big >= 100 ? 64 : 56) + (pairs ? 22 : 0);
  const pw = Math.max(120, w - gutter);
  const yTop = Math.max(lo + 1, top ?? big);
  const x = (i: number) => 2 + (i * (pw - 6)) / Math.max(1, n);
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
  const tone = (id: string) => toneOf(id).stroke;
  const order = [...drawn].sort((a, b) => Number(a.id === lit) - Number(b.id === lit) || Number(leaderIds.has(a.id)) - Number(leaderIds.has(b.id)));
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

  // End labels: one a total (ties share), pushed apart; past the room, the least needed go (yours, the leader, the lit kept first).
  const labelled = levelAll ? race.lines : band ? race.lines.filter((l) => l.you || leaderIds.has(l.id) || l.id === lit || leaders.has(l.id)) : race.lines;
  const groups = new Map<number, typeof race.lines>();
  for (const l of labelled) groups.set(l.totals.at(-1) ?? 0, [...(groups.get(l.totals.at(-1) ?? 0) ?? []), l]);
  const room = Math.floor((PLOT_H - PAD * 2) / PITCH) + 1;
  const mine = you?.totals.at(-1) ?? 0;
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
      <style>{`.race-draw{stroke-dasharray:1;stroke-dashoffset:1;animation:race-draw 400ms ease-out forwards}.race-draw-late{animation-delay:120ms}@keyframes race-draw{to{stroke-dashoffset:0}}@media (prefers-reduced-motion:reduce){.race-draw{animation:none;stroke-dashoffset:0}}`}</style>
      <figcaption className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {caption}
        {levelAll && " · everyone level"}
      </figcaption>
      <div ref={box} className="relative" style={{ height: PLOT_H + xH }}>
        <svg role="img" aria-label={sentence} width={pw} height={PLOT_H} className="absolute left-0 top-0 overflow-visible" onClick={() => lit && onLit(null)}>
          <line x1={0} x2={pw} y1={floor} y2={floor} stroke="var(--border)" strokeWidth={1} />
          <line x1={0} x2={pw} y1={y(yTop)} y2={y(yTop)} stroke="var(--border)" strokeWidth={1} />
          <text x={0} y={y(yTop) - 3} className="type-num fill-muted-foreground" fontSize={11}>
            {num(yTop)}
          </text>
          {lo !== 0 && (
            <text x={0} y={floor + 12} className="type-num fill-muted-foreground" fontSize={11}>
              {num(lo)}
            </text>
          )}
          {bandPath && <path d={bandPath} fill="var(--muted-foreground)" fillOpacity={0.1} />}
          {order.map((l) => (
            <g key={l.id} data-race-line={l.id} data-race-tone={l.id === lit ? "lit" : leaderIds.has(l.id) ? "leader" : "field"}>
              {l.id === lit && <path d={path(l)} fill="none" stroke={GROUND} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
              <path d={path(l)} fill="none" stroke={tone(l.id)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="race-draw transition-[stroke] duration-150 motion-reduce:transition-none" />
              <circle cx={x(n)} cy={y(l.totals.at(-1) ?? 0) + nudge(l.id, n)} r={2} fill={tone(l.id)} />
            </g>
          ))}
          {you && (
            <g data-race-line="you">
              <path d={path(you)} fill="none" stroke={GROUND} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
              <path d={path(you)} fill="none" stroke="#fff" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="race-draw race-draw-late" />
              <circle cx={x(n)} cy={y(mine)} r={2.5} fill="#fff" />
            </g>
          )}
        </svg>
        {/* The ends: a face (stacked where totals tie) and the total, by its line, a leader line where it was moved. */}
        {kept.map(([t, ls], k) => {
          const moved = Math.abs(ys[k] - y(t)) > 3;
          const faces = [...ls].sort((a, b) => Number(b.you) - Number(a.you) || Number(b.id === lit) - Number(a.id === lit));
          const isYou = ls.some((l) => l.you);
          const isLit = ls.some((l) => l.id === lit);
          return (
            <button
              key={t}
              type="button"
              data-race-end={isYou ? "you" : ls.map((l) => l.id).join(",")}
              onClick={() => (isYou ? onLit(null) : onLit(faces[0].id === lit ? null : faces[0].id))}
              aria-label={`${ls.map((l) => l.name).join(", ")}: ${num(t)}`}
              aria-pressed={isYou ? undefined : isLit}
              className="nd-press absolute flex h-[22px] items-center gap-1 rounded-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              style={{ left: pw + 4, top: ys[k] - 11 }}
            >
              {moved && <span aria-hidden className="absolute -left-[5px] top-1/2 h-px w-[5px]" style={{ background: isYou ? "#fff" : FIELD }} />}
              <span className="flex items-center">
                {faces.slice(0, 3).map((l, i) => (
                  <span key={l.id} className={`rounded-[3px] ${i ? (faces.length === 2 ? "ml-0.5" : "-ml-[10px]") : ""} ${l.you ? "outline-[1.5px] outline-offset-1 outline-white" : ""}`} style={{ zIndex: 3 - i, ...(l.id === lit ? { outline: `1.5px solid ${look?.colour(l.id) ?? LEADER}`, outlineOffset: 1 } : {}) }}>
                    <Avatar id={l.id} name={l.name} size={20} />
                  </span>
                ))}
                {faces.length > 3 && <span className="ml-0.5 text-[11px] font-semibold text-muted-foreground">+{faces.length - 3}</span>}
              </span>
              <b className={`type-num leading-none ${isYou ? "text-[17px] text-white" : isLit ? "text-[15px] text-foreground" : "text-[15px] text-muted-foreground"}`}>{num(t)}</b>
            </button>
          );
        })}
        {/* The steps' labels: a few, 11 px caps, the ones the caller named. */}
        {xLabels.map((s, i) =>
          s === null ? null : typeof s === "string" ? (
            <span key={i} aria-hidden className="absolute text-[11px] font-bold uppercase tracking-[0.06em] text-muted-foreground" style={{ top: PLOT_H + 2, left: x(i + 1), transform: i + 1 === n ? "translateX(-100%)" : "translateX(-50%)" }}>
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
