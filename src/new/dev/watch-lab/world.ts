// The watch along's drawing, its evening (docs/design-round/watch-along-one-spec.md): a made-up night of Survivor 51's Episode 9, with the real cast and the season's real numbers for a moment.
// Nothing that happens in it happened. What the page says about a game is worked out here from what's been called so far, so every total is the sum of its lines; nothing else is known.

export interface Cast { id: string; name: string; full: string; photo: string }
const c = (id: string, full: string, name = full.split(" ")[0]): Cast => ({ id, name, full, photo: `/landing/survivor-51/${id}.jpg` });
export const CAST: Cast[] = [
  c("jelly-loblack", "Jelly Loblack"),
  c("sharonda-cox", "Sharonda Cox"),
  c("mike-pinsky", "Mike Pinsky"),
  c("maggie-nestor", "Maggie Nestor"),
  c("devin-way", "Devin Way"),
  c("thien-an-nguyen", "Thien An Nguyen", "Thien An"),
  c("carter-krull", "Carter Krull"),
  c("eric-macksoud", "Eric Macksoud"),
  c("cristian-chavez", "Cristian Chavez"),
  c("lewis-kelly", "Lewis Kelly"),
];
export const castOf = (id: string) => CAST.find((x) => x.id === id)!;

/** What somebody can have done. `points`: what it's worth; `at`: where in an episode it usually is, 0 to 1; `once`: it happens once a night, so once it's been called it's not likely again. */
export interface Moment { id: string; card: string; said: string; points: number; at: [number, number]; once?: true }
export const MOMENTS: Moment[] = [
  { id: "idol", card: "Found an idol", said: "found an idol", points: 6, at: [0.05, 0.75] },
  { id: "reward", card: "Won the reward", said: "won the reward", points: 2, at: [0.2, 0.5], once: true },
  { id: "journey", card: "Went on a journey", said: "went on a journey", points: 1, at: [0.15, 0.5] },
  { id: "immunity", card: "Won immunity", said: "won immunity", points: 6, at: [0.45, 0.75], once: true },
  { id: "second", card: "2nd in immunity", said: "came 2nd in immunity", points: 2, at: [0.45, 0.75], once: true },
  { id: "satout", card: "Sat out", said: "sat out", points: -1, at: [0.4, 0.52] },
  { id: "votes", card: "Got votes, stayed", said: "got votes and stayed", points: 2, at: [0.85, 1] },
  { id: "saved", card: "Played an idol", said: "played an idol that saved somebody", points: 10, at: [0.85, 1] },
  { id: "lostvote", card: "Lost their vote", said: "lost their vote", points: -1, at: [0.3, 1] },
  { id: "out", card: "Voted out", said: "was voted out", points: -4, at: [0.9, 1], once: true },
];
export const momentOf = (id: string) => MOMENTS.find((m) => m.id === id)!;
/** The likeliest first: how near where you are is to where it usually is, and what's been called already not again. */
export function likely(t: number, calls: Call[], who: string | null): Moment[] {
  const at = t / LENGTH;
  const far = (m: Moment) => (at < m.at[0] ? m.at[0] - at : at > m.at[1] ? (at - m.at[1]) * 1.4 : Math.abs(at - (m.at[0] + m.at[1]) / 2) * 0.1);
  const gone = (m: Moment) => (m.once && calls.some((x) => x.moment === m.id) ? 1 : 0) + (calls.some((x) => x.moment === m.id && x.who === who) ? 1 : 0);
  return [...MOMENTS].sort((a, b) => gone(a) + far(a) - (gone(b) + far(b)) || b.points - a.points);
}
/** Yours: what you've called, at the time it was. */
export interface Call { id: number; who: string; moment: string; t: number }

