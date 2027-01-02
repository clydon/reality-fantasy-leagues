import type * as Catalogue from "./start-gallery/index.js";
import type { Control, PageFacts } from "./start-gallery/index.js";
import { holdsPaid, winOf, type Cell, type CellId, type Draw, type Spec } from "./game-board";
import { isOpen, type BoardRun, type Open } from "./game-taps";
import { timesSay } from "./scoring-words";
import { startOf } from "./spans";

// What changes a part of a game's block (game-board.ts), in words: which of the catalogue's changes each part opens, and the short name of every control and every choice in it
// (docs/design-round/game-board-shape.md). The catalogue (start-gallery) says what can be set and to what; this only says it in three words at most, in the show's own words for an
// episode and a tribe. A control with no name here, or that no part opens, fails tests/game-board.test.js.
//
// It names the catalogue's types and never loads it: the page is there before the catalogue is, and whoever draws a sheet hands it in (`C`).

type C = typeof Catalogue;

/** The show's own words, where a name has one in it. */
export interface LeverWords {
  /** "episode", "week". */
  part: string;
  parts: string;
  /** "tribe". */
  group?: string | null;
  /** What a group's place on a team holds: "pair" (game-board.ts slotSays). */
  slot?: string | null;
  /** A sport's start ("kickoff"). */
  start?: string | null;
  /** What the season ends on ("finale"), and its stages as they're said ("the merge"), by id. */
  end?: string | null;
  phases?: Record<string, string>;
}
const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);
/** `{part}`, `{Parts}`, `{group}`, `{slot}` in a name, as this show says them. */
export const inWords = (t: string, w: LeverWords): string =>
  t.replace(/\{(\w+)\}/g, (_, k: string) => {
    const said = { part: w.part, parts: w.parts, group: (w.group ?? "group").toLowerCase(), slot: w.slot ?? "pair" }[k.toLowerCase()] ?? k;
    return /^[A-Z]/.test(k) ? cap(said) : said;
  });

