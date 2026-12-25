"use client";

// What else this game could have: the catalogue's own, only what this game, this couch and this season can take, each drawn; a tap puts it in (docs/design-round/game-board-shape.md).
import type { ReactNode } from "react";
import { Crosshair, Plus } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { Chips, type Spec } from "./board";
import { Heart, Num, Pick, You, type Who } from "./kit";

const PICS: Record<string, [string, () => ReactNode]> = {
  captain: ["Captain", () => <Num size={34}>×2</Num>],
  times: ["Double finale", () => <span className="flex items-end gap-1">{[14, 14, 14, 30].map((h, i) => <i key={i} className={`w-3 rounded-[2px] ${i === 3 ? "bg-foreground/70" : "bg-foreground/25"}`} style={{ height: h }} />)}</span>],
  bounty: ["Get theirs out", () => <span className="flex items-center gap-1.5"><span className="relative"><Pick i={5} w={32} h={38} /><Crosshair className="absolute inset-0 m-auto size-7 text-live" strokeWidth={2.25} /></span><Num size={26}>+2</Num></span>],
  traitors: ["Secret traitors", () => <span className="relative"><You who="dev" size={40} dim /><span className="absolute inset-0 grid place-items-center"><Num size={26}>?</Num></span></span>],
  teams: ["Teams", () => <span className="flex items-center gap-1.5"><span className="flex -space-x-1.5">{(["sam", "kim"] as Who[]).map((w) => <You key={w} who={w} size={26} />)}</span><Num size={16} className="text-muted-foreground">VS</Num><span className="flex -space-x-1.5">{(["mo", "rose"] as Who[]).map((w) => <You key={w} who={w} size={26} />)}</span></span>],
  handicap: ["Head start", () => <span className="flex items-center gap-1.5"><You who="dev" size={30} /><Num size={26}>+2</Num></span>],
  bot: ["A bot", () => <You who="bot" size={38} />],
  second: ["Second pick", () => <span className="flex gap-1"><Pick i={2} w={28} h={34} /><Pick i={5} w={28} h={34} /></span>],
  reverse: ["Backwards", () => <span className="flex w-16 flex-col gap-1">{[0.25, 0.6, 1].map((w, i) => <i key={i} className="h-[6px] rounded bg-foreground/40" style={{ width: `${w * 100}%` }} />)}</span>],
  only: ["Only some count", () => <Num size={28}>+3.5</Num>],
  standing: ["Lives", () => <span className="flex gap-0.5">{[0, 1].map((i) => <Heart key={i} size={26} />)}</span>],
  bank: ["Chips to bet", () => <Chips size={38} />],
  stake: ["Stakes", () => <Num size={32}>±5</Num>],
  double: ["Double or nothing", () => <Num size={32}>×2</Num>],
  pot: ["Split the pot", () => <Num size={32}>10</Num>],
  jackpot: ["Jackpot", () => <Num size={30}>10+</Num>],
  beatbot: ["Beat the bot", () => <span className="flex items-center gap-1.5"><You who="sam" size={26} /><Num size={16} className="text-muted-foreground">VS</Num><You who="bot" size={26} /></span>],
  majority: ["Read each other", () => <span className="flex gap-1">{(["sam", "mo", "rose"] as Who[]).map((w) => <You key={w} who={w} size={26} />)}</span>],
  early: ["Early pays more", () => <span className="flex items-end gap-1">{[34, 26, 18, 10].map((h, i) => <i key={i} className="w-3 rounded-[2px] bg-foreground/40" style={{ height: h }} />)}</span>],
  cap: ["On a budget", () => <Num size={32}>$100</Num>],
  spread: ["One a tribe", () => <span className="flex gap-1">{[0, 3, 6].map((i) => <Pick key={i} i={i} w={24} h={32} />)}</span>],
};
const ORDER = ["captain", "times", "bounty", "traitors", "second", "standing", "bank", "teams", "bot", "handicap", "majority", "beatbot", "double", "jackpot", "early", "only", "reverse", "stake", "pot"];

export function More({ s, pg, onAdd }: { s: Spec; pg: PageFacts; onAdd: (id: string) => void }) {
  const states = s.stages ? [] : C.ROWS.flatMap((r) => C.changeStates(s, r.id, pg));
  const can = ORDER.filter((id) => {
    const st = states.find((x) => x.id === id);
    if (!st || st.on || st.why || st.coming) return false;
    try {
      return id === "bot" ? !C.botsFit(s) : C.check(C.fitToLimits(C.applyChange(s, id, pg), pg).spec, pg).ok;
    } catch {
      return false;
    }
  });
  if (!can.length) return null;
  return (
    <section className="mt-6">
      <h2 className="type-section mb-2 flex items-baseline gap-2">
        Extras <Num size={22} className="text-muted-foreground">{can.length}</Num>
      </h2>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {can.map((id) => (
          <button key={id} type="button" onClick={() => onAdd(id)} className="nd-press relative flex h-[104px] w-[112px] flex-none flex-col items-center rounded-[4px] bg-card px-1.5 pb-2.5 pt-2 text-center">
            <Plus className="absolute right-1.5 top-1.5 size-4 text-muted-foreground" strokeWidth={2.75} aria-hidden />
            <span className="flex min-h-0 flex-1 items-center">{PICS[id][1]()}</span>
            <b className="text-detail font-bold leading-tight">{PICS[id][0]}</b>
          </button>
        ))}
      </div>
    </section>
  );
}
