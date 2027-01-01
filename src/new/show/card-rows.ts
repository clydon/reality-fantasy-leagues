import type { GameView } from "../data";
import { awardsOf, firstName, num, plural, playsOf, signed, type GlanceM, type GPerson } from "@/lib/game/glance";
import { episodesWon } from "@/lib/game/page-parts";
import { someNamed, teamNamed } from "@/lib/game/people-named";
import { aheadWords } from "@/lib/game/level-split";
import { playoffRun, runTail } from "@/lib/game/playoff-runs";

// The Games tab's card opened (lane 7 part 16; docs/design-round/l7-p16-card-shape.md): one list, a row a person in the order that wins the
// game, each carrying their night. Pure: tests/card-rows.test.js; drawn by card-open.tsx.

type Cast = GameView["cast"][number];
type Square = GameView["plays"]["rows"][string][number];

/** One of someone's that night: a starter, a pick, one of theirs still in, somebody they hold. */
export interface CardPlay {
  id: string;
  name: string;
  photo: string | null;
  /** Its number, already said ("+2.5", "$38"); null where the game gives it none. */
  amount: string | null;
  up: boolean;
  /** Gone home in (or by) that episode: greyed. */
  gone: boolean;
  /** Said after the name ("stayed", "went home"). */
  word: string | null;
  /** The place they fill where the game asks one from each. */
  tag: { word: string; colour?: string | null } | null;
  /** Yours only: what scored, "went on a journey +2, sat out −1". */
  why: string | null;
}

export interface CardRow {
  p: GPerson;
  /** Null where nobody's placed. */
  place: number | null;
  plays: CardPlay[];
  /** Their night in words, where faces don't say it ("beat Sam, 5.5 to 4", "lost a life", "no lineup"). */
  words: string | null;
  /** What the night gave them; null where the last column says it, or it gave nothing countable. */
  night: { text: string; up: boolean } | null;
  value: string;
  lives: { left: number; of: number } | null;
  /** "Out after Ep 4". */
  out: string | null;
  /** How far along a race they are, 0 to 1. */
  share: number | null;
  /** Yours only: who scored on the bench, or what a pool still lets you spend. */
  bench: string | null;
  /** Level with the next row down, placed above it: what split them ("ahead on points"). */
  split: string | null;
}

export interface CardTeam {
  id: string;
  names: string;
  place: number;
  night: { text: string; up: boolean } | null;
  value: string;
  yours: boolean;
}

export interface CardList {
  /** The last column in what wins the game. */
  head: string;
  /** The night column's head, "Ep 5"; null where no row has one. */
  nightHead: string | null;
  groups: { team: CardTeam | null; rows: CardRow[] }[];
}

const and = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const r2 = (n: number) => Math.round(n * 100) / 100;
const said = (n: number) => (n === 0 ? "0" : signed(n));
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const money = (n: number) => `${n < 0 ? "−" : ""}$${num(Math.abs(n))}`;
/** "You" first, then the rest as they stand. */
const youFirst = <T extends { you: boolean }>(xs: T[]) => [...xs].sort((a, b) => Number(b.you) - Number(a.you));
const sayOf = (p: { you: boolean; name: string }, watcher = false) => (p.you && !watcher ? "You" : firstName(p.name));

/** The last column's head, in what wins the game. */
export function valueHead(gl: Pick<GlanceM, "design">, g: Pick<GameView, "page" | "coop">): string {
  const v = gl.design.value;
  if (g.coop) return "Right";
  if (gl.design.goal === "alive" && g.page.facts.lives) return "Lives";
  if (g.page.facts.bank != null) return "Bank";
  return v === "weeks" ? "Won" : v === "record" ? "Won" : v === "streak" ? "In a row" : v === "worth" ? "Worth" : v === "lines" ? "Lines" : v === "calls" ? "Right" : "Points";
}

/** Someone's standing in the last column. */
export function valueText(gl: Pick<GlanceM, "design">, g: Pick<GameView, "page">, p: GPerson): string {
  const v = gl.design.value;
  // (The games won are what orders it; who's lost and tied is on the page.)
  if (v === "record") return `${p.record?.wins ?? 0}`;
  if (v === "worth") return money(p.value);
  // A bank is whole, as the line over it says it ("Bank 1,047").
  if (g.page.facts.bank != null) return Math.round(p.value).toLocaleString("en-US");
  return num(p.value);
}