/** Every control there is and every choice in it, by change, control and value. */
export const SAY: Record<string, [string, Record<string, string>?]> = {
  "teams.of": ["Teams"], "teams.made": ["Made by", { draw: "Drawn", choose: "You choose" }], "teams.score": ["Their points", { mean: "Average", sum: "Added up" }], "teams.unplaced": ["Nobody’s team", { smallest: "Smallest team", none: "Plays alone" }], "teams.names": ["Names"],
  "share.people": ["On one team"], "bot.n": ["Bots"], "bot.level": ["How good", { easy: "Easy", normal: "Normal", sharp: "Sharp" }], "handicap.points": ["Each {part}"], "handicap.newTo": ["New to", { couch: "This couch", show: "This show" }],
  "matchups.playoffs": ["Finale", { 0: "None", 2: "Top 2", 4: "Top 4", 6: "Top 6", 8: "Top 8" }], "matchups.from": ["Playoffs start", { null: "At the end" }], "matchups.odd": ["Odd one out", { median: "Middle score", bye: "{Part} off" }], "matchups.quiet": ["Nobody scores", { skip: "Doesn’t count", tie: "All tie" }], "matchups.tie": ["A tie", { season: "More this season", half: "Half a win" }], "weeks.ties": ["A tie", { all: "All win it", split: "Shared", none: "Nobody" }],
  "knockouts.at": ["When", { every: "Every few", episode: "One {part}", phase: "New stage" }], "knockouts.every": ["Every"], "knockouts.out": ["How many go", { half: "Half" }], "knockouts.tie": ["A tie", { keep: "Both stay", all: "Both go" }], "knockouts.quiet": ["Quiet night", { cut: "Cut anyway", skip: "Skip it" }], "knockouts.oneLeft": ["One left", { ends: "It ends", plays: "Plays on" }],
  "question.words": ["It asks"], "question.way": ["How it’s won", { right: "Most right wins", long: "Long shots pay more" }], "question.answer": ["Answered with", { yesNo: "Yes or no", person: "Somebody" }], "question.asked": ["Asked", { each: "Each {part}", once: "Once", every: "Every few", phase: "Each stage" }], "question.closes": ["Open till", { start: "It starts", finale: "The finale" }], "question.points": ["Worth"], "question.pick": ["Name how many"], "question.from": ["From", { cast: "Everyone in", team: "Your team" }], "question.each": ["About", { person: "Each one in", game: "Each game" }], "question.fallback": ["Not sure who", { void: "Doesn’t count", "carry-on": "Follow them", "next-stage": "Next stage" }],
  "question.counts": ["What counts", { own: "Your own" }], "question.catch": ["Scoring", { standard: "Standard", half: "Half PPR", ppr: "PPR", own: "Your own" }],
  "question.over": ["{Parts} it covers"], "question.moment": ["Counting"], "question.stat": ["Which stat"], "question.about": ["Whose", { all: "Everyone’s", votedOut: "Next one out", each: "Each one’s" }], "question.ways": ["Which way out"], "question.line": ["The line"],
  "question.opens": ["Opens", { 0: "From the start" }], "question.rollover": ["Carries over"], "question.share": ["Both right", { none: "Both get it", split: "Share it", only: "Neither does" }], "question.shrink": ["Worth less", { none: "Never", episode: "Each {part}", change: "Each change" }], "question.less": ["By how much"],
  "question.odds": ["It pays", { pool: "The wrong ones’", likely: "By how likely" }], "question.within": ["Close enough", { 0: "Exactly right" }], "question.rounds": ["Later rounds", { double: "Worth double", same: "The same" }],
  "forgot.forgot": ["Somebody forgets", { guess: "We guess", none: "They miss it" }], "race.to": ["First to"], "standing.lives": ["Lives"], "standing.mulligans": ["Free misses"], "standing.buyback": ["Ways back in"], "standing.before": ["Back in till", { null: "The end" }], "standing.on": ["Lives ride on"], "standing.cost": ["It costs"], "standing.allOut": ["All out together", { points: "By points", share: "Share it", back: "All back in" }],
  "coop.lives": ["Lives, shared"], "coop.saves": ["Safe when", { one: "One’s right", third: "A third are", most: "Most are right", all: "All are right" }], "stake.most": ["Most on one"], "stake.odds": ["It pays", { even: "Double", pool: "The wrong ones’", likely: "By how likely" }],
  "bank.start": ["To start"], "bank.bonus": ["Each {part}", { 0: "None" }], "bank.most": ["Most a night", { none: "Any" }], "bank.one": ["Most free ones", { none: "Any" }], "bank.take": ["Most on one", { total: "Any" }], "bank.split": ["Split a bet", { true: "On", false: "Off" }], "bank.out": ["At zero", { false: "Keep playing", true: "You’re out" }],
  "pot.pot": ["The pot"], "parlay.times": ["It pays"], "ticket.min": ["At least"], "ticket.max": ["At most"],
  "size.each": ["On your team"], "size.plays": ["Who scores", { start: "You choose", best: "Your best", all: "Everyone" }], "size.n": ["Play"], "size.places": ["Lineup"], "size.late": ["With few left", { half: "Fewer play", same: "As many play" }], "ir.n": ["Injured list", { 0: "None" }], "ir.takes": ["Who it takes"], "ir.healthy": ["Healthy again", { blocks: "Bring back first", stays: "Can stay" }],
  "draft.own": ["Whose they are", { shared: "Anyone’s", exclusive: "Yours alone" }], "draft.order": ["The draft", { snake: "Take turns", blind: "In secret", draw: "From a hat", auction: "Bids" }], "draft.budget": ["To bid"], "draft.floor": ["Lowest bid"], "draft.short": ["Not enough bids", { fill: "Fill it", short: "Left short" }],
  "cap.total": ["To spend"], "cap.changes": ["Changes each {part}", { 0: "None", any: "Any of them" }], "cap.floor": ["Cheapest"], "cap.ceiling": ["Most expensive"], "market.floor": ["Cheapest"], "market.ceiling": ["Most expensive"], "cap.gone": ["Somebody out", { zero: "Costs nothing", last: "Still costs" }], "market.left": ["Left over", { cash: "Keep it", lost: "It’s gone", bids: "For bids" }], "market.fee": ["A trade costs"], "spread.of": ["One from each", { group: "{Group}", gender: "Men, women" }],
  "slots.slots": ["{Slot}s"], "slots.swap": ["Change your {slot}"], "slots.own": ["Whose they are", { shared: "Anyone’s", exclusive: "Yours alone" }], "slots.fallback": ["Not sure who", { void: "Doesn’t count", "carry-on": "Follow them", "next-stage": "Next stage" }], "slots.points": ["Their points", { mean: "Average", sum: "Added up" }],
  "keepers.each": ["Keep"], "keepers.cost": ["It costs", { place: "A place", round: "Early pick", price: "Their price" }], "keepers.fallback": ["Nobody named", { best: "Your best", none: "Nobody" }], "replacements.replace": ["What happens", { always: "Pick new", whenShort: "When short", windows: "At set times", never: "Out is out" }], "replacements.own": ["Choose from", { exclusive: "Who’s free", shared: "Anyone in" }], "replacements.short": ["Short means"], "replacements.first": ["Who chooses first", { leastPoints: "Whoever’s behind", mostPoints: "Whoever’s ahead", rolling: "Take turns" }], "refill.first": ["Who chooses first", { leastPoints: "Whoever’s behind", mostPoints: "Whoever’s ahead", rolling: "Take turns" }], "pool.where": ["Choose from", { stillIn: "Everyone in", props: "One kind", teams: "One team", positions: "One position", group: "One {group}" }], "pool.who": ["You can pick"], "pool.positions": ["You can pick"], "pool.needs": ["Has to have"],
  "squares.grid": ["How many"], "squares.take": ["You get them", { pick: "By picking", deal: "Dealt out" }], "squares.pays": ["Each pays"], "squares.empty": ["Nobody’s square", { void: "Pays nobody", next: "Adds up" }], "squares.unread": ["Score not known", { final: "Final score pays", void: "Pays nobody" }], "lines.worth": ["A line’s worth"],
  "pickmeans.worth": ["Right is worth"], "pickmeans.means": ["Right when", { staysIn: "They stay", scores: "They score", points: "Their points" }], "pickmeans.each": ["Picks"], "pickmeans.ways": ["Which way out"], "repeat.repeat": ["Same one again", { cycle: "Not till all", never: "Never", any: "Any time" }], "repeat.fallback": ["Nobody left", { miss: "A miss", skip: "Sit out" }], "second.fallback": ["Only one goes", { void: "Doesn’t count", counts: "Counts too" }],
  "card.from": ["Who asks", { moments: "In turn", bot: "Our bot" }], "card.each": ["Questions"], "card.of": ["Chosen from"], "card.fallback": ["Not ready", { spec: "Next ones", void: "None" }], "what.by": ["Points for", { moments: "What they do", place: "Lasting longest" }], "only.of": ["Which count"], "only.hits": ["Each counts", { every: "Every time", pick: "Once each", objective: "Once for you" }], "captain.times": ["Captain"], "captain.rest": ["New each {part}"], "times.when": ["Points double", { finale: "Finale", episode: "One {part}", from: "From then on", phase: "New stage" }], "times.on": ["Counts double"], "times.x": ["How much"],
  "joined.joined": ["Who", { replacement: "New ones", pickup: "Any pickup", swap: "Swaps", draft: "Drafted" }], "joined.times": ["They count"], "joined.per": ["Counted by", { team: "Your team", slot: "Each place" }], "joined.then": ["After that", { repeat: "The same", ratio: "Halves" }], "bounty.points": ["Vote theirs out"], "shows.points": ["Points"], "columns.of": ["Which stats"], "stats.points": ["Points"], "stats.preset": ["Each catch", { standard: "Standard", half: "Half PPR", ppr: "PPR", own: "Your own" }],
  "traitors.count": ["Traitors"], "traitors.on": ["They score when", { out: "One goes home", votedOut: "One’s voted out" }], "traitors.points": ["Each time"], "traitors.reveal": ["The secret’s out", { null: "At the end" }], "traitors.mates": ["Know each other"], "traitors.name": ["Called"], "host.each": ["Questions"], "host.closes": ["Hours before"], "host.hostAnswers": ["Host plays too"],
  "toptwist.who": ["Who picks", { top: "Top scorer", bottom: "Bottom scorer" }], "toptwist.by": ["Of", { episode: "That {part}", total: "The season" }], "toptwist.of": ["Which twists"], "toptwist.fallback": ["Nobody chose", { none: "No twist", double: "Double points", half: "Half points", triple: "Triple points" }], "toptwist.tie": ["A tie", { total: "Season decides", none: "Nobody" }], "toptwist.closes": ["Hours before"], "majority.tie": ["A tie", { none: "Nobody’s right", all: "All right" }], "beatbot.none": ["Bot’s quiet", { plays: "Still counts", void: "Doesn’t count" }], "early.per": ["Shrinks with", { episode: "Each {part}", change: "Each change" }], "callearly.early": ["{Parts} before"],
  "redraft.overall": ["The winner", { points: "Most points", wins: "Most stages", places: "Best places" }], "overall.by": ["The winner", { points: "Most points", wins: "Most stages", places: "Best places" }], "overall.places": ["Points a place"],
  "shakeup.kinds": ["A new draft", { "teams-formed": "New teams", "pairs-formed": "New pairs", "split-into-individuals": "Everyone alone", merge: "The merge", swap: "A swap", "swap-all": "Every {group} changes", newcomer: "Somebody new", "new-phase": "New stage" }], "shakeup.ok": ["Who says", { auto: "By itself", maker: "You", vote: "All vote" }], "shakeup.unanswered": ["No answer", { start: "Starts anyway", "carry-on": "Carries on" }],
  "waivers.order": ["Who’s first", { rolling: "Take turns", leastPoints: "Last place", mostPoints: "First place" }], "waivers.hours": ["Closes", { 6: "6 hours", 12: "12 hours", 24: "24 hours", 48: "48 hours" }], "waivers.swaps": ["Swaps"], "waivers.often": ["How often", { everyEpisode: "Every {part}", every: "Every 3 {parts}", manual: "When you say" }], "waivers.every": ["{Parts} between"], "waivers.swap": ["Swap for", { exclusive: "Who’s free", shared: "Anyone in" }], "waivers.daily": ["They run", { false: "Once a {part}", true: "Every game day" }], "waivers.after": ["After that", { true: "First to ask", false: "Nobody" }], "waivers.feel": ["Strictness", { casual: "Relaxed", balanced: "Standard", competitive: "Strict" }],
  "room.at": ["Draft day", { null: "When you’re ready" }], "room.opens": ["Opens", { any: "Any time", start: "Once it’s set" }], "room.timer": ["Clock", { 0: "None", 60: "1 min", 120: "2 min" }], "room.away": ["Somebody’s away", { wait: "Wait", queue: "Their list" }], "lock.closes": ["Due", { game: "Their {start}", daily: "Each day", weekly: "Each week", start: "At the start" }], "join.join": ["New people", { open: "Walk in", ask: "Ask first", locked: "Nobody new" }],
};
/** A name that turns on what else the game is: a lineup's how many play, a best ball team's how many count. */
const SAY_AS: Record<string, (s: Spec) => string | null> = {
  "waivers.swaps": (s) => (s.extras?.waivers?.windows?.schedule === "everyEpisode" ? "Swaps each {part}" : null),
  "size.n": (s) => (s.count?.best ? "How many count" : null),
  "card.each": (s) => (s.get?.by === "pick" ? "How many count" : null),
  "times.on": (s) => { const by = s.score?.times?.[0]?.times ?? 2; return by === 2 ? null : by === 3 ? "Counts triple" : by < 1 ? "Counts less" : "Counts more"; },
};
/** A control's short name. */
export const sayOf = (change: string, control: { id: string; label: string }, w: LeverWords, s: Spec = {}): string => inWords(SAY_AS[`${change}.${control.id}`]?.(s) ?? SAY[`${change}.${control.id}`]?.[0] ?? control.label, w);
/** One of its choices', else the catalogue's own words for it. (Everybody a sport has is in it.) */
export const optionOf = (change: string, id: string, v: unknown, own: string, w: LeverWords): string =>
  w.start && change === "pool" && v === "stillIn" ? "Anybody"
  // (How many go by between them is this game's own: the catalogue says it.)
  : change === "waivers" && id === "often" && v === "every" ? inWords(`${own} {parts}`, w) : inWords((SAY[`${change}.${id}`]?.[1]?.[String(v)] ?? own).replace("{start}", w.start ?? "start"), w);

