// The questions lab's night: one real game (Bills at Patriots, December 6, 2026; world.json, from questions-lab-world.js), what the picker asks of it, and some made-up people watching it. Everything a
// screen says about the game is read from its plays here, never written by hand.
import type { PromptIn } from "@/lib/sports/call-prompt";
import { standingOf, viewOf, type CallView, type Standing } from "@/lib/sports/call-view";
import { winOf, type NightRow } from "@/lib/sports/call-points";
import type { Play } from "@/lib/sports/sport";
import type { Side } from "../../sports/live-strip";
import { cameOf, questionsAt, toAsk, todays, type Question } from "./picker";
import world from "./world.json";

const W = world as unknown as { sides: Side[]; total: number; homeBy: number; averages: PromptIn["projections"]; people: Record<string, { id: string; name: string; team: string; position: string | null }>; plays: Play[] };
export const { sides: SIDES, plays: PLAYS, people: PEOPLE } = W;
const GAME: PromptIn = { league: "football/nfl", plays: PLAYS, sides: SIDES.map(({ id, short, abbr }) => ({ id, short, abbr: abbr ?? short })), total: W.total, homeBy: W.homeBy, projections: W.averages, people: Object.values(PEOPLE) as PromptIn["people"], injuries: [], calls: [] };
/** The night as it's drawn, and as it is today. */
export const NIGHT = questionsAt(GAME);
export const TODAY = todays(GAME);
const timeOf = (p: Play) => Date.parse(p.at ?? "");

/** What somebody can ask after a play, and what comes of one. */
export const asksAt = (i: number): Question[] => toAsk(GAME, i).map((q, n) => ({ ...q, id: `${PLAYS[i].id}:ask${n}`, i, at: timeOf(PLAYS[i]), brk: "timeout" }));
export const askOf = (i: number, kind: Question["kind"]) => asksAt(i).find((q) => q.kind === kind)!;
export const nightAt = (i: number) => NIGHT.find((q) => q.i === i)!;
export const todayAt = (i: number) => TODAY.find((q) => q.i === i)!;
/** What was right, once it's known by this play. */
export const rightOf = (q: Question, upto: number) => cameOf(q, PLAYS.slice(0, upto + 1), false).answer;

/** One of them as the app's own parts read a call. */
export function viewFor(q: Question): CallView {
  if (q.prompt) return viewOf(q.prompt.make, q.at, PLAYS, SIDES, PEOPLE as never);
  return { lead: q.lead, ask: q.ask, short: q.short, title: q.short.replace(/\?$/, ""), answers: q.answers, team: q.team, person: q.people[0] ?? null, track: null };
}
export const standingAt = (q: Question, upto: number): Standing | null => (q.prompt ? standingOf(q.prompt.make, PLAYS.slice(0, upto + 1), false) : null);
/** Yards till a side's past the line that was asked about. */
export function yardsTo(q: Question, upto: number): number | null {
  const s = PLAYS[upto].spot;
  if (!q.line || s?.sport !== "football" || s.yardLine == null || s.ball !== q.team) return null;
  return Math.max(0, (q.team === q.home ? 100 - s.yardLine : s.yardLine) - q.line + 1);
}
export const winFor = (q: Question, answer: string, bet: number) => winOf(bet, q.odds[answer] ?? 50);
export const labelOf = (q: Question, answer: string | null) => q.answers.find((a) => a.value === answer)?.label ?? "";

// ---- who's watching ----

export const YOU = "you";
/** Made up, every one; drawn faces. */
export const CAST: Record<string, { name: string; face: string; colour: string }> = {
  [YOU]: { name: "You", face: "woman.ponytail.open.smile", colour: "#5089c9" },
  rose: { name: "Rose", face: "older.bun.reading.smile", colour: "#e58fb0" },
  hank: { name: "Hank", face: "older.cap.glasses.mustache", colour: "#7fb069" },
  theo: { name: "Theo", face: "man.curls.open.beard", colour: "#e0a458" },
  june: { name: "June", face: "freckles.braids.happy.grin", colour: "#b18ae0" },
  priya: { name: "Priya", face: "long.long.lashes.smirk", colour: "#4fb8a8" },
};
const PARTS = { base: ["woman", "man", "older", "round", "square", "long", "freckles"], hair: ["crop", "curls", "bob", "bun", "wavy", "bangs", "pixie", "quiff", "locs", "beanie", "cap", "buzz"], eyes: ["open", "happy", "calm", "glasses", "lashes", "side"], mouth: ["smile", "flat", "grin", "smirk", "laugh", "beard"] };
const COLOURS = ["#5089c9", "#e58fb0", "#7fb069", "#e0a458", "#b18ae0", "#4fb8a8", "#d96c5f", "#c7b84a"];
const NAMES = ["Walt", "Gwen", "Otis", "Lena", "Marge", "Dev", "Carla", "Ben", "Ines", "Ray", "Tess", "Omar", "Faye", "Gus", "Nia", "Leo", "Dot", "Sam", "Ivy", "Cal"];
/** A public room's hundred. */
export const CROWD = Array.from({ length: 94 }, (_, n) => {
  const pick = (xs: string[], k: number) => xs[(n * k + (n >> 2)) % xs.length];
  return { id: `p${n}`, name: NAMES[n % NAMES.length], face: [pick(PARTS.base, 3), pick(PARTS.hair, 5), pick(PARTS.eyes, 7), pick(PARTS.mouth, 11)].join("."), colour: COLOURS[(n * 3) % COLOURS.length] };
});
export const FACES = new Map<string, { face: string; colour: string }>([...Object.entries(CAST), ...CROWD.map((c) => [c.id, c] as const)]);
export const nameOf = (id: string) => CAST[id]?.name ?? CROWD.find((c) => c.id === id)?.name ?? "";

/** Everybody's points, most first. */
export function rowsOf(banks: Record<string, number>): NightRow[] {
  const all = Object.entries(banks).sort((a, b) => b[1] - a[1] || Number(b[0] === YOU) - Number(a[0] === YOU));
  return all.map(([who, bank]) => ({ who, name: nameOf(who), you: who === YOU, bank, right: 0, of: 0, place: all.filter((x) => x[1] > bank).length + 1 }));
}
