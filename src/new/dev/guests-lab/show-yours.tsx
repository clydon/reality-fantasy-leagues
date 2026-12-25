"use client";

// Your own league games, in a party, on your phone and nobody else's (docs/design-round/guests-shape.md, "Your own games"): the watch along's own
// panel (show/watch-overview.tsx: the chips, the chosen game's people), in its own place, with this room as the chip pinned at its end where a
// couch's calls are. The leagues are made up; the castaways and the players are real. Local development only.
import { useMemo, useState } from "react";
import type { NightRow } from "@/lib/sports/call-points";
import type { LiveGames, ScoreIt } from "../../data";
import { Chip } from "../../ui/chip";
import { GameChips, useChipChanges, YoursPanel, YoursRow } from "../../show/watch-overview";
import { SportsYoursRow, type Answer } from "../../sports/watch-yours";
import { YouLine } from "./play";
import { ordinal, type Guest, type Night } from "./night";
import type { NightFile } from "./glass-parts";

type Game = LiveGames["games"][number];
const ORCHID = "#a76bb0";

/** The season as the app's own parts read it: who's in, by their full names. */
export function scoreItOf(f: NightFile): ScoreIt {
  return { shapes: { segments: [], anyTime: [] }, labels: {}, events: {}, words: { person: "castaway", people: f.people, group: f.group, groups: null }, cast: f.cast.map((c) => ({ name: c.n, photo: c.p, group: c.g })), gone: [], groups: [], phases: [], waysOut: [], twice: [] } as unknown as ScoreIt;
}

const row = (name: string, you: boolean, place: number, total: number) => ({ playerId: name, userId: `g:${name.toLowerCase()}`, name, color: ORCHID, you, rank: String(place), place, total });
const lead = (chip: string, line: string, fact: string) => ({ module: "points", chip, line, fact }) as unknown as Game["lead"];

/** Three leagues on Survivor. `scored`: Mike's immunity is in; `out`: so is Thien going. */
export function leaguesOn(f: NightFile, scored: boolean, out: boolean): Game[] {
  const full = (s: string) => f.cast.find((c) => c.s === s)!.n;
  const face = (s: string, points: number, moments: { label: string; points: number }[] = []) => ({ name: full(s), points, sub: "", moments });
  const mine = [face("Mike", scored ? 5.5 : 1.5), face("Sharonda", 1.5), face("Thien", 1.5)];
  const total = scored ? 8.5 : 4.5;
  const reward = out ? 1 : 2;
  return [
    {
      leagueId: "lab-lineup",
      name: "Lineup League",
      measure: "pts",
      rows: scored ? [row("Theo", true, 1, total), row("Riley", false, 2, 5.5), row("Casey", false, 3, 1.5)] : [row("Riley", false, 1, 5.5), row("Theo", true, 2, total), row("Casey", false, 3, 1.5)],
      picture: { kind: "lineup", players: [{ playerId: "Theo", total, faces: mine, bench: [face("Jelly", 0)] }] },
      lead: scored ? lead("1st", "1st, 3 ahead of Riley", "3 ahead of Riley") : lead("2nd", "2nd, 1 behind Riley", "1 behind Riley"),
      life: null,
      season: [],
    },
    {
      leagueId: "lab-outlast",
      name: "Outlast",
      measure: "pts",
      rows: [row("Theo", true, out ? 3 : 1, 4), row("Riley", false, 2, 4)],
      picture: { kind: "team", players: [{ playerId: "Theo", in: reward, team: [{ ...face("Eric", 0), outEp: null }, { ...face("Thien", 0), outEp: out ? f.ep : null }] }] },
      lead: out ? lead("3rd", "3rd", "1 of 2 still in") : lead("1st", "1st", "2 of 2 still in"),
      life: null,
      season: [],
    },
  ] as unknown as Game[];
}