/** What today's Start a game sets that something here says better: a list of ways where the season's own episodes can be tapped, one kind of person at a time. It goes with it. */
const OLD: ReadonlySet<string> = new Set(["times.when", "pool.where", "redraft.overall"]);

/** What a part opens: its sheet's title, and the changes in it, in the order they're wanted. */
export const OPENS: Record<CellId | "people", { title: string; changes: string[] }> = {
  team: { title: "Your team", changes: ["size", "pool", "ir"] },
  pick: { title: "Your pick", changes: ["pickmeans", "card", "pool", "repeat", "second", "forgot"] },
  asks: { title: "The questions", changes: ["card", "host", "majority", "beatbot", "early", "callearly", "bank", "stake", "pot", "bootcall", "finalepicks", "double", "lone", "jackpot", "forgot"] },
  card: { title: "Your card", changes: ["lines"] },
  squares: { title: "Your squares", changes: ["squares"] },
  stages: { title: "The stages", changes: ["overall", "redraft", "shakeup", "halves", "minis", "alongside", "sidegame", "nextshow"] },
  win: { title: "How you win", changes: ["what", "reverse", "matchups", "weeks", "knockouts", "race", "standing", "coop"] },
  due: { title: "When it’s due", changes: ["lock"] },
  season: { title: "How long", changes: [] },
  points: { title: "Points", changes: ["columns", "stats", "what", "captain", "times", "only", "shows"] },
  lives: { title: "Lives", changes: ["standing", "coop"] },
  buyback: { title: "Way back in", changes: ["standing"] },
  own: { title: "Whose they are", changes: ["draft"] },
  out: { title: "Somebody’s out", changes: ["cap", "replacements", "refill", "waivers", "joined"] },
  way: { title: "The draft", changes: ["draft", "room"] },
  cap: { title: "Prices", changes: ["cap", "market", "draft"] },
  repeat: { title: "Same one again", changes: ["repeat"] },
  captain: { title: "Captain", changes: ["captain"] },
  roles: { title: "Secret traitors", changes: ["traitors"] },
  bounty: { title: "Bounties", changes: ["bounty"] },
  odds: { title: "All right", changes: ["parlay", "ticket"] },
  handicap: { title: "Head start", changes: ["handicap"] },
  book: { title: "Book spoilers", changes: ["book"] },
  twist: { title: "The twist", changes: ["toptwist"] },
  spread: { title: "One from each", changes: ["spread"] },
  slots: { title: "{Slot}s", changes: ["slots"] },
  keepers: { title: "Keepers", changes: ["keepers"] },
  people: { title: "Who’s in", changes: ["join", "teams", "share", "handicap", "bot", "solo"] },
};
/** What a part's called over what it opens. Nobody's ever out of a sport: who comes in for whom there is its waivers. */
export const partTitle = (id: CellId | "people", sport: boolean, w: LeverWords, s?: Spec): string => (id === "out" && sport ? "Waivers" : id === "out" && s && holdsPaid(s) ? "Changes" : id === "cap" && s && holdsPaid(s) ? "To spend" : inWords(OPENS[id].title, w));
/** The parts whose changes count from the next episode, never in one that's been played: their sheets say from when. The rest are so at once (who can come in, when a move's due, how long),
 *  or count for every episode there's been (a show's named scorings, as its Scoring page has them). */