/** An over or under the whole game is (one question, asked once): its id, its line and what it counts, from the question's own words
 *  ("Idols played this season: over or under 6.5?"). Null for any other game. */
export function overUnderOf(g: Pick<GameView, "page">): { id: string; line: number; what: string | null } | null {
  const q = g.page.questions.length === 1 ? g.page.questions[0] : null;
  const line = q?.control === "overUnder" && q.section === "once" ? /over or under (\d+(?:\.\d+)?)/i.exec(q.ask)?.[1] : null;
  return line ? { id: q!.id, line: Number(line), what: /^(.+?)(?: this season)?:\s/.exec(q!.ask)?.[1] ?? null } : null;
}

/** How often a moment has happened as far as you've seen, from everyone's weeks. */
export function momentCount(g: Pick<GameView, "castWeeks">, moment: string): number | null {
  const m = g.castWeeks?.moments;
  const at = m?.keys.indexOf(moment) ?? -1;
  if (!m) return null;
  return Object.values(m.of).reduce((n, weeks) => n + weeks.reduce((k, w) => k + (w ?? []).reduce((j, x) => j + (x[0] === at ? x[2] : 0), 0), 0), 0);
}

/** Who went home in episode `n`; a winner or a finalist never "went home" (exits.ts). */
export const wentHome = (g: Pick<GameView, "cast">, n: number): Cast[] => g.cast.filter((c) => c.left && !c.won && c.knocked !== false && c.out === n);

/** The night in one line, first in the card (A1): the exits where they decide it, who won it, the start only one of you made. */
export function happened(gl: GlanceM, g: GameView, n: number, o: { name: (c: Cast) => string; ep: string; watcher?: boolean }): string | null {
  // Not in a game of trivia: the round still to play asks it ("Alexis and Linnea went home" over "Who went home in Episode 5?").
  if (g.page.questions.some((q) => q.control === "trivia")) return null;
  const gone = wentHome(g, n);
  const k = gl.design.compare;
  const exits = gone.length ? `${and(gone.map(o.name))} went home` : "Nobody went home";
  if (g.page.facts.scoreBy === "place") {
    if (!gone.length) return exits;
    const whose = gl.field.filter((p) => gone.some((c) => (g.plays.rows[p.playerId]?.find((s) => s.episode === n)?.left ?? []).includes(c.id)));
    // Each with whose they were ("Alexis went home off Riley's team · Linnea off nobody's").
    if (!whose.length) return `${exits} · off nobody's team`;
    const ownersOf = (c: Cast) => youFirst(gl.field.filter((p) => (g.plays.rows[p.playerId]?.find((s) => s.episode === n)?.left ?? []).includes(c.id))).map((p) => (p.you && !o.watcher ? "your" : `${p.first}'s`));
    if (gone.length === 1) return `${exits} · off ${and(ownersOf(gone[0]))} ${whose.length > 1 ? "teams" : "team"}`;
    return `${and(gone.map((c) => { const w = ownersOf(c); return w.length ? `${o.name(c)} (${and(w.map((x) => (x === "your" ? "yours" : x)))})` : o.name(c); }))} went home`;
  }
  if (k === "picked" || k === "said" || k === "called") return exits;
  if (gl.design.value === "weeks") {
    const w = episodesWon(g).find((x) => x.episode === n);
    const who = youFirst(gl.field.filter((p) => w?.winners.includes(p.playerId))).map((p) => sayOf(p, o.watcher));
    return who.length ? `${someNamed(who)} won ${o.ep}` : `Nobody won ${o.ep}`;
  }
  if (gl.design.value === "record" || gl.design.value === "worth" || g.page.main === "card") return null;
  const lone = awardsOf(g, playsOf(gl, g, n)).find((a) => a.tag === "Only one")?.text.replace(/ \(([^)]+)\)$/, " · $1") ?? null;
  return lone && o.watcher ? lone.replace(/^Only you /, `Only ${gl.field.find((p) => p.you)?.first ?? "one"} `) : lone;
}

/** A head to head's night, from its square: "beat Sam, 5.5 to 4". */
function matchWords(g: GameView, sq: Square | undefined, watcher: boolean): string {
  const r = sq?.result;
  if (!r) return "sat it out";
  const them = g.table.find((x) => x.playerId === r.against || x.side?.id === r.against);
  const who = r.median ? "the middle score" : them ? (them.you && !watcher ? "you" : firstName(them.name)) : r.against;
  if (!who) return "sat it out";
  if (r.r === "T") return `tied ${who}, ${num(r.us)} each`;
  return `${r.r === "W" ? "beat" : "lost to"} ${who}, ${num(r.us)} to ${num(r.them ?? 0)}`;
}

