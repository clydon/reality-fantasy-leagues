"use client";

// Football's questions at each ad break, and one from somebody who's watching (docs/design-round/football-questions-spec.md; BACKLOG 1126, 796). A drawing: nothing in the app uses it. Everything about the game is
// read from its plays by the picker that would ask (picker.ts); who's watching, and what they answered, is made up (night.ts).
//
//   ?s=<one of SCENES>[&place=couch]       one still of it
//   ?s=film                                three minutes of the game, over and over, with a line under it for what's happening (and &beat=<n>, one moment of it)
//
// Built and photographed by scripts/dev-test/questions-lab-shots.js.
import { useEffect, useMemo, useState } from "react";
import { CrownContext, FacesContext, MeContext } from "../../../play/pet";
import type { OnTable } from "../../sports/midgame/table";
import { asksAt, askOf, CAST, CROWD, FACES, nameOf, nightAt, todayAt, YOU } from "./night";
import type { Question } from "./picker";
import { Screen, type Asked, type Line, type Riding, type Scene } from "./screen";

const on = (answers: [who: string, answer: string, bet: number][]): OnTable[] => answers.map(([who, answer, bet]) => ({ who, name: nameOf(who), you: who === YOU, answer, bet }));
const BANKS = { [YOU]: 214, rose: 231, hank: 226, june: 204, theo: 187, priya: 178 };
const EARLY = { [YOU]: 208, rose: 205, hank: 219, june: 200, theo: 195, priya: 190 };
const AT_BREAK = { words: "Next question", big: "At a break", runs: false };
const toAnswer = (big: string) => ({ words: "To answer", big, runs: true });
const yoursIs = (big: string) => ({ words: "Your question", big, runs: false });

// The game's own: the Patriots take over on downs (9:05 in the 2nd), an ad break, and five plays later they're at the 20.
const ROSES = askOf(56, "line");
const LONG: Riding = { q: nightAt(39), mine: "yes", bet: 10 };
const LINE: Riding = { q: ROSES, by: ["rose"], mine: "yes", bet: 10 };
const YOURS = askOf(66, "score");
const ROSES_ON = on([[YOU, "yes", 10], ["rose", "yes", 20], ["hank", "no", 10], ["june", "yes", 10], ["priya", "yes", 5], ["theo", "no", 20]]);
/** How often each of them happens, of 100: every next drive at an ad break in 2025 (272 games). */
const OFTEN: Partial<Record<Question["kind"], number>> = { line: 58, first: 56, score: 42, how: 59 };
const asks = (i: number, by: Partial<Record<Question["kind"], string[]>> = {}): (Asked & { often: number })[] =>
  (["line", "first", "score", "catch", "how"] as const).flatMap((k) => ((q) => (q ? [{ q, by: by[k], often: OFTEN[k] ?? 0 }] : []))(asksAt(i).find((q) => q.kind === k)));

const SAID: Record<number, Line[]> = {
  52: [{ who: "hank", text: "Nobody can cover him" }],
  53: [{ who: "theo", text: "Just kick it" }],
  55: [{ who: "rose", text: "There we go! Our ball" }],
};
const WON: Record<number, Line[]> = { ...SAID, 59: [{ who: "rose", text: "You’re all welcome" }, { who: "priya", text: "Forty yards!" }] };
const CAME = { 59: [{ a: LINE, had: [YOU, "rose", "june", "priya"], of: 6 }] };
const AFTER = { [YOU]: 234, rose: 263, hank: 225, june: 224, theo: 157, priya: 193 };

const base: Scene = { upto: 56, banks: BANKS, clock: AT_BREAK, talk: SAID, riding: [LONG] };

/** A hundred: where you are in it, and everybody who's answered this one. */
const MANY = Object.fromEntries([...CROWD.map((c, n) => [c.id, 296 - Math.round(n * 1.55) - (n % 7)] as const), ...Object.entries(BANKS)]);
const SIX = ["p4", "p9", "p15", "p22", "p31", "p47"];
const sized = (n: number) => [5, 10, 10, 20, 10, 5][n % 6];
const MANY_ON = [...on([[YOU, "yes", 10], ["rose", "yes", 20]]), ...on(CROWD.slice(0, 61).map((c, n) => [c.id, SIX.includes(c.id) || n % 5 < 3 ? "yes" : "no", sized(n)]))];
const CROWD_SAID: Record<number, Line[]> = { 53: [{ who: "p4", text: "Go for it, cowards" }], 55: [{ who: "p12", text: "Called it" }, { who: "p21", text: "Our ball" }] };

