import type * as Catalogue from "./start-gallery/index.js";
import type { Control, PageFacts } from "./start-gallery/index.js";
import { winOf, type Cell, type CellId, type Draw, type Spec } from "./game-board";
import { isOpen, type BoardRun, type Open } from "./game-taps";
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
  "matchups.playoffs": ["Finale", { 0: "None", 2: "Top 2", 4: "Top 4" }], "matchups.odd": ["Odd one out", { median: "Middle score", bye: "{Part} off" }], "matchups.quiet": ["Nobody scores", { skip: "Doesn’t count", tie: "All tie" }], "weeks.ties": ["A tie", { all: "All win it", split: "Shared", none: "Nobody" }],
  "knockouts.at": ["When", { every: "Every few", episode: "One {part}", phase: "New stage" }], "knockouts.every": ["Every"], "knockouts.out": ["How many go", { half: "Half" }], "knockouts.tie": ["A tie", { keep: "Both stay", all: "Both go" }], "knockouts.quiet": ["Quiet night", { cut: "Cut anyway", skip: "Skip it" }], "knockouts.oneLeft": ["One left", { ends: "It ends", plays: "Plays on" }],
  "question.asked": ["Asked", { each: "Each {part}", once: "Once", every: "Every few", phase: "Each stage" }], "question.closes": ["Open till", { start: "It starts", finale: "The finale" }], "question.points": ["Worth"], "question.pick": ["Name how many"], "question.from": ["From", { cast: "Everyone in", team: "Your team" }], "question.each": ["About", { person: "Each one in", game: "Each game" }], "question.fallback": ["Not sure who", { void: "Doesn’t count", "carry-on": "Follow them", "next-stage": "Next stage" }],
  "question.counts": ["What counts", { own: "Your own" }], "question.catch": ["Scoring", { standard: "Standard", half: "Half PPR", ppr: "PPR", own: "Your own" }],
  "question.over": ["{Parts} it covers"], "question.moment": ["Counting"], "question.about": ["Whose", { all: "Everyone’s", votedOut: "Next one out", each: "Each one’s" }], "question.ways": ["Which way out"], "question.line": ["The line"],
  "race.to": ["First to"], "standing.lives": ["Lives"], "standing.mulligans": ["Free misses"], "standing.buyback": ["Ways back in"], "standing.cost": ["It costs"], "standing.allOut": ["All out together", { points: "By points", share: "Share it", back: "All back in" }],
  "coop.lives": ["Lives, shared"], "coop.saves": ["Safe when", { one: "One’s right", most: "Most are right", all: "All are right" }], "stake.most": ["Most on one"], "stake.odds": ["It pays", { even: "Double", pool: "The wrong ones’" }],
  "bank.start": ["To start"], "bank.bonus": ["Each {part}", { 0: "None" }], "bank.most": ["Most a night", { none: "Any" }], "bank.one": ["Most free ones", { none: "Any" }], "bank.take": ["Most on one", { total: "Any" }], "bank.split": ["Split a bet", { true: "On", false: "Off" }], "bank.out": ["At zero", { false: "Keep playing", true: "You’re out" }],
  "pot.pot": ["The pot"], "parlay.times": ["It pays"], "ticket.min": ["At least"], "ticket.max": ["At most"],
  "size.each": ["On your team"], "size.plays": ["Who scores", { start: "You choose", best: "Your best", all: "Everyone" }], "size.n": ["Play"], "draft.own": ["Whose they are", { shared: "Anyone’s", exclusive: "Yours alone" }], "draft.order": ["The draft", { snake: "Take turns", blind: "In secret", draw: "From a hat", auction: "Bids" }], "draft.budget": ["To bid"], "draft.short": ["Not enough bids", { fill: "Fill it", short: "Left short" }],
  "cap.total": ["To spend"], "cap.gone": ["Somebody out", { zero: "Costs nothing", last: "Still costs" }], "market.left": ["Left over", { cash: "Keep it", lost: "It’s gone", bids: "For bids" }], "market.fee": ["A trade costs"], "spread.of": ["One from each", { group: "{Group}", gender: "Men, women" }],
  "slots.slots": ["{Slot}s"], "slots.own": ["Whose they are", { shared: "Anyone’s", exclusive: "Yours alone" }], "slots.fallback": ["Not sure who", { void: "Doesn’t count", "carry-on": "Follow them", "next-stage": "Next stage" }], "slots.points": ["Their points", { mean: "Average", sum: "Added up" }],
  "keepers.each": ["Keep"], "keepers.cost": ["It costs", { place: "A place", round: "Early pick", price: "Their price" }], "keepers.fallback": ["Nobody named", { best: "Your best", none: "Nobody" }], "replacements.replace": ["What happens", { always: "Pick new", whenShort: "When short", windows: "At set times", never: "Out is out" }], "replacements.own": ["Choose from", { exclusive: "Who’s free", shared: "Anyone in" }], "replacements.first": ["Who chooses first", { leastPoints: "Whoever’s behind", mostPoints: "Whoever’s ahead", rolling: "Take turns" }], "refill.first": ["Who chooses first", { leastPoints: "Whoever’s behind", mostPoints: "Whoever’s ahead", rolling: "Take turns" }], "pool.where": ["Choose from", { stillIn: "Everyone in", props: "One kind", teams: "One team", positions: "One position", group: "One {group}" }],
  "pickmeans.means": ["Right when", { staysIn: "They stay", scores: "They score", points: "Their points" }], "pickmeans.each": ["Picks"], "pickmeans.ways": ["Which way out"], "repeat.repeat": ["Same one again", { cycle: "Not till all", never: "Never", any: "Any time" }], "repeat.fallback": ["Nobody left", { miss: "A miss", skip: "Sit out" }], "second.fallback": ["Only one goes", { void: "Doesn’t count", counts: "Counts too" }],
  "card.from": ["Who asks", { moments: "In turn", bot: "Our bot" }], "card.each": ["Questions"], "card.fallback": ["Not ready", { spec: "Next ones", void: "None" }], "what.by": ["Points for", { moments: "What they do", place: "Lasting longest" }], "only.hits": ["Each counts", { every: "Every time", pick: "Once each", objective: "Once for you" }], "captain.times": ["Captain"], "times.when": ["Points double", { finale: "Finale", episode: "One {part}", from: "From then on", phase: "New stage" }], "times.x": ["Worth"],
  "joined.joined": ["Who", { replacement: "New ones", pickup: "Any pickup", swap: "Swaps", draft: "Drafted" }], "joined.per": ["Counted by", { team: "Your team", slot: "Each place" }], "joined.then": ["After that", { repeat: "The same", ratio: "Halves" }], "bounty.points": ["Vote theirs out"], "shows.points": ["Points"], "stats.points": ["Points"], "stats.preset": ["Each catch", { standard: "Standard", half: "Half PPR", ppr: "PPR", own: "Your own" }],
  "traitors.count": ["Traitors"], "traitors.on": ["They score when", { out: "One goes home", votedOut: "One’s voted out" }], "traitors.points": ["Each time"], "traitors.mates": ["Know each other"], "traitors.name": ["Called"], "host.each": ["Questions"], "host.closes": ["Hours before"], "host.hostAnswers": ["Host plays too"],
  "toptwist.who": ["Who picks", { top: "Top scorer", bottom: "Bottom scorer" }], "toptwist.by": ["Of", { episode: "That {part}", total: "The season" }], "toptwist.tie": ["A tie", { total: "Season decides", none: "Nobody" }], "toptwist.closes": ["Hours before"], "majority.tie": ["A tie", { none: "Nobody’s right", all: "All right" }], "beatbot.none": ["Bot’s quiet", { plays: "Still counts", void: "Doesn’t count" }], "early.per": ["Shrinks with", { episode: "Each {part}", change: "Each change" }], "callearly.early": ["{Parts} before"],
  "redraft.overall": ["The winner", { points: "Most points", wins: "Most stages", places: "Best places" }],
  "shakeup.kinds": ["A new draft", { "teams-formed": "New teams", "pairs-formed": "New pairs", "split-into-individuals": "Everyone alone", merge: "The merge", swap: "A swap", "swap-all": "Every {group} changes", newcomer: "Somebody new", "new-phase": "New stage" }], "shakeup.ok": ["Who says", { auto: "By itself", maker: "You", vote: "All vote" }], "shakeup.unanswered": ["No answer", { start: "Starts anyway", "carry-on": "Carries on" }],
  "waivers.order": ["Who’s first", { rolling: "Take turns", leastPoints: "Last place", mostPoints: "First place" }], "waivers.hours": ["Closes", { 6: "6 hours", 12: "12 hours", 24: "24 hours", 48: "48 hours" }], "waivers.swaps": ["Swaps"], "waivers.often": ["How often", { everyEpisode: "Every {part}", every: "Every 3 {parts}" }], "waivers.feel": ["Strictness", { casual: "Relaxed", balanced: "Standard", competitive: "Strict" }],
  "room.opens": ["Opens", { any: "Any time", start: "Once it’s set" }], "room.timer": ["Clock", { 0: "None", 60: "1 min", 120: "2 min" }], "room.away": ["Somebody’s away", { wait: "Wait", queue: "Their list" }], "lock.closes": ["Due", { game: "Their {start}", daily: "Each day", weekly: "Each week", start: "At the start" }], "join.join": ["New people", { open: "Walk in", ask: "Ask first", locked: "Nobody new" }],
};
/** A name that turns on what else the game is: a lineup's how many play, a best ball team's how many count. */
const SAY_AS: Record<string, (s: Spec) => string | null> = { "size.n": (s) => (s.count?.best ? "How many count" : null) };
/** A control's short name. */
export const sayOf = (change: string, control: { id: string; label: string }, w: LeverWords, s: Spec = {}): string => inWords(SAY_AS[`${change}.${control.id}`]?.(s) ?? SAY[`${change}.${control.id}`]?.[0] ?? control.label, w);
/** One of its choices', else the catalogue's own words for it. (Everybody a sport has is in it.) */
export const optionOf = (change: string, id: string, v: unknown, own: string, w: LeverWords & { start?: string | null }): string =>
  w.start && change === "pool" && v === "stillIn" ? "Anybody" : inWords((SAY[`${change}.${id}`]?.[1]?.[String(v)] ?? own).replace("{start}", w.start ?? "start"), w);