/** What a pool still lets you spend: "a mulligan and a buyback left"; null once they're gone, or for a pool with none. */
function extrasLeft(g: GameView): string | null {
  const t = g.twists?.pool;
  if (!t || t.out != null) return null;
  const say = (n: number, one: string) => (n > 0 ? (n === 1 ? `a ${one}` : `${n} ${one}s`) : null);
  const list = [say(t.mulligans ?? 0, "mulligan"), say(t.buybacks?.left ?? 0, "buyback")].filter((x): x is string => !!x);
  return list.length ? `${and(list)} left` : null;
}

/** Why one of yours scored, each with what it paid or cost ("won the Reward challenge +1.5, sat out a challenge −0.5"); one alone has the
 *  number beside the name. */
const whyOf = (why: string[], pts?: number[]) => why.map((w, i) => `${lower(w)}${pts && why.length > 1 ? ` ${said(pts[i] ?? 0)}` : ""}`).join(", ");

/** The same person in two reads (a stage's seats are its own): by account, else by seat. */
const same = (a: GPerson, b: GPerson) => (a.userId && b.userId ? a.userId === b.userId : a.playerId === b.playerId);

export interface CardListIn {
  /** The game whose table it is (a game in stages: its overall). */
  whole: GameView;
  wholeGl: GlanceM;
  /** The game (or the stage) that played episode `n`: whose plays each row carries. */
  played: GameView;
  playedGl: GlanceM;
  n: number;
  /** An episode's short name ("Ep 5"). */
  ep: (n: number) => string;
  /** The final table: no night. */
  over: boolean;
  watcher?: boolean;
  name: (c: Cast) => string;
}

