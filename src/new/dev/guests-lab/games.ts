// What a room can play (docs/design-round/guests-shape.md, "Running a room"): the calls always, and one more for the night if the host adds it.
// Only the ones a room with no account can run: an answer's a small thing the room stamps and keeps, and every phone works out what came of it
// from the same public plays (docs/PLAN-guests.md, "What a room can play"). Local development only.
import type { NightRow } from "@/lib/sports/call-points";
import { sportOf } from "@/lib/sports";
import { startWord } from "@/lib/sports/make-game";
import { seeded, type Drafted, type Guest, type Night } from "./night";

export type GameId = "calls" | "blind" | "turns" | "squares" | "sheet" | "home" | "bingo";
/** Taking turns is for a small room: past this the last person waits too long and there's nobody left worth having. */
export const TURNS_MAX = 8;
/** What the game beside the calls pays into the night's points: first, second and third. */
export const PAYS = [100, 50, 25];
/** How many players each: three where they're shared; taking turns, what eighteen good ones allow, never more than sixteen turns. */
export const eachOf = (g: GameId, n: number) => (g === "turns" ? (n <= 2 ? 5 : n === 3 ? 4 : n === 4 ? 3 : 2) : 3);
/** The clock: two minutes for everyone at once, twenty seconds a turn. */
export const BLIND_S = 120;
export const TURN_S = 20;

export interface Offered {
  id: GameId;
  name: string;
  line: string;
  /** About how long it takes before the game. */
  takes?: string;
  /** Why it can't be picked just now. */
  off?: string;
}

/** The night's list for what's on: a game's, or a show's; and why one of them has to wait. */
export function offeredOf({ night, n, begun = false, show = false }: { night: Night; n: number; begun?: boolean; show?: boolean }): Offered[] {
  const calls: Offered = { id: "calls", name: "Just the questions", line: "One every few minutes, and 200 points each to bet" };
  if (show)
    return [
      calls,
      { id: "home", name: "Who goes home", line: "Everyone picks one, before it starts" },
      { id: "bingo", name: "Bingo", line: "Nine squares of your own. It counts once two of you see it" },
    ];
  const before = begun ? `Has to start before ${startWord(night.league)}` : undefined;
  return [
    calls,
    { id: "blind", name: "Blind draft", line: "Everyone picks 3 players in secret, then you see them all", takes: "2 min", off: before },
    { id: "turns", name: "Take turns", line: `Pick ${eachOf("turns", Math.min(n, TURNS_MAX))} players each, and nobody shares one`, takes: "5 min", off: before ?? (n > TURNS_MAX ? `Up to ${TURNS_MAX} people. There are ${n} of you` : undefined) },
    { id: "squares", name: "Squares", line: begun ? "The score’s last digits win, in the quarters still to come" : "Take some squares. The score’s last digits win", takes: "1 min" },
    { id: "sheet", name: "Three picks", line: `Who wins, who throws for the most, and over or under ${night.total}`, takes: "1 min", off: before },
  ];
}
/** What the lobby says is on, to everyone. */
export const SAID: Record<GameId, string> = { calls: "Questions all game", blind: "A blind draft, then questions", turns: "A draft in turns, then questions", squares: "Squares, and questions", sheet: "Three picks, then questions", home: "Who goes home, and questions", bingo: "Bingo, and questions" };
/** The same, on the host's button. */
export const TILE: Record<GameId, string> = { calls: "Questions", blind: "Blind draft", turns: "Take turns", squares: "Squares", sheet: "Three picks", home: "Who goes home", bingo: "Bingo" };

/** A player by surname, with an initial when two in the game share it. */
export function shortOf(p: Drafted, pool: Drafted[]): string {
  return pool.some((x) => x !== p && x.name === p.name) ? `${p.full[0]}. ${p.name}` : p.name;
}

