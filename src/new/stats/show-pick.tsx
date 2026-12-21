"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { CastStat } from "@/lib/game/cast-stats";
import type { SeasonStats } from "@/lib/server/season-stats";
import { shown, sortRows, valueOf, type TableCol, type TableRow } from "@/lib/stats/table";
import { useSeasonStats } from "../data";
import { Face } from "../show/parts";
import { Sheet } from "../ui/sheet";
import { PickStatsSwitch } from "./pick-list";
import { spanWords, StatTable, type Span } from "./stat-table";
import type { GameView } from "@/lib/game/game-view";

// A show's pick with its numbers (docs/PLAN-player-stats.md Phase 4; the mock's t-pick, t-stats, t-person; the journey's path 2,
// Joanna: "I'll take whoever the numbers say"): Pick · Stats under the question. Pick keeps the face plates (a plate picks, as
// before: decision 2), in the order of the number that leads (the server's: GameView.lead, from the spec and the rulebook), each
// plate's caption its number; Stats is the show's table (the Cast tab's) on that number, rings on whoever can be picked, the
// pick shared. A face on the Stats side opens the person: each episode, their number with its rank, and the pick at its foot.

export interface ShowChoice {
  id: string;
  name: string;
  photo: string | null;
  group: { name: string; color?: string | null } | null;
  /** Why they can't be picked this time ("Used Ep 4", "Last time"), or null. */
  why: string | null;
  /** Whose team they're on, where nobody shares one ("Yours", "Drive-by's", "Free": Outlast's call, round e3o). */
  owner?: string | null;
}

const firstName = (n: string) => n.split(" ")[0];

/** A face's caption at a pick (Lane B round 3's pass): points with their unit; a count of times in words ("never", "once", "2 times"),
 *  the column being named in the line above. */
function capOf<C extends { short: string; label?: string }>(lead: C, v: number | null, shown: (c: C, v: number | null) => string): string {
  // Points a part in words, from the lead's own label ("Points an episode · Couch Cup": "2.9 an episode"), never "2.9 pts/ep" (lane 3
  // part 2, the finale call's sheet).
  if (/^pts/i.test(lead.short)) {
    const per = /^points (an? [a-z]+)/i.exec(lead.label ?? "")?.[1];
    return per ? `${shown(lead, v)} ${per}` : `${shown(lead, v)} points`;
  }
  if (v == null) return "–";
  // A count with its own mark (round e3p: "never" under every face read as how often you'd used them): "0×", "2×".
  return `${shown(lead, v)}×`;
}

