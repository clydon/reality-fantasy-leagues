import type { GameView } from "../data";
import type { GLine, LastM, NowM } from "@/lib/game/glance";
import { firstName, num, plural, signed } from "@/lib/game/glance";
import { amountOf, andList, matchLastWords, type LeadIn } from "@/lib/game/modules";
import type { YourMove } from "./your-move";

// The Games tab's one card a game, in words and in order (docs/PLAN-tonight-a2.md part 3; the shape:
// docs/design-round/tonight-a2/games-shape.md; the card itself is board.tsx GameCard). Pure: tests/card-words.test.js.

// ---------- the line under the name ----------

/** Your total, then the lead's one fact with the unit said once: "35 points · 1 behind Riley", "35 points · with Jordan" (the chip
 *  beside it says "Tied 3rd", so the line never says tied: lane 7's tie rule), "35 points" alone with nobody to compare. */
export function totalAndGap(total: number, fact: string | null | undefined, unit: LeadIn["unit"] = "points"): string {
  const have = unit === "bank" ? `Bank ${amountOf(total, unit)}` : amountOf(total, unit);
  const f = (fact ?? "").trim();
  if (!f) return have;
  // The gap's own unit goes: "1 point behind Riley" beside "35 points" is "1 behind Riley".
  const gap = f.replace(/^(\$?[\d,.]+) (?:points?|lines?|right calls?|roto points?) (?=behind|ahead)/i, "$1 ");
  return `${have} · ${gap.charAt(0).toLowerCase()}${gap.slice(1)}`;
}

export interface FinishSeat {
  name: string;
  you: boolean;
  bot?: boolean;
  place: number;
  total: number;
}

/**
 * A finished game ranked by a number, under its chip ("Won", "Finished 2nd"): yours first, then who won it and with what, so the gap is
 * there to read: "50 points · Riley won with 54"; won, whom by: "54 points · 4 ahead of Alex"; a shared win: "54 points · shared
 * with Alex"; alone, the total. `say`: an amount in the game's own measure ("6 episodes survived"). `how`: how the game was won
 * (modules.ts glanceHow), said where it wasn't by a margin: "51 points · reached 50 first", "44 points · Riley reached 50 first",
 * "49.5 points · last one standing".
 */
export function finishFact(seats: FinishSeat[], say: (n: number) => string = (n) => amountOf(n), how: string | null = null): string {
  const me = seats.find((s) => s.you);
  const top = seats.filter((s) => s.place === 1);
  const who = (s: FinishSeat) => (s.bot ? `${firstName(s.name)}, a bot,` : firstName(s.name));
  if (!me) return top.length ? `${andList(top.map(who))} won with ${say(top[0].total)}` : "It's over";
  const mine = say(me.total);
  // A number after one that's already said its measure stands alone ("50 points · Riley won with 54"); money never does ("$8 · Riley won with $56").
  const bare = (n: number) => (/^[$£€]/.test(say(n)) ? say(n) : num(n));
  if (seats.length === 1) return mine;
  const own = how && !/^won (by|with) /.test(how) ? how : null;
  if (own && top.length === 1) return `${mine} · ${me.place === 1 ? own.replace(/^won · /, "") : `${who(top[0])} ${own.replace(/^won · last one standing$/, "was the last one standing")}`}`;
  if (me.place === 1) {
    if (top.length > 1) return `${mine} · shared with ${andList(top.filter((s) => !s.you).map((s) => firstName(s.name)))}`;
    const next = [...seats].filter((s) => !s.you).sort((a, b) => b.total - a.total)[0];
    const by = me.total - next.total;
    return by > 0 ? `${mine} · ${bare(by)} ahead of ${firstName(next.name)}` : mine;
  }
  return `${mine} · ${andList(top.map(who))} won with ${bare(top[0]?.total ?? 0)}`;
}

// ---------- the last episode, the card's closed row ----------

