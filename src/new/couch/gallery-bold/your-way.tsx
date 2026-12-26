"use client";

import { useState } from "react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Spec } from "@/lib/game/start-gallery/index.js";
import { sportOf } from "@/lib/sports";
import { needCounts, needPositions, needsOf, scoringGroups, scoringPositions, statGameOf, statGames } from "@/lib/sports/your-way";
import { toast } from "../../ui/toast";
import { Group, Opened, PartLabel, Row, Seg, Stepper } from "./setup";
import { StatPoints } from "./sport-parts";
import type { Whose } from "./whose";
import { startWord } from "@/lib/sports/make-game";

// A sport's game made your way (round e3x: docs/design-round/e3x-spec.md; the user, 2026-12-12: "lockdown the player pool to just two
// teams. Or even just one team so two patriots fans can essentially have a wr+rb draft for most touchdowns, or most yards"): who you
// pick from, which positions, what scores. Each is a control set to the likely answer with its own option beside it, on every sport's
// draft or pick where it fits; the rules are src/lib/sports/your-way.ts's.

type GM = typeof GalleryModule;
type PG = Parameters<GM["check"]>[1];
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const whereOf = (spec: Spec) => (isObj(spec.pool) && isObj(spec.pool.where) ? spec.pool.where : null);
const pointsOf = (spec: Spec) => (isObj(spec.score) && isObj(spec.score.points) ? (spec.score.points as Record<string, number>) : null);

/** `spec` with its pool's `key` set (or left out: null). */
function withWhere(spec: Spec, key: string, v: unknown[] | null): Spec {
  const where = { ...(whereOf(spec) ?? {}) } as Record<string, unknown>;
  if (v) where[key] = v;
  else delete where[key];
  const pool = isObj(spec.pool) ? spec.pool : { of: "cast" };
  return { ...spec, pool: { ...pool, where: Object.keys(where).length ? where : null } } as Spec;
}

/** `spec` drafted from these teams alone (Draft from: the draft card's Patriots, round e3y). */
export const withTeams = (spec: Spec, ids: string[]) => withWhere(spec, "teams", ids);

/** A change, unless our check finds a problem the game didn't have: then it's said, and nothing changes (TeamPart's way). */
function guarded(gm: GM, spec: Spec, pg: PG, next: Spec, onSpec: (s: Spec) => void) {
  const had = new Set(gm.check(spec, pg).problems);
  const why = gm.check(next, pg).problems.find((x) => !had.has(x));
  if (why) return void toast.quiet(why);
  onSpec(next);
}

/**
 * Pick from (was the line "Draft from: Patriots and Bills players · 119"): the scope's two teams, or one of them. Shown where the game
 * draws from two teams (one game, a series); a team's season says its one team as a sentence. The count is who can be drafted: those
 * teams' players at positions that can score here.
 */
export function PickFrom({ gm, spec, pg, whose, league, poolOf, verb, onSpec }: { gm: GM; spec: Spec; pg: PG; whose: Whose; league: string; poolOf: { team: string | null; position: string | null; props?: Record<string, string[]> }[] | null; verb: "Draft" | "Pick"; onSpec: (s: Spec) => void }) {
  const own = whereOf(spec)?.teams;
  const chosen = Array.isArray(own) && own.length === 1 ? String(own[0]) : "both";
  const groups = (whereOf(spec)?.positions as string[] | undefined) ?? scoringGroups(sportOf(league), pointsOf(spec));
  const ids = chosen === "both" ? whose.teams.map((t) => t.id) : [chosen];
  const roles = scoringPositions(sportOf(league), pointsOf(spec));
  const count = whose.count === null || !poolOf ? null : poolOf.filter((p) => p.team && ids.includes(String(p.team)) && (!groups || (p.position && groups.includes(p.position))) && (!roles || !p.props?.position || p.props.position.some((r) => roles.includes(r)))).length;
  const aside = count === null ? "getting them…" : `${count} players`;
  if (whose.teams.length !== 2) {
    return (
      <p data-gallery-whose className="mb-3 type-body ">
        <b className="font-semibold">{verb} from:</b> {whose.teams[0]?.short} players only<span className="text-muted-foreground"> · {aside}</span>
      </p>
    );
  }
  const pick = (v: string) => guarded(gm, spec, pg, withWhere(spec, "teams", v === "both" ? (whose.limit ? whose.teams.map((t) => t.id) : null) : [v]), onSpec);
  return (
    <section data-gallery-whose data-pick-from={chosen} className="mb-[18px]">
      <PartLabel aside={aside}>{verb === "Draft" ? "Draft from" : "Pick from"}</PartLabel>
      <Seg data="pick-from" label={`${verb} from`} value={chosen} onPick={pick} options={[["both", "Both teams"], ...whose.teams.map((t) => [t.id, t.short] as [string, string])]} />
    </section>
  );
}