/** Your games, then the room you're in, pinned: one strip, one row under it. Nothing here goes to the room, and nothing in the room says it. */
export function Yours({ games, sc, ep, score, points, place, n, start = "room", rowOf, room = "This room", chip = false }: { games: Game[]; sc: ScoreIt | null; ep: number; /** Your line in the room, under its chip. */ score: React.ReactNode; points: number; place: number | null; n: number; /** What the pinned chip's called: a couch's own is Tonight. */ room?: string; /** Points that are bet. */ chip?: boolean; /** Which one's open. */ start?: string; /** A sport's row for a league (its players, not castaways). */ rowOf?: (g: Game) => React.ReactNode }) {
  const [on, setOn] = useState(start);
  const changes = useChipChanges(games, sc);
  const game = games.find((g) => g.leagueId === on) ?? null;
  return (
    <div data-yours-own={games.length} className="flex-none">
      {/* The chip a couch's calls are in is the room's here. The part is the app's and says "Calls": its word is this round's to change, so only the lab says it. */}
      <style>{`[data-yours-own] [data-wa-chip="calls"] small { font-size: 0; } [data-yours-own] [data-wa-chip="calls"] small::before { content: "${room}"; font-size: 11px; letter-spacing: .01em; text-transform: none; font-weight: 700; }
        [data-yours-own] [data-wa-row] { height: 58px; } [data-yours-own] [data-wa-row]:not(:has(small + div)) { height: 40px; }`}</style>
      <YoursPanel
        said={changes.line}
        chips={
          <GameChips
            games={games}
            calls={{ right: 0, decided: 0 }}
            chosen={on === "room" ? "calls" : on}
            onChoose={(id) => setOn(id === "calls" ? "room" : id)}
            fresh={changes.fresh}
            waiting={false}
            callsWide
            callsLabel={`${room}. You have ${points} points${place ? `, ${ordinal(place)} of ${n}` : ""}`}
            callsMark={
              <b className="flex items-center gap-1 leading-none">
                {chip && <Chip size={13} />}
                <span key={points} className="type-num text-num gl-roll leading-none">{points}</span>
                {!chip && <small className="text-badge font-bold text-muted-foreground">pts</small>}
              </b>
            }
          />
        }
        row={
          on === "room" ? (
            <button type="button" data-you-bar className="nd-press block w-full text-left">
              {score}
            </button>
          ) : game && rowOf ? (
            rowOf(game)
          ) : (
            <YoursRow game={game} calls={null} sc={sc} n={ep} onFace={() => {}} onDoor={() => {}} onAnswer={() => {}} />
          )
        }
      />
    </div>
  );
}

/** The same on a football game: a drafted team's players who are in it, with what they've made for you. */
export function SportYours({ night, you, me, lead: first, n, start = "lab-dynasty", at }: { night: Night; you: Guest; me: NightRow | null; lead: NightRow | null; n: number; start?: string; /** Which play it's at. */ at: number }) {
  const mine = useMemo(() => ["Pickens", "McManus"].map((x) => night.pool.find((p) => p.name === x)).filter((x) => !!x), [night]);
  const games = [
    { leagueId: "lab-dynasty", name: "Sunday League", measure: "pts", rows: [row("Riley", false, 1, 101.2), row("Theo", true, 2, 96.4)], picture: null, lead: lead("2nd", "2nd", "4.8 behind Riley"), life: null, season: [] },
    { leagueId: "lab-pickem", name: "Pick ’em", measure: "pts", rows: [row("Theo", true, 1, 9), row("Joanna", false, 2, 8)], picture: null, lead: lead("1st", "1st", "9 of 12 right"), life: null, season: [] },
  ] as unknown as Game[];
  const rowOf = (g: Game) => {
    const answers: Answer[] =
      g.leagueId === "lab-dynasty"
        ? mine.map((p) => ({ key: p!.id, label: `${p!.name} #${p!.number}`, second: `${p!.by[Math.min(at, p!.by.length - 1)].toFixed(1)} for you`, state: null, mark: { photo: p!.photo, name: p!.name }, aria: p!.full, opens: "stats", person: { name: p!.name, number: p!.number } }))
        : [{ key: "side", label: "LAR to win", chip: "LAR", second: "Up 3", state: null, mark: { team: night.sides[1] }, aria: "You have the Rams to win", opens: "plays" }];
    return <SportsYoursRow id={g.leagueId} kicker={g.lead.fact} answers={answers} league={night.league} waiting={null} door={`Open ${g.name}`} onDoor={() => {}} onOpen={() => {}} onAnswer={() => {}} />;
  };
  return <Yours chip games={games} sc={null} ep={0} score={<YouLine you={you} me={me} lead={first} words={me?.place ? `${ordinal(me.place)} of ${n}` : `points, ${n} playing`} />} points={me?.bank ?? 200} place={me?.place ?? null} n={n} start={start} rowOf={rowOf} />;
}