export interface NightWords {
  /** Before the bold part, after "Ep 8: " ("Jelly " of "Jelly stayed"), if anything. */
  lead: string;
  /** What it did for you, bold: "+5 points", "stayed", "Beat Sam 7 to 4.5". */
  bold: string;
  /** Then, quiet: "best: Riley +6". */
  rest: string | null;
  /** Places moved that night, up positive. */
  moved: number;
}

/** Your last episode in a game, from its glance (glance.ts LastM): the unit in whole words (never "pts"), a head-to-head's result said
 *  with whom ("tied Sam, 4.5 each": never "T +4.5 to +4.5"), a pool's pick by name. Null before anything's counted. */
export function nightWords(last: LastM, x: { kind: string; match?: LeadIn["match"]; pick?: string | null; alive?: boolean; /** Lines that episode, where the table counts them (a bingo game: its rows carry no week). */ lines?: number | null; /** Right calls that episode, in a game of calls. */ calls?: number | null; /** A game ranked by worth: its night is money. */ money?: boolean; /** Nobody else in it: whether the night was your best so far, the one thing said of it. */ alone?: { best: boolean } | null; /** A bank's night, whole as the bank is ("+53", never "+53.3"). */ bank?: boolean }): NightWords | null {
  if (last.ep < 1) return null;
  const say = (bold: string, rest: string | null = null, lead = ""): NightWords => ({ lead, bold, rest, moved: last.moved });
  if (x.kind === "result") {
    const m = x.match?.last ?? null;
    const score = last.score?.match(/^(\S+) to (\S+)$/);
    const [us, them] = score ? score.slice(1).map((s) => s.replace(/^\+/, "")) : [null, null];
    if (last.vs && last.words !== "–") {
      if (last.words === "T") return say(`tied ${last.vs}`, us ? `${us} each` : null);
      return say(`${last.words === "W" ? "beat" : "lost to"} ${last.vs}`, us && them ? `${us} to ${them}` : null);
    }
    const words = matchLastWords(m ? x.match : null);
    return words && m?.result ? say(words.replace(/^You /, "")) : say("no matchup");
  }
  if (x.kind === "night") {
    if (last.words === "No pick") return say("no pick");
    if (last.words === "Out") return say(x.alive ? "out of lives" : "out");
    return x.pick ? say(last.words.toLowerCase(), null, `${x.pick} `) : say(last.words.toLowerCase(), null, "your pick ");
  }
  if (x.kind === "lives") return say(last.words.replace(/^−(\d+) life$/, "lost $1 life").toLowerCase());
  if (x.kind === "lines") return say(x.lines == null ? last.words.toLowerCase() : x.lines ? `${signed(x.lines)} ${x.lines === 1 ? "line" : "lines"}` : "no lines");
  if (x.calls != null) return say(x.calls ? `${num(x.calls)} right` : "none right");
  const unit = last.unit === "pt" ? " point" : last.unit === "pts" ? " points" : "";
  // A bank's or a market's night has no unit of its own: money says so, and nothing moved is said.
  const amount = (v: string) => (x.money ? v.replace(/^([+−]?)/, "$1$$") : x.bank ? v.replace(/[\d,.]+$/, (d) => num(Math.round(Number(d.replace(/,/g, ""))))) : v);
  // Level with the night's best is the night's best too, shared.
  // (Shared: "tied with Jordan for best", "same as everyone"; you're in `also` when someone level with you sorts first.)
  const tops = last.best ? [last.best.name, ...(last.best.also ?? [])] : [];
  const rivals = tops.filter((n) => n !== "You");
  const mine = rivals.length < tops.length || last.best?.value === last.words;
  const best = x.alone ? (x.alone.best ? "your best night yet" : null) : !last.best ? null : last.best.all ? "same as everyone" : mine ? (rivals.length ? `tied with ${rivals.length > 2 ? rivals.length : list(rivals)} for best` : "the night's best") : `best: ${rivals.length > 2 ? `${rivals.length} on` : list(rivals)} ${amount(last.best.value)}`;
  if (last.words === "Out") return say("out", best);
  if (last.words === "Won it") return say(rivals.length ? (last.best?.all ? "everyone won it" : `you and ${rivals.length > 1 ? `${rivals.length} more` : rivals[0]} won it`) : "you won it");
  return say(`${last.words === "Won it" ? "you won it" : !unit && last.words === "0" ? "no change" : amount(last.words)}${unit}`, last.words === "Won it" ? null : best);
}

