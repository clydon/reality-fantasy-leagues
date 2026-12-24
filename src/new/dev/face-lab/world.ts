// The face round's people (docs/design-round/one-face.md). A Survivor season as it happened, read by the app's own reads on a made-up couch and
// put in a local file (scripts/dev-test/face-lab-static.js; never committed: `globalThis.__FACE`); and made-up people for what that season has
// nobody for: thirty episodes, a show nobody leaves, somebody who came back, no photo, a long name, an athlete with a bye, a knock and a score
// still hidden. Local development only.
import type { SeasonStats } from "@/lib/server/season-stats";
import type { CastStat, StatDef } from "@/lib/game/cast-stats";
import type { GameView } from "@/lib/game/game-view";
import type { EveryStat } from "@/lib/stats/every";
import type { Holds } from "@/lib/stats/every";
import type { StatsTable } from "@/lib/stats/table";
import { athleteCard } from "../../face/athlete";
import { castCard, type About, type FaceCard, type From, type Places } from "../../face/model";

type Read = { stats: SeasonStats; every: EveryStat; games: { games: GameView[] } | GameView[] };
type LogGame = { week: number | null; opponent: string | null; home: boolean | null; stats: Record<string, number> };
/** One of the five shows (the second round): what its reads were for each reader, and which of its faces to look at. The people and how far
 *  each reader is come from the local file too, never from here: this repo is public, and a season's results are spoilers. */
export interface ShowKept {
  key: string;
  show: string;
  season: string;
  at: string;
  words?: About["words"];
  noExits?: boolean;
  holds?: Holds;
  places?: { say: string; field: number[]; of: Record<string, number[]> };
  two?: Record<string, { name: string; photo: string | null }[]>;
  pick: { title: string; sub: string; who?: string };
  faces: { id: string; name: string; say: string; who: string; from: From; /** How far that reader is, where it isn't the show's `at`. */ seen?: string }[];
  reads: Record<string, { stats: SeasonStats; every: EveryStat; games: GameView[] }>;
}
interface Kept {
  five?: ShowKept[];
  mid: Read;
  casey: Read;
  sam: Read;
  end: Read;
  pre: Read;
  athlete: { name: string; short: string; number: string; photo: string; team: string; colour: string; games: LogGame[]; table: StatsTable };
}
export const kept = () => (globalThis as unknown as { __FACE: Kept }).__FACE;
const games = (r: Read) => (Array.isArray(r.games) ? r.games : (r.games?.games ?? []));

/** Somebody on the season, as that person of the couch has it. */
export function onSeason(who: keyof Omit<Kept, "athlete" | "five">, name: string, from: From): FaceCard | null {
  const r = kept()[who];
  return castCard({ stats: r.stats, every: r.every, games: who === "casey" ? [] : games(r), name, from });
}
export const shows = () => kept().five ?? [];
/** A team of two's faces, or the one. */
export const twoOf = (s: ShowKept, name: string): (string | null)[] => (s.two?.[name] ? [...new Set(s.two[name].map((x) => x.photo))] : [s.reads.alex.stats.cast.find((c) => c.name === name)?.photo ?? null]);
/** Somebody on one of the five shows, as that reader has it. */
export function onShow(s: ShowKept, name: string, who = "alex", from: From = {}): FaceCard | null {
  const r = s.reads[who] as Read;
  const through = r.stats.through;
  const places: Places | null = s.places ? { say: s.places.say, field: s.places.field.slice(0, through), of: (s.places.of[name] ?? []).slice(0, through) } : null;
  // What the app's own reads carry since: the week's titles, and each of a team of two.
  const cast = r.stats.cast.map((c) => (s.two?.[c.name] ? { ...c, bio: { ...c.bio, two: s.two[c.name] } } : c));
  return castCard({ stats: { ...r.stats, cast }, every: { ...r.every, holds: s.holds ?? null }, games: games(r), name, from, words: s.words, noExits: s.noExits, places });
}
export const gameId = (name: string) => games(kept().mid).find((g) => g.name === name)?.leagueId ?? "";
/** The faces on a list to choose from: who's in, as the season has it. */
export const stillIn = () => kept().mid.stats.cast.filter((c) => c.out === null);

// ---------- made up ----------

const DEFS: [string, string, number][] = [
  ["star", "Star of the night", 4],
  ["won", "Won the task", 2],
  ["praise", "Praised by the captain", 1],
  ["helped", "Helped somebody out", 1],
  ["spoke", "Spoke up at the meeting", 0],
  ["late", "Late to work", -1],
];
const CREW = ["Bartholomew Featherstone", "Maren Oduya", "Tobias Quill", "Inès Marchetti", "Priya Raman", "Jonah Vale"];