export const FROM_NEXT: readonly (CellId | "people")[] = ["team", "pick", "asks", "win", "lives", "buyback", "out", "cap", "repeat", "captain", "roles", "bounty", "odds", "handicap", "book", "twist", "slots"];
/** Coming back in, of what there is on lives. */
const BACK: readonly string[] = ["buyback", "before", "cost"];
/** Where two parts open the same change, which of its controls are this one's. */
const MINE: Partial<Record<CellId | "people", (change: string, control: string, s: Spec) => boolean>> = {
  own: (_, c) => c === "own",
  way: (ch, c) => ch !== "draft" || c === "order",
  // An auction's budget is what there is to bid; any other draft's is the cap's own.
  out: (ch, c) => ch !== "cap" || c === "changes",
  cap: (ch, c, s) => c !== "changes" && (s.get?.order === "auction" ? ch !== "cap" && (ch !== "draft" || c === "budget" || c === "floor" || c === "short") : ch !== "draft"),
  buyback: (_, c) => BACK.includes(c),
  lives: (_, c) => !BACK.includes(c),
};
/** Whether a control is one this part opens. */
export const opensIn = (id: CellId | "people", key: string, s: Spec): boolean => {
  const [change, control] = key.split(".");
  return OPENS[id].changes.includes(change) && (!control || (MINE[id]?.(change, control, s) ?? true));
};
/** Settings of a game that aren't in the catalogue, and the part each is in: how it's run and how long, never what it is. ("byhand": the one that's on, shut or opened by whoever runs it. None
 *  is called what one of the catalogue's changes is: they're looked up together.) */
