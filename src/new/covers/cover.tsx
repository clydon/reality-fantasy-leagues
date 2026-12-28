"use client";

// A kind of game's cover (docs/design-round/game-board-shape.md): the game drawn as the thing you'd do in it, with this season's own people or tonight's two teams' players, and your own
// couch (cast.ts: who, and never past what you've seen). One drawing (draw.tsx) at a few sizes: on the wall, the wall's widest, a page's head with its buttons over it, and a
// game of yours on the Games page (a card, or the one card there is).
import { memo, useMemo } from "react";
import { splitFrame } from "@/lib/art-frame";
import { KIND_ORDER } from "@/lib/game/start-gallery/wall.js";
import { colourField, teamField } from "../sports/team-field";
import { facing } from "@/lib/team-look/colours";
import { startAt } from "./cast";
import { DRAW, drawingOf } from "./draw";
import { One, useCovers } from "./parts";

export type CoverSize = "tile" | "wide" | "head" | "card" | "whole";
const K: Record<CoverSize, number> = { tile: 1.35, wide: 1.9, head: 2, card: 1.4, whole: 1.7 };
/** How tall it stands, held whatever's in it. */
export const COVER_H: Record<CoverSize, number> = { tile: 112, wide: 156, head: 232, card: 104, whole: 104 };
/** A page's head has its buttons over the top of it: only the ground's behind them. */
const HEAD_FROM = 64;

/** What's behind a drawing: a sport's two teams' colours, or the show's own picture gone dark. */
const Ground = memo(function Ground({ at }: { at: number }) {
  const { sport, teams, art, colour } = useCovers();
  if (sport) {
    const [a, h] = teams.length === 2 ? facing(teams[0], teams[1]) : teams;
    return <span className="absolute inset-0" style={{ background: `linear-gradient(112deg, ${teamField(a?.color, "rest")} 38%, ${teamField(h?.color, "rest")} 62%)` }} />;
  }
  const src = splitFrame(art).src;
  return (
    <span className="absolute inset-0 overflow-hidden" style={{ background: colour ? colourField(colour, "rest") : "#1b2233" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a show's art can be on any address; it's the one picture for every cover */}
      {src && <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full scale-125 object-cover opacity-55 blur-[3px]" style={{ objectPosition: `${at}% 30%` }} />}
      <span className="absolute inset-0 bg-[#131824]/55" />
    </span>
  );
});

/** `n`: the game's own number, where its drawing has one. `bots`: how many make up its count. It fills the box it's in, whose height is its size's (COVER_H). */
export const Cover = memo(function Cover({ kind, size = "tile", n, bots = 0 }: { kind: string; size?: CoverSize; n?: number; bots?: number }) {
  const { people } = useCovers();
  const k = K[size];
  const id = drawingOf(kind);
  const Draw = DRAW[id] ?? DRAW.own;
  const one = useMemo(() => ({ start: startAt(kind, KIND_ORDER, people.length), bots }), [kind, people.length, bots]);
  return (
    <span aria-hidden data-cover={id} className="absolute inset-0 overflow-hidden">
      <Ground at={(id.charCodeAt(0) * 37) % 100} />
      {/* (Two to a row on the narrowest phones: the same drawing, a size down.) */}
      <span className={`absolute inset-x-0 bottom-0 flex items-center justify-center ${size === "tile" ? "max-[359px]:[zoom:.82]" : ""}`} style={{ top: size === "head" ? HEAD_FROM : 0 }}>
        <One.Provider value={one}>
          <Draw z={(x) => Math.round(x * k)} k={k} n={n} />
        </One.Provider>
      </span>
    </span>
  );
});
