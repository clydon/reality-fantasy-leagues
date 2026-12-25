import { someNamed } from "./people-named";
import { fieldIn, leadingIn, sameForAll, sharedIn, tiedIn, winnersOf, winsIn, type Between, type Won, type WonGame, type WonRun, type Wins, type WinRow } from "./whos-won";

// What Who's won says (docs/design-round/whos-won.md), in one place, so the page and every row that opens it say the same: who's won the most and of how
// many, how a game went, where you come, who's beaten whom, and who's ahead in what's still on. `me`: whoever's reading, in the read's own numbers (-1: not
// in any of it). Pure; tests/whos-won.test.js.

const nth = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;
const GAMES: [string, string] = ["game", "games"];
/** "both games", "all 7 games". */
const allOf = (n: number, [, many]: [string, string]) => `${n === 2 ? "both" : `all ${n}`} ${many}`;
/** "once", "twice", "4 times". */
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const low = (s: string) => s.replace(/^You\b/, "you");
/** "one", then the number: "won one", "won 2". */
const one = (n: number) => (n === 1 ? "one" : String(n));

export const meIn = (w: Won, id: string): number => w.people.findIndex((p) => p.id === id);
export const called = (w: Won, i: number, me: number): string => (i === me ? "You" : w.people[i].name);
const youFirst = (ids: number[], me: number) => [...ids].sort((a, b) => Number(b === me) - Number(a === me));
/** "Riley", "You and Riley", "You, Riley and 2 more". */
export const namesOf = (w: Won, ids: number[], me: number): string => someNamed(youFirst(ids, me).map((i) => called(w, i, me)));
/** "Riley has", "You've", "You and Riley have". */
const whoHas = (w: Won, ids: number[], me: number) => (ids.length === 1 && ids[0] === me ? "You’ve" : `${namesOf(w, ids, me)} ${ids.length > 1 ? "have" : "has"}`);
const are = (ids: number[], me: number) => (ids.length > 1 || ids[0] === me ? "’re" : "’s");

// ---------- one game ----------

/** How a finished game was won, after who won it has been said: modules.ts endHowOf's words without the "won" ("won by 6 points" is "by 6 points", "won ·
 *  last one standing" its end, "won the final" "in the final"). Null where nothing but the winner's name says it. */
export const byWords = (how: string | null | undefined): string | null => how?.replace(/^won\s*·\s*/, "").replace(/^won\s+/, "").replace(/^the /, "in the ") || null;
/** The two as one line: "Riley won by 6 points", or, where it wants a pause, "Riley won, last one standing". */
export const sayHow = (said: string, by: string | null | undefined): string => (by ? `${said}${/^(by|with|in) /.test(by) ? " " : ", "}${by}` : said);
/** Who won a game: "Riley won", "Riley won again", "You and Riley shared it", "Nobody scored", "You all won it, together". */
export function wonWords(w: Won, g: WonGame, me: number): string {
  if (g.together) return g.together === "won" ? "You all won it, together" : g.together === "lost" ? "The show beat all of you" : "It ended undecided";
  const ids = winnersOf(g);
  if (!ids.length) return "Nobody scored";
  if (sharedIn(g)) return `${namesOf(w, ids, me)} shared it`;
  return `${namesOf(w, ids, me)} won${g.twice ? " again" : ""}`;
}
/** The same with how: "Riley won by 4 points", "Riley won, last one standing". */
export const wonLine = (w: Won, g: WonGame, me: number): string => sayHow(wonWords(w, g, me), g.nobody ? null : g.how);
/** The game, and how it was won: "Couch Cup by 4 points", "Couch Cup, last one standing". */
export const howLine = (g: WonGame): string => sayHow(g.name, g.nobody ? null : g.how);

/** A row read aloud: "Couch Cup, Survivor 51: Riley 1st, Sam 2nd, you 3rd". */
export function rowSays(w: Won, g: WonGame, me: number): string {
  const head = `${g.name}, ${[w.bands.find((b) => b.id === g.band)?.name, g.on].filter(Boolean).join(", ")}`;
  if (g.together || g.nobody) return `${head}: ${wonWords(w, g, me).replace(/^./, (c) => c.toLowerCase())}`;
  const places = [...new Set(g.at.filter((p): p is number => p !== null))].sort((a, b) => a - b);
  const said = places.map((p) => {
    const ids = youFirst(g.at.flatMap((x, i) => (x === p ? [i] : [])), me);
    return `${low(ids.map((i) => called(w, i, me)).join(" and "))} ${ids.length > 1 && tiedIn(g, ids[0]) ? "tied " : ""}${nth(p)}`;
  });
  return `${head}: ${said.join(", ")}`;
}

