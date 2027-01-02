import { asYouGo, ROLES, swapsAsYouGo, VOCAB, type GameSpec } from "../game-spec/index.js";
import { askNow } from "../does-what.js";
import { endOf, startOf } from "../spans";
import { GRAMMAR, mainOf, type MainBlock, type PlaceKind } from "./grammar";

// A game's spec, compiled to its page (ported from the U0 mocks' compile.js and dials.js): the one code path every generated page
// takes. Reads the spec through the grammar (grammar.ts): every dial value it uses, and every piece the vocabulary leaves to numbers
// (lives, a captain's times, a bank, a race's target, a game in stages), becomes a place on the page: the main block, the moves, each
// question's control with its riders and lock, the badges, the events and the table. The page (src/new/show/game-page.tsx) draws
// the places; tests/game-page.test.js compiles every spec we have and fails on a hole, or on a place nothing draws (DRAWN).
// Deterministic and pure: nothing composes a page with AI when someone opens it. The model carries what the page needs, not the
// spec itself.

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** A spec's dials as "dial=value" over the engine's vocabulary: a leaf whose path is a dial and whose value is one of its words, or
 *  an object at a dial's path whose keys are its words (score.times' { finale }). Questions read as ask.*; a stage's game as its
 *  own top level. `paths`: every leaf path, to find shapes the vocabulary misses. */
export function dialsOf(spec: unknown): { hits: string[]; paths: string[] } {
  const V = VOCAB as Record<string, Record<string, unknown>>;
  const hits = new Set<string>();
  const paths = new Set<string>();
  const walk = (x: unknown, p: string) => {
    if (Array.isArray(x)) return x.forEach((y) => walk(y, p));
    if (isObj(x)) {
      if (V[p]) for (const k of Object.keys(x)) if (V[p][k]) hits.add(`${p}=${k}`);
      for (const [k, v] of Object.entries(x)) walk(v, (p ? `${p}.${k}` : k).replace(/^(stages\.)+/, ""));
      return;
    }
    paths.add(p);
    if (V[p] && typeof x === "string" && V[p][x]) hits.add(`${p}=${x}`);
    if (V[p] && x === true) hits.add(`${p}=true`);
  };
  walk(spec, "");
  return { hits: [...hits], paths: [...paths] };
}

/** A rider under a question's control: its kind, and what it's set to (a stake's odds, a share's kind, a shrink's per). */
export type Rider = { kind: "stake" | "double" | "share" | "beat" | "rollover" | "shrink" | "majority" | "rank" | "legs" | "book"; value: string | null };

export interface PageQuestion {
  id: string;
  ask: string;
  points: number | null;
  /** How it's answered: one of the sixteen controls (schema.js's answer kinds). */
  control: string;
  pick: number;
  riders: Rider[];
  /** Asked of each person still in, or of each game of the week; from your team; the pool filtered (a sport's positions). */
  mods: ("eachGame" | "eachPerson" | "fromTeam" | "filter")[];
  lock: string;
  /** When it's asked: once, each episode, every episode, each stage. */
  section: string;
  /** The stage it's in, by name, in a game in stages; else null. */
  stage: string | null;
}

export interface PageStage {
  id: string;
  name: string;
  alongside: boolean;
  main: MainBlock;
}