// ---------- your people ----------

type Cast = GameView["cast"][number];

/** A team as the card's faces: still in first, then who's gone, latest first; six and how many more. `just` marks who left in the last
 *  episode you've seen (the red foot); nobody is labelled out episodes later (greyed says it, `label` says when). */
export function teamFaces(cast: Cast[], ids: string[], through: number, name: (c: Cast) => string, max = 6): { shown: { c: Cast; gone: boolean; just: boolean }[]; more: number; label: string } {
  const team = ids.map((id) => cast.find((c) => c.id === id)).filter((c): c is Cast => !!c);
  // (A finalist is a place, never gone home: exits.ts.)
  const gone = (c: Cast) => c.left && !c.won && c.knocked !== false;
  const ordered = [...team.filter((c) => !gone(c)), ...team.filter(gone).sort((a, b) => (b.out ?? 0) - (a.out ?? 0))];
  // One over the most shown is shown (never "and 1 more" where a face fits).
  const shown = ordered.length <= max ? ordered : ordered.slice(0, max - 1);
  const still = team.filter((c) => !gone(c)).length;
  return {
    shown: shown.map((c) => ({ c, gone: gone(c), just: gone(c) && c.out != null && c.out === through })),
    more: ordered.length - shown.length,
    label: team.length ? `Your team, ${still} of ${team.length} still in: ${ordered.map((c) => `${name(c)}${c.won ? " won" : gone(c) ? ` out${c.out ? ` Ep ${c.out}` : ""}` : ""}`).join(", ")}` : "",
  };
}

// ---------- your moves ----------

/** A move on a card: what it is, until when, and its way in. */
export interface CardMove {
  key: string;
  kind: YourMove["kind"] | "now" | "pace-draft" | "pace-team" | "pace-waivers";
  title: string;
  line: string;
  /** Its button's words; null: nothing to open. */
  action: string | null;
  due: boolean;
  /** It's made: the tick. */
  set: boolean;
  /** An optional extra (an add/drop window) beside the week's own move. */
  optional: boolean;
  /** A pick's face, a claim's two (the one leaving greyed). */
  faces: string[];
  out: string[];
  go: YourMove["go"] | { start: "draft" } | { sheet: "team" } | { editor: true };
}

