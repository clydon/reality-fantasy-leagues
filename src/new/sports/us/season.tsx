"use client";

// Our season (docs/design-round/league-games-spec.md, 3 and 5: "Who's ahead, and how often each of us is right"): everybody's right picks added up, who won
// each week, then how often each of us is right, on every pick, on favorites, on underdogs and on our own teams' games. Its ways on are each friend, game
// by game, and your own picks by kind and by team (sports/results.tsx).

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useCouchSeason } from "../../data";
import { AddedUp, HowOften, WonEach, type OftenLine } from "../../couch/us/season";
import { Seat } from "../../couch/us/seat";
import { PushedPage } from "../../ui/page";
import type { CouchTable, SplitKey, TablePerson } from "@/lib/sports/couch-picks";
import { raceOf, seasonOrder, wonEach } from "@/lib/sports/us";

const TITLE = "Our season";
const SPLITS: [SplitKey, string][] = [
  ["favorite", "Picking the favorite"],
  ["underdog", "Picking the underdog"],
  ["own", "When your own team plays"],
];
/** So many lines on the graph, and so many side by side under it: a phone's worth. */
const [RACE, BESIDE] = [5, 3];

export function SeasonPage({ league, couchId, t, open, onClose, onPerson, onWeek, onMine }: { league: string; couchId: string; t: CouchTable | null; open: boolean; onClose: () => void; onPerson: (id: string, round: null, from: string) => void; onWeek: (round: string, from: string) => void; onMine: (from: string) => void }) {
  return (
    <PushedPage open={open} onClose={onClose} title={TITLE} back="Games">
      {t ? <Body league={league} couchId={couchId} t={t} onPerson={onPerson} onWeek={onWeek} onMine={onMine} /> : <div aria-busy className="mx-4 mt-4 h-60 animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />}
    </PushedPage>
  );
}

const DOOR = "nd-press flex min-h-[52px] w-full items-center gap-2.5 border-t border-border px-3.5 py-1.5 text-left text-row font-semibold first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";

function Body({ league, couchId, t, onPerson, onWeek, onMine }: { league: string; couchId: string; t: CouchTable; onPerson: (id: string, round: null, from: string) => void; onWeek: (round: string, from: string) => void; onMine: (from: string) => void }) {
  const q = useCouchSeason(couchId, league);
  const order = seasonOrder(t);
  const me = order.find((p) => p.you) ?? null;
  const others = order.filter((p) => !p.you);
  const nameOf = (p: TablePerson) => (p.you ? "You" : p.name);
  const [picked, setPicked] = useState<string[]>([]);
  // You, and the friends you've tapped last; till then whoever's ahead.
  const beside = [...picked, ...others.map((p) => p.id).filter((id) => !picked.includes(id))].slice(0, me ? BESIDE - 1 : BESIDE);
  const people = [...(me ? [me] : []), ...others.filter((p) => beside.includes(p.id))];
  const race = raceOf(t, RACE);
  const line = (key: string, name: string, of: (id: string) => { right: number; of: number } | null): OftenLine => ({ key, name, cells: people.map((p) => of(p.id)) });
  const season = (id: string) => ((c) => (c ? { right: c.right, of: c.of } : { right: 0, of: 0 }))(t.people.find((p) => p.id === id)?.cols.at(-1));
  const splits = (key: SplitKey) => (id: string) => (q.data ? (q.data.people.find((p) => p.id === id)?.splits[key] ?? { right: 0, of: 0 }) : q.isError ? { right: 0, of: 0 } : null);
  const weekly = t.unit === "week";
  return (
    <div data-season className="flex flex-col gap-3 px-4 pb-16 pt-4">
      <AddedUp title="Right picks, added up" turns={race.rounds} lines={race.lines.map((l) => ({ ...l, name: l.you ? "You" : l.name }))} />
      <WonEach title="Who won each week" turns={wonEach(t)} onOpen={weekly ? (key) => onWeek(key, TITLE) : undefined} />
      {others.length > BESIDE - 1 && (
        <div role="group" aria-label="Who to compare" className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {others.map((p) => {
            const on = beside.includes(p.id);
            return (
              <button key={p.id} type="button" data-compare={p.id} aria-pressed={on} onClick={() => setPicked([p.id, ...picked.filter((id) => id !== p.id)])} className={`nd-press flex h-11 flex-none items-center gap-2 rounded-[3px] px-3 text-body-small font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : "bg-card"}`}>
                <Seat id={p.id} name={p.name} size={22} />
                {p.name}
              </button>
            );
          })}
        </div>
      )}
      <HowOften title="How often we’re right" people={people.map((p) => ({ id: p.id, name: nameOf(p) }))} lines={[line("every", "Every pick", season), ...SPLITS.map(([key, name]) => line(key, name, splits(key)))]} />
      <div className="overflow-hidden rounded-[4px] bg-card">
        {others.slice(0, 5).map((p) => (
          <button key={p.id} type="button" data-season-door={p.id} onClick={() => onPerson(p.id, null, TITLE)} className={DOOR}>
            <Seat id={p.id} name={p.name} size={26} />
            <span className="min-w-0 flex-1 text-pretty leading-tight">{me ? `You and ${p.name}, game by game` : `${p.name}, game by game`}</span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
        {me && (
          <button type="button" data-season-door="mine" onClick={() => onMine(TITLE)} className={DOOR}>
            <Seat id={me.id} name="You" you size={26} />
            <span className="min-w-0 flex-1 text-pretty leading-tight">Your picks, by kind and by team</span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
