"use client";

// The table (../../sports/midgame/table.tsx) with every kind of question on it and everything that can come of one, for looking at: development only. scripts/dev-test/table-kinds.js draws them.
//   ?i=win|lose|off|teams|players|four|trivia|friend|crowd|out   &p=ask|mine|closed|told
//   ?i=players|trivia|win &on=you,4,1: who's on each side, and whether you're on the first of them (you), the second (two) or neither (none); &bots=3: that many of them are computers; &bare: no pictures
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Avatar } from "../../ui/bars";
import { YouRow } from "../../../play/you-row";
import { Table, type OnTable, type TableAnswer, type TableProps } from "../../sports/midgame/table";

const NAMES = ["Rose", "Dev", "Mo", "Kim", "Jo", "Lee", "Nia", "Abe", "Val", "Gus", "Tess"];
const YES: TableAnswer[] = [{ value: "yes", label: "Yes", pc: 43 }, { value: "no", label: "No", pc: 57 }];
const chips = (you: string | null, theirs: string[], bets: (number | null)[], n = theirs.length): OnTable[] => [
  ...(you ? [{ who: "you", name: "You", you: true, answer: you, bet: bets[0] }] : []),
  ...Array.from({ length: n }, (_, i) => ({ who: `p${i}`, name: NAMES[i % NAMES.length], you: false, answer: theirs[i % theirs.length], bet: bets[(i + 1) % bets.length] })),
];
type Case = Partial<TableProps> & { answers: TableAnswer[]; on: OnTable[]; told: TableProps["told"]; ask: string; lead: string };
const FOUR: TableAnswer[] = [{ value: "a", label: "Touchdown", pc: 24 }, { value: "b", label: "Field goal", pc: 22 }, { value: "c", label: "Punt", pc: 41 }, { value: "d", label: "Something else", pc: 13 }];
const A = "Two minutes left, either team", Q = "A touchdown before halftime?";
const CASES: Record<string, Case> = {
  win: { lead: A, ask: Q, answers: YES, on: chips("yes", ["yes", "no", "yes", "no"], [40, 20, 20, 10, 40]), told: { right: "yes", fact: "Touchdown, 0:29", points: 53 }, note: "There was a touchdown before halftime. Rose and Mo had it too" },
  lose: { lead: A, ask: Q, answers: YES, on: chips("no", ["yes", "no", "yes", "yes"], [20, 20, 20, 10, 40]), told: { right: "yes", fact: "Touchdown, 0:29", points: -20 }, note: "There was a touchdown before halftime. 3 others had it" },
  off: { lead: A, ask: Q, answers: YES, on: chips("yes", ["yes", "no", "yes", "no"], [40, 20, 20, 10, 40]), told: { right: null, fact: "Called off", points: 0 }, note: "It counts for nobody. Your 40 came back" },
  teams: { lead: "Raiders by 3, 5:43 to halftime", ask: "Who scores next?", answers: [{ value: "7", label: "Broncos", pc: 56, team: { id: "7", abbr: "DEN", color: "fc4c02" } }, { value: "13", label: "Raiders", pc: 44, team: { id: "13", abbr: "LV", color: "000000" } }], on: chips("13", ["7", "13", "7"], [20, 20, 40, 10]), told: { right: "13", fact: "Field goal, 5:43", points: 25 }, note: "Raiders scored next. Dev had it too" },
  players: { lead: "Bowers has 70, Jeanty has 59", ask: "Who has more receiving yards by halftime?", answers: [{ value: "b", label: "Bowers", pc: 66, photo: "https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4432665.png&w=160&h=160&scale=crop" }, { value: "j", label: "Smith-Njigba", pc: 34, photo: "https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4430878.png&w=160&h=160&scale=crop" }], on: chips("b", ["j", "b", "j"], [20, 20, 40, 10]), told: { right: "b", fact: "80 to 79", points: 10 }, note: "Bowers had more, 80 to 79. Dev had it too" },
  four: { lead: "Raiders’ ball, 3:41 to halftime", ask: "How does this drive end?", answers: FOUR, on: chips("a", ["c", "c", "a", "b"], [20, 20, 40, 10, 20]), told: { right: "a", fact: "Jeanty, 0:29", points: 63 }, note: "Touchdown. Mo had it too" },
  trivia: { lead: "Trivia 3 of 10", ask: "Who has more touchdown catches this season?", bet: null, answers: [{ value: "0", label: "Bowers", pc: null, n: "7" }, { value: "1", label: "Waddle", pc: null, n: "4" }], on: chips("1", ["0", "1", "0", "0"], [null]), told: { right: "0", fact: "", points: 0 }, note: "You said Waddle. 3 of you had it" },
  friend: { lead: "Rose’s call", ask: "Do they go for two if they score?", bet: null, answers: [{ value: "yes", label: "Yes", pc: null }, { value: "no", label: "No", pc: null }], on: chips("no", ["yes", "no", "no"], [null]), told: { right: "no", fact: "", points: 0 }, note: "Dev and Mo called it too" },
  three: { lead: "Riley’s call", ask: "Who cries first tonight?", bet: null, answers: [{ value: "a", label: "Maximiliano Featherstone", pc: null }, { value: "b", label: "Jo", pc: null }, { value: "c", label: "Nobody at all", pc: null }], on: chips("a", ["a", "c", "b"], [null]), told: { right: "c", fact: "", points: 0 }, note: "Dev called it" },
  crowd: { lead: A, ask: Q, answers: YES, on: chips("yes", ["yes", "no", "yes", "yes", "no"], [40, 20, 20, 10, 20, 40], 59), told: { right: "yes", fact: "Touchdown, 0:29", points: 53 }, note: "There was a touchdown before halftime. 35 others had it too" },
  out: { lead: A, ask: Q, answers: YES, bet: 0, left: 0, words: "Out of points. This still counts", on: chips("yes", ["yes", "no"], [0, 20, 20]), told: { right: "yes", fact: "Touchdown, 0:29", points: 0 }, note: "There was a touchdown before halftime. Rose had it too" },
};
const ROW = [["p3", "Kim", 272], ["you", "You", 254], ["p0", "Rose", 238], ["p2", "Mo", 215], ["p1", "Dev", 190]] as const;

