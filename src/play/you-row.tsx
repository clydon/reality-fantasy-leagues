"use client";

// Your points and where you are, over the field all night: your pile, which what you win lands on (sports/midgame/table.tsx), your number, your place, and whoever's nearest you standing along a
// line by their points. Whoever goes past somebody goes over them. It moves by itself as the points do, all of it transforms: nothing's laid out again while it does.
import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { NightRow } from "../lib/sports/call-points";
import { Disc } from "../new/sports/midgame/table";
import { YOU } from "./alone";
import { ordinal } from "./parts";
import { Pet } from "./pet";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
/** A number on reels, each digit's sliding to its own. */
function Reel({ n }: { n: number }) {
  return (
    <span className="type-num relative flex h-[30px] overflow-hidden pr-1 text-[length:28px]" aria-hidden>
      {String(n).split("").map((d, i, all) => (
        <span key={all.length - i} className="relative block w-[14px]">
          <span className="tb-reel absolute left-0 top-0 block w-full" style={{ transform: `translateY(${-Number(d) * 10}%)`, transitionDelay: `${(all.length - 1 - i) * 50}ms` }}>
            {DIGITS.map((x) => (
              <span key={x} className="block h-[30px] text-center leading-[30px]">
                {x}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
/** How many times it's gone up since it was first drawn: what plays it again. */
function useRises(n: number): number {
  const [s, set] = useState({ n, ups: 0 });
  if (s.n !== n) set({ n, ups: s.ups + (n > s.n ? 1 : 0) });
  return s.ups;
}

/** The few nearest you, and where each stands along the line (0 to 1): by their points, and never on top of one another. */
function nearest(rows: NightRow[], most: number) {
  const me = rows.findIndex((r) => r.you);
  const from = Math.max(0, Math.min(me - (most >> 1), rows.length - most));
  const few = rows.slice(from, from + most).reverse();
  const lo = few[0]?.bank ?? 0;
  const span = Math.max(1, (few[few.length - 1]?.bank ?? 0) - lo);
  // (Three on a short line are further apart along it: two who are level had their numbers in one another.)
  const least = Math.min(most > 3 ? 0.2 : 0.42, 0.86 / Math.max(1, few.length - 1));
  const at = few.map((r) => ((r.bank ?? 0) - lo) / span);
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + least);
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.min(at[i], 1 - (at.length - 1 - i) * least);
  return few.map((r, i) => ({ r, at: few.length < 2 ? 1 : at[i] }));
}
function Runner({ r, at }: { r: NightRow; at: number }) {
  const ups = useRises(-(r.place ?? 0));
  const s = r.you ? 26 : 21;
  return (
    <span data-runner={r.you ? YOU : r.who} className="tb-move absolute left-0 top-0 block w-6 will-change-transform" style={{ transform: `translateX(calc(${at.toFixed(4)} * (100cqw - 26px)))`, zIndex: r.you ? 5 : 1 }}>
      <span key={ups} className={`absolute block ${ups ? "tb-hop" : ""}`} style={{ top: 31 - s, left: (24 - s) / 2 }}>
        <span className={`block rounded-[3px] ${r.you ? "outline-2 outline-foreground" : ""}`}>
          <Pet id={r.you ? YOU : r.who} size={s} />
        </span>
      </span>
      <b className={`type-num absolute -left-1 top-[35px] w-8 text-center text-badge ${r.you ? "text-foreground" : "text-muted-foreground"}`}>{r.bank}</b>
    </span>
  );
}

/** When to look back, at the row's end all night and always the same width: how long the question that's up has, or when the next one comes. A count only of what's known: the soonest it can
 *  be; after that it's at a break in the game, whenever that is, and that's what it says. */
export interface Clock {
  words: string;
  /** "3:12"; or the words for a time nobody knows. */
  big: string;
  /** It's counting. */
  runs: boolean;
  /** Whose it is, where their name wouldn't fit beside the words. */
  face?: ReactNode;
}

/** `words`: said for your place while nobody has one. */
export function YouRow({ rows, words, clock = null, onOpen }: { rows: NightRow[]; words: string; clock?: Clock | null; onOpen: () => void }) {
  const you = rows.find((r) => r.you)!;
  const ranked = rows.filter((r) => r.place != null);
  const ups = useRises(you.bank ?? 0);
  const [wide] = useState(() => (typeof window === "undefined" ? 412 : window.innerWidth));
  // (The clock has the room of two of the nearest, and on a narrow phone of all of them: the whole table's a tap away.)
  const most = clock ? (wide < 380 ? 0 : wide < 400 ? 2 : 3) : wide < 375 ? 3 : 5;
  const place = you.place ? `${ordinal(you.place)} of ${ranked.length}` : clock && wide < 390 ? words.replace(/,.*/, "") : words;
  const line = you.place != null && ranked.length > 1 && most > 0;
  return (
    <button type="button" data-you-bar onClick={onOpen} aria-label={`${you.bank} points${you.place ? `, ${place}` : ""}.${clock ? ` ${clock.words} ${clock.big}.` : ""} Points and your questions`} className="nd-press relative flex h-[52px] w-full items-center gap-1.5 rounded-[4px] bg-card pl-2.5 pr-1.5 text-left focus-visible:outline-2 focus-visible:outline-foreground">
      <span key={ups} data-pile className={`relative block size-[27px] flex-none ${ups ? "tb-thump" : ""}`}>
        <span className="absolute left-0 top-[5px] block"><Disc size={26} kind={0} /></span>
        <span className="absolute left-0 top-[2px] block"><Disc size={26} kind={2} /></span>
        <span className="absolute -top-px left-0 block"><Disc size={26} kind={1} /></span>
      </span>
      <span data-bank={you.bank ?? 0} className="ml-1 block flex-none">
        <Reel n={you.bank ?? 0} />
      </span>
      <span data-place={you.place ?? ""} aria-hidden className="relative block h-5 flex-none overflow-hidden whitespace-nowrap text-row leading-5">
        <span key={place} className={`gl-roll block ${you.place === 1 ? "font-extrabold" : "font-semibold text-muted-foreground"}`}>{place}</span>
      </span>
      {/* (A place each, once anybody's ahead of anybody.) */}
      {line && (
        <span aria-hidden className="relative ml-2 block h-full min-w-0 max-w-[200px] flex-1 [container-type:inline-size] [margin-inline-start:auto]">
          <i className="absolute inset-x-0 top-[31px] block h-0.5 bg-secondary" />
          {nearest(ranked, most).map((x) => (
            <Runner key={x.r.who} {...x} />
          ))}
        </span>
      )}
      {clock && (
        <span data-clock={clock.runs ? "runs" : "waits"} aria-hidden className={`flex h-8 w-[88px] flex-none flex-col items-end justify-center border-l border-border pl-1 text-right leading-none ${line ? "ml-1" : "ml-auto"}`}>
          <small className="whitespace-nowrap text-badge font-semibold text-muted-foreground">{clock.words}</small>
          <b className={`mt-1 whitespace-nowrap ${clock.runs ? "type-num text-num tabular-nums" : "text-body-small font-bold"} ${clock.face ? "flex items-center gap-1.5 [&>:first-child]:-my-0.5" : ""}`}>{clock.face}{clock.big}</b>
        </span>
      )}
      <ChevronRight className={`size-4 flex-none text-muted-foreground ${clock || line ? "" : "ml-auto"}`} aria-hidden />
    </button>
  );
}
