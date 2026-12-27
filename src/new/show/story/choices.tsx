"use client";

// What there is to pick from on one of an episode's questions (docs/PLAN-story-games.md, "On every show"), everywhere it's asked: the page's list, the question full screen, a show's Games tab, and the
// couch saying what it saw. Two or a few choices are a button each; a few people a face each; everybody still in is a wall of them.
//
// A GUESS LOOKS LIKE A GUESS (the user, 2026-12-26, of a "No" lit white with nothing by it: "Are these spoilers for the next episode??"). What you picked has your own face on it, and what you didn't is
// as plain to read as it was: only something that's happened greys anything out (page.tsx Result).

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { StoryPageItem, StoryPerson } from "../../data";
import { Peek } from "../../face/peek";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Sheet } from "../../ui/sheet";
import { CrowdPick, isCrowd } from "../crowd";
import { Face } from "../parts";

export type Asking = Pick<StoryPageItem, "id" | "question" | "shape" | "choices">;
type Choice = StoryPageItem["choices"][number];
export type Me = Pick<StoryPerson, "playerId" | "userId" | "name"> | null;

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
/** One person each. */
export const ofPeople = (t: Pick<Asking, "choices">) => !!t.choices[0]?.person;
/** More of them than fit in a row: a wall of its own. */
export const isWall = (t: Pick<Asking, "choices">) => ofPeople(t) && t.choices.length > 4;
/** "1 point", "8 points": what a right one's worth. */
export const worth = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;

/** Your face, on what's yours. */
const Mine = ({ me, size, className = "" }: { me: Me; size: number; className?: string }) =>
  me ? (
    <span data-mine className={`flex-none rounded-full ${className}`}>
      <Avatar id={me.userId ?? me.playerId} name={me.name} size={size} />
      <span className="sr-only">Your guess</span>
    </span>
  ) : null;

/** Somebody on the wall: a tap picks them, their i opens their card (`seasonId`; none where there's nothing to get lost in). */
function Tile({ c, on, me, px, seasonId, onPick }: { c: Choice; on: boolean; me: Me; px: number; seasonId?: string | null; onPick: () => void }) {
  return (
    <div className="relative min-w-0">
      <button type="button" data-say={c.key} aria-pressed={on} onClick={onPick} className={`nd-press flex w-full min-w-0 flex-col items-center gap-1 rounded-[4px] text-center ${FOCUS}`}>
        <span className="relative block aspect-square w-full">
          <Face src={c.photo} name={c.label} className="absolute inset-0 size-full rounded-[3px] text-num-lead" />
          {on && <i aria-hidden className="absolute inset-0 rounded-[3px] outline outline-[3px] -outline-offset-[3px] outline-foreground" />}
          {on && <Mine me={me} size={30} className="absolute -bottom-1.5 -right-1.5" />}
        </span>
        <span className="w-full text-body-small font-semibold leading-tight">
          <FitName px={px}>{c.label}</FitName>
        </span>
      </button>
      <Peek seasonId={seasonId} who={{ name: c.name ?? c.label, photo: c.photo }} called={c.label} choose={{ label: on ? "Your guess" : `Pick ${c.label}`, off: on, onChoose: onPick }} />
    </div>
  );
}
/** Everybody it could be, in the cast's own order; by name, with a way to find one, where it's a crowd with no pictures. */
export function FaceWall({ item, on, me, seasonId, onPick }: { item: Asking; on: string[]; me: Me; seasonId?: string | null; onPick: (key: string) => void }) {
  if (isCrowd(item.choices)) return <CrowdPick people={item.choices.map((c) => ({ id: c.key, name: c.label }))} chosen={on} onTap={onPick} label={item.question} attrs={(id) => ({ "data-say": id })} />;
  return (
    <div role="group" aria-label={item.question} data-face-wall={item.choices.length} className={`grid gap-x-2 gap-y-2.5 ${item.choices.length > 12 ? "grid-cols-5" : item.choices.length > 6 ? "grid-cols-4" : "grid-cols-3"}`}>
      {item.choices.map((c) => (
        <Tile key={c.key} c={c} on={on.includes(c.key)} me={me} px={14} seasonId={seasonId} onPick={() => onPick(c.key)} />
      ))}
    </div>
  );
}

