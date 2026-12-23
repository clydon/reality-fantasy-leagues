"use client";

import type { CSSProperties } from "react";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import { ordinal } from "@/lib/game/modules";
import { linesShown, nightSays, type NightLine } from "@/lib/game/your-night";
import { gameMark } from "../ui/fold";
import { useRoom } from "./reveal-slides";

/** A line's height, at its roomiest, with more than six, and at its closest; and "and 2 more" under them (px). */
const [ROOMY, MANY, CLOSE, MORE] = [56, 48, 38, 24];
/** The most lines there are however tall the phone. */
const MOST = 10;

/**
 * "Your night" (docs/design-round/your-night-spec.md; BACKLOG 701, the persona pass: ten verdicts and no answer to "how did I do"): after the
 * recap, one slide with every game of yours on the show, a line each, led by a sentence. The lines come in, the places that changed turn over,
 * and the sentence lands last, on what they add up to. A tap on a line opens that game's slide (`onOpen`); anywhere else goes on, as every
 * slide does. `run`: several episodes told in a row, as one, on the last of them ("Episodes 9 to 12"). As many lines as there's room for over the
 * marks at the foot, or over a last slide's buttons: closer together before one goes, and then the ones that changed are the ones that stay.
 */
export function YourNight({ lines, title, run = false, onOpen }: { lines: NightLine[]; title: string; run?: boolean; onOpen: ((leagueId: string) => void) | null }) {
  const { big, rest } = nightSays(lines, { run });
  const [list, room] = useRoom<HTMLUListElement>("[data-your-night]", Infinity);
  const all = Math.min(MOST, lines.length);
  const many = all > 6;
  const fits = (row: number, n: number) => n * row + (n < lines.length ? MORE : 0) <= room;
  const row = !many && fits(ROOMY, all) ? ROOMY : fits(MANY, all) ? MANY : CLOSE;
  let most = all;
  while (most > 1 && !fits(row, most)) most--;
  const { shown, more } = linesShown(lines, most);
  return (
    <div data-your-night={run ? "run" : "night"} style={{ "--n": shown.length } as CSSProperties}>
      <span className="type-kicker mb-3 block text-muted-foreground">{title}</span>
      <b data-your-night-says className="nd-yn-says type-caption block text-headline italic leading-[0.95] [text-wrap:balance]">
        {big}
      </b>
      {rest && <p className="nd-yn-says type-body mt-2 leading-snug text-muted-foreground">{rest}</p>}
      {/* Out past the stage's own padding, so the lifted lines' words stand under the sentence's. */}
      <ul ref={list} className={`-mx-2 ${many ? "mt-3 [@media(min-height:740px)]:mt-5" : "mt-6"}`}>
        {shown.map((x, i) => (
          <li key={x.leagueId} className="nd-yn-row" style={{ "--i": i } as CSSProperties}>
            <Line x={x} row={row} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {more > 0 && <p className="type-small mt-1.5 text-muted-foreground">and {more} more</p>}
    </div>
  );
}

function Line({ x, row, onOpen }: { x: NightLine; row: number; onOpen: ((leagueId: string) => void) | null }) {
  const by = x.was != null && x.place != null ? x.was - x.place : 0;
  // Up the table the new place comes from under the old one, and down it from over.
  const way = { "--way": by > 0 ? -1 : 1 } as CSSProperties;
  const { color } = gameMark(x.leagueId, x.name);
  const place = x.place != null ? `${by > 0 ? `up ${by} to ` : by < 0 ? `down ${-by} to ` : ""}${x.tied ? "tied " : ""}${ordinal(x.place)} of ${x.of}` : null;
  const className = `flex w-full items-center gap-2.5 rounded-[3px] px-2 text-left ${by ? "nd-yn-lift bg-secondary" : ""}`;
  const body = (
    <>
      <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: color }} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold leading-tight">{x.name}</b>
        <small className={`block truncate text-detail leading-tight ${x.cost ? "text-live" : "text-muted-foreground"}`}>{x.what}</small>
      </span>
      {by !== 0 && (
        <span aria-hidden className={`nd-yn-now flex flex-none items-center text-detail font-bold ${by > 0 ? "text-good" : "text-live"}`} style={way}>
          {by > 0 ? <ArrowUp className="size-3.5" strokeWidth={3} /> : <ArrowDown className="size-3.5" strokeWidth={3} />}
          {Math.abs(by)}
        </span>
      )}
      {x.place != null && (
        <span aria-hidden className="flex flex-none items-baseline gap-1.5">
          {x.tied && <small className="text-badge text-muted-foreground">Tied</small>}
          <span className="type-num relative block min-w-9 overflow-hidden text-right text-num leading-none">
            <b className={`block ${by ? "nd-yn-now" : ""}`} style={way}>
              {ordinal(x.place)}
            </b>
            {by !== 0 && (
              <b className="nd-yn-was absolute inset-0 block" style={way}>
                {ordinal(x.was!)}
              </b>
            )}
          </span>
        </span>
      )}
      {onOpen && <ChevronRight aria-hidden className="-ml-1 -mr-1 size-4 flex-none text-muted-foreground" />}
    </>
  );
  const label = [x.name, x.what, place].filter(Boolean).join(", ");
  return onOpen ? (
    <button type="button" data-night-line={x.leagueId} data-night-moved={by || undefined} aria-label={label} onClick={() => onOpen(x.leagueId)} className={`nd-press ${className}`} style={{ height: row }}>
      {body}
    </button>
  ) : (
    <div data-night-line={x.leagueId} data-night-moved={by || undefined} role="img" aria-label={label} className={className} style={{ height: row }}>
      {body}
    </div>
  );
}