/** An hour and six minutes with no adverts. */
export const LENGTH = 66 * 60;
/** How it's being watched, which is all that has to be known: what the number on their television counts, and whether anything stops it. */
export type Copy = "live" | "stream" | "ads" | "rec";
export const COPIES: Record<Copy, { name: string; secs: number | null }> = { live: { name: "Live on TV", secs: null }, stream: { name: "Streaming", secs: LENGTH }, ads: { name: "Streaming", secs: LENGTH }, rec: { name: "Recording", secs: 90 * 60 } };
/** Where the commercials fell, and how long each was: as people on a recording showed it, by sitting through one or putting their clock right after it. */
const BREAKS: [from: number, secs: number][] = [[570, 200], [1060, 205], [1450, 210], [1880, 205], [2360, 200], [2830, 210], [3360, 210]];
/** The number on their television: a recording's counts the commercials it's been through. */
export const onTv = (t: number, copy: Copy) => t + (copy === "rec" || copy === "live" ? BREAKS.reduce((n, [from, secs]) => n + (from < t ? secs : 0), 0) : 0);
/** And back: where in the episode that is (in the middle of a break, its start). */
export const fromTv = (n: number, copy: Copy) => {
  let t = 0;
  for (let s = 0; s <= LENGTH; s++) if (onTv(s, copy) <= n) t = s;
  return t;
};
/** The break they're at, near enough. */
export const breakAt = (t: number) => BREAKS.find(([from]) => Math.abs(from - t) < 45) ?? null;
/** A clock moved back, said: "30 sec", "1 min", "1 min 30". */
export const back = (secs: number) => (secs < 60 ? `${secs} sec` : `${Math.floor(secs / 60)} min${secs % 60 ? ` ${secs % 60}` : ""}`);
export const at = (m: number, s = 0) => m * 60 + s;
export const clock = (t: number) => {
  const [h, m, s] = [Math.floor(t / 3600), Math.floor((t % 3600) / 60), Math.floor(t % 60)];
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
};

/* ---- Your ten games ---- */
const sum = (calls: Call[], who: string) => calls.filter((x) => x.who === who).reduce((n, x) => n + momentOf(x.moment).points, 0);
const team = (calls: Call[], who: string[]) => who.reduce((n, x) => n + sum(calls, x), 0);
const place = (mine: number, others: number[]) => 1 + others.filter((x) => x > mine).length;
export const th = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export interface GameRow {
  id: string;
  name: string;
  /** Your place, or null where a game has none. */
  place: number | null;
  /** Who it turns on. */
  faces: string[];
  /** Ahead or behind, and of whom. */
  gap?: string;
  /** What you need, or where it stands, in words. */
  need: string;
  /** Tonight's, where the game has points for what somebody does. */
  tonight: number | null;
  /** Head to head's own row. */
  versus?: { who: string; you: number; them: number };
  /** Nothing in it can move tonight. */
  quiet?: boolean;
}
const MINE = { fantasy: ["jelly-loblack", "maggie-nestor", "devin-way"], h2h: ["jelly-loblack", "maggie-nestor", "thien-an-nguyen"], few: ["jelly-loblack", "sharonda-cox", "mike-pinsky"] };
export const GUESS = { home: "carter-krull", immunity: "devin-way" };

