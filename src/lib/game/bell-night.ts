import type { LeagueState } from "./types";
import type { RevealPart } from "./episode-view";
import StateLogic from "./state-logic.js";
import { calledOf } from "./cast-name.js";
import { extrasHeld, leftWords, poolPicks } from "./slide-rows";
import { placeWords } from "./modules";
import { teamEpisodeBreakdown } from "./team-episode-breakdown";

// A game's night as the bell says it (lane 7, part 14; docs/design-round/l7-p14-bell-shape.md): one line of news, one of where it left
// you, from the reveal slide's own read of the night (episode-view.ts RevealPart.night), so the two never say a night two ways. The bell's
// grammar over it: the bold line is what happened, and a place is what happened only when it moved. Pure, for the tests.

export interface BellNight {
  head: string;
  body: string;
  /** How much it's about you: 6 you're out or in danger, 4 what you won or lost and who of yours left, 3 a place that moved, 2 news, 1 a night
   *  that only held. (5 is a game someone else won: push-events.ts.) */
  weight: 1 | 2 | 3 | 4 | 6;
  /** News another of your games may say too (one lineup, three games): the bell says it once, and `alt` in the rest. */
  same?: string;
  alt?: { head: string; body: string };
  /** What the finale's eve says of you before your place, your lives in a pool ("your last life"); and in the gap's place, the bench's pass. */
  first?: string;
  last?: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const num = (x: number) => String(Math.round(x * 10) / 10);
const points = (x: number) => `${num(x)} ${Math.abs(x) === 1 ? "point" : "points"}`;
const names = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));

