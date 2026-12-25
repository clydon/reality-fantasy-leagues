"use client";

// Advanced (the user, 2026-12-25: "Everything the engine can control. That might mean having a collapsible "advanced" section", then "i like them compact as they are, but if you tap it could expand to a
// control"): one closed line at the foot of a game's settings; open, every thing the game can have that isn't in its block, a compact row each. A row opens its control under itself, one at a time; on or
// off is a switch on the row. What isn't as it came is white, and the closed line says how many. Each of these lives here and nowhere else. In the lab they're kept here, not in the game.
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Minus, Plus, SlidersHorizontal, Undo2 } from "lucide-react";
import type { Season, Spec } from "./board";
import { Num } from "./kit";
import { LIT, Toggle } from "./levers";
import { Ask, Said, whyRow } from "./why";

/* eslint-disable @typescript-eslint/no-explicit-any -- a spec is read loosely here, as the catalogue does */
/** The kinds of control a row can open: each a value, and how it's said on the row. */
type Ctl =
  | { k: "switch"; v: boolean }
  | { k: "choice"; of: string[]; v: number }
  | { k: "count"; v: number; min: number; max: number; none?: string; each?: string }
  | { k: "some"; of: string[]; v: number[]; all: string }
  | { k: "parts"; v: number[]; from: number; total: number; part: string; many?: boolean; none?: string }
  | { k: "places"; of: string[]; v: number[]; none?: string; what: string };