/** The list. */
export function cardList({ whole, wholeGl, played, playedGl, n, ep, over, watcher = false, name }: CardListIn): CardList {
  const outlast = played.page.facts.scoreBy === "place";
  const compare = playedGl.design.compare;
  const nights = over ? [] : playsOf(playedGl, played, n);
  const lives = wholeGl.design.goal === "alive" ? (whole.page.facts.lives ?? null) : null;
  const v = wholeGl.design.value;
  const banked = whole.page.facts.bank != null;
  const market = v === "worth";
  const worth = whole.season?.worth ?? null;
  const wi = worth?.episodes.indexOf(n) ?? -1;
  // A streak, a record and lives are said whole by the last column and the row's own words: no number beside them.
  const noNight = over || v === "streak" || v === "record" || !!lives || !!whole.coop;
  const cast = (id: string) => played.cast.find((c) => c.id === id);
  const goneBy = (c: Cast | undefined) => !!c?.left && !c.won && c.finish !== "end" && (c.out ?? 99) <= n;
  const play = (id: string, more: Partial<CardPlay> = {}): CardPlay => {
    const c = cast(id);
    return { id, name: c ? name(c) : "", photo: c?.photo ?? null, amount: null, up: false, gone: goneBy(c), word: null, tag: played.season?.places?.[id] ?? null, why: null, ...more };
  };
  const nightOf = (p: GPerson): number | null => {
    if (market) return p.week;
    if (played !== whole) return nights.find((r) => same(r.person, p))?.total ?? null;
    return p.week ?? played.plays.rows[p.playerId]?.find((s) => s.episode === n)?.points ?? null;
  };
  const rowOf = (p: GPerson): CardRow => {
    const cutAt = whole.season?.cutAt?.[p.playerId] ?? p.row.outAt ?? null;
    const row: CardRow = {
      p,
      // Someone who's out isn't placed while it's on: "Out after Ep 8" says it.
      place: whole.coop || (p.out && !over) ? null : p.place,
      plays: [],
      words: null,
      night: null,
      value: valueText(wholeGl, whole, p),
      lives: lives ? { left: Math.max(0, p.lives ?? 0), of: lives } : null,
      out: p.out ? (cutAt != null ? `Out after ${ep(cutAt)}` : "Out") : null,
      share: whole.page.facts.raceTo ? Math.max(0, Math.min(1, p.value / whole.page.facts.raceTo)) : null,
      bench: null,
      split: playoffRun(whole.matchups?.playoffs, p.row.side?.id ?? p.playerId) ? runTail(playoffRun(whole.matchups?.playoffs, p.row.side?.id ?? p.playerId)!) : p.row.split && !whole.coop && !whole.teams?.set && !(p.out && !over) && !p.record?.seed ? aheadWords(p.row.split) : null,
    };
    if (whole.coop) {
      const nights = (whole.coop.nights ?? []).map((x) => ({ n: x.episode, a: x.answers.find((a) => a.seat === p.playerId) }));
      const settled = nights.filter((x) => x.a && x.a.right !== null && !x.a.guessed);
      const here = nights.find((x) => x.n === n)?.a ?? null;
      const ids = (Array.isArray(here?.answer) ? here.answer : [here?.answer]).filter((x): x is string => typeof x === "string" && !!cast(x));
      row.value = `${settled.filter((x) => x.a!.right).length} of ${settled.length}`;
      // (Of several named, the word is the night's, on the first: which of them it was isn't known here.)
      if (ids.length) row.plays = ids.map((id, i) => play(id, { gone: false, word: i || here!.right == null ? null : here!.right ? "right" : "wrong" }));
      else row.words = here ? (here.right ? "right" : "wrong") : "no answer";
      return row;
    }
    // Out before that night: how it ended for them, and nothing of the night's.
    if (over || (p.out && cutAt != null && cutAt < n)) return row;
    if (!noNight) {
      const d = nightOf(p);
      if (d != null) row.night = { text: market ? (d ? `${d > 0 ? "+" : "−"}$${num(Math.abs(d))}` : "0") : said(banked ? Math.round(d) : r2(d)), up: d > 0 };
    }
    const here = nights.find((r) => same(r.person, p));
    const sq = played.plays.rows[here?.person.playerId ?? p.playerId]?.find((s) => s.episode === n);
    if (outlast) {
      const left = new Set(sq?.left ?? []);
      const before = played.plays.rows[here?.person.playerId ?? p.playerId]?.find((s) => s.episode === n - 1);
      // Somebody new brings what they'd earned: part of the night's number, so said.
      const fresh = (id: string) => !!before?.held && !before.held.includes(id) && !(before.left ?? []).includes(id);
      row.plays = (sq?.held ?? here?.person.team ?? []).map((id) => play(id, { gone: left.has(id), word: left.has(id) ? "went home" : fresh(id) ? "new" : null }));
      if (!row.plays.length) row.words = "nobody left";
      return row;
    }
    const pk = here?.person.picks.find((k) => k.episode === n) ?? null;
    if (compare === "picked" || (v === "record" && played.page.get === "pick")) {
      const one = (id: string, ok: boolean | null) => play(id, { gone: ok === false, word: ok == null ? null : ok ? "stayed" : "went home" });
      if (pk?.castawayId) row.plays.push(one(pk.castawayId, pk.correct));
      if (pk?.second?.id) row.plays.push(one(pk.second.id, pk.second.void ? null : pk.second.correct));
      const cost = !pk ? null : typeof pk.boughtBack === "number" ? `bought back in for ${plural(pk.boughtBack, "point")}` : pk.forgiven ? "saved by the mulligan" : pk.lifeLost ? "lost a life" : null;
      row.words = v === "record" ? matchWords(played, sq, watcher) : row.plays.length ? cost : cost ? `no pick, ${cost}` : "no pick";
      if (p.you && !watcher) row.bench = extrasLeft(played);
      return row;
    }
    if (v === "record") row.words = matchWords(played, sq, watcher);
    if (market) {
      row.plays = p.team.map((id) => play(id, { amount: money(worth?.prices[id]?.[wi] ?? whole.market?.price[id]?.now ?? 0) }));
      const cash = worth?.cash[p.playerId] ?? 0;
      row.words = cash > 0 ? `${money(cash)} in cash` : null;
      return row;
    }
    if (compare === "said" || compare === "called" || played.page.main === "card") return row;
    const mine = p.you && !watcher;
    // Head to head: everyone's result; the starters are yours' to read here, the matchup's sheet has both sides'.
    if (v === "record" && !mine) return row;
    const wk = here?.person.row.weeks.find((w) => w.episode === n);
    row.plays = (here?.plays ?? []).map((y) => {
      const s = wk?.started.find((z) => z.id === y.id);
      // (A night of goals says what each hit in its own part under the list.)
      const why = mine && s && !played.season?.goals ? whyOf(s.why, s.whyPts) : "";
      // The same castaway pays people differently where one made them captain: said on the row that did.
      const cap = wk?.captain?.id === y.id && wk.captain.times > 1 ? `captain ×${num(wk.captain.times)}` : null;
      return play(y.id, { amount: said(y.pts), up: y.pts > 0, word: cap, why: why || null });
    });
    if (!row.plays.length && !row.words) row.words = played.lineup || here?.bench.length || played.page.facts.start ? "no lineup" : played.page.get === "pick" ? "no pick" : "nobody scored";
    if (mine && here) {
      const best = here.bench.filter((b) => b.pts > 0).sort((a, b) => b.pts - a.pts);
      row.bench = best.length ? `${best.map((b) => `${play(b.id).name} ${signed(b.pts)}`).join(", ")} on your bench` : null;
    }
    return row;
  };
  const head = valueHead(wholeGl, whole);
  const T = whole.teams?.set ? whole.teams.teams.filter((t) => t.members.length) : [];
  if (T.length > 1) {
    const mean = whole.teams!.score === "mean";
    const groups = [...T].sort((a, b) => a.place - b.place).map((t) => {
      const people = wholeGl.field.filter((p) => t.members.includes(p.playerId)).sort((a, b) => b.total - a.total);
      const sum = people.reduce((m, p) => m + (nightOf(p) ?? 0), 0);
      const d = r2(mean ? sum / Math.max(1, people.length) : sum);
      return {
        team: { id: t.id, names: teamNamed(youFirst(people).map((p) => sayOf(p, watcher))), place: t.place, night: noNight ? null : { text: said(d), up: d > 0 }, value: num(t.points), yours: !watcher && people.some((p) => p.you) },
        rows: people.map((p) => ({ ...rowOf(p), place: null })),
      };
    });
    return { head: mean ? "Average" : head, nightHead: noNight ? null : ep(n), groups };
  }
  const rightOf = (r: CardRow) => Number(r.value.split(" ")[0]);
  const rows = whole.coop ? wholeGl.byPlace.map(rowOf).sort((a, b) => rightOf(b) - rightOf(a)) : wholeGl.byPlace.map(rowOf);
  return { head, nightHead: rows.some((r) => r.night) ? ep(n) : null, groups: [{ team: null, rows }] };
}