/** A made-up season: `n` episodes, everybody doing something most nights, the same way every time it's drawn. */
function madeUp(n: number, out: Record<string, number> = {}): { stats: SeasonStats; every: EveryStat } {
  const cast = CREW.map((name, who): CastStat => {
    const events: CastStat["events"] = [];
    for (let e = 1; e <= Math.min(n, out[name] ?? n); e++)
      DEFS.forEach(([key, , pts], k) => {
        const roll = (e * 7 + who * 5 + k * 11) % (k === 0 ? 13 : k === 5 ? 9 : 5);
        if (roll === 0) events.push([e, key, pts, 1]);
      });
    return {
      name, first: name.split(" ")[0], photo: null, group: null, start: null, out: out[name] ?? null, how: out[name] ? "Voted out" : null, role: null, position: ["Chief stew", "Bosun", "Chef", "Deckhand", "Stew", "Engineer"][who],
      bio: { age: 27 + who * 3, occupation: ["Chief stew", "Bosun", "Chef", "Deckhand", "Stew", "Engineer"][who], hometown: ["Leeds", "Lagos", "Hobart", "Turin", "Pune", "Cork"][who] } as CastStat["bio"],
      points: events.reduce((t, e) => t + e[2], 0), counts: {}, perEp: [], events,
    };
  });
  const defs: StatDef[] = DEFS.map(([key, name, points]) => ({ key, name, unit: "times", points }));
  return {
    stats: { through: n, from: 1, to: n, groupWord: "crew", castWord: "crew", groups: [], roles: false, stats: defs, typical: 1, featured: [], patterns: [], cast, properties: [], seenThrough: n, pointsFrom: null, unsure: {}, turns: [] } as unknown as SeasonStats,
    every: {
      mark: n, missing: [], early: [], votes: [], games: [], turns: [],
      people: cast.map((c) => ({ name: c.name, first: c.first, photo: null, out: c.out, finish: null })),
      parts: [{ id: "segment:work", label: "On board", full: "On board", stats: DEFS.map(([key, name, p]) => ({ key, label: name, full: name, short: name, ...(p < 0 ? { bad: true as const } : {}) })) }],
      did: cast.flatMap((c, who) => c.events.map(([e, k, , u]): [number, number, string, number] => [e, who, k, u])),
      left: cast.flatMap((c, who): [number, number][] => (c.out ? [[c.out, who]] : [])),
    },
  };
}
/** Nobody leaves, no photo, and a name of twenty-four letters. */
export const longName = () => castCard({ ...madeUp(7), games: [], name: "Bartholomew Featherstone", noExits: true });
/** Thirty episodes. */
export const thirty = (from: From = {}) => castCard({ ...madeUp(30), games: [], name: "Maren Oduya", from });
/** Sent home, then back in. */
export const cameBack = () => {
  const m = madeUp(9);
  const cast = m.stats.cast.map((c) => (c.name === "Tobias Quill" ? { ...c, away: [{ out: 3, how: "Voted out", back: 6 }] } : c));
  return castCard({ ...m, stats: { ...m.stats, cast }, games: [], name: "Tobias Quill", from: { night: 7 } });
};

// ---------- an athlete ----------

/** Two made-up games on a real back's real season, each scored the way a league would. */
const HALF: Record<string, number> = { RTD: 6, RECTD: 6, RYDS: 0.1, RECYDS: 0.1, REC: 0.5, FUML: -2 };
const league = (id: string, name: string, him: string, seat: { playerId: string; name: string; you: boolean }, points: number) =>
  ({ leagueId: id, name, gameName: "Season league", solo: null, cast: [{ id: "him", name: him, points }], table: [{ ...seat, team: ["him"], weeks: [] }], plays: { kind: "week", rows: {} }, you: null, scoring: HALF }) as unknown as GameView;

/** `made`: a made-up back with a bye, a knock and a score you haven't been told; else the real one, his season as it went. */
export function athlete({ made = false }: { made?: boolean } = {}): FaceCard {
  const a = kept().athlete;
  const name = made ? "Dashiell Whitfield-Okonkwo" : a.name;
  const points = Math.round(a.games.reduce((t, g) => t + Object.keys(HALF).reduce((x, k) => x + (g.stats[k] ?? 0) * HALF[k], 0), 0) * 10) / 10;
  return athleteCard({
    name,
    called: made ? "Whitfield-Okonkwo #24" : `${a.short} #${a.number}`,
    photo: made ? null : a.photo,
    colour: a.colour,
    sub: made ? "Running back, Harbor City" : `Running back, ${a.team}`,
    standing: made ? { word: "Questionable, sore ankle", tone: "out" } : { word: "Plays Monday, 8:15 PM", tone: "in" },
    table: a.table,
    row: a.table.rows.find((r) => r.name === a.name) ?? null,
    played: a.games.map((g) => ({ ...g, at: null })),
    held: made,
    games: [league("season", "Season league", name, { playerId: "you", name: "You", you: true }, points), league("guillotine", "Guillotine", name, { playerId: "riley", name: "Riley", you: false }, points)],
  });
}