const PLACE = /^(your team's )?(still|up to|down to) /;
/** The night's points where the standing opens with them ("+10 points", "No points", "+2 right calls"). */
const NIGHT = /^(?:[+−]\d|No |0 points)/;
/** What one body line holds at 390 before it wraps. */
const ROOM = 46;

/** One line at 390: the night's points go first when it's too long, never a name. */
function fit(body: string): string {
  const parts = body.split(" · ");
  return body.length > ROOM && parts.length > 1 && NIGHT.test(parts[0]) ? cap(parts.slice(1).join(" · ")) : body;
}

/** A standing in the bell's words: a tie names who with ("Still tied 1st with Riley"), and a couch team's place is said as a place (the gap
 *  names the other team). */
const standing = (s: string) => cap(s.replace(/^Your team's /, "")).replace(/( tied \S+) · level with /, "$1 with ");

/** Where the night left you, from the table alone ("still 1st"). */
function placeChange(part: RevealPart): string | null {
  const rows = part.table.rows;
  const me = rows.find((r) => r.you);
  if (!me || part.table.nights) return null;
  const at = placeWords(me.after.place, rows.some((r) => r !== me && r.after.place === me.after.place)).toLowerCase();
  return `${me.after.place < me.before.place ? "up to" : me.after.place > me.before.place ? "down to" : "still"} ${at}`;
}

/** Who scored most for you: one, or two level; null when three did, or nobody scored. */
function scorers(part: RevealPart): { who: string[]; points: number } | null {
  const xs = part.lineup?.starters ?? [];
  const top = Math.max(0, ...xs.map((x) => x.points));
  const best = xs.filter((x) => x.points === top);
  return top > 0 && best.length <= 2 ? { who: best.map((x) => calledOf(x)), points: top } : null;
}

/** Whether someone who finished 2nd would have won with their best lineup each episode, from the people they had (the person sheet's
 *  Bench cost): in a game of points where you choose who starts, by position nowhere and with no captain to choose. */
export function benchHadIt(view: LeagueState, me: string): boolean {
  const game = StateLogic.gameOf(view) as { count?: { start?: number; slots?: unknown }; rank?: { by?: string; race?: unknown; cut?: unknown; teams?: unknown } };
  const start = game.count?.start;
  if (!start || game.count?.slots || StateLogic.ActiveRosterLogic.combines(view) || (game.rank?.by ?? "total") !== "total" || game.rank?.race || game.rank?.cut || game.rank?.teams) return false;
  const table = [...StateLogic.computeScores(StateLogic.spanView(view))].sort((a, b) => b.total - a.total);
  const at = table.findIndex((r) => r.playerId === me);
  if (at !== 1 || table[0].total <= table[1].total || table[2]?.total === table[1].total) return false;
  const cost = view.episodes.reduce((sum, ep) => {
    if (!StateLogic.episodeHasResults(ep)) return sum;
    const b = teamEpisodeBreakdown(view, ep.id, me);
    const had = [...b.started, ...b.benched].map((l) => l.points).sort((x, y) => y - x);
    const best = had.slice(0, b.started.length).reduce((t, x) => t + x, 0);
    return sum + Math.max(0, best - b.started.reduce((t, l) => t + l.points, 0));
  }, 0);
  return cost > table[0].total - table[1].total;
}

/** Your night in a pool (picks that score by staying in), or null when there's none of yours to say. */
function poolNight(part: RevealPart, view: LeagueState, me: string, n: number): BellNight | null {
  const h = StateLogic.pickEmHistory(view, me);
  const r = h.rows.find((x) => x.episode === n);
  if (!r || !r.castawayId || r.correct === null) return null;
  const picks = poolPicks(view, r);
  const gone = picks.filter((x) => !x.kept).map((x) => x.c);
  const did = gone.length ? leftWords(view, gone) : `${names([...new Set(picks.map((x) => calledOf(x.c)))]) || "Your pick"} stayed`;
  const place = placeChange(part);
  const say = (...xs: (string | null)[]) => cap(xs.filter(Boolean).join(" · "));
  // Won head to head: who you played, then where it left you and what the pick did (never the run: the game doesn't count it).
  if (part.match) {
    const head = lower(part.match.words).replace(/ by [\d.]+$/, "").replace(/ Episode (\d+)$/, " Ep $1");
    return { head, body: say(place, /^you (sat out|had a bye)/.test(head) ? null : did), weight: part.match.result === "win" || part.match.result === "loss" ? 4 : 2 };
  }
  const lives = StateLogic.PickEmLogic.parts(view)?.lives ? (r.lives ?? null) : null;
  if (lives !== null) {
    const held = extrasHeld(view, me, n + 1, lives);
    const lost = !!r.lifeLost || !!r.second?.lifeLost;
    // A last life with nothing to save it is said as one, as Home says it.
    const first = held === "1 life left" ? "your last life" : held;
    if (typeof r.boughtBack === "number") return { head: "you bought back in", body: `It cost ${points(r.boughtBack)} · ${held}`, weight: 4, first };
    if ((r.forgiven || r.second?.forgiven) && !lost) return { head: "your mulligan saved you", body: `${did} · ${held}`, weight: 4, first };
    if (lost) return lives <= 0 ? { head: "you're out of lives", body: did, weight: 6 } : { head: "you lost a life", body: `${did} · ${held}`, weight: 4, first };
    return { head: did, body: cap(first), weight: 2, first };
  }
  // The nights kept in a row up to this one (a pool's streak counts nights: Seq.poolNight).
  let run = 0;
  for (const x of [...h.rows].filter((p) => p.episode <= n && p.correct !== null).reverse()) {
    if ((x.correct || x.forgiven || x.skipped) && !x.lifeLost) run++;
    else break;
  }
  return r.correct ? { head: did, body: say(place, `${run} in a row`), weight: 2 } : { head: did, body: say(place, "your run starts again"), weight: 4 };
}

/** Your answers on the slide: a game of questions keeps them on its own part. */
const answersOf = (part: RevealPart) => part.answers ?? part.game?.answers ?? [];

/** A season call that went home tonight ("Jenna, your winner, is out"), and how many of yours still stand; null while they all do. */
function callsNight(part: RevealPart): BellNight | null {
  const head = part.night?.head ?? "";
  if (!/, is out$/.test(head)) return null;
  const all = answersOf(part).flatMap((a): string[] => a.faces?.map((f) => f.mark) ?? [a.mark]);
  const open = all.filter((mark) => mark === "open").length;
  return { head, body: all.length < 2 ? "Points come at the end" : open ? `${open} of your ${all.length} calls still in` : "None of your calls still in", weight: 4 };
}

/** Who won the episode, in a game that counts them ("you won Ep 5", "Jordan and Sam won Ep 5"); null when nobody or everybody did. */
function episodeWon(part: RevealPart, n: number): { head: string; yours: boolean } | null {
  const rows = part.table.rows;
  const won = rows.filter((r) => r.after.total > r.before.total).sort((a, b) => Number(b.you) - Number(a.you));
  if (!won.length || won.length === rows.length) return null;
  const who = won.map((r) => (r.you ? "you" : r.name.split(" ")[0]));
  return { head: `${who.length > 3 ? `${who[0]} and ${who.length - 1} more` : names(who)} won Ep ${n}`, yours: !!won[0].you };
}

/** A question game's news with who did it: "you got 2 of 4 right"; a ranking what the one who left earned you ("+34 for calling Alexis"),
 *  since "your 1st went home" is a loss's words in every other game (part 14's check). */
function asked(part: RevealPart, head: string): string {
  if (/^\d+ (?:of \d+ )?right$/.test(head)) return `you got ${head}`;
  if (/^\d+ of \d+ goals$/.test(head)) return `you hit ${head}`;
  if (!/^your \S+ went home$/.test(head)) return head;
  const left = answersOf(part).filter((a) => a.plain);
  if (!left.length) return head;
  const got = left.reduce((t, a) => t + (Number((a.amount ?? "0").replace("−", "-").replace(/,/g, "")) || 0), 0);
  const who = names(left.map((a) => a.said));
  return got > 0 ? `+${num(got)} for calling ${who}` : `no points for ${who}`;
}

/**
 * A game's night at your reveal of episode `n`, from its slide's read (`part`) and your copy of the game (`view`). Null when there's nothing
 * of yours to say: no pick, no bet, a season call that still stands, Bingo (its lines have rows of their own, and its count moves while
 * others watch), a game you were already cut from (said the night it happened).
 */
export function bellNight(part: RevealPart, view: LeagueState, me: string, n: number): BellNight | null {
  const pieces = StateLogic.piecesOf(view);
  if (pieces.hasBingo || pieces.hasCoop) return null;
  if (pieces.hasWeeklyPicks && !StateLogic.PickEmLogic.byMoments(view)) return poolNight(part, view, me, n);
  const night = part.night;
  if (!night) return null;
  const { head } = night;
  const asks = StateLogic.AnswerLogic.questions(view) as { asked: string }[];
  if (pieces.hasQuestions && !pieces.hasRoster && !pieces.hasActiveRoster && asks.length && asks.every((q) => q.asked === "once")) return callsNight(part);
  const cutAt = head === "you're out" ? /^Cut after Ep (\d+)/.exec(night.body) : null;
  if (cutAt && Number(cutAt[1]) < n) return null;
  if (/^you(?:'re| were| missed) /i.test(head)) return { head, body: night.body, weight: 6 };
  // Your matchup: the score is under it, so the title keeps to who won.
  if (part.match) return { head: head.replace(/ Episode (\d+)$/, " Ep $1").replace(/ by [\d.]+ points?$/, part.match.score ? "" : "$&"), body: standing(night.body), weight: /\byou (beat|lost)\b/.test(head) ? 4 : 2 };

  const moved = PLACE.exec(head);
  const team = moved?.[1] ?? (/^Your team's /.test(night.standing) ? "your team's " : "");
  // A couch team's place is its team's, which the standing says and the seats' table doesn't.
  const said = night.standing.split(" · ").map(lower).find((x) => PLACE.test(x));
  const place = (moved ? head : (said ?? placeChange(part) ?? "")).replace(team, "");
  const held = place.startsWith("still");
  const facts = night.standing.split(" · ").filter((x) => x && !PLACE.test(lower(x)));
  const scored = facts[0] && NIGHT.test(facts[0]) ? facts[0] : null;
  const gap = (scored ? facts.slice(1) : facts).map((x) => x.replace(/^Team worth /, "worth "));
  const worth = part.table.unit === "worth";
  const bench = night.bench ? lower(night.bench.passes) : null;
  // Under news: the place and the gap, or in the gap's place what your bench would have done.
  const left = standing([cap(place), ...gap].slice(0, worth ? 3 : 2).join(" · "));
  const under = bench ? `${cap(place)} · ${bench}` : left;
  const eve = bench ? { last: bench } : {};

  // A bounty or a secret role that moved points of yours, the biggest of the night: over the leaving that paid it, which it names. One that
  // paid and cost the same is no news.
  const rule = part.moved?.length ? part.moved.reduce((a, b) => (Math.abs(b.points) > Math.abs(a.points) ? b : a)) : null;
  if (rule?.points) {
    const who = /^Bounty on (?:your )?(.+)$/.exec(rule.label)?.[1];
    const by = num(Math.abs(rule.points));
    return { head: who ? `${who}'s bounty ${rule.points > 0 ? "won" : "cost"} you ${by}` : `${lower(rule.label)}, ${rule.points > 0 ? "+" : "−"}${by}`, body: left, weight: 4, ...eve };
  }
  const won = part.table.unit === "episodes" && !/goals$/.test(head) ? episodeWon(part, n) : null;
  if (won) return { head: won.head, body: left, weight: won.yours ? 4 : 2 };

  const row = part.table.rows.find((r) => r.you);
  const times = StateLogic.TwistLogic.at(view, n)?.times ?? StateLogic.ActiveRosterLogic.timesFor(view, n);
  const double = times === 1 ? "" : times === 2 ? ", double night" : times === 0.5 ? ", half night" : `, ×${times} night`;
  const by = row ? Math.round((row.after.total - row.before.total) * 10) / 10 : 0;
  const amount = scored ?? (part.lineup && !worth ? (by ? `${by < 0 ? "−" : "+"}${points(Math.abs(by))}` : "No points") : null);
  // The night with nobody's name on it: the place when it moved, else its points.
  const plain = held
    ? { head: amount ? `${lower(amount)}${double}` : head, body: under }
    : { head: `${team}${place}`, body: bench ? cap(bench) : fit(standing([amount && `${amount}${double}`, ...gap].filter(Boolean).join(" · "))) };
  // News already (someone left, "3 of 4 right", "+180"). Someone leaving may be the news of several lineup games; in a game of whole teams
  // it's that game's own.
  if (!moved) {
    const gone = / went home$/.test(head) && !/^your /.test(head);
    return { head: asked(part, head), body: under, weight: gone ? 4 : 2, ...(gone && part.lineup ? { same: head, alt: plain } : {}), ...eve };
  }
  if (!held) return { ...plain, weight: 3, ...eve };
  if (worth && row) {
    // A market: what your team gained or lost tonight.
    const change = Math.round(row.after.total) - Math.round(row.before.total);
    return { head: change ? `${change < 0 ? "−" : "+"}$${Math.abs(change).toLocaleString("en-US")}` : "no change", body: left, weight: 1 };
  }
  const best = double ? null : scorers(part);
  if (best) {
    const scorer = `${names(best.who)} scored ${num(best.points)}${best.who.length > 1 ? " each" : ""}`;
    return { head: scorer, body: under, weight: 1, same: scorer, alt: plain, ...eve };
  }
  // A whole team, where nobody scores: who of yours is still in.
  if (part.game?.faces?.length && / still in$/.test(part.game.title)) return { head: lower(part.game.title).replace(/^all (\d+)/, "all $1 of yours").replace(/ of (\d+)/, " of your $1"), body: left, weight: 1 };
  return { ...plain, weight: double ? 2 : 1, ...eve };
}

/**
 * The night before a game's finale as one row (lane 7 part 12's check: Bank Night took two): the night's news, then where you stand going
 * in. `stand`: Home's own standing line ("2nd · 4.5 points behind Jordan"). `body` says the finale's next; the bell keeps that for the
 * top one of a reveal's rows, and the rest say `rest` (part 14's check: it was on 22 rows of 24).
 */
export function eveWords(game: string, night: Pick<BellNight, "head" | "first" | "last"> | null, stand: string, counts: string | null = null): { title: string; body: string; rest: string } {
  const title = night ? `${game}: ${night.head}` : `Finale next in ${game}`;
  const final = /^Final · (.+) next$/.exec(stand);
  if (final) {
    const semi = /^(\w+final) · you beat /.exec(night?.head ?? "");
    const body = `You play ${final[1]} in the final`;
    return { title: semi ? `${game}: you won the ${semi[1]}` : title, body, rest: body };
  }
  if (/^Points at the finale\b/.test(stand)) return { title, body: stand, rest: stand };
  let s = lower(stand)
    .replace(/ · bank [\d,]+/, "")
    .replace(/^(\d+(?:st|nd|rd|th)) with [^·]+ · /, "$1 · ")
    .replace(/ · (\S+) next$/, " · you play $1 in the finale");
  // Your lives come before your place, the bench's pass takes the gap's, and a place the title has just said isn't said again.
  const place = s.split(" · ")[0];
  const told = /^(?:your team's )?(?:up|down) to /.test(night?.head ?? "");
  if (night?.last) s = told ? night.last : `${place} · ${night.last}`;
  else if (night?.first) s = `${night.first} · ${place}`;
  else if (told) s = s.replace(/^(?:tied )?\d+(?:st|nd|rd|th)(?: with [^·]+)? · /, "");
  // The finale's points count more ("Finale counts double"): said on every row it's true of, in place of "Finale next".
  if (counts) {
    const line = `${cap(s.replace(/ points? (?=behind|ahead)/, " "))} · ${lower(counts)}`;
    return { title, body: line, rest: line };
  }
  return { title, body: night ? `Finale next · ${s}` : cap(s), rest: cap(s) };
}
