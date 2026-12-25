import type { BoardPoints, BoardWorth, Spec } from "../game/game-board";
import { defaultsFor, sportOf } from "./index";

// What a sport's game pays for, at a glance (game-board.ts, the points on a game's settings): the three things that sport's fans say first and the one that costs, at this game's own
// numbers. Which three is each sport's to say, as its stats are; a sport with none here, or a game that scores none of them, says its own biggest by the sport's own nouns.

interface Said {
  /** The stats it is, the same thing done two ways ("Touchdown", run in or caught): worth the first of them this game scores. */
  keys: string[];
  says: string;
  /** Said so many at once: one yard is worth next to nothing. */
  by?: number;
}
const SAYS: Record<string, { pays: Said[]; costs: Said[] }> = {
  football: {
    pays: [{ keys: ["RTD", "RECTD"], says: "Touchdown" }, { keys: ["PTD"], says: "Pass TD" }, { keys: ["REC"], says: "Catch" }, { keys: ["RYDS", "RECYDS"], says: "10 yards", by: 10 }, { keys: ["PYDS"], says: "25 passing", by: 25 }],
    costs: [{ keys: ["FUML", "FUM"], says: "Fumble" }, { keys: ["INT"], says: "Interception" }],
  },
  basketball: {
    pays: [{ keys: ["AST"], says: "Assist" }, { keys: ["REB"], says: "Rebound" }, { keys: ["PTS"], says: "Point" }, { keys: ["STL"], says: "Steal" }, { keys: ["BLK"], says: "Block" }],
    costs: [{ keys: ["TO"], says: "Turnover" }],
  },
  baseball: {
    pays: [{ keys: ["HR"], says: "Home run" }, { keys: ["RBI"], says: "RBI" }, { keys: ["SB"], says: "Steal" }, { keys: ["SV"], says: "Save" }, { keys: ["R"], says: "Run" }, { keys: ["W"], says: "Win" }],
    costs: [{ keys: ["ER"], says: "Earned run" }, { keys: ["K"], says: "Strikeout" }],
  },
  hockey: {
    pays: [{ keys: ["G"], says: "Goal" }, { keys: ["A"], says: "Assist" }, { keys: ["SV"], says: "Save" }, { keys: ["SOG"], says: "Shot" }],
    costs: [{ keys: ["GA"], says: "Goal against" }],
  },
  soccer: {
    pays: [{ keys: ["G"], says: "Goal" }, { keys: ["A"], says: "Assist" }, { keys: ["CS"], says: "Clean sheet" }],
    costs: [{ keys: ["RC"], says: "Red card" }, { keys: ["YC"], says: "Yellow card" }],
  },
  golf: { pays: [{ keys: ["EAG"], says: "Eagle" }, { keys: ["BIR"], says: "Birdie" }], costs: [{ keys: ["BOG"], says: "Bogey" }] },
  tennis: { pays: [{ keys: ["W"], says: "Match won" }, { keys: ["SW"], says: "Set won" }, { keys: ["GW"], says: "Game won" }], costs: [{ keys: ["SL"], says: "Set lost" }] },
  racing: { pays: [{ keys: ["FL"], says: "Fastest lap" }, { keys: ["POLE"], says: "Pole" }, { keys: ["PG"], says: "Place gained" }], costs: [{ keys: ["DNF"], says: "Retirement" }] },
  mma: { pays: [{ keys: ["KD"], says: "Knockdown" }, { keys: ["TDL"], says: "Takedown" }, { keys: ["DEC"], says: "Decision" }], costs: [] },
};

const signed = (v: number) => `${v < 0 ? "−" : "+"}${Math.round(Math.abs(v) * 100) / 100}`;
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

/** What a scoring goes by among people who play it: fantasy football's three, by what a catch is worth, and "Your own" once anything else has been changed. No other sport's has a name. */
const CATCH: Record<string, string> = { 0: "Standard", 0.5: "Half PPR", 1: "PPR" };
function nameOf(league: string, map: Record<string, number>): string | null {
  const usual = sportOf(league)?.id === "football" ? defaultsFor("football", league)?.scoring.points : null;
  if (!usual) return null;
  const rest = (m: Record<string, number>) => JSON.stringify(Object.entries(m).filter(([k, v]) => k !== "REC" && v).sort());
  return rest(map) === rest(usual) ? (CATCH[map.REC ?? 0] ?? "Your own") : "Your own";
}

/** A sport's points for the block; null for a game that isn't scored by them (categories are won, not added up). */
export function statPoints(league: string, score: Spec): BoardPoints | null {
  if (score?.by !== "stats" || Array.isArray(score.categories)) return null;
  const map = (score.points ?? {}) as Record<string, number>;
  const places = Object.entries((score.byPlace ?? {}) as Record<string, Record<string, number>>).filter(([, x]) => x && Object.keys(x).length);
  const sport = sportOf(league);
  const says = SAYS[sport?.id ?? ""] ?? { pays: [], costs: [] };
  const used = new Set<string>();
  const worth = (id: string, v: number, said: string): BoardWorth => ({ id, v, n: signed(v), says: said });
  const row = (x: Said, costs: boolean) => {
    const key = x.keys.find((k) => map[k] && map[k] < 0 === costs);
    if (!key) return null;
    x.keys.forEach((k) => used.add(k));
    return worth(key, Math.round(map[key] * (x.by ?? 1) * 100) / 100, x.says);
  };
  // Coming first is what a field's sport pays for most.
  const won = places.find(([k, x]) => k === "POS" && x["1"]);
  const pays = [...(won ? [worth("POS", won[1]["1"], "A win")] : []), ...says.pays.map((x) => row(x, false))].filter((x) => x !== null).slice(0, 5);
  const costs = says.costs.map((x) => row(x, true)).filter((x) => x !== null).slice(0, 2);
  // Its own biggest, in its own nouns, where nobody said.
  const noun = (key: string) => {
    const d = sport?.stats.find((s) => s.key === key);
    return cap(d && d.noun.split(" ").length <= 2 ? d.noun : (d?.short ?? key));
  };
  const rest = Object.entries(map).filter(([k, v]) => v && !used.has(k));
  for (const [k, v] of rest.filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1])) if (pays.length < 4) pays.push(worth(k, v, noun(k)));
  for (const [k, v] of rest.filter(([, x]) => x < 0).sort((a, b) => a[1] - b[1])) if (!costs.length) costs.push(worth(k, v, noun(k)));
  const all = Object.values(map).filter(Boolean).length + places.length;
  // (One thing that scores is a game of that, with no scoring to name.)
  return all ? { things: [...pays, ...costs], all, name: all > 2 ? nameOf(league, map) : null } : null;
}
/** Everything it pays for, each by the sport's own name for it, the most first; or what it's won by, stat by stat, each by its letters as the block has them, and whether the least of it wins.
 *  Null for a game that isn't scored by its stats. */
export function statTable(league: string, score: Spec): { n: string; says: string; least?: true }[] | null {
  if (score?.by !== "stats") return null;
  const stats = sportOf(league)?.stats ?? [];
  const known = (k: string) => stats.find((x) => x.key === k);
  if (Array.isArray(score.categories)) return (score.categories as string[]).map((k) => ({ n: known(k)?.short ?? k, says: known(k)?.label ?? k, ...(known(k)?.better === "lower" ? { least: true as const } : {}) }));
  const rows = Object.entries((score.points ?? {}) as Record<string, number>).filter(([, v]) => v);
  return rows.sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ n: signed(v), says: stats.find((x) => x.key === k)?.label ?? k }));
}
