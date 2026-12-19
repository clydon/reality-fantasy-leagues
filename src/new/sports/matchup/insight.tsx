"use client";

import { useState } from "react";
import { ChevronDown, EyeOff } from "lucide-react";
import type { MatchupGame, MatchupSide, PickMatchup, StatRow } from "../../data";
import { PlayerPlate } from "../../ui/plate-parts";
import { TeamMark } from "../parts";
import { dayOf } from "../scores";
import { Leaders } from "./leaders";
import { SplitBar } from "./split-bar";
import type { Moment } from "./model";
import { onPace, playedFromDetail, type GameProjection } from "@/lib/sports/game-line";

// The insight panel (docs/design-round/matchup-spec.md, a shared part): the numbers that inform a pick before, and tell the game during
// and after, read across in the two teams' colours (the two-sided bar). Three rows first and More grouped, opening in place (the stat
// level of the drill tree). Before: the form (the last five), points scored and allowed a game, the season's leaders; More: who's hurt
// and this season's meeting. On and after: the team stats (total, passing, rushing yards; More: Offense, Defense, Discipline) and the
// game's leaders. Held (results are spoilers), one row in its place whose Show is the shield's.

/** A section's More: its rows open in place, under it, the same page (no sheet over a page). */
function More({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {open && <div className="motion-safe:animate-[nd-fade-in_200ms_cubic-bezier(.16,1,.3,1)_both]">{children}</div>}
      <button type="button" data-matchup-more={label} aria-expanded={open} onClick={() => setOpen((x) => !x)} className="nd-press flex h-11 w-full items-center justify-center gap-1 text-body-small font-semibold">
        {open ? "Less" : label}
        <ChevronDown className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
    </div>
  );
}

/** Held: one row where the numbers would be, its Show the hold's own. */
export function HeldRow({ what, onShow, busy }: { what: string; onShow: () => void; busy?: boolean }) {
  return (
    <div data-matchup-held-row className="mt-2 flex min-h-14 items-center gap-3 rounded-[4px] bg-secondary px-3">
      {/* Held: the struck eye (an open eye says "shown": round 1's check). */}
      <EyeOff className="size-5 flex-none" aria-hidden />
      <span className="min-w-0 flex-1 text-body-small font-semibold">{what}</span>
      <button type="button" data-matchup-show-records onClick={onShow} disabled={busy} className="nd-press -mr-1 inline-flex h-11 flex-none items-center gap-0.5 px-1 text-body-small font-bold disabled:opacity-60">
        {busy ? "Showing…" : "Show"}
        <ChevronDown className="size-4 -rotate-90 text-muted-foreground" aria-hidden />
      </button>
    </div>
  );
}

