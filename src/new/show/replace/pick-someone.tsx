"use client";

import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { PickTurn, Who } from "@/lib/game/pick-view";
import { unbroken } from "@/lib/game/show-words";
import { Peek } from "../../face/peek";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { Face } from "../parts";
import { Avatar } from "../../ui/bars";
import { HasThem, TeamLine } from "./faces";
import { freeFor, ifNotOf, insteadOf, placesIn, placesLeft, placesWaiting, sharedNow, spendFor, type When } from "./turn";
import { andList, num, type Place, type Someone } from "./types";

// Somebody of yours is out: pick someone new (docs/design-round/replacements-spec.md; the user, 2026-12-24: "easily understood by Grandma"). One screen, the
// same from the reveal, Home, the Games tab, the game's page and the reminder: your team with the place somebody left, then everybody you can have, best first.
// A tap picks, and it's yours there and then. Nobody's told how it works: by when, and who you get if you don't, is one line at the foot. (No control ever stands
// inside a sentence, here or anywhere: the user, 2026-12-25.)
//
// Where teams are one of a kind and a friend who goes first hasn't picked, the place is two faces instead of one, a word under each: "Your pick" and "If not"
// (faces.tsx TeamLine). A tap on the second makes the faces under it the choice for that one.

type Titled = Place & { swap?: boolean; asked?: Someone | null };
/** The headline over it, by where it's got to: the news, then what to do about it. Two lines in every state, so nothing under it moves as you pick. */
export function pickTitle(places: Titled[], whose?: string): [string, string] {
  if (!places.length) return ["Swap somebody", "for somebody free"];
  const left = places.filter((p) => !p.now && !p.asked), waits = places.filter((p) => !p.now && p.asked);
  // Picked, and it isn't theirs yet: never "Kilby's in". (More than two of anything is how many: two lines hold no more names than that.)
  if (!left.length && waits.length) {
    const [p, ...more] = waits;
    if (more.length > 1) return [`You picked ${waits.length}`, "new people"];
    return more.length ? [`You picked ${p.asked!.name}`, `and ${andList(more.map((x) => x.asked!.name))}`] : [`You picked ${p.asked!.name}`, `for ${whose ?? p.out.name}`];
  }
  if (!left.length) {
    const [p, ...more] = places;
    if (more.length > 1) return [`${places.length} new people`, "are in"];
    return more.length ? [`${andList(places.map((x) => x.now!.name))} are in`, `for ${andList(places.map((x) => x.out.name))}`] : [`${p.now!.name}’s in`, `for ${p.out.name}`];
  }
  // Somebody still in, swapped: nothing's happened to them.
  if (left.every((p) => p.swap)) return [`Swap ${andList(left.map((p) => p.out.name))}`, whose ? `for somebody free` : "for somebody free"];
  const out = left.filter((p) => !p.swap);
  if (out.length > 2) return [`${out.length} of ${whose ? `${whose}’s` : "yours"} are out.`, `Pick ${out.length} new people`];
  return [`${andList(out.map((p) => p.out.name))}${out.length > 1 ? " are" : "’s"} out.`, whose ? `Pick for ${whose}` : out.length > 1 ? `Pick ${out.length} new people` : "Pick someone new"];
}
export const PickTitle = ({ places, whose }: { places: Titled[]; whose?: string }) => {
  const [news, ask] = pickTitle(places, whose);
  return (
    <>
      <span className="block">{news} </span>
      <span className="block">{ask}</span>
    </>
  );
};

/** A few words over a run of faces, and what there is to spend on one where they cost anything. */
const Over = ({ children, spend }: { children: ReactNode; spend?: number | null }) => (
  <p className="type-label -mb-1.5 flex items-baseline justify-between gap-3 text-muted-foreground">
    <span>{children}</span>
    {spend != null && <span data-to-spend={spend}>${num(spend)} to spend</span>}
  </p>
);