/** A band's one-week games read aloud: "Weekly Pick'em, NFL 2026, 17 weeks: you won 5, Riley won 6". */
export const runSays = (w: Won, r: WonRun, ids: number[], me: number): string =>
  `${r.name}, ${w.bands.find((b) => b.id === r.band)?.name}, ${count(r.games.length, r.part)}: ${ids.filter((i) => r.played[i]).map((i) => `${low(called(w, i, me))} won ${r.games.filter((g) => g.who.includes(i)).length}`).join(", ")}`;

// ---------- the page's sentence ----------

export interface Head {
  /** Whoever it's about, you first: their faces beside it. */
  top: number[];
  head: string;
  line: string | null;
}

/** What one of the counted games is: a game, or a week where only those have finished and they're all of a kind. */
const partOf = (w: Won, s: Wins): [string, string] => (s.short && w.runs.length === 1 ? w.runs[0].part : GAMES);

/** What isn't in anybody's number on the couch, so the numbers still add up to how many there were. */
function rest(w: Won, s: Wins, me: number): string[] {
  const mine = s.shared === 1 && !s.short && w.games.some((g) => sharedIn(g) && winnersOf(g).includes(me));
  const bots = s.gone.filter((g) => g.gone === "bot").reduce((n, g) => n + g.won, 0);
  const left = s.gone.filter((g) => g.gone === "left");
  // Somebody who's only in the game with them is said as anybody is, by name.
  const others = s.gone.filter((g) => g.gone === "guest");
  return [
    s.shared ? (mine ? "You shared one." : s.shared === 1 ? "One was shared." : `${s.shared} were shared.`) : "",
    s.teams ? (s.teams === 1 ? "One was a team’s." : `${s.teams} were teams’.`) : "",
    s.together ? `You played ${one(s.together)} together.` : "",
    s.nobody ? (s.short ? `Nobody won ${one(s.nobody)}.` : `Nobody scored in ${one(s.nobody)}.`) : "",
    bots ? `Bots won ${one(bots)}.` : "",
    ...left.slice(0, 2).map((l) => `${l.name}, who’s left, won ${one(l.won)}.`),
    left.length > 2 ? `${left.length - 2} more who’ve left won ${one(left.slice(2).reduce((n, l) => n + l.won, 0))}.` : "",
    ...others.slice(0, 2).map((g) => `${g.name} won ${one(g.won)}.`),
    others.length > 2 ? `${others.length - 2} more won ${one(others.slice(2).reduce((n, g) => n + g.won, 0))}.` : "",
  ].filter(Boolean);
}