/** What a host can leave out of a draft: a position in tonight's two teams, in the sport's own words, or each team's top scorer. */
export const TOP = "top";
const LABEL: Record<string, string> = { K: "Kicker" };
export function kindsOf(night: Night): { id: string; name: string; n: number }[] {
  const sport = sportOf(night.league);
  const keys = [...new Set(night.pool.map((p) => p.pos))];
  const order = (sport?.positions ?? []).map((p) => p.key);
  keys.sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
  return [...keys.map((k) => ({ id: k, name: `${LABEL[k] ?? sport?.position(k)?.label ?? k}s`, n: night.pool.filter((p) => p.pos === k).length })), { id: TOP, name: "Each team’s best", n: 0 }];
}
export function without(night: Night, out: string[]): Night {
  if (!out.length) return night;
  const pool = night.pool.filter((p) => !out.includes(p.pos));
  // Each team's best of whoever's still in it, so it means something with the quarterbacks gone too.
  const top = out.includes(TOP) ? [0, 1].map((s) => pool.find((p) => p.side === s)?.id) : [];
  return { ...night, pool: pool.filter((p) => !top.includes(p.id)) };
}
/** "Anyone", "Anyone but quarterbacks", "Only running backs and tight ends". */
export function whoCan(night: Night, out: string[], lead = "Anyone but "): string {
  if (!out.length) return "Anyone";
  const kinds = kindsOf(night);
  const say = (xs: { id: string; name: string }[], and: string) => xs.map((x) => (x.id === TOP ? "the top scorers" : x.name.toLowerCase())).join(", ").replace(/, ([^,]*)$/, ` ${and} $1`);
  const left = kinds.filter((x) => x.id !== TOP && !out.includes(x.id));
  return out.length > 2 && left.length <= 2 ? `Only ${say(left, "and")}` : `${lead}${say(kinds.filter((x) => out.includes(x.id)), "or")}`;
}
/** How many a draft needs so there's enough to go round: in turns, everyone's; shared, twice what one person takes. */
export const needed = (g: GameId, n: number) => (g === "turns" ? eachOf(g, n) * n : 6);

export type Teams = Map<string, string[]>;
/** Who you take in the films. */
export const YOURS = ["Corum", "Pickens", "Lamb"];
/** A blind draft's teams: everyone's own three, leaning to the ones who make more. */
export function blindTeams(night: Night, room: Guest[], yours?: string[]): Teams {
  const next = seeded(97);
  return new Map(
    room.map((g) => {
      if (g.you) return [g.id, yours?.length ? yours : YOURS.map((n) => night.pool.find((p) => p.name === n)!.id)];
      const left = [...night.pool];
      const mine: string[] = [];
      while (mine.length < 3) {
        const all = left.reduce((t, p) => t + p.avg ** 1.35, 0);
        let at = next() * all;
        const i = left.findIndex((p) => (at -= p.avg ** 1.35) <= 0);
        mine.push(left.splice(Math.max(0, i), 1)[0].id);
      }
      return [g.id, mine];
    })
  );
}

export interface Turn {
  who: string;
  /** Which of theirs it is, from 1. */
  round: number;
  id: string;
}
/** Who's in a draft in turns, in order: you're fourth. */
export function orderOf(room: Guest[]): Guest[] {
  const others = room.filter((g) => !g.you);
  const you = room.find((g) => g.you)!;
  return [...others.slice(0, 3), you, ...others.slice(3)].slice(0, TURNS_MAX);
}
/** A draft in turns, out and back: whose turn each is and who they take. Yours is the first on your list still there. */
export function turnsOf(night: Night, room: Guest[], list: string[] = []): Turn[] {
  const next = seeded(23);
  const order = orderOf(room);
  const each = eachOf("turns", order.length);
  const left = [...night.pool];
  const out: Turn[] = [];
  for (let r = 0; r < each; r++)
    for (const g of r % 2 ? [...order].reverse() : order) {
      const want = g.you ? list.find((id) => left.some((x) => x.id === id)) : undefined;
      const luck = next();
      const i = want ? left.findIndex((p) => p.id === want) : Math.min(left.length - 1, g.you ? 0 : Math.floor(luck ** 2 * 4));
      out.push({ who: g.id, round: r + 1, id: left.splice(i, 1)[0].id });
    }
  return out;
}
export const teamsFrom = (turns: Turn[]): Teams => {
  const m: Teams = new Map();
  for (const t of turns) m.set(t.who, [...(m.get(t.who) ?? []), t.id]);
  return m;
};

