"use client";

// A cast too big for faces (docs/BACKLOG.md 778): Beast Games starts with 196 people and nobody's photo is anywhere, and four screens of initials say
// nothing. Past two dozen with hardly a photo among them they're names, in order, a first few and then everybody.
import { useState } from "react";
import { called } from "@/lib/game/cast-name.js";
import { FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";

/** Whether these are better read as names: more than two dozen, and fewer than one in four with a photo. */
export const isCrowd = (people: { photo: string | null }[]): boolean => people.length > 24 && people.filter((p) => p.photo).length * 4 < people.length;

/** Their names, three across, A to Z. `line`: what's said under one (how they left). */
export function Crowd<T extends { name: string }>({ people, onOpen, first = 24, line, label }: { people: T[]; onOpen?: (p: T) => void; first?: number; line?: (p: T) => string | null; label: string }) {
  const [all, setAll] = useState(false);
  // Two with one first name go by both: "Aida Djondo", "Aida Alens Colindres".
  const twice = new Set(people.map((p) => called(p.name)).filter((n, i, xs) => xs.indexOf(n) !== i));
  const say = (p: T) => (twice.has(called(p.name)) ? p.name : called(p.name));
  const sorted = [...people].sort((a, b) => called(a.name).localeCompare(called(b.name)));
  const shown = all || sorted.length <= first + 6 ? sorted : sorted.slice(0, first);
  return (
    <div data-crowd={people.length}>
      <div className="grid grid-cols-3 gap-x-3">
        {shown.map((p) => {
          const under = line?.(p) ?? null;
          const body = (
            <>
              <b className="type-row block">
                <FitName px={15}>{say(p)}</FitName>
              </b>
              {under && <small className="block truncate text-detail text-muted-foreground">{under}</small>}
            </>
          );
          return onOpen ? (
            <button key={p.name} type="button" data-cast={called(p.name)} aria-label={p.name} onClick={() => onOpen(p)} className="nd-press min-h-11 min-w-0 border-b border-border py-2 text-left">
              {body}
            </button>
          ) : (
            <div key={p.name} data-cast={called(p.name)} className="min-h-11 min-w-0 border-b border-border py-2">
              {body}
            </div>
          );
        })}
      </div>
      {shown.length < sorted.length && (
        <Btn wide className="mt-3 h-11" data-crowd-all onClick={() => setAll(true)}>
          {label}
        </Btn>
      )}
    </div>
  );
}
