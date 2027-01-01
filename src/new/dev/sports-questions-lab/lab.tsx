"use client";

// Basketball's, hockey's and baseball's questions at their breaks (docs/design-round/other-sports-questions-spec.md; BACKLOG 1212, 1126, 796), on football's page with football's card. A drawing: nothing in
// the app uses it. Everything about a game is read from its plays by the picker that would ask (kit.ts); who's watching, and what they answered, is made up.
//
//   ?sport=basketball|hockey|baseball&s=today|ours|told|ask|theirs|after[&n=2|6|12|100][&place=public|party|couch]
//
// Built and photographed by scripts/dev-test/sports-questions-shots.js.
import { useState } from "react";
import { CrownContext, FacesContext, MeContext } from "../../../play/pet";
import type { OnTable } from "../../sports/midgame/table";
import { CAST, CROWD, FACES, nameOf, YOU } from "../questions-lab/night";
import { askedAt, askOf, asksAt, cameAt, GAMES, type Night, type SportId } from "./games";
import type { Question } from "./kit";
import { MENU } from "./menu";
import { Screen, type Asked, type Place, type Riding, type Scene } from "./screen";

/** Football's lab has 94 strangers; five more make a room of a hundred. */
const MORE = CROWD.slice(5, 10).map((c, k) => ({ ...c, id: `q${k}`, colour: CROWD[k + 11].colour }));
const EVERYONE = new Map([...FACES, ...MORE.map((c) => [c.id, c] as const)]);
/** (The first of them looks like you: he goes last.) */
const STRANGERS = [...CROWD.slice(1), CROWD[0], ...MORE].map((c) => c.id);
const FRIENDS = ["rose", "hank", "june", "theo", "priya"];
/** Who's in it: a public room's strangers, or the five you know; you're a third of the way down. */
const roomOf = (n: number, place: Place) => (place === "public" ? STRANGERS.slice(0, n - 1) : FRIENDS.slice(0, n - 1));
const banksOf = (who: string[]) => {
  const at = Math.floor(who.length / 3);
  return Object.fromEntries([...who.slice(0, at).map((id, k) => [id, 263 - Math.round((k * 48) / Math.max(1, at)) - (k % 3)]), [YOU, 214], ...who.slice(at).map((id, k) => [id, 209 - Math.round((k * 90) / Math.max(1, who.length - at)) - (k % 2)])]);
};
/** What they said: a bit more than half of them the first answer. */
const saidOf = (who: string[], q: Question, mine: string | null, bet: number, of = 0.75): OnTable[] => [
  ...(mine ? [{ who: YOU, name: "You", you: true, answer: mine, bet }] : []),
  ...who.slice(0, Math.max(1, Math.round(who.length * of))).map((id, n) => ({ who: id, name: nameOf(id), you: false, answer: q.answers[[0, 1, 0, 0, 1][n % 5]].value, bet: [10, 20, 5, 10, 10, 5][n % 6] })),
];

interface Moment {
  /** The break it's asked at, and which play it's settled by is the picker's own. */
  ours: Question;
  mine: string;
  bet: number;
  theirs: Question;
  /** Riding from before. */
  riding: Riding[];
  /** What's said, and before which of the two. */
  talk: [before: string, before: string, after: string];
}
const MOMENTS: Record<SportId, (g: Night) => Moment> = {
  basketball: (g) => {
    const [q, next, half] = [g.asked[8], g.asked[9], g.asked[6]];
    return { ours: q, mine: "yes", bet: 10, theirs: askOf(g, next.i, "three"), riding: [{ q: half, mine: g.sides[0].id, bet: 10 }], talk: ["This is a good one", "Somebody guard him", "Every time"] };
  },
  hockey: (g) => {
    const q = g.asked[11];
    return { ours: q, mine: "yes", bet: 20, theirs: g.asked[3], riding: [], talk: ["Tied again!", "I can’t sit down", "McDavid. Of course"] };
  },
  baseball: (g) => {
    const q = g.asked[6];
    return { ours: q, mine: "yes", bet: 10, theirs: askedAt(g, g.asked[4].i), riding: [{ q: g.asked[5], mine: "yes", bet: 10 }, { q: g.asked[2], mine: "yes", bet: 20 }], talk: ["Great, here we go", "Judge is due", "Told you"] };
  },
};
const AT_BREAK = { words: "Next question", big: "At a break", runs: false };
const toAnswer = (big: string) => ({ words: "To answer", big, runs: true });

