"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { Face } from "../parts";
import { On, TeamLine } from "./faces";
import { andList, num, type Friend, type Place, type Someone } from "./types";

// Somebody of yours is out: pick someone new (docs/design-round/replacements-spec.md; the user, 2026-12-24: "easily understood by Grandma"). One screen, the
// same from the reveal, Home, the Games tab, the game's page and the reminder: your team with the place somebody left, then everybody you can have, best first.
// A tap picks, and it's yours there and then, unless a friend who goes first hasn't picked yet: only then does the screen say who goes first, as their face.
// Nobody's told how it works. What happens if you don't pick is there as whoever would come in.

export interface PickProps {
  /** Your people still in. */
  team: Someone[];
  /** The places to fill, the first of them being filled now. */
  places: Place[];
  /** Everybody you can have, best first. */
  free: Someone[];
  /** Who else has one of them, where two can have the same person, as far as you've seen. */
  also?: Record<string, Friend[]>;
  /** Friends with a place to fill who go before you and haven't picked. */
  first?: Friend[];
  /** Whoever comes in if you don't pick. */
  ifNot?: Someone | null;
  onPick: (who: Someone) => void;
  onCompare?: () => void;
}

/** The headline over it, by where it's got to: the news, then what to do about it. Two lines in every state, so nothing under it moves as you pick. */
export function pickTitle(places: Place[], whose?: string): [string, string] {
  const left = places.filter((p) => !p.now);
  if (!left.length) {
    const [p, ...more] = places;
    return more.length ? [`${andList(places.map((x) => x.now!.name))} are in`, `for ${andList(places.map((x) => x.out.name))}`] : [`${p.now!.name}’s in`, `for ${p.out.name}`];
  }
  return [`${andList(left.map((p) => p.out.name))}${left.length > 1 ? " are" : "’s"} out.`, whose ? `Pick for ${whose}` : left.length > 1 ? `Pick ${left.length} new people` : "Pick someone new"];
}
export const PickTitle = ({ places, whose }: { places: Place[]; whose?: string }) => {
  const [news, ask] = pickTitle(places, whose);
  return (
    <>
      <span className="block">{news} </span>
      <span className="block">{ask}</span>
    </>
  );
};

/** Two of you with the same new person: news, and good news. */
export function BothHave({ who, one }: { who: Friend[]; one: Someone }) {
  const others = who.filter((f) => !f.you);
  return (
    <p data-both-have={others.length} className="flex items-center gap-2.5 rounded-[4px] bg-secondary px-3 py-2.5">
      <span className="flex flex-none gap-1.5">
        {who.slice(0, 3).map((f) => (
          <span key={f.id} className={`rounded-[3px] ${f.you ? "outline-2 outline-foreground" : ""}`}>
            <Avatar id={f.id} name={f.name} size={28} />
          </span>
        ))}
      </span>
      <span className="min-w-0 text-pretty text-row font-semibold leading-snug">
        {andList(others.map((f) => f.name))} picked {one.name} too. <span className="font-normal text-muted-foreground">Now you’ve {others.length > 1 ? "all" : "both"} got {one.name}.</span>
      </span>
    </p>
  );
}

/** Who goes before you, said only while they could still take yours. */
export function GoesFirst({ who, picked, by }: { who: Friend[]; picked?: Someone | null; /** When you'd know at the latest: "Tuesday". */ by: string }) {
  if (!who.length) return null;
  const names = andList(who.map((f) => f.name));
  return (
    <p data-goes-first={who.length} className="flex items-center gap-2.5 rounded-[4px] bg-secondary px-3 py-2.5">
      <span className="flex flex-none gap-1">
        {who.slice(0, 3).map((f) => (
          <Avatar key={f.id} id={f.id} name={f.name} size={28} />
        ))}
      </span>
      <span className="min-w-0 text-pretty text-row font-semibold leading-snug">
        {picked ? (
          <>
            Unless {names} {who.length > 1 ? "pick" : "picks"} {picked.name} first. <span className="font-normal text-muted-foreground">You’ll know by {by}.</span>
          </>
        ) : (
          <>
            {names} {who.length > 1 ? "go" : "goes"} first. <span className="font-normal text-muted-foreground">Fewest points.</span>
          </>
        )}
      </span>
    </p>
  );
}