export interface DraftRow {
  who: string;
  team: { p: Drafted; now: number }[];
  total: number;
  place: number;
}
/** The draft as it stands after a play; level teams share a place. */
export function draftAt(night: Night, teams: Teams, play: number): DraftRow[] {
  const rows = [...teams].map(([who, ids]) => {
    const team = ids.map((id) => night.pool.find((p) => p.id === id)!).map((p) => ({ p, now: p.by[Math.min(play, p.by.length - 1)] }));
    return { who, team, total: Math.round(team.reduce((t, x) => t + x.now, 0) * 10) / 10, place: 0 };
  });
  rows.sort((a, b) => b.total - a.total);
  rows.forEach((r, i) => (r.place = i && rows[i - 1].total === r.total ? rows[i - 1].place : i + 1));
  return rows;
}

/** What somebody's place in the draft pays. Level teams split what their places are worth, so a crowd with the same three isn't paid like one. */
export function payOf(draft: DraftRow[], who: string): number {
  const at = draft.find((d) => d.who === who)?.place;
  if (!at) return 0;
  const level = draft.filter((d) => d.place === at).length;
  let pot = 0;
  for (let i = 0; i < level; i++) pot += PAYS[at - 1 + i] ?? 0;
  return Math.round(pot / level);
}
/** The night's table with the draft paid into it: what each place got, and everyone's place again. */
export function paidInto(rows: NightRow[], draft: DraftRow[]): NightRow[] {
  const paid = rows.map((r) => ({ ...r, bank: (r.bank ?? 0) + payOf(draft, r.who) }));
  paid.sort((a, b) => b.bank - a.bank || (a.place ?? 0) - (b.place ?? 0));
  paid.forEach((r, i) => (r.place = i && paid[i - 1].bank === r.bank ? paid[i - 1].place : i + 1));
  return paid;
}

/** How many it takes to remove somebody: more than half of everyone here but them, and never fewer than three. */
export const needs = (here: number) => Math.max(3, Math.floor((here - 1) / 2) + 1);

/** How somebody's doing at the other end: always said in words. */
export type Line = "here" | "quiet" | "away" | "lost" | "gone";
export interface Seen {
  line: Line;
  words: string;
}
const NOW: Record<string, Seen> = {
  "g:kit": { line: "lost", words: "Lost connection, 2 min ago" },
  "g:bea": { line: "quiet", words: "Missed the last 3 questions" },
  "g:noor": { line: "away", words: "Phone’s away, 6 min" },
  "g:al": { line: "gone", words: "Left in the 2nd quarter" },
  "g:lena": { line: "here", words: "Came in the 3rd quarter" },
};
/** How many are in it; somebody whose phone's locked still is. */
export const hereOf = (room: Guest[]) => room.filter((g) => ["here", "quiet", "away"].includes(seenOf(g).line)).length;
/** How many could answer a vote right now: it's a share of them. */
export const canSay = (room: Guest[]) => hereOf(room) - room.filter((g) => seenOf(g).line === "away").length;
/** Everybody as the room last heard of them; in a lobby there's only the connection to go by. */
export const seenOf = (g: Guest, lobby = false): Seen => (lobby ? (g.id === "g:kit" ? { line: "lost", words: "Lost connection, just now" } : { line: "here", words: "" }) : (NOW[g.id] ?? { line: "here", words: "" }));
