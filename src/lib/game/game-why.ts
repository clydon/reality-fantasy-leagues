import { winOf, type BoardFacts, type CellId, type Spec, type WinWay } from "./game-board";
import { inWords, type LeverWords } from "./game-levers";
import { outWay, type BoardRun } from "./game-taps";

// What each thing in a game's settings does, for the small question mark on whatever's open (docs/design-round/game-board-shape.md; the user, 2026-12-25: "a subtle and very small information or
// question button that opens a longer explanation"). A sentence or two, in plain words, about the choice it's on: by the catalogue's change, its control and the value; by the part, where a
// part's choices are pictures. Never what somebody should choose, and never a control. {part} is the show's own word for an episode.
//
// Each of these is what the engine does, not what it's called: change what a setting does and its words here change with it. Whatever anybody can change today has some
// (tests/game-settings-open.test.js); the rest of the catalogue's come with the settings that let them be reached.

export const WHY: Record<string, string | Record<string, string>> = {
  // ---- how it's run ----
  pace: {
    live: "Each of you has till you watch it, or till the next one airs. Nobody’s cut off for watching late.",
    strict: "One deadline for everybody: when it airs, watched or not.",
    own: "The game waits for each of you. You move on when you’ve watched the next one.",
  },
  byhand: {
    auto: "It shuts by itself, when it usually does.",
    locked: "Shut now, for everybody. You can open it again till its results are in.",
    open: "Anybody can still change theirs for this one, even once it’s aired.",
  },
  hidden: "Nobody sees who you’re playing till it’s due, so nobody can copy you.",
  asked: "Which questions everybody’s asked. They can change till it starts.",
  "span.from": "Points count from here on. Whatever happened before doesn’t.",
  "span.to": "The last {part} that counts. Nothing after it scores.",
  // ---- somebody of yours is out ----
  out: {
    always: "Somebody on your team goes home, and you pick somebody new.",
    whenShort: "You pick somebody new only once you’ve fewer left than play.",
    windows: "You pick somebody new at set times, not as soon as somebody goes home.",
    refill: "Nobody’s replaced till then. After that, every empty place on your team is filled.",
    none: "Whoever goes home isn’t replaced. Your team gets smaller.",
  },
  "waivers.order": {
    rolling: "You take turns. Whoever gets somebody goes to the back of the line.",
    leastPoints: "If two of you want the same player, whoever’s lower in the table gets them.",
    mostPoints: "If two of you want the same player, whoever’s higher in the table gets them.",
  },
  "waivers.hours": "Say who you want by this long before the next games. That’s when they’re handed out.",
  // ---- what scores ----
  points: {
    show: "The numbers we’ve given this show’s moments.",
    nominus: "The same numbers, but nothing takes points away.",
    saved: "Numbers one of you saved, to use again.",
    own: "Numbers of this game’s own.",
  },
  "stats.preset": {
    standard: "A catch by itself is worth nothing. Yards and touchdowns are what count.",
    half: "Half a point for every catch, on top of the yards.",
    ppr: "A point for every catch, on top of the yards.",
    own: "The numbers you’ve set yourself.",
  },
  "captain.times": "Pick one of your team each {part}. What they score is multiplied.",
  // ---- the team ----
  "size.n": "How many of them score for you each {part}. The rest sit out, and you can switch them before the next one.",
  "size.each": "How many people are on your team.",
  "draft.own": { exclusive: "Once somebody’s on your team, nobody else can have them.", shared: "Any number of you can have the same person." },
  "draft.order": {
    snake: "You take turns, one at a time. Whoever picks last in a round goes first in the next.",
    blind: "Everybody picks at once, in secret.",
    draw: "Your team’s dealt to you.",
    auction: "Everybody has the same to spend, and you bid for each person.",
  },
  // ---- who's in ----
  "join.join": { open: "Anybody on your couch can start playing, with no need to ask.", ask: "Somebody who wants to play asks, and you let them in or you don’t.", locked: "Nobody new can join this game." },
  // ---- how it's won ----
  "matchups.playoffs": "The top of the table play each other at the end.",
  "matchups.odd": { median: "With an odd number of you, somebody has nobody to play. They’re up against the middle score of everybody else’s.", bye: "With an odd number of you, one of you has the {part} off." },
  "standing.lives": "How many times you can be wrong before you’re out.",
  "traitors.count": "This many of you are told in secret. The rest try to work out who.",
  "lock.closes": {
    game: "Each of your players can be changed till their own game starts.",
    daily: "Everybody playing that day is set when the day’s first game starts.",
    weekly: "Everybody’s set when the {part}’s first game starts.",
    start: "Once it starts, nobody can change theirs.",
  },
};
/** Each way a game's won. */
export const WAYS: Record<WinWay, string> = {
  points: "Whoever has the most points at the end wins.",
  chips: "Whoever has the most chips at the end wins.",
  lines: "Whoever finishes the most lines wins.",
  stages: "Whoever wins the most of its stages wins.",
  places: "Where you finish in each stage counts, and the best places win.",
  race: "The first to get there wins, and that’s the end of it.",
  cut: "Every so often, whoever scored least is out.",
  matchups: "Each {part} you’re up against one of the others. Score more than them and you’ve won it. The most wins comes first.",
  weeks: "Whoever scores most in an {part} wins it. Win the most of them.",
  streak: "Whoever’s right the most times in a row wins.",
  standing: "Be wrong once too often and you’re out. The last one in wins.",
  coop: "You’re all on the same side, against the show.",
  worth: "Whoever’s team is worth the most at the end wins.",
  teams: "You play as sides, and a side’s points are put together.",
  categories: "Each stat is a contest of its own. Win the most of them.",
  roto: "You’re placed in every stat, and your places are added up.",
};

/** What a control does as it's set (`v`); null where there's nothing written of it. */
export function whyOf(key: string, v: unknown, w: LeverWords): string | null {
  const said = WHY[key];
  const text = typeof said === "string" ? said : (said?.[String(v)] ?? null);
  return text && inWords(text.replace(/\ban \{part\}/g, /^[aeiou]/i.test(w.part) ? "an {part}" : "a {part}"), w);
}
/** What a part's own choices do, as it stands: the ones that are pictures, or its page's. Its controls each say theirs under them. */
export function whyPart(id: CellId | "people", o: { spec: Spec; run: BoardRun; facts: BoardFacts; words: LeverWords }): string | null {
  const { spec: s, run, facts, words } = o;
  const say = (key: string, v?: unknown) => whyOf(key, v, words);
  switch (id) {
    case "win":
      return inWords(WAYS[winOf(s).draw.way].replace(/\ban \{part\}/g, /^[aeiou]/i.test(words.part) ? "an {part}" : "a {part}"), words);
    case "due":
      return facts.sport ? null : say("pace", run.pace);
    case "season":
      return say("span.to");
    case "out":
      return facts.sport ? "Swap somebody on your team for somebody nobody has. Everybody’s go through together." : say("out", outWay(s));
    case "asks":
      return s.score?.bank ? null : say("asked");
    case "points": {
      const set = facts.points?.set;
      const on = set && say("points", set.startsWith("saved:") ? "saved" : set);
      return on ? `${on} Change them, and every ${words.part} so far is counted again.` : null;
    }
    default:
      return null;
  }
}