/** What a part opens: its sheet's title, and the changes in it, in the order they're wanted. */
export const OPENS: Record<CellId | "people", { title: string; changes: string[] }> = {
  team: { title: "Your team", changes: ["size", "pool"] },
  pick: { title: "Your pick", changes: ["pickmeans", "pool", "repeat", "second"] },
  asks: { title: "The questions", changes: ["card", "host", "majority", "beatbot", "early", "callearly", "bank", "stake", "pot", "bootcall", "finalepicks", "double", "lone", "jackpot"] },
  card: { title: "Your card", changes: [] },
  squares: { title: "Your squares", changes: [] },
  stages: { title: "The stages", changes: ["redraft", "shakeup", "halves", "minis", "alongside", "sidegame", "nextshow"] },
  win: { title: "How you win", changes: ["what", "reverse", "matchups", "weeks", "knockouts", "race", "standing", "coop"] },
  due: { title: "When it’s due", changes: ["lock"] },
  season: { title: "How long", changes: ["times"] },
  points: { title: "Points", changes: ["stats", "what", "captain", "times", "only", "shows"] },
  lives: { title: "Lives", changes: ["standing", "coop"] },
  buyback: { title: "Way back in", changes: ["standing"] },
  own: { title: "Whose they are", changes: ["draft"] },
  out: { title: "Somebody’s out", changes: ["replacements", "refill", "waivers", "joined"] },
  way: { title: "The draft", changes: ["draft", "room"] },
  cap: { title: "Prices", changes: ["cap", "market", "draft"] },
  repeat: { title: "Same one again", changes: ["repeat"] },
  captain: { title: "Captain", changes: ["captain"] },
  roles: { title: "Secret traitors", changes: ["traitors"] },
  bounty: { title: "Bounties", changes: ["bounty"] },
  odds: { title: "All right", changes: ["parlay", "ticket"] },
  handicap: { title: "Head start", changes: ["handicap"] },
  twist: { title: "The twist", changes: ["toptwist"] },
  spread: { title: "One from each", changes: ["spread"] },
  slots: { title: "{Slot}s", changes: ["slots"] },
  keepers: { title: "Keepers", changes: ["keepers"] },
  people: { title: "Who’s in", changes: ["join", "teams", "share", "handicap", "bot", "solo"] },
};
/** What a part's called over what it opens. Nobody's ever out of a sport: who comes in for whom there is its waivers. */
export const partTitle = (id: CellId | "people", sport: boolean, w: LeverWords): string => (id === "out" && sport ? "Waivers" : inWords(OPENS[id].title, w));
/** The parts whose changes count from the next episode, never in one that's been played: their sheets say from when. The rest are so at once (who can come in, when a move's due, how long),
 *  or count for every episode there's been (a show's named scorings, as its Scoring page has them). */
