"use client";

// What else this game could have (docs/design-round/game-board-shape.md): only what this game, this couch and this season can take (`ids`: game-levers.ts extrasOf, or what the server says),
// each drawn; a tap puts it in.
import type { ReactNode } from "react";
import { BookOpen, Plus, Trophy } from "lucide-react";
import { EXTRAS, inWords } from "@/lib/game/game-levers";
import { BusyBits, useAction } from "../../ui/busy";
import { CaptainArt, OutArt, Theirs } from "./block";
import { Cast, Chips, Heart, Num, Person, someOf, Tick, useBoard, type Board } from "./kit";

const BOT = { id: "bot", userId: null, name: "Bot", bot: true as const };
const Bars = ({ hs, lit = -1 }: { hs: number[]; lit?: number }) => <span className="flex items-end gap-1">{hs.map((h, i) => <i key={i} className={`w-3 rounded-[2px] ${i === lit ? "bg-foreground/70" : lit < 0 ? "bg-foreground/40" : "bg-foreground/25"}`} style={{ height: h }} />)}</span>;
/** Each drawn. Whoever's in it is you, somebody still in, or a blank where it would say something of them that isn't so. */
const PICS: Record<string, (b: Board) => ReactNode> = {
  book: () => <span className="grid h-[42px] w-[34px] place-items-center rounded-[3px] bg-[#f4b860] text-[#201303]"><BookOpen className="size-5" strokeWidth={2.5} aria-hidden /></span>,
  captain: () => <CaptainArt times={2} small />,
  times: () => <Bars hs={[14, 14, 14, 30]} lit={3} />,
  bounty: () => <span className="flex items-center gap-2"><Theirs w={32} h={38} who={18} /><Num size={26}>+2</Num></span>,
  traitors: () => <span className="grid size-10 place-items-center rounded-[3px] bg-foreground/[.1]"><Num size={26}>?</Num></span>,
  teams: () => <span className="flex items-center gap-1.5">{[0, 1].map((k) => <span key={k} className="contents">{k > 0 && <Num size={16} className="text-muted-foreground">VS</Num>}<span className="flex gap-0.5"><Person who={null} size={22} /><Person who={null} size={22} /></span></span>)}</span>,
  handicap: () => <span className="flex items-center gap-1.5"><Person who={null} size={30} /><Num size={26}>+2</Num></span>,
  bot: () => <Person who={BOT} size={38} />,
  second: (b) => <span className="flex gap-1"><Cast face={someOf(b, 2)} w={28} h={34} /><Cast face={someOf(b, 5)} w={28} h={34} /></span>,
  reverse: () => <span className="flex w-16 flex-col gap-1">{[0.25, 0.6, 1].map((w) => <i key={w} className="h-[6px] rounded bg-foreground/40" style={{ width: `${w * 100}%` }} />)}</span>,
  only: () => <Num size={28}>+7</Num>,
  standing: () => <span className="flex gap-0.5">{[0, 1].map((i) => <Heart key={i} size={26} />)}</span>,
  bank: () => <Chips size={38} />,
  stake: () => <Num size={32}>±5</Num>,
  double: () => <Num size={32}>×2</Num>,
  pot: () => <Num size={32}>10</Num>,
  jackpot: () => <Num size={30}>10+</Num>,
  beatbot: (b) => <span className="flex items-center gap-1.5"><Person who={b.p.people[0] ?? null} size={26} /><Num size={16} className="text-muted-foreground">VS</Num><Person who={BOT} size={26} /></span>,
  majority: (b) => <span className="flex gap-1">{[0, 1, 2].map((i) => <Person key={i} who={b.p.people[i] ?? null} size={26} />)}</span>,
  early: () => <Bars hs={[34, 26, 18, 10]} />,
  cap: () => <Num size={32}>$100</Num>,
  spread: (b) => <span className="flex gap-1">{[0, 3, 6].map((i) => <Cast key={i} face={someOf(b, i)} w={24} h={32} />)}</span>,
  parlay: () => <span className="flex items-center gap-1.5"><Tick size={20} /><Tick size={20} /><Num size={28}>×3</Num></span>,
  ticket: () => <span className="flex items-center gap-1.5"><Tick size={18} /><Num size={18} className="text-muted-foreground">+</Num><Tick size={18} /><Num size={18} className="text-muted-foreground">+</Num><Tick size={18} /></span>,
  bootcall: () => <span className="flex items-center gap-1.5"><Cast face={null} w={28} h={34} out /><Num size={28}>?</Num></span>,
  finalepicks: () => <span className="flex items-center gap-1.5"><Cast face={null} w={28} h={34} /><Trophy className="size-7" aria-hidden /></span>,
  toptwist: () => <span className="flex items-center gap-1.5"><Person who={null} size={30} /><Num size={26}>×2</Num></span>,
  slots: () => <span className="flex gap-0.5"><Cast face={null} w={24} h={32} /><Cast face={null} w={24} h={32} /></span>,
  joined: () => <span className="flex items-center gap-1.5"><Cast face={null} w={26} h={32} /><Num size={26}>×½</Num></span>,
  waivers: () => <OutArt to="swap" small />,
};
/** What's under one: its name, or what it does, where the name alone wouldn't say. */
const NAMES: Record<string, string> = { ...Object.fromEntries(EXTRAS), captain: "Captain counts twice" };

export function Extras({ ids, onAdd }: { ids: string[]; /** What it answers is waited for (a bot takes its seat); nothing, and it's in as it's tapped. */ onAdd: (id: string) => unknown }) {
  if (!ids.length) return null;
  return (
    <section data-extras className="mt-6">
      <h2 className="type-section mb-2 flex items-baseline gap-2">
        Extras <Num size={22} className="text-muted-foreground">{ids.length}</Num>
      </h2>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {ids.map((id) => <Extra key={id} id={id} onAdd={onAdd} />)}
      </div>
    </section>
  );
}
function Extra({ id, onAdd }: { id: string; onAdd: (id: string) => unknown }) {
  const board = useBoard();
  const { state, run, id: hold } = useAction();
  return (
    <button type="button" data-extra={id} aria-busy={state === "busy" || undefined} onClick={() => void run(() => onAdd(id))} className="nd-press relative flex h-[104px] w-[112px] flex-none flex-col items-center overflow-hidden rounded-[4px] bg-card px-1.5 pb-2.5 pt-2 text-center">
      <BusyBits state={state} id={hold} />
      <Plus className="absolute right-1.5 top-1.5 size-4 text-muted-foreground" strokeWidth={2.75} aria-hidden />
      <span className="flex min-h-0 flex-1 items-center">{PICS[id]?.(board)}</span>
      <b className="text-detail font-bold leading-tight">{inWords(NAMES[id] ?? id, board.words)}</b>
    </button>
  );
}
