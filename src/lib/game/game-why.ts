import { winOf, type BoardFacts, type CellId, type Spec, type WinWay } from "./game-board";
import { inWords, type LeverWords } from "./game-levers";
import { outWay, type BoardRun } from "./game-taps";

// What each thing in a game's settings does, for the small question mark on whatever's open (docs/design-round/game-board-shape.md; the user, 2026-12-25: "a subtle and very small information or
// question button that opens a longer explanation"). A sentence or two, in plain words, about the choice it's on: by the catalogue's change, its control and the value; by the part, where a
// part's choices are pictures. Never what somebody should choose, and never a control. {part} is the show's own word for an episode.
//
// Each of these is what the engine does, not what it's called: how a game's rules are read out (game-spec/describe.js) is where to check one. Change what a setting does and its words here
// change with it. "*" is any value that has none of its own. Everything a part's sheet can show has some, whatever kind of game it is, and so has every row of Advanced that opens
// (tests/game-board.test.js, tests/game-settings-open.test.js).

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
  asked: "Everybody’s asked the same. Which ones they are is set once it starts.",
  "span.from": "Points count from here on. Whatever happened before doesn’t.",
  "span.to": "The last {part} that counts. Nothing after it scores.",
  "lock.closes": {
    game: "Each of your players can be changed till their own game starts.",
    daily: "Everybody playing that day is set when the day’s first game starts.",
    weekly: "Everybody’s set when the {part}’s first game starts.",
    start: "Once it starts, nobody can change theirs.",
  },
  // ---- the team ----
  "size.each": "How many people are on your team.",
  "size.n": "How many of them score for you each {part}. The rest sit out, and you can switch them before the next one.",
  "size.plays": { start: "You say who plays before each {part}, and only they score.", best: "Your best ones count, worked out for you after each {part}. There’s nothing to set.", all: "Everybody on your team scores. There’s nothing to set." },
  "pool.where": { stillIn: "You can choose anybody who’s still in.", any: "You can choose any player.", props: "You can only choose people of one kind.", teams: "You can only choose players on one team.", positions: "You can only choose players at one position.", group: "You can only choose people in one {group}." },
  "draft.own": { exclusive: "Once somebody’s on your team, nobody else can have them.", shared: "Any number of you can have the same person." },
  "draft.order": {
    snake: "You take turns, one at a time. Whoever picks last in a round goes first in the next.",
    blind: "Everybody picks at once, in secret.",
    draw: "Your team’s dealt to you.",
    auction: "Everybody has the same to spend, and you bid for each person.",
  },
  "draft.budget": "What everybody has to bid with. It’s the same for all of you.",
  "room.timer": { 0: "Nobody’s hurried. Each of you picks when you can.", "*": "How long you have for each pick, once it’s your turn." },
  "cap.total": "Everybody costs something, and your team can’t add up to more than this.",
  "market.left": { cash: "Whatever you don’t spend at the draft, you have to trade with.", lost: "Whatever you don’t spend at the draft is gone.", bids: "Whatever you don’t spend at the draft, you have to bid with later." },
  "spread.of": { group: "Your team’s spread as evenly as it can be, by {group}, as they stand at the draft.", gender: "Your team has men and women, as evenly as it can." },
  "slots.slots": "A place on your team for a pair the show makes. You pick one once they’re made, and it scores what the two of them do.",
  "keepers.each": "How many you can keep from the team you had last season.",
  "keepers.cost": { place: "Each one you keep takes a place on your team.", round: "Each one you keep costs you one of your first picks.", price: "Each one you keep costs what they did." },
  // ---- the pick ----
  "pickmeans.means": { staysIn: "You’re right if they’re still in when the {part}’s over.", scores: "You’re right if they score anything in it.", points: "You get whatever they score in it." },
  "pickmeans.each": "How many people you pick each {part}.",
  "pickmeans.ways": "Only leaving one of these ways makes your pick wrong.",
  "repeat.repeat": { cycle: "You can’t pick the same person again till you’ve picked everybody who’s still in.", never: "You can pick each person once, all season.", any: "You can pick the same person as often as you like." },
  "second.fallback": { void: "You can pick a second person too. They only count when two or more go home.", counts: "You can pick a second person too, and they always count." },
  // ---- somebody of yours is out ----
  out: {
    always: "Somebody on your team goes home, and you pick somebody new.",
    whenShort: "You pick somebody new only once you’ve fewer left than play.",
    windows: "You pick somebody new at set times, not as soon as somebody goes home.",
    refill: "Nobody’s replaced till then. Once it’s here you fill every empty place on your team, and can swap one more.",
    none: "Whoever goes home isn’t replaced. Your team gets smaller.",
  },
  "joined.joined": { replacement: "Whoever comes in for somebody who’s gone counts for more or less than usual.", pickup: "Whoever you add after the draft counts for more or less than usual.", swap: "Whoever you swap in counts for more or less than usual.", draft: "Whoever you drafted counts for more or less than usual." },
  "replacements.first": {
    leastPoints: "If two of you want the same person, whoever’s behind gets them.",
    mostPoints: "If two of you want the same person, whoever’s ahead gets them.",
    rolling: "If two of you want the same person, you take turns going first.",
  },
  "refill.first": {
    leastPoints: "If two of you want the same person, whoever’s behind gets them.",
    mostPoints: "If two of you want the same person, whoever’s ahead gets them.",
    rolling: "If two of you want the same person, you take turns going first.",
  },
  "waivers.swaps": { 0: "Nobody still in can be swapped for somebody else.", "*": "How many of yours who are still in you can swap for somebody else, each time." },
  "waivers.often": { everyEpisode: "You can swap after every {part}.", every: "You can swap after every third {part}." },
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
  "what.by": { moments: "Your people score for what they do in each {part}.", place: "Whoever you have scores a point, and one more each time somebody goes home before them.", reverse: "The sooner whoever you have goes home, the more they score." },
  "stats.preset": {
    standard: "A catch by itself is worth nothing. Yards and touchdowns are what count.",
    half: "Half a point for every catch, on top of the yards.",
    ppr: "A point for every catch, on top of the yards.",
    own: "The numbers you’ve set yourself.",
  },
  "captain.times": "One of the ones you play is your captain each {part}. What they score is multiplied.",
  "times.when": { finale: "Everything in the finale is multiplied.", episode: "Everything in one {part} is multiplied.", from: "From one {part} on, everything’s multiplied.", phase: "Once a new stage of the season starts, everything’s multiplied." },
  "times.x": "What it’s all multiplied by then.",
  "bounty.points": "When one of yours votes out one of somebody else’s, you take this many points off them.",
  "traitors.count": "This many of you are told in secret when the game starts. Nobody else knows who till the secret’s out.",
  "traitors.on": { out: "They score when somebody the rest of you have goes home.", votedOut: "They score when somebody the rest of you have is voted out." },
  "traitors.points": "What they score each time. It’s added once the secret’s out.",
  "toptwist.who": { top: "Whoever scored most picks a twist for everybody’s next {part}, like double points.", bottom: "Whoever scored least picks a twist for everybody’s next {part}, like double points." },
  // ---- the questions ----
  "card.from": { moments: "What it asks comes from what can happen on this show, a few at a time, in turn.", bot: "Our bot chooses what to ask before each {part}, from what could happen in it." },
  "card.each": "How many of these there are each {part}.",
  "host.each": "You take turns to set the questions. This is how many each time.",
  "majority.tie": { none: "If two answers are given as often as each other, neither’s right.", all: "If two answers are given as often as each other, both are right." },
  "beatbot.none": { plays: "If our bot doesn’t guess, the question counts as usual.", void: "If our bot doesn’t guess, the question doesn’t count." },
  "early.per": { episode: "It’s worth less with each {part} that goes by before you answer.", change: "It’s worth less each time you change your mind." },
  "callearly.early": "Your answers are set this many {parts} before the end.",
  "stake.most": "The most you can put on one answer.",
  "stake.odds": { even: "Right, and you win what you put on it. Wrong, and you lose it.", pool: "Whoever’s right shares what the wrong ones put on it." },
  "bank.start": "What everybody starts with.",
  "bank.bonus": { 0: "What you start with is all there is, besides what you win.", "*": "Extra to bet with each {part}. Use it or lose it." },
  "bank.most": { none: "You can bet as much of your own as you have.", "*": "The most of your own you can bet in one {part}." },
  "bank.one": { none: "All of your extra can go on one bet.", "*": "The most of your extra that can go on one bet. More than that comes out of your own." },
  "bank.take": { total: "Everything you have can go on one bet.", "*": "The most that can go on one bet." },
  "bank.split": { true: "You can back two answers to the same question. Each pays less.", false: "You back one answer to each question." },
  "pot.pot": "Everybody who’s right shares this, so the fewer of you, the more you each get.",
  "parlay.times": "Get these right together, and they’re worth this many times more.",
  "ticket.min": "The fewest answers you can put on one ticket. It only pays if they’re all right.",
  "ticket.max": "The most answers you can put on one ticket. It only pays if they’re all right.",
  // ---- who's in ----
  "join.join": { open: "Anybody on your couch can start playing, with no need to ask.", ask: "Somebody who wants to play asks, and you let them in or you don’t.", locked: "Nobody new can join this game." },
  "teams.of": "How many sides you’re split into. Everybody still plays their own game.",
  "teams.made": { draw: "They’re drawn at random when the game starts.", choose: "Each of you picks a side before it starts." },
  "teams.score": { mean: "A side scores the average of its people, so a smaller one isn’t behind.", sum: "A side’s points are all added up, so a bigger one can score more." },
  "share.people": "How many of you have one team between you.",
  "handicap.points": "What whoever’s new gets each {part}, on top of what they score.",
  "handicap.newTo": { couch: "New is somebody who hasn’t played on this couch in an earlier season.", show: "New is somebody who hasn’t played a game on this show before." },
  "bot.n": "How many computer players there are.",
  "bot.level": { easy: "A computer player that gets a lot wrong.", normal: "A computer player that’s about as good as you.", sharp: "A computer player that knows what it’s doing." },
  // ---- how it's won ----
  "matchups.playoffs": { 0: "There’s no final: the most wins at the end is what counts.", "*": "The top of the table play each other at the end." },
  "matchups.odd": { median: "With an odd number of you, somebody has nobody to play. They’re up against the middle score of everybody else’s.", bye: "With an odd number of you, one of you has the {part} off." },
  "weeks.ties": { all: "If you tie for the most, each of you wins it.", split: "If you tie for the most, you share the win.", none: "If you tie for the most, nobody wins it." },
  "knockouts.at": { every: "It happens again and again, till there’s one of you left.", episode: "It happens once, after one {part}.", phase: "It happens when a new stage of the season starts." },
  "knockouts.every": "How many {parts} are added up each time, before the lowest is out.",
  "knockouts.out": { half: "The lower half of you are out each time.", "*": "How many of you are out each time." },
  "race.to": "Once somebody has this many, the game’s over.",
  "standing.lives": "A wrong pick costs you one, and so does no pick. With none left, you’re out.",
  "standing.mulligans": { 0: "Even your first wrong pick costs you.", "*": "This many of your first wrong picks cost you nothing." },
  "standing.buyback": { 0: "Once you’re out, you’re out.", "*": "Once you’re out, you can come back in with one life. This many times." },
  "coop.lives": "They’re for all of you, not one each. Lose the last and you’ve all lost.",
  "coop.saves": { one: "You keep your life if any one of you is right.", most: "You keep your life if more than half of your answers are right.", all: "You keep your life only if everybody who answers is right." },
  "redraft.overall": { points: "Your points in every stage are added up.", wins: "Whoever wins the most stages wins.", places: "You score for where you finish in each stage." },
  "shakeup.ok": { auto: "A new draft starts by itself, and whoever runs the game can call it off.", maker: "Whoever runs the game says when there’s a new draft.", vote: "There’s a new draft if you vote for one." },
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