export const FROM_NEXT: readonly (CellId | "people")[] = ["team", "pick", "asks", "win", "lives", "buyback", "out", "cap", "repeat", "captain", "roles", "bounty", "odds", "handicap", "twist", "slots"];
/** Where two parts open the same change, which of its controls are this one's. */
const MINE: Partial<Record<CellId | "people", (change: string, control: string, s: Spec) => boolean>> = {
  own: (_, c) => c === "own",
  way: (ch, c) => ch !== "draft" || c === "order",
  // An auction's budget is what there is to bid; any other draft's is the cap's own.
  cap: (ch, c, s) => (s.get?.order === "auction" ? ch !== "cap" && (ch !== "draft" || c === "budget" || c === "short") : ch !== "draft"),
  buyback: (_, c) => c === "buyback" || c === "cost",
  lives: (_, c) => c !== "buyback" && c !== "cost",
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
  if (Object.keys(RUN).some((k) => RUN[k] === id && isOpen(open, k))) return true;
  if (id === "asks" && isOpen(open, "questions")) return true;
  return Object.keys(SAY).some((k) => !RARER.has(k) && opensIn(id, k, s) && isOpen(open, k));
}

/** One of its controls, and the change it's part of. */
export interface LeverOf {
  change: string;
  c: Control;
}
export const leverKey = (x: LeverOf): string => `${x.change}.${x.c.id}`;
/** How a control's set, in its few words: "Take turns", "3", "On". "" where this game isn't on any of its choices (how it's scored is somewhere else). */
export function valueOf({ change, c }: LeverOf, w: LeverWords & { start?: string | null }): string {
  const v = c.value ?? c.def;
  const o = (c.options ?? []).find(([x]) => x === v);
  if (o) return optionOf(change, c.id, v, o[1], w);
  if (c.kind === "switch") return v ? "On" : "Off";
  return typeof v === "number" ? v.toLocaleString("en-US") : v == null || c.options ? "" : String(v);
}
/** What a part's own picture says by itself ("3 play each episode", "Secret draft"), so it's never said again under it. */
export const pictured = (d: Draw): readonly string[] =>
  // A team whose best count, or that everybody on it plays for, has how many are on it in its words too.
  d.as === "team" && d.best ? ["size.n", "size.plays", "size.each"] : d.as === "team" && !d.beside ? ["size.n", "size.each"] : (PICTURED[d.as] ?? []);