/**
 * Positions (new, under the team): any that can score here, or set them, a position a row with − and + (Sleeper's roster settings),
 * the team's size their sum. Written as the draft's needs ({ of: "position", value, n }: CompositionLogic holds every pick to them).
 */
export function Positions({ gm, spec, pg, league, onSpec, poolOf = null }: { gm: GM; spec: Spec; pg: PG; league: string; onSpec: (s: Spec) => void; poolOf?: { team: string | null; position: string | null; props?: Record<string, string[]> }[] | null }) {
  const sport = sportOf(league);
  const offered = needPositions(sport, pointsOf(spec));
  // BACKLOG 471: a position can be asked of everyone only as far as the game has them (two teams, two defenses: four of you can't
  // each start one). How many of each are in the pool, by the teams it's drawn from; the seats with the computer players.
  const teams = ((spec.pool as { where?: { teams?: unknown } } | undefined)?.where?.teams ?? null) as string[] | null;
  const seats = Math.max(1, (Number(pg.couch) || 1) + (Number(pg.bots) || 0));
  const supply = (values: string[]) => (poolOf ? poolOf.filter((p) => (!teams || (p.team && teams.map(String).includes(String(p.team)))) && (p.props?.position ?? []).some((r) => values.includes(r))).length : null);
  const capOf = (p: { value: string; takes?: string[] }) => {
    const n = supply(p.takes ?? [p.value]);
    return n === null ? 6 : Math.min(6, Math.floor(n / seats));
  };
  if (!offered.length) return null;
  const get = (isObj(spec.get) ? spec.get : {}) as Record<string, unknown>;
  const count = (isObj(spec.count) ? spec.count : {}) as Record<string, unknown>;
  const counts = needCounts(get.needs);
  const order = offered.map((p) => p.value);
  // BACKLOG 471 (positions as a lineup's slots): a bench makes the positions the lineup's slots (QB, WR, WR, DEF), and you draft that
  // many more and choose who starts before kickoff; none, everyone you draft counts, as before.
  const bench = typeof count.start === "number" && Array.isArray(count.slots) ? Math.max(0, (Number(get.each) || 0) - count.start) : 0;
  const write = (c: Record<string, number> | null, b = bench) => {
    const sum = c ? Object.values(c).reduce((t, n) => t + n, 0) : 0;
    const nextGet = { ...get } as Record<string, unknown>;
    let nextCount: Record<string, unknown> = { all: true };
    if (c && sum > 0) {
      const needs = needsOf(c, offered) as { n: number; value?: string; values?: string[]; label?: string }[];
      nextGet.needs = needs;
      nextGet.each = sum + (b > 0 ? b : 0);
      if (b > 0) nextCount = { start: sum, slots: needs.map((n) => ({ label: n.label ?? n.value, of: "position", values: n.values ?? [n.value], n: n.n })) };
    } else delete nextGet.needs;
    const next = { ...spec, get: nextGet, count: nextCount } as Spec;
    guarded(gm, spec, pg, gm.fitToLimits(next, pg).spec, onSpec);
  };
  // Set them starts from the team as it is: one each of the first positions, as many as the team holds.
  const start = () => {
    const each = Math.max(1, Math.min(Number(get.each) || 3, order.length));
    write(Object.fromEntries(order.slice(0, each).map((v) => [v, 1])), 0);
  };
  const sum = counts ? Object.values(counts).reduce((t, n) => t + n, 0) : 0;
  return (
    <section data-setup-positions={counts ? "set" : "any"} className="mb-[18px] mt-[18px]">
      <PartLabel aside={counts ? (bench ? `${sum} start · ${sum + bench} on a team` : `${sum} on a team`) : null}>Positions</PartLabel>
      <Seg data="positions" label="Positions" value={counts ? "set" : "any"} onPick={(v) => (v === "set" ? (counts ? null : start()) : write(null, 0))} options={[["any", "Any that score"], ["set", "Set them"]]} />
      {counts && (
        <>
          <Group data="positions" className="mt-2.5">
            {offered.map((p) => (
              <Row
                key={p.value}
                data={`position-${p.value}`}
                label={p.label}
                control
                value={<Stepper data={`position-${p.value}`} label={p.label} value={counts[p.value] ?? 0} step={1} min={0} max={Math.max(counts[p.value] ?? 0, capOf(p))} onSet={(n) => write({ ...counts, [p.value]: n })} />}
              />
            ))}
          </Group>
          {(() => {
            const short = offered.filter((p) => capOf(p) < 1 || (counts[p.value] ?? 0) > capOf(p));
            return short.length ? (
              <p className="mt-1.5 text-detail text-muted-foreground" data-positions-short>
                {short.map((p) => `${p.label}: ${supply(p.takes ?? [p.value])} in this game, not one each for ${seats} of you`).join(". ")}.
              </p>
            ) : null;
          })()}
          <Group data="bench" className="mt-2.5">
            <Row data="bench" label="On the bench" control value={<Stepper data="bench" label="On the bench" value={bench} step={1} min={0} max={4} onSet={(n) => write(counts, n)} />} />
          </Group>
          <p className="mt-1.5 text-detail text-muted-foreground" data-bench-says>
            {bench ? `Everyone drafts ${sum + bench}; you choose your ${sum} starters before ${startWord(league)}.` : "Everyone you draft plays. Add a bench to choose who starts."}
          </p>
        </>
      )}
    </section>
  );
}

