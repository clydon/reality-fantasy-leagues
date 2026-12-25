"use client";

// Advanced (the user, 2026-12-25: "Everything the engine can control. That might mean having a collapsible "advanced" section"): one line at the foot of a game's settings that opens
// into every other thing the game can have, by the part it belongs to, each with how it's set. A row opens that part's own sheet; nothing is set in two places.
import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Mark, type Season, type Spec } from "./board";
import { Num } from "./kit";

/* eslint-disable @typescript-eslint/no-explicit-any -- a spec is read loosely here, as the catalogue does */
type Row = [cell: string, name: string, value: string];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What this game could be set to beyond its block, read off it: only what it can have. */
export function advancedOf(s: Spec, se: Season, sport = false): { name: string; rows: Row[] }[] {
  const draft = s.get?.by === "draft";
  const pick = s.get?.by === "pick";
  const moments = s.score?.by === "moments";
  const stats = s.score?.by === "stats";
  const r = s.rank ?? {};
  const part = cap(se.part);
  const doubles = ((s.score?.times ?? []) as any[]).length;
  const out: { name: string; rows: Row[] }[] = [];
  const add = (name: string, rows: (Row | false | null | undefined)[]) => {
    const on = rows.filter(Boolean) as Row[];
    if (on.length) out.push({ name, rows: on });
  };
  if (!s.stages) {
    if (draft)
      add("Your team", [
        ["team", "Who you can pick", sport ? "Every position" : "Everybody"],
        ["team", sport ? "Lineup" : "Must include", sport ? "QB, 2 WR, 2 RB…" : "Anybody"],
        s.get.order !== "draw" && ["way", "Draft day", "When you’re ready"],
        s.get.order === "snake" && ["way", "Time to pick", "No limit"],
        s.get.own !== "shared" && ["own", "Nobody shares", "All season"],
        sport && ["team", "Injured list", "2"],
      ]);
    if (pick) add("Your pick", [["pick", "Who you can pick", "Everybody"], ["repeat", "Picking one again", "Any time"], ["lives", "A missed pick", "Costs a life"]]);
    if (moments || stats)
      add("Points", [
        ["points", moments ? "Which moments count" : "Which stats count", moments ? "All 28" : "All 25"],
        ["points", "Counts double", doubles ? "The finale" : "Nothing"],
        ["points", "Can go below zero", "Yes"],
        stats && ["points", "Bonuses", "None"],
      ]);
    if (s.ask?.length) add("Questions", [["asks", "Asked", `Every ${se.part}`], ["asks", "Answers", "Hidden till it starts"], ["asks", "Order", "Always the same"]]);
    if (r.by === "matchups") add("Head to head", [["win", "Playoffs start", `${part} ${se.total - 2}`], ["win", "Odd one out", "Plays the middle score"], ["win", "Who plays whom", "Everybody in turn"]]);
    if (r.cut) add("Knockouts", [["win", "First one", `${part} ${se.next}`], ["win", "How many", "1 a week"], ["win", "Their people", "Up for grabs"]]);
    if (draft) add("Somebody’s out", [["out", "Swaps a week", sport ? "No limit" : "None"], ["out", "Who chooses first", "Whoever’s last"], ["out", "If you forget", "The best one left"]]);
  }
  add("When", [["season", "Starts", `${part} ${Math.max(1, se.next)}`], ["season", "Ends", cap(se.end)], ["due", "If you’re late", "Two hours’ grace"], ["due", sport ? "Lineups" : "Picks", "Hidden till it starts"]]);
  return out;
}

export function Advanced({ s, se, sport = false, start = false, onOpen }: { s: Spec; se: Season; sport?: boolean; /** Open from the first. */ start?: boolean; onOpen: (cell: string) => void }) {
  const [open, setOpen] = useState(start);
  const groups = advancedOf(s, se, sport);
  const n = groups.reduce((x, g) => x + g.rows.length, 0);
  return (
    <section className="mt-6" data-advanced={open ? "open" : "shut"}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`nd-press flex h-14 w-full items-center gap-3 bg-card px-3.5 text-left ${open ? "rounded-t-[4px]" : "rounded-[4px]"}`}>
        <SlidersHorizontal className="size-5 flex-none" strokeWidth={2.5} aria-hidden />
        <b className="flex-1 text-row font-bold">Advanced</b>
        <Num size={20} className="text-muted-foreground">{n}</Num>
        <ChevronDown className={`-mr-0.5 size-5 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.5} aria-hidden />
      </button>
      {open && (
        <div className="board-in flex flex-col gap-px overflow-hidden rounded-b-[4px] bg-border pt-px">
          {groups.map((g) => (
            <div key={g.name} className="bg-card pb-1.5 pt-3">
              <h3 className="type-label px-3.5 text-muted-foreground">{g.name}</h3>
              {g.rows.map(([cell, name, value]) => (
                <button key={name} type="button" onClick={() => onOpen(cell)} className="nd-press flex min-h-11 w-full items-center gap-3 px-3.5 py-1.5 text-left">
                  <b className="flex-1 text-row font-semibold leading-tight">{name}</b>
                  <span className="max-w-[52%] text-right text-row font-semibold leading-tight text-muted-foreground">{value}<Mark /></span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
