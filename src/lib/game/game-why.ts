import { holdsPaid, winOf, type BoardFacts, type CellId, type Spec, type WinWay } from "./game-board";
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
  "size.late": { half: "Never more than half of who’s left play, so with five left two of yours do, and with three left one does. Whoever you’d put first stays in.", same: "As many of yours play as ever, right to the end. With very few left, everybody’s playing the same people." },
  "size.places": "How many of each play. Whoever’s left over is on your bench, and scores nothing till you play them.",
  "ir.n": "Places beside your team for whoever’s hurt. They don’t take up a place on it, and they don’t score.",
  "ir.takes": "Only somebody their own team lists as one of these can go there.",
  "ir.healthy": { blocks: "Once they’re fit again, you can’t add anybody till they’re back on your team or gone from it.", stays: "They can stay there once they’re fit again, for as long as you like." },
  "pool.who": "Only these can be picked. Nobody else is offered.",
  "pool.positions": "Only players at these positions can be picked.",
  "pool.needs": "Every team has to have at least this many of each, for as long as there’s somebody left who fits.",
  "pool.where": { stillIn: "You can choose anybody who’s still in.", any: "You can choose any player.", props: "You can only choose people of one kind.", teams: "You can only choose players on one team.", positions: "You can only choose players at one position.", group: "You can only choose people in one {group}." },
  "draft.own": { exclusive: "Once somebody’s on your team, nobody else can have them.", shared: "Any number of you can have the same person." },
  "draft.order": {
    snake: "You take turns, one at a time. Whoever picks last in a round goes first in the next.",
    blind: "Everybody picks at once, in secret.",
    draw: "Your team’s dealt to you.",
    auction: "Everybody has the same to spend, and you bid for each person.",
  },
  "draft.budget": "What everybody has to bid with. It’s the same for all of you.",
  "draft.floor": "The least you can bid for anybody. You’re kept back that much for each place still empty.",
  "draft.short": { fill: "If your bids don’t win you a whole team, the rest is filled from whoever’s left, at the lowest bid.", short: "If your bids don’t win you a whole team, you play with fewer." },
  "room.at": "The draft opens by itself then. You can still start it sooner.",
  "room.opens": { any: "The draft can open any time before the game starts.", start: "The draft opens once it’s known when the game starts." },
  "room.away": { wait: "If it’s somebody’s turn and they’re away, everybody waits for them.", queue: "If it’s somebody’s turn and they’re away, the first one left on their own list is picked for them." },
  "room.timer": { 0: "Nobody’s hurried. Each of you picks when you can.", "*": "How long you have for each pick, once it’s your turn." },
  "cap.total": { paid: "What you have for your people. What you pay for somebody comes back when you change them or they go home, and money is never points.", "*": "Everybody costs something, and your team can’t add up to more than this." },
  "cap.changes": { 0: "Nobody’s changed: somebody new only comes in for one who goes home.", any: "After each {part} you can change any of them, and never have to. Somebody new for one who goes home is besides.", "*": "After each {part} you can change this many, and never have to. Somebody new for one who goes home is besides." },
  "cap.floor": "What the one who’s scored least costs. Everybody else costs more, by how they’re doing.",
  "cap.ceiling": "What the one who’s scored most costs. Everybody else costs less, by how they’re doing.",
  "cap.gone": { zero: "Somebody who’s out doesn’t count against what you have to spend.", last: "Somebody who’s out still counts for what they cost when they went." },
  "market.floor": "What the one who’s scored least costs. Everybody else costs more, by how they’re doing.",
  "market.ceiling": "What the one who’s scored most costs. Everybody else costs less, by how they’re doing.",
  "market.fee": "What each trade costs you, on top of the price.",
  "market.left": { cash: "Whatever you don’t spend at the draft, you have to trade with.", lost: "Whatever you don’t spend at the draft is gone.", bids: "Whatever you don’t spend at the draft, you have to bid with later." },
  "spread.of": { group: "Your team’s spread as evenly as it can be, by {group}, as they stand at the draft.", gender: "Your team has men and women, as evenly as it can." },
  "slots.slots": "A place on your team for a pair the show makes. You pick one once they’re made, and it scores what the two of them do.",
  "slots.swap": { true: "You can change it before any {part}.", false: "It’s yours for as long as the show keeps them together. You can’t change it." },
  "slots.own": { shared: "Any number of you can have the same {slot}.", exclusive: "Once one of you has a {slot}, nobody else can, while there are enough to go round." },
  "slots.fallback": { void: "When nobody can be sure who’s with whom, that {part} doesn’t count for it.", "carry-on": "When nobody can be sure who’s with whom, it goes by the people you picked.", "next-stage": "When nobody can be sure who’s with whom, you pick again as if the show had changed them." },
  "slots.points": { mean: "It scores the average of the people in it, like one more of yours.", sum: "Everything the people in it score is added up." },
  "keepers.fallback": { best: "If you don’t say who you’re keeping, it’s your best from last season.", none: "If you don’t say who you’re keeping, you keep nobody." },
  "keepers.each": "How many you can keep from the team you had last season.",
  "keepers.cost": { place: "Each one you keep takes a place on your team.", round: "Each one you keep costs you one of your first picks.", price: "Each one you keep costs what they did." },
  // ---- the pick ----
  "pickmeans.means": { staysIn: "You’re right if they’re still in when the {part}’s over.", scores: "You’re right if they score anything in it.", points: "You get whatever they score in it." },
  "pickmeans.each": "How many people you pick each {part}.",
  "pickmeans.ways": "Only leaving one of these ways makes your pick wrong.",
  "pickmeans.worth": "What each right pick is worth.",
  "repeat.fallback": { miss: "Once there’s nobody left you can pick, it counts as a miss.", skip: "Once there’s nobody left you can pick, you sit that one out." },
  "repeat.repeat": { cycle: "You can’t pick the same person again till you’ve picked everybody who’s still in.", never: "You can pick each person once, all season.", any: "You can pick the same person as often as you like." },
  "forgot.forgot": { guess: "We guess for whoever hasn’t picked once the {part} starts. It says it was our guess.", none: "Whoever hasn’t picked by the time the {part} starts gets nothing for it." },
  "second.fallback": { void: "You can pick a second person too. They only count when two or more go home.", counts: "You can pick a second person too, and they always count." },
  // ---- somebody of yours is out ----
  out: {
    always: "Somebody on your team goes home, and you pick somebody new.",
    whenShort: "You pick somebody new only once you’ve fewer left than play.",
    windows: "You pick somebody new at set times, not as soon as somebody goes home.",
    refill: "Nobody’s replaced till then. Once it’s here you fill every empty place on your team, and can swap one more.",
    none: "Whoever goes home isn’t replaced. Your team gets smaller.",
  },
  "replacements.own": { exclusive: "Whoever comes in has to be somebody nobody else has.", shared: "Anybody still in can come in, whoever else has them." },
  "joined.times": "Whatever they score for you is multiplied by this.",
  "joined.per": { team: "The first one your team brings in counts for that much, whichever place it’s for.", slot: "Each place on your team is counted by itself." },
  "joined.then": { repeat: "Every one after that counts for the same.", ratio: "Each one after that counts for half of the one before." },
  "joined.joined": { replacement: "Whoever comes in for somebody who’s gone counts for more or less than usual.", pickup: "Whoever you add after the draft counts for more or less than usual.", swap: "Whoever you swap in counts for more or less than usual.", draft: "Whoever you drafted counts for more or less than usual." },
  "replacements.short": { 0: "Somebody new comes in once nobody on your team is still in.", "*": "Somebody new comes in once you’ve only this many still in." },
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
  "waivers.swaps": { 0: "Nobody still in can be swapped for somebody else.", "*": "How many of yours you can swap for somebody else, each time." },
  "waivers.often": { everyEpisode: "You can swap after every {part}.", every: "You can swap once every {n} {parts}.", manual: "Nobody can swap till whoever runs it opens it up." },
  "waivers.every": "How many {parts} there are from one time you can swap to the next.",
  "waivers.swap": { exclusive: "Whoever you bring in has to be somebody nobody else has.", shared: "You can bring in anybody, whoever else has them." },
  "waivers.daily": { false: "Everybody that’s been asked for is handed out together, once before the {part}’s games.", true: "Everybody that’s been asked for is handed out in the morning, every day there’s a game." },
  "waivers.after": { true: "Once they’ve been handed out, whoever’s left goes to whoever asks first.", false: "Once they’ve been handed out, nobody else can come in till the next time." },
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
  "columns.of": "Each of these is a contest of its own. Lead more of them than whoever you’re up against.",
  "stats.preset": {
    standard: "A catch by itself is worth nothing. Yards and touchdowns are what count.",
    half: "Half a point for every catch, on top of the yards.",
    ppr: "A point for every catch, on top of the yards.",
    own: "The numbers you’ve set yourself.",
  },
  "captain.times": "Your captain is the first one you picked, until you choose somebody else. What they score is multiplied.",
  "captain.rest": { true: "Whoever was your captain last {part} can’t be your captain in the next one.", false: "You can have the same captain all the way through." },
  "only.hits": { every: "Each thing counts every time it happens.", pick: "Each thing counts once for each of your people.", objective: "Each thing counts once for you, whoever does it." },
  "times.on": "Whatever anybody scores in the ones you tap is multiplied.",
  "times.when": { finale: "Everything in the finale is multiplied.", episode: "Everything in one {part} is multiplied.", from: "From one {part} on, everything’s multiplied.", phase: "Once a new stage of the season starts, everything’s multiplied." },
  "times.x": "What it’s all multiplied by then.",
  "bounty.points": "When one of yours votes out one of somebody else’s, you take this many points off them.",
  "traitors.count": "This many of you are told in secret when the game starts. Nobody else knows who till the secret’s out.",
  "traitors.on": { out: "They score when somebody the rest of you have goes home.", votedOut: "They score when somebody the rest of you have is voted out." },
  "traitors.points": "What they score each time. It’s added once the secret’s out.",
  "traitors.reveal": "Till then nobody knows who they were. After it, everybody does, and their points are added.",
  "traitors.mates": { true: "Each of them knows who the others are.", false: "Each of them only knows about themselves." },
  "traitors.name": "What this game calls them.",
  "toptwist.of": "Whoever picks chooses one of these. It counts for everybody, for that {part}.",
  "toptwist.fallback": { none: "If they don’t choose in time, there’s no twist.", "*": "If they don’t choose in time, it’s this one." },
  "toptwist.by": { episode: "It goes by what each of you scored in that {part}.", total: "It goes by where each of you stands in the whole season." },
  "toptwist.tie": { total: "If two of you tie, it goes by the whole season. Still level, and nobody picks.", none: "If two of you tie, nobody picks." },
  "toptwist.closes": { 0: "They have till the next one airs.", "*": "They have to choose this many hours before the next one airs." },
  "toptwist.who": { top: "Whoever scored most picks a twist for everybody’s next {part}, like double points.", bottom: "Whoever scored least picks a twist for everybody’s next {part}, like double points." },
  // ---- the questions ----
  "card.from": { moments: "What it asks comes from what can happen on this show, a few at a time, in turn.", bot: "Our bot chooses what to ask before each {part}, from what could happen in it." },
  "card.each": "How many of these there are each {part}.",
  "card.of": "They’re only ever chosen from these.",
  "only.of": "Only the ones that are ticked score anything.",
  "card.fallback": { spec: "If our bot hasn’t chosen in time, the next few on its list are asked.", void: "If our bot hasn’t chosen in time, nothing’s asked for that {part}." },
  "host.closes": "Whoever’s asking has to have them ready this many hours before it airs.",
  "host.hostAnswers": { true: "Whoever asks them answers them too.", false: "Whoever asks them sits them out." },
  "host.each": "You take turns to set the questions. This is how many each time.",
  "majority.tie": { none: "If two answers are given as often as each other, neither’s right.", all: "If two answers are given as often as each other, both are right." },
  "beatbot.none": { plays: "If our bot doesn’t guess, the question counts as usual.", void: "If our bot doesn’t guess, the question doesn’t count." },
  "early.per": { episode: "It’s worth less with each {part} that goes by before you answer.", change: "It’s worth less each time you change your mind." },
  "callearly.early": "Your answers are set this many {parts} before the end.",
  "stake.most": "The most you can put on one answer.",
  "stake.odds": { even: "Right, and you win what you put on it. Wrong, and you lose it.", pool: "Whoever’s right shares what the wrong ones put on it.", likely: "The harder it is to be right, the more you get back. The page says how much before you bet." },
  "bank.start": "What everybody starts with.",
  "bank.bonus": { 0: "What you start with is all there is, besides what you win.", "*": "Extra to bet with each {part}. Use it or lose it." },
  "bank.most": { none: "You can bet as much of your own as you have.", "*": "The most of your own you can bet in one {part}." },
  "bank.one": { none: "All of your extra can go on one bet.", "*": "The most of your extra that can go on one bet. More than that comes out of your own." },
  "bank.take": { total: "Everything you have can go on one bet.", "*": "The most that can go on one bet." },
  "bank.split": { true: "You can back two answers to the same question. Each pays less.", false: "You back one answer to each question." },
  "bank.out": { false: "With nothing left you can still play, on whatever extra you’re given.", true: "With nothing left, you’re out." },
  "squares.grid": { 10: "A hundred squares. Each row and each column gets one number.", 5: "Twenty-five squares. Each row and each column gets two numbers.", "*": "Each row and each column gets its numbers once everybody’s in." },
  "squares.take": { pick: "Take whichever you like before it starts, first come, first served.", deal: "They’re dealt out before it starts, the same number each." },
  "squares.pays": "What the winning square is worth each time.",
  "squares.empty": { void: "If nobody has the winning square, nobody gets it.", next: "If nobody has the winning square, what it’s worth goes on to the next one." },
  "squares.unread": { final: "If a score’s never known, like a game that’s called off early, that one goes by the final score.", void: "If a score’s never known, like a game that’s called off early, that one pays nobody." },
  "lines.worth": "What each line of three is worth.",
  "question.over": "How many {parts} each of these is about.",
  "question.way": { right: "A point for each one right, whoever it was.", long: "A right one pays 1 to 10: the less likely it was, the more." },
  "question.each": { person: "It’s asked about each one who’s still in.", game: "It’s asked about each game." },
  "question.from": { cast: "You can name anybody who’s still in.", team: "You can only name somebody on your own team." },
  "question.opens": { 0: "You can answer from the day the game starts.", "*": "You can’t answer till there are this many left, the last one among them." },
  "question.rollover": { true: "If nobody’s right, what it’s worth goes on to the next one.", false: "If nobody’s right, nobody gets anything." },
  "question.share": { none: "Everybody who’s right gets all of it.", split: "Everybody who’s right shares it, so the fewer of you, the more you each get.", only: "It only pays if nobody else gave the same answer." },
  "question.shrink": { none: "It’s worth the same whenever you answer.", episode: "It’s worth less for each {part} that goes by before you answer.", change: "It’s worth less each time you change your mind." },
  "question.less": "How much less it’s worth, each time.",
  "question.odds": { pool: "Whoever’s right shares what the wrong ones put on it.", likely: "The harder it is to be right, the more you get back. The page says how much before you bet.", "*": "Right, and you get back what you put on it, times this. Wrong, and you lose it." },
  "question.within": { 0: "You have to have it exactly.", "*": "You’re right if you’re no further off than this." },
  "question.rounds": { double: "Each round’s worth twice the one before.", same: "Every round’s worth the same." },
  "question.counts": "Whatever the people you pick get of it adds up, and that’s your score.",
  "question.catch": { standard: "A catch by itself is worth nothing.", half: "Each catch is worth half a point.", ppr: "Each catch is worth a point.", own: "A catch is worth what you’ve put it at." },
  "question.fallback": { void: "When nobody can be sure who’s in what, that {part} doesn’t count.", "carry-on": "When nobody can be sure who’s in what, it goes by the people themselves.", "next-stage": "When nobody can be sure who’s in what, it goes by the show’s next stage." },
  "pot.pot": "Everybody who’s right shares this, so the fewer of you, the more you each get.",
  "parlay.times": "Get these right together, and they’re worth this many times more.",
  "ticket.min": "The fewest answers you can put on one ticket. It only pays if they’re all right.",
  "ticket.max": "The most answers you can put on one ticket. It only pays if they’re all right.",
  // ---- who's in ----
  "join.join": { open: "Anybody on your couch can start playing, with no need to ask.", ask: "Somebody who wants to play asks, and you let them in or you don’t.", locked: "Nobody new can join this game." },
  "teams.of": "How many sides you’re split into. Everybody still plays their own game.",
  "teams.names": "What each side’s called. Leave it, and they’re named for you.",
  "teams.unplaced": { smallest: "Somebody who joins later goes to whichever side has fewest.", none: "Somebody who joins later plays on their own." },
  "teams.made": { draw: "They’re drawn at random when the game starts.", choose: "Each of you picks a side before it starts." },
  "teams.score": { mean: "A side scores the average of its people, so a smaller one isn’t behind.", sum: "A side’s points are all added up, so a bigger one can score more." },
  "share.people": "How many of you have one team between you.",
  "handicap.points": "What whoever’s new gets each {part}, on top of what they score.",
  "handicap.newTo": { couch: "New is somebody who hasn’t played on this couch in an earlier season.", show: "New is somebody who hasn’t played a game on this show before." },
  "bot.n": "How many bots there are.",
  "bot.level": { easy: "A bot that gets a lot wrong.", normal: "A bot that’s about as good as you.", sharp: "A bot that knows what it’s doing." },
  // ---- how it's won ----
  "matchups.playoffs": { 0: "There’s no final: the most wins at the end is what counts.", "*": "The top of the table play each other at the end." },
  "matchups.from": "The top of the table play each other from here, a round each {part}. Once they’re done, so’s the game.",
  "matchups.quiet": { skip: "When nobody scores, that {part} counts for nobody.", tie: "When nobody scores, that {part} is a tie for everybody." },
  "matchups.tie": { season: "Level on a {part}’s points, the win goes to whoever has more points this season.", half: "Level on a {part}’s points, you get half a win each." },
  "matchups.odd": { median: "With an odd number of you, somebody has nobody to play. They’re up against the middle score of everybody else’s.", bye: "With an odd number of you, one of you has the {part} off." },
  "weeks.ties": { all: "If you tie for the most, each of you wins it.", split: "If you tie for the most, you share the win.", none: "If you tie for the most, nobody wins it." },
  "knockouts.tie": { keep: "If two of you tie for the lowest, you both stay.", all: "If two of you tie for the lowest, you’re both out." },
  "knockouts.quiet": { cut: "The lowest of you is out whether or not anybody goes home.", skip: "When nobody goes home, none of you is out either." },
  "knockouts.oneLeft": { ends: "Once there’s one of you left, it’s over.", plays: "Once there’s one of you left, they play on to the end." },
  "knockouts.at": { every: "It happens again and again, till there’s one of you left.", episode: "It happens once, after one {part}.", phase: "It happens when a new stage of the season starts." },
  "knockouts.every": "How many {parts} are added up each time, before the lowest is out.",
  "knockouts.out": { half: "The lower half of you are out each time.", "*": "How many of you are out each time." },
  "race.to": "Once somebody has this many, the game’s over.",
  "standing.lives": "A wrong pick costs you one, and so does no pick. With none left, you’re out.",
  "standing.mulligans": { 0: "Even your first wrong pick costs you.", "*": "This many of your first wrong picks cost you nothing." },
  "standing.buyback": { 0: "Once you’re out, you’re out.", "*": "Once you’re out, you can come back in with one life. This many times." },
  "standing.before": "Till then you can come back in. After it, out is out.",
  "standing.on": "Get one of these wrong and it costs you a life. The rest are only worth points.",
  "standing.cost": "What coming back in takes off your points.",
  "standing.allOut": { points: "If everybody who’s left goes out at once, the most points wins.", share: "If everybody who’s left goes out at once, they share the win.", back: "If everybody who’s left goes out at once, they’re all back in." },
  "coop.lives": "They’re for all of you, not one each. Lose the last and you’ve all lost.",
  "coop.saves": { one: "You keep your life if any one of you is right.", third: "You keep your life if a third of you are right: one of three, two of six, four of twelve.", most: "You keep your life if more than half of your answers are right.", all: "You keep your life only if everybody who answers is right." },
  "redraft.overall": { points: "Your points in every stage are added up.", wins: "Whoever wins the most stages wins.", places: "You score for where you finish in each stage." },
  "overall.by": { points: "Your points in every stage are added up.", wins: "Whoever wins the most stages wins.", places: "You score for where you finish in each stage." },
  "overall.places": "What you get for finishing first in a stage, second, and so on.",
  "shakeup.kinds": "When the show does one of these, everybody drafts again.",
  "shakeup.unanswered": { start: "If nobody answers, there’s a new draft.", "carry-on": "If nobody answers, the game goes on as it is." },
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
export function whyOf(key: string, v: unknown, w: LeverWords, s: Spec = {}): string | null {
  const said = WHY[key];
  // (The first out scores most: lasting's the other way about. Nobody's ever gone home from a sport.)
  const at = key === "cap.total" && holdsPaid(s) ? "paid" : key === "what.by" && v === "place" && s.score?.reverse ? "reverse" : key === "pool.where" && v === "stillIn" && w.start ? "any" : String(v);
  const text = typeof said === "string" ? said : (said?.[at] ?? said?.["*"] ?? null);
  return text && say(text.replace("{n}", String(s.extras?.waivers?.windows?.every ?? 3)), w);
}
/** What a part that's more than its controls is, as it stands: its choices that are pictures, or its page's. Its controls each say theirs under them; null: they say it all. */
export function whyPart(id: CellId | "people", o: { spec: Spec; run: BoardRun; facts: BoardFacts; words: LeverWords }): string | null {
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
      return facts.sport ? "Swap somebody on your team for somebody nobody has. Everybody’s go through together." : holdsPaid(s) ? null : of("out", outWay(s));
    case "own":
      // (Where it can't be anybody's alone, there's no control of it to say so.)
      return holdsPaid(s) ? of("draft.own", "shared") : null;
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