/** The numbers a page's words read from the spec. */
export interface PageFacts {
  /** How many start (a lineup), how many you hold (a team), a race's target, a bank's start, a captain's times. */
  start: number | null;
  each: number | null;
  raceTo: number | null;
  /** Round e3o: replacements that start with a later stage of the season (Outlast's "Refill at the merge"): its phase, or "halfway" where it's an episode of their own; else null. */
  refill?: string | null;
  /** Its leavers are replaced as you go: no waiver week (game-spec asYouGo). */
  asYouGo?: boolean;
  bank: number | null;
  /** Round e3b: a bank's bonus bets each episode (score.bank.bonus), when it has them. */
  bankBonus?: number | null;
  captainTimes: number | null;
  lives: number | null;
  /** How many right answers save a life in a couch's game (score.saves): one, a third, most or all; null where nothing's shared. */
  saves?: "one" | "third" | "most" | "all" | null;
  /** A survival pool's ledger (round e3p; the user: "nothing tells us what our point balance is nor how to get points"): what a right
   *  pick earns, and the buyback the game makes for you when your lives run out (its cost in points, how many, and until when). */
  perPick: number | null;
  buyback: { times: number; cost: number; before: string | null } | null;
  mulligans: number | null;
  /** docs/PLAN-at-risk.md: the ways out a pool counts, as its words say them ("banished"), or null: anyone who leaves. */
  waysOut: string | null;
  /** How a game in stages ranks overall. */
  overallBy: string | null;
  /** When its moves lock (closes): at the start, daily, weekly, each game. */
  closes: string;
  /** The first cut (rank.cut): when, and how many go. */
  cut: { every: number | null; episode: number | null; phase: string | null; out: number | "half" | null } | null;
  /** How many teams of players, and how many the playoffs take. */
  teams: number | null;
  playoffs: number | null;
  /** The first window whose points multiply (score.times): by how much, and when (an episode, from a phase, the finale). */
  times: { times: number; episode: number | null; phase: string | null; finale: boolean; all?: { times: number; episode: number | null; phase: string | null; finale: boolean }[] } | null;
  /** What scores (score.by: moments, survive, place, answers...), for the kind's words ("how far yours go"); null when unsaid. */
  scoreBy?: string | null;
  /** An Outlast in reverse (score.reverse): the earlier yours go home, the more they score. */
  reverse?: boolean;
  /** An award show's awards played with films and not with picks (ask[0].films). Absent otherwise. */
  films?: true;
  /** Nobody picked twice (get.repeat cycle or never): said before the first pick, not once one's spent. Absent otherwise. */
  fresh?: true;
  /** A game of questions' parlays (score.parlays, A9): each its questions and what being right on all of them multiplies (slice 6). */
  parlays?: { of: string[]; times: number }[] | null;
  /** Bounties (score.bounty): the points one vote-out moves, for the bounty block's head; null without bounties. */
  bounty?: { points: number } | null;
  /** Secret roles (score.roles): the role, and how many of the seats hold one. Absent without them. */
  roles?: { name: string; count: number };
  /** Lane 3 part 2: best ball's n (count.best: your best n count each episode), and an auction's budget (get.order auction). */
  best?: number | null;
  auction?: number | null;
  /** Only some of what happens scores, or each is worth one (score.only, score.hits): points, never fantasy points. Absent otherwise. */
  some?: true;
}

export interface GamePage {
  main: MainBlock;
  /** A game in stages: each, with its own main block; else null. */
  stages: PageStage[] | null;
  questions: PageQuestion[];
  /** Every place the page has, as "kind:id" ("badge:captain", "table:cut"). */
  places: string[];
  /** Dial values with no place: never any (the test fails on one). */
  holes: string[];
  /** How it ranks (total, streak, standing, worth, coop, matchups, weeks, categories, roto; overall for stages) and what you get. */
  rank: string;
  get: string;
  facts: PageFacts;
}

const asks = (s: Obj): Obj[] => (Array.isArray(s.ask) ? (s.ask as Obj[]).filter(isObj) : []);

