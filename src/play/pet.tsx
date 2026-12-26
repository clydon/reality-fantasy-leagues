"use client";

import { createContext, useContext, type CSSProperties } from "react";
import { animalSrc } from "./base";
import { COMPUTERS } from "./computers";
import type { Me } from "./keep";

/** Who you are on this page: everything that draws a face reads it. */
export const MeContext = createContext<Me | null>(null);
/** Everybody else's, in a room: by their number in it. */
export const FacesContext = createContext<ReadonlyMap<string, { animal: string; colour: string }>>(new Map());

/** Whoever has the paper crown: the lobby's best at trivia, and from half-time whoever's best at that. */
export const CrownContext = createContext<ReadonlySet<string>>(new Set());
/** The paper crown by itself: what trivia's for. Five points, a little crooked, no smaller than reads at 20 px. */
export const PaperCrown = ({ width, className = "", style, ...rest }: { width: number; className?: string; style?: CSSProperties; "data-crown"?: boolean }) => (
  <svg viewBox="0 0 24 17" width={width} height={(width * 17) / 24} aria-hidden className={className} style={{ transform: "rotate(-7deg)", ...style }} {...rest}>
    <path d="M2 15.5 L1 4.5 L7 9 L12 1.5 L17 9 L23 4.5 L22 15.5 Z" fill="#ffcf4d" stroke="#241a04" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M3.4 12.2 H20.6" stroke="#b7811b" strokeWidth="1.5" />
  </svg>
);
/** Sat on a head at any size. */
const Crown = ({ size }: { size: number }) => <PaperCrown data-crown width={size * 0.66} className="gl-crown absolute left-1/2 z-10" style={{ top: -size * 0.3, marginLeft: -size * 0.33 }} />;
/** A face on its colour, whoever's it is: drawn from what theirs is made of (animalSrc), or their initial where that's what they have. */
export const Face = ({ animal, colour, size, name = "" }: { animal: string | null; colour: string; size: number; name?: string }) => (
  <span data-face-of={name || undefined} className="type-num grid flex-none place-items-center overflow-hidden rounded-[3px] text-[#121018]" style={{ width: size, height: size, background: colour, fontSize: Math.round(size * 0.46) }} aria-hidden>
    {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the page ships */}
    {animal ? <img src={animalSrc(animal)} alt="" draggable={false} className="size-full" /> : [...name.trim()][0]?.toUpperCase()}
  </span>
);

/** Whoever has your animal wears this one instead. */
const SPARE = "sloth";

/** Someone's animal on their colour. A computer has its own, and a robot at its corner wherever there's room to see one: beside a person it's
 *  never taken for another. */
export function Pet({ id, size = 34 }: { id: string; size?: number }) {
  const me = useContext(MeContext);
  const crowned = useContext(CrownContext).has(id);
  const face = useContext(FacesContext).get(id);
  const c = COMPUTERS.find((x) => x.id === id);
  // A place in a public lobby nobody's come to yet: a robot, and no name of its own till there's a table to be on.
  if (id.startsWith("seat:")) return <Face animal="robot" colour="#1a2030" size={size} />;
  const animal = c ? (c.animal === me?.animal ? SPARE : c.animal) : (face?.animal ?? me?.animal ?? null);
  const robot = Math.min(26, Math.max(12, Math.round(size * 0.44)));
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} data-pet={animal ?? ""} data-computer={c?.name} aria-hidden>
      <span className="absolute inset-0 block overflow-hidden rounded-[3px]" style={{ background: c?.colour ?? face?.colour ?? me?.colour ?? "#39435a" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the page ships */}
        {animal && <img src={animalSrc(animal)} alt="" draggable={false} className="absolute inset-0 size-full" />}
      </span>
      {crowned && <Crown size={size} />}
      {c && size >= 22 && (
        <span className="absolute -bottom-1 -right-1 grid place-items-center rounded-[2px] bg-[#0b0e15]" style={{ width: robot, height: robot }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
          <img src={animalSrc("robot")} alt="" draggable={false} className="size-[86%]" />
        </span>
      )}
    </span>
  );
}