export const PICTURED: Partial<Record<Draw["as"], readonly string[]>> = {
  team: ["size.n"], picks: ["pickmeans.each"], win: ["race.to"], due: ["lock.closes"], hearts: ["standing.lives", "coop.lives"], own: ["draft.own"], out: ["replacements.replace"], way: ["draft.order"], money: ["cap.total", "draft.budget"], again: ["repeat.repeat"],
  captain: ["captain.times"], masks: ["traitors.count"], bounty: ["bounty.points"], right: ["parlay.times", "ticket.max"], start: ["handicap.points"], spread: ["spread.of"], pair: ["slots.slots"], keep: ["keepers.each"],
};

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
    if (!on || (change === "waivers" && !pg.sport)) return [];
    return cat
      .controlsFor(s, change, pg)
      .filter((k) => RARER.has(`${change}.${k.id}`) === rarer && !["moments", "stats"].includes(k.kind as string) && (MINE[id]?.(change, k.id, s) ?? true) && !(change === "waivers" && k.id === "feel") && !(placed && change === "size" && k.id !== "each") && !(change === "room" && k.id !== "opens" && !turns))
      .map((c) => ({ change, c }));
  });
}

// ---------- Advanced ----------

/** The rarer ones: each is a row in Advanced at the foot of the page, and nowhere else (the user, 2026-12-25: nothing in two places). The catalogue flags the same ones, for Start a game's
 *  "More" (tests/game-board.test.js holds the two together); they're named here because whether a part has an arrow is asked before the catalogue's here. */
