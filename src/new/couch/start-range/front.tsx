"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Plus, Users } from "lucide-react";
import { Avatar } from "../../ui/bars";
import { Pictogram } from "../gallery-bold/icons";
import { momentRows } from "../gallery-bold/moment-points";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import type { Input, Span } from "../gallery-bold/model";
import { teamOf } from "../gallery-bold/team-control";
import type { Fact, Turn } from "./glance";
import { Facts, GroupChips, KindRow, Turns, type FactArt, type KindGroup } from "./parts";

type GM = typeof GalleryModule;
/** The facts drawn, where a drawing says it: who's in it, how many of the season's episodes, how you each go, the points from best to worst. */
export function factArt(gm: GM, g: { spec: Spec; span: Span; bots: { n: number } | null }, input: Input, pg: PageFacts, own: boolean): FactArt {
  const kind = gm.kindOf(g.spec);
  const people = (g.spec as { extras?: { join?: string } }).extras?.join === "locked" ? input.marks.filter((m) => m.you) : input.marks;
  const from = typeof g.span.from === "number" ? g.span.from : input.from;
  const total = input.total ?? Math.max(from, ...input.listed.map((e) => e.number));
  const to = typeof g.span.to === "number" ? g.span.to : total;
  const eps = total <= 1 ? [] : Array.from({ length: Math.min(total, 30) }, (_, i) => i + 1);
  const icon = (id: string, dim = false) => <Pictogram id={id} className={`size-[22px] ${dim ? "opacity-35" : ""}`} />;
  const change = (row: string) => gm.changeStates(g.spec, row, pg).find((c) => c.on && c.id !== "nobets");
  const t = kind === "draft" ? teamOf(g.spec) : null;
  const rows = momentRows(gm, g.spec, pg).filter((r) => r.points);
  const top = Math.max(1, ...rows.map((r) => Math.abs(r.points)));
  return {
    // (Nobody follows a season just come upon, whoever starts it among them.)
    who: !people.length && !g.bots ? (
      <Users className="size-5" strokeWidth={2.5} />
    ) : (
      <span className="flex gap-[2px]">
        {people.slice(0, 3).map((m) => (
          <Avatar key={m.userId} id={m.userId} name={m.name} size={18} />
        ))}
        {g.bots && <Avatar id="bot-1" name="Bot" size={18} bot />}
      </span>
    ),
    length: (
      <span className="flex items-end gap-[2px]">
        {eps.map((e) => (
          <i key={e} className={`rounded-[1px] ${e >= from && e <= to ? "h-4 bg-foreground" : "h-2 bg-foreground/25"}`} style={{ width: eps.length > 16 ? 2 : 3 }} />
        ))}
      </span>
    ),
    pace: (
      <span className="flex flex-col gap-[3px]">
        {(own ? [8, 22, 14] : [16, 16, 16]).map((w, i) => (
          <span key={i} className="flex h-[4px] w-7 items-center">
            <i className="h-[2px] bg-foreground/35" style={{ width: w - 4 }} />
            <i className="size-[5px] rounded-full bg-foreground" />
          </span>
        ))}
      </span>
    ),
    team: t ? (
      <span className="flex gap-[2px]">
        {Array.from({ length: Math.min(t.each, 8) }, (_, i) => (
          <i key={i} className={`h-4 rounded-[2px] ${i < t.n ? "bg-foreground" : "bg-foreground/25"}`} style={{ width: t.each > 5 ? 5 : 8 }} />
        ))}
      </span>
    ) : null,
    scoring:
      rows.length > 1 ? (
        <span className="flex h-5 items-center gap-[1.5px]">
          {rows.slice(0, 14).map((r) => (
            <i key={r.id} className={`w-[3px] ${r.points > 0 ? "bg-foreground" : "bg-live"}`} style={{ height: Math.max(3, (Math.abs(r.points) / top) * 18) }} />
          ))}
        </span>
      ) : (
        icon("star")
      ),
    "Your picks": icon("order"),
    [`Each ${input.ep}`]: kind === "pick" ? icon("target") : icon("sheet"),
    "You answer": icon("sheet"),
    "A right one": icon("star"),
    compete: icon(change("compete")?.icon ?? "trophy"),
    bets: icon(change("bets")?.icon ?? "coin", !change("bets")),
    extras: <Plus className="size-5" strokeWidth={3} />,
  };
}

export interface RangeProps {
  groups: KindGroup[];
  /** The kind that's up. */
  kind: string | null;
  onKind: (id: string) => void;
  /** Every kind on one page. */
  onAll: () => void;
  /** The game that's up: its question and the faces that start it. */
  card: ReactNode;
  facts: Fact[];
  art: FactArt;
  turns: Turn[];
  onTurn: (id: string) => void;
  /** Something was changed since it was dealt: the last change taken back. */
  onUndo?: (() => void) | null;
  /** What that was ("head to head"), for the button to say. */
  undoes?: string | null;
  /** A fact opened: what changes it. */
  drawer: (id: string) => ReactNode;
  /** Under it all: the settings nobody needs to start, and it played back. */
  after?: ReactNode;
}

/** The front of Start a game: the kinds in a row that's always in sight, the one that's up under it with its question and the faces that
 *  start it, everything it's set to in one block, then what it could become. */
export function RangeFront(p: RangeProps) {
  const mine = p.groups.find((g) => g.kinds.some((k) => k.id === p.kind))?.id ?? p.groups[0]?.id ?? null;
  // The group shown: the game's own until another's tapped.
  const [picked, setPicked] = useState<{ group: string; kind: string | null } | null>(null);
  const group = picked && picked.kind === p.kind ? picked.group : mine;
  const kinds = useMemo(() => p.groups.find((g) => g.id === group)?.kinds ?? [], [p.groups, group]);
  const [open, setOpen] = useState<string | null>(null);
  const at = p.facts.find((f) => f.label === open);
  return (
    <div data-range-front={p.kind ?? ""} className="flex flex-col">
      <GroupChips groups={p.groups} value={group} onPick={(g) => setPicked({ group: g, kind: p.kind })} onAll={p.onAll} />
      <div className="mt-1.5">
        <KindRow kinds={kinds} chosen={p.kind} onPick={p.onKind} />
      </div>
      <div className="mt-2.5">{p.card}</div>
      {p.facts.length > 0 && (
        <div className="mt-2.5">
          <Facts facts={p.facts} art={p.art} open={at ? open : null} onOpen={setOpen}>
            {at ? p.drawer(at.id) : null}
          </Facts>
        </div>
      )}
      <div className="mt-4">
        <Turns turns={p.turns} onTurn={p.onTurn} onUndo={p.onUndo} undoes={p.undoes} />
      </div>
      {p.after}
    </div>
  );
}