export function Lab(p: { q: Record<string, string | undefined> }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Drawn {...p} />
    </QueryClientProvider>
  );
}
function Drawn({ q }: { q: Record<string, string | undefined> }) {
  const of = CASES[q.i ?? "win"] ?? CASES.win;
  const [whose, first, second] = (q.on ?? "").split(",");
  const [x, y] = of.answers.map((a) => a.value);
  const bare = of.bet === null;
  const c: Case = !q.on ? of : {
    ...of,
    answers: of.answers.map((a, i) => ({ ...a, ...(q.bare != null && a.photo && { photo: "data:,", shirt: { number: ["89", "11"][i], color: ["101010", "002244"][i] } }) })),
    on: [...Array.from({ length: Number(first) }, () => x), ...Array.from({ length: Number(second) }, () => y)].map((answer, i, all) => ({ answer, you: whose === "you" ? i === 0 : whose === "two" ? i === Number(first) : false, bot: i >= all.length - Number(q.bots ?? 0) }))
      .map((o, i) => ({ ...o, who: o.you ? "you" : o.bot ? ["bot:rex", "bot:gus", "bot:ivy", "bot:joy"][i % 4] : `p${i}`, name: o.you ? "You" : NAMES[i % NAMES.length], bet: bare ? null : [40, 20, 10, 5, 20][i % 5] })),
  };
  const [phase, setPhase] = useState((q.p ?? "ask") as TableProps["phase"]);
  useEffect(() => void ((window as { __tell?: () => void }).__tell = () => setPhase("told")), []);
  const you = c.on.find((x) => x.you);
  return (
    <div data-watch-along className="relative h-[620px] w-full overflow-hidden bg-background text-foreground">
      <div className="px-4 pb-3 pt-4">
        <YouRow rows={ROW.map(([who, name, bank], i) => ({ who, name, you: who === "you", bank, right: 1, of: 2, place: i + 1 }))} words="points" onOpen={() => {}} />
      </div>
      <div className="relative overflow-hidden pb-10">
        <Table
          id="lab" league="football/nfl" mark={<Avatar id="p0" name="Rose" size={40} />} bet={you?.bet ?? 20} left={200} {...c}
          phase={phase} on={phase === "ask" ? [] : phase === "mine" ? c.on.slice(0, c.on.length > 12 ? 40 : 3) : c.on} waiting={c.on.slice(1, 4)} told={phase === "told" ? c.told : null} note={phase === "told" ? c.note : "We’ll know by halftime"} words={phase === "ask" ? c.words : undefined}
          onAnswer={() => {}} onChip={() => {}} onBack={() => {}} onSkip={() => {}} tight={q.tight === "1"}
        />
      </div>
    </div>
  );
}