export const SCENES: Record<string, Scene> = {
  today: { ...base, upto: 58, today: true, riding: [{ q: todayAt(55), mine: "no", bet: 20 }, { q: todayAt(39), mine: "DeVito", bet: 20 }, { q: todayAt(29), mine: "yes", bet: 20 }] },
  ours: { ...base, upto: 29, banks: EARLY, riding: [], talk: { 27: [{ who: "hank", text: "Three yards and a cloud of dust" }], 28: [{ who: "june", text: "Down at the four!" }] }, clock: toAnswer("0:31"), up: { q: nightAt(29), phase: "mine", bet: 10, left: 198, on: on([[YOU, "yes", 10], ["theo", "no", 20], ["rose", "yes", 20], ["june", "yes", 5]]), waiting: [] } },
  rose: { ...base, clock: toAnswer("0:47"), up: { q: ROSES, by: ["rose"], phase: "ask", bet: 10, left: 204, on: [], waiting: ["rose", "hank"] } },
  "rose-in": { ...base, clock: toAnswer("0:18"), up: { q: ROSES, by: ["rose"], phase: "mine", bet: 10, left: 194, on: ROSES_ON } },
  ask: { ...base, upto: 57, riding: [LINE, LONG], sheet: "ask", asks: asks(56, { score: ["theo"] }) },
  next: { ...base, upto: 58, riding: [LINE, LONG], asked: true, clock: yoursIs("Up next") },
  after: { ...base, upto: 58, riding: [LINE, LONG], asked: true, clock: yoursIs("2 before it") },
  mine: { ...base, upto: 58, riding: [LINE, LONG], asked: true, clock: yoursIs("2 before it"), sheet: "mine", mine: { q: YOURS, by: [YOU], where: "After Theo’s and Priya’s. One comes up at most ad breaks.", before: ["theo", "priya"] } },
  yours: { ...base, upto: 66, banks: AFTER, riding: [], talk: { ...WON, 65: [{ who: "hank", text: "Three’s better than nothing" }] }, clock: toAnswer("0:52"), up: { q: YOURS, by: [YOU], phase: "ask", bet: 10, left: 234, on: [], waiting: ["june"] } },
  quiet: { ...base, quiet: "offer" },
  quieter: { ...base, quiet: "done" },
  two: { ...base, upto: 58, riding: [LINE, LONG], clock: { words: "Next question", big: "Theo asks", runs: false } },
  busy: { ...base, upto: 59, riding: [LINE, LONG], both: [LINE, LONG], banks: AFTER, talk: WON, clock: { words: "Next question", big: "Theo asks", runs: false } },
  crowd: { ...base, banks: MANY, talk: CROWD_SAID, clock: toAnswer("0:22"), up: { q: ROSES, by: ["rose", ...SIX], phase: "mine", bet: 10, left: 194, on: MANY_ON } },
  "crowd-ask": { ...base, upto: 57, banks: MANY, talk: CROWD_SAID, riding: [LINE, LONG], sheet: "ask", asks: asks(56, { score: ["p7", "p11", "p18", "p25"], line: ["p2", "p40", "p41", "p52", "p60", "p61", "p66"], how: ["p33"] }) },
  "crowd-mine": { ...base, upto: 58, banks: MANY, talk: CROWD_SAID, riding: [LINE, LONG], asked: true, clock: yoursIs("3 before it"), sheet: "mine", mine: { q: YOURS, by: ["p7", YOU, "p11", "p18", "p25", "p30"], where: "You and 5 others. Three come up before it, one at most ad breaks.", before: ["p2", "p33", "p48"] } },
  // (You’d asked what the next score is, and with 4:27 left in the half there mightn’t be one.)
  swapped: { ...base, upto: 66, banks: AFTER, riding: [], talk: WON, clock: toAnswer("0:51"), up: { q: YOURS, by: [YOU], phase: "ask", bet: 10, left: 234, on: [], waiting: [], swapped: true } },
};

// ---- the film ----

