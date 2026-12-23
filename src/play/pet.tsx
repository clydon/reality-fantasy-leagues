"use client";

import { createContext, useContext } from "react";
import { animalSrc } from "./base";
import { COMPUTERS } from "./computers";
import type { Me } from "./keep";

/** Who you are on this page: everything that draws a face reads it. */
export const MeContext = createContext<Me | null>(null);
/** Everybody else's, in a room: by their number in it. */
export const FacesContext = createContext<ReadonlyMap<string, { animal: string; colour: string }>>(new Map());

/** An animal on a colour, whoever's it is. */
export const Face = ({ animal, colour, size }: { animal: string; colour: string; size: number }) => (
  <span className="block flex-none overflow-hidden rounded-[3px]" style={{ width: size, height: size, background: colour }} aria-hidden>
    {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the page ships */}
    <img src={animalSrc(animal)} alt="" draggable={false} className="size-full" />
  </span>
);

/** Whoever has your animal wears this one instead. */
const SPARE = "sloth";

/** Someone's animal on their colour. A computer has its own, and a robot at its corner wherever there's room to see one: beside a person it's
 *  never taken for another. */
export function Pet({ id, size = 34 }: { id: string; size?: number }) {
  const me = useContext(MeContext);
  const face = useContext(FacesContext).get(id);
  const c = COMPUTERS.find((x) => x.id === id);
  const animal = c ? (c.animal === me?.animal ? SPARE : c.animal) : (face?.animal ?? me?.animal ?? null);
  const robot = Math.min(26, Math.max(12, Math.round(size * 0.44)));
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} data-pet={animal ?? ""} data-computer={c?.name} aria-hidden>
      <span className="absolute inset-0 block overflow-hidden rounded-[3px]" style={{ background: c?.colour ?? face?.colour ?? me?.colour ?? "#39435a" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the page ships */}
        {animal && <img src={animalSrc(animal)} alt="" draggable={false} className="absolute inset-0 size-full" />}
      </span>
      {c && size >= 22 && (
        <span className="absolute -bottom-1 -right-1 grid place-items-center rounded-[2px] bg-[#0b0e15]" style={{ width: robot, height: robot }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
          <img src={animalSrc("robot")} alt="" draggable={false} className="size-[86%]" />
        </span>
      )}
    </span>
  );
}
