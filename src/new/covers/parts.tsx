"use client";

// The pieces a cover's drawn with (cover.tsx): somebody you could pick, somebody you've seen go, one of you, a number, a heart, a tick.
import { facing, ground } from "@/lib/team-look/colours";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { User } from "lucide-react";
import { Face } from "../show/parts";
import { TeamMark } from "../sports/parts";
import { teamField } from "../sports/team-field";
import { Avatar } from "../ui/bars";
import { faceAt, seatAt, sized, type CoverFace, type CoverWorld } from "./cast";

export const EMPTY: CoverWorld = { sport: false, art: null, people: [], gone: [], couch: [], teams: [] };
const World = createContext<CoverWorld | null>(null);
/** Who and what the covers under it are drawn from (use-world.ts). */
export const CoverProvider = World.Provider;
export const useCovers = (): CoverWorld => useContext(World) ?? EMPTY;

/** One cover's own: where its people start, and how many bots make up its count. */
export const One = createContext<{ start: number; bots: number }>({ start: 0, bots: 0 });

/** Out: the red stroke, as everywhere. */
export const Stroke = () => (
  <svg aria-hidden viewBox="0 0 10 10" preserveAspectRatio="none" className="absolute inset-0 size-full text-live">
    <line x1="0" y1="9" x2="10" y2="1" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="3" />
  </svg>
);
const Nobody = ({ size = "46%" }: { size?: string }) => <User aria-hidden className="w-auto max-w-[70%] text-foreground/40" style={{ height: size }} strokeWidth={2.25} />;

type Box = { w?: number | string; h?: number | string; className?: string; style?: CSSProperties; children?: ReactNode };
function Person({ face, w = "100%", h = "100%", grey = false, struck = false, className = "", style, children }: Box & { face: CoverFace | null; grey?: boolean; struck?: boolean }) {
  const { sport, waiting } = useCovers();
  const dim = grey ? "opacity-55 grayscale" : "";
  const photo = sized(face?.photo ?? null);
  return (
    <span className={`relative grid place-items-center overflow-hidden rounded-[3px] ${face && !photo ? "[container-type:size]" : ""} ${face ? "bg-secondary" : "bg-[#2a3142]"} ${className}`} style={{ width: w, height: h, ...(sport && face ? { background: teamField(face.colour, "lit") } : {}), ...style }}>
      {!face ? (
        !waiting && <Nobody />
      ) : (
        <Face
          src={photo}
          name={face.name}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={sport && photo ? `!absolute inset-x-0 bottom-0 h-[94%] w-full !object-top ${dim}` : `!absolute inset-0 size-full !object-[50%_16%] ${photo ? "" : "text-[50cqmin]"} ${dim}`}
        />
      )}
      {struck && <Stroke />}
      {children}
    </span>
  );
}
/** The i-th you could pick on this cover. Nobody there to be them (a small cast, one not announced): a blank the same size. */
export function Pick({ i = 0, dim = false, ...box }: Box & { i?: number; dim?: boolean }) {
  const { people } = useCovers();
  const { start } = useContext(One);
  return <Person face={faceAt(people, start, i)} grey={dim} {...box} />;
}
/** The i-th you've seen go, struck out; before anybody has, nobody is: a struck blank. */
export function Gone({ i = 0, ...box }: Box & { i?: number }) {
  const { gone } = useCovers();
  const { start } = useContext(One);
  const face = faceAt(gone, gone.length ? start % gone.length : 0, i);
  return <Person face={face} grey struck {...box} />;
}
/** The i-th one's own team's colour, what a cover of them alone stands on. */
export function useTheirs(i: number): string {
  const { people, teams } = useCovers();
  const { start } = useContext(One);
  return teamField(faceAt(people, start, i)?.colour ?? teams[0]?.color ?? null, "lit");
}
/** What the i-th has made so far, or nothing where there's nothing to say. */
export function usePoints(of: number[]): (number | null)[] {
  const { people } = useCovers();
  const { start } = useContext(One);
  return of.map((i) => faceAt(people, start, i)?.points ?? null);
}