/** Faces to tap: a tap is the pick; the i on one, their card. `does`: what a tap on one does, for their card's button. */
function FreeFaces({ free, both, chosen, seasonId, leagueId, onTap, does = (f, on) => (on ? "Take back" : `Pick ${f.name}`) }: { free: Someone[]; /** Friends who have them too, as far as you've watched. */ both?: Record<string, Who[]>; chosen: string[]; seasonId: string; leagueId: string; onTap: (id: string) => void; does?: (f: Someone, on: boolean) => string }) {
  return (
    <ul data-free={free.length} className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-x-1.5 gap-y-2.5">
      {free.map((f) => {
        const on = chosen.includes(f.id);
        return (
          <li key={f.id} className="relative min-w-0">
            <button
              type="button"
              data-pick={f.name}
              aria-pressed={on}
              aria-label={`${f.name}, ${num(f.points)} points`}
              onClick={() => onTap(f.id)}
              className={`nd-press flex w-full flex-col items-center rounded-[4px] p-1.5 text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
            >
              <span className="relative block w-full">
                <Face src={f.photo} name={f.name} className="aspect-square w-full rounded-[3px] text-num" />
                <HasThem who={both?.[f.id]} />
              </span>
              <span className="mt-1.5 w-full text-body-small font-semibold leading-tight">
                <FitName px={14}>{f.name}</FitName>
              </span>
              <span className="text-detail leading-tight text-muted-foreground">
                <b className="type-num text-num-row text-foreground">{num(f.points)}</b> {f.points === 1 ? "point" : "points"}
              </span>
              {f.price != null && <span className="text-detail leading-tight text-muted-foreground">${num(f.price)}</span>}
            </button>
            <Peek seasonId={seasonId} who={{ name: f.full, photo: f.photo }} called={f.name} game={leagueId} choose={{ label: does(f, on), quiet: on, onChoose: () => onTap(f.id) }} />
          </li>
        );
      })}
    </ul>
  );
}

export interface PickProps {
  turn: PickTurn;
  seasonId: string;
  leagueId: string;
  when: When;
  /** Picking for a friend: their name. */
  whose?: string;
  /** How many of the places it's about are still to fill, where that isn't all of them (a swap: turn.ts placesAsked). */
  left?: number;
  /** Whose place a tap is for (turn.ts placeFor). */
  slot: string | null;
  onTap: (id: string) => void;
  /** Who they'd have instead, where somebody takes theirs first (null: the best one left). */
  onInstead?: (id: string | null) => void;
}

/** One of a kind at your own pace: you've both picked the same one, and it's good news for both. */
function BothGet({ turn, whose }: { turn: PickTurn; whose?: string }) {
  const s = sharedNow(turn);
  if (!s) return null;
  return (
    <p data-both={s.now.name} className="flex items-center gap-3 rounded-[4px] bg-secondary p-3">
      <span className="flex flex-none gap-1" aria-hidden>
        {[turn.seat, ...s.who.slice(0, 2)].map((x) => (
          <span key={x.playerId} className={`rounded-[3px] ${x.you ? "outline-2 -outline-offset-1 outline-foreground" : ""}`}>
            <Avatar id={x.userId ?? x.playerId} name={x.name} size={28} bot={x.bot} />
          </span>
        ))}
      </span>
      <span className="min-w-0 text-pretty text-body-small leading-snug text-muted-foreground">
        <b className="font-semibold text-foreground">
          {andList(s.who.map((x) => x.name))} picked {s.now.name} too.
        </b>{" "}
        {whose ? "They" : "You"} each get all {s.now.name}’s points.
      </span>
    </p>
  );
}

/** Your team with the gap in it, and everybody who could fill it. */
export function PickBody({ turn, left = placesLeft(turn).length, seasonId, leagueId, whose, slot, onTap, onInstead }: PickProps) {
  // The faces are for the second one, who they'd have instead: till they tap the first again, or pick somebody else.
  const [second, setSecond] = useState(false);
  const waits = placesWaiting(turn).filter((p) => !p.swap);
  const backup = second && !!onInstead && !!turn.instead;
  const free = backup ? insteadOf(turn) : freeFor(turn, slot);
  const chosen = backup ? [turn.instead!.who.id] : [...placesIn(turn).map((p) => p.now!.id), ...placesWaiting(turn).map((p) => p.asked!.id)];
  return (
    <div data-pick-someone={left ? "open" : waits.length ? "waits" : "in"} className="flex flex-col gap-4">
      <Over>{whose ? `${whose}’s team` : "Your team"}</Over>
      <TeamLine team={turn.team} places={turn.places} instead={turn.instead?.who} second={backup} onSecond={onInstead ? setSecond : undefined} whose={whose} both={turn.both} seat={turn.seat} />
      <BothGet turn={turn} whose={whose} />
      {backup ? (
        <>
          <Over>If not {andList(waits.map((p) => p.asked!.name))}</Over>
          <FreeFaces
            free={free}
            chosen={chosen}
            seasonId={seasonId}
            leagueId={leagueId}
            onTap={(id) => onInstead!(chosen.includes(id) && turn.instead!.chosen ? null : id)}
            does={(f, on) => (on ? "Take back" : `Have ${f.name} instead`)}
          />
        </>
      ) : free.length ? (
        <>
          <Over spend={spendFor(turn, slot)}>{left ? (left > 1 ? `Pick ${left}` : "Pick one") : "Or somebody else"}</Over>
          <FreeFaces free={free} both={turn.both} chosen={chosen} seasonId={seasonId} leagueId={leagueId} onTap={onTap} />
        </>
      ) : turn.free.length ? (
        <p data-nobody-left="afford" className="type-body text-muted-foreground">Nobody you can afford{spendFor(turn, slot) != null ? ` with $${num(spendFor(turn, slot)!)}` : ""}</p>
      ) : (
        <p data-nobody-left className="type-body text-muted-foreground">Nobody’s left to pick. {whose ? `${whose}’s` : "Your"} team plays on as it is.</p>
      )}
    </div>
  );
}

/** A swap, before who goes is chosen: yours still in, a tap on whoever goes. */
export function WhoGoes({ turn, seasonId, leagueId, onTap }: Pick<PickProps, "turn" | "seasonId" | "leagueId" | "onTap">) {
  return (
    <div data-who-goes={turn.team.length} className="flex flex-col gap-4">
      <Over>Who goes?</Over>
      <FreeFaces free={turn.team} chosen={[]} seasonId={seasonId} leagueId={leagueId} onTap={onTap} does={(f) => `Swap ${f.name}`} />
    </div>
  );
}

/**
 * One line under it: by when, and who you get if you don't, with their face; once you've picked, from when they play for you and until when it can change. (Where
 * you choose who plays, saying they score would be a promise.) Picked and not settled: by when they'll know. With what's next at its end: Compare, Later or Done.
 */
export function PickFoot({ turn, when, whose, end }: Pick<PickProps, "turn" | "when" | "whose"> & { end?: ReactNode }) {
  const left = placesLeft(turn);
  const ifNot = ifNotOf(turn);
  const names = placesIn(turn).map((p) => p.now!.name);
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-t border-border pt-3">
      {!left.length && placesWaiting(turn).length ? (
        <span data-knows className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">
          {when.knows ? unbroken(`${whose ? `${whose} knows` : "You’ll know"} by ${when.knows}`) : ""}
        </span>
      ) : !left.length && names.length ? (
        <span data-plays-from className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">
          {names.length > 2 ? "All of them" : andList(names)} {turn.lasts ? `${names.length > 1 ? "are" : "is"} on ${whose ? `${whose}’s` : "your"} team` : `${turn.all ? (names.length > 1 ? "score" : "scores") : "can play"} for ${whose ?? "you"} from ${unbroken(when.from)}`}. Change it until {unbroken(when.until)}.
        </span>
      ) : ifNot ? (
        <span data-or-you-get={ifNot.name} className="flex min-w-0 items-center gap-2">
          <Face src={ifNot.photo} name={ifNot.name} className="size-8 flex-none rounded-[2px] text-detail" />
          <span className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">
            Pick {unbroken(when.by)}, or {whose ? `${whose} gets` : "you get"} {ifNot.name}
          </span>
        </span>
      ) : (
        <span className="min-w-0 text-pretty text-detail leading-tight text-muted-foreground">{turn.free.length ? unbroken(`Pick ${when.by}`) : ""}</span>
      )}
      {end}
    </div>
  );
}

/** Everybody as a table, one tap further (compare.tsx). */
export const CompareDoor = ({ onClick }: { onClick: () => void }) => (
  <button type="button" data-compare onClick={onClick} className="nd-press -mr-1 flex min-h-11 flex-none items-center gap-0.5 px-1 text-body-small font-bold">
    Compare
    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
  </button>
);
export const DoneBtn = ({ onClick }: { onClick: () => void }) => (
  <Btn small data-pick-done className="flex-none" onClick={onClick}>
    Done
  </Btn>
);