function questionOf(q: Obj, spec: Obj, stage: string | null): PageQuestion {
  const riders: Rider[] = [];
  const mods: PageQuestion["mods"] = [];
  const settle = isObj(q.settle) ? q.settle : {};
  const multiply = isObj(q.multiply) ? q.multiply : {};
  // Round e3b: a fixed payout (odds a number, what a right stake returns, times) is its own value, never read as even money.
  if (q.wager || q.odds) riders.push({ kind: "stake", value: q.odds === "pool" || q.odds === "likely" ? q.odds : typeof q.odds === "number" ? `x${q.odds}` : "even" });
  if (q.double) riders.push({ kind: "double", value: null });
  if (q.share) riders.push({ kind: "share", value: String(q.share) });
  if (q.beat) riders.push({ kind: "beat", value: null });
  if (q.rollover) riders.push({ kind: "rollover", value: null });
  if (q.shrink) riders.push({ kind: "shrink", value: isObj(q.shrink) && typeof q.shrink.per === "string" ? q.shrink.per : "episode" });
  if (q.book) riders.push({ kind: "book", value: null });
  if (settle.by === "players") riders.push({ kind: "majority", value: null });
  if (q.answer === "confidence" || multiply.on === "rank") riders.push({ kind: "rank", value: null });
  if (q.answer === "ticket") riders.push({ kind: "legs", value: null });
  if (q.each) mods.push(q.each === "game" ? "eachGame" : "eachPerson");
  if (q.from === "team") mods.push("fromTeam");
  const pool = isObj(spec.pool) ? spec.pool : {};
  if (pool.where && pool.where !== "stillIn") mods.push("filter");
  return {
    id: String(q.id ?? ""),
    ask: typeof q.ask === "string" ? askNow(q as { ask: string }) : "",
    points: num(q.points),
    // (A ceremony's ballot has pages of its own: src/new/show/ballot.)
    control: q.awards === true ? "ballot" : String(q.answer ?? "choice"),
    pick: num(q.pick) ?? 1,
    riders,
    mods,
    lock: String(q.closes ?? spec.closes ?? "start"),
    section: String(q.asked ?? "once"),
    stage,
  };
}

