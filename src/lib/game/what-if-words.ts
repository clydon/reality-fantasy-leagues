// How a game would be going, had your couch played it (docs/PLAN-play.md, "Kept for everyone"), in one short sentence a kind for its picture on the Games page: "Mo'd be winning". Beside
// wall-kinds.ts, whose kinds these are. `factAt` says what's so, from the played-back season's own table as far as somebody's seen (server/what-ifs.ts asks it for each episode and keeps the
// answers, so the page reads no season); `wouldWords` says it, with the name of whoever it's about. Pure: tests/what-if-words.test.js.

/** Which sentence. `num`: it's about how much; the rest are about who. */
export type WouldSay = "winning" | "richest" | "reads" | "level" | "only" | "first" | "in" | "out" | "row" | "has" | "record" | "lives" | "won" | "lost";
export interface WouldFact {
  say: WouldSay;
  /** Whose it is: a seat of the played-back season's ("seat-2", "bot-ada"), and its name there. */
  seat: string;
  name: string;
  /** Their number, where the sentence has one: 740, 12 in a row, "4 and 2", 2 lives. */
  num?: number | string;
}
/** The same, of the reader's own couch. */
export interface Would extends Omit<WouldFact, "seat"> {
  id: string;
  you?: true;
  bot?: true;
}

interface Row {
  playerId: string;
  name: string;
  total: number;
  place: number;
  outAt?: number | null;
  bot?: boolean;
  record?: { wins: number; losses: number; ties: number } | null;
}
interface Week {
  table?: unknown;
  coop?: { lives?: number; result?: "won" | "lost" | null } | null;
}

/** A week's table, where it has what every sentence goes by; null for one made in a shape this doesn't know, which then says nothing. This, and nothing about which release made it, is what
 *  decides whether a season played back by the last one can still be said. */
function rowsOf(week: unknown): Row[] | null {
  const t = (week as Week | null | undefined)?.table;
  if (!Array.isArray(t) || !t.length) return null;
  return t.every((r) => !!r && typeof r.playerId === "string" && typeof r.name === "string" && Number.isFinite(r.total) && Number.isFinite(r.place)) ? (t as Row[]) : null;
}

const isBot = (r: Row) => !!r.bot || r.playerId.startsWith("bot-");
/** The kinds won on points: who's winning, or, for somebody alone in it, how many they'd have. */
const POINTS = new Set(["outlast", "fantasy", "hat", "picks", "majority", "market"]);
const YOU = "seat-1";

/** How a kind would stand after one of its weeks, for the couch in seat 1's eyes; null where there's nothing true worth a sentence (nobody apart from anybody yet). */
export function factAt(kind: string, week: unknown): WouldFact | null {
  const rows = rowsOf(week);
  if (!rows) return null;
  const me = rows.find((r) => r.playerId === YOU);
  if (!me) return null;
  const fact = (say: WouldSay, r: Row, num?: number | string): WouldFact => ({ say, seat: r.playerId, name: r.name, ...(num !== undefined ? { num } : {}) });
  const top = rows.filter((r) => r.place === Math.min(...rows.map((x) => x.place)));
  switch (kind) {
    case "coop": {
      const c = (week as Week).coop;
      if (!c || typeof c.lives !== "number") return null;
      return c.result === "lost" || c.lives <= 0 ? fact("lost", me) : c.result === "won" ? fact("won", me) : fact("lives", me, c.lives);
    }
    case "guillotine": {
      const inn = rows.filter((r) => r.outAt == null);
      if (inn.length === rows.length) return null;
      if (inn.length === 1) return fact("only", inn[0]);
      // Whoever went first, where that's one of you: a bot's going is nobody's news.
      const gone = rows.filter((r) => r.outAt != null).sort((a, b) => a.outAt! - b.outAt!);
      return !isBot(gone[0]) ? fact("first", gone[0]) : fact(me.outAt == null ? "in" : "out", me);
    }
    case "h2h": {
      const r = me.record;
      if (!r || r.wins + r.losses + r.ties < 1) return null;
      return fact("record", me, r.ties ? `${r.wins}-${r.losses}-${r.ties}` : `${r.wins} and ${r.losses}`);
    }
    case "bank":
      return fact("has", me, Math.round(me.total));
    case "pool":
      // The longest run of right picks is what it's won on.
      if (top.length === 1 || top.length === rows.length) return top[0].total >= 2 ? fact("row", top.find((r) => r === me) ?? top[0], top[0].total) : null;
      return fact("level", top.find((r) => r === me) ?? top[0]);
    default: {
      if (!POINTS.has(kind)) return null;
      if (rows.length === 1) return me.total > 0 ? fact("has", me, Math.round(me.total * 10) / 10) : null;
      if (top.length === rows.length) return null;
      if (top.length > 1) return fact("level", top.find((r) => r === me) ?? top[0]);
      return fact(kind === "market" ? "richest" : kind === "majority" && top[0] !== me ? "reads" : "winning", top[0]);
    }
  }
}

