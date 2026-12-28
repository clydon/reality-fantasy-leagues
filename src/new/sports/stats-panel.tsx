"use client";

import { AthleteDoor } from "../face/athlete-door";
import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, EyeOff } from "lucide-react";
import type { MatchupPlayer, MatchupSide, StatRow } from "../data";
import { Segmented } from "../settings/controls";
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
// Defense and Discipline (live and final, each with the season's figure under it), then each team's players a tap away (who starts, the
// bench, who's out: lib/sports/players-sheet.ts), held or not: they're public before kickoff. It draws what it's given: the caller decides
// what's held (the spoiler shield) and whose clock the numbers are (the watch along's, your moment's).

export interface PanelTeam {
  id: string;
  name: string;
  /** As a door says it ("Giants"). */
  short: string;
  abbreviation: string | null;
  color: string | null;
  alt?: string | null;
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
  /** You're behind the game live: nothing said of a player since it began (hurt in it) shows, as while it's held. */
  behind?: boolean;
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
  // Whose players are open, and whose were last (the sheet keeps them as it slides away).
  const [team, setTeam] = useState<0 | 1 | null>(null);
  const [last, setLast] = useState<0 | 1>(0);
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
  const doors = !!p.rosters && (p.rosters[0] || p.rosters[1]);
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
              <TeamMark abbr={s.abbreviation} color={s.color} alt={s.alt} size="xs" team={`team:${p.league}:${s.id}`} />
              <b className="type-caption text-detail text-muted-foreground">{s.short}</b>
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
                        <h3 className="type-label text-muted-foreground">{g.label}</h3>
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
                onClick={() => {
                  setLast(i);
                  setTeam(i);
                }}
                className={`nd-press flex min-h-12 min-w-0 items-center gap-2 bg-card px-2.5 text-left disabled:opacity-50 ${mine ? "shadow-[inset_0_2px_0_var(--foreground)]" : ""} ${i ? "rounded-r-[4px]" : "rounded-l-[4px]"}`}
              >
                <TeamMark abbr={s.abbreviation} color={s.color} alt={s.alt} size="xs" team={`team:${p.league}:${s.id}`} />
                {/* The name over "players": a long name ("Commanders") keeps its door whole at 390. */}
                <span className="min-w-0 flex-1 leading-tight">
                  <b className="block truncate text-row font-bold">{s.short}</b>
                  <span className="block text-detail text-muted-foreground">players</span>
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            );
          })}
        </div>
      )}
      {doors && <TeamSheet league={p.league} team={p.sides[last]} side={p.rosters?.[last] ?? null} open={team !== null} going={p.held === "after" || !!p.behind} onClose={() => setTeam(null)} />}
    </section>
  );
}

const STATUS: Record<string, string> = { O: "Out", D: "Doubtful", Q: "Questionable", IR: "Injured reserve", PUP: "Unable to practice", SUSP: "Suspended" };
const SEVERE = (code: string) => code === "O" || code === "IR" || code === "PUP" || code === "SUSP" || /^IL\d+$/.test(code);

/** One player: their face, surname and number, where they play (`as`: their place in this game's lineup), and what's said of their health. */
function PlayerRow({ league, p, as, going }: { league: string; p: MatchupPlayer; as?: string; going: boolean }) {
  const code = going && p.since ? null : p.code;
  return (
    <li data-team-player={p.id} className="border-b border-border">
      <AthleteDoor league={league} who={{ id: p.id, name: p.name, photo: p.photo, role: p.position, number: p.jersey, last: p.last, hurt: code }} className="flex min-h-14 w-full items-center gap-3 py-2">
      <Face src={p.photo} name={p.name} className="size-10 flex-none rounded-full bg-secondary object-cover object-top text-row" />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold">
          {surname(p.name, p.last)}
          {p.jersey ? <span className="type-num ml-1 font-normal text-muted-foreground">#{p.jersey}</span> : null}
        </b>
        <span className="block text-detail text-muted-foreground">{as ?? p.position ?? ""}</span>
      </span>
      {code && <span className={`type-kicker flex-none rounded-[2px] px-1.5 py-0.5 ${SEVERE(code) ? "bg-live text-live-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>{STATUS[code] ?? p.status ?? code}</span>}
      </AthleteDoor>
    </li>
  );
}

/**
 * A team's players for this game (lib/sports/players-sheet.ts), a unit at a time where the sport has them (football's Offense, Defense and
 * Special teams: the first each time it opens): who starts, the bench, who's out at the bottom. `going`: only what was known going in (its
 * score is held, or you're behind it).
 */
export function TeamSheet({ league, team, side, open, going, onClose }: { league: string; team: PanelTeam; side: MatchupSide | null; open: boolean; going: boolean; onClose: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<string | null>(null);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setAt(null);
  }
  const roster = side?.roster ?? [];
  const sheet = side?.sheet ?? null;
  const units = sheet?.units ?? [];
  const unit = units.find((u) => u.key === at) ?? units[0];
  const people = new Map(roster.map((p) => [p.id, p]));
  const counts = [sheet?.starters != null ? `${sheet.starters} starters` : `${roster.length} on the roster`, sheet?.out ? `${sheet.out} out` : null];
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={
        <span className="inline-flex items-center gap-2">
          <TeamMark abbr={team.abbreviation} color={team.color} alt={team.alt} size="sm" team={`team:${league}:${team.id}`} />
          {team.short} players
        </span>
      }
      subtitle={roster.length ? counts.filter(Boolean).join(" · ") : undefined}
      // The switch stays put over the list, and its height with it, however many a unit has.
      tall={units.length > 1}
      bar={
        units.length > 1 ? (
          <div className="flex-none px-4 pb-2">
            <Segmented
              label="Which players"
              options={units.map((u) => ({ id: u.key, title: u.label }))}
              value={unit.key}
              attrs={(id) => ({ "data-team-unit": id })}
              onPick={(id) => {
                setAt(id);
                body.current?.parentElement?.scrollTo({ top: 0 });
              }}
            />
          </div>
        ) : undefined
      }
    >
      <div ref={body} data-team-sheet={team.id} className="pb-6">
        {!side?.rosterKnown ? (
          <p className="py-6 text-center text-detail text-muted-foreground">No roster from the league yet</p>
        ) : !unit ? (
          <p className="py-6 text-center text-detail text-muted-foreground">No players listed</p>
        ) : (
          unit.groups.map((g) => (
            <div key={g.key} data-team-group={g.key} className="mt-5 first:mt-1">
              <h3 className="type-label text-muted-foreground">{g.label}</h3>
              <ul>
                {g.rows.map((r) => {
                  const p = people.get(r.id);
                  return p && <PlayerRow league={league} key={r.id} p={p} as={r.as} going={going} />;
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </Sheet>
  );
}