/** A spec, compiled to its page. */
export function compileGame(spec: Obj): GamePage {
  const places: string[] = [];
  const holes: string[] = [];
  const put = (kind: PlaceKind | "hole", id: string) => {
    const k = `${kind}:${id}`;
    if (kind === "hole") {
      if (!holes.includes(id)) holes.push(id);
    } else if (!places.includes(k)) places.push(k);
  };
  const stageList = Array.isArray(spec.stages) ? (spec.stages as Obj[]).filter(isObj) : null;
  const stages = stageList?.length ? stageList.map((st, i) => ({ id: String(st.id ?? i + 1), name: String(st.name ?? st.id ?? `Stage ${i + 1}`), alongside: !!st.alongside, game: (isObj(st.game) ? st.game : st) as Obj })) : null;
  const games = stages ? stages.map((s) => s.game) : [spec];
  // The vocabulary's places.
  for (const g of stages ? [spec, ...games] : [spec])
    for (const h of dialsOf(g).hits) {
      const [dial, v] = h.split("=");
      const ps = GRAMMAR[dial]?.[v];
      if (!ps) put("hole", h);
      else for (const [kind, id] of ps) if (kind !== "line" && id) put(kind, id);
    }
  // The pieces the vocabulary leaves to numbers and objects.
  for (const g of games) {
    const sc = isObj(g.score) ? g.score : {};
    const rk = isObj(g.rank) ? g.rank : {};
    const gt = isObj(g.get) ? g.get : {};
    const ex = isObj(g.extras) ? g.extras : {};
    if (sc.lives) put("badge", "saves");
    if (sc.mulligans) {
      put("badge", "saves");
      put("move", "mulligan");
    }
    if (sc.buyback) put("move", "buyback");
    if (sc.captain) {
      put("badge", "captain");
      put("move", "captain");
    }
    if (sc.bounty) {
      put("badge", "bounty");
      put("event", "bounty");
    }
    if (sc.roles) {
      put("badge", "role");
      put("event", "roles");
    }
    if (sc.twist) {
      put("move", "twist");
      put("event", "twist");
    }
    if (sc.times) put("event", "times");
    if (sc.multiply) put("badge", "times");
    if (sc.bank) {
      put("rider", "stake");
      put("table", "bank");
    }
    if (sc.parlays) put("rider", "legs");
    if (sc.reverse) put("table", "reverse");
    if (sc.categories) put("main", "categories");
    if (rk.race) put("main", "race");
    if (rk.cut) {
      put("table", "cut");
      put("event", "cut");
    }
    if (rk.teams) put("table", "teams");
    if (rk.handicap) put("table", "handicap");
    if (gt.across) put("move", "spread");
    if (gt.budget) {
      put("move", "auction");
      put("table", "budget");
    }
    if (gt.groups) put("badge", "group");
    if (gt.second) put("move", "second");
    if (gt.keep) put("move", "keepers");
    // Waivers only where they do something: replacements, add/drops, or waivers that open with a phase (WaiverLogic.enabled's rule,
    // read on the spec). A draft preset carries "no waivers" as an object (replace never, no swaps): E3's Outlast wore a Waivers tag
    // while its Waivers page said "No waivers here".
    const wv = isObj(ex.waivers) ? (ex.waivers as { replace?: string; windows?: { swaps?: number }; from?: unknown }) : null;
    // (A show's swaps in windows only somebody opened by hand are none: there are no windows.)
    const swaps = asYouGo(spec as Partial<GameSpec>) ? !!swapsAsYouGo(spec as Partial<GameSpec>) : (wv?.windows?.swaps ?? 0) > 0;
    if (wv && (wv.replace !== "never" || swaps || !!wv.from)) put("move", "waivers");
    if (g.card && (gt.by === "pick" || gt.by === "draft")) put("main", "weeklyCard");
  }
  // The questions, each with its control, riders, lock and section.
  const questions: PageQuestion[] = [];
  games.forEach((g, i) => {
    for (const q of asks(g)) {
      const qq = questionOf(q, g, stages ? stages[i].name : null);
      questions.push(qq);
      put("control", qq.control);
      for (const r of qq.riders) put("rider", r.kind);
      for (const m of qq.mods) put("control", m);
      put("lock", qq.lock);
    }
  });
  if (questions.length) put("move", "questions");
  // A blind draft or an auction is the draft: its room by the order.
  if ((places.includes("move:blind") || places.includes("move:auction")) && places.includes("move:draft")) places.splice(places.indexOf("move:draft"), 1);
  const main: MainBlock = stages ? "stages" : mainOf(spec);
  put("main", main);
  const stageMains = stages ? stages.map((s) => ({ id: s.id, name: s.name, alongside: s.alongside, main: mainOf(s.game) })) : null;
  for (const s of stageMains ?? []) put("main", s.main);
  const sc = isObj(spec.score) ? spec.score : {};
  const rk = isObj(spec.rank) ? spec.rank : {};
  const gt = isObj(spec.get) ? spec.get : {};
  const count = isObj(spec.count) ? spec.count : {};
  const bank = isObj(sc.bank) ? num(sc.bank.start) : null;
  const captain = isObj(sc.captain) ? num(sc.captain.times) : sc.captain ? 2 : null;
  const race = isObj(rk.race) ? num(rk.race.to) : null;
  const cut0 = Array.isArray(rk.cut) && isObj(rk.cut[0]) ? (rk.cut[0] as Obj) : null;
  const at = cut0 && isObj(cut0.at) ? cut0.at : {};
  return {
    main,
    stages: stageMains,
    questions,
    places,
    holes,
    rank: typeof rk.by === "string" ? rk.by : isObj(spec.overall) ? "overall" : "total",
    get: typeof gt.by === "string" ? gt.by : "none",
    facts: {
      start: num(count.start),
      each: num(gt.each),
      raceTo: race,
      ...(asYouGo(spec as Partial<GameSpec>) ? { asYouGo: true } : {}),
      refill: isObj(spec.extras) && isObj((spec.extras as Obj).waivers) && isObj(((spec.extras as Obj).waivers as Obj).from) ? String((((spec.extras as Obj).waivers as Obj).from as Obj).phase ?? "") || "halfway" : null,
      bank,
      ...(isObj(sc.bank) && num(sc.bank.bonus) ? { bankBonus: num(sc.bank.bonus) } : {}),
      captainTimes: captain,
      lives: num(sc.lives),
      ...(rk.by === "coop" ? { saves: sc.saves === "third" || sc.saves === "most" || sc.saves === "all" ? sc.saves : "one" } : {}),
      perPick: sc.by === "survive" ? (num(sc.points) ?? 1) : null,
      buyback: isObj(sc.buyback)
        ? {
            times: num(sc.buyback.times) ?? 1,
            cost: num(sc.buyback.cost) ?? (sc.by === "survive" ? (num(sc.points) ?? 1) : 1),
            before: isObj(sc.buyback.before) ? (typeof sc.buyback.before.phase === "string" ? sc.buyback.before.phase : num(sc.buyback.before.episode) != null ? `Ep ${num(sc.buyback.before.episode)}` : null) : null,
          }
        : null,
      mulligans: num(sc.mulligans),
      waysOut: sc.by === "survive" && Array.isArray(sc.ways) && sc.ways.length ? sc.ways.map((x) => String(x).toLowerCase()).join(" or ") : null,
      overallBy: isObj(spec.overall) && typeof spec.overall.by === "string" ? spec.overall.by : null,
      closes: typeof spec.closes === "string" ? spec.closes : "start",
      cut: cut0 ? { every: num(at.every), episode: num(at.episode), phase: typeof at.phase === "string" ? at.phase : null, out: cut0.out === "half" ? "half" : num(cut0.out) } : null,
      teams: isObj(rk.teams) ? num(rk.teams.of) : null,
      playoffs: isObj(rk.playoffs) ? num(rk.playoffs.teams) : null,
      times: timesOf(sc.times),
      scoreBy: typeof sc.by === "string" ? sc.by : null,
      reverse: sc.reverse === true,
      ...(asks(spec)[0]?.awards === true && asks(spec)[0].films ? { films: true as const } : {}),
      ...(gt.by === "pick" && (gt.repeat === "cycle" || gt.repeat === "never") && !(startOf(spec) !== null && startOf(spec) === endOf(spec)) ? { fresh: true as const } : {}),
      parlays: Array.isArray(sc.parlays) ? (sc.parlays as { of?: unknown; times?: unknown }[]).filter((x) => Array.isArray(x?.of)).map((x) => ({ of: (x.of as unknown[]).filter((y): y is string => typeof y === "string"), times: typeof x.times === "number" ? x.times : 2 })) : null,
      bounty: isObj(sc.bounty) && typeof sc.bounty.points === "number" ? { points: sc.bounty.points } : null,
      ...(isObj(sc.roles) ? { roles: { name: typeof sc.roles.name === "string" ? sc.roles.name : ROLES.name, count: num(sc.roles.count) ?? ROLES.count } } : {}),
      best: num(count.best),
      ...(sc.by === "moments" && (sc.only !== undefined || sc.hits !== undefined) ? { some: true as const } : {}),
      auction: gt.order === "auction" && isObj(gt.budget) ? num(gt.budget.total) : null,
    },
  };
}

/** The first window a spec's points multiply in (score.times: a list, or one). */
function timesOf(t: unknown): PageFacts["times"] {
  const one = (w: Obj) => {
    const from = isObj(w.from) ? w.from : {};
    return { times: num(w.times)!, episode: num(w.episode) ?? num(from.episode), phase: typeof w.phase === "string" ? w.phase : typeof from.phase === "string" ? from.phase : null, finale: !!w.finale };
  };
  // Every multiplied stretch the spec names (lane 4, A19: "Ep 1 and the finale count double"), the first kept as before.
  const all = (Array.isArray(t) ? t : [t]).filter((w): w is Obj => isObj(w) && num(w.times) !== null).map(one);
  return all.length ? { ...all[0], all } : null;
}

/** Whether a page has a place ("badge", "captain"). */
export const has = (p: Pick<GamePage, "places">, kind: PlaceKind, id: string) => p.places.includes(`${kind}:${id}`);

/** The answer controls (schema.js's answer kinds), each drawn by the page and the questions sheet. */
export const CONTROLS = ["person", "group", "yesNo", "number", "overUnder", "choice", "calls", "order", "confidence", "chips", "split", "pairs", "side", "bracket", "trivia", "see", "ballot", "ticket"] as const;
