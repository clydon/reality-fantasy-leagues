"use client";

import type { ReactNode } from "react";
import type { PlayerGame } from "@/lib/server/sports/leaders";
import { seasonFromLog, shown, type TableChip, type TableCol, type TableRow } from "@/lib/stats/table";
import { usePlayerGames } from "../data";
import { Face } from "../show/parts";
import { Sheet } from "../ui/sheet";
import { RowTag } from "./stats-table";

// A league's player, the person's page (docs/PLAN-player-stats.md Phase 2; the mock's s-person): who they are, then form first
// (their last 5 games of the number you were looking at, against their average), the season line in the chip's own columns, and
// every game, newest first. From a pick, its foot picks them and Back returns to the pick as it was (the caller's `foot`, `back`).
// Their games come from their log (the league's own kept finals in place of the provider's where we have them), held as the
// table was: nothing from a game you're hiding.

const FORM = 5;
/** "1 receiving touchdown", never "1 receiving touchdowns". */
const oneOf = (words: string, n: number) => (n === 1 ? words.replace(/(ch|sh|ss|x)es$/, "$1").replace(/([^s])s$/, "$1") : words);

/** One game's number in a column: its keys added up, over the game (a count) or over its own keys (a rate that game). */
function gameValue(col: TableCol, stats: Record<string, number>): number | null {
  let top = 0;
  for (const k in col.of) top += (stats[k] ?? 0) * col.of[k];
  if (!col.per || col.per === "game") return top;
  let d = 0;
  for (const k in col.per) d += (stats[k] ?? 0) * col.per[k];
  return d ? top / d : null;
}

