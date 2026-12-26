"use client";

import { ArrowRight } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Who } from "@/lib/game/pick-view";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import type { Place, Someone } from "./types";

// The faces a replacement is drawn with, one way each everywhere (docs/design-round/replacements-spec.md): somebody who's out is grey with the red stroke the
// Games tab's hands already wear (show/us/hands.tsx); whoever's in for them is in colour, with your white rule along the top.

/** The stroke through somebody who's out. */
const Stroke = () => <i aria-hidden className="absolute inset-x-[-15%] top-1/2 block h-[2.5px] -rotate-[24deg] bg-live" />;

/** Somebody's photo, square, at any size. `out`: gone. */
export function Head({ who, size, out = false, stroke = out, className = "" }: { who: Pick<Someone, "name" | "photo">; size: number; out?: boolean; stroke?: boolean; className?: string }) {
  return (
    <span className={`relative block flex-none overflow-hidden rounded-[3px] ${className}`} style={{ width: size, height: size }}>
      <Face src={who.photo} name={who.name} className={`size-full text-row ${out ? "opacity-50 grayscale" : ""}`} />
      {stroke && <Stroke />}
    </span>
  );
}

/** A friend who goes first, so they could still take whoever this is: their face on the photo's corner. */
const GoesFirst = ({ who, size = 24 }: { who: Who | undefined; size?: number }) =>
  who ? (
    <span data-goes-first={who.name} className="absolute -bottom-1 -right-1 rounded-[4px] bg-background p-[2px]">
      <Avatar id={who.userId ?? who.playerId} name={who.name} size={size} bot={who.bot} />
    </span>
  ) : null;

/** Friends who have somebody too (one of a kind at your own pace, where two of you can), on the photo's corner; `mine`, your own face under the first. */
export const HasThem = ({ who, mine, size = 24 }: { who: Who[] | undefined; mine?: Who; size?: number }) =>
  who?.length ? (
    <span data-has-too={who.map((x) => x.name).join(",")} className="absolute -bottom-1 -right-1 flex rounded-[4px] bg-background p-[2px]">
      {[...(mine ? [mine] : []), ...who.slice(0, 2)].map((x, i) => (
        <span key={x.playerId} className={`rounded-[3px] ${i ? "-ml-1.5" : ""} ${x.you ? "outline-2 -outline-offset-1 outline-foreground" : ""}`}>
          <Avatar id={x.userId ?? x.playerId} name={x.name} size={size} bot={x.bot} />
        </span>
      ))}
    </span>
  ) : null;

/** Carter, grey, then who's in for them: what a replacement is, with no words. (`swap`: they were still in, so only grey. `first`: not theirs yet, since that
 *  friend goes first.) */
export function InFor({ out, now, size = 40, swap = false, first }: { out: Someone; now?: Someone | null; size?: number; swap?: boolean; first?: Who }) {
  return (
    <span className="flex flex-none items-center gap-1.5" aria-hidden>
      <Head who={out} size={size} out stroke={!swap} />
      {now && (
        <>
          <ArrowRight className="size-3.5 flex-none text-muted-foreground" />
          <span className="relative">
            <Head who={now} size={size} />
            <GoesFirst who={first} size={18} />
          </span>
        </>
      )}
    </span>
  );
}

const LEAST = 11;
/** The word under each of the two faces a pick that isn't settled is: who you want, and who you get if a friend who goes first takes them. */
const WORDS = { pick: "Your pick", ifNot: "If not" };

/** A place on the team, as TeamLine draws it: whoever's out, whoever's in, or (`asked`) whoever's picked and not theirs yet, and who goes first. */
type Spot = Place & { swap?: boolean; asked?: Someone | null; first?: Who[] };

/**
 * Your team in a line, a place whose person is out among them: the one thing on it that's different. Tiles share the width and never pass `size`; with a
 * phone's text set large enough that two names would meet, they widen to the longest name and go on to a second line.
 *
 * Picked, and a friend who goes first hasn't picked yet (docs/design-round/replacements-spec.md; the user, 2026-12-25: never a control in a sentence): where
 * the place was, the two faces it could be, joined, a word under each. The one with the lift is who the faces under the team are for; a tap on "If not"
 * changes that one instead (`onSecond`; left out, they're only faces).
 */
