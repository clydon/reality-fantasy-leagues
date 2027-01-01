"use client";

// What every page of a ballot has to hand: the ballot, where you are in it and how to go elsewhere, and your taps.
import { createContext, useContext, type ReactNode } from "react";
import type { useNight } from "./data";
import type { Award, Ballot, Friend } from "./model";

export interface BallotApp {
  b: Ballot;
  seasonId: string;
  leagueId: string;
  /** On to another page of it, or back up to one (place.ts). */
  go: (at: string, id?: string) => void;
  up: (at: string, id?: string) => void;
  /** Another page in this one's place. */
  instead: (at: string, id?: string) => void;
  /** Out of a card, to whatever it was opened from; `at`, where that's gone. */
  back: (at: string) => void;
  /** What the page it's all on is called, for the way back to it. */
  homeName: string;
  /** Whose hands this phone's in, where that's somebody typed in on it: every page is theirs, and ends with handing it back. */
  holder: Friend | null;
  hand: (seat: string | null, at: string, id?: string) => void;
  /** Out of it: where the show's games are. */
  leave: () => void;
  /** The game's ⋯. */
  menu: () => void;
  /** Somebody else in: none where it isn't yours to ask anybody. */
  invite: (() => void) | null;
  /** The couch it's on, whose chat and whose awards they are: none for a guest. */
  couch: { id: string; name: string } | null;
  pick: (award: string, nominee: string) => void;
  night: ReturnType<typeof useNight>;
  /** One that's in, uncovered with this tap. */
  open: (a: Award) => Promise<void>;
  /** The same from a picture of it, which has no button of its own to say it's working: the page says so. */
  reveal: (a: Award) => void;
  /** It's begun, or you've been told who won it (at your own pace): yours can't change. */
  shut: (a: Award) => boolean;
}
const Ctx = createContext<BallotApp | null>(null);
export const useApp = (): BallotApp => useContext(Ctx)!;
export const BallotHere = ({ value, children }: { value: BallotApp; children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
