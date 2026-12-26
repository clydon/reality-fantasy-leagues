"use client";

import type { PickToMake } from "../../data";
import type { ShowData } from "../use-show";
import { Btn } from "../../ui/parts";
import { Big, Kicker } from "../reveal-slides";
import { TeamLine } from "./faces";
import { useTurn } from "./host";
import { DoneBtn, PickBody, PickFoot, PickTitle } from "./pick-someone";
import { placesLeft, whenOf } from "./turn";

// The results end on what's yours to do about them (docs/design-round/replacements-spec.md): a game that lost you somebody tonight asks who's in for them there
// and then, in the sheet's own parts. A tap picks; Done or Later goes on. Once you have, your team's what's left of it, over the reveal's own end.

interface PickSlide {
  p: PickToMake;
  /** When the reveal's answer came, so a tap since is laid over it (turn.ts). */
  read: number;
  seasonId: string;
  words: ShowData["words"];
}

export function PickBeat({ p, read, seasonId, words, done, tail }: PickSlide & { /** Picked or passed on: only your team stays. */ done: boolean; tail: string }) {
  const { turn, slot, onTap, onInstead } = useTurn(p.turn, read, { leagueId: p.leagueId });
  if (!turn) return null;
  return (
    <div data-pick-beat={p.leagueId}>
      <Kicker id={p.leagueId} name={turn.fills ? `${p.game}, ${turn.fills}` : p.game} tail={tail} />
      <Big>
        {/* (On the narrowest phones a step smaller, so "Pick someone new" stays whole on its line.) */}
        <span className="block" style={{ fontSize: "min(1em, 11.2vw)" }}>
          <PickTitle places={turn.places} />
        </span>
      </Big>
      <div className="mt-5">
        {done ? (
          <TeamLine team={turn.team} places={turn.places} instead={turn.instead?.who} both={turn.both} seat={turn.seat} />
        ) : (
          <PickBody turn={turn} seasonId={seasonId} leagueId={p.leagueId} when={whenOf(turn, words)} slot={slot} onTap={onTap} onInstead={onInstead} />
        )}
      </div>
    </div>
  );
}

export function PickBeatFoot({ p, read, words, onDone }: Omit<PickSlide, "seasonId"> & { onDone: () => void }) {
  const { turn } = useTurn(p.turn, read, { leagueId: p.leagueId });
  if (!turn) return null;
  return (
    <PickFoot
      turn={turn}
      when={whenOf(turn, words)}
      end={
        placesLeft(turn).length ? (
          <Btn small data-pick-later className="flex-none" onClick={onDone}>
            Later
          </Btn>
        ) : (
          <DoneBtn onClick={onDone} />
        )
      }
    />
  );
}
