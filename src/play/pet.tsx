"use client";

import { createContext, useContext, type CSSProperties } from "react";
import { BOT_FACE } from "../lib/faces";
import { inkOn } from "../lib/people";
import { faceUri } from "../new/ui/face-art";
import { COMPUTERS } from "./computers";
import type { Me } from "./keep";

/** Who you are on this page: everything that draws a face reads it. */
export const MeContext = createContext<Me | null>(null);
/** Everybody else's, in a room: by their number in it. */
export const FacesContext = createContext<ReadonlyMap<string, { face: string; colour: string }>>(new Map());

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
/** Somebody's face, whoever's it is, or their initial where that's what they have. */
export const Face = ({ face, colour, size, name = "" }: { face: string | null; colour: string; size: number; name?: string }) =>
  face ? (
    // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
    <img data-face-of={name || undefined} data-seed={face} src={faceUri(face, colour, size)} alt="" draggable={false} width={size} height={size} className="block flex-none rounded-[3px]" />
  ) : (
    <span data-face-of={name || undefined} className="type-num grid flex-none place-items-center overflow-hidden rounded-[3px]" style={{ width: size, height: size, background: colour, color: inkOn(colour), fontSize: Math.round(size * 0.46) }} aria-hidden>
      {[...name.trim()][0]?.toUpperCase()}
    </span>
);

/** Someone's face. A computer's is a robot, each its own, which nobody else can be. */
export function Pet({ id, size = 34 }: { id: string; size?: number }) {
  const me = useContext(MeContext);
  const crowned = useContext(CrownContext).has(id);
  const face = useContext(FacesContext).get(id);
  const c = COMPUTERS.find((x) => x.id === id);
  // A place in a public lobby nobody's come to yet: a robot, and no name of its own till there's a table to be on.
  if (id.startsWith("seat:")) return <Face face={BOT_FACE} colour="#1a2030" size={size} />;
  const who = c ?? face ?? me;
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} data-pet={who?.face ?? ""} data-computer={c?.name} aria-hidden>
      {who ? <Face face={who.face} colour={who.colour} size={size} /> : <span className="absolute inset-0 block rounded-[3px] bg-[#39435a]" />}
      {crowned && <Crown size={size} />}
    </span>
  );
}