/** Everybody else in a game, and what they'd scored before tonight. `friends`: with Rose and Dev in them; alone, computers. */
export const rivals = (friends: boolean) => (friends ? ["rose", "dev"] : ["bot-max", "bot-ida"]);
export function gamesOf(calls: Call[], friends: boolean): GameRow[] {
  const [first, second] = rivals(friends);
  const fantasy = team(calls, MINE.fantasy);
  const us = team(calls, MINE.h2h), them = team(calls, ["mike-pinsky", "eric-macksoud", "devin-way"]);
  const few = team(calls, MINE.few);
  const won = calls.find((x) => x.moment === "immunity");
  const gap = (mine: number, others: [string, number][]) => {
    const [who, top] = [...others].sort((a, z) => z[1] - a[1])[0], n = mine - top;
    return n > 0 ? `${n} ahead of ${nameOf(who)}` : n < 0 ? `${-n} behind ${nameOf(who)}` : `Level with ${nameOf(who)}`;
  };
  const league: [string, number][] = [[first, 89 + team(calls, ["mike-pinsky", "eric-macksoud", "sharonda-cox"])], [second, 86 + team(calls, ["sharonda-cox", "carter-krull", "mike-pinsky"])], ["bot-gus", 80], ["bot-lou", 71], ["bot-ivy", 66]];
  const small: [string, number][] = [[second, 64], [first, 58], ["bot-gus", 52], ["bot-lou", 40]];
  const at = (mine: number, others: [string, number][]) => place(mine, others.map((x) => x[1]));
  const line = (who: string[]) => who.map((w) => `${castOf(w).name} ${signed(sum(calls, w))}`).join(" · ");
  const rows: GameRow[] = [
    { id: "fantasy", name: "Fantasy league", place: at(84 + fantasy, league), gap: gap(84 + fantasy, league), faces: MINE.fantasy, need: line(MINE.fantasy), tonight: fantasy },
    { id: "h2h", name: "Head to head", place: null, faces: [], need: "", tonight: null, versus: { who: first, you: us, them } },
    { id: "survival", name: "Survival pool", place: null, faces: ["sharonda-cox"], need: "Sharonda has to stay", tonight: null },
    { id: "home", name: "Who’s going home", place: 3, gap: "2 right so far", faces: [GUESS.home], need: "You guessed Carter", tonight: null },
    { id: "bank", name: "Betting pool", place: 1, gap: "640 left", faces: [GUESS.home], need: "100 on Carter to go", tonight: null },
    { id: "outlast", name: "Outlast", place: 2, faces: MINE.few, need: "All 3 of yours still in", tonight: null },
    { id: "few", name: "Pick a few", place: at(61 + few, small), gap: gap(61 + few, small), faces: MINE.few, need: line(MINE.few), tonight: few },
    { id: "three", name: "Three guesses", place: 4, faces: won ? [GUESS.home] : [GUESS.home, GUESS.immunity], need: won ? (won.who === GUESS.immunity ? "Right on immunity, Carter to go" : "Wrong on immunity, Carter to go") : "You guessed Devin for immunity", tonight: null },
    { id: "bingo", name: "Bingo", place: 1, faces: [], need: "1 square from a line: somebody cries", tonight: null },
    { id: "season", name: "Season guesses", place: 2, faces: [], need: "Nothing tonight", tonight: null, quiet: true },
  ];
  return rows;
}
/** How many you're in front in. */
export const firsts = (rows: GameRow[]) => rows.filter((r) => r.place === 1 || (r.versus && r.versus.you > r.versus.them)).length;
/** What somebody helps you in, the game it would end for you first. Somebody who can't go home tonight is done with in those that only need them to stay. */
const HELPS: Record<string, string[]> = { "jelly-loblack": ["fantasy", "h2h", "few", "outlast", "three"], "sharonda-cox": ["survival", "few", "outlast"], "mike-pinsky": ["few", "outlast"], "maggie-nestor": ["fantasy", "h2h"], "devin-way": ["fantasy"], "thien-an-nguyen": ["h2h"] };
const STAYS = new Set(["survival", "outlast", "three"]);
export function rootFor(calls: Call[]): { who: string; games: number } | null {
  const safe = calls.find((x) => x.moment === "immunity")?.who, gone = calls.find((x) => x.moment === "out")?.who;
  const all = Object.entries(HELPS).filter(([who]) => who !== gone).map(([who, g]) => ({ who, games: who === safe ? g.filter((x) => !STAYS.has(x) && x !== "few").length : g.length }));
  return all.sort((a, b) => b.games - a.games)[0] ?? null;
}
/** What a moment did, a game at a time. */
export const didTo = (x: Call, friends: boolean): { game: string; points: number }[] => {
  const p = momentOf(x.moment).points;
  void friends;
  return (["fantasy", "h2h", "few"] as const).filter((g) => MINE[g].includes(x.who)).map((g) => ({ game: { fantasy: "Fantasy league", h2h: "Head to head", few: "Pick a few" }[g], points: p }));
};

