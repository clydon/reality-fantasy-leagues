"use client";

import type { Picture, PicSeat } from "@/lib/game/card-picture";
import type { GameView } from "@/lib/game/game-view";
import { PersonTile } from "./people-look";

// What every picture in a game's card shares (card-picture.tsx, card-picture-weekly.tsx): how it moves, its people, its numbers.

export const GLIDE = "transition-transform duration-[280ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none";
export const GONE = "transition-[transform,opacity] duration-[300ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none";
export const n1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US").replace("-", "−");
export const dollars = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const first = (s: PicSeat) => (s.you ? "You" : s.name.split(" ")[0]);
export const Tile = ({ s, size, out = false }: { s: PicSeat; size: number; out?: boolean }) => <PersonTile id={s.id} name={s.name} size={size} you={s.you} bot={s.bot} out={out} />;
/** The people drawn as rows, best first: past `max`, you and the best of the rest; under your own row above (`rest`), everyone else. */
export const some = (seats: PicSeat[], rest: boolean, max = 6) => (rest ? seats.filter((s) => !s.you) : seats).slice(0, max).sort((a, b) => a.place - b.place);
/** The steps named under it: the first, every fourth, the season's last. */
export const labels = (steps: number[], n: number, ep: (n: number) => string) => steps.map((e, i) => (i === 0 || i === n - 1 || (i % 4 === 0 && n - 1 - i >= 3) ? ep(e) : null));
/** A long season's latest thirteen: a photo any smaller isn't anyone. */
export const SHOWN = 13;

/** `rest`: what the card doesn't show already (everyone's picks or teams but yours, a market's lines). */
export type PictureSize = "low" | "full" | "rest";
export interface Drawn<P extends Picture> {
  p: P;
  /** The game it's from: its cast. */
  g: GameView;
  /** After the i-th episode it played; 0, before any. */
  i: number;
  /** Where the season has got to by the picture's end, so nothing rescales as it runs. */
  whole: P;
  size: PictureSize;
  /** Tonight's leg is being played, not shown. */
  moving: boolean;
  /** The next episode's people are in and its points haven't landed. */
  coming: boolean;
}
