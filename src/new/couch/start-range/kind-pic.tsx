"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Mic, Trophy, X } from "lucide-react";
import { Avatar } from "../../ui/bars";
import { Face } from "../../show/parts";
import { usePic } from "../gallery-bold/pictures";
import { Pictogram } from "../gallery-bold/icons";

// What you do in each kind of game, drawn small (docs/design-round/start-range-shape.md): the season's own faces doing the thing (a team
// with its bench dimmed, bars as long as each one lasted, a price on a head), the couch's own animals where the game is between you. No two
// look alike, so a row of them reads before its names do. A kind with no picture of its own keeps its pictogram, which no other kind has.
// The people are who's left as far as you've seen (PicProvider's), never past your mark.

const H = 48;

function Head({ i, size = 26, dim = false }: { i: number; size?: number; dim?: boolean }) {
  const c = usePic();
  const f = c.faces.length ? c.faces[i % c.faces.length] : null;
  return (
    <span className={`relative block flex-none overflow-hidden rounded-[3px] bg-foreground/[0.1] ${dim ? "opacity-35 grayscale" : ""}`} style={{ width: size, height: size }}>
      <Face src={f?.photo ?? null} name={f?.name} loading="lazy" className="size-full object-cover object-[50%_18%] text-detail" />
    </span>
  );
}
/** One of you. A couch of one is drawn with somebody to come. */
function You({ i, size = 26 }: { i: number; size?: number }) {
  const c = usePic();
  const p = c.couch[i];
  if (!p || /^seat-/.test(p.id)) return <span className="block flex-none rounded-[3px] bg-foreground/[0.14]" style={{ width: size, height: size }} />;
  return <Avatar id={p.id} name={p.name} size={size} bot={p.bot} />;
}
const Num = ({ children, className = "", size }: { children: ReactNode; className?: string; size?: number }) => (
  <b className={`type-num leading-none ${className}`} style={size ? { fontSize: size } : undefined}>
    {children}
  </b>
);
const Heart = ({ on = true, size = 22 }: { on?: boolean; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={on ? "fill-live" : "fill-none stroke-foreground/45"} strokeWidth={2}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
  </svg>
);
const Bar = ({ w, className = "bg-foreground/30", h = 5 }: { w: number; className?: string; h?: number }) => <i className={`flex-none rounded-full ${className}`} style={{ width: w, height: h }} />;
/** How long somebody lasted: a bar that ends in their face. */
const Lasted = ({ i, w }: { i: number; w: number }) => (
  <span className="flex items-center">
    <Bar w={w} className="bg-foreground/45" />
    <Head i={i} size={16} />
  </span>
);

const PICS: Record<string, () => ReactNode> = {
  // Pick a team
  outlast: () => (
    <span className="flex flex-col items-start gap-[2px]">
      <Lasted i={0} w={46} />
      <Lasted i={1} w={18} />
      <Lasted i={2} w={32} />
    </span>
  ),
  fantasy: () => (
    <span className="flex flex-col items-center gap-[3px]">
      <span className="flex gap-[3px]">
        <Head i={3} size={27} />
        <Head i={4} size={27} />
        <Head i={5} size={27} />
      </span>
      <span className="flex gap-[3px]">
        <Head i={6} size={18} dim />
        <Head i={7} size={18} dim />
      </span>
    </span>
  ),
  cap: () => (
    <span className="flex items-end gap-1.5">
      {(
        [
          [4, "$34"],
          [2, "$21"],
        ] as [number, string][]
      ).map(([i, t]) => (
        <span key={i} className="flex flex-col items-center gap-[3px]">
          <Head i={i} size={32} />
          <span className="type-num rounded-[2px] bg-foreground px-1 text-badge leading-[15px] text-background">{t}</span>
        </span>
      ))}
    </span>
  ),
  draft: () => (
    <span className="flex gap-[3px]">
      <Head i={2} size={30} />
      <Head i={5} size={30} />
      <Head i={7} size={30} />
    </span>
  ),
  bestball: () => (
    <span className="flex items-end gap-[4px]">
      {[30, 14, 46, 9, 37].map((h, i) => (
        <i key={i} className={`w-[11px] rounded-t-[2px] ${h > 20 ? "bg-foreground" : "bg-foreground/25"}`} style={{ height: h }} />
      ))}
    </span>
  ),
  hat: () => (
    <span className="relative block h-[50px] w-[54px]">
      <span className="absolute left-1/2 top-0 -translate-x-1/2 -rotate-6">
        <Head i={5} size={28} />
      </span>
      <svg viewBox="0 0 54 30" className="absolute inset-x-0 bottom-0 fill-foreground" width={54} height={30}>
        <path d="M11 2h32l-3 21H14z" />
        <rect x="2" y="0" width="50" height="6" rx="3" />
      </svg>
    </span>
  ),
  auction: () => (
    <span className="flex items-center gap-2">
      <Head i={8} size={40} />
      <span className="flex flex-col gap-[3px]">
        <Num size={21}>22</Num>
        <Num size={14} className="text-foreground/45 line-through">
          19
        </Num>
      </span>
    </span>
  ),
  // Each episode
  pool: () => (
    <span className="flex items-center gap-[3px]">
      <Head i={4} size={24} dim />
      <Head i={0} size={44} />
      <Head i={3} size={24} dim />
    </span>
  ),
  sheet: () => (
    <span className="flex flex-col gap-[5px]">
      {[34, 46, 26].map((w, i) => (
        <span key={i} className="flex items-center gap-[6px]">
          <span className={`grid size-[14px] place-items-center rounded-[3px] ${i < 2 ? "bg-foreground text-background" : "outline-[1.5px] -outline-offset-[1.5px] outline-foreground/50"}`}>{i < 2 && <Check className="size-2.5" strokeWidth={5} />}</span>
          <Bar w={w} />
        </span>
      ))}
    </span>
  ),
  picks: () => (
    <span className="flex items-center gap-2">
      <Head i={2} size={40} />
      <Num size={24}>+6</Num>
    </span>
  ),
  lives: () => (
    <span className="flex gap-1">
      <Heart size={34} />
      <Heart size={34} on={false} />
    </span>
  ),
  confidence: () => (
    <span className="flex flex-col gap-[2px]">
      {[5, 1, 7].map((f, i) => (
        <span key={f} className="flex items-center gap-1.5">
          <Num size={14} className="w-2.5">
            {3 - i}
          </Num>
          <Head i={f} size={15} />
          <Bar w={34 - i * 11} className="bg-foreground/60" />
        </span>
      ))}
    </span>
  ),
  overunder: () => (
    <span className="flex items-center gap-1.5">
      <Num size={34}>5.5</Num>
      <span className="flex flex-col">
        <ArrowUp className="size-[18px]" strokeWidth={3} />
        <ArrowDown className="size-[18px] text-foreground/45" strokeWidth={3} />
      </span>
    </span>
  ),
  majority: () => (
    <span className="flex items-center gap-1.5">
      <span className="flex gap-[2px]">
        <You i={0} size={24} />
        <You i={1} size={24} />
      </span>
      <span className="text-body font-extrabold">=</span>
      <Head i={3} size={28} />
    </span>
  ),
  norepeat: () => (
    <span className="flex items-center gap-1">
      {[1, 2, 3].map((i) => (
        <span key={i} className="relative">
          <Head i={i} size={i === 3 ? 34 : 24} dim={i < 3} />
          {i < 3 && <X className="absolute inset-0 m-auto size-5" strokeWidth={3} />}
        </span>
      ))}
    </span>
  ),
  host: () => (
    <span className="flex items-center gap-1.5">
      <You i={0} size={36} />
      <Mic className="size-6" strokeWidth={2.5} />
    </span>
  ),
  // Bets
  bank: () => (
    <span className="flex items-end gap-1.5">
      {[4, 6, 3].map((n) => (
        <span key={n} className="flex flex-col-reverse gap-[2px]">
          {Array.from({ length: n }, (_, k) => (
            <Bar key={k} w={20} h={6} className={k === n - 1 ? "bg-foreground" : "bg-foreground/40"} />
          ))}
        </span>
      ))}
    </span>
  ),
  double: () => <Num size={44}>×2</Num>,
  pot: () => (
    <svg viewBox="0 0 48 48" width={48} height={48}>
      {[0, 1, 2].map((i) => (
        <path key={i} d="M24 24V3a21 21 0 0118.2 31.5z" transform={`rotate(${i * 120} 24 24) translate(1.4 -1.2)`} className={i ? "fill-foreground/35" : "fill-foreground"} />
      ))}
    </svg>
  ),
  jackpot: () => (
    <span className="flex items-end gap-1">
      {[13, 18, 25, 36].map((s, i) => (
        <Num key={s} size={s} className={i === 3 ? "" : "opacity-45"}>
          {(i + 1) * 5}
        </Num>
      ))}
    </span>
  ),
  parlay: () => (
    <span className="flex items-center">
      <Head i={6} size={26} />
      <i className="h-[3px] w-2 bg-foreground/60" />
      <Head i={9} size={26} />
      <Num size={24} className="ml-1.5">
        ×3
      </Num>
    </span>
  ),
  // Guess the season
  seasonpred: () => (
    <span className="flex items-center gap-1.5">
      <Head i={1} size={42} />
      <Trophy className="size-7" strokeWidth={2.25} />
    </span>
  ),
  bootorder: () => (
    <span className="flex items-end gap-[3px]">
      {[8, 6, 4, 0].map((f, i) => (
        <span key={f} className="flex flex-col items-center gap-[2px]">
          <Head i={f} size={15 + i * 4} dim={i === 0} />
          <Num size={12} className="text-foreground/70">
            {i + 1}
          </Num>
        </span>
      ))}
    </span>
  ),
  pairs: () => (
    <span className="flex items-center gap-1.5">
      <Head i={2} size={36} />
      <span className="text-num font-extrabold leading-none">›</span>
      <Head i={7} size={26} dim />
    </span>
  ),
  most: () => (
    <span className="flex items-end gap-[5px]">
      {(
        [
          [4, 12],
          [9, 34],
          [5, 6],
        ] as [number, number][]
      ).map(([f, h], i) => (
        <span key={f} className="flex flex-col items-center">
          <Head i={f} size={17} dim={i !== 1} />
          <i className={`w-[17px] ${i === 1 ? "bg-foreground" : "bg-foreground/25"}`} style={{ height: h }} />
        </span>
      ))}
    </span>
  ),
  // With a twist
  h2h: () => (
    <span className="flex items-center gap-1.5">
      <You i={0} size={34} />
      <span className="type-caption text-body text-foreground/70">vs</span>
      <You i={1} size={34} />
    </span>
  ),
  guillotine: () => (
    <span className="flex flex-col gap-[3px]">
      <span className="flex items-center gap-1">
        <You i={1} size={20} />
        <Bar w={36} h={6} className="bg-foreground" />
      </span>
      <i className="h-[2px] w-[62px] bg-live" />
      <span className="flex items-center gap-1 opacity-40">
        <You i={2} size={20} />
        <Bar w={18} h={6} className="bg-foreground" />
      </span>
    </span>
  ),
  traitors: () => (
    <span className="flex items-center gap-[3px]">
      <You i={0} size={26} />
      <span className="grid size-[32px] place-items-center rounded-[3px] bg-foreground text-background">
        <Pictogram id="traitors" className="size-6" />
      </span>
      <You i={2} size={26} />
    </span>
  ),
  coop: () => (
    <span className="flex flex-col items-center gap-[3px]">
      <span className="flex gap-[2px]">
        {[0, 1, 2].map((i) => (
          <You key={i} i={i} size={24} />
        ))}
      </span>
      <span className="flex">
        {[0, 1, 2].map((i) => (
          <Heart key={i} size={18} on={i < 2} />
        ))}
      </span>
    </span>
  ),
  teams: () => (
    <span className="flex items-center gap-2">
      <span className="flex gap-[2px] rounded-[4px] bg-foreground/[0.14] p-[4px]">
        <You i={0} size={21} />
        <You i={1} size={21} />
      </span>
      <span className="flex gap-[2px] rounded-[4px] bg-foreground/[0.14] p-[4px]">
        <You i={2} size={21} />
      </span>
    </span>
  ),
};

/** A kind's picture, in a box of one height so a row of them sits on one line. */
export function KindPic({ id, icon, className = "" }: { id: string; icon?: string; className?: string }) {
  const draw = PICS[id] as (() => ReactNode) | undefined;
  return (
    <span aria-hidden data-kind-pic={draw ? "scene" : "mark"} className={`flex items-center justify-center ${className}`} style={{ height: H }}>
      {draw ? draw() : <Pictogram id={icon ?? id} className="size-11" />}
    </span>
  );
}