/** The i-th of you; -1: a bot. */
export function You({ i = 0, size = 28, cut = false, dim = false }: { i?: number; size?: number; cut?: boolean; dim?: boolean }) {
  const { couch } = useCovers();
  const { bots } = useContext(One);
  const who = i < 0 ? { id: "bot-1", name: "Bot", bot: true } : seatAt(couch, bots, i);
  return (
    <span className="relative block flex-none">
      <span className={`block ${(cut || dim) && who ? "opacity-40 grayscale" : ""}`}>
        {who ? (
          <Avatar id={who.id} name={who.name} size={size} bot={who.bot} />
        ) : (
          <span className="grid place-items-center rounded-[3px] bg-[#39425a]" style={{ width: size, height: size }}>
            <Nobody size="62%" />
          </span>
        )}
      </span>
      {cut && <Stroke />}
    </span>
  );
}
/** One of tonight's two teams. */
/** `field`: on its own team's half of a picture, with no square of its own. */
export function Team({ i, size = 40, field = false }: { i: number; size?: number; field?: boolean }) {
  const t = useFaced()[i];
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }}>
      <span className="absolute left-1/2 top-1/2 block" style={{ transform: `translate(-50%, -50%) scale(${size / 40})` }}>
        <TeamMark abbr={t?.abbr ?? "?"} color={t?.color ?? null} alt={t?.alt} size="md" team={t?.key ?? null} on={field ? ground(t) : null} />
      </span>
    </span>
  );
}
export const useField = (i: number) => ground(useFaced()[i]);
/** Tonight's two in the colours they face each other in. */
const useFaced = () => ((t) => (t.length === 2 ? facing(t[0], t[1]) : t))(useCovers().teams);

export const Num = ({ children, size = 34, className = "" }: { children: ReactNode; size?: number; className?: string }) => (
  <b className={`type-num leading-none ${className}`} style={{ fontSize: size }}>
    {children}
  </b>
);
export const Big = ({ children, size, className = "" }: { children: ReactNode; size: number; className?: string }) => (
  <b className={`type-score leading-none ${className}`} style={{ fontSize: size }}>
    {children}
  </b>
);
export const Heart = ({ on = true, size = 26 }: { on?: boolean; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={`flex-none ${on ? "fill-live" : "fill-foreground/20"}`}>
    <path d="M12 20.500s-8-4.900-8-11A4.600 4.600 0 0112 6.700a4.600 4.600 0 018 2.800c0 6.100-8 11-8 11z" />
  </svg>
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
        {[-11, -5.5, 5.5, 11].map((x) => (
          <ellipse key={x} cx={22 + x} cy={y} rx="1.900" ry="1.300" fill="rgba(0,0,0,.35)" />
        ))}
      </g>
    ))}
  </svg>
);
/** Side by side, edge to edge. */
export const Row = ({ n, dim = [], from = 0, children }: { n: number; dim?: number[]; from?: number; children?: (x: number) => ReactNode }) => (
  <span className="flex size-full">
    {Array.from({ length: n }, (_, x) => (
      <span key={x} className="relative min-w-0 flex-1 overflow-hidden">
        <Pick i={from + x} className={`!rounded-none ${dim.includes(x) ? "opacity-40" : ""}`} />
        {children?.(x)}
      </span>
    ))}
  </span>
);
/** What stands on the foot of a face. */
export const Foot = ({ children }: { children: ReactNode }) => <span className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-gradient-to-t from-background/95 to-transparent pb-[5%] pt-[16%]">{children}</span>;
export const Plate = ({ children, size }: { children: ReactNode; size: number }) => (
  <b className="type-num absolute inset-x-0 bottom-0 bg-background/85 py-[3px] text-center leading-none" style={{ fontSize: size }}>
    {children}
  </b>
);
/** On the middle of a cover, over the people. */
export const Badge = ({ children, size }: { children: ReactNode; size: number }) => (
  <span className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background" style={{ width: size, height: size }}>
    {children}
  </span>
);