/** The rows shown of a long list: the leader, you and your neighbours, up to six. */
export function shownRows(rows: CardRow[], max = 6): CardRow[] {
  if (rows.length <= max) return rows;
  const mine = rows.findIndex((r) => r.p.you);
  const keep = new Set<number>([0, mine - 1, mine, mine + 1].filter((i) => i >= 0 && i < rows.length));
  for (let i = 0; keep.size < max && i < rows.length; i++) keep.add(i);
  return rows.filter((_, i) => keep.has(i));
}

/** Who has moved for the next episode, one line (A8), in the move's own word: "Ep 6: everyone has picked", "Ep 6: Riley and Jordan are set ·
 *  you and Sam aren't yet". */
export function nextWords(p: { label: string; people: { playerId: string; name: string; done: boolean }[] }, you: string | null, ep: string): string {
  const picked = p.label === "picked";
  const list = (xs: typeof p.people) => someNamed(youFirst(xs.map((x) => ({ you: x.playerId === you, name: x.name }))).map((x) => (x.you ? "you" : firstName(x.name))));
  const done = p.people.filter((x) => x.done);
  const not = p.people.filter((x) => !x.done);
  if (!not.length) return `${ep}: ${picked ? "everyone has picked" : "everyone's set"}`;
  if (!done.length) return `${ep}: ${picked ? "nobody has picked yet" : "nobody's set yet"}`;
  const many = (n: number, xs: typeof p.people) => n > 1 || xs[0]?.playerId === you;
  const did = (xs: typeof p.people) => (picked ? (many(xs.length, xs) ? "have picked" : "has picked") : many(xs.length, xs) ? "are set" : "is set");
  const didnt = (xs: typeof p.people) => (picked ? (many(xs.length, xs) ? "haven't yet" : "hasn't yet") : many(xs.length, xs) ? "aren't yet" : "isn't yet");
  if (p.people.length > 6) return `${ep}: ${done.length} of ${p.people.length} ${did(done)}${not.some((x) => x.playerId === you) ? ` · you ${picked ? "haven't" : "aren't"} yet` : ""}`;
  return `${ep}: ${list(done).replace(/^you\b/, "You")} ${did(done)} · ${list(not)} ${didnt(not)}`;
}