/** Some words, as this show says them. */
const say = (text: string, w: LeverWords) => inWords(text.replace(/\ban \{part\}/g, /^[aeiou]/i.test(w.part) ? "an {part}" : "a {part}"), w);
/** Head to head, side against side. */
const SIDES = "Each {part} your side’s up against another. Score more than them and you’ve won it. The most wins comes first.";
/** What a control does as it's set (`v`) in this game (`s`); null where there's nothing written of it. */
export function whyOf(key: string, v: unknown, w: LeverWords & { start?: string | null }, s: Spec = {}): string | null {
  const said = WHY[key];
  // (The first out scores most: lasting's the other way about. Nobody's ever gone home from a sport.)
  const at = key === "what.by" && v === "place" && s.score?.reverse ? "reverse" : key === "pool.where" && v === "stillIn" && w.start ? "any" : String(v);
  const text = typeof said === "string" ? said : (said?.[at] ?? said?.["*"] ?? null);
  return text && say(text, w);
}
/** What a part that's more than its controls is, as it stands: its choices that are pictures, or its page's. Its controls each say theirs under them; null: they say it all. */
export function whyPart(id: CellId | "people", o: { spec: Spec; run: BoardRun; facts: BoardFacts; words: LeverWords & { start?: string | null } }): string | null {
  const { spec: s, run, facts, words } = o;
  const of = (key: string, v?: unknown) => whyOf(key, v, words, s);
  switch (id) {
    case "win":
      return say(s.rank?.by === "matchups" && s.rank.teams ? SIDES : WAYS[winOf(s).draw.way], words);
    case "due":
      return facts.sport ? of("lock.closes", s.closes ?? "start") : of("pace", run.pace);
    case "season":
      return of("span.to");
    case "out":
      return facts.sport ? "Swap somebody on your team for somebody nobody has. Everybody’s go through together." : of("out", outWay(s));
    case "asks":
      return s.score?.bank ? "Bet on your answers. Right, and you win what it pays. Wrong, and you lose what you bet." : of("asked");
    case "card":
      return say("A new card each {part}, of things that might happen, with the middle one free. Tick each as it happens: three in a row is a line.", words);
    case "squares":
      return "Take your squares before it starts. Then the rows and the columns each get a number, and the square with the last digit of both scores wins.";
    case "stages":
      return "It’s more than one game. Each is played on its own, and has its own settings.";
    case "points": {
      if (facts.sport) return s.score?.by !== "stats" ? null : Array.isArray(s.score.categories) ? "You’re up against each other in every one of these." : "What everything your players do is worth.";
      const set = facts.points?.set;
      const on = set && of("points", set.startsWith("saved:") ? "saved" : set);
      return on ? `${on} Change them, and every ${words.part} so far is counted again.` : null;
    }
    default:
      return null;
  }
}
