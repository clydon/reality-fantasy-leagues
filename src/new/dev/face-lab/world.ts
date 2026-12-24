// The face round's people (docs/design-round/one-face.md). A Survivor season as it happened, read by the app's own reads on a made-up couch and
// put in a local file (scripts/dev-test/face-lab-static.js; never committed: `globalThis.__FACE`); and made-up people for what that season has
// nobody for: thirty episodes, a show nobody leaves, somebody who came back, no photo, a long name, an athlete with a bye, a knock and a score
// still hidden. Local development only.
import type { SeasonStats } from "@/lib/server/season-stats";
import type { CastStat, StatDef } from "@/lib/game/cast-stats";
import type { GameView } from "@/lib/game/game-view";
import type { EveryStat } from "@/lib/stats/every";
import { castCard, type About, type FaceCard, type From, type Holds, type Moment, type Night, type Places, type StatRow, type Two } from "../../face/model";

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
  two?: Record<string, Two>;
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
  athlete: { name: string; short: string; number: string; photo: string; team: string; colour: string; games: LogGame[]; ranks: Record<string, string> };
}
export const kept = () => (globalThis as unknown as { __FACE: Kept }).__FACE;
const games = (r: Read) => (Array.isArray(r.games) ? r.games : (r.games?.games ?? []));

