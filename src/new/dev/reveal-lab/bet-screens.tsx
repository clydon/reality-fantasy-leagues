"use client";

// Where a bet's placed (docs/design-round/reveal-and-bets-spec.md, "Betting"): before an episode, while one's on, and on a game on TV. One table, three places.
import { BetSheet, LiveTable } from "./bets";
import type { Bets, Question } from "./bet-model";
import { Avatar } from "../../ui/bars";
import { nightOf } from "./model";
import NIGHTS from "./night.json";
import { GuessesPage } from "../../show/night/pages";
import { End } from "./screens";

type Q = Record<string, string | undefined>;
const CAST = NIGHTS.cast as Record<string, { name: string; photo: string | null }>;
const gone = NIGHTS.nights["7"].gone as Record<string, number>;
/** Whoever's in, in the order of their names: nobody's place moves because somebody bet on them. */
const IN = Object.entries(CAST).filter(([id]) => !gone[id]).map(([id, c]) => ({ id, ...c })).sort((a, b) => a.name.localeCompare(b.name));
const by = (x: string) => IN.find((c) => c.id.startsWith(x))!;
const BANK = 450, FREE = 100;
const QUESTIONS: Question[] = [
  { id: "boot", short: "Goes home", ask: "Who goes home?", pays: 3, answers: IN },
  { id: "imm", short: "Immunity", ask: "Who wins immunity?", pays: 3, answers: IN },
  { id: "idol", short: "Idol", ask: "Is an idol found?", pays: 2, answers: [{ id: "yes", name: "Yes" }, { id: "no", name: "No" }] },
  { id: "both", short: "Both right", ask: "Both of these?", pays: 4, answers: [{ id: "both", name: "Both", legs: [{ ...by("mike"), says: "goes home" }, { ...by("maggie"), says: "wins immunity" }] }] },
];
const idOf = (x: string) => IN.find((c) => c.id.split("-").includes(x) || c.name.toLowerCase() === x)?.id ?? x;
const put = (q: string, s: string | undefined, all: number): Bets => (s ? { [q]: Object.fromEntries(s.split(",").map((p) => { const [a, chips] = p.split(":"); return [idOf(a), chips === "all" ? [all] : chips.split(".").map(Number)]; })) } : {});

export function Betting({ q }: { q: Q }) {
  const k = Number(q.q ?? 0);
  const own = put(k < 2 ? QUESTIONS[k].id : "boot", q.put, BANK + FREE);
  // (Opened from the end of the night before's reveal, and back to it: with the bets in, Watch is next.)
  const night = nightOf(7), last = night.cards.filter((c) => c.news).length + 1;
  const under = <GuessesPage night={night} at={last} of={last} end={<End name="Survivor" watch="Episode 8" />} />;
  return <BetSheet title="Episode 8 bets" under={under} until="Change them till you watch" questions={QUESTIONS} bank={BANK + FREE} free={FREE} at={k} on={q.on ? idOf(q.on) : null} start={{ ...own, ...("also" in q ? { imm: { [idOf("maggie")]: [100] } } : {}) }} />;
}

const Said = ({ who, name, children }: { who: string; name: string; children: string }) => (
  <p className="flex gap-2.5 px-4 py-2"><Avatar id={who} name={name} size={30} /><span className="min-w-0"><b className="block text-detail font-bold">{name}</b><span className="text-row">{children}</span></span></p>
);
/** In the watch along: the question comes down over the couch's talk, which stays under it. */
export function WatchAlong({ q }: { q: Q }) {
  const imm = { ...QUESTIONS[1], ask: "Who wins immunity?" };
  return (
    <div className="flex h-dvh flex-col bg-background">
      <div className="flex h-12 flex-none items-center justify-between px-4"><b className="type-bar-title">Episode 8</b><span className="type-num text-num">31:20</span></div>
      <LiveTable q={imm} bank={140} on={q.on ? idOf(q.on) : null} start={put("imm", q.put, 40)} secs={18} top={<b className="type-num flex-none text-num-lead" aria-label="18 seconds left">0:18</b>} />
      <div className="min-h-0 flex-1 overflow-hidden border-t border-border pt-2">
        <Said who="rose" name="Rose">It’s all balance, this one</Said>
        <Said who="dev" name="Dev">putting twenty on it anyway</Said>
      </div>
    </div>
  );
}
/** A game on TV: two answers in place of thirteen faces, the same tray. */
export function Football({ q }: { q: Q }) {
  const first: Question = { id: "first", short: "First down", ask: "First down on this drive?", pays: 2, answers: [{ id: "yes", name: "Yes", pays: 1.5 }, { id: "no", name: "No", pays: 3 }] };
  return (
    <div className="flex h-dvh flex-col bg-background">
      <div className="flex h-12 flex-none items-center justify-between px-4"><b className="type-bar-title">3rd and 4</b><span className="type-num text-num">2nd 4:12</span></div>
      <LiveTable q={first} bank={160} on={q.on ?? null} start={put("first", q.put, 40)} secs={11} top={<b className="type-num flex-none text-num-lead" aria-label="11 seconds left">0:11</b>} />
      <div className="min-h-0 flex-1 overflow-hidden border-t border-border pt-2"><Said who="mo" name="Mo">they’re going for it</Said></div>
    </div>
  );
}