const rosesAre = (n: number, big: string, answered: boolean): Partial<Scene> => ({ clock: toAnswer(big), up: { q: ROSES, by: ["rose"], phase: answered ? "mine" : "ask", bet: 10, left: answered ? 194 : 204, on: answered ? ROSES_ON.slice(0, n) : [], waiting: answered ? [] : ["rose", "hank"].slice(0, n) } });
const THEN = { words: "Next question", big: "Rose asks", runs: false };
const PLAIN: Partial<Scene> = { up: null, both: null, sheet: null };
/** [how long, what's said under it, what changes] */
const FILM: [ms: number, words: string, to: Partial<Scene>][] = [
  [2400, "4th and 2. The Bills go for it", { ...base, upto: 54, clock: THEN }],
  [4600, "No catch. It’s the Patriots’ ball", { upto: 55 }],
  [2600, "An ad break, and Rose’s question comes up", { upto: 56, ...rosesAre(1, "0:57", false) }],
  [1300, "An ad break, and Rose’s question comes up", rosesAre(2, "0:49", false)],
  [1700, "You say yes, with 10 on it", rosesAre(1, "0:44", true)],
  [900, "So does Rose", rosesAre(2, "0:38", true)],
  [1700, "The others are in", rosesAre(6, "0:21", true)],
  [3000, "The ads are over: two to watch for", { ...PLAIN, riding: [LINE, LONG], clock: AT_BREAK }],
  [2600, "You ask one: five to pick from", { sheet: "ask", asks: asks(56) }],
  [2400, "One tap, and yours is up next", { sheet: null, asked: true, clock: yoursIs("Up next") }],
  [3800, "9 yards", { upto: 57 }],
  [3600, "2 more", { upto: 58 }],
  [3900, "And 40!", { upto: 59 }],
  [4600, "One play, and you’re right about both", { both: [LINE, LONG], banks: AFTER, talk: WON }],
  [2600, "Nothing’s asked while they play", { both: null, riding: [], came: CAME }],
  [3600, "Nothing’s asked while they play", { upto: 60 }],
  [3600, "Nothing’s asked while they play", { upto: 61 }],
  [4400, "Four plays on: a field goal", { upto: 65 }],
  [3600, "The next ad break, and it’s yours", { upto: 66, asked: false, clock: toAnswer("0:58"), up: { q: YOURS, by: [YOU], phase: "ask", bet: 10, left: 234, on: [], waiting: [] } }],
];
function Film({ at }: { at: number | null }) {
  const [i, setI] = useState(at ?? 0);
  useEffect(() => {
    if (at != null) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % FILM.length), FILM[i][0]);
    return () => window.clearTimeout(id);
  }, [i, at]);
  const s = useMemo(() => FILM.slice(0, i + 1).reduce<Scene>((x, [, , to]) => ({ ...x, ...to }), base), [i]);
  return (
    <div className="dark flex h-svh flex-col bg-black text-foreground" data-beat={i} data-beats={FILM.length}>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Screen s={s} />
      </div>
      <p data-film-words className="grid h-[58px] flex-none place-items-center px-4 text-center text-body font-semibold">
        {FILM[i][1]}
      </p>
    </div>
  );
}

/** One to try by hand: an answer goes on, a Skip offers fewer, Ask opens and a tap asks. */
function Still({ s: given, couch }: { s: Scene; couch: boolean }) {
  const [s, set] = useState(given);
  const say = (answer: string, bet?: number) => set((x) => (x.up ? { ...x, up: { ...x.up, phase: "mine", bet: bet ?? x.up.bet, on: [...on([[YOU, answer, bet ?? x.up.bet]]), ...x.up.on.filter((y) => !y.you)] } } : x));
  return (
    <Screen
      s={s}
      couch={couch}
      onAnswer={say}
      onSkip={() => set((x) => ({ ...x, up: null, clock: AT_BREAK, quiet: "offer" }))}
      onLess={() => set((x) => ({ ...x, quiet: x.quiet === "done" ? null : "done", often: x.quiet === "done" ? "all" : "big" }))}
      onOpenAsk={() => set((x) => ({ ...x, sheet: x.asked ? "mine" : "ask", asks: x.asks ?? asks(56) }))}
      onAsk={(q) => set((x) => ({ ...x, sheet: null, asked: true, clock: yoursIs("Up next"), mine: { q, by: [YOU], where: "Up next, at the next ad break.", before: [] } }))}
      onClose={() => set((x) => ({ ...x, sheet: null }))}
    />
  );
}

export function Lab({ q }: { q: Record<string, string> }) {
  const s = SCENES[q.s ?? "rose"];
  return (
    <MeContext.Provider value={{ face: CAST[YOU].face, colour: CAST[YOU].colour, name: "You" }}>
      <FacesContext.Provider value={FACES}>
        <CrownContext.Provider value={new Set()}>
          <div className="relative mx-auto h-svh w-full max-w-[430px] overflow-hidden">{q.s === "film" ? <Film at={q.beat ? Number(q.beat) : null} /> : s ? <Still s={s} couch={q.place === "couch"} /> : <p className="p-4">{Object.keys(SCENES).join(", ")}</p>}</div>
        </CrownContext.Provider>
      </FacesContext.Provider>
    </MeContext.Provider>
  );
}
