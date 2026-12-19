"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, EyeOff } from "lucide-react";
import type { MatchupPlayer, MatchupSide, StatRow } from "../data";
import { Face } from "../show/parts";
import { Sheet } from "../ui/sheet";
import { TeamMark } from "./parts";
import { LineScore } from "./matchup/line-score";
import { SplitBar } from "./matchup/split-bar";
import { surname } from "@/lib/sports/matchup-game";
import { regulationOf } from "@/lib/sports/game-line";

// The stats panel (docs/design-round/stats-panel-intent.md, -pfd.md, -shape.md; the user, 2026-12-19, with a streaming app's Stats sheet:
// "an expandable section like this ... This could also apply to the watch along"): one part for a sports game's numbers in every
// state, on the matchup screen and as the watch along's Stats tab. A head (each team's chance before kickoff; the line score, quiet, once
// it's begun), three two-sided rows (the forecast against the score, then the sport's two that lead: football's total yards and
// takeaways, the same slot before as a season a game and after as this game), View team stats opening the rest in place by Offense,
// Defense and Discipline (live and final, each with the season's figure under it), then each team's players a tap away. It draws what
// it's given: the caller decides what's held (the spoiler shield) and whose clock the numbers are (the watch along's, your moment's).

export interface PanelTeam {
  id: string;
  name: string;
  /** As a door says it ("Giants"). */
  short: string;
  abbreviation: string | null;
  color: string | null;
  score: number | null;
  /** Points by period, played so far. */
  lines: number[];
  winner: boolean | null;
}

export interface StatsPanelProps {
  league: string;
  moment: "pre" | "live" | "final";
  /** "records": before kickoff with the shield holding the season (one Show); "after": begun and held (a covered row, no control). */
  held: "records" | "after" | null;
  sides: [PanelTeam, PanelTeam];
  /** Each team's chance to win (before kickoff's head), away's then home's. */
  chance: [number, number] | null;
  /** The line's projected score. */
  projected: [number, number] | null;
  /** Live: the projected final (so far plus the projection for the time left). */
  pace: [number, number] | null;
  /** The game's team stats (live, final) or the season's a game (before kickoff), in the box's keys. */
  rows: StatRow[];
  /** The season's a game, under each opened game row (live, final). */
  season?: StatRow[];
  /** Each side's roster (the matchup read), for the team doors; none: no doors. */
  rosters?: [MatchupSide | null, MatchupSide | null] | null;
  /** The team you picked (its door carries your white rule). */
  yours?: string | null;
  onShow?: () => void;
  showing?: boolean;
  /** A heading over it ("Team stats"), where it's reached by scrolling past other sections. */
  title?: string;
  /** The rows the plays can't count yet (the watch along behind live: box-only stats wait for the end). */
  partial?: boolean;
  /** View team stats held by the caller (the watch along: kept open across Plays and Stats). */
  fold?: [boolean, (open: boolean) => void];
}

/** A giveaway read from the defence's side: the same counts, the sides swapped, so the longer bar is the better team (PFD A1; the
 *  check: Defense listed the offence's mistakes). Takeaways lead; interceptions, fumbles and sacks follow in Defense. */
const FLIP: Record<string, string> = { turnovers: "Takeaways", interceptions: "Interceptions", fumblesLost: "Fumbles recovered", sacksYardsLost: "Sacks" };
function flipped(r: StatRow): StatRow {
  return { key: r.key === "turnovers" ? "takeaways" : r.key, label: FLIP[r.key], group: r.group, shown: [r.shown[1], r.shown[0]], value: [r.value[1], r.value[0]], lower: false };
}
const defending = (rows: StatRow[]) => rows.map((r) => (FLIP[r.key] && r.lower ? flipped(r) : r));

