"use client";

// How it plays (PLAN-create-a-game.md B5b, decisions 46 to 49; the page spec is docs/design-round/create-a-game-b5b-spec.md): a game
// learnt without opening it. A sheet over Start a game with two depths: the glance, one strip of up to four beats drawn from the
// spec's parts (Once · Before · During · To win, the bracket over what repeats every episode), then the read, the engine's own rules
// by when they happen (start-gallery/explain.js; describe.js tags each rule). Set it up is the one live thing (PFD R1): the drawings
// are still, outlined, with no ▾, and a tap on one scrolls to its part of the read (every tap answers). ‹ › and a sideways swipe
// step through the chip's or the category's games (the sheet's stepper, as a player's sheet steps through the table).
// Real faces only in moves (who you'd draft, start or pick), in the cast's alphabetical order, never beside a result: results are
// tokens (PFD R4). A dashed game (coming, or needing something) opens here too, and says why in plain words, never a code.

import { type ReactNode } from "react";
import { ArrowLeftRight, ArrowRight, ArrowUpDown, Check, Flag, Table, TrendingUp, User } from "lucide-react";
import type { Beat } from "@/lib/game/start-gallery/explain.js";
import { Face } from "../../show/parts";
import { SEAT_COLOURS } from "./pictures";

export type HowPeople = { name: string; photo: string | null }[];

// ---------- the drawings: still, outlined; a mark (a bar, a pip, a tick) may be filled ----------

const Tok = ({ children, on = false, className = "" }: { children: ReactNode; on?: boolean; className?: string }) => (
  <span className={`inline-grid h-6 min-w-[30px] place-items-center rounded-[7px] px-1.5 text-detail font-extrabold tabular-nums ${on ? "text-foreground shadow-[inset_0_0_0_1.5px_currentColor]" : "text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--color-edge)]"} ${className}`}>{children}</span>
);

function Person({ i, faces, size, ring }: { i: number; faces: HowPeople; size: number; ring?: string }) {
  const p = faces.length ? faces[i % faces.length] : null;
  const style = { width: size, height: size, boxShadow: `0 0 0 2px var(--color-secondary)${ring ? `, 0 0 0 4px ${ring}` : ""}` };
  return p ? (
    <Face src={p.photo} name={p.name} loading="lazy" className="flex-none rounded-full object-cover object-[50%_18%] text-badge" style={style} />
  ) : (
    <span className="grid flex-none place-items-center rounded-full bg-foreground/[0.08] text-muted-foreground" style={style}>
      <User className="size-3/5" aria-hidden />
    </span>
  );
}

const Heart = () => (
  <svg viewBox="0 0 24 24" className="size-5 flex-none fill-live" aria-hidden>
    <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
  </svg>
);

const Bars = ({ hs, lit, cut }: { hs: number[]; lit: number[]; cut?: number }) => (
  <span className="flex h-10 items-end gap-[3px]">
    {hs.map((h, i) =>
      h === 0 ? (
        <span key={i} className="w-2" />
      ) : (
        <i key={i} className={`relative w-[11px] rounded-t-[3px] ${lit.includes(i) ? "bg-foreground" : "bg-foreground/[0.14]"}`} style={{ height: h }}>
          {cut === i && <span className="absolute -inset-x-[3px] top-1/2 h-0.5 -rotate-[35deg] bg-live" />}
        </i>
      ),
    )}
  </span>
);

const TickDot = ({ big = false }: { big?: boolean }) => (
  <i className={`grid place-items-center rounded-full bg-good text-good-foreground ${big ? "size-[26px]" : "size-[18px]"}`}>
    <Check className={big ? "size-4" : "size-3"} strokeWidth={3.5} />
  </i>
);