/** Somebody on the season, as that person of the couch has it. */
export function onSeason(who: keyof Omit<Kept, "athlete">, name: string, from: From): FaceCard | null {
  const r = kept()[who];
  return castCard({ stats: r.stats, every: r.every, games: who === "casey" ? [] : games(r), name, from });
}
export const shows = () => kept().five ?? [];
export const twoOf = (s: ShowKept, name: string): (string | null)[] => (s.two?.[name] ? [...new Set(s.two[name].map((x) => x.photo))] : [s.reads.alex.stats.cast.find((c) => c.name === name)?.photo ?? null]);
/** Somebody on one of the five shows, as that reader has it. */
export function onShow(s: ShowKept, name: string, who = "alex", from: From = {}): FaceCard | null {
  const r = s.reads[who];
  const through = r.stats.through;
  const places: Places | null = s.places ? { say: s.places.say, field: s.places.field.slice(0, through), of: (s.places.of[name] ?? []).slice(0, through) } : null;
  return castCard({ ...r, name, from, words: s.words, noExits: s.noExits, holds: s.holds, two: s.two?.[name], places });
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
export const cameBack = () => castCard({ ...madeUp(9), games: [], name: "Tobias Quill", back: { out: 3, back: 6 }, from: { night: 7 } });

// ---------- an athlete ----------

const PER: [key: string, word: (n: number) => string, points: number][] = [
  ["RTD", (n) => `${n} rushing ${n === 1 ? "touchdown" : "touchdowns"}`, 6],
  ["RECTD", (n) => `${n} receiving ${n === 1 ? "touchdown" : "touchdowns"}`, 6],
  ["RYDS", (n) => `${n} rushing yards`, 0.1],
  ["RECYDS", (n) => `${n} receiving yards`, 0.1],
  ["REC", (n) => `${n} ${n === 1 ? "catch" : "catches"}`, 0.5],
  ["RATT", (n) => `${n} ${n === 1 ? "carry" : "carries"}`, 0],
  ["FUML", (n) => `${n} fumble lost`, -2],
];
const TEAM: Record<string, string> = { NO: "Saints", BUF: "Bills", NYJ: "Jets", CAR: "Panthers", ARI: "Cardinals", GB: "Packers", MIN: "Vikings", MIA: "Dolphins", NE: "Patriots", TB: "Buccaneers", CHI: "Bears", ATL: "Falcons" };
const GROUPS: [string, [string, string][]][] = [
  ["Rushing", [["RATT", "Carries"], ["RYDS", "Yards"], ["RTD", "Touchdowns"]]],
  ["Receiving", [["REC", "Catches"], ["RECYDS", "Yards"], ["RECTD", "Touchdowns"]]],
];

/** `made`: a made-up back with a bye, a knock and a score he hasn't been told; else the real one, his season as it went. */
export function athlete({ made = false }: { made?: boolean } = {}): FaceCard {
  const a = kept().athlete;
  const weeks = Array.from({ length: made ? 16 : 15 }, (_, i) => i + 1);
  const at = new Map(a.games.map((g) => [g.week, g]));
  const nights = weeks.map((n): Night => {
    const g = at.get(n);
    if (made && n === 16) return { n, title: "Week 16", state: "held", bars: {}, top: null, total: null, moments: [] };
    if (!g) return { n, title: `Week ${n}`, state: "off", why: made && n === 6 ? "Bye week" : "Didn’t play", bars: {}, top: null, total: null, moments: [] };
    const moments = PER.filter(([k]) => g.stats[k]).map(([k, word, per]): Moment => {
      const points = Math.round(g.stats[k] * per * 10) / 10;
      return { label: word(g.stats[k]), times: 1, points, band: points < 0 ? "setback" : points === 0 ? "neutral" : "good" };
    });
    const plus = moments.filter((m) => m.points! > 0).reduce((t, m) => t + m.points!, 0);
    const minus = -moments.filter((m) => m.points! < 0).reduce((t, m) => t + m.points!, 0);
    const total = Math.round((plus - minus) * 10) / 10;
    return { n, title: `Week ${n} ${g.home ? "v" : "at"} ${TEAM[g.opponent ?? ""] ?? g.opponent}`, state: "in", bars: { good: plus, setback: minus || undefined }, top: String(Math.round(total)), total, counted: "Counted for you", moments };
  });
  const played = nights.filter((x) => x.state === "in");
  const sum = (k: string) => a.games.reduce((t, g) => t + (g.stats[k] ?? 0), 0);
  const total = Math.round(played.reduce((t, x) => t + (x.total ?? 0), 0) * 10) / 10;
  const row = ([key, label]: [string, string]): StatRow => ({ key, label, place: made ? `${(sum(key) / a.games.length).toFixed(1)} a game` : `${a.ranks[key]} · ${(sum(key) / a.games.length).toFixed(1)} a game`, number: sum(key).toLocaleString("en-US"), nights: weeks.map((n) => (at.get(n) ? (at.get(n)!.stats[key] ?? 0) : null)), bad: false });
  return {
    id: made ? "made" : a.name,
    called: made ? "Whitfield-Okonkwo #24" : `${a.short} #${a.number}`,
    name: made ? "Dashiell Whitfield-Okonkwo" : a.name,
    photos: [made ? null : a.photo],
    colour: a.colour,
    sub: made ? "Running back, Harbor City" : `Running back, ${a.team}`,
    standing: made ? { word: "Questionable, sore ankle", tone: "out" } : { word: "Plays Monday, 8:15 PM", tone: "in" },
    about: [`${played.length} games this season.`, made ? "7th in the league in rushing yards." : `${a.ranks.RYDS} in the league in rushing yards.`],
    games: [
      { id: "season", name: "Season league", who: "On your team", mine: true, points: total, place: null, holders: [{ name: "You", you: true, line: `Counted ${played.length} times`, points: total }] },
      { id: "guillotine", name: "Guillotine", who: "On Riley’s team", mine: false, points: total, place: null, holders: [{ name: "Riley", you: false, line: "On the team", points: total }] },
    ],
    nightsTitle: "Week by week",
    counts: ["Season league", "Guillotine"].map((name) => ({ id: name, name, nights, scale: { up: Math.max(...played.map((x) => x.bars.good ?? 0)), down: 4 } })),
    jumps: { nights: "Weeks", stats: "Numbers", story: "Log" },
    votes: null,
    stats: { title: "Every number", said: `${GROUPS.flatMap((g) => g[1]).length} numbers`, groups: GROUPS.map(([label, keys]) => ({ label, rows: keys.map(row) })) },
    story: { title: "Every game", said: `${played.length} games`, about: [], nights: nights.filter((x) => x.state !== "gone").map((x) => ({ n: x.n, title: x.title, words: x.state === "held" ? "Hidden with the score" : x.state === "off" ? (x.why ?? "") : x.moments.map((m) => m.label).join(", ") })).reverse() },
  };
}
