import { createContext, useContext } from "react";
import { animalSrc } from "@/lib/animals";
import { lookOf } from "./night";

const PHOTO: Record<string, string> = { "g:lena": "/test-art/guests/priya.jpg" };
/** Whoever won the lobby's trivia (trivia.ts crownsOf): a crown on their animal for the rest of the night, everywhere it's drawn. */
export const Crowned = createContext<ReadonlySet<string>>(new Set());

/** Drawn to sit on a head at any size: five points of it, no smaller than reads at 20 px. */
export const Crown = ({ size, land = false }: { size: number; land?: boolean }) => (
  <svg viewBox="0 0 24 17" width={size * 0.66} height={(size * 0.66 * 17) / 24} aria-hidden data-crown className={`absolute left-1/2 z-10 ${land ? "gl-crown" : ""}`} style={{ top: -size * 0.3, marginLeft: -size * 0.33, transform: "rotate(-7deg)" }}>
    <path d="M2 15.5 L1 4.5 L7 9 L12 1.5 L17 9 L23 4.5 L22 15.5 Z" fill="#ffcf4d" stroke="#241a04" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M3.4 12.2 H20.6" stroke="#b7811b" strokeWidth="1.5" />
  </svg>
);

/** Someone in the room: their animal on their colour (ui/bars.tsx Avatar's square, drawn here so a hundred people have a hundred). */
export function Pet({ id, size = 34, photo = false, crown = false }: { id: string; name?: string; size?: number; /** Among friends, someone's own picture; strangers only ever see an animal. */ photo?: boolean; /** Just put on. */ crown?: boolean }) {
  const l = lookOf(id);
  const crowned = useContext(Crowned).has(id) || crown;
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} data-pet={l.animal} aria-hidden>
      <span className="absolute inset-0 block overflow-hidden rounded-[3px]" style={{ background: l.colour }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships, or the lab's stand-in photo */}
        <img src={(photo && PHOTO[id]) || animalSrc(l.animal)} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
      </span>
      {crowned && <Crown size={size} land={crown} />}
    </span>
  );
}