const COLS: Record<number, string> = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2", 5: "grid-cols-3", 6: "grid-cols-3" };
/** What there is to pick, `big` on a screen of its own. `on`: what's picked; `me`: whose face goes on it (nobody's where it isn't a guess). */
export function Choices({ item, on, me, seasonId, big = false, onPick }: { item: Asking; on: string[]; me: Me; seasonId?: string | null; big?: boolean; onPick: (key: string) => void }) {
  const n = item.choices.length;
  if (isWall(item)) return big ? <FaceWall item={item} on={on} me={me} seasonId={seasonId} onPick={onPick} /> : <WallRow item={item} on={on} me={me} seasonId={seasonId} onPick={onPick} />;
  if (ofPeople(item))
    return (
      <div role="group" aria-label={item.question} className={`grid gap-2 ${n < 4 ? COLS[n] : "grid-cols-4"} ${big ? "" : n === 2 ? "max-w-[180px]" : n === 3 ? "max-w-[270px]" : ""}`}>
        {item.choices.map((c) => (
          <Tile key={c.key} c={c} on={on.includes(c.key)} me={me} px={15} seasonId={seasonId} onPick={() => onPick(c.key)} />
        ))}
      </div>
    );
  return (
    <div role="group" aria-label={item.question} className={`grid gap-1.5 ${COLS[n] ?? "grid-cols-2"}`}>
      {item.choices.map((c) => {
        const mine = on.includes(c.key);
        return (
          <button
            key={c.key}
            type="button"
            data-say={c.key}
            aria-pressed={mine}
            onClick={() => onPick(c.key)}
            className={`nd-press relative flex min-w-0 items-center justify-center gap-2 overflow-hidden rounded-[4px] px-2 text-center font-bold leading-tight ${FOCUS} ${mine ? "chosen" : big ? "bg-white/[.13] backdrop-blur-sm" : "bg-secondary"} ${big ? `${n > 2 ? "min-h-[68px] text-num" : "min-h-[92px] text-num-lead"}` : "min-h-11 py-1.5 text-row"}`}
          >
            {mine && <Mine me={me} size={big ? 32 : 24} />}
            <span className="min-w-0 [text-wrap:balance]">{c.label}</span>
            {/* (A team's own colour, along its foot: never the whole of it, which would read as picked.) */}
            {c.colour && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[4px]" style={{ background: c.colour }} />}
          </button>
        );
      })}
    </div>
  );
}
/** A wall in one row of a list: who you've picked, or a few of who there is, and the wall itself a tap away. */
function WallRow({ item, on, me, seasonId, onPick }: { item: Asking; on: string[]; me: Me; seasonId?: string | null; onPick: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const mine = item.choices.find((c) => on.includes(c.key));
  return (
    <>
      <button type="button" data-open-wall={item.choices.length} onClick={() => setOpen(true)} className={`nd-press flex min-h-14 w-full items-center gap-2.5 overflow-hidden rounded-[4px] py-1.5 pl-1.5 pr-2 text-left text-row font-bold ${FOCUS} ${mine ? "chosen" : "bg-secondary"}`}>
        {mine ? (
          <>
            <Face src={mine.photo} name={mine.label} className="size-11 flex-none rounded-[3px] text-num" />
            <Mine me={me} size={24} />
            <span className="min-w-0 flex-1 truncate">{mine.label}</span>
            <span className="flex-none text-body-small font-semibold text-muted-foreground">Change</span>
          </>
        ) : (
          <>
            <span className="flex min-w-0 flex-1 gap-1 overflow-hidden" aria-hidden>
              {item.choices.slice(0, 5).map((c) => (
                <Face key={c.key} src={c.photo} name={c.label} className="size-11 flex-none rounded-[3px] text-row" />
              ))}
            </span>
            <span className="flex-none">Pick one of {item.choices.length}</span>
          </>
        )}
        <ChevronRight className="size-[18px] flex-none text-muted-foreground" aria-hidden />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={item.question}>
        <div className="pb-3">
          <FaceWall
            item={item}
            on={on}
            me={me}
            seasonId={seasonId}
            onPick={(k) => {
              onPick(k);
              // (A beat with your face on them, so it's plain whose guess it was.)
              setTimeout(() => setOpen(false), 380);
            }}
          />
        </div>
      </Sheet>
    </>
  );
}