export const RARER: ReadonlySet<string> = new Set([
  "teams.unplaced", "teams.names", "matchups.odd", "matchups.quiet", "knockouts.tie", "knockouts.quiet", "knockouts.oneLeft", "standing.cost", "standing.allOut", "bank.out", "ticket.max", "draft.short", "cap.gone", "market.fee", "slots.own", "slots.fallback", "slots.points", "keepers.fallback",
  "replacements.own", "replacements.first", "refill.first", "repeat.fallback", "card.fallback", "only.hits", "joined.per", "joined.then", "traitors.mates", "traitors.name", "host.closes", "host.hostAnswers", "toptwist.by", "toptwist.tie", "toptwist.closes", "shakeup.unanswered", "waivers.order", "waivers.hours", "room.opens", "room.away",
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
  /** It isn't as it came. */
  changed: boolean;
  /** The catalogue's control; else it's one of `OwnRow`. */
  lever: LeverOf | null;
}
export interface AdvancedOf {
  spec: Spec;
  run: BoardRun;
  open: Open;
  pg: PageFacts;
  cells: Cell[];
  words: LeverWords & { start?: string | null };
  /** The season's stages by name, for one that starts with one. */
  phases?: Record<string, string>;
  /** How this game came, where that isn't the catalogue's own default for it. */
  usual?: Readonly<Record<string, unknown>>;
}
/** How a game comes, for one that's being made: every rarer control as its kind has it, so nothing's said to be changed that nobody has touched. */
export const usualOf = (cat: C, s: Spec, pg: PageFacts): Record<string, unknown> =>
  Object.fromEntries((Object.keys(OPENS) as (CellId | "people")[]).flatMap((id) => leversOf(cat, id, s, pg, true)).map((x) => [leverKey(x), x.c.value ?? x.c.def]));
/** Everything this game has set that isn't one of a part's main few, by the part it's in. A part's whole sheet and this between them are all there is, and neither says what the other does. */
export function advancedOf(cat: C, { spec: s, run, open, pg, cells, words, phases = {}, usual = {} }: AdvancedOf): { name: string; rows: AdvancedRow[] }[] {
  const groups = new Map<string, AdvancedRow[]>();
  const seen = new Set<string>();
  const put = (name: string, row: AdvancedRow) => (seen.add(row.key), groups.set(name, [...(groups.get(name) ?? []), row]));
  // (A pair's own rows are for a season that's had pairs, whatever its rulebook has room for: most have tribes, and those have nothing to settle.)
  const parts = cells.filter((c) => c.draw.as !== "pair" || c.draw.of === 2).map((c) => c.id);
  for (const part of [...parts, "people" as const])
    for (const x of leversOf(cat, part, s, pg, true)) {
      const key = leverKey(x);
      const value = valueOf(x, words);
      if (seen.has(key) || !value) continue;
      const can = isOpen(open, key);
      put(part === "win" ? winOf(s).name : partTitle(part, !!pg.sport, words), { key, name: sayOf(x.change, x.c, words, s), value, can, changed: can && JSON.stringify(x.c.value ?? x.c.def ?? null) !== JSON.stringify(usual[key] ?? x.c.def ?? null), lever: x });
    }
  // When: where it starts, till it has, and whether lineups are kept back.
  if (cells.some((c) => c.id === "season") && !Array.isArray(s.stages) && !s.part) {
    const from = s.span?.from;
    const stage = from && typeof from === "object" ? phases[from.phase] : null;
    const at = startOf(s);
    put("When", { key: "span.from", name: "Starts", value: stage ? cap(stage) : at === null ? "Later on" : `${cap(words.part)} ${at}`, can: isOpen(open, "span.from"), changed: false, lever: null });
  }
  if (run.hidden !== null) put("When", { key: "hidden", name: "Lineups stay hidden", value: run.hidden ? "On" : "Off", can: isOpen(open, "hidden"), changed: isOpen(open, "hidden") && run.hidden, lever: null });
  return [...groups].map(([name, rows]) => ({ name, rows }));
}

/** The parts that were put in, not dealt: what takes each out again. */
export const TAKES_OUT: Partial<Record<CellId, string[]>> = { captain: ["captain"], roles: ["traitors"], bounty: ["bounty"], odds: ["parlay", "ticket"], cap: ["cap"], handicap: ["handicap"], twist: ["toptwist"], spread: ["spread"], slots: ["slots"], keepers: ["keepers"] };

/** What a game could still have, most wanted first, and what each is called on its tile. */
export const EXTRAS: [string, string][] = [
  ["captain", "Captain"], ["times", "Double finale"], ["bounty", "Get theirs out"], ["traitors", "Secret traitors"], ["second", "Second pick"], ["standing", "Lives"], ["bank", "Chips to bet"], ["teams", "Teams"], ["bot", "A bot"], ["handicap", "Head start"],
  ["majority", "Read each other"], ["beatbot", "Beat the bot"], ["double", "Double or nothing"], ["jackpot", "Jackpot"], ["early", "Early pays more"], ["only", "Only some count"], ["reverse", "Backwards"], ["stake", "Stakes"], ["pot", "Split the pot"], ["cap", "On a budget"], ["spread", "One a {group}"],
];
/** Those this game, this couch and this season can take, by the catalogue's own check. A game in stages has none: each stage has its own. */
export function extrasOf(cat: C, s: Spec, pg: PageFacts): string[] {
  if (Array.isArray(s.stages)) return [];
  const states = cat.ROWS.flatMap((r) => cat.changeStates(s, r.id, pg));
  return EXTRAS.map(([id]) => id).filter((id) => {
    const st = states.find((x) => x.id === id);
    if (!st || st.on || st.why || st.coming) return false;
    try {
      return id === "bot" ? !cat.botsFit(s) : cat.check(cat.fitToLimits(cat.applyChange(s, id, pg), pg).spec, pg).ok;
    } catch {
      return false;
    }
  });
}
/** The kinds one more question can be, by the catalogue's. */
export const ASK_KINDS: Record<string, string> = {
  out: "Who goes home", winner: "Who wins", who: "Who does it", happens: "Yes or no", count: "How many", ou: "Over or under", most: "Who does most", first: "Who’s first", group: "Which {group}", choice: "Pick a number", order: "In what order", confidence: "Rank them", votes: "How many votes",
  split: "The final vote", pairs: "Who outlasts", phase: "When it turns", role: "Who’s a traitor", leader: "Top scorer", quote: "Who says it", trivia: "Trivia", chips: "Spread your chips", side: "Who wins it", stat: "Stat leader", total: "Total points", bracket: "The bracket",
};