export function Draw({ b, faces }: { b: Beat; faces: HowPeople }) {
  const n = typeof b.n === "number" ? b.n : null;
  switch (b.pic) {
    case "draft": {
      // At most four faces, so a strip's column holds them (a bigger team says its number in the words).
      const show = n && n > 5 ? 3 : Math.min(n ?? 3, 4);
      return (
        <>
          <span className="flex [&>*+*]:-ml-[7px]">{Array.from({ length: show }, (_, i) => <Person key={i} i={i} faces={faces} size={20} />)}</span>
          {n && n > 5 ? <Tok className="ml-1">+{n - 3}</Tok> : null}
        </>
      );
    }
    case "snake":
      return <span className="flex gap-1.5">{[0, 1, 2].map((i) => <Person key={i} i={i} faces={faces} size={17} ring={SEAT_COLOURS[i]} />)}</span>;
    case "dealt":
      return <span className="grid h-10 w-[30px] place-items-center rounded-[6px] font-extrabold text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--color-edge)]">?</span>;
    case "bid":
    case "buy":
      return (
        <span className="flex items-end">
          <Person i={3} faces={faces} size={34} />
          <Tok className="-ml-2 h-5 bg-secondary text-[12px]">{b.pic === "bid" ? 40 : 25}</Tok>
        </span>
      );
    case "grid":
      return (
        <span className="grid grid-cols-[repeat(5,8px)] gap-0.5">
          {Array.from({ length: 20 }, (_, i) => <i key={i} className={`size-2 rounded-[2px] ${[6, 13].includes(i) ? "bg-foreground" : "bg-foreground/[0.14]"}`} />)}
        </span>
      );
    case "ask":
      if (b.answer === "overUnder" && typeof b.line === "number")
        return (
          <>
            <span className="type-caption grid h-10 place-items-center rounded-[8px] px-2 text-[24px] tabular-nums shadow-[inset_0_0_0_1.5px_var(--color-edge)]">{b.line}</span>
            <ArrowUpDown className="size-[22px] text-muted-foreground" aria-hidden />
          </>
        );
      if (b.answer === "yesNo")
        return (
          <span className="flex gap-[3px]">
            <Tok>YES</Tok>
            <Tok>NO</Tok>
          </span>
        );
      if (b.answer === "person")
        return (
          <>
            <Person i={5} faces={faces} size={34} />
            <Tok>?</Tok>
          </>
        );
      return (
        <span className="flex flex-col gap-1">
          {Array.from({ length: Math.min(n ?? 2, 3) }, (_, i) => (
            <span key={i} className="flex items-center gap-1">
              <b className="grid size-[15px] place-items-center rounded-[4px] text-[10px] shadow-[inset_0_0_0_1.5px_var(--color-edge)]">?</b>
              <i className="h-[5px] w-[30px] rounded-full bg-foreground/[0.14]" />
            </span>
          ))}
        </span>
      );
    case "stages":
      return (
        <>
          <Tok>1</Tok>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
          <Tok>2</Tok>
        </>
      );
    case "trade":
      return <ArrowLeftRight className="size-[30px]" aria-hidden />;
    case "lineup": {
      const lit = Math.min(n ?? 3, 3);
      const bench = Math.min(Math.max((b.of ?? lit + 2) - (n ?? lit), 0), 2);
      return (
        <>
          <span className="flex [&>*+*]:-ml-1">{Array.from({ length: lit }, (_, i) => <Person key={i} i={i} faces={faces} size={20} ring="var(--color-foreground)" />)}</span>
          <span className="ml-1 flex gap-0.5">{Array.from({ length: bench }, (_, i) => <i key={i} className="size-2.5 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />)}</span>
        </>
      );
    }
    case "pick":
      return <Person i={4} faces={faces} size={36} ring="var(--color-foreground)" />;
    case "rank":
      return (
        <span className="flex flex-col gap-0.5 text-badge font-extrabold text-muted-foreground">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex items-center gap-1">
              {i + 1} <Person i={i + 6} faces={faces} size={15} />
            </span>
          ))}
        </span>
      );
    case "card":
    case "tick":
      return (
        <span className="grid grid-cols-[repeat(3,12px)] gap-[3px]">
          {[1, 0, 0, 0, 1, 0, 0, 0, b.pic === "tick" ? 1 : 0].map((t, i) => <i key={i} className={`size-3 rounded-[3px] ${t ? "bg-foreground" : "bg-foreground/[0.14]"}`} />)}
        </span>
      );
    case "moments":
    case "place":
      return (
        <span className="flex flex-col gap-[3px]">
          <Tok>{b.pic === "moments" ? "+3" : "+1"}</Tok>
          <Tok className="ml-3">+1</Tok>
        </span>
      );
    case "stats":
      return <Table className="size-[30px]" aria-hidden />;
    case "lives":
      return <span className="flex">{Array.from({ length: Math.min(n ?? 2, 4) }, (_, i) => <Heart key={i} />)}</span>;
    case "streak":
      return (
        <span className="flex gap-[3px]">
          <TickDot />
          <TickDot />
          <TickDot />
        </span>
      );
    case "right":
      return <TickDot big />;
    case "quarters":
      return (
        <span className="grid grid-cols-2 gap-[3px]">
          {["Q1", "Q2", "Q3", "F"].map((q) => (
            <Tok key={q} on={q === "Q2"} className="h-5 min-w-0 text-badge">
              {q}
            </Tok>
          ))}
        </span>
      );
    case "most":
      return <Bars hs={[22, 38, 15]} lit={[1]} />;
    case "h2h":
      return <Bars hs={[32, 22, 0, 18, 28]} lit={[0, 4]} />;
    case "cut":
      return <Bars hs={[30, 24, 34, 12]} lit={[]} cut={3} />;
    case "standing":
      return (
        <span className="flex items-center gap-[5px]">
          {[0, 1, 2].map((i) => <i key={i} className="size-3 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />)}
          <i className="size-4 rounded-full bg-foreground" />
        </span>
      );
    case "race":
      return (
        <>
          <Flag className="size-[26px]" aria-hidden />
          <Tok>{n ?? 50}</Tok>
        </>
      );
    case "coop":
      return (
        <span className="flex">
          <Heart />
          <Heart />
          <Heart />
        </span>
      );
    case "worth":
      return <TrendingUp className="size-8" aria-hidden />;
    default:
      return null;
  }
}