export function TeamLine({ team, places, instead, second = false, onSecond, whose, both, seat }: { team: Someone[]; places: Spot[]; instead?: Someone | null; second?: boolean; onSecond?: (on: boolean) => void; whose?: string; /** Who else has whoever's in (one of a kind at your own pace), and whose team it is. */ both?: Record<string, Who[]>; seat?: Who }) {
  // Everybody picked for a place and waiting, drawn as one: they share who comes in if one of them goes.
  const waits = places.filter((p) => !p.now && p.asked && !p.swap), at = waits[0];
  const spots = places.filter((p) => p === at || !waits.includes(p));
  const cells = (p: Spot) => (p === at ? waits.length + (instead ? 1 : 0) : !p.now && p.asked ? 2 : 1);
  const n = team.length + spots.reduce((sum, p) => sum + cells(p), 0);
  // Three or four stand large; five or six share the width.
  const size = n <= 4 ? 76 : 62;
  const list = useRef<HTMLUListElement>(null);
  const [wide, setWide] = useState(0);
  const names = [...places.map((p) => (p.now ?? p.asked ?? p.out).name), instead?.name ?? "", ...team.map((t) => t.name)];
  const key = names.join("|");
  useLayoutEffect(() => {
    const longest = () => setWide(Math.ceil(Math.max(0, ...[...(list.current?.querySelectorAll<HTMLElement>("[data-measure]") ?? [])].map((e) => e.offsetWidth))));
    longest();
    let on = true;
    void document.fonts?.ready.then(() => on && longest());
    return () => {
      on = false;
    };
  }, [key]);
  const column = wide > size ? `${wide}px` : `minmax(0, ${size}px)`;
  const tile = (key: string, photo: ReactNode, name: string, more: { state?: string; muted?: boolean } = {}) => (
    <li key={key} data-place={more.state} className="flex min-w-0 flex-col items-center gap-1.5">
      <span className="relative block aspect-square w-full" style={{ maxWidth: size }}>
        {photo}
      </span>
      <span className={`relative w-full text-center text-detail font-semibold leading-tight ${more.muted ? "text-muted-foreground" : ""}`}>
        <FitName px={13}>{name}</FitName>
        <span data-measure aria-hidden className="invisible absolute left-0 top-0 whitespace-nowrap" style={{ fontSize: LEAST }}>
          {name}
        </span>
      </span>
    </li>
  );
  // The two (or more) faces a place that isn't settled could be.
  const half = (who: Someone, word: string, o: { on: boolean; first?: Who; tap?: () => void }) => {
    const inner = (
      <>
        <span key={who.id} className="chip-land relative block aspect-square min-h-0 w-full flex-none">
          <Face src={who.photo} name={who.name} className="size-full rounded-[3px] text-row" />
          <GoesFirst who={o.first} />
        </span>
        <span className="relative mt-1.5 w-full text-center text-detail font-semibold leading-tight">
          <FitName px={13}>{who.name}</FitName>
          <span className="block font-normal text-muted-foreground">{word}</span>
          <span data-measure aria-hidden className="invisible absolute left-0 top-0 whitespace-nowrap" style={{ fontSize: LEAST }}>
            {who.name.length > word.length ? who.name : word}
          </span>
        </span>
      </>
    );
    const cls = `flex min-w-0 flex-1 flex-col items-center rounded-[4px] p-1.5 ${o.on ? "chosen" : ""}`;
    const said = `${word}, ${who.name}${o.first ? `. ${o.first.name} goes first` : ""}`;
    return o.tap ? (
      <button key={word + who.id} type="button" data-half={word === WORDS.ifNot ? "if-not" : "pick"} aria-pressed={o.on} aria-label={said} onClick={o.tap} className={`nd-press focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${cls}`}>
        {inner}
      </button>
    ) : (
      <span key={word + who.id} data-half={word === WORDS.ifNot ? "if-not" : "pick"} aria-label={said} role="img" className={cls}>
        {inner}
      </span>
    );
  };
  const pair = (p: Spot) => (
    <li key={p.out.id} data-place="waits" className="flex min-w-0 rounded-[4px] bg-secondary" style={{ gridColumn: `span ${cells(p)}` }}>
      {(p === at ? waits : [p]).map((x) => half(x.asked!, whose ? "The pick" : WORDS.pick, { on: !!onSecond && p === at && !second, first: x.first?.[0], tap: onSecond && p === at ? () => onSecond(false) : undefined }))}
      {p === at ? instead && half(instead, WORDS.ifNot, { on: !!onSecond && second, tap: onSecond ? () => onSecond(true) : undefined }) : half(p.out, WORDS.ifNot, { on: false })}
    </li>
  );
  return (
    <ul ref={list} data-team-line={n} className="grid gap-x-2.5 gap-y-3" style={{ gridTemplateColumns: wide > size ? `repeat(auto-fill, ${column})` : `repeat(${n}, ${column})` }}>
      {spots.map((p) =>
        !p.now && p.asked
          ? pair(p)
          : p.now
          ? tile(
              p.out.id,
              <span key={p.now.id} className="chip-land relative block size-full">
                <Face src={p.now.photo} name={p.now.name} className="size-full rounded-[3px] text-row" />
                <i aria-hidden className="absolute inset-x-0 top-0 h-[3px] rounded-t-[3px] bg-foreground" />
                <HasThem who={both?.[p.now.id]} mine={seat} size={20} />
              </span>,
              p.now.name,
              { state: "in" }
            )
          : tile(
              p.out.id,
              <span className="relative block size-full overflow-hidden rounded-[3px] shadow-[inset_0_0_0_2px_var(--edge)]">
                <Face src={p.out.photo} name={p.out.name} className="size-full text-row opacity-45 grayscale" />
                {!p.swap && <Stroke />}
              </span>,
              p.out.name,
              { state: "empty", muted: true }
            )
      )}
      {team.map((x) => tile(x.id, <Face src={x.photo} name={x.name} className="size-full rounded-[3px] text-row" />, x.name))}
    </ul>
  );
}
