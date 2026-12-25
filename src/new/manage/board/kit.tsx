"use client";

// The small pieces a game's settings are drawn with (docs/design-round/game-board-shape.md): somebody playing, somebody you could have, a number, a heart, a blank. Who's in them comes
// from the server as `BoardPictures` (lib/game/game-board.ts), whose rule holds here: what a picture says of somebody is so, or it's nobody.
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { User } from "lucide-react";
import type { BoardFace, BoardPerson, BoardPictures } from "@/lib/game/game-board";
import type { LeverWords } from "@/lib/game/game-levers";
import { Pictogram } from "../../couch/gallery-bold/icons";
import { Face } from "../../show/parts";
import { teamField } from "../../sports/team-field";
import { Avatar } from "../../ui/bars";

export interface Board {
  p: BoardPictures;
  sport: boolean;
  /** The show's own words for an episode and a tribe, and the sport's for its start. */
  words: LeverWords & { start?: string | null };
}
const NOBODY: Board = { p: { people: [], team: [], others: [] }, sport: false, words: { part: "episode", parts: "episodes" } };
const Ctx = createContext<Board | null>(null);
export const BoardWorld = Ctx.Provider;
export const useBoard = (): Board => useContext(Ctx) ?? NOBODY;
/** Somebody still in, whoever: for a picture that says nothing of them. */
export const someOf = ({ p }: Board, i: number): BoardFace | null => {
  const all = p.others.length ? p.others : p.team.filter((f): f is NonNullable<typeof f> => !!f && !f.out);
  return all.length ? all[i % all.length] : null;
};
export const useSome = (i: number): BoardFace | null => someOf(useBoard(), i);
/** The first of yours that's still in. */
export const firstOf = ({ p }: Board): BoardPictures["team"][number] => p.team.find((f) => f && !f.out) ?? null;

// ---------- somebody ----------

/** Out: the red stroke, as everywhere. */
export const Stroke = () => (
  <svg aria-hidden viewBox="0 0 10 10" preserveAspectRatio="none" className="absolute inset-0 size-full text-live">
    <line x1="0" y1="9" x2="10" y2="1" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="3" />
  </svg>
);

/** One of you; nobody: their square, empty. `out`: knocked out. */
export const Person = ({ who, size = 28, ring = false, dim = false, out = false }: { who: BoardPerson | null; size?: number; ring?: boolean; dim?: boolean; out?: boolean }) => (
  <span className={`relative block flex-none ${(dim || out) && who ? "opacity-40 grayscale" : ""} ${ring ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
    {who ? (
      <Avatar id={who.userId ?? who.id} name={who.name} size={size} bot={!!who.bot} />
    ) : (
      <span className="grid place-items-center rounded-[3px] bg-foreground/[.1] text-muted-foreground" style={{ width: size, height: size }}>
        <User aria-hidden style={{ width: size * 0.62, height: size * 0.62 }} strokeWidth={2.25} />
      </span>
    )}
    {out && <Stroke />}
  </span>
);

/** Somebody you could have: a castaway's photo, or a player on their team's colour. Nobody: a blank of the same size. */
export function Cast({ face, w, h, dim = false, out = false, className = "", style, children }: { face: BoardFace | null | undefined; w?: number | string; h?: number | string; dim?: boolean; /** Struck out: only somebody they've seen go, else the blank is. */ out?: boolean; className?: string; style?: CSSProperties; children?: ReactNode }) {
  const { sport } = useBoard();
  const grey = out || face?.out ? "opacity-55 grayscale" : dim ? "opacity-40 grayscale" : "";
  const struck = (out || !!face?.out) && <Stroke />;
  if (!face)
    return (
      <Blank w={w} h={h} className={`relative overflow-hidden ${className}`}>
        <User aria-hidden className="h-[46%] max-h-9 w-auto opacity-70" strokeWidth={2.25} />
        {struck}
        {children}
      </Blank>
    );
  return (
    <span className={`relative block overflow-hidden rounded-[3px] bg-secondary ${className}`} style={{ width: w, height: h, ...(sport ? { background: teamField(face.colour, "lit") } : {}), ...style }}>
      <Face src={face.photo} name={face.name} className={sport && face.photo ? `!absolute inset-x-0 bottom-0 mx-auto h-[92%] w-[132%] max-w-none -translate-x-[12%] !object-top ${grey}` : `size-full !object-[50%_16%] text-row ${grey}`} />
      {struck}
      {children}
    </span>
  );
}
/** Nobody yet. */
export const Blank = ({ w, h, children, className = "" }: { w?: number | string; h?: number | string; children?: ReactNode; className?: string }) => (
  <span className={`grid place-items-center rounded-[3px] bg-foreground/[.1] text-muted-foreground ${className}`} style={{ width: w, height: h }}>
    {children}
  </span>
);

// ---------- marks ----------

export const Num = ({ children, size = 34, className = "" }: { children: ReactNode; size?: number; className?: string }) => (
  <b className={`type-num leading-none ${className}`} style={{ fontSize: size }}>
    {children}
  </b>
);
export const Heart = ({ on = true, size = 26 }: { on?: boolean; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={`flex-none ${on ? "fill-live" : "fill-foreground/20"}`}>
    <path d="M12 20.500s-8-4.900-8-11A4.600 4.600 0 0112 6.700a4.600 4.600 0 018 2.800c0 6.100-8 11-8 11z" />
  </svg>
);
export const Icon = ({ id, size = 34, className = "" }: { id: string; size?: number; className?: string }) => (
  <span className={`block flex-none ${className}`} style={{ width: size, height: size }}>
    <Pictogram id={id} className="size-full" />
  </span>
);
export const Tick = ({ size = 18 }: { size?: number }) => (
  <span className="grid flex-none place-items-center rounded-full bg-good text-good-foreground" style={{ width: size, height: size }}>
    <svg viewBox="0 0 12 12" width={size * 0.62} height={size * 0.62} aria-hidden>
      <path d="M2 6.500l2.700 2.700L10 3.500" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);
export const Chips = ({ size = 40 }: { size?: number }) => (
  <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden className="flex-none">
    {([[30, "#5089c9"], [23, "#f3f6fb"], [16, "#e35d6a"]] as const).map(([y, c]) => (
      <g key={y}>
        <ellipse cx="22" cy={y + 4} rx="17" ry="8" fill="rgba(0,0,0,.45)" />
        <ellipse cx="22" cy={y + 3} rx="17" ry="8" fill={`color-mix(in oklab, ${c} 62%, black)`} />
        <ellipse cx="22" cy={y} rx="17" ry="8" fill={c} />
        {[-11, -5.5, 5.5, 11].map((x) => <ellipse key={x} cx={22 + x} cy={y} rx="1.900" ry="1.300" fill="rgba(0,0,0,.35)" />)}
      </g>
    ))}
  </svg>
);
