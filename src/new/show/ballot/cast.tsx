"use client";

// An award show's own nominees as its picture: four of them, in leaning panels, as they'd be across the top of anything about it.
/* eslint-disable @next/next/no-img-element -- TMDB's pictures, in the sizes they come in */
import { sized } from "./pictures";
import "./ballot.css";

export function Cast({ faces, n = 4, large = true }: { faces: { name: string; photo: string }[]; n?: number; large?: boolean }) {
  const of = faces.slice(0, n), w = 100 / Math.max(1, of.length);
  return (
    <span aria-hidden data-ballot-cast={of.length} className="absolute inset-0 block overflow-hidden bg-card">
      {of.map((p, i) => (
        <span key={p.name} className="absolute inset-y-0 block overflow-hidden" style={{ left: `calc(${i * w}% - ${i ? 21 : 0}px)`, width: `calc(${w}% + ${i === 0 || i === of.length - 1 ? 21 : 40}px)`, clipPath: `polygon(${i ? 42 : 0}px 0,100% 0,calc(100% - ${i === of.length - 1 ? 0 : 40}px) 100%,0 100%)` }}>
          <img src={sized(p.photo, large ? "h632" : "w342") ?? p.photo} alt="" draggable={false} className="size-full object-cover" style={{ objectPosition: "50% 10%" }} />
        </span>
      ))}
    </span>
  );
}
