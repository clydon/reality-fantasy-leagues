"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { sportOf } from "@/lib/sports";

// A game's rule as a person reads it (the user, 2026-12-12, on a sport's How it plays: "the points section might need either a
// collapsible section or popup ... it's impossible to read"): the engine's "Points come from their stats: 2 a 2PT, -1 an INT, 10 a
// PA0, …" (describe.js, with no stat names on the page) becomes one line with each stat's points a tap away, in the sport's own words,
// grouped as the sport groups its stats; a show's word for its people ("castaway") a sport's ("player"). Every other rule is as written.

const STATS = /^Points come from their stats: (.+)\.$/;
const PAIR = /(-?\d+(?:\.\d+)?) an? ([A-Z0-9_/]+)/g;

/** "1 per 25" for a yard's fraction of a point, else "+6", "−2", "½". */
function pointsWord(p: number): string {
  if (p > 0 && p < 1 && Math.abs(1 / p - Math.round(1 / p)) < 1e-6 && Math.round(1 / p) > 2) return `1 per ${Math.round(1 / p)}`;
  if (p === 0.5) return "+½";
  return p > 0 ? `+${p}` : p < 0 ? `−${Math.abs(p)}` : "0";
}

/** A game's short line in a sport's words: its pool's position groups as people say them ("Offense, kickers and team defenses only"),
 *  and one game said as one game, never "All season". */
export function sportLine(text: string, league: string | null, oneGame: boolean): string {
  if (!league) return text;
  const t = text.replace(/\bkicking\b/g, "kickers").replace(/\bteam only\b/g, "team defenses only").replace(/, team\b/g, ", team defenses");
  return oneGame ? t.replace(/^All season\b/, "One game").replace(/,? all season(?=[.,])/g, "").replace(/ each game\b/g, "") : t;
}

/** A stat's noun for more than one: its head word made plural, the one before a qualifier ("interceptions thrown", "yds lost to a
 *  sack", "field goals from 40-49 yards", "tackles for loss"), else the last ("pass TDs", "carries"). */
function plural(noun: string): string {
  const words = noun.split(" ");
  const q = words.findIndex((x, i) => i > 0 && /^(thrown|taken|lost|recovered|defended|made|missed|attempted|allowed|from|for|inside|to)$/.test(x));
  const at = q > 0 ? q - 1 : words.length - 1;
  const w = words[at];
  words[at] = /^[A-Z]+$/.test(w) || w === "yd" ? `${w}s` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(s|x|ch|sh)$/.test(w) ? `${w}es` : `${w}s`;
  return words.join(" ");
}

/** BACKLOG 471, 10: a player's stats in a game as the couch says them, the sport's own nouns shortened ("118 pass yds · 1 pass TD ·
 *  4 receptions"); a stat the sport doesn't know keeps its key. */
export function statWords(stats: { key: string; value: number }[], league: string | null): string {
  const sport = league ? sportOf(league) : null;
  const short = (noun: string, n: number) => {
    const w = noun.replace(/\bpassing\b/, "pass").replace(/\brushing\b/, "rush").replace(/\breceiving\b/, "rec").replace(/\btouchdown\b/, "TD").replace(/\byard\b/, "yd");
    return n === 1 ? w : plural(w);
  };
  return stats
    .map((x) => {
      const def = sport?.stat(x.key);
      const n = Math.round(x.value * 10) / 10;
      // A game's bracket (a team defense's "game allowing 14 to 20"): what it is, never "1 game".
      const bracket = def && n === 1 ? /^game (.+)$/.exec(def.noun) : null;
      return bracket ? bracket[1] : `${n} ${def ? short(def.noun, n) : x.key}`;
    })
    .join(" · ");
}

/** A rule in a sport's words (or as written for a show). */
export function sportRule(text: string, league: string | null): string {
  return league ? text.replace(/\bcastaways?\b/g, (w) => (w.endsWith("s") ? "players" : "player")) : text;
}

export function RuleText({ text, league }: { text: string; league: string | null }) {
  const [open, setOpen] = useState(false);
  const m = league ? STATS.exec(text) : null;
  if (!m) return <>{sportRule(text, league)}</>;
  const sport = sportOf(league!);
  const rows = [...m[1].matchAll(PAIR)].map(([, p, key]) => {
    const def = sport?.stat(key);
    return { key, points: Number(p), label: def?.label ?? key, group: def?.group ?? "" };
  });
  // The sport's own groups in its order (passing, rushing, receiving, kicking, the defense), each stat once.
  const order = [...new Set((sport?.stats ?? []).map((d) => d.group))];
  const groups = [...new Set(rows.map((r) => r.group))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const at = (k: string) => (sport?.stats ?? []).findIndex((d) => d.key === k);
  return (
    <span data-rule-stats>
      Points come from each player&rsquo;s stats.{" "}
      <button type="button" aria-expanded={open} data-rule-stats-open onClick={() => setOpen(!open)} className="inline-flex min-h-11 items-center gap-0.5 font-semibold underline decoration-1 underline-offset-[3px]">
        {open ? "Hide the table" : `Each stat's points (${rows.length})`}
        <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <span className="mt-1 block overflow-hidden rounded-[12px] bg-secondary" data-rule-stats-table>
          {groups.map((gr) => (
            <span key={gr || "other"} className="block border-t border-border/70 first:border-t-0">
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