/** Pick a few's one choice, What counts: fantasy points (which kind, in football) or one stat; what the people you pick do adds up. The catalog's own
 *  controls (start-gallery's question controls `counts` and `catch`), so any screen that reads them offers the same. */
export function FewCounts({ gm, spec, pg, onSpec }: { gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void }) {
  const asks = (Array.isArray(spec.ask) ? spec.ask : []) as Record<string, unknown>[];
  const q = asks.length === 1 ? asks[0] : null;
  const of = (id: string) => (q ? gm.questionControls(q, pg).find((c) => c.id === id) : undefined);
  const [counts, kind] = [of("counts"), of("catch")];
  if (!counts) return null;
  const seg = (c: NonNullable<typeof counts>, label: string, cols: number) => (
    <Seg data={c.id} label={label} cols={cols} value={String(c.value)} options={(c.options as [string, string][]).map(([v, name]) => [v, name] as [string, string])} onPick={(v) => v !== "own" && onSpec(gm.setQuestion(spec, 0, c.id, v, pg))} />
  );
  return (
    <section data-setup-few-counts={String(counts.value)} className="mt-[22px]">
      <PartLabel>What counts</PartLabel>
      {seg(counts, "What counts", 2)}
      {kind && <div className="mt-2.5">{seg(kind, "Which fantasy points", 3)}</div>}
    </section>
  );
}

/**
 * What scores (heads the points): fantasy points (Standard · Half PPR · PPR and each stat, as before), one stat (most touchdowns, most
 * yards: what counts as rows, the quarterback's own as an added stat), or your own (every stat with − and +).
 */