/* ---- What's said ---- */
export type Said =
  | { id: string; t: number; kind: "friend"; who: string; text: string; behind?: string }
  | { id: string; t: number; kind: "reddit"; text: string; up: number; faces?: string[]; best?: true; /** Only with everything on, or folded. */ more?: true }
  | { id: string; t: number; kind: "theirs"; who: string; cast: string; moment: string };
const r = (m: number, s: number, up: number, text: string, more: { faces?: string[]; best?: true } = {}): Said => ({ id: `r${m}-${s}`, t: at(m, s), kind: "reddit", text, up, ...more });
const f = (m: number, s: number, who: string, text: string, behind?: string): Said => ({ id: `f${m}-${s}`, t: at(m, s), kind: "friend", who, text, ...(behind && { behind }) });
const REDDIT: Said[] = [
  r(-9, 0, 64, "Is it eight yet"),
  r(-7, 10, 230, "Nine of them left after tonight. I’m not ready", { best: true }),
  r(-6, 0, 31, "Made the good popcorn"),
  r(-4, 20, 118, "My whole house has to be quiet for an hour now", { best: true }),
  r(-2, 30, 52, "Dog’s fed, phone’s charged"),
  r(-1, 10, 97, "Here we go here we go"),
  r(0, 20, 41, "Everybody ready? I have snacks"),
  r(0, 48, 212, "That opening shot of the beach, wow", { best: true }),
  r(1, 30, 18, "Rain again. Those poor people"),
  r(2, 40, 77, "I could not sleep on bamboo for one night"),
  r(4, 10, 130, "Camp is so quiet this morning. Too quiet", { best: true }),
  r(6, 30, 25, "Is that the same pot from week one?"),
  r(9, 5, 64, "Everybody’s counting votes already"),
  r(12, 20, 90, "She’s walking off by herself. Here we go", { best: true }),
  r(14, 20, 388, "IN THE TREE. It was in the tree the whole time", { best: true }),
  r(14, 50, 45, "Put it in your sock. Everybody puts it in their sock"),
  r(16, 10, 171, "Please don’t tell anybody", { best: true }),
  r(17, 40, 33, "My mother just yelled at the television"),
  r(20, 15, 58, "I’d last four minutes before I told somebody"),
  r(22, 30, 26, "Reward time. I hope it’s food"),
  r(24, 30, 240, "The way he looked at that sandwich", { best: true }),
  r(26, 10, 39, "Now I want a sandwich"),
  r(28, 45, 84, "They’re all sitting a little too close to the fire"),
  r(31, 20, 51, "Oh it’s the balance beam one. I love this one"),
  r(33, 30, 19, "Anybody else standing on one leg right now"),
  r(35, 5, 147, "Nobody has moved in three minutes. This is great", { best: true }),
  r(36, 30, 44, "My legs hurt watching this"),
  r(37, 50, 96, "TWO LEFT"),
  r(38, 25, 402, "Did not even wobble. Not once", { best: true }),
  r(38, 50, 120, "So that’s the plan gone, then"),
  r(39, 30, 61, "The walk back to camp is going to be awkward"),
  r(40, 20, 215, "Every single person just changed their vote", { best: true }),
  r(40, 55, 34, "I need a second to work out who’s safe"),
  r(41, 10, 52, "Somebody is lying and I can’t tell who"),
  r(46, 0, 88, "They’re whispering with the whole camp right there"),
  r(51, 30, 64, "Torches. Here we go"),
  r(54, 20, 137, "Nobody’s looking at anybody", { best: true }),
  r(58, 10, 42, "That was a very long pause"),
  r(61, 30, 301, "My heart is going so fast", { best: true }),
  r(63, 40, 73, "Read them slower, why don’t you"),
  r(65, 20, 256, "What a night. Same time next week", { best: true }),
];
/** The rest of them: there with friends talking, folded, and with everything turned on. */
const MORE: Said[] = ([
  [38, 14, "WOW"], [38, 18, "Called it, ask my sister"], [38, 22, "That was four hours on a log"], [38, 29, "My coffee’s gone cold"], [38, 41, "So happy right now"], [38, 46, "Give everybody a blanket"],
  [39, 2, "Look at the faces on that bench"], [39, 10, "Nobody’s clapping"], [39, 20, "One of them is clapping"], [39, 41, "Who do they go for now"], [39, 52, "This is the good part"],
  [40, 2, "Talking in the water well again"], [40, 9, "Every plan starts at the water well"], [40, 26, "I had this all worked out too"], [40, 34, "Back to my notes"], [40, 44, "Split the vote, go on"], [40, 51, "They won’t split it"],
] as [number, number, string][]).map(([m, s, text], i) => ({ ...r(m, s, 3 + ((i * 7) % 19), text), more: true as const }));
const FRIENDS: Said[] = [
  f(-5, 30, "rose", "I’m in my chair"),
  f(-3, 0, "dev", "give me two minutes"),
  f(0, 30, "dev", "ok phones down. except this one"),
  f(4, 30, "rose", "why is it raining AGAIN"),
  f(12, 40, "dev", "she’s going for a walk, watch"),
  f(14, 30, "dev", "NO WAY"),
  f(14, 40, "rose", "it was RIGHT there"),
  f(19, 20, "rose", "I’d tell everybody by lunch"),
  f(25, 0, "dev", "I’m making a sandwich"),
  f(35, 30, "rose", "I can’t watch this", "4 min behind"),
  f(37, 40, "dev", "one more minute, one more minute"),
  { id: "t38", t: at(38, 10), kind: "theirs", who: "dev", cast: "jelly-loblack", moment: "immunity" },
  f(38, 35, "dev", "not even a wobble!!"),
  f(40, 30, "rose", "don’t tell me, don’t tell me", "4 min behind"),
  f(41, 5, "dev", "so who’s it going to be"),
];
export const saidBy = (t: number, friends: boolean, all = friends): Said[] =>
  [...(all ? MORE : []), ...REDDIT.map((x) => (friends && x.kind === "reddit" && x.id === "r40-20" ? { ...x, faces: ["dev"] } : friends && x.kind === "reddit" && x.id === "r14-20" ? { ...x, faces: ["rose"] } : x)), ...(friends ? FRIENDS : [])].filter((x) => x.t <= t).sort((a, b) => a.t - b.t);