/** The two rows that lead, and the rest for View team stats: football's total yards and takeaways; another sport's own lead rows. */
export function leadRows(rows: StatRow[]): { lead: StatRow[]; rest: StatRow[] } {
  const read = defending(rows);
  const yards = read.find((r) => r.key === "totalYards");
  if (yards) {
    const tk = read.find((r) => r.key === "takeaways");
    return { lead: tk ? [yards, tk] : [yards], rest: read.filter((r) => r !== yards && r !== tk) };
  }
  const lead = read.filter((r) => r.group === "lead").slice(0, 2);
  return { lead, rest: read.filter((r) => !lead.includes(r)) };
}

const GROUPS: { key: StatRow["group"]; label: string }[] = [
  { key: "offense", label: "Offense" },
  { key: "defense", label: "Defense" },
  { key: "discipline", label: "Discipline" },
];

function Row({ r, colours, sub, names }: { r: StatRow; colours: [string | null, string | null]; sub?: [string, string] | null; names: [string, string] }) {
  return <SplitBar label={r.label} shown={r.shown} value={r.value} colours={colours} lower={r.lower} sub={sub} names={names} />;
}

/** Held: the app's held row, its one Show (before kickoff: the records and the season together, as the hero's records). */
function HeldRow({ onShow, busy }: { onShow?: () => void; busy?: boolean }) {
  return (
    <div data-stats-held className="mt-2 flex min-h-14 items-center gap-3 rounded-[4px] bg-secondary px-3">
      <EyeOff className="size-5 flex-none" aria-hidden />
      <span className="min-w-0 flex-1 text-body-small font-semibold">Records and season stats hidden</span>
      {onShow && (
        <button type="button" data-matchup-show-records onClick={onShow} disabled={busy} className="nd-press -mr-1 inline-flex h-11 flex-none items-center gap-0.5 px-1 text-body-small font-bold disabled:opacity-60">
          {busy ? "Showing…" : "Show"}
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Begun and held: a still hatch where the game's numbers go, no control (the screen's Show the score is the one). */
function CoveredRow() {
  return (
    <div data-stats-covered className="held-hatch mt-2 flex min-h-14 items-center gap-3 rounded-[4px] px-3">
      <EyeOff className="size-5 flex-none" aria-hidden />
      {/* Where its Show is, so it never reads as broken (the check). */}
      <span className="text-body-small font-semibold">
        Game stats <span className="font-normal text-muted-foreground">· hidden with the score</span>
      </span>
    </div>
  );
}

export function StatsPanel(p: StatsPanelProps) {
  const own = useState(false);
  const [open, setOpen] = p.fold ?? own;
  const [team, setTeam] = useState<0 | 1 | null>(null);
  const [a, h] = p.sides;
  const colours: [string | null, string | null] = [a.color, h.color];
  const begun = p.moment !== "pre";
  const { lead, rest } = leadRows(p.held ? [] : p.rows);
  const seasonOf = (key: string) => p.season?.find((s) => s.key === key) ?? null;
  // The season's figure under a game row: a rate's while it's on (a running count under a season's average reads as a bad game: the
  // check), every row's at the final. Said as "season" (the cold read: "avg" said neither whose nor when).
  const sub = (r: StatRow): [string, string] | null => {
    const s = begun ? seasonOf(r.key) : null;
    if (!s || (p.moment === "live" && !s.shown[0].endsWith("%"))) return null;
    return [`season ${s.shown[0]}`, `season ${s.shown[1]}`];
  };
  const names: [string, string] = [a.short, h.short];
  const periods = regulationOf(p.league)?.periods ?? (p.league.startsWith("baseball/") ? 9 : 4);
  const final = p.moment === "final" && !p.held && a.score != null && h.score != null;
  const doors = !!p.rosters && p.held !== "after" && (p.rosters[0] || p.rosters[1]);
  return (
    <section data-stats-panel={p.moment} data-stats-held={p.held ?? undefined} aria-label={p.title ? undefined : "Team stats"} aria-labelledby={p.title ? "stats-panel-title" : undefined} className="px-4">
      {p.title && (
        <h2 id="stats-panel-title" className="type-caption mb-2 text-[19px]">
          {p.title}
        </h2>
      )}
      {/* Before kickoff, which side is which once the hero has scrolled away (the cold read: two blue teams, no name on a row). */}
      {!begun && (
        <div data-stats-key className="flex items-center justify-between pb-1" aria-hidden>
          {[a, h].map((s, i) => (
            <span key={s.id} className={`flex items-center gap-1.5 ${i ? "flex-row-reverse" : ""}`}>
              <TeamMark abbr={s.abbreviation} color={s.color} size="xs" team={`team:${p.league}:${s.id}`} />
              <b className="type-caption text-[14px] text-muted-foreground">{s.short}</b>
            </span>
          ))}
        </div>
      )}
      {/* The head: who's likely before kickoff; the line score, quiet, once it's begun (the periods ahead as dashes). */}
      {!begun && p.chance && <SplitBar label="Chance to win" shown={[`${p.chance[0]}%`, `${p.chance[1]}%`]} value={p.chance} colours={colours} even size="lead" names={names} />}
      {begun && !p.held && (
        <div data-stats-head className="mb-1">
          <LineScore league={p.league} periods={periods} sides={[{ ...a, full: a.name, home: false, record: null }, { ...h, full: h.name, home: true, record: null }]} final={p.moment === "final"} />
        </div>
      )}
      {/* Row 1: the forecast against the score. */}
      {final ? (
        <SplitBar label="Final score" shown={[String(a.score), String(h.score)]} value={[a.score, h.score]} colours={colours} sub={p.projected ? [`projected ${p.projected[0]}`, `projected ${p.projected[1]}`] : null} names={names} />
      ) : p.moment === "live" && !p.held && p.pace ? (
        <SplitBar label="Projected final" shown={[String(p.pace[0]), String(p.pace[1])]} value={p.pace} colours={colours} quiet names={names} />
      ) : p.projected ? (
        <SplitBar label="Projected score" shown={[String(p.projected[0]), String(p.projected[1])]} value={p.projected} colours={colours} quiet names={names} />
      ) : null}
      {p.held === "records" ? (
        <HeldRow onShow={p.onShow} busy={p.showing} />
      ) : p.held === "after" ? (
        <CoveredRow />
      ) : (
        <>
          {lead.map((r) => (
            <Row key={r.key} r={r} colours={colours} names={names} />
          ))}
          {rest.length > 0 && (
            <div data-stats-rest>
              {open && (
                <div className="motion-safe:animate-[nd-fade-in_200ms_cubic-bezier(.16,1,.3,1)_both]">
                  {GROUPS.map((g) => {
                    const rows = rest.filter((r) => (r.group === "lead" ? "offense" : r.group) === g.key);
                    return rows.length ? (
                      <div key={g.key} data-stats-group={g.key} className="mt-4">
                        <h3 className="type-caption text-[15px] text-muted-foreground">{g.label}</h3>
                        {rows.map((r) => (
                          <Row key={r.key} r={r} colours={colours} sub={sub(r)} names={names} />
                        ))}
                      </div>
                    ) : null;
                  })}
                  {p.partial && <p className="mt-3 text-center text-detail text-muted-foreground">More stats when you reach the final</p>}
                </div>
              )}
              <button type="button" data-stats-more aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex h-11 w-full items-center justify-center gap-1 text-body-small font-semibold">
                {open ? "Hide team stats" : "View team stats"}
                <ChevronDown className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
              </button>
            </div>
          )}
        </>
      )}
      {/* Each team's players, a tap away, in the sides' order. */}
      {doors && (
        <div data-stats-doors className="mt-2 grid grid-cols-2 gap-[3px]">
          {([0, 1] as const).map((i) => {
            const s = p.sides[i];
            const mine = p.yours === s.id;
            return (
              <button
                key={s.id}
                type="button"
                data-stats-roster={s.id}
                data-yours={mine ? "1" : undefined}
                disabled={!p.rosters?.[i]}
                onClick={() => setTeam(i)}
                className={`nd-press flex min-h-12 min-w-0 items-center gap-2 bg-card px-2.5 text-left disabled:opacity-50 ${mine ? "shadow-[inset_0_2px_0_var(--foreground)]" : ""} ${i ? "rounded-r-[4px]" : "rounded-l-[4px]"}`}
              >
                <TeamMark abbr={s.abbreviation} color={s.color} size="xs" team={`team:${p.league}:${s.id}`} />
                {/* The name over "players": a long name ("Commanders") keeps its door whole at 390. */}
                <span className="min-w-0 flex-1 leading-tight">
                  <b className="type-caption block truncate text-[15px]">{s.short}</b>
                  <span className="block text-[12.5px] text-muted-foreground">players</span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            );
          })}
        </div>
      )}
      {doors && <TeamSheet league={p.league} team={team === null ? null : p.sides[team]} side={team === null ? null : (p.rosters?.[team] ?? null)} onClose={() => setTeam(null)} />}
    </section>
  );
}

const STATUS: Record<string, string> = { O: "Out", D: "Doubtful", Q: "Questionable", IR: "Injured reserve", PUP: "Unable to practice" };
const SEVERE = (code: string) => code === "O" || code === "IR" || code === "PUP" || /^IL\d+$/.test(code);

function PlayerRow({ p }: { p: MatchupPlayer }) {
  return (
    <li data-team-player={p.id} className="flex min-h-14 items-center gap-3 border-b border-border py-2">
      <Face src={p.photo} name={p.name} className="size-10 flex-none rounded-full bg-secondary object-cover object-top text-[15px]" />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[15px] font-semibold">
          {surname(p.name)}
          {p.jersey ? <span className="type-num ml-1 font-normal text-muted-foreground">#{p.jersey}</span> : null}
        </b>
        <span className="block text-detail text-muted-foreground">{p.position ?? ""}</span>
      </span>
      {p.code && (
        <span className={`type-caption flex-none rounded-[2px] px-1.5 py-0.5 text-[11px] ${SEVERE(p.code) ? "bg-live text-live-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>{STATUS[p.code] ?? p.status ?? p.code}</span>
      )}
    </li>
  );
}

/** A team's players for this game: who's hurt first (out first), then everyone by the sport's positions. */
export function TeamSheet({ league, team, side, onClose }: { league: string; team: PanelTeam | null; side: MatchupSide | null; onClose: () => void }) {
  const roster = side?.roster ?? [];
  const hurt = roster.filter((p) => p.code).sort((x, y) => Number(!SEVERE(x.code!)) - Number(!SEVERE(y.code!)));
  const well = roster.filter((p) => !p.code);
  return (
    <Sheet
      open={!!team}
      onOpenChange={(o) => !o && onClose()}
      title={
        team ? (
          <span className="inline-flex items-center gap-2">
            <TeamMark abbr={team.abbreviation} color={team.color} size="sm" team={`team:${league}:${team.id}`} />
            {team.short} players
          </span>
        ) : (
          ""
        )
      }
      subtitle={roster.length ? `${roster.length} on the roster${hurt.length ? ` · ${hurt.length} hurt` : ""}` : undefined}
    >
      <div data-team-sheet={team?.id ?? ""} className="pb-6">
        {!side?.rosterKnown ? (
          <p className="py-6 text-center text-body-small text-muted-foreground">No roster from the league yet</p>
        ) : (
          <>
            {hurt.length > 0 && (
              <>
                <h3 className="type-caption mt-1 text-[15px] text-muted-foreground">Hurt</h3>
                <ul>{hurt.map((p) => <PlayerRow key={p.id} p={p} />)}</ul>
              </>
            )}
            {/* Everyone else under their position (the roster's own order: the sport's positions first), a real roster being ~53. */}
            {[...new Set(well.map((p) => p.position ?? ""))].map((pos) => (
              <div key={pos || "other"}>
                <h3 className="type-caption mt-5 text-[15px] text-muted-foreground">{pos || "Others"}</h3>
                <ul>{well.filter((p) => (p.position ?? "") === pos).map((p) => <PlayerRow key={p.id} p={p} />)}</ul>
              </div>
            ))}
            {!roster.length && <p className="py-6 text-center text-body-small text-muted-foreground">No players listed</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
