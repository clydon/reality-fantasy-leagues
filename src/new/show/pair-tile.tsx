"use client";

// Two who play as one, as one tile (docs/design-round/every-show.md, 7; lib/game/pairs.ts): their two faces side by side with nothing between them, and
// the pair's name once under them. Each face is that person's own door. Drawn by every page that lists a cast by its groups: Tonight's roster, Cast, an
// episode you haven't seen, and the night the pairs are made.
import type { ReactNode } from "react";
import { FitName } from "../ui/fit-line";
import { asNamed, pairName } from "@/lib/game/pairs";

export interface PairOf {
  /** The pair, as the season names it. */
  name: string;
  people: { name: string; first: string; photo: string | null; yours?: boolean; /** Under the pair's name, that person's own ("6 points"). */ line?: string | null }[];
}

export function PairTile({ pair, onOpen, aspect = "aspect-square", px = 13, sub }: { pair: PairOf; onOpen?: (name: string) => void; aspect?: string; /** The name's size, in pixels. */ px?: number; sub?: ReactNode }) {
  const people = asNamed(pair.name, pair.people);
  const lines = people.filter((p) => p.line).map((p) => (people.length > 1 ? `${p.first} ${p.line}` : p.line));
  return (
    <div data-pair={pair.name} className="min-w-0">
      <span className="flex overflow-hidden rounded-[3px] bg-secondary">
        {people.map((p) => {
          const face = (
            <>
              {p.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
                <img src={p.photo} alt="" className="absolute inset-0 size-full object-cover object-top" />
              ) : (
                <span className="type-caption absolute inset-0 grid place-items-center text-muted-foreground">{p.first.slice(0, 1)}</span>
              )}
              {p.yours && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
            </>
          );
          const cls = `relative block min-w-0 flex-1 ${aspect}`;
          return onOpen ? (
            <button key={p.name} type="button" data-cast={p.first} aria-label={`${p.name}${p.yours ? ", yours" : ""}, in a pair: ${pair.name}`} onClick={() => onOpen(p.name)} className={`nd-press ${cls}`}>
              {face}
            </button>
          ) : (
            <span key={p.name} className={cls}>
              {face}
            </span>
          );
        })}
      </span>
      <b className="mt-1 block text-detail font-semibold leading-tight">
        <FitName px={px}>{pairName(pair.name, people.map((p) => p.first))}</FitName>
      </b>
      {(lines.length > 0 || sub) && <small className="type-small block leading-tight text-muted-foreground">{lines.length ? lines.join(" · ") : sub}</small>}
    </div>
  );
}
