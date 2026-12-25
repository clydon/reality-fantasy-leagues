"use client";

import { Clock, Lock, Tv } from "lucide-react";
import { Face } from "../../show/parts";
import type { Friend, Someone } from "../../show/replace/types";
import { Avatar } from "../../ui/bars";

// A rule's own picture, in the place every settings row has its icon (settings/rows.tsx `mark`: "a mark that says how it's set"): made of the game's own faces,
// and it changes with the rule (docs/design-round/replacements-spec.md; the cold read: the pictures were what somebody who'd never played went to first, the
// sentences were what they could read out). Grey with the red stroke is out, everywhere; somebody sitting this one out is dimmed, never grey.

const BOX = "relative block size-11 flex-none overflow-hidden rounded-[4px] bg-secondary";

/** Four of theirs: a team. */
export const TeamMark_ = ({ of }: { of: Someone[] }) => (
  <span aria-hidden className={`${BOX} grid grid-cols-2 gap-px`}>
    {of.slice(0, 4).map((x) => (
      <Face key={x.id} src={x.photo} name={x.name} className="size-full text-badge" />
    ))}
  </span>
);

/** One person, two of you: or one person who's only yours. */
export const ShareMark = ({ one, who }: { one: Someone; who: Friend[] }) => (
  <span aria-hidden className={BOX}>
    <Face src={one.photo} name={one.name} className="size-full text-row" />
    {who.slice(0, 2).map((f, i) => (
      <span key={f.id} className={`absolute bottom-0 ${i ? "right-0" : "left-0"}`}>
        <Avatar id={f.id} name={f.name} size={17} />
      </span>
    ))}
  </span>
);

/** Everybody on the team as a slice each, whoever plays lit. */
export const PlayMark = ({ of, play }: { of: Someone[]; play: number }) => (
  <span aria-hidden data-play-mark={play} className={`${BOX} flex gap-px`}>
    {of.map((x, i) => (
      <span key={x.id} className={`relative h-full min-w-0 flex-1 overflow-hidden transition-opacity ${i < play ? "" : "opacity-30"}`}>
        <Face src={x.photo} name={x.name} className="absolute left-1/2 top-0 h-full w-11 max-w-none -translate-x-1/2 text-badge" />
      </span>
    ))}
  </span>
);

/** The television, shut before you watch, or by the clock. */
export const DueMark = ({ when }: { when: "watch" | "airs" }) => (
  <span aria-hidden className={`${BOX} !grid place-items-center`}>
    <Tv className="size-6" strokeWidth={1.75} />
    <span className="absolute bottom-0 right-0 grid size-[18px] place-items-center rounded-tl-[4px] bg-background">{when === "watch" ? <Lock className="size-3" /> : <Clock className="size-3" />}</span>
  </span>
);

/** Whoever's out, and whoever's in for them, if anybody is. */
export const OutMark = ({ out, now }: { out: Someone; now?: Someone | null }) => (
  <span aria-hidden data-out-mark={now ? "new" : "out"} className={BOX}>
    <span className={`absolute left-0 top-0 block overflow-hidden ${now ? "size-[29px]" : "size-full"}`}>
      <Face src={out.photo} name={out.name} className="size-full text-row opacity-50 grayscale" />
      <i className="absolute inset-x-[-15%] top-1/2 block h-[2px] -rotate-[24deg] bg-live" />
    </span>
    {now && <Face src={now.photo} name={now.name} className="absolute bottom-0 right-0 size-[27px] rounded-tl-[4px] text-detail shadow-[0_0_0_1.5px_var(--card)]" />}
  </span>
);

/** You against one of them, or all of you in a line. */
export const WinMark = ({ who }: { who: Friend[] }) => (
  <span aria-hidden className={BOX}>
    <span className="absolute left-0 top-0">
      <Avatar id={who[0].id} name={who[0].name} size={27} />
    </span>
    <span className="absolute bottom-0 right-0 rounded-tl-[4px] shadow-[0_0_0_1.5px_var(--card)]">
      <Avatar id={who[1].id} name={who[1].name} size={27} />
    </span>
  </span>
);

/** The season as its episodes, played ones lit, the last one tall. */
export const LongMark = ({ done, all }: { done: number; all: number }) => (
  <span aria-hidden className={`${BOX} !flex items-end gap-px px-1.5 pb-2.5`}>
    {Array.from({ length: all }, (_, i) => (
      <i key={i} className={`block min-w-0 flex-1 ${i === all - 1 ? "h-6 bg-foreground" : i < done ? "h-2.5 bg-foreground" : "h-2.5 bg-foreground/30"}`} />
    ))}
  </span>
);

/** The best thing they can do, by what it's worth. */
export const PointsMark = ({ n }: { n: number }) => (
  <span aria-hidden className={`${BOX} !grid place-items-center`}>
    <b className="type-num text-[17px]">{`+${n}`}</b>
  </span>
);