/** The last five, mirrored: away's newest nearest the middle, home's the same; W full ink, L outlined. */
function Form({ a, b }: { a: MatchupSide; b: MatchupSide }) {
  const mark = (r: MatchupSide["last"][number]) => (
    <span
      key={r.event}
      title={`${r.result === "W" ? "Won" : r.result === "L" ? "Lost" : "Tied"} ${r.score[0]}-${r.score[1]}`}
      className={`type-caption grid size-[22px] place-items-center rounded-[3px] text-[11px] ${r.result === "W" ? "bg-foreground/[0.14] text-foreground" : r.result === "T" ? "bg-foreground/[0.07] text-muted-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
    >
      {r.result}
    </span>
  );
  const said = (s: MatchupSide) => s.last.map((r) => `${r.result === "W" ? "won" : r.result === "L" ? "lost" : "tied"} ${r.score[0]}-${r.score[1]}`).join(", ") || "none yet";
  return (
    <div data-matchup-form className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2" aria-label={`The last five. ${a.short}: ${said(a)}. ${b.short}: ${said(b)}.`}>
      <span className="flex justify-start gap-1" aria-hidden>
        {[...a.last].reverse().map(mark)}
      </span>
      <span className="text-center text-detail text-muted-foreground" aria-hidden>
        Last 5
      </span>
      <span className="flex justify-end gap-1" aria-hidden>
        {b.last.map(mark)}
      </span>
    </div>
  );
}

const STATUS: Record<string, string> = { O: "Out", D: "Doubtful", Q: "Questionable", IR: "Injured reserve", PUP: "Unable to practice" };

function Hurt({ m, g, league }: { m: PickMatchup; g: MatchupGame; league: string }) {
  const colours = [g.sides[0].color, g.sides[1].color];
  return (
    <div data-matchup-hurt className="flex flex-col gap-3 py-2">
      {m.sides.map((s, i) => (
        <div key={s.id} className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-body-small">
            <TeamMark abbr={g.sides[i].abbreviation} color={colours[i]} size="xs" team={`team:${league}:${s.id}`} />
            <b className="type-caption text-[15px]">{s.short}</b>
            <span className="text-muted-foreground">· {s.hurt.length ? `${s.hurt.length} hurt` : s.rosterKnown ? "nobody hurt" : "not listed"}</span>
          </p>
          {s.hurt.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {s.hurt.slice(0, 4).map((p, j) => (
                <PlayerPlate key={p.id} name={p.name} photo={p.photo} position={p.position} colour={colours[i]} tag={{ tone: p.code === "O" || p.code === "IR" ? "live" : "quiet", text: STATUS[p.code] ?? p.status }} i={j} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** A projected score as a split's row ("Projected score 21 · 24"), each team's share in its colour. */
function ProjectedRow({ score, colours, label = "Projected score" }: { score: [number, number]; colours: [string | null, string | null]; label?: string }) {
  return <SplitBar label={label} shown={[String(score[0]), String(score[1])]} value={score} colours={colours} />;
}

/** Who's favoured, from the game's line (lib/sports/game-line.ts, the slate's one source): each team's chance as one split, then its
 *  projected score a step down; the predictor's chances only where there's no line; else the line in words; else nothing. A forecast,
 *  never a result. */
export function Favoured({ g, m, p }: { g: MatchupGame; m: PickMatchup | null; p: GameProjection | null }) {
  const [a, h] = g.sides;
  const chance = p?.chance ?? g.predictor;
  if (chance || p?.score)
    return (
      <div data-matchup-favoured className="px-4">
        {chance && <SplitBar label="Each team's chance to win" shown={[`${chance[0]}%`, `${chance[1]}%`]} value={chance} colours={[a.color, h.color]} even size="lead" />}
        {p?.score && (
          <div data-matchup-projected className="mt-2">
            <ProjectedRow score={p.score} colours={[a.color, h.color]} />
          </div>
        )}
      </div>
    );
  const line = m?.line;
  if (!line || (!line.even && !line.favorite)) return null;
  const fav = line.favorite === a.id ? a : line.favorite === h.id ? h : null;
  return (
    <p data-matchup-favoured className="px-4 text-center text-body-small">
      {line.even ? "Even: no favourite" : fav ? <><b className="font-semibold">{fav.name}</b> <span className="text-muted-foreground">favoured by {line.by}</span></> : null}
    </p>
  );
}

function statRows(rows: StatRow[], colours: [string | null, string | null]) {
  return rows.map((r) => <SplitBar key={r.key} label={r.label} shown={r.shown} value={r.value} colours={colours} lower={r.lower} />);
}

export function MatchupInsight({ g, m, p, league, moment, held, recordsHeld, onShow, onShowRecords, showing }: { g: MatchupGame; m: PickMatchup | null; p: GameProjection | null; league: string; moment: Moment; held: boolean; recordsHeld: boolean; onShow: () => void; onShowRecords: () => void; showing: boolean }) {
  const colours: [string | null, string | null] = [g.sides[0].color, g.sides[1].color];
  if (moment === "pre") {
    const [a, b] = m ? m.sides : [null, null];
    return (
      <section data-matchup-insight="pre" aria-labelledby="matchup-insight" className="mt-8 px-4">
        <h2 id="matchup-insight" className="type-caption text-[19px]">
          Going in
        </h2>
        {recordsHeld ? (
          <HeldRow what="Records hidden" onShow={onShowRecords} />
        ) : !m || !a || !b ? (
          <div aria-busy className="mt-2 h-[150px] animate-pulse rounded-[4px] bg-secondary" />
        ) : (
          <>
            <Form a={a} b={b} />
            <SplitBar label="Points a game" shown={[a.points?.scored.toFixed(1) ?? "–", b.points?.scored.toFixed(1) ?? "–"]} value={[a.points?.scored ?? null, b.points?.scored ?? null]} colours={colours} />
            <SplitBar label="Allowed a game" shown={[a.points?.allowed.toFixed(1) ?? "–", b.points?.allowed.toFixed(1) ?? "–"]} value={[a.points?.allowed ?? null, b.points?.allowed ?? null]} colours={colours} lower />
            {g.leaders.length > 0 && (
              <div className="mt-4">
                <h3 className="type-caption text-[15px] text-muted-foreground">This season&rsquo;s leaders</h3>
                <Leaders rows={g.leaders} />
              </div>
            )}
            <More label="Injuries and last meeting">
              <Hurt m={m} g={g} league={league} />
              {m.meetings[0] && (
                <p data-matchup-met className="py-2 text-center text-body-small text-muted-foreground">
                  Last met:{" "}
                  <b className="font-semibold text-foreground">
                    {m.meetings[0].winner ? `${m.sides.find((s) => s.id === m.meetings[0].winner)?.short ?? ""} won ${m.meetings[0].score[0]}-${m.meetings[0].score[1]}` : `Tied ${m.meetings[0].score[0]}-${m.meetings[0].score[1]}`}
                  </b>
                  {m.meetings[0].at ? ` · ${dayOf(m.meetings[0].at)}` : ""}
                </p>
              )}
            </More>
          </>
        )}
      </section>
    );
  }
  if (held)
    return (
      <section data-matchup-insight="held" className="mt-6 px-4">
        <HeldRow what={moment === "final" ? "The score and the stats are held" : "The score and the plays are held"} onShow={onShow} busy={showing} />
      </section>
    );
  const lead = g.stats.filter((r) => r.group === "lead");
  // How the score is tracking against the line's projection (BACKLOG 551): while it's on, where each team is heading (so far plus the
  // projection for the time left); at the final, the projection beside the score it's measured against (the head's).
  const played = moment === "live" ? playedFromDetail(league, g.detail) : null;
  const pace: [number, number] | null = p?.score && played !== null && g.sides.every((s) => s.score != null) ? [onPace(p.score[0], g.sides[0].score ?? 0, played), onPace(p.score[1], g.sides[1].score ?? 0, played)] : null;
  const projected = p?.score ? (
    <div data-matchup-projected={moment}>
      {pace && <ProjectedRow score={pace} colours={colours} label="On pace to score" />}
      <ProjectedRow score={p.score} colours={colours} />
    </div>
  ) : null;
  const group = (k: StatRow["group"]) => g.stats.filter((r) => r.group === k);
  // Once it's over the leaders fold to one row (PFD's round 2: they rode into the final's first view), as Going in's extras do.
  const leaders =
    g.leaders.length > 0 ? (
      moment === "final" ? (
        <div className="mb-8">
          <More label="Game leaders">
            <Leaders rows={g.leaders} />
          </More>
        </div>
      ) : (
        <div className="mt-8">
          <h2 className="type-caption text-[19px]">Leaders so far</h2>
          <Leaders rows={g.leaders} />
        </div>
      )
    ) : null;
  return (
    <section data-matchup-insight={moment} aria-labelledby="matchup-insight" className="mt-8 px-4">
      {moment === "final" && leaders}
      {(lead.length > 0 || projected) && (
        <>
          <h2 id="matchup-insight" className="type-caption text-[19px]">
            Team stats
          </h2>
          {projected}
          {statRows(lead, colours)}
          {lead.length > 0 && <More label="All team stats">
            {(["offense", "defense", "discipline"] as const).map((k) =>
              group(k).length ? (
                <div key={k} className="mt-3">
                  <h3 className="type-caption text-[15px] text-muted-foreground">{k === "offense" ? "Offense" : k === "defense" ? "Defense" : "Discipline"}</h3>
                  {statRows(group(k), colours)}
                </div>
              ) : null
            )}
          </More>}
        </>
      )}
      {moment !== "final" && leaders}
    </section>
  );
}

/** The last play while it's on (the screen puts it straight under More picks, before the line score: PFD's round 2, the first view's
 *  order). */
export function LastPlay({ g }: { g: MatchupGame }) {
  if (!g.live?.play) return null;
  return (
    <p data-matchup-last-play className="mx-4 mt-6 rounded-[4px] bg-secondary px-3 py-2.5 text-body-small">
      <span className="text-muted-foreground">{g.live.down ? `${g.live.down} · ` : ""}Last play </span>
      <b className="font-semibold">{g.live.play}</b>
    </p>
  );
}