export function ShowPick({
  seasonId,
  couchId,
  lead,
  choices,
  chosen,
  onTap,
  pickName,
  plates,
  game = null,
  onlyPickable = false,
  verb = "Pick",
  plain = false,
}: {
  seasonId: string;
  couchId: string | null;
  /** The number that leads (GameView.lead); null: the plates as they were, no switch. */
  lead: TableCol | null | undefined;
  choices: ShowChoice[];
  chosen: string[];
  onTap: (id: string) => void;
  /** The pick's name for the person's foot ("Survival Pool · Ep 6"). */
  pickName: string;
  /** The plates as they were, for a pick nothing informs. */
  plates: ReactNode;
  /** The game it's a pick in (the table's own Points chip; who's whose). */
  game?: GameView | null;
  /** On the league page: only who you can pick (six at most), the rest on the Stats side, dimmed with why. */
  onlyPickable?: boolean;
  /** The ring's and the foot's word: Pick, Answer. */
  verb?: string;
  /** Lane 5, C4 (a question's picker sheet): the Pick side is the plates as given, in the cast's order, with no number under them
   *  (nothing jumps, no "0×"); the numbers stay on the Stats side. */
  plain?: boolean;
}) {
  const q = useSeasonStats(seasonId, couchId);
  const d = q.data ?? null;
  const [view, setView] = useState<"pick" | "stats">("pick");
  // The span chosen on the Stats side carries to the Pick side's numbers and the castaway's sheet (stats-table.md, the check's batch).
  const [span, setSpan] = useState<Span>(null);
  const ranged = useSeasonStats(seasonId, couchId, span, !!span);
  const [opened, setOpened] = useState<string | null>(null);
  const t = (span ? ranged.data : null) ?? d;
  const byName = useMemo(() => new Map((t?.table.rows ?? []).map((r) => [r.name.toLowerCase(), r])), [t]);
  if (!lead || !d || !t || !d.table.rows.length) return <>{plates}</>;
  const rowOf = (c: ShowChoice): TableRow => byName.get(c.name.toLowerCase()) ?? { id: c.name, name: c.name, short: firstName(c.name), photo: c.photo, tag: null, sub: null, team: null, games: 0, stats: {} };
  // The plates in the lead's order (best first), whoever can't be picked after them.
  const order = sortRows(choices.filter((c) => !c.why).map(rowOf), null, lead);
  const rank = new Map(order.map((x, i) => [x.row.name.toLowerCase(), i]));
  // Your pick leads, lit (round e3p: a saved pick sorted out of the six read as no pick made), then the lead's order.
  const mine = new Set(chosen);
  const sorted = [...choices].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || Number(!!a.why) - Number(!!b.why) || (rank.get(a.name.toLowerCase()) ?? 999) - (rank.get(b.name.toLowerCase()) ?? 999));
  const shownList = onlyPickable ? sorted.filter((c) => !c.why) : sorted;
  const tiles = onlyPickable ? shownList.slice(0, 6) : shownList;
  const more = shownList.length - tiles.length;
  const seen = Math.max(1, d.through ?? 1);
  // Nothing has aired for this seat yet (round e3p): no stat to sort by, and none claimed ("through Ep 1", "never" under every face).
  const noStats = !d.through;
  const sw = spanWords(span, seen, d.turns ?? []);
  const picked = new Set(chosen);
  // A choice by the table's key: the game's castaway id inside a game, else the person's name.
  const keyOf = (c: ShowChoice) => (game ? c.id : c.name);
  const choiceOf = (key: string) => choices.find((c) => c.id === key || c.name.toLowerCase() === key.toLowerCase()) ?? null;
  const pickedName = choices.find((c) => picked.has(c.id))?.name ?? null;
  const person = opened ? (d.cast.find((c) => c.name === opened) ?? null) : null;
  const personChoice = person ? (choices.find((c) => c.name === person.name) ?? null) : null;
  return (
    <div data-show-pick>
      <PickStatsSwitch view={view} onView={setView} picked={pickedName ? firstName(pickedName) : null} />
      {view === "pick" && plain ? (
        <div className="pt-3">{plates}</div>
      ) : view === "pick" ? (
        <>
          <p className="pb-1 pt-3 text-detail text-muted-foreground">
            {noStats ? (
              "Stats start after Ep 1"
            ) : (
              <>
                <b className="font-bold text-foreground">{lead.label}</b> · {sw.narrowed ? sw.label : `through Ep ${seen}`} · {lead.better === "lower" ? "fewest first" : "most first"}
              </>
            )}
          </p>
          <div className="grid grid-cols-3 gap-2.5 pt-2" data-pick-plates>
            {tiles.map((c) => {
              const on = picked.has(c.id);
              const v = c.why ? null : valueOf(lead, rowOf(c));
              return (
                <button
                  key={c.id}
                  type="button"
                  data-pick={c.id}
                  data-answer-face={c.id}
                  data-answer-name={c.name}
                  disabled={!!c.why}
                  onClick={() => onTap(c.id)}
                  aria-pressed={on}
                  aria-label={`${c.name}, ${shown(lead, v)} ${lead.label.toLowerCase()}`}
                  className={`nd-press grid justify-items-center gap-1 rounded-[12px] px-1 pb-2.5 pt-2 text-center ${c.why ? "opacity-40" : ""} ${on ? "shadow-[inset_0_0_0_2.5px_var(--chyron-line)]" : ""}`}
                >
                  <Face src={c.photo} name={c.name} className="size-16 rounded-[8px] text-[24px]" />
                  <b className="max-w-full truncate text-[13.5px] font-bold">{firstName(c.name)}</b>
                  {c.owner && <small data-pick-owner className={`-mt-1 max-w-full truncate text-[11.5px] font-semibold ${c.owner === "Yours" ? "text-foreground" : "text-muted-foreground"}`}>{c.owner}</small>}
                  <small className="max-w-full truncate text-[11.5px] font-semibold text-muted-foreground">{on ? (verb === "Answer" ? "Your answer" : "Your pick") : (c.why ?? (noStats ? "" : capOf(lead, v, shown)))}</small>
                </button>
              );
            })}
          </div>
          {more > 0 && (
            <p className="mt-1.5 text-detail text-muted-foreground">
              {more} more ·{" "}
              <button type="button" onClick={() => setView("stats")} className="font-bold text-foreground">
                Stats has everyone
              </button>
            </p>
          )}
        </>
      ) : (
        <div className="mt-1" data-pick-stats>
          <StatTable
            seasonId={seasonId}
            couchId={couchId}
            game={game}
            who={[
              { id: "in", label: "Still in" },
              { id: "all", label: "Everyone" },
            ]}
            lead={lead}
            surface="panel"
            span={span}
            onSpan={setSpan}
            pick={{
              can: (key) => {
                const c = choiceOf(key);
                return !!c && !c.why;
              },
              why: (key) => {
                const c = choiceOf(key);
                return !c ? "Not in this pick" : c.why;
              },
              chosen: choices.filter((c) => picked.has(c.id)).map(keyOf),
              verb,
              onToggle: (key) => {
                const c = choiceOf(key);
                if (c && !c.why) onTap(c.id);
              },
            }}
            onOpen={(_, name) => setOpened(name)}
          />
        </div>
      )}
      <PersonSheet
        d={t}
        c={person}
        lead={lead}
        open={!!person}
        onClose={() => setOpened(null)}
        foot={
          personChoice && !personChoice.why ? (
            <div data-person-foot className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <b className="type-caption block truncate text-[20px]">{picked.has(personChoice.id) ? "Picked" : `${verb} ${firstName(personChoice.name)}`}</b>
                <span className="block truncate text-detail text-muted-foreground">{pickName}</span>
              </span>
              <button
                type="button"
                data-person-pick
                onClick={() => {
                  if (!picked.has(personChoice.id)) onTap(personChoice.id);
                  setOpened(null);
                }}
                className="nd-press type-caption h-12 flex-none rounded-[4px] bg-chyron px-5 text-[20px] text-chyron-foreground"
              >
                {picked.has(personChoice.id) ? "Back" : `${verb} ${firstName(personChoice.name)}`}
              </button>
            </div>
          ) : null
        }
      />
    </div>
  );
}