export const RUN: Record<string, CellId | "people"> = { pace: "due", byhand: "due", "span.to": "season", asked: "asks", out: "out", win: "win", points: "points" };
/** Whether anything in this part can change now: it has its arrow. */
export function canChange(id: CellId | "people", open: Open, s: Spec): boolean {
  // (Three people for $100: anybody can have anybody, and it's the most points that wins.)
  if (holdsPaid(s) && (id === "own" || id === "win")) return false;
  if (Object.keys(RUN).some((k) => RUN[k] === id && isOpen(open, k))) return true;
  if (id === "asks" && ["questions", "another", "ask"].some((k) => isOpen(open, k))) return true;
  return Object.keys(SAY).some((k) => !RARER.has(k) && opensIn(id, k, s) && isOpen(open, k));
}

/** One of its controls, and the change it's part of. */
export interface LeverOf {
  change: string;
  c: Control;
}
export const leverKey = (x: LeverOf): string => `${x.change}.${x.c.id}`;
const same = (a: unknown, b: unknown) => sorted(a) === sorted(b);
/** The same two things the same, whatever order what's in them is in. */
const sorted = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
/** An episode of the season, its last one, or one of its stages: "Episode 12", "The finale", "The merge". */
export function partSays(v: unknown, c: Pick<Control, "options">, w: LeverWords): string {
  if (typeof v === "number") return `${cap(w.part)} ${v}`;
  if (v === "finale") return cap(`the ${w.end ?? `last ${w.part}`}`);
  const id = (v as { phase?: string } | null)?.phase ?? "";
  return cap(w.phases?.[id] ?? (c.options ?? []).find(([x]) => same(x, v))?.[1] ?? "a later stage");
}
/** "Sat 8 PM" in the week to come, "Jan 14, 8 PM" after it: on whoever's looking's own clock. */
function dayTime(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "";
  const hour = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
  const near = +d > now && +d - now < 6 * 24 * 3_600_000;
  return near ? `${d.toLocaleDateString("en-US", { weekday: "short" })} ${hour}` : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${hour}`;
}
/** A sport's position as a fan writes it. */
const codeOf = (key: string) => ({ PK: "K", "W/R/T": "FLEX", "W/R": "WR/RB" })[key] ?? key;
/** All of a list, or none of it. */
const ALL: Record<string, string> = { "pool.who": "Everybody", "pool.positions": "Every position", "standing.on": "Every question" };
const NONE: Record<string, string> = { "pool.needs": "Anybody", "times.on": "Nothing" };
/** A number that isn't said as itself. */
const AS: Record<string, (n: number, w: LeverWords) => string | null> = {
  "replacements.short": (n) => (n ? `${n} left` : "Nobody left"),
  "question.within": (n) => (n ? `Within ${n}` : null),
  "question.opens": (n, w) => (n ? `Last ${n === 1 ? w.part : `${n} ${w.parts}`}` : null),
  ...Object.fromEntries(["times.x", "captain.times", "joined.times", "parlay.times", "question.odds"].map((k) => [k, timesSay])),
};
/** How a control's set, in its few words: "Take turns", "3", "On". "" where this game isn't on any of its choices (how it's scored is somewhere else). */
export function valueOf({ change, c }: LeverOf, w: LeverWords): string {
  const v = c.value ?? c.def;
  const key = `${change}.${c.id}`;
  const all = c.options ?? [];
  if (typeof v === "number" && AS[key]?.(v, w)) return AS[key](v, w)!;
  switch (c.kind) {
    // Some of many, each with how many: "9 places", "2 WR, 1 RB", "1 woman".
    case "counts": {
      const on = all.map(([k, words]) => ({ k: String(k), words, n: (v as Record<string, number>)[String(k)] ?? 0 })).filter((x) => x.n > 0);
      const n = on.reduce((t, x) => t + x.n, 0);
      if (!n) return NONE[key] ?? "None";
      if (key === "size.places" || on.length > 3) return `${n} places`;
      return on.map((x) => { const [of, one] = x.k.split(":"); return `${x.n} ${of === "position" ? codeOf(one) : low(x.n === 1 ? one : x.words)}`; }).join(", ");
    }
    // Some of them, ticked: which, where that's one or two, of whichever of its kinds isn't all in ("Women").
    case "checklist": {
      const on = v as unknown[];
      if (on.length >= all.length) return ALL[key] ?? "All";
      const kind = (k: unknown) => (String(k).includes(":") ? String(k).split(":")[0] : "");
      const partly = [...new Set(all.map(([k]) => kind(k)))].filter((x) => all.some(([k]) => kind(k) === x && !on.includes(k)));
      const names = all.filter(([k]) => on.includes(k) && partly.includes(kind(k))).map(([, words]) => words);
      const said = names.map((t, i) => (i ? low(t) : t)).join(", ");
      return names.length && names.length < 3 && said.length <= 26 ? said : `${on.length} of ${all.length}`;
    }
    case "part":
      return v === null || v === undefined ? optionOf(change, c.id, null, "", w) : partSays(v, c, w);
    // (Two of them side by side; more are only counted.)
    case "parts": {
      const on = v as unknown[];
      const nums = on.filter((x) => typeof x === "number") as number[];
      if (on.length < 2) return on.length ? partSays(on[0], c, w) : (NONE[key] ?? "None");
      if (on.length === 2) return nums.length === 2 ? `${cap(w.parts)} ${nums.sort((a, b) => a - b).join(" and ")}` : on.map((x, i) => (i ? low(partSays(x, c, w)) : partSays(x, c, w))).join(", ");
      return on.some((x) => x && typeof x === "object") ? `${on.length} parts` : `${on.length} ${w.parts}`;
    }
    case "when":
      return v ? dayTime(String(v)) : optionOf(change, c.id, null, "", w);
    case "texts": {
      const xs = (v as string[]).filter(Boolean).join(", ");
      return !xs ? "Numbers" : xs.length <= 26 ? xs : `${(v as string[]).length} names`;
    }
    case "amounts": {
      const xs = v as number[];
      return `${xs.slice(0, 4).join(", ")}${xs.length > 4 ? "…" : ""}`;
    }
  }
  const o = all.find(([x]) => x === v) ?? (typeof v === "number" && SAY[key]?.[1]?.[String(v)] ? [v, String(v)] : undefined);
  if (o) return optionOf(change, c.id, v, String(o[1]), w);
  if (c.kind === "switch") return v ? "On" : "Off";
  return typeof v === "number" ? v.toLocaleString("en-US") : v == null || c.options ? "" : String(v);
}
/** What a part's own picture says by itself ("3 play each episode", "Secret draft"), so it's never said again under it. */
export const pictured = (d: Draw): readonly string[] =>
  // A team whose best count, or that everybody on it plays for, has how many are on it in its words too.
  d.as === "team" && d.best ? ["size.n", "size.plays", "size.each"] : d.as === "team" && !d.beside ? ["size.n", "size.each"] : (PICTURED[d.as] ?? []);
export const PICTURED: Partial<Record<Draw["as"], readonly string[]>> = {
  team: ["size.n"], picks: ["pickmeans.each"], win: ["race.to"], due: ["lock.closes"], hearts: ["standing.lives", "coop.lives"], own: ["draft.own"], out: ["replacements.replace", "cap.changes"], way: ["draft.order"], money: ["cap.total", "draft.budget"], again: ["repeat.repeat"],
  squares: ["squares.grid"], captain: ["captain.times"], masks: ["traitors.count"], bounty: ["bounty.points"], right: ["parlay.times", "ticket.max"], start: ["handicap.points"], spread: ["spread.of"], pair: ["slots.slots"], keep: ["keepers.each"],
};

/** A change this game hasn't got, with something in Advanced that puts it in (what counts double: "Nothing", till an episode's tapped), where the game could take it. */
function sleeps(cat: C, change: string, s: Spec, pg: PageFacts): boolean {
  const def = cat.changeById(change);
  if (!def?.controls?.some((k) => k.asleep)) return false;
  try {
    const st = cat.changeStates(s, def.row, pg).find((x) => x.id === change);
    return !!st && !st.on && !st.why;
  } catch {
    return false;
  }
}
/** The controls a part opens, for this game as it stands: only what this game has, and the main few of it; `rarer`: the rest, which are Advanced's. What's worth points is the Scoring page's. */
export function leversOf(cat: C, id: CellId | "people", s: Spec, pg: PageFacts, rarer = false): LeverOf[] {
  // A sport's lineup is its places: how many play is theirs to say, not a number of its own.
  const placed = Array.isArray(s.count?.slots) && s.count.slots.length > 0;
  // A clock, and what happens to somebody who's away, are for a draft with turns: any other has nobody to wait for.
  const turns = (s.get?.order ?? "snake") === "snake";
  return OPENS[id].changes.flatMap((change) => {
    const def = cat.changeById(change) as unknown as { on?: (s: Spec, pg: PageFacts) => boolean } | null;
    let on = false;
    try {
      on = !!def?.on?.(s, pg);
    } catch {
      on = false;
    }
    // (A show has no waivers: who comes in for whom is Somebody's out's ways, and its swaps are with them, there to be put in too: sheets.tsx.)
    // (And nothing in a sport but what its players do: lasting is a show's.)
    if ((!on && !(rarer && sleeps(cat, change, s, pg))) || (change === "waivers" && !pg.sport && !rarer) || (change === "what" && pg.sport)) return [];
    return cat
      .controlsFor(s, change, pg)
      .filter((k) => (on || k.asleep) && RARER.has(`${change}.${k.id}`) === rarer && !OLD.has(`${change}.${k.id}`) && !["moments", "stats"].includes(k.kind as string) && (MINE[id]?.(change, k.id, s) ?? true) && !(change === "waivers" && k.id === "feel") && !(placed && change === "size" && !["each", "places"].includes(k.id)) && !(change === "room" && !["opens", "at"].includes(k.id) && !turns))
      .map((c) => ({ change, c }));
  });
}

// ---------- Advanced ----------

/** The rarer ones: each is a row in Advanced at the foot of the page, and nowhere else (the user, 2026-12-25: nothing in two places). The catalogue flags the same ones, for Start a game's
 *  "More" (tests/game-board.test.js holds the two together); they're named here because whether a part has an arrow is asked before the catalogue's here. */
export const RARER: ReadonlySet<string> = new Set([
  "forgot.forgot", "size.late",
  "teams.unplaced", "teams.names", "matchups.from", "matchups.odd", "matchups.quiet", "matchups.tie", "knockouts.tie", "knockouts.quiet", "knockouts.oneLeft", "standing.before", "standing.on", "standing.cost", "standing.allOut", "bank.out", "ticket.max", "pool.who", "pool.positions", "pool.needs", "ir.n", "ir.takes", "ir.healthy",
  "draft.floor", "draft.short", "cap.floor", "cap.ceiling", "cap.gone", "market.floor", "market.ceiling", "market.fee", "slots.swap", "slots.own", "slots.fallback", "slots.points", "keepers.fallback", "pickmeans.worth", "squares.empty", "squares.unread", "times.on", "times.x", "traitors.reveal", "toptwist.of", "toptwist.fallback", "room.at",
  "replacements.own", "replacements.short", "replacements.first", "refill.first", "repeat.fallback", "card.fallback", "only.hits", "joined.per", "joined.then", "traitors.mates", "traitors.name", "host.closes", "host.hostAnswers", "toptwist.by", "toptwist.tie", "toptwist.closes", "shakeup.unanswered", "waivers.order", "waivers.hours", "waivers.every", "waivers.swap", "waivers.daily", "waivers.after", "room.opens", "room.away",
]);
/** What's there too, that isn't in the catalogue: where it starts, and whether lineups are kept from the others till they're due. */
export type OwnRow = "span.from" | "hidden";

/** One thing this game can have set, in Advanced: how it is, and what changes it, under the row. */
export interface AdvancedRow {
  key: string;
  name: string;
  value: string;
  /** It can be changed now. What people's picks have settled is only said. */
  can: boolean;
  /** It isn't as it came, and what it came as: what Reset to default goes back to. */
  changed: boolean;
  came?: unknown;
  /** The catalogue's control; else it's one of `OwnRow`. */
  lever: LeverOf | null;
}
export interface AdvancedOf {
  spec: Spec;
  run: BoardRun;
  open: Open;
  pg: PageFacts;
  cells: Cell[];
  words: LeverWords;
  /** How this game came, where that isn't the catalogue's own default for it. */
  usual?: Readonly<Record<string, unknown>>;
}
/** How a game comes, for one that's being made: every rarer control as its kind has it, so nothing's said to be changed that nobody has touched. */
export const usualOf = (cat: C, s: Spec, pg: PageFacts): Record<string, unknown> =>
  Object.fromEntries((Object.keys(OPENS) as (CellId | "people")[]).flatMap((id) => leversOf(cat, id, s, pg, true)).map((x) => [leverKey(x), x.c.value ?? x.c.def]));
/** Whether how it's set asks nothing of anybody: all of a list, or none of one. */
const limitsNobody = ({ change, c }: LeverOf): boolean => {
  const v = c.value ?? c.def;
  switch (c.kind) {
    case "counts": return Object.keys((v ?? {}) as object).length === 0;
    case "checklist": return (v as unknown[]).length >= (c.options ?? []).length;
    case "parts": case "texts": return (v as unknown[]).length === 0;
    case "part": return v === null || v === undefined || same(v, c.def);
    case "when": return !v;
    case "stepper": return change === "ir" && !v;
    default: return false;
  }
};
/** Everything this game has set that isn't one of a part's main few, by the part it's in. A part's whole sheet and this between them are all there is, and neither says what the other does. */
export function advancedOf(cat: C, { spec: s, run, open, pg, cells, words, usual = {} }: AdvancedOf): { name: string; rows: AdvancedRow[] }[] {
  const groups = new Map<string, AdvancedRow[]>();
  const seen = new Set<string>();
  const put = (name: string, row: AdvancedRow) => (seen.add(row.key), groups.set(name, [...(groups.get(name) ?? []), row]));
  // What's been put in since comes as it's put in: that's nobody's change to it.
  const fresh = new Map<string, Control[]>();
  const putIn = (change: string): Control[] => {
    if (!fresh.has(change)) {
      const c = cat.changeById(change) as unknown as { on?: (s: Spec, pg: PageFacts) => boolean; apply?: unknown } | null;
      const without = c?.apply ? cat.dropChange(s, change, pg) : s;
      fresh.set(change, c?.apply && !c.on?.(without, pg) ? cat.controlsFor(cat.applyChange(without, change, pg), change, pg) : []);
    }
    return fresh.get(change)!;
  };
  // (A pair's own rows are for a season that's had pairs, whatever its rulebook has room for: most have tribes, and those have nothing to settle.)
  const parts = cells.filter((c) => c.draw.as !== "pair" || c.draw.of === 2).map((c) => c.id);
  for (const part of [...parts, "people" as const])
    for (const x of leversOf(cat, part, s, pg, true)) {
      const key = leverKey(x);
      const value = valueOf(x, words);
      if (seen.has(key) || !value) continue;
      const can = isOpen(open, key);
      // (Settled, and it only says that nothing's been asked for: anybody can be picked, nothing counts double, no day for the draft.)
      if (!can && limitsNobody(x)) continue;
      const came = usual[key] ?? (can && !(key in usual) ? putIn(x.change).find((c) => c.id === x.c.id)?.value : null) ?? x.c.def ?? null;
      put(part === "win" ? winOf(s).name : partTitle(part, !!pg.sport, words, s), { key, name: sayOf(x.change, x.c, words, s), value, can, changed: can && !same(x.c.value ?? x.c.def ?? null, came), came, lever: x });
    }
  // When: where it starts, till it has, and whether lineups are kept back.
  if (cells.some((c) => c.id === "season") && !Array.isArray(s.stages) && !s.part) {
    const from = s.span?.from;
    const stage = from && typeof from === "object" ? words.phases?.[from.phase] : null;
    const at = startOf(s);
    put("When", { key: "span.from", name: "Starts", value: stage ? cap(stage) : at === null ? "Later on" : `${cap(words.part)} ${at}`, can: isOpen(open, "span.from"), changed: false, lever: null });
  }
  if (run.hidden !== null) put("When", { key: "hidden", name: "Lineups stay hidden", value: run.hidden ? "On" : "Off", can: isOpen(open, "hidden"), changed: isOpen(open, "hidden") && run.hidden, lever: null });
  return [...groups].map(([name, rows]) => ({ name, rows }));
}

/** The parts that were put in, not dealt: what takes each out again. */
export const TAKES_OUT: Partial<Record<CellId, string[]>> = { captain: ["captain"], roles: ["traitors"], bounty: ["bounty"], odds: ["parlay", "ticket"], cap: ["cap"], handicap: ["handicap"], book: ["book"], twist: ["toptwist"], out: ["waivers"], spread: ["spread"], slots: ["slots"], keepers: ["keepers"] };
/** Those of one part, of this game as it stands. (Three people for $100 has no taking out the $100: it's what the game is.) */
export const takesOut = (id: CellId, s: Spec): string[] => (id === "cap" && holdsPaid(s) ? [] : (TAKES_OUT[id] ?? []));

/** What a game could still have, most wanted first, and what each is called on its tile. */
export const EXTRAS: [string, string][] = [
  ["book", "The book too"], ["captain", "Captain"], ["times", "Double finale"], ["bounty", "Get theirs out"], ["second", "Second pick"], ["standing", "Lives"], ["bank", "Chips to bet"], ["teams", "Teams"], ["bot", "A bot"], ["handicap", "Head start"],
  ["majority", "Read each other"], ["beatbot", "Beat the bot"], ["double", "Double or nothing"], ["jackpot", "Jackpot"], ["early", "Early pays more"], ["only", "Only some count"], ["reverse", "Backwards"], ["stake", "Stakes"], ["pot", "Split the pot"], ["spread", "One a {group}"], ["toptwist", "Weekly twist"], ["slots", "Plus a {slot}"], ["joined", "New ones half"],
  ["parlay", "All right pays"], ["ticket", "Combine bets"], ["bootcall", "Guess who goes"], ["finalepicks", "Call the finale"], ["waivers", "Waivers"],
];
/** Those this game, this couch and this season can take, by the catalogue's own check. A game in stages has none: each stage has its own. (A sport's season has no finale to count double: which
 *  of its weeks do is Advanced's. A show's swaps are with who's replaced.) */
/** What a story's five can have besides (docs/PLAN-story-games.md): the rest change how one question's answered or paid, and there are five. */
const SEE_TOO = ["book", "bot", "handicap"];
export const extrasOf = (cat: C, s: Spec, pg: PageFacts): string[] => (Array.isArray(s.stages) ? [] : EXTRAS.map(([id]) => id).filter((id) => ((s.ask ?? []) as { answer?: string }[]).some((q) => q.answer === "see") && !SEE_TOO.includes(id) ? false : (id === "bot" ? !cat.botsFit(s) : !(id === "times" && pg.sport) && !(id === "waivers" && !pg.sport) && cat.canPut(s, id, pg))));
/** The kinds one more question can be, by the catalogue's. */
export const ASK_KINDS: Record<string, string> = {
  out: "Who goes home", winner: "Who wins", who: "Who does it", happens: "Yes or no", count: "How many", ou: "Over or under", most: "Who does most", first: "Who’s first", group: "Which {group}", choice: "Pick a number", order: "In what order", confidence: "Rank them", votes: "How many votes",
  split: "The final vote", pairs: "Who outlasts", phase: "When it turns", role: "Who’s a traitor", leader: "Top scorer", quote: "Who says it", see: "What’ll happen", trivia: "Trivia", chips: "Spread your chips", side: "Who wins it", stat: "Stat leader", total: "Total points", bracket: "The bracket",
};