/** Everybody you can have, as faces: a tap is the pick. */
export function FreeFaces({ free, also = {}, chosen, onPick, ground }: { free: Someone[]; also?: PickProps["also"]; chosen: string[]; onPick: (who: Someone) => void; ground?: string }) {
  return (
    <ul data-free={free.length} className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-x-1.5 gap-y-2.5">
      {free.map((f) => {
        const on = chosen.includes(f.id);
        const with_ = also?.[f.id] ?? [];
        return (
          <li key={f.id} className="min-w-0">
            <button
              type="button"
              data-pick={f.name}
              aria-pressed={on}
              aria-label={`${f.name}, ${num(f.points ?? 0)} points${with_.length ? `. ${andList(with_.map((x) => x.name))} ${with_.length > 1 ? "have" : "has"} ${f.name} too` : ""}`}
              onClick={() => onPick(f)}
              className={`nd-press flex w-full flex-col items-center rounded-[4px] p-1.5 text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
            >
              <span className="relative block w-full">
                <Face src={f.photo} name={f.name} className="aspect-square w-full rounded-[3px] text-num" />
                {with_.length > 0 && <On who={with_} ground={ground ?? "var(--card)"} />}
              </span>
              <span className="mt-1.5 w-full text-body-small font-semibold leading-tight">
                <FitName px={14}>{f.name}</FitName>
              </span>
              <span className="text-detail leading-tight text-muted-foreground">
                <b className="type-num text-num-row text-foreground">{num(f.points ?? 0)}</b> {f.points === 1 ? "point" : "points"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Whoever comes in if you don't pick: said with their face, never as a rule. */
function IfNot({ who }: { who: Someone }) {
  return (
    <span data-if-not={who.name} className="flex min-w-0 items-center gap-2">
      <Face src={who.photo} name={who.name} className="size-7 flex-none rounded-[2px] text-detail" />
      <span className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">Don’t pick, and {who.name} comes in</span>
    </span>
  );
}

export function PickBody({ team, places, free, also, first = [], ifNot, onPick, onCompare, by, till, foot }: PickProps & { by: string; /** Until when it can be changed: "Episode 4". */ till: string; foot?: ReactNode }) {
  const picked = places.filter((p) => p.now).map((p) => p.now!);
  const left = places.filter((p) => !p.now).length;
  const waits = places.find((p) => p.unless);
  const both = left ? undefined : places.find((p) => p.with && p.with.length > 1);
  return (
    <div data-pick-someone={left ? "open" : waits ? "unless" : "in"} className="flex flex-col gap-4 pb-2">
      <TeamLine team={team} places={places} />
      {both ? <BothHave who={both.with!} one={both.now!} /> : <GoesFirst who={waits ? [waits.unless!] : left ? first : []} picked={waits?.now} by={by} />}
      {free.length ? (
        <FreeFaces free={free} also={also} chosen={picked.map((x) => x.id)} onPick={onPick} />
      ) : (
        <p data-nobody-left className="type-body text-muted-foreground">Nobody’s left to pick. Your team plays on as it is.</p>
      )}
      <div className="flex min-h-11 items-center justify-between gap-3 border-t border-border pt-3">
        {left ? ifNot ? <IfNot who={ifNot} /> : <span /> : <span className="min-w-0 text-pretty text-detail text-muted-foreground">You can change it until {till}</span>}
        {left
          ? free.length > 1 &&
            onCompare && (
              <button type="button" data-compare onClick={onCompare} className="nd-press -mr-1 flex min-h-11 flex-none items-center gap-0.5 px-1 text-body-small font-bold">
                Compare
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            )
          : foot}
      </div>
    </div>
  );
}

/** The pick as a sheet, over whatever it was opened from. */
export function PickSheet({ open, onClose, game, whose, ...p }: Parameters<typeof PickBody>[0] & { open: boolean; onClose: () => void; /** The game's own name. */ game: string; /** Picking for a friend: their name. */ whose?: string }) {
  const done = p.places.every((x) => x.now);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={<PickTitle places={p.places} whose={whose} />} subtitle={game}>
      <PickBody
        {...p}
        foot={
          done && (
            <Btn small data-pick-done className="flex-none" onClick={onClose}>
              Done
            </Btn>
          )
        }
      />
    </Sheet>
  );
}