/** Who's won the most, and of how many: "Riley has won the most", "4 of 7 games. You've won 2." */
export function headOf(w: Won, me: number): Head {
  const s = winsIn(w);
  if (!s.total) {
    const rows = leadingIn(w);
    const lead = rows.filter((r) => r.won && r.won === rows[0].won).map((r) => r.i);
    // One season on says it in its own row, right under the faces.
    const more = new Set(w.on.map((g) => g.band)).size > 1;
    const line = !more ? null : !lead.length ? "Nobody’s ahead yet." : `${namesOf(w, lead, me)}${are(lead, me)} ahead in ${rows[0].won === w.on.length ? (w.on.length === 2 ? "both" : `all ${w.on.length}`) : `${rows[0].won} of ${w.on.length}`} so far.`;
    return { top: [], head: "Nobody’s won one yet", line };
  }
  const part = partOf(w, s);
  const most = s.rows[0]?.won ?? 0;
  const top = most ? s.rows.filter((r) => r.won === most).map((r) => r.i) : [];
  const mine = s.rows.find((r) => r.i === me);
  const also = [mine && !top.includes(me) ? `You’ve won ${mine.won ? one(mine.won) : "none"}.` : !mine && s.rows.length ? "You haven’t finished one." : "", ...rest(w, s, me)].filter(Boolean);
  const said = (head: string, of?: string): Head => ({ top: youFirst(top, me), head, line: [of, ...also].filter(Boolean).join(" ") || null });
  // The only one there's been: it's that game's story.
  if (s.total === 1) {
    const g = w.games[0];
    const week = s.short ? w.runs[0].games[0] : null;
    const name = g ? g.name : w.runs[0].name;
    const ids = week ? week.who : winnersOf(g);
    const head = g?.together ? (g.together === "won" ? `You all won ${name}` : g.together === "lost" ? "The show beat all of you" : `${name} ended undecided`) : ids.length ? `${namesOf(w, ids, me)} ${week ? (ids.length > 1 ? "shared" : "won") : sharedIn(g) ? "shared" : "won"} ${name}` : "Nobody’s won one yet";
    return { top: youFirst(ids, me), head, line: ids.length || g?.together ? "It’s the only one finished." : `Nobody ${week ? "won" : "scored in"} ${name}.` };
  }
  if (!top.length) return said("Nobody’s won one yet", `${s.total} finished.`);
  const who = namesOf(w, top, me);
  const each = `${most} each, of ${count(s.total, part)}.`;
  // Somebody with no column won more: it isn't the most of all, and says so.
  const bots = s.gone.filter((g) => g.gone === "bot").reduce((n, g) => n + g.won, 0);
  if (Math.max(bots, ...s.gone.map((g) => (g.gone === "bot" ? 0 : g.won))) > most) return said(`${whoHas(w, top, me)} won ${most}${top.length > 1 ? " each," : ""} of ${s.total}`, "The most on the couch.");
  if (top.length === 1 && most === s.total) return said(`${whoHas(w, top, me)} won ${allOf(s.total, part)}`);
  if (top.length > 1 && top.length === s.rows.length) return said(top.length > 2 ? (top.includes(me) ? "You’re all level" : "Everybody’s level") : top.includes(me) ? "You’re level" : `${who} are level`, each);
  return said(`${whoHas(w, top, me)} won the most`, top.length > 1 ? each : `${most} of ${count(s.total, part)}.`);
}

/** The page's row anywhere else, in a few words: "Riley, 4 of 7", "You and Riley, 2 each of 5", "Nobody yet". */
export function doorOf(w: Won, me: number): string {
  const s = winsIn(w);
  const most = s.rows[0]?.won ?? 0;
  if (!most) return s.total ? (s.together === s.total ? "Together" : "Nobody here yet") : "Nobody yet";
  const top = s.rows.filter((r) => r.won === most).map((r) => r.i);
  return `${namesOf(w, top, me)}${s.total === 1 ? "" : `, ${most}${top.length > 1 ? " each" : ""} of ${s.total}`}`;
}
/** The same as a sentence: "Riley has won the most, 4 of 7". */
export function doorLine(w: Won, me: number): string {
  const s = winsIn(w);
  const h = headOf(w, me);
  const most = s.rows[0]?.won ?? 0;
  return /the most$/.test(h.head) ? `${h.head}, ${most}${h.top.length > 1 ? " each" : ""} of ${s.total}` : h.head;
}

// ---------- you ----------

/** "You've won 2 of 7", and where you usually come. */
export function yoursOf(s: Wins, me: number): { head: string; line: string | null } {
  const r = s.rows.find((x) => x.i === me);
  if (!r) return { head: "No games won yet", line: null };
  return { head: `You’ve won ${r.won === r.of && r.of > 1 ? allOf(r.of, GAMES) : `${r.won || "none"} of ${r.of}`}`, line: finishWords(r) };
}
/** Where somebody comes, to them: "You usually finish 1st.", "You finish about 2nd on average (2.1).", "You came 1st and 3rd." Nothing where they've
 *  won them all, which says it. */
export function finishWords(r: Pick<WinRow, "won" | "of" | "places" | "usual" | "average">): string | null {
  const [a, b] = r.places;
  if (r.average === null || r.won === r.of) return null;
  if (r.places.length < 3) return `You came ${nth(a)}${b === undefined ? "" : a === b ? " both times" : ` and ${nth(b)}`}.`;
  if (r.usual !== null) return `You usually finish ${nth(r.usual)}.`;
  return `You finish about ${nth(Math.round(r.average))} on average (${r.average.toFixed(1)}).`;
}