interface Row {
  id: string;
  name: string;
  c: Ctl;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How it's set, in a word or three. */
export function said(c: Ctl): string {
  switch (c.k) {
    case "switch":
      return c.v ? "On" : "Off";
    case "choice":
      return c.of[c.v];
    case "count":
      return c.v === 0 && c.none ? c.none : `${c.v}${c.each ? ` ${c.each}` : ""}`;
    case "some":
      return !c.v.length ? "None" : c.v.length === c.of.length ? c.all : c.v.length === 1 ? c.of[c.v[0]] : `${c.v.length} of ${c.of.length}`;
    case "parts":
      return !c.v.length ? (c.none ?? "None") : c.v.length === 1 ? (c.v[0] === c.total ? (c.part === "episode" ? "The finale" : "The last one") : `${cap(c.part)} ${c.v[0]}`) : `${cap(c.part)}s ${c.v.join(", ")}`;
    case "places": {
      const on = c.of.map((n, i) => [n, c.v[i]] as const).filter(([, n]) => n > 0);
      return !on.length ? (c.none ?? "None") : on.length > 2 ? `${on.reduce((t, [, n]) => t + n, 0)} ${c.what}` : on.map(([n, k]) => (k > 1 ? `${k} ${n.toLowerCase()}` : `1 ${n.toLowerCase().replace(/men$/, "man").replace(/s$/, "")}`)).join(", ");
    }
  }
}

/** Settled once people have picked: said, and nothing to open. */
const FIXED = ["pool", "must", "lineup", "day", "clock", "starts"];
/** What this game has beyond its block, by the part it belongs to: only what it can have. (What each thing's worth, and which of them count, is the Scoring page's.) */
export function advancedOf(s: Spec, se: Season, sport = false): { name: string; rows: Row[] }[] {
  const draft = s.get?.by === "draft";
  const pick = s.get?.by === "pick";
  const moments = s.score?.by === "moments";
  const stats = s.score?.by === "stats";
  const r = s.rank ?? {};
  const [part, total, next] = [se.part, se.total, Math.max(1, se.next)];
  const every = (of: string[]) => of.map((_, i) => i);
  const out: { name: string; rows: Row[] }[] = [];
  const add = (name: string, rows: ([string, string, Ctl] | false | null | undefined)[]) => {
    const on = (rows.filter(Boolean) as [string, string, Ctl][]).map(([id, n, c]) => ({ id, name: n, c }));
    if (on.length) out.push({ name, rows: on });
  };
  if (!s.stages) {
    if (draft)
      add("Your team", [
        sport
          ? ["pool", "Who you can pick", { k: "some", of: ["QB", "RB", "WR", "TE", "K", "DEF"], v: every(["", "", "", "", "", ""]), all: "Every position" }]
          : ["pool", "Who you can pick", { k: "some", of: ["Women", "Men", "New players", "Returning"], v: [0, 1, 2, 3], all: "Everybody" }],
        sport && s.get.each > 6 ? ["lineup", "Lineup", { k: "places", of: ["QB", "RB", "WR", "TE", "Flex", "K", "DEF"], v: [1, 2, 2, 1, 1, 1, 1], what: "places" }] : !sport && ["must", "Has to have", { k: "places", of: ["Women", "Men"], v: [0, 0], none: "Anybody", what: "of them" }],
        s.get.order !== "draw" && ["day", "Draft day", { k: "choice", of: ["When you’re ready", "Tonight, 8 PM", "Pick a day"], v: 0 }],
        s.get.order === "snake" && ["clock", "Time to pick", { k: "choice", of: ["No limit", "1 minute", "1 hour", "8 hours"], v: 0 }],
        sport && s.get.each > 6 && ["ir", "Injured list", { k: "count", v: 2, min: 0, max: 4, none: "None" }],
      ]);
    if (pick)
      add("Your pick", [
        ["pool", "Who you can pick", { k: "some", of: ["Women", "Men", "New players", "Returning"], v: [0, 1, 2, 3], all: "Everybody" }],
        ["miss", "A missed pick", { k: "choice", of: ["Costs a life", "Costs nothing", "Best one left"], v: 0 }],
      ]);
    if (moments || stats)
      add("Points", [
        ["double", "Counts double", { k: "parts", v: ((s.score?.times ?? []) as any[]).some((t) => t.finale) ? [total] : [], from: next, total, part, many: true, none: "Nothing" }],
        stats && ["bonus", "Bonuses", { k: "some", of: ["100 rushing yards", "100 receiving yards", "300 passing yards", "A 40-yard score"], v: [], all: "All four" }],
      ]);
    if (s.ask?.length)
      add("Questions", [
        ["every", "Asked", { k: "choice", of: [`Every ${part}`, `Every other ${part}`, "Once"], v: 0 }],
        ["rare", "Fewer right, more points", { k: "switch", v: false }],
        ["hide", "Answers stay hidden", { k: "switch", v: true }],
      ]);
    if (r.by === "matchups")
      add("Head to head", [
        ["playoffs", "Playoffs start", { k: "parts", v: [Math.max(next, total - 1)], from: next, total, part }],
        ["odd", "Odd one out", { k: "choice", of: ["Plays the middle score", "Sits out"], v: 0 }],
        ["again", "Who plays whom", { k: "choice", of: ["Everybody in turn", "At random"], v: 0 }],
      ]);
    if (r.cut) add("Knockouts", [["first", "First one", { k: "parts", v: [next], from: next, total, part }], ["many", "How many", { k: "count", v: 1, min: 1, max: 3, each: `each ${part}` }], ["theirs", "Their people", { k: "choice", of: ["Up for grabs", "Gone too"], v: 0 }]]);
    if (draft)
      add("Somebody’s out", [
        ["swaps", `Swaps each ${part}`, { k: "count", v: sport ? 7 : 0, min: 0, max: 7, none: "None" }],
        ["who", "Who chooses first", { k: "choice", of: ["Whoever’s last", "In turns", "First to tap"], v: 0 }],
        ["forget", "If you forget", { k: "choice", of: ["Best one left", "Nobody"], v: 0 }],
      ]);
  }
  add("When", [
    ["starts", "Starts", { k: "parts", v: [next], from: next, total, part }],
    ["late", "If you’re late", { k: "choice", of: ["Too late", "2 hours’ grace", "A day’s grace"], v: 1 }],
    ["hidden", sport ? "Lineups stay hidden" : "Picks stay hidden", { k: "switch", v: true }],
  ]);
  return out;
}

// ---------- what a row opens ----------

const chip = (on: boolean) => `nd-press flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-[3px] px-2 text-center text-body-small font-bold leading-tight ${on ? LIT : "bg-foreground/[.07]"}`;
const Bump = ({ up, off, onClick, what, small = false }: { up: boolean; off: boolean; onClick: () => void; what: string; small?: boolean }) => (
  <button type="button" disabled={off} onClick={onClick} aria-label={`${up ? "More" : "Fewer"}: ${what}`} data-step={up ? 1 : -1} className={`nd-press grid flex-none place-items-center rounded-[3px] bg-foreground/[.1] disabled:opacity-25 ${small ? "size-10" : "size-11"}`}>
    {up ? <Plus className="size-5" strokeWidth={2.75} aria-hidden /> : <Minus className="size-5" strokeWidth={2.75} aria-hidden />}
  </button>
);
function Control({ name, c, set }: { name: string; c: Ctl; set: (c: Ctl) => void }): ReactNode {
  switch (c.k) {
    case "choice": {
      const long = c.of.some((o) => o.length > 13);
      return (
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${long ? (c.of.length === 3 ? 1 : 2) : Math.min(c.of.length, 4)}, minmax(0, 1fr))` }}>
          {c.of.map((o, i) => <button key={o} type="button" aria-pressed={i === c.v} onClick={() => set({ ...c, v: i })} className={chip(i === c.v)}>{o}</button>)}
        </div>
      );
    }
    case "count":
      return (
        <div className="flex items-center justify-center gap-4">
          <Bump up={false} off={c.v <= c.min} what={name} onClick={() => set({ ...c, v: c.v - 1 })} />
          <Num key={c.v} size={34} className="board-in w-12 text-center">{c.v}</Num>
          <Bump up off={c.v >= c.max} what={name} onClick={() => set({ ...c, v: c.v + 1 })} />
        </div>
      );
    case "some":
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {c.of.map((o, i) => {
            const on = c.v.includes(i);
            return (
              <button key={o} type="button" aria-pressed={on} onClick={() => set({ ...c, v: on ? c.v.filter((x) => x !== i) : [...c.v, i].sort((a, b) => a - b) })} className={`nd-press flex min-h-11 min-w-0 items-center gap-2 rounded-[3px] px-2.5 text-left text-body-small font-bold leading-tight ${on ? "bg-foreground/[.12]" : "bg-foreground/[.05] text-muted-foreground"}`}>
                <span className={`grid size-5 flex-none place-items-center rounded-[3px] ${on ? "bg-good text-good-foreground" : "bg-foreground/[.12]"}`}>{on && <Check className="size-3.5" strokeWidth={3.5} aria-hidden />}</span>
                {o}
              </button>
            );
          })}
        </div>
      );
    case "parts":
      return (
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: c.total }, (_, i) => i + 1).map((n) => {
            const on = c.v.includes(n);
            return (
              <button key={n} type="button" disabled={n < c.from} aria-pressed={on} aria-label={`${cap(c.part)} ${n}`} onClick={() => set({ ...c, v: c.many ? (on ? c.v.filter((x) => x !== n) : [...c.v, n].sort((a, b) => a - b)) : [n] })} className={`nd-press grid h-11 place-items-center rounded-[3px] disabled:opacity-25 ${on ? LIT : "bg-foreground/[.07]"}`}>
                <Num size={19}>{n}</Num>
              </button>
            );
          })}
        </div>
      );
    case "places":
      return (
        <div className="overflow-hidden rounded-[3px] bg-foreground/[.05]">
          {c.of.map((o, i) => (
            <div key={o} className="flex min-h-12 items-center gap-2 border-t border-border px-2.5 py-1 first:border-t-0">
              <b className="flex-1 text-body-small font-bold">{o}</b>
              <Bump small up={false} off={c.v[i] <= 0} what={o} onClick={() => set({ ...c, v: c.v.map((n, x) => (x === i ? n - 1 : n)) })} />
              <Num size={22} className="w-7 text-center">{c.v[i]}</Num>
              <Bump small up off={c.v[i] >= 5} what={o} onClick={() => set({ ...c, v: c.v.map((n, x) => (x === i ? n + 1 : n)) })} />
            </div>
          ))}
        </div>
      );
    default:
      return null;
  }
}

export function Advanced({ s, se, sport = false, start = false, one = null, changed = {}, going = false, asked = false }: { /** The open row's question mark has been tapped. */ asked?: boolean; /** People have picked already: what that settles is only said. */ going?: boolean; s: Spec; se: Season; sport?: boolean; /** Open from the first, and which row's control stands open. */ start?: boolean; one?: string | null; /** What's been set already. */ changed?: Record<string, Ctl> }) {
  const [open, setOpen] = useState(start);
  const [at, setAt] = useState<string | null>(one);
  // The question mark's open for the row that is; another row starts without it.
  const [why, setWhy] = useState(asked);
  const go = (id: string | null) => (setAt(id), setWhy(false));
  const [mine, setMine] = useState<Record<string, Ctl>>(changed);
  const groups = advancedOf(s, se, sport);
  const rows = groups.flatMap((g) => g.rows);
  const now = (r: Row) => mine[r.id] ?? r.c;
  const off = (r: Row) => JSON.stringify(now(r)) !== JSON.stringify(r.c);
  const n = rows.filter(off).length;
  return (
    <section className="mt-6" data-advanced={open ? "open" : "shut"}>
      <button type="button" data-advanced-line aria-expanded={open} onClick={() => setOpen(!open)} className={`nd-press flex h-14 w-full items-center gap-3 bg-card px-3.5 text-left ${open ? "rounded-t-[4px]" : "rounded-[4px]"}`}>
        <SlidersHorizontal className="size-5 flex-none" strokeWidth={2.5} aria-hidden />
        <b className="flex-1 text-row font-bold">Advanced</b>
        {n > 0 ? <b data-changed className="text-row font-bold">{n} changed</b> : <Num size={20} className="text-muted-foreground">{rows.length}</Num>}
        <ChevronDown className={`-mr-0.5 size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.5} aria-hidden />
      </button>
      {open && (
        <div className="board-in flex flex-col gap-px overflow-hidden rounded-b-[4px] bg-border pt-px">
          {groups.map((g) => (
            <div key={g.name} className="bg-card pb-1.5 pt-3">
              <h3 className="type-label px-3.5 pb-1.5 text-muted-foreground">{g.name}</h3>
              {g.rows.map((r) => {
                const c = now(r);
                const up = at === r.id;
                const set = (x: Ctl) => setMine({ ...mine, [r.id]: x });
                if (going && FIXED.includes(r.id))
                  return (
                    <div key={r.id} data-row={r.id} data-settled className="flex min-h-11 items-center gap-3 px-3.5 py-1.5 text-muted-foreground">
                      <b className="flex-1 text-row font-semibold leading-tight">{r.name}</b>
                      <span className="max-w-[54%] text-right text-row font-semibold leading-tight">{said(c)}</span>
                    </div>
                  );
                // On or off has nothing to open but what it means.
                if (c.k === "switch")
                  return (
                    <div key={r.id} data-row={r.id} className={up ? "bg-foreground/[.06] shadow-[inset_0_2px_0_#fff]" : ""}>
                      <div className="flex min-h-11 items-center gap-3 px-3.5 py-1">
                        <button type="button" data-name aria-expanded={up} onClick={() => go(up ? null : r.id)} className="nd-press min-h-9 flex-1 text-left text-row font-semibold leading-tight">{r.name}</button>
                        <span className="origin-right scale-[.86]"><Toggle on={c.v} name={r.name} onClick={() => set({ ...c, v: !c.v })} /></span>
                      </div>
                      {up && <Said className="px-3.5 pb-3">{whyRow(r.id, null)}</Said>}
                    </div>
                  );
                return (
                  <div key={r.id} data-row={r.id} className={up ? "bg-foreground/[.06] shadow-[inset_0_2px_0_#fff]" : ""}>
                    <div className="relative">
                    <button type="button" aria-expanded={up} onClick={() => go(up ? null : r.id)} className="nd-press flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left">
                      <span className="flex min-w-0 flex-1 items-center gap-1 text-row font-semibold leading-tight">{r.name}{up && <span aria-hidden className="w-9 flex-none" />}</span>
                      <span data-value className={`max-w-[54%] text-right text-row leading-tight ${off(r) ? "font-bold" : "font-semibold text-muted-foreground"}`}>{said(c)}</span>
                      <ChevronDown className={`-ml-1.5 size-4 flex-none text-muted-foreground transition-transform ${up ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden />
                    </button>
                    {up && whyRow(r.id, 0) && <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center"><span aria-hidden className="invisible text-row font-semibold leading-tight">{r.name}</span><span className="pointer-events-auto"><Ask about={r.name} on={why} onClick={() => setWhy(!why)} /></span></span>}
                    </div>
                    {up && (
                      <div className="board-in px-3.5 pb-3.5 pt-0.5">
                        {why && <Said className="pb-3">{whyRow(r.id, c.k === "choice" ? c.v : null)}</Said>}
                        <Control name={r.name} c={c} set={set} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {n > 0 && (
            <button type="button" data-reset onClick={() => (setMine({}), go(null))} className="nd-press flex min-h-12 items-center justify-center gap-2 bg-card text-row font-bold text-muted-foreground">
              <Undo2 className="size-4" strokeWidth={2.75} aria-hidden />Reset to default
            </button>
          )}
        </div>
      )}
    </section>
  );
}