/** A castaway from a pick (the mock's t-person): who, each episode's moments, their number with its rank, the pick at the foot. */
export function PersonSheet({ d, c, lead, open, onClose, foot, back = "Your pick" }: { d: SeasonStats; c: CastStat | null; lead: TableCol; open: boolean; onClose: () => void; foot: ReactNode; back?: string }) {
  const names = d.table.names ?? {};
  const row = c ? d.table.rows.find((r) => r.name === c.name) : null;
  const ranked = row ? sortRows(d.table.rows.filter((r) => !r.left), null, lead) : [];
  const at = row ? ranked.find((x) => x.row.name === row.name) : null;
  const eps = Array.from({ length: d.through }, (_, i) => i + 1).filter((n) => !c?.out || n <= c.out);
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()} title={c?.name ?? ""} back={{ label: back, onClick: onClose }} foot={foot}>
      {c && (
        <div data-person-sheet={c.name} className="pb-4">
          <div className="flex items-end gap-3.5">
            <Face src={c.photo} name={c.first} className="h-[120px] w-[104px] flex-none rounded-[6px] bg-secondary" />
            <div className="min-w-0 pb-1 text-[14.5px]">
              {c.group && <span className="block">{c.group}</span>}
              <b className="mt-1.5 block font-bold">{c.out ? `Out Ep ${c.out}` : "Still in"}</b>
            </div>
          </div>
          <section className="pt-6">
            <h3 className="flex items-baseline justify-between type-label text-muted-foreground">
              <span>Each episode</span>
              <em className="text-detail font-semibold normal-case not-italic tracking-normal">through Ep {d.through}</em>
            </h3>
            {/* An episode a line, what they did in the rulebook's full words (docs/PLAN-watch-along-split.md W7: a show's words are
                anything, so never its short names). */}
            <ul className="mt-2" data-person-episodes>
              {eps.slice(-10).map((n) => {
                const what = c.events.filter((e) => e[0] === n).map((e) => names[e[1]]?.label ?? e[1]);
                return (
                  <li key={n} className="grid grid-cols-[44px_1fr] items-baseline gap-2 border-t border-border py-2 first:border-t-0">
                    <small className="type-num text-detail text-muted-foreground">Ep {n}</small>
                    <span className={`text-body-small leading-snug ${what.length ? "" : "text-muted-foreground"}`}>{what.length ? [...new Set(what)].join(" · ") : "Nothing counted"}</span>
                  </li>
                );
              })}
            </ul>
          </section>
          {row && (
            <section className="pt-6">
              <h3 className="flex items-baseline justify-between type-label text-muted-foreground">
                <span>Their number</span>
                <em className="text-detail font-semibold normal-case not-italic tracking-normal">of {ranked.length} still in</em>
              </h3>
              <div className="mt-1.5 flex min-h-12 items-center justify-between border-b border-border">
                <span className="text-row">{lead.label}</span>
                <span className="text-right">
                  <b className="type-num block text-num">{shown(lead, valueOf(lead, row))}</b>
                  {at?.rank && <small className="block text-detail text-muted-foreground">{at.rank === 1 ? (lead.better === "lower" ? "the fewest" : "the most") : `${at.rank} of ${ranked.length}`}</small>}
                </span>
              </div>
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
}
