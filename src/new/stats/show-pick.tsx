"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import type { CastStat } from "@/lib/game/cast-stats";
import type { SeasonStats } from "@/lib/server/season-stats";
import { chipsFor } from "@/lib/sports/leaders";
import { shown, sortRows, valueOf, type TableCol, type TableRow } from "@/lib/stats/table";
import { useSeasonStats } from "../data";
import { Face } from "../show/parts";
import { Sheet } from "../ui/sheet";
import { PickStatsSwitch } from "./pick-list";
import { ScopeSwitch, StatsTableView, TableChips, type TableSort } from "./stats-table";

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
}

const firstName = (n: string) => n.split(" ")[0];

export function ShowPick({
  seasonId,
  couchId,
  lead,
  choices,
  chosen,
  onTap,
  pickName,
  plates,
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
}) {
  const q = useSeasonStats(seasonId, couchId);
  const d = q.data ?? null;
  const [view, setView] = useState<"pick" | "stats">("pick");
  const [scope, setScope] = useState<"in" | "all">("in");
  const [chipKey, setChipKey] = useState<string | null>(null);
  const [sort, setSort] = useState<TableSort | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const byName = useMemo(() => new Map((d?.table.rows ?? []).map((r) => [r.name.toLowerCase(), r])), [d]);
  const idOfName = useMemo(() => new Map(choices.map((c) => [c.name.toLowerCase(), c.id])), [choices]);
  if (!lead || !d || !d.table.rows.length) return <>{plates}</>;
  const rowOf = (c: ShowChoice): TableRow => byName.get(c.name.toLowerCase()) ?? { id: c.name, name: c.name, short: firstName(c.name), photo: c.photo, tag: null, sub: null, team: null, games: 0, stats: {} };
  // The plates in the lead's order (best first), whoever can't be picked after them.
  const order = sortRows(choices.filter((c) => !c.why).map(rowOf), null, lead);
  const rank = new Map(order.map((x, i) => [x.row.name.toLowerCase(), i]));
  const sorted = [...choices].sort((a, b) => Number(!!a.why) - Number(!!b.why) || (rank.get(a.name.toLowerCase()) ?? 999) - (rank.get(b.name.toLowerCase()) ?? 999));
  const through = d.table.through.replace(/^Through /, "through ");
  const placed = chipsFor(d.table.chips, lead);
  const chip = placed.chips.find((c) => c.key === (chipKey ?? placed.chip)) ?? placed.chips[0];
  const s = sort && chip.cols.some((c) => c.id === sort.col) ? sort : chip.key === placed.chip && placed.col ? { col: placed.col, flip: false } : { col: chip.cols[0].id, flip: false };
  const picked = new Set(chosen);
  const choiceOf = (r: TableRow) => choices.find((c) => c.id === idOfName.get(r.name.toLowerCase())) ?? null;
  const pickedName = choices.find((c) => picked.has(c.id))?.name ?? null;
  const person = opened ? (d.cast.find((c) => c.name === opened) ?? null) : null;
  const personChoice = person ? (choices.find((c) => c.name === person.name) ?? null) : null;
  return (
    <div data-show-pick>
      <PickStatsSwitch view={view} onView={setView} picked={pickedName ? firstName(pickedName) : null} />
      {view === "pick" ? (
        <>
          <p className="flex items-baseline justify-between gap-2 pb-2 pt-3.5 text-[13px] text-muted-foreground">
            <span className="min-w-0">
              <b className="font-bold text-foreground">{lead.short}</b> · {through}
            </span>
            <span className="flex-none">{lead.better === "lower" ? "fewest first" : "most first"}</span>
          </p>
          <div className="grid grid-cols-3 gap-2 pb-1" data-pick-plates>
            {sorted.map((c) => {
              const on = picked.has(c.id);
              const row = rowOf(c);
              const v = c.why ? null : valueOf(lead, row);
              // A question's faces carry no group: the stats row's (their tribe now) stands in.
              const group = c.group ?? (row.tag ? { name: row.tag.label, color: row.tag.colour } : null);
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
                  className={`relative overflow-hidden rounded-[5px] bg-plate text-left text-plate-foreground ${c.why ? "opacity-45" : ""} ${on ? "shadow-[0_0_0_3px_var(--card),0_0_0_5px_var(--foreground)]" : ""}`}
                >
                  <Face src={c.photo} name={c.name} className="aspect-[4/4.4] w-full text-[28px]" />
                  {on && (
                    <span className="absolute right-1.5 top-1.5 grid size-[26px] place-items-center rounded-full bg-foreground text-background shadow-[0_1px_4px_rgba(0,0,0,.4)]">
                      <Check className="size-[15px]" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                  <span className="block px-2 pb-2 pt-1.5">
                    <b className="type-caption block truncate text-[17px]">{firstName(c.name)}</b>
                    <span className="mt-0.5 flex items-center justify-between gap-1 text-[12.5px] text-plate-muted">
                      <span className="inline-flex min-w-0 items-center gap-1">
                        {group && <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: group.color ?? "var(--plate-muted)" }} />}
                        <span className="truncate">{c.why ?? group?.name ?? "Still in"}</span>
                      </span>
                      {v !== null && <b className="type-num flex-none text-[18px] text-plate-foreground">{shown(lead, v)}</b>}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="mt-3" data-pick-stats>
          <TableChips
            chips={placed.chips}
            value={chip.key}
            label="Part of the show"
            onPick={(k) => {
              setChipKey(k);
              setSort(null);
            }}
          />
          <div className="flex items-center justify-between gap-2 pb-1 pt-2.5">
            <ScopeSwitch
              value={scope}
              onPick={setScope}
              label="Who"
              options={[
                { id: "in", label: "Still in" },
                { id: "all", label: "Everyone" },
              ]}
            />
            <span className="text-right text-[13px] text-muted-foreground">{d.table.through}</span>
          </div>
          <StatsTableView
            table={d.table}
            chip={chip}
            rows={scope === "in" ? d.table.rows.filter((r) => !r.left) : d.table.rows}
            sort={s}
            onSort={setSort}
            sport={false}
            ground="bg-card"
            onOpen={(r) => setOpened(r.name)}
            restLabel={(n) => `Nothing counted · ${n}`}
            pick={{
              why: (r) => {
                const c = choiceOf(r);
                return !c ? (r.left ? "Out" : "Not in this pick") : c.why;
              },
              picked: (r) => {
                const c = choiceOf(r);
                return !!c && picked.has(c.id);
              },
              onToggle: (r) => {
                const c = choiceOf(r);
                if (c && !c.why) onTap(c.id);
              },
            }}
          />
        </div>
      )}
      <PersonSheet
        d={d}
        c={person}
        lead={lead}
        open={!!person}
        onClose={() => setOpened(null)}
        foot={
          personChoice && !personChoice.why ? (
            <div data-person-foot className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <b className="type-caption block truncate text-[20px]">{picked.has(personChoice.id) ? "Picked" : `Pick ${firstName(personChoice.name)}`}</b>
                <span className="block truncate text-[13px] text-muted-foreground">{pickName}</span>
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
                {picked.has(personChoice.id) ? "Back" : `Pick ${firstName(personChoice.name)}`}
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
            <h3 className="flex items-baseline justify-between text-[12.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              <span>Each episode</span>
              <em className="text-[13px] font-semibold normal-case not-italic tracking-normal">through Ep {d.through}</em>
            </h3>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {eps.slice(-10).map((n) => {
                const what = c.events.filter((e) => e[0] === n).map((e) => names[e[1]]?.short ?? e[1]);
                return (
                  <div key={n} className="flex min-h-[88px] flex-col gap-1 rounded-[6px] bg-secondary px-1.5 py-2">
                    <small className="text-[11px] font-bold text-muted-foreground">EP {n}</small>
                    <span className={`text-[11.5px] leading-[1.25] ${what.length ? "" : "text-muted-foreground"}`}>{what.length ? [...new Set(what)].join(", ") : "Nothing counted"}</span>
                  </div>
                );
              })}
            </div>
          </section>
          {row && (
            <section className="pt-6">
              <h3 className="flex items-baseline justify-between text-[12.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                <span>Their number</span>
                <em className="text-[13px] font-semibold normal-case not-italic tracking-normal">of {ranked.length} still in</em>
              </h3>
              <div className="mt-1.5 flex min-h-12 items-center justify-between border-b border-border">
                <span className="text-[15px]">{lead.label}</span>
                <span className="text-right">
                  <b className="type-num block text-[22px]">{shown(lead, valueOf(lead, row))}</b>
                  {at?.rank && <small className="block text-[12.5px] text-muted-foreground">{at.rank === 1 ? (lead.better === "lower" ? "the fewest" : "the most") : `${at.rank} of ${ranked.length}`}</small>}
                </span>
              </div>
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
}
