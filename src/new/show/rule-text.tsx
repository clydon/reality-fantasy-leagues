"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { countsOf, type Points } from "@/lib/sports/fantasy";
import { CountsLine } from "../sports/counts";
import { statWords } from "@/lib/sports/box-words";

export { statWords };

// A game's rule as a person reads it (the user, 2026-12-12, on a sport's How it plays: "the points section might need either a
// collapsible section or popup ... it's impossible to read"): the engine's "Points come from their stats: 2 a 2PT, -1 an INT, 10 a
// PA0, …" (describe.js, with no stat names on the page) becomes one line with each stat's points a tap away, in the sport's own words,
// grouped as the sport groups its stats; a show's word for its people ("castaway") a sport's ("player"). Every other rule is as written.

const STATS = /^Points come from their stats: (.+)\.$/;
/** The same rule for a table too long to read out: how many stats it has, and none of them. */
const COUNTED = /^Points come from \d+ of their stats, each worth its own\.$/;
const PAIR = /(-?\d+(?:\.\d+)?) an? ([A-Z0-9_/]+)/g;

/** "1 per 25" for a yard's fraction of a point, else "+6", "−2", "½". */
function pointsWord(p: number): string {
  if (p > 0 && p < 1 && Math.abs(1 / p - Math.round(1 / p)) < 1e-6 && Math.round(1 / p) > 2) return `1 per ${Math.round(1 / p)}`;
  if (p === 0.5) return "+½";
  return p > 0 ? `+${p}` : p < 0 ? `−${Math.abs(p)}` : "0";
}

export { sportLine } from "./sport-line";


/** A rule in a sport's words (or as written for a show). */
export function sportRule(text: string, league: string | null): string {
  return league ? text.replace(/\bcastaways?\b/g, (w) => (w.endsWith("s") ? "players" : "player")) : text;
}

/** `points`: the game's own table (GameView `scoring`), for the rule that only counts its stats: what it is ("Fantasy points, Half PPR"),
 *  the table a tap away. */
export function RuleText({ text, league, points = null }: { text: string; league: string | null; points?: Points | null }) {
  const [open, setOpen] = useState(false);
  const what = league && (STATS.test(text) || COUNTED.test(text)) ? countsOf(league, points) : null;
  const m = !league ? null : points && COUNTED.test(text) ? [text, Object.entries(points).filter(([, p]) => p).map(([k, p]) => `${p} a ${k}`).join(", ")] : STATS.exec(text);
  if (!m) return <>{sportRule(text, league)}</>;
  const sport = sportOf(league!);
  // The counts, then a table by place ("; by POS: 25 for 1st, 8 for 4th–10th": golf's and racing's finish, lane 6 part 25), its rows
  // a group of their own after the counts, each place range as written.
  const [counts, ...byPlace] = m[1].split(/; by /);
  const rows = [...counts.matchAll(PAIR)].map(([, p, key]) => {
    const def = sport?.stat(key);
    return { key, points: Number(p), label: def?.label ?? key, group: def?.group ?? "" };
  });
  for (const t of byPlace) {
    const [, key, list] = /^([A-Z0-9_/]+): (.+)$/.exec(t) ?? [];
    if (!key) continue;
    for (const [, p, at] of list.matchAll(/(-?\d+(?:\.\d+)?) for (\d+(?:st|nd|rd|th)(?:–\d+(?:st|nd|rd|th))?)/g))
      rows.push({ key: `${key}:${at}`, points: Number(p), label: at, group: `place:${key}` });
  }
  const placed = byPlace.length > 0;
  // The sport's own groups in its order (passing, rushing, receiving, kicking, the defense), each stat once.
  const order = [...new Set((sport?.stats ?? []).map((d) => d.group))];
  // A place's rows last, in their written order.
  const groups = [...new Set(rows.map((r) => r.group))].sort((a, b) => (a.startsWith("place:") ? 100 : order.indexOf(a) + 1 || 99) - (b.startsWith("place:") ? 100 : order.indexOf(b) + 1 || 99));
  const at = (k: string) => (k.includes(":") ? rows.findIndex((r) => r.key === k) : (sport?.stats ?? []).findIndex((d) => d.key === k));
  return (
    <span data-rule-stats>
      {what ? <CountsLine counts={what} className="mr-2" /> : placed ? <>Points come from each player&rsquo;s stats and where they finish.</> : <>Points come from each player&rsquo;s stats.</>}{" "}
      <button type="button" aria-expanded={open} data-rule-stats-open onClick={() => setOpen(!open)} className="inline-flex min-h-11 items-center gap-0.5 font-semibold underline decoration-1 underline-offset-[3px]">
        {open ? "Hide the table" : placed ? "The points table" : `Each stat's points (${rows.length})`}
        <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <span className="mt-1 block overflow-hidden rounded-[12px] bg-secondary" data-rule-stats-table>
          {groups.map((gr) => (
            <span key={gr || "other"} className="block border-t border-border/70 first:border-t-0">
              {gr.startsWith("place:") && <span className="type-label block px-3 pt-2 text-muted-foreground">Where they finish</span>}
              {rows
                .filter((r) => r.group === gr)
                .sort((a, b) => at(a.key) - at(b.key))
                .map((r) => (
                  <span key={r.key} className="flex min-h-10 items-center justify-between gap-3 px-3 text-[14.5px]">
                    <span className="min-w-0">{r.label}</span>
                    <b className={`type-num flex-none ${r.points < 0 ? "text-destructive" : ""}`}>{pointsWord(r.points)}</b>
                  </span>
                ))}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