/** What a kept season says after each of its episodes, worked out the once: a line each, where the season itself is up to 40 KB. */
export interface Said {
  /** When it was made. */
  made: number;
  /** The first episode it played. */
  from: number;
  /** facts[0]: before its first episode; facts[k]: after episode from + k - 1. */
  facts: (WouldFact | null)[];
}
/** How it would be going where the reader is: after the last episode they've seen, or the last it's been played to where that's behind them. Never one past them. */
export function wouldAt(said: Said | undefined, mark: number, seats: { id: string; name: string }[]): Would | null {
  if (!said || mark < said.from) return null;
  const { seat, ...fact } = said.facts[Math.min(mark - said.from + 1, said.facts.length - 1)] ?? {};
  if (!seat || !fact.say) return null;
  const n = /^seat-(\d+)$/.exec(seat)?.[1];
  const who = n ? seats[Number(n) - 1] : null;
  if (n && !who) return null;
  return { ...(fact as Omit<WouldFact, "seat">), id: who?.id ?? seat, name: who?.name ?? fact.name!, ...(n === "1" ? { you: true as const } : {}), ...(n ? {} : { bot: true as const }) };
}

/** "Mo'd", "You'd"; after an s, a d or a t it can't be heard, so it's said whole: "James would". */
export const wouldOf = (name: string): string => (/[sdtxz]$/i.test(name) ? `${name} would` : `${name}’d`);

/** It in words, the fullest first: a picture on the wall takes the first that fits beside the face. The last never names anybody, since the face has. */
export function wouldWords(w: Pick<Would, "say" | "name" | "you" | "num">): string[] {
  const who = wouldOf(w.you ? "You" : w.name.trim().split(/\s+/)[0]);
  const num = typeof w.num === "number" ? w.num.toLocaleString("en-US") : (w.num ?? "");
  const say = (...ends: string[]) => [...ends.map((e) => `${who} ${e}`), `Would ${ends[0]}`, ...ends.slice(1, 2).map((e) => `Would ${e}`)];
  switch (w.say) {
    case "winning":
      return say("be winning", "lead");
    case "richest":
      return say("be richest", "lead");
    case "reads":
      return say("read you best", "lead");
    case "level":
      return say("share the lead", "be level");
    case "only":
      return [`Only ${who} be left`, "The only one left", "Last one in"];
    case "first":
      return say("be out first", "go first");
    case "in":
      return say("still be in");
    case "out":
      return say("be out already", "be out");
    case "row":
      return say(`get ${num} in a row`, `get ${num}`);
    case "has":
      return say(`have ${num}`);
    case "record":
      return say(`be ${num}`);
    case "lives":
      return say(`have ${num} ${w.num === 1 ? "life" : "lives"} left`, `have ${num} left`);
    case "won":
      return ["You’d all have won", "You’d have won"];
    case "lost":
      return ["The show would’ve won", "The show’d win"];
  }
}