export function sceneOf(id: SportId, s: string, n: number, place: Place): Scene {
  const g = GAMES[id];
  const m = MOMENTS[id](g);
  const who = roomOf(n, place);
  const banks = banksOf(who);
  const say = (i: number, k: number, text: string) => ({ [i]: [{ who: who[k % who.length], text }] });
  const before = { ...say(m.ours.i - 4, 1, m.talk[0]), ...say(m.ours.i, 0, m.talk[1]) };
  const open = (upto: number) => m.riding.filter((r) => cameAt(g, r.q, upto).answer == null);
  const settled = cameAt(g, m.ours, g.plays.length - 1).i!;
  const mine: Riding = { q: m.ours, mine: m.mine, bet: m.bet };
  switch (s) {
    case "today":
      return { upto: m.ours.i, banks, clock: AT_BREAK, talk: before, today: true };
    case "told":
      return { upto: settled, banks, clock: AT_BREAK, talk: before, up: { q: m.ours, phase: "told", bet: m.bet, left: 214, on: saidOf(who, m.ours, m.mine, m.bet) } };
    case "after":
      return { upto: Math.min(settled - 1, m.ours.i + 3), banks, clock: AT_BREAK, talk: before, riding: [mine, ...open(m.ours.i)] };
    case "ask": {
      // Basketball's at the stop after: what was asked at the last one is settled by it, and everything there is to ask is there.
      const at = id === "basketball" ? m.theirs.i : m.ours.i;
      const all = asksAt(g, at);
      const some = (k: number, from: number) => who.slice(from, from + Math.round(k * Math.min(1, n / 100)) || undefined).slice(0, Math.max(1, Math.round((k * n) / 100)));
      const want: Record<number, string[]> = n < 4 ? { 1: who.slice(0, 1) } : place === "public" ? { 0: some(18, 3), 2: some(9, 30), 3: some(5, 52) } : { 1: ["theo"], 3: ["rose", "june"] };
      const asks: Asked[] = MENU[id].kinds.flatMap((k, i) => ((q) => (q ? [{ q, by: want[i] }] : []))(all.filter((x) => x.kind === k).sort((a, b) => Math.abs(50 - Object.values(a.odds)[0]) - Math.abs(50 - Object.values(b.odds)[0]))[0])).slice(0, 5);
      return { upto: at, banks, clock: AT_BREAK, talk: before, riding: [mine, ...open(at)].filter((r) => cameAt(g, r.q, at).answer == null), sheet: true, asks };
    }
    case "theirs": {
      const by = place === "public" ? (n < 4 ? who.slice(0, 1) : who.slice(2, 2 + Math.max(2, Math.round(n * 0.18)))) : ["rose"];
      return { upto: m.theirs.i, banks, clock: toAnswer("0:41"), talk: { ...say(m.theirs.i, 0, m.talk[1]) }, up: { q: m.theirs, by, phase: "ask", bet: 10, left: 214, on: [], waiting: who.slice(0, Math.ceil(n * 0.4)) } };
    }
    default:
      return { upto: m.ours.i, banks, clock: toAnswer("0:24"), talk: before, up: { q: m.ours, phase: "mine", bet: m.bet, left: 214 - m.bet, on: saidOf(who, m.ours, m.mine, m.bet) } };
  }
}

/** One to try by hand: an answer goes on, Ask opens and a tap closes it. */
function Still({ g, s: given, place }: { g: Night; s: Scene; place: Place }) {
  const [s, set] = useState(given);
  return (
    <Screen
      g={g}
      s={s}
      place={place}
      onAnswer={(answer, bet) => set((x) => (x.up && x.up.phase !== "told" ? { ...x, up: { ...x.up, phase: "mine", bet: bet ?? x.up.bet, on: [{ who: YOU, name: "You", you: true, answer, bet: bet ?? x.up.bet }, ...x.up.on.filter((y) => !y.you)] } } : x))}
      onSkip={() => set((x) => ({ ...x, up: null, clock: AT_BREAK }))}
      onOpenAsk={() => set((x) => ({ ...x, sheet: true, asks: x.asks ?? sceneOf(g.id, "ask", 12, place).asks }))}
      onAsk={() => set((x) => ({ ...x, sheet: false, clock: { words: "Your question", big: "Up next", runs: false } }))}
      onClose={() => set((x) => ({ ...x, sheet: false }))}
    />
  );
}

export function Lab({ q }: { q: Record<string, string> }) {
  const id = (q.sport ?? "basketball") as SportId;
  const place = (q.place ?? "public") as Place;
  return (
    <MeContext.Provider value={{ face: CAST[YOU].face, colour: CAST[YOU].colour, name: "You" }}>
      <FacesContext.Provider value={EVERYONE}>
        <CrownContext.Provider value={new Set()}>
          <div className="relative mx-auto h-svh w-full max-w-[430px] overflow-hidden">
            <Still g={GAMES[id]} s={sceneOf(id, q.s ?? "ours", Number(q.n ?? (place === "public" ? 12 : 6)), place)} place={place} />
          </div>
        </CrownContext.Provider>
      </FacesContext.Provider>
    </MeContext.Provider>
  );
}