export function WhatScores({ gm, spec, pg, league, onSpec, own, setOwn, first = false }: { gm: GM; spec: Spec; pg: PG; league: string; onSpec: (s: Spec) => void; own: boolean; setOwn: (v: boolean) => void; first?: boolean }) {
  const sport = sportOf(league);
  // Fantasy points' table folds to one row (e3x-first-view.md R2: detail only on its own option); Your own shows it open.
  const [table, setTable] = useState(false);
  const preset = gm.changeStates(spec, "scoring", pg).find((x) => x.id === "stats" && x.on)?.controls.find((k) => k.id === "preset");
  const presetName = preset ? ((preset.options as [string, string][]).find(([v]) => v === preset.value)?.[1] ?? null) : null;
  const games = statGames(sport);
  const points = pointsOf(spec) ?? {};
  const game = statGameOf(sport, points);
  const mode = game ? game.id : own ? "own" : "fantasy";
  // A team that needs a position the new scoring can't score drops that need (a defense in most touchdowns).
  const fitNeeds = (s: Spec) => {
    const get = (isObj(s.get) ? s.get : {}) as Record<string, unknown>;
    const c = needCounts(get.needs);
    if (!c) return s;
    const now = needPositions(sport, pointsOf(s));
    const ok = new Set(now.map((p) => p.value));
    const kept = Object.fromEntries(Object.entries(c).filter(([v]) => ok.has(v)));
    const sum = Object.values(kept).reduce((t, n) => t + n, 0);
    // A lineup's slots kept in step with what it needs, its bench as it was (BACKLOG 471); none left, everyone counts again.
    const cnt = (isObj(s.count) ? s.count : {}) as Record<string, unknown>;
    const bench = typeof cnt.start === "number" && Array.isArray(cnt.slots) ? Math.max(0, (Number(get.each) || 0) - cnt.start) : 0;
    const needs = sum ? (needsOf(kept, now) as { n: number; value?: string; values?: string[]; label?: string }[]) : null;
    const count = needs && bench ? { start: sum, slots: needs.map((n) => ({ label: n.label ?? n.value, of: "position", values: n.values ?? [n.value], n: n.n })) } : bench ? { all: true } : s.count;
    return { ...s, count, get: { ...get, ...(needs ? { needs, each: sum + bench } : { needs: undefined }) } } as Spec;
  };
  const withPoints = (p: Record<string, number>) => fitNeeds({ ...spec, score: { ...(spec.score as object), points: p } } as Spec);
  const pick = (v: string) => {
    setOwn(v === "own");
    if (v === "fantasy") return onSpec(fitNeeds(gm.setControl(spec, "stats", "preset", "half", pg)));
    if (v === "own") return;
    const g = games.find((x) => x.id === v);
    if (g) guarded(gm, spec, pg, withPoints({ ...g.points }), onSpec);
  };
  if (!games.length) return <StatPoints gm={gm} spec={spec} pg={pg} onSpec={onSpec} />;
  const also = game?.also ?? null;
  const alsoOn = !!also && Number(points[also.key]) > 0;
  return (
    <section data-setup-what-scores={mode} className={first ? "" : "mt-[22px]"}>
      <PartLabel aside="the box score settles it">What scores</PartLabel>
      <Seg data="what-scores" label="What scores" value={mode} onPick={pick} cols={2} options={[["fantasy", "Fantasy points"], ...games.map((g) => [g.id, g.label] as [string, string]), ["own", "Your own"]]} />
      {game ? (
        <Group data="stat-game" className="mt-2.5">
          {Object.keys(game.points).map((k) => (
            <Row key={k} data={`counts-${k}`} label={sport?.stat(k)?.label ?? k} value="1 each" />
          ))}
          {also && (
            <Row data={`also-${also.key}`} label={also.label} control value={<Seg data={`also-${also.key}`} label={also.label} value={alsoOn ? "on" : "off"} onPick={(v) => guarded(gm, spec, pg, withPoints({ ...points, [also.key]: v === "on" ? 1 : 0 }), onSpec)} options={[["off", "No"], ["on", "Yes"]]} />} />
          )}
        </Group>
      ) : mode === "fantasy" ? (
        <Group data="stat-table" className="mt-2.5">
          <Row data="stat-table" label="Points for each stat" value={presetName ?? "Your table"} open={table} onClick={() => setTable(!table)} />
          {table && (
            <Opened data="stat-table">
              <StatPoints gm={gm} spec={spec} pg={pg} onSpec={onSpec} bare />
            </Opened>
          )}
        </Group>
      ) : (
        <StatPoints gm={gm} spec={spec} pg={pg} onSpec={onSpec} bare presets={false} />
      )}
      <Captain gm={gm} spec={spec} pg={pg} league={league} onSpec={onSpec} />
    </section>
  );
}

/**
 * BACKLOG 471 (13, the user's "let's make it", 2026-12-13): a captain whose points count more (DraftKings' Showdown shape), off by
 * default. A drafted team that all counts (or starts a lineup) can have one: 1½× or double. On, it's your first pick unless you name
 * another before kickoff (the game page's Make captain).
 */
function Captain({ gm, spec, pg, league, onSpec }: { gm: GM; spec: Spec; pg: PG; league: string; onSpec: (s: Spec) => void }) {
  const get = (isObj(spec.get) ? spec.get : {}) as Record<string, unknown>;
  const count = (isObj(spec.count) ? spec.count : {}) as Record<string, unknown>;
  if (get.by !== "draft" || !(count.all === true || typeof count.start === "number")) return null;
  const score = (isObj(spec.score) ? spec.score : {}) as Record<string, unknown>;
  const times = isObj(score.captain) ? Number((score.captain as Record<string, unknown>).times) : 0;
  const value = times === 1.5 ? "1.5" : times === 2 ? "2" : "off";
  const pick = (v: string) => {
    const { captain: _drop, ...rest } = score;
    void _drop;
    guarded(gm, spec, pg, { ...spec, score: v === "off" ? rest : { ...rest, captain: { times: Number(v) } } } as Spec, onSpec);
  };
  return (
    <>
      <Group data="captain" className="mt-2.5">
        <Row data="captain" label="A captain" control value={<Seg data="captain" label="A captain" value={value} onPick={pick} options={[["off", "Off"], ["1.5", "1½×"], ["2", "2×"]]} />} />
      </Group>
      {value !== "off" && <p className="mt-1.5 text-detail text-muted-foreground" data-captain-who>{`Everyone’s first pick, unless they name another before ${startWord(league)}.`}</p>}
    </>
  );
}