/** Who's beaten whom more, and the rest of it: "Riley's beaten you 4 times", "You've beaten Riley 3 times, in 7 games together." */
export function beatWords(name: string, b: Between): { head: string; line: string | null } {
  const of = b.games.length;
  if (!of) {
    const you = b.weeks.reduce((n, x) => n + x.you, 0);
    const them = b.weeks.reduce((n, x) => n + x.them, 0);
    if (!b.weeks.length) return { head: "No game together yet", line: null };
    return { head: you === them ? "You’re level" : you > them ? `You’ve won more than ${name}` : `${name}’s won more than you`, line: null };
  }
  const all = `in ${count(of, GAMES)} together`;
  if (b.you === b.them) return { head: "You’re level", line: b.you ? `You’ve beaten each other ${times(b.you)}, ${all}.` : `You’ve finished level every time, ${all}.` };
  const theirs = b.them ? `${name}’s beaten you ${times(b.them)}` : `${name}’s never beaten you`;
  const yours = b.you ? `You’ve beaten ${name} ${times(b.you)}` : `You’ve never beaten ${name}`;
  return b.you > b.them ? { head: yours, line: `${theirs}, ${all}.` } : { head: theirs, line: `${yours}, ${all}.` };
}

// ---------- what's still on ----------

/** How a season's games stand where you are: "After Episode 9, Riley's ahead in Couch Cup and Alex in Outlast"; from three on, a count: "After Episode 7,
 *  you're ahead in 5 of 10 games". The same words whoever's behind, and whatever has happened since. */
export function onWords(w: Won, games: WonGame[], me: number): string {
  const after = new Set(games.map((g) => g.through)).size === 1 ? `After ${games[0].through}, ` : "";
  const led = games.filter((g) => winnersOf(g).length && !sameForAll(g));
  const say = (s: string) => (after ? `${after}${low(s)}` : s);
  if (games.length > 2) {
    const n = w.people.map((_, i) => led.filter((g) => winnersOf(g).includes(i)).length);
    const best = me >= 0 && n[me] ? me : n.indexOf(Math.max(...n));
    return n[best] ? say(`${called(w, best, me)}${best === me ? "’re" : "’s"} ahead in ${n[best] === games.length ? `all ${games.length}` : `${n[best]} of ${games.length}`} games`) : `${after ? `${after}n` : "N"}obody’s ahead in any of ${games.length} games`;
  }
  const lead = (g: WonGame, first: boolean) => {
    const ids = winnersOf(g);
    const who = namesOf(w, ids, me);
    if (ids.length > 1 && sharedIn(g)) return `${first ? who : low(who)} share the lead in ${g.name}`;
    return first || ids.length > 1 || ids[0] === me ? `${first ? who : low(who)}${are(ids, me)} ahead in ${g.name}` : `${who} in ${g.name}`;
  };
  if (led.length) return say(led.map((g, i) => lead(g, !i)).join(" and "));
  const [g] = games;
  if (g.together) return `${after}${g.name}’s still going`;
  return `${after ? after : ""}${after ? "nobody’s" : "Nobody’s"} ahead in ${games.length === 1 ? g.name : `${games[0].name} or ${games[1].name}`} yet`;
}

// ---------- a season's own page ----------

/** What a season came to: "Riley and Jordan won one each", "You won both", "Riley won Couch Cup", "Riley won the most, 4 of 9 episodes". */
export function seasonWords(w: Won, me: number): string {
  const s = winsIn(w);
  if (!s.total) return w.on.length ? onWords(w, w.on, me) : "Nothing finished yet";
  const most = s.rows[0]?.won ?? 0;
  const top = most ? s.rows.filter((r) => r.won === most).map((r) => r.i) : [];
  if (s.total === 1 && !s.short) return headOf(w, me).head;
  if (!top.length) return `${count(s.total, partOf(w, s))} finished`;
  const who = namesOf(w, top, me);
  if (top.length === 1 && most === s.total) return `${who} won ${allOf(s.total, partOf(w, s))}`;
  if (most === 1) return top.length > 1 ? `${who} won one each` : `${who} won one of ${count(s.total, partOf(w, s))}`;
  return `${who} won the most, ${most}${top.length > 1 ? " each" : ""} of ${count(s.total, partOf(w, s))}`;
}

/** Where you came in a game, of how many: a season's card says it under who won ("You came 2nd of 5"). Null when you won it, or weren't in it. */
export const cameWords = (g: WonGame, me: number): string | null => (me < 0 || g.at[me] == null || g.nobody || g.together || g.at[me] === 1 ? null : `You came ${tiedIn(g, me) ? "tied " : ""}${nth(g.at[me])} of ${fieldIn(g)}`);