const list = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** An own-pace game's moment before (or between) episodes: drafting together, picking your team, waivers everyone waits for
 *  (GameView.pace; pace-plate.tsx has the sport's plates). Null when it has none. */
export function paceMove(g: Pick<GameView, "pace" | "catchUp" | "yourRole" | "archived">, ep: (n: number) => string, o: { draftHref: string; waiversHref: string }): CardMove | null {
  const p = g.pace;
  if (!p || g.archived) return null;
  const week = g.catchUp?.week ?? 1;
  const base = { due: true, set: false, optional: false, faces: [], out: [] };
  if (p.draft) {
    const live = p.draft === "live";
    const runs = g.yourRole === "commissioner" || g.yourRole === "admin";
    const how = `Take turns picking from who was still in before ${ep(week)}`;
    if (live) return { ...base, key: "pace", kind: "pace-draft", title: "The draft's on", line: how, action: "Draft", go: { href: o.draftHref } };
    if (runs) return { ...base, key: "pace", kind: "pace-draft", title: "Draft together", line: `${how}. Start it once you're all here`, action: "Start the draft", go: { start: "draft" } };
    return { ...base, key: "pace", kind: "pace-draft", title: "Draft together", line: "Whoever started the game starts the draft, once you're all here", action: "Draft room", due: false, go: { href: o.draftHref } };
  }
  if (p.team) return { ...base, key: "pace", kind: "pace-team", title: "Pick your team", line: `${p.team.need} from who was still in before ${ep(week)}, yours for the whole game`, action: "Pick", go: { sheet: "team" } };
  if (p.gather) {
    const lost = list(p.gather.lost.map((l) => `${firstName(l.name)} went home from ${l.yours ? "your" : `${l.team}'s`} team`));
    // Nobody of yours left: theirs to choose, nothing of yours is due.
    if (p.gather.open && !p.gather.lost.some((l) => l.yours)) return { ...base, key: "pace", kind: "pace-waivers", title: `Replacements after ${ep(p.gather.episode)}`, line: `${lost}. You find out once everyone has chosen`, action: "See", due: false, go: { href: o.waiversHref } };
    if (p.gather.open) return { ...base, key: "pace", kind: "pace-waivers", title: "Everyone's here: choose who comes in", line: `${lost}. You find out once everyone has chosen`, action: "Choose", go: { href: o.waiversHref } };
    return { ...base, key: "pace", kind: "pace-waivers", title: `Replacements after ${ep(p.gather.episode)}`, line: `${lost}. Wait for ${list(p.gather.waiting)} before you watch on, so it's fair`, action: null, due: false, go: { href: o.waiversHref } };
  }
  return null;
}

/**
 * Whether a live game's own move is the strip's to say, so an own-pace game's step (paceMove) comes after it: `night`, the episode night's
 * strip where it speaks; `locked`, the episode's on and you haven't watched it (the strip says "Locked for Ep 9", never a later move);
 * `moves`, what's due in them, `waits` on a reveal first (not due yet).
 */
export function liveMoveDue(night: string | null, locked: boolean, moves: { late: boolean; waits: boolean }[]): boolean {
  if (night) return night === "due";
  return !locked && moves.some((m) => m.late || !m.waits);
}

/** The button beside a sheet's move, in what the move is ("Place your bets" · Bet, "Rank who goes home" · Rank). */
export const askWord = (title: string) => (/^Place your bets/.test(title) ? "Bet" : /^Rank /.test(title) ? "Rank" : title === "Play the trivia" ? "Play" : /season calls?$/.test(title) ? "Call" : "Answer");

/**
 * A card's moves (games-shape.md, 3), from every move the game asks (your-move.ts movesOf) and its glance's own state (glance.ts NowM, for
 * what movesOf doesn't read: a sheet of questions, a bingo card, picks scored by what they do): what's due, else what's set; then an
 * add/drop window open beside it, optional. Two at most. An add/drop window for a later episode shows only where nothing else does.
 */
export function cardMoves(ms: YourMove[], now: NowM, x: { name: (id: string) => string; until?: string | null; pace?: CardMove | null; /** Played at your own pace: a move waits until you start watching, never a clock (the strip's words). */ own?: boolean; /** Your one answer, for a game of one question an episode (co-op). */ said?: string | null; /** The show's word for its people ("castaways"): "Pick 2" says two of what. */ people?: string; /** Its optional swap is said by "If you like" over the games. */ liked?: boolean; /** Its due move is the open strip's button, just over it. */ asked?: boolean }): CardMove[] {
  if (x.pace) return [x.pace];
  const later = (m: YourMove) => m.kind === "swaps" && m.action === "How";
  const of = (m: YourMove, i: number): CardMove => {
    const c: CardMove = { key: `${m.kind}${i}`, kind: m.kind, title: m.title, line: m.line, action: m.action, due: m.due, set: !m.due && (m.action === "Edit" || m.action === "Change"), optional: m.kind === "swaps", faces: m.kind === "pick" || (m.kind === "waivers" && m.faces.length === 2) ? m.faces : [], out: m.out, go: m.go };
    // The week's move in the words the strip and the game's page use ("Pick who stays"; a set lineup by who starts).
    if ((m.kind === "lineup" || m.kind === "pick") && m.due && now.state === "due" && now.title) c.title = now.title;
    // An action, never a state ("Lineup 1 short"): what's missing goes on its line, with the time as the strip says it.
    const short = m.kind === "lineup" ? /^Lineup (\d+) short$/.exec(c.title) : null;
    if (short) Object.assign(c, { title: "Set your lineup", line: `${short[1]} ${short[1] === "1" ? "place" : "places"} empty · ${m.line.replace(/^Locks /, "by ")}` });
    else if (m.due && /^Locks /.test(m.line)) c.line = m.line.replace(/^Locks /, "By ");
    if (m.kind === "pick" && x.people && /^Pick \d+$/.test(c.title)) c.title = `${c.title} ${x.people}`;
    if (m.kind === "lineup" && !m.due && m.action === "Edit" && m.faces.length) c.title = m.faces.length > 3 ? `${m.faces.length} starting` : `${list(m.faces.map(x.name))} ${m.faces.length === 1 ? "starts" : "start"}`;
    if (m.kind === "lineup" || m.kind === "pick") {
      if (x.own && /^(Locks|Change until) /.test(m.line)) c.line = m.due && short ? c.line.replace(/ · .*$/, " · until you start watching") : m.due ? "Until you start watching" : "Change it until you start watching";
      // Fewer still in than play: said, never a tick ("1 of 3 starting", "Only 1 of your 5 are still in").
      if (m.kind === "lineup" && !m.due && now.thin) Object.assign(c, { title: now.title, line: `Only ${now.thin.still} of your ${now.thin.of} ${now.thin.still === 1 ? "is" : "are"} still in`, set: false });
    }
    if (m.kind === "swaps" && !later(m)) {
      c.title = "You can still swap a player";
      c.line = m.line.replace(/swap up to (\d+)/, (_, n: string) => (n === "1" ? "1 swap" : `up to ${n} swaps`));
      if (m.action === "Add/drop") c.action = "Swap";
    }
    return c;
  };
  // Results to reveal first are said once for the whole list (games-list.tsx), never on every card.
  const held = (m: YourMove) => (m.kind === "lineup" || m.kind === "pick") && m.action === "Open";
  const rows = ms.filter((m) => !later(m) && !held(m)).map(of);
  const week = ms.some(held) || rows.some((r) => r.kind === "lineup" || r.kind === "pick" || r.kind === "draft");
  if (!week && now.title && now.editor && (now.state === "due" || now.state === "set" || now.state === "locked" || (now.editor === "tick" && now.sub))) {
    const due = now.state === "due";
    const word = now.editor === "tick" ? "Open" : due ? (now.editor === "pick" || now.editor === "lineup" ? "Pick" : askWord(now.title)) : now.state === "locked" ? "See" : "Change";
    rows.push({ key: "now", kind: "now", title: !due && x.said ? `Your answer: ${firstName(x.said)}` : now.title, line: [now.sub, now.editor === "tick" || now.state === "locked" ? null : x.until].filter(Boolean).join(" · "), action: word, due, set: now.state === "set", optional: false, faces: [], out: [], go: { editor: true } });
  }
  const due = rows.filter((r) => r.due && !x.asked);
  const rest = rows.filter((r) => !r.due && !r.optional);
  // (Optional, and already said once over the games: if-you-like.tsx. Put away there, it's here again.)
  const extra = x.liked ? [] : rows.filter((r) => r.optional && !r.due);
  const lead = due.length ? due.slice(0, 2) : x.asked ? [] : rest.slice(0, 1);
  const out = [...lead, ...extra].slice(0, 2);
  // A window for a later episode asks nothing yet: the game's Waivers page has when (the walk, 2026-12-23: it was on every team's card).
  return out;
}

/** Where a spec's line falls in the opened standings: under which shown row, and its words ("Top 3 make the playoffs", "Cut after Ep
 *  9"). `ids`: everyone by place; `shown`: the rows drawn. A race's finish isn't between two rows: none. */
export function lineMarks(ids: string[], shown: string[], lines: Pick<GLine, "kind" | "label" | "going" | "after">[]): { under: string; kind: GLine["kind"]; label: string }[] {
  return lines.flatMap((l) => {
    const after = l.kind === "playoffs" || l.kind === "cut" ? (l.after ?? 0) : 0;
    if (after <= 0 || after >= ids.length) return [];
    const under = shown.filter((id) => ids.indexOf(id) < after).at(-1);
    return under ? [{ under, kind: l.kind, label: l.label }] : [];
  });
}

// ---------- the list ----------

export interface OrderIn {
  id: string;
  /** Something here is due: first, whatever kind of game it is. */
  due?: boolean;
  archived: boolean;
  over: boolean;
  /** One episode, not over. */
  quick: boolean;
  /** A draft on or to start, or a team to pick: nothing plays until it's done. */
  waits: boolean;
  /** It has started counting, or counts from the next episode. */
  started: boolean;
  from: number | null;
  /** Its last episode (the season's where it has none). */
  end: number;
}

/** Your games in their order (games-shape.md, "The tab's order"): the next episode's one-episode games, a draft or a team waiting on you,
 *  one that ended in the last episode you saw, the season's soonest to end first, then starting later, finished before, archived. */
export function orderGames<T extends OrderIn>(games: T[], through: number | null): T[] {
  const rank = (g: OrderIn) => (g.due ? -1 : g.archived ? 6 : g.over ? (through != null && g.end >= through ? 2 : 5) : g.quick ? 0 : g.waits ? 1 : g.started ? 3 : 4);
  return games.map((g, i) => ({ g, i })).sort((a, b) => rank(a.g) - rank(b.g) || (rank(a.g) === 4 ? (a.g.from ?? 999) - (b.g.from ?? 999) : a.g.end - b.g.end) || a.i - b.i).map((x) => x.g);
}

/** From this many, a show's games are a line each and open one at a time, not a card each (games-due-spec.md). */
export const LINES_FROM = 4;

/** What the last episode gave you, for a column of games: "+3", "0", "Won"; a pick's as a tick or a cross; "–" for a night not played. */
export function nightCell(last: LastM, x: { kind: string; money?: boolean; calls?: number | null; lines?: number | null }): { text: string; mark: "right" | "wrong" | null; say: string } {
  const cell = (text: string, say = text, mark: "right" | "wrong" | null = null) => ({ text, say, mark });
  const w = last.words;
  if (!w) return cell("–", "nothing yet");
  if (x.kind === "night") return w === "Stayed" ? cell("", "your pick stayed", "right") : w === "Went home" ? cell("", "your pick went home", "wrong") : w === "No pick" ? cell("–", "no pick") : cell(w);
  if (x.kind === "result") return cell(w, { W: "won", L: "lost", T: "tied" }[w] ?? "no matchup");
  if (x.kind === "lives") return /^−/.test(w) ? cell(w.replace(/ .*$/, ""), "lost a life") : cell("0", "no lives lost");
  if (x.kind === "lines") return x.lines != null ? cell(x.lines ? signed(x.lines) : "0", plural(x.lines, "line")) : cell(w.replace(/ .*$/, "").replace(/^No$/, "0"), w.toLowerCase());
  if (x.calls != null) return cell(x.calls ? signed(x.calls) : "0", `${num(x.calls)} right`);
  if (w === "Won it") return cell("Won", "won the episode");
  return cell(x.money ? w.replace(/^([+−]?)/, "$1$$") : w);
}

/** Five, or four and a fold; `keep` never folds (a due move hidden under "4 more", the game a link asked for). */
export function foldGames<T>(games: T[], keep: (g: T) => boolean, all = false, most = 5): { shown: T[]; folded: T[] } {
  if (all || games.length <= most) return { shown: games, folded: [] };
  const shown = games.filter((g, i) => i < most - 1 || keep(g));
  const folded = games.filter((g) => !shown.includes(g));
  // One game left over is shown: "1 more game" takes the room it would.
  return folded.length === 1 ? { shown: games, folded: [] } : { shown, folded };
}

/** The one-episode games with nothing to do yet, folded into one row: answered and waiting on your reveal, or opening after one
 *  ("6 one-episode games" / "Results when you reveal Eps 18 and 19"). `eps`: each one's episode; `aired`: the latest out. */
export function waitingWords(eps: number[], aired: number, ep: string): { title: string; line: string } {
  const out = [...new Set(eps.filter((n) => n <= aired))].sort((a, b) => a - b);
  const later = eps.length - eps.filter((n) => n <= aired).length;
  const named = out.length > 1 ? `${ep}s ${list(out.map(String))}` : out.length ? `${ep} ${out[0]}` : null;
  return {
    title: `${eps.length} one-episode ${eps.length === 1 ? "game" : "games"}`,
    line: [named ? `Results when you reveal ${named}` : null, later ? (named ? `${later} ${later === 1 ? "opens" : "open"} after` : "Open once you've revealed the one before") : null].filter(Boolean).join(" · ") || "Nothing to do yet",
  };
}

// ---------- Tonight's one row ----------

/**
 * What waits on a reveal, on the card that asks "Seen it?" (seen-it.tsx): the replacements due before long, in one line however many
 * games have them (a line a game pushed the question's own buttons and everything due below the first view). One game by its name:
 * "Couch Cup · choose replacements by" Tue 8 PM "· 1 spot to fill so far"; several: "Choose replacements by" Tue 8 PM "· 4 games" (the
 * spots across them said nothing: the cold read's "4 games · 1 spot"); not all by one time, the first. `at`: the time, said in bold
 * between the two.
 */
export function seenStakes(games: { name: string; closes: string; soFar: number; swaps: number }[]): { lead: string; at: string; rest: string } | null {
  if (!games.length) return null;
  const spots = games.reduce((n, g) => n + g.soFar, 0);
  const swaps = games.filter((g) => g.swaps > 0).length;
  const by = [...games].sort((a, b) => Date.parse(a.closes) - Date.parse(b.closes));
  const one = games.length === 1;
  const verb = spots ? "choose replacements" : "choose any replacements";
  return {
    lead: `${one ? `${games[0].name} · ${verb}` : `C${verb.slice(1)}`} by `,
    at: by[0].closes,
    rest: [one ? null : by.every((g) => g.closes === by[0].closes) ? `${games.length} games` : `the first of ${games.length} games`, one && spots ? `${plural(spots, "spot")} to fill so far` : null, swaps ? (one ? `you can swap up to ${games[0].swaps} too` : "you can swap players too") : null].filter(Boolean).map((x) => ` · ${x}`).join(""),
  };
}

/** Someone behind: the games whose replacements are due before they've caught up, one row: "Choose replacements by Tue 8 PM · 3 games" /
 *  "2 spots to fill so far · watch Ep 7 first"; with none owed yet, the time alone. */
export function waiversAheadWords(games: { name: string; soFar: number; window: number | null; revealFirst: number }[], when: string, ep: (n: number) => string): { title: string; line: string } {
  const spots = games.reduce((n, g) => n + (g.soFar || 0), 0);
  const swaps = games.reduce((n, g) => n + (g.window ?? 0), 0);
  const first = Math.min(...games.map((g) => g.revealFirst));
  return {
    title: `${spots ? "Choose replacements" : "Any replacements"} by ${when} · ${games.length === 1 ? games[0].name : `${games.length} games`}`,
    line: [spots ? `${plural(spots, "spot")} to fill so far` : null, swaps ? `you can swap up to ${swaps} too` : null, `watch ${ep(first)} first`].filter(Boolean).join(" · "),
  };
}
