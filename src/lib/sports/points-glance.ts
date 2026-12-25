import type { BoardPoints, Spec } from "../game/game-board";
import { sportOf } from "./index";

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
    pays: [{ keys: ["RTD", "RECTD"], says: "Touchdown" }, { keys: ["PTD"], says: "Pass TD" }, { keys: ["REC"], says: "Catch" }, { keys: ["RYDS", "RECYDS"], says: "10 yards", by: 10 }],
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

/** A sport's points for the block; null for a game that isn't scored by them (categories are won, not added up). */
export function statPoints(league: string, score: Spec): BoardPoints | null {
  if (score?.by !== "stats" || Array.isArray(score.categories)) return null;
  const map = (score.points ?? {}) as Record<string, number>;
  const places = Object.entries((score.byPlace ?? {}) as Record<string, Record<string, number>>).filter(([, x]) => x && Object.keys(x).length);
  const sport = sportOf(league);
  const says = SAYS[sport?.id ?? ""] ?? { pays: [], costs: [] };
  const used = new Set<string>();
  const row = (x: Said, costs: boolean) => {
    const key = x.keys.find((k) => map[k] && map[k] < 0 === costs);
    if (!key) return null;
    x.keys.forEach((k) => used.add(k));
    return { n: signed(map[key] * (x.by ?? 1)), says: x.says, ...(costs ? { costs: true as const } : {}) };
  };
  // Coming first is what a field's sport pays for most.
  const won = places.find(([k, x]) => k === "POS" && x["1"]);
  const pays = [...(won ? [{ n: signed(won[1]["1"]), says: "A win" }] : []), ...says.pays.map((x) => row(x, false))].filter((x) => x !== null).slice(0, 3);
  let costs = says.costs.map((x) => row(x, true)).filter((x) => x !== null).slice(0, 1);
  // Its own biggest, in its own nouns, where nobody said.
  const noun = (key: string) => {
    const d = sport?.stats.find((s) => s.key === key);
    return cap(d && d.noun.split(" ").length <= 2 ? d.noun : (d?.short ?? key));
  };
  const rest = Object.entries(map).filter(([k, v]) => v && !used.has(k));
  for (const [k, v] of rest.filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1])) if (pays.length < 3) pays.push({ n: signed(v), says: noun(k) });
  if (!costs.length) costs = rest.filter(([, x]) => x < 0).sort((a, b) => a[1] - b[1]).slice(0, 1).map(([k, v]) => ({ n: signed(v), says: noun(k), costs: true as const }));
  const all = Object.values(map).filter(Boolean).length + places.length;
  return all ? { rows: [...pays, ...costs], all } : null;
}
/** Everything it pays for, each by the sport's own name for it, the most first; null for a game that isn't scored by its stats. */
export function statTable(league: string, score: Spec): { n: string; says: string }[] | null {
  if (score?.by !== "stats" || Array.isArray(score.categories)) return null;
  const stats = sportOf(league)?.stats ?? [];
  const rows = Object.entries((score.points ?? {}) as Record<string, number>).filter(([, v]) => v);
  return rows.sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ n: signed(v), says: stats.find((x) => x.key === k)?.label ?? k }));
}
