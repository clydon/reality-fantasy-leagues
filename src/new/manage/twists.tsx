"use client";

// What a game does when the show springs a new moment mid-season (settings Round 3b, A17), on its settings: from the start, from the next episode, or all of you vote; and each it's gained,
// from when it counts here and how the vote stands, with whoever runs it's own call where it's theirs. The vote itself is under the strip (moments.tsx).
import { useState } from "react";
import { gameAdmin, momentVotes, type NewMoments } from "../data";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { AlreadySet, Frame, Label, Levers, Picks } from "./board/controls";
import { Num, Person, useBoard } from "./board/kit";
import { pts } from "./moments";

/** Which of the three, drawn: every episode so far, only the ones to come, or all of you. */
const Eps = ({ from }: { from: number }) => <span className="flex h-9 items-end gap-[3px]">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={`h-6 w-2.5 rounded-[2px] ${i >= from ? "bg-foreground/75" : "bg-foreground/15"}`} />)}</span>;
const All = () => {
  const { p } = useBoard();
  return <span className="flex h-9 items-center gap-1">{[0, 1, 2].map((i) => <Person key={i} who={p.people[i] ?? null} size={24} />)}</span>;
};
const RULES = [["start", "From the start"], ["next", "From then on"], ["vote", "You all vote"]] as const;

export function NewMomentsSheet({ seasonId, couchId, leagueId, m, part, can, after, undo, onClose }: { seasonId: string; couchId: string; leagueId: string; m: NewMoments; /** "episode". */ part: string; can: boolean; after: () => Promise<unknown>; undo: (batch: string | null | undefined) => { undo: () => void } | undefined; onClose: () => void }) {
  const [to, setTo] = useState<string | null>(null);
  const at = (n: number) => `${part[0].toUpperCase()}${part.slice(1)} ${n}`;
  /** One at a time: a second tap waits for the first. */
  const put = (key: string, write: () => Promise<{ batch: string | null }>) => {
    if (to) return;
    setTo(key);
    write()
      .then(async (r) => (await after(), toast("Saved", undo(r.batch))))
      .catch((e: unknown) => toast.quiet((e as Error).message))
      .finally(() => setTo(null));
  };
  const art = { start: <Eps from={0} />, next: <Eps from={3} />, vote: <All /> };
  return (
    <Sheet open done onOpenChange={(o) => !o && onClose()} title="New twists">
      <div data-settings="moments" className="flex flex-col gap-2 pb-2">
        {can ? (
          <Picks name="New twists count" on={to && !to.includes(":") ? (to as "start") : m.rule} options={RULES.map(([v, says]) => ({ v, data: `moments-${v}`, says, art: art[v] }))} onPick={(rule) => put(rule, () => gameAdmin.newMoments(seasonId, couchId, leagueId, rule))} />
        ) : (
          <AlreadySet><Frame><Label fixed>They count</Label><b className="text-row font-bold">{RULES.find(([k]) => k === m.rule)![1]}</b></Frame></AlreadySet>
        )}
        {m.added.map((a) => {
          // Theirs to call only where nobody else settles it: a tie in the vote, or one the game's own rule placed.
          const open = can && !a.settled && (a.rule === "next" || !!a.tally?.tie);
          const now = a.settled ? a.settled.to : "next";
          const votes = a.settled?.by === "vote" ? `${Math.max(a.settled.start ?? 0, a.settled.next ?? 0)}–${Math.min(a.settled.start ?? 0, a.settled.next ?? 0)}` : !a.settled && a.tally ? `${a.tally.start + a.tally.next} of ${a.tally.of} voted` : null;
          return (
            <Levers key={a.id} className="mt-1">
              <Frame tall data={`moment-${a.id}`}>
                <span className="flex items-center gap-3">
                  <Label>{a.name}<small className="mt-0.5 block text-detail font-semibold text-muted-foreground">{[now === "start" ? "From the start" : `From ${at(a.from)}`, votes].filter(Boolean).join(", ")}</small></Label>
                  <Num size={24}>{pts(a.points)}</Num>
                </span>
                {open && (
                  <div data-moment-call className="mt-2.5">
                    <Picks name={a.name} on={to?.startsWith(`${a.id}:`) ? (to.split(":")[1] as "start") : undefined} options={[{ v: "start" as const, data: "start", says: "From the start" }, { v: "next" as const, data: "next", says: `From ${at(a.from)}` }]} onPick={(v) => put(`${a.id}:${v}`, () => momentVotes.decide(seasonId, couchId, leagueId, a.id, v))} />
                  </div>
                )}
              </Frame>
            </Levers>
          );
        })}
      </div>
    </Sheet>
  );
}
