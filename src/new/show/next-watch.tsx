"use client";

import type { ReactNode } from "react";
import { Tv } from "lucide-react";
import { epName } from "@/lib/game/show-words";
import type { ShowData } from "../screens/show-space";
import { useNav } from "../nav";
import { paths } from "../routes";
import { FitLine } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import { useGoing, useRejoinHere } from "./watch-return";

// Somebody with an episode to watch (docs/design-round/partway-spec.md, 2026-12-23). One rule everywhere: the yellow button is never
// something that isn't true of whoever's reading it, and never the one that gives the episode away. So it's Watch Episode 8 (or the move
// due before it, and then this is plain), and having seen it is said beside it, smaller; what that opens asks once, then plays the reveal.
// While its watch along is going, or paused, the way in is the way back in (the user, 1147): Rejoin Episode 8, where they are in it, and always the yellow.

/** What you'd watch, on a button: an award show's one night is "it", since its page has its name on it already. */
export const itsName = (show: ShowData, n: number, form?: "short") => (show.header?.show.kind === "awards" ? "it" : epName(show.words, n, form));

/** Tonight's way in: the episode by name, big. `side`: a word at its end ("Opens at 8:00 PM", "2 ahead of riley"). */
export function WatchButton({ show, n, yellow, side, round = "rounded-[4px]", data, onClick }: { show: ShowData; n: number; yellow: boolean; side?: ReactNode; round?: string; data?: Record<`data-${string}`, string | number | boolean | undefined>; onClick: () => void }) {
  const going = useGoing(show.header?.seasonId ?? "", n);
  const main = yellow || !!going;
  useRejoinHere(!!going);
  const word = going?.word ?? side;
  return (
    <button type="button" data-watch-next={n} data-watch-rejoin={going ? n : undefined} {...data} data-start-yellow={main || undefined} onClick={going?.rejoin ?? onClick} className={`nd-press ${round} flex h-14 w-full items-center gap-2.5 px-4 ${main ? "bg-chyron text-chyron-foreground" : "bg-card outline-1 -outline-offset-1 outline-input"}`}>
      {/* A TV: it's watched there. Nothing plays here, so nothing looks as if it does (the hub's rule). */}
      <Tv className="size-6 flex-none" strokeWidth={2.4} aria-hidden />
      <span className="type-caption min-w-0 flex-1 text-left">
        {/* (Measured again as the word beside it comes: it came after, and was written over.) */}
        <FitLine key={word ? "beside" : "alone"} sizes={[24, 21, 18, 15]}>{`${going ? "Rejoin" : "Watch"} ${itsName(show, n)}`}</FitLine>
      </span>
      {word && <small className="ml-auto whitespace-nowrap text-detail font-semibold tabular-nums">{word}</small>}
    </button>
  );
}

/** Seen it already: it, or up to a later one, side by side under the way in, as plain as each other: one connected pair, and never the
 *  yellow. */
export function SeenPair({ show, n, round = "rounded-[4px]", one, upTo, busy = false }: { show: ShowData; n: number; round?: string; one: { run: () => void; data?: Record<`data-${string}`, string | number> }; /** Several out that can be said at once. */ upTo?: { run: () => void; data?: Record<`data-${string}`, string | number> } | null; busy?: boolean }) {
  const btn = "nd-press h-12 type-button disabled:opacity-60";
  return (
    <div role="group" aria-label={`Seen ${itsName(show, n)} already?`} className={`mt-2 grid gap-px overflow-hidden bg-border outline-1 -outline-offset-1 outline-input ${upTo ? "grid-cols-2" : ""} ${round}`}>
      <button type="button" {...one.data} disabled={busy} onClick={one.run} className={`${btn} bg-card`}>
        I&rsquo;ve seen it
      </button>
      {upTo && (
        <button type="button" {...upTo.data} disabled={busy} onClick={upTo.run} className={`${btn} bg-card`}>
          I&rsquo;ve seen up to&hellip;
        </button>
      )}
    </div>
  );
}

/** On its day, one nobody has said the hour of (lib/game/day-only.js): nothing says it's out, and whoever's found it there can, as plainly as they'd say
 *  they've seen it. `onClick` asks first; `action` is said there and then. */
export function OutAlready({ n, onClick, action, children }: { n: number; onClick?: () => void; action?: () => unknown; children: ReactNode }) {
  return (
    <Btn wide data-out-already={n} onClick={onClick} action={action} className="mt-2 bg-card">
      {children}
    </Btn>
  );
}

/** The same two in one row, for a page that's about something else (a game's, an episode's, Your moves, Waivers): Watch Episode 8, and
 *  I've seen it beside it. It opens the watch along over the show, from wherever this is. */
export function WatchOrSeen({ show, n, yellow, onSeen, seen, busy = false, className = "", before }: { show: ShowData; n: number; yellow: boolean; onSeen: () => void; /** The seen button's marks. */ seen?: Record<`data-${string}`, string | number | boolean>; busy?: boolean; className?: string; /** Runs before it leaves (a sheet closing). */ before?: () => void }) {
  const nav = useNav();
  const seasonId = show.header?.seasonId ?? "";
  const going = useGoing(seasonId, n);
  return (
    <div className={`flex gap-2 ${className}`}>
      <Btn
        tone={yellow || going ? "must" : "optional"}
        data-watch-next={n}
        data-watch-rejoin={going ? n : undefined}
        className="min-w-0 flex-[1.35] text-balance px-2"
        onClick={() => {
          before?.();
          if (going) going.rejoin();
          else nav.push(paths.watch(seasonId, n));
        }}
      >
        {going ? (
          <span className="leading-tight">
            Rejoin {itsName(show, n)}
            <small className="block text-detail font-semibold tabular-nums">{going.word}</small>
          </span>
        ) : (
          <>Watch {itsName(show, n)}</>
        )}
      </Btn>
      <Btn tone="optional" {...seen} disabled={busy} className="min-w-0 flex-1 px-2" onClick={onSeen}>
        I&rsquo;ve seen it
      </Btn>
    </div>
  );
}