/* ---- What's asked ---- */
export interface Ask { id: string; t: number; until: number; lead: string; ask: string; kind: "pair" | "cast"; answers?: [value: string, label: string][]; said: Record<string, string> }
export const ASKS: Ask[] = [
  { id: "tell", t: at(18, 30), until: at(21), lead: "What would you do?", ask: "You find an idol. Tell anybody?", kind: "pair", answers: [["yes", "One person"], ["no", "Nobody"]], said: { rose: "yes", dev: "no" } },
  { id: "imm", t: at(33), until: at(36), lead: "Your guess", ask: "Who wins immunity?", kind: "cast", said: { rose: "sharonda-cox", dev: "jelly-loblack" } },
];

export const PEOPLE: Record<string, { name: string; colour: string; face: string }> = {
  jo: { name: "Jo", colour: "#5089c9", face: "woman.bob.happy.smile" },
  rose: { name: "Rose", colour: "#e86f9a", face: "freckles.curls.open.grin" },
  dev: { name: "Dev", colour: "#f2804b", face: "man.quiff.glasses.smirk" },
};
export const nameOf = (who: string) => PEOPLE[who]?.name ?? { "bot-max": "Max", "bot-ida": "Ida", "bot-gus": "Gus", "bot-lou": "Lou", "bot-ivy": "Ivy" }[who] ?? who;
