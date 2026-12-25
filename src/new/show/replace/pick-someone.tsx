"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { Face } from "../parts";
import { TeamLine } from "./faces";
import { andList, num, type Place, type Someone } from "./types";

// Somebody of yours is out: pick someone new (docs/design-round/replacements-spec.md; the user, 2026-12-24: "easily understood by Grandma"). One screen, the
// same from the reveal, Home, the Games tab, the game's page and the reminder: your team with the place somebody left, then everybody you can have, best first.
// A tap picks, and it's yours there and then. Nobody's told how it works: by when, and who you get if you don't, is one line at the foot. (No control ever stands
// inside a sentence, here or anywhere: the user, 2026-12-25.)

export interface PickProps {
  /** Your people still in. */
  team: Someone[];
  /** The places to fill, the first of them being filled now. */
  places: Place[];
  /** Everybody you can have, best first. */
  free: Someone[];
  /** Whoever comes in if you don't pick. */
  ifNot?: Someone | null;
  onPick: (who: Someone) => void;
  onCompare?: () => void;
}

/** When it's by, as this game has it: a clock, or your own next episode. */
export interface When {
  /** "by Wednesday 8 PM" · "before you watch Episode 6". */
  by: string;
  /** "Wednesday 8 PM" · "you watch Episode 6". */
  until: string;
  /** The first one a new person scores for you in: "Episode 8". */
  from: string;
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

/** A few words over a run of faces. */
export const Over = ({ children }: { children: ReactNode }) => <p className="type-label -mb-1.5 text-muted-foreground">{children}</p>;

/** Everybody you can have, as faces: a tap is the pick. */
export function FreeFaces({ free, chosen, onPick }: { free: Someone[]; chosen: string[]; onPick: (who: Someone) => void }) {
  return (
    <ul data-free={free.length} className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-x-1.5 gap-y-2.5">
      {free.map((f) => {
        const on = chosen.includes(f.id);
        return (
          <li key={f.id} className="min-w-0">
            <button
              type="button"
              data-pick={f.name}
              aria-pressed={on}
              aria-label={`${f.name}, ${num(f.points ?? 0)} points`}
              onClick={() => onPick(f)}
              className={`nd-press flex w-full flex-col items-center rounded-[4px] p-1.5 text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
            >
              <Face src={f.photo} name={f.name} className="aspect-square w-full rounded-[3px] text-num" />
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

/** By when, and who you get if you don't: one line, with their face. */
export function OrYouGet({ who, by, whose }: { who: Someone; by: string; whose?: string }) {
  return (
    <span data-or-you-get={who.name} className="flex min-w-0 items-center gap-2">
      <Face src={who.photo} name={who.name} className="size-8 flex-none rounded-[2px] text-detail" />
      <span className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">
        Pick {by}, or {whose ? `${whose} gets` : "you get"} {who.name}
      </span>
    </span>
  );
}

/** What your pick comes to: from when they play for you, and until when it can change. `all`: everybody on a team here scores (Outlast's kind); else you
 *  choose who plays, and saying they score would be a promise. */
export function PlaysFrom({ names, when, whose, all }: { names: string[]; when: When; whose?: string; all: boolean }) {
  return (
    <span data-plays-from className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">
      {andList(names)} {all ? (names.length > 1 ? "score" : "scores") : "can play"} for {whose ?? "you"} from {when.from}. Change it until {when.until}.
    </span>
  );
}

export function PickBody({ team, places, free, ifNot, onPick, onCompare, when, whose, all, foot }: PickProps & { when: When; /** Picking for a friend: their name. */ whose?: string; all: boolean; foot?: ReactNode }) {
  const picked = places.filter((p) => p.now).map((p) => p.now!);
  const left = places.filter((p) => !p.now).length;
  return (
    <div data-pick-someone={left ? "open" : "in"} className="flex flex-col gap-4 pb-2">
      <Over>{whose ? `${whose}’s team` : "Your team"}</Over>
      <TeamLine team={team} places={places} />
      {free.length ? (
        <>
          <Over>{left ? (left > 1 ? `Pick ${left}` : "Pick one") : "Or somebody else"}</Over>
          <FreeFaces free={free} chosen={picked.map((x) => x.id)} onPick={onPick} />
        </>
      ) : (
        <p data-nobody-left className="type-body text-muted-foreground">Nobody’s left to pick. {whose ? `${whose}’s` : "Your"} team plays on as it is.</p>
      )}
      <div className="flex min-h-11 items-center justify-between gap-3 border-t border-border pt-3">
        {left ? ifNot ? <OrYouGet who={ifNot} by={when.by} whose={whose} /> : <span /> : <PlaysFrom names={picked.map((x) => x.name)} when={when} whose={whose} all={all} />}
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
export function PickSheet({ open, onClose, game, whose, ...p }: Parameters<typeof PickBody>[0] & { open: boolean; onClose: () => void; /** The game's own name. */ game: string }) {
  const done = p.places.every((x) => x.now);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={<PickTitle places={p.places} whose={whose} />} subtitle={game}>
      <PickBody
        {...p}
        whose={whose}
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