/** "Wk 11 v LV", "Nov 22 @ ARI". */
function gameLabel(g: PlayerGame): { when: string; vs: string } {
  const when = g.week ? `Wk ${g.week}` : g.at ? new Date(g.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
  return { when, vs: g.opponent ? `${g.home === false ? "@" : "v"} ${g.opponent}` : "" };
}

/** The keys a chip counts, in its columns' order, once each (a game's line says these). */
function chipKeys(chip: TableChip): string[] {
  const out: string[] = [];
  for (const c of chip.cols) for (const k of [...Object.keys(c.of), ...(c.per && c.per !== "game" ? Object.keys(c.per) : [])]) if (k !== "GP" && !out.includes(k)) out.push(k);
  return out;
}

export function PlayerSheet({
  league,
  row,
  chip,
  col,
  hide,
  names,
  open,
  onOpenChange,
  back,
  foot,
}: {
  league: string;
  row: TableRow | null;
  chip: TableChip;
  col: TableCol;
  hide: string | null;
  names: Record<string, { short: string; label: string }>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  back?: { label: string; onClick: () => void };
  foot?: ReactNode;
}) {
  const q = usePlayerGames(open ? league : null, row?.id ?? null, hide);
  const games = q.data?.games ?? [];
  const last = games.slice(-FORM);
  const vals = last.map((g) => gameValue(col, g.stats));
  // Their season: the table's row, else their log summed (a held answer's row comes back empty), else nothing said.
  const season = row && !q.isLoading ? seasonFromLog(row, games) : row?.games ? row : null;
  // Their average in this number: a count's a game over the season; a rate's, the season's rate.
  const rate = !!col.per && col.per !== "game";
  let seasonTop = 0;
  for (const k in col.of) seasonTop += (season?.stats[k] ?? 0) * col.of[k];
  const avg = !row || !season ? null : rate ? valueOfRow(col, { ...row, ...season }) : seasonTop / season.games;
  const max = Math.max(...vals.map((v) => v ?? 0), avg ?? 0, 0.0001);
  const good = (v: number | null) => v !== null && v > 0 && (avg === null || (col.better === "higher" ? v >= avg - 1e-9 : v <= avg + 1e-9));
  // A rare thing (under one a game, a touchdown): how often they had any; else how often they were at or past their average.
  const rare = avg !== null && !rate && avg <= 1;
  const hits = rare ? vals.filter((v) => v !== null && v > 0).length : vals.filter((v) => good(v)).length;
  const keys = row ? chipKeys(chip) : [];
  const line = chip.cols.reduce<{ v: string; label: string }[]>((acc, c) => {
    if (c.id === "GP" || acc.length >= 4) return acc;
    let total = 0;
    for (const k in c.of) total += (season?.stats[k] ?? 0) * c.of[k];
    // The chip already says which: "Receiving yards" under Receiving is "Yards".
    const full = c.per === "game" ? c.label.replace(/ a game$/i, "") : c.label;
    const bare = full.replace(new RegExp(`^${chip.label}\\s+`, "i"), "");
    const label = bare.charAt(0).toUpperCase() + bare.slice(1);
    const v = c.per === "game" ? (Math.round(total * 10) / 10).toLocaleString("en-US") : shown(c, c.per && row && season ? valueOfRow(c, { ...row, ...season }) : total);
    if (acc.some((x) => x.label.toLowerCase() === label.toLowerCase())) return acc;
    return [...acc, { v, label }];
  }, []);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={row?.name ?? ""} back={back} foot={foot}>
      {row && (
        <div data-player-sheet={row.id} className="pb-4">
          <div className="flex items-end gap-3.5">
            <Face src={row.photo ? row.photo.replace(/w=\d+&h=\d+/, "w=320&h=320") : null} name={row.short} className="h-[120px] w-[104px] flex-none rounded-[6px] bg-secondary" />
            <div className="min-w-0 pb-1">
              <span className="flex items-center gap-1.5 text-[14.5px]">
                <RowTag row={row} sport />
                <span className="truncate">{[row.tag?.name ?? row.tag?.label, row.sub, row.number ? `#${row.number}` : null].filter(Boolean).join(" · ")}</span>
              </span>
              {season && (
                <span className="mt-1.5 block text-detail text-muted-foreground">
                  {season.games} {season.games === 1 ? "game" : "games"} this season
                </span>
              )}
            </div>
          </div>

          <section data-form className="pt-6">
            <h3 className="flex items-baseline justify-between gap-2 type-label text-muted-foreground">
              <span>Last {Math.min(FORM, last.length) || FORM} games</span>
              <em className="text-detail font-semibold normal-case not-italic tracking-normal">
                {col.label.replace(/ a game$/i, "")}
                {avg !== null ? ` · ${shown(rate ? col : { ...col, digits: 1 }, rate ? avg : Math.round(avg * 10) / 10)}${rate ? "" : " a game"}` : ""}
              </em>
            </h3>
            {q.isLoading ? (
              <div className="mt-3.5 h-[162px] animate-pulse rounded-[6px] bg-secondary/50" />
            ) : !last.length ? (
              <p className="mt-3 text-detail text-muted-foreground">{q.data?.held ? "Their games wait until you've seen the one you're hiding." : "No games of theirs to show yet."}</p>
            ) : (
              <>
                <div className="relative mt-3.5 grid h-[162px] items-end gap-2.5 pb-14" style={{ gridTemplateColumns: `repeat(${last.length}, 1fr)` }}>
                  {last.map((g, i) => {
                    const v = vals[i];
                    const { when, vs } = gameLabel(g);
                    return (
                      <div key={g.event} className="relative flex h-full flex-col items-center justify-end gap-1">
                        <i aria-hidden className={`block min-h-[3px] w-full rounded-t-[3px] ${good(v) ? "bg-good" : "bg-edge"}`} style={{ height: `${Math.max(0, ((v ?? 0) / max) * 100)}%` }} />
                        <small className="absolute -bottom-14 left-0 right-0 text-center leading-[1.25]">
                          <b className="type-num block text-num-row">{v === null ? "–" : shown(col.per === "game" ? { ...col, digits: Number.isInteger(v) ? 0 : 1 } : col, v)}</b>
                          <span className="block whitespace-nowrap text-badge text-muted-foreground">{when}</span>
                          <span className="block whitespace-nowrap text-badge text-muted-foreground">{vs}</span>
                        </small>
                      </div>
                    );
                  })}
                  {avg !== null && avg > 0 && <i aria-hidden className="pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-foreground/70" style={{ bottom: `calc(56px + (100% - 56px) * ${(avg / max).toFixed(3)})` }} />}
                </div>
                <p className="mt-2 text-detail text-muted-foreground">
                  {rare ? `At least one in ${hits} of the last ${last.length}` : `${col.better === "higher" ? "At or above" : "At or below"} average in ${hits} of the last ${last.length}`}
                  {avg !== null && avg > 0 ? " · the dashed line is their average" : ""}
                </p>
              </>
            )}
          </section>

          {season && line.length > 0 && (
            <section className="pt-6">
              <h3 className="flex items-baseline justify-between type-label text-muted-foreground">
                <span>This season</span>
                <em className="text-detail font-semibold normal-case not-italic tracking-normal">
                  {season.games} {season.games === 1 ? "game" : "games"}
                </em>
              </h3>
              <div className="mt-3 grid rounded-[8px] bg-secondary" style={{ gridTemplateColumns: `repeat(${line.length}, 1fr)` }}>
                {line.map((x, i) => (
                  <div key={x.label} className={`px-1.5 py-3 text-center ${i ? "border-l border-border" : ""}`}>
                    <b className="type-num block text-num-lead">{x.v}</b>
                    <small className="mt-1 block text-badge font-bold uppercase leading-tight tracking-[0.04em] text-muted-foreground">{x.label}</small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {games.length > 0 && (
            <section className="pt-6">
              <h3 className="flex items-baseline justify-between type-label text-muted-foreground">
                <span>Every game</span>
                <em className="text-detail font-semibold normal-case not-italic tracking-normal">newest first</em>
              </h3>
              <ul className="mt-2">
                {[...games].reverse().map((g) => {
                  const { when, vs } = gameLabel(g);
                  // Two kinds under one short name (a running back's rushing and receiving touchdowns, "2 TD · 1 TD") say which each is.
                  const twice = (k: string) => keys.some((o) => o !== k && names[o]?.short === names[k]?.short && g.stats[o]);
                  const said = keys.filter((k) => g.stats[k]).map((k) => ({ v: g.stats[k], s: twice(k) ? oneOf((names[k]?.label ?? k).toLowerCase(), g.stats[k]) : (names[k]?.short ?? k) }));
                  return (
                    <li key={g.event} data-game-line={g.event} className="grid min-h-12 grid-cols-[52px_1fr_auto] items-center gap-2 border-b border-border text-body-small">
                      <span className="text-detail text-muted-foreground">{when}</span>
                      <span className="truncate">{vs}</span>
                      <span className="text-right">
                        {said.length ? (
                          said.map((x, i) => (
                            <span key={x.s + i}>
                              {i > 0 && <span className="text-muted-foreground"> · </span>}
                              <b className="font-bold tabular-nums">{x.v}</b> <span className="text-muted-foreground">{x.s}</span>
                            </span>
                          ))
                        ) : (
                          // A game with none is a nought, as it reads in any box score.
                          <span className="text-muted-foreground">
                            <b className="font-bold tabular-nums">0</b> {names[keys[0]]?.short ?? ""}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {q.data?.source && <p className="mt-3 text-[12px] text-muted-foreground">Numbers from {q.data.source}</p>}
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
}

function valueOfRow(c: TableCol, row: TableRow | null): number | null {
  if (!row || !c.per || c.per === "game") return null;
  let top = 0;
  let d = 0;
  for (const k in c.of) top += (row.stats[k] ?? 0) * c.of[k];
  for (const k in c.per) d += (row.stats[k] ?? 0) * c.per[k];
  return d ? top / d : null;
}
