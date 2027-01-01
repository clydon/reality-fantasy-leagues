"use client";

// How it ended: who won and by how much, everybody, and the best money spent all season. Under it every episode there was, to look back at.
import type { ReactNode } from "react";
import { atTheEnd, bestBuy, nth, num, standing, wonWords, type Bought } from "@/lib/game/cap/page";
import { epName } from "@/lib/game/show-words";
import { FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import { PersonTile } from "../people-look";
import { CapHome, type CapPageProps } from "./home";
import { Table, Tag } from "./parts";

/** One buy: who, what was paid, what they made; what they'd have cost by the end, where that was more; whose it was and from when. */
function Best({ show, g, cap, who, b, onCast }: CapPageProps & { b: Bought }) {
  const c = who.cast(b.id), seat = g.table.find((r) => r.playerId === b.seat), then = b.from < g.through ? atTheEnd(cap, b.id) : null, ep = epName(show.words, b.from, "long");
  return (
    <button type="button" data-best={b.id} onClick={() => onCast(b.id)} className="nd-press flex w-full items-stretch gap-4 overflow-hidden rounded-[4px] bg-card text-left">
      <Face src={c.photo} name={c.name} className="w-[116px] flex-none self-stretch text-headline" />
      <span className="block min-w-0 flex-1 py-3.5 pr-3">
        <b className="type-caption block text-headline-card"><FitName px={30} least={18}>{c.name}</FitName></b>
        <span className="mt-2.5 flex items-center gap-2 text-body"><Tag n={b.paid} size="l" />made<b className="type-num text-headline-card">{num(b.made)}</b></span>
        {then !== null && then > b.paid && <span className="mt-2 flex items-center gap-2 whitespace-nowrap text-body">By the finale<Tag n={then} /></span>}
        <span className="mt-2.5 flex items-center gap-3 text-body">
          <PersonTile id={seat?.userId ?? b.seat} name={seat?.name ?? ""} size={26} you={!!seat?.you} bot={seat?.bot} />
          <span className="min-w-0 flex-1"><FitName px={16} least={12}>{`${who.seat(b.seat)}, ${b.nights > 1 ? `from ${ep}` : ep}`}</FitName></span>
        </span>
      </span>
    </button>
  );
}

export function CapEnd({ again, all, at, onCast, ...p }: CapPageProps & { again: ReactNode; all: ReactNode; at: number | null }) {
  const { g, cap, who } = p, s = standing(g.table, null, g.through), you = s.find((x) => x.row.you) ?? null;
  const best = bestBuy(cap, g.table), yours = you && best && best.seat !== you.row.playerId ? bestBuy(cap, [you.row]) : null;
  return (
    <div data-cap-end>
      <h2 className="type-title mb-3.5 text-balance" data-won={s.filter((x) => x.place === 1).map((x) => x.row.playerId).join(" ")}>{wonWords(s, who.seat)}</h2>
      {s.length > 3 && you && you.place > 1 && <h3 className="type-section mb-2.5">{`You came ${nth(you.place)}`}</h3>}
      {s.length > 1 && <Table cap={cap} standing={s} n={g.through} who={who} rest={all} onCast={onCast} />}
      {best && best.made > 0 && (
        <>
          <h3 className="type-section mb-2.5 mt-6">Buy of the season</h3>
          <Best {...p} onCast={onCast} b={best} />
        </>
      )}
      {yours && yours.made > 0 && (
        <>
          <h3 className="type-section mb-2.5 mt-5">Your best buy</h3>
          <Best {...p} onCast={onCast} b={yours} />
        </>
      )}
      <div className="-mx-4">{again}</div>
      <div className="mt-7"><CapHome {...p} onCast={onCast} at={at} ended all={all} /></div>
    </div>
  );
}
