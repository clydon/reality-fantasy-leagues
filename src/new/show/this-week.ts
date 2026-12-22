import { called as first } from "@/lib/game/cast-name.js";
import type { GameView, TableRow } from "../data";
import { ordinal } from "../games";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { raceStep } from "@/lib/sports/race";
import { surname as surnameOf } from "@/lib/sports/matchup-game";
import { recordWords as recordInWords } from "@/lib/game/glance";
import { whoAt } from "@/lib/game/next-up";
import { playoffRun, runWords } from "@/lib/game/playoff-runs";
import { glanceCats } from "@/lib/sports/categories-view";
import { catsLead } from "@/lib/sports/game-glance";

// This week on a game's own page (the design round's step 2: docs/design-round/step2-game-page-spec.md, "This week, by
// situation"; the first view's requirements, step2-game-page-first-view.md): the one block that changes with the situation.
// Head to head reads as a matchup (you and this week's opponent, each with their record, the score once there is one, the
// starters once they're locked); any other game as your place and the gap; solo as your own season. Its state line is the only
// words in the first view that change from one situation to the next (R4). Pure, for the tests.

export interface WeekSide {
  playerId: string;
  userId: string | null;
  name: string;
  /** "2–1", "1–1–1" (a tie only when there is one); null outside head to head. */
  record: string | null;
  /** Their playoff seed, once seeded. */
  seed: number | null;
}

export type WeekTone = "due" | "set" | "locked" | "early" | "behind" | "waiting" | "out" | "over" | "plain" | "live";

export interface WeekCard {
  kind: "matchup" | "standing" | "solo";
  /** "Ep 4 · Sun 8:00 PM", "The final · Ep 7", "Season over". */
  label: string;
  you: WeekSide;
  /** Who you play (null: nobody this week, a bye or the median, or not head to head). */
  them: WeekSide | null;
  stand: "median" | "bye" | null;
  /** What's true right now, in a line (R4: it alone changes with the situation). */
  state: string;
  tone: WeekTone;
  /** A score to show: the week's points so far, or the result. */
  score: { you: string; them: string; early: boolean } | null;
  /** Your starters (cast ids) to show as faces; theirs once the lineups lock ("hidden" before; null when there's no opponent). */
  mine: string[] | null;
  theirs: string[] | "hidden" | null;
  /** Theirs kept secret till each kicks off (lane 6 part 9: hideStartersUntilLock), by count: drawn hatched. */
  theirsHidden?: number;
  /** Last week in a line, once it's in and you've seen it: "Ep 3 · Lost to Bo · 0–3". */
  /** A second line under the state, said once (lane 6 part 22: "You drafted 2 of 3 by kickoff"). */
  note?: string;
  /** Lane 6 part 22 (S7, fresh picks): a question of several picks' own picks, each its face and, once it's settled as far as you've
   *  seen, right (its points) or not; null while it isn't (held, or still to play). */
  picks?: { id: string; name: string; photo: string | null; right: boolean | null; points: number; scored?: number | null;
    /** Pick a few's stat so far, as the watch along's chip says it ("87 yds · 1st"), once the score is open to you; `lead`: first. */
    stat?: { line: string; lead: boolean } | null }[];
  last: { episode: number; line: string; result: "win" | "loss" | "tie" | "quiet" | "final"; playerId?: string; /** Who can still change it (their own pace). */ open?: string } | null;
  /** The season's champion, once there is one. */
  champion: WeekSide | null;
  /** Round e3n: the hero's display line in place of "You" (a sport's seat out of the championship, or its season over and not won:
   *  "3rd · 5–11"). */
  big?: string | null;
  /** Lane 6 part 65: a sport's game that's over leads with who won it, large, and you beside it (it was a large "You" over "Bo won · you 3rd
   *  of 3"); `you` null where you're among them. */
  ended?: { winners: { playerId: string; userId: string | null; name: string }[]; title: boolean; value: string | null; you: { userId: string | null; playerId: string; place: string; value: string | null } | null } | null;
  /** The week the card's matchup sheet opens on. */
  episode: number | null;
}

export interface WeekContext {
  /** The show's word for an episode and its short form ("Episode", "Ep"; "Game", "G"). */
  words: { episode: string; ep: string; names?: Record<number, GameLabel> | null };
  /** When the next episode airs ("Sun 8:00 PM"), and its number. */
  next: { number: number; when: string | null } | null;
  /** The move the page offers, as yourMove says it (its kind, and whether it's due). */
  move: { kind: string; due: boolean } | null;
  /** Your viewing mark on this show. */
  seen: number | null;
  /** Both sides' starters once the week's lineups have locked (week-view.ts lockedMatchup). */
  locked: { episode: number; mine: string[]; theirs: string[] | null; open?: boolean; hidden?: number } | null;
  /** The show's next episode to reveal (early or final results in, past your mark), and the latest that's aired: own pace keeps a
   *  game's copy at your mark, so what's waiting is the show's to say (season-episodes.ts). */
  reveal: { episode: number; stage: "early" | "final" } | null;
  aired: number;
  /** A row's total in the game's own measure ("19 points", "3 weeks won", "4 lines": game-sheets.tsx totalWords); points without it. */
  total?: (r: TableRow) => string;
  /** A week of games locking at each one's start, once its first has begun: "Under way · all locked by Sun 4:25 PM" (BACKLOG 80),
   *  said in place of an air time already past; a week's questions, its own when ("First game Thu 8:15 PM", "Under way · last game
   *  Mon 8:15 PM": BACKLOG 382). */
  underWay?: string | null;
  /** Lane 6 part 59: the sport's week with a game on now (schedule.ts onNow), null when none is. */
  on?: number | null;
  /** Round e3n: a sport's game (its show is a league): its words are a sport's (a week's first kickoff, the championship). */
  sport?: boolean;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US").replace("-", "\u2212");

/** A score: "6–2"; "−3 to 0" when either side is below zero (a dash between a minus and a number reads as one). */
/** A week being played, in words (lane 6 part 8's live state lines, part 9's): who leads and by how much, who's on now (one by
 *  surname) apart from who's still to come, an opponent all played; and once it's settled in all but the box scores, said: "You've
 *  clinched it" (they've all played and no one of yours left could lose the lead: 10 points a man, more than a bad game takes),
 *  "You need 12.5 more" (they've all played, you trail). The page's state line and the sheet's subline say the same. */
export function liveWords(g: GameView, live: NonNullable<GameView["weekLive"]>, themName: string | null, o: { /** A categories week's count is said over it already (its page's strip): who's on alone. */ counted?: boolean } = {}): string {
  const lead = live.you - (live.them ?? 0);
  const mine = g.lineup?.episode === live.episode ? g.lineup.starters : [];
  const stateOf = (id: string) => live.players[id]?.state ?? "";
  // A game begun but still held for you (kicked off after you showed the week) isn't "on now": it's said as hidden (the part 9 check).
  const on = mine.filter((id) => stateOf(id) === "live");
  const held = mine.filter((id) => stateOf(id) === "held");
  const comers = mine.filter((id) => stateOf(id) === "pre");
  const toCome = comers.length;
  const left = on.length + toCome + held.length;
  const theirs = Object.entries(live.players).filter(([id]) => !mine.includes(id));
  const theirsLeft = theirs.filter(([, p]) => ["pre", "live", "held"].includes(p.state)).length + (live.theirsHidden ?? 0);
  // Theirs still to kick off (a man of theirs playing is in the score already).
  const theirsToCome = theirs.filter(([, p]) => p.state === "pre").length + (live.theirsHidden ?? 0);
  const d1 = (x: number) => x.toFixed(1).replace("-", "−");
  const who = themName ?? "They";
  // Against the others' middle score there's nobody's number to lead till the week is in (lane 6 part 63: "You lead by 72.6").
  const alone = live.them === null;
  const lead1 = alone ? `${d1(live.you)} so far` : Math.abs(lead) < 0.05 ? "Level" : lead > 0 ? `You lead by ${d1(lead)}` : `${who} ${who === "You" ? "lead" : "leads"} by ${d1(-lead)}`;
  // By the roster's last name where the read stamps it (castLast: "St. Brown", never a two-word first name's second word).
  const surname = (id: string) => {
    const c = g.cast.find((x) => x.id === id);
    const name = c?.name ?? "";
    return /D\/ST$/.test(name) ? name.split(" ").slice(-2).join(" ") : (name.includes(" ") ? surnameOf(name, c?.last) : "") || "1 of yours";
  };
  // Several on and several to come in one part ("6 of yours on now, 2 to come": the part 9 check's long line).
  const both = on.length > 1 && comers.length > 1;
  const onWords = on.length === 1 ? `${surname(on[0])} on now` : on.length ? `${on.length} of yours on now${both ? `, ${comers.length} to come` : ""}` : null;
  // One to come by name, as one on now (the part 9 cold read: "1 of yours to come" never said Jacobs).
  const comeWords = [both ? null : toCome === 1 ? `${surname(comers[0])} to come` : toCome ? `${toCome} of yours to come` : null, held.length === 1 ? `${surname(held[0])} hidden` : held.length ? `${held.length} of yours hidden` : null].filter(Boolean).join(" · ") || null;
  // A categories week is won by categories, never points (lane 6 part 64: "Level · 0 to 0" while losing 2 to 7): this week so far as its
  // row says it, then who's on and to come.
  if (g.categories) {
    const cats = glanceCats(g);
    // What the last week asks is said over it already (game-week.tsx data-week-stake).
    const said = o.counted && cats?.now ? null : cats?.now ? (catsLead({ ...cats, stake: undefined })?.fact ?? null) : null;
    if (!left && !theirsLeft) return [said, "final once the box scores are in"].filter(Boolean).join(" · ");
    return [said, onWords, comeWords, themName && !theirsLeft ? `${themName}'s all played` : themName && theirsToCome && !live.theirsHidden ? `${themName} has ${theirsToCome} to come` : null].filter(Boolean).join(" · ") || "Under way";
  }
  if (!left && !theirsLeft) return `${alone ? `Your ${d1(live.you)} is in` : lead > 0 ? `You're up ${d1(live.you)} to ${d1(live.them ?? 0)}` : lead < 0 ? `You're down ${d1(live.you)} to ${d1(live.them ?? 0)}` : lead1} · final once the box scores are in`;
  if (themName && !theirsLeft && lead > 10 * left) return ["You've clinched it", `up ${d1(lead)}`, onWords, comeWords].filter(Boolean).join(" · ");
  if (themName && !theirsLeft && lead <= 0) return [lead1, `you need ${d1(-lead + 0.1)} more`, onWords, comeWords].filter(Boolean).join(" · ");
  if (themName && !left && theirsLeft && lead < 0 && -lead > 10 * theirsLeft) return `${who} ${who === "You" ? "have" : "has"} clinched it · down ${d1(-lead)} · you're all played`;
  if (themName && !left && theirsLeft) return [lead1, "you're all played", lead > 0 ? `${who} ${who === "You" ? "need" : "needs"} ${d1(lead + 0.1)} more` : null].filter(Boolean).join(" · ");
  // Theirs still to play, said too (the cold read: "You lead by 93.2" said nothing of Forgetter's six to come).
  return [lead1, onWords, comeWords, themName && !theirsLeft ? `${themName}'s all played` : themName && theirsToCome && !live.theirsHidden ? `${themName} has ${theirsToCome} to come` : null].filter(Boolean).join(" · ");
}

export function scoreWords(a: number, b: number | null): string {
  if (b === null) return fmt(a);
  return a < 0 || b < 0 ? `${fmt(a)} to ${fmt(b)}` : `${fmt(a)}–${fmt(b)}`;
}
/** Head to head's week as its points are counted: picks right (lane 6 part 52, MatchupView.right: the Head-to-head pick'em) say the
 *  count, "6 right to 4" ("6–4" read as a final score); any other, scoreWords. */
export function matchScore(a: number, b: number | null, right = false): string {
  return right ? (b === null ? `${fmt(a)} right` : `${fmt(a)} right to ${fmt(b)}`) : scoreWords(a, b);
}

/** A record as the table says it: wins, losses, and ties only when there are some (`ties`: always, where a tie is a usual result:
 *  a categories game's, so "21–15–0" beside "20–15–1", never "21–15": lane 6 part 13). */
export function recordWords(r: TableRow["record"], ties = false): string | null {
  if (!r) return null;
  return `${r.wins}–${r.losses}${r.ties || ties ? `–${r.ties}` : ""}`;
}

function sideOfRow(r: TableRow, ties = false): WeekSide {
  // No record before anything's played (lane 6 part 13: "0–0–0" under both faces before the first week said nothing).
  const played = !!r.record && r.record.wins + r.record.losses + r.record.ties > 0;
  return { playerId: r.playerId, userId: r.userId, name: r.you ? "You" : first(r.name), record: played ? recordWords(r.record, ties) : null, seed: r.record?.seed ?? null };
}

/** A one-game game (a team's next game: a span of one week): its page leads with the game and its result, never a season's words
 *  ("Season over", a record, a place, a grid of one column). */
export const oneGame = (g: GameView) => g.from !== null && g.to !== null && g.to === g.from;

/** A held week's one Show (One yellow a screen; lane 6 part 48: Ann's championship page drew "Show Wk 4" outlined beside its state
 *  and "Show Wk 4's results" yellow under it): the page's reveal while a week waits behind your mark (`reveal`), else the card's own
 *  Show for a week under way that's held for you (`week`); never both. A sport's one game held live shows on its own card (neither). */
export function weekShowOf(tone: WeekTone | null | undefined, o: { revealEp: number | null; begunHeld: boolean; oneGameHeld?: boolean }): "reveal" | "week" | null {
  if ((tone === "behind" || tone === "early") && o.revealEp !== null && !o.oneGameHeld) return "reveal";
  return o.begunHeld ? "week" : null;
}

export function thisWeek(g: GameView, c: WeekContext): WeekCard | null {
  const w = cardOf(g, c);
  const ended = w && c.sport ? endedOf(g, c, w) : null;
  // The hero says who won and where you came: no second line saying it again.
  return w && ended ? { ...w, ended, state: "", big: null } : w;
}

/** Who won a game that's over, and you beside them; null where there's no winner to lead with: still on, called off, nobody scored, everyone
 *  level, a couch's own game, you alone, or one matchup whose score is the card. */
function endedOf(g: GameView, c: WeekContext, w: WeekCard): WeekCard["ended"] {
  const me = g.you;
  if (!me || w.tone !== "over" || g.coop || g.table.length < 2 || (w.kind !== "standing" && !w.champion) || w.label === "The draft" || g.through < (g.from ?? 1)) return null;
  const champ = g.table.find((r) => r.record?.champion) ?? null;
  const won = champ ? [champ] : g.table.filter((r) => r.place === 1);
  if (!won.length || won.length === g.table.length) return null;
  // A title's: no record beside it (3–1 stood under a winner whose squares say four wins: a record stops where the playoffs start).
  const title = !!champ && !!g.matchups?.playoffs;
  const value = (r: TableRow) => (title ? null : g.matchups && r.record ? recordWords(r.record, g.categories?.by === "categories") : c.total ? c.total(r) : null);
  const sorted = [...won].sort((a, b) => Number(b.you) - Number(a.you));
  return {
    winners: sorted.map((r) => ({ playerId: r.playerId, userId: r.userId ?? null, name: r.you ? "You" : first(r.name) })),
    title,
    value: value(won[0]),
    you: won.some((r) => r.you) ? null : { userId: me.userId ?? null, playerId: me.playerId, place: me.rank.startsWith("T") ? `Tied ${ordinal(Number(me.rank.slice(1)))}` : ordinal(me.place), value: value(me) },
  };
}

function cardOf(g: GameView, c: WeekContext): WeekCard | null {
  const me = g.you;
  if (!me) return null;
  const single = oneGame(g);
  const cats = g.categories?.by === "categories";
  const sideOf = (r: TableRow): WeekSide => (single ? { ...sideOfRow(r), record: null, seed: null } : sideOfRow(r, cats));
  const you = sideOf(me);
  const W = c.words;
  const row = (id: string | null | undefined) => (id ? (g.table.find((r) => r.playerId === id) ?? null) : null);
  const champ = g.table.find((r) => r.record?.champion) ?? null;
  const solo = g.players <= 1 || g.solo === "practice";
  // A game of questions is on its sheet's episode (a one-week game plays that week, not the show's next: BACKLOG 382).
  // Never past the game's own span (lane 6 part 36): a one-game draft on the Pacers' season named the season's next game ("IND @ LAL ·
  // First game Mon", the Lakers on Monday) once its own (at the Clippers) was played; a game's last episode is its plate's.
  const nextEp0 = g.lineup?.episode ?? g.pick?.episode ?? g.sheet?.episode ?? c.next?.number ?? null;
  const nextEp = nextEp0 !== null && g.to !== null && g.to !== undefined && nextEp0 > g.to ? g.to : nextEp0;
  // A tour's tournament starts (lane 6 part 25: one event, no first of its games); so does a team's game (part 36: it is the game).
  const when = c.underWay ?? (c.next && c.next.number === nextEp && c.next.when ? `${c.sport ? (raceStep(W.episode) === "week" && !/^game$/i.test(W.episode) ? "First game" : "Starts") : "Airs"} ${c.next.when}` : null);
  // Round e3n: a sport's last round is the championship; a show's, the final.
  const FINAL = c.sport ? "The championship" : "The final";
  const due = !!c.move?.due;
  const caught = g.catchUp && g.catchUp.latest >= g.catchUp.week ? g.catchUp.week : null;
  const waitingEp = g.revealFirst ?? caught ?? (c.reveal && c.reveal.episode > (c.seen ?? 0) ? c.reveal.episode : null);
  const latest = caught !== null ? g.catchUp!.latest : c.aired;
  const behind = waitingEp !== null;
  const early = behind && c.reveal?.stage === "early" && c.reveal.episode === waitingEp;

  // Round e3n: a draft to come or under way (a snake's picks being made): nobody has a team yet, so the draft is the card, never a
  // matchup or a bye.
  // Lane 6 part 21: once you've picked, your picks so far as faces, each with its name, never a bare "You" while the draft is under
  // way. The faces say them: no line repeating their names under them (the NBA live test's review, 2026-12-20).
  if (g.drafting) {
    const picked = g.you?.team ?? [];
    const state = !picked.length ? "Your team comes from the draft" : "";
    return { kind: "standing", label: "The draft", you, them: null, stand: null, state, tone: "due", score: null, mine: picked.length ? picked : null, theirs: null, last: null, champion: null, episode: null };
  }
  // Rule 2 for a draft (lane 6 part 22): its game's kickoff closed it with picks unmade, said once: nobody's team (it never got going),
  // or how many of yours it made (a full team says nothing).
  const shut = g.draftShut;
  if (shut && !shut.made) {
    return { kind: "standing", label: "The draft", you, them: null, stand: null, state: "The game started before anyone picked", tone: "over", score: null, mine: null, theirs: null, last: null, champion: null, episode: null };
  }
  const shutWords = shut && shut.mine < shut.of ? `You drafted ${shut.mine} of ${shut.of} before it started` : null;

  // ---- head to head ----
  const m = g.matchups;
  if (m && !solo) {
    const last = m.last && m.last.points !== null ? lastLine(g, m.last, W) : null;
    if (g.over && single && m.last && m.last.points !== null) {
      // The game's result is the card: both sides, the score, who won and by how much.
      const l = m.last;
      const opp = row(l.opponent);
      const by = fmt(Math.abs(l.points! - (l.against ?? 0)));
      const state =
        l.result === "win" ? `You won by ${by}` : l.result === "loss" ? `${opp ? first(opp.name) : "They"} won by ${by}` : l.result === "tie" ? "A tie" : "Counted for nobody";
      return {
        kind: "matchup",
        label: `${epName(W, l.episode, "tag")} · Final`,
        you,
        them: opp ? sideOf(opp) : null,
        stand: l.stand ?? null,
        state,
        tone: "over",
        score: { you: fmt(l.points!), them: l.against === null ? "–" : fmt(l.against), early: false },
        mine: null,
        theirs: null,
        last: null,
        champion: null,
        episode: l.episode,
      };
    }
    if (g.over && single) {
      // Over without a result (called off): said once, no season's words.
      return { kind: "standing", label: "Final", you, them: null, stand: null, state: "It wasn't played: it counts for nobody", tone: "over", score: null, mine: null, theirs: null, last: null, champion: null, episode: m.last?.episode ?? null };
    }
    // The champion decided as far as this seat has seen (at its own pace others may still be catching up): its season's over.
    if (g.over || (champ && !m.next && !behind)) {
      const won = champ?.you;
      const fin = m.playoffs?.bracket.at(-1)?.games[0];
      const finLine: WeekCard["last"] =
        fin && fin.winner && fin.a && fin.b && fin.aPoints !== null && fin.bPoints !== null
          ? (() => {
              const w = fin.winner === fin.a ? fin.a : fin.b, l = fin.winner === fin.a ? fin.b! : fin.a!;
              const [wp, lp] = fin.winner === fin.a ? [fin.aPoints!, fin.bPoints!] : [fin.bPoints!, fin.aPoints!];
              const name = (id: string) => (id === me.playerId ? "You" : first(row(id)?.name ?? "someone"));
              const ep = m.playoffs!.bracket.at(-1)!.episode;
              return { episode: ep, line: `${epName(W, ep, "tag")} · ${FINAL} · ${name(w)} beat ${name(l) === "You" ? "you" : name(l)} · ${scoreWords(wp, lp)}`, result: w === me.playerId ? "win" : l === me.playerId ? "loss" : "final" };
            })()
          : null;
      const place = me.rank.startsWith("T") ? `tied ${ordinal(Number(me.rank.slice(1)))}` : ordinal(me.place);
      // A sport's season not won (round e3n's check): your own place first, the champion named once under it.
      if (c.sport && champ && !won)
        return { kind: "standing", label: "Season over", you, them: null, stand: null, big: `${place[0].toUpperCase()}${place.slice(1)} · ${you.record}`, state: `${first(champ.name)} won the title`, tone: "over", score: null, mine: null, theirs: null, last: finLine ?? last, champion: null, episode: finLine?.episode ?? m.last?.episode ?? null };
      return {
        // Without a champion (no playoffs) there's nobody to face: your place, not a matchup against a bye.
        kind: champ ? "matchup" : "standing",
        label: "Season over",
        you,
        them: null,
        stand: null,
        // A sport's champion: the hero says it and the final's line has the score (the check: the win said three times).
        state: won ? (c.sport ? "" : `You won the season · ${you.record}`) : `You finished ${place} · ${you.record}`,
        tone: "over",
        score: null,
        mine: null,
        theirs: null,
        last: finLine ?? last,
        champion: champ ? sideOf(champ) : null,
        episode: finLine?.episode ?? m.last?.episode ?? null,
      };
    }
    const next = m.next;
    const opp = row(next?.opponent);
    const them = opp ? sideOf(opp) : null;
    const po = m.playoffs;
    const seeded = !!po?.seeds?.length;
    const round = next?.round ?? null;
    const roundName = round === null ? null : po && round >= po.rounds ? FINAL : `Playoffs · round ${round}`;
    // A time beside its own week only (lane 6 part 55): held at Week 11, the plate's Week 12 matchup said Week 13's open picks' "First
    // game Mon, Dec 28" (the week's when is the sheet's, nextEp's).
    const ownWhen = !next || next.episode === nextEp ? when : null;
    const label = [roundName, next ? `${epName(W, next.episode, "tag")}` : nextEp !== null ? `${epName(W, nextEp, "tag")}` : null, roundName ? null : ownWhen].filter(Boolean).join(" · ");
    // Out of the playoffs once they're seeded (how far they went, in the ladder's words, never OUT): the final's two still shown, small.
    if (seeded && !me.record?.alive && !next) {
      const run = playoffRun(po, me.side?.id ?? me.playerId);
      const went = run && run.how !== "in" ? runWords(run) : "Out of the playoffs";
      const place = me.rank.startsWith("T") ? `tied ${ordinal(Number(me.rank.slice(1)))}` : ordinal(me.place);
      const bracket = po?.bracket.at(-1) ?? null;
      const fin = bracket?.games[0] ?? null;
      const a = row(fin?.a ?? null), b = row(fin?.b ?? null);
      const seedOf = (r: TableRow | null) => (r?.record?.seed ? ` (${r.record.seed})` : "");
      // Played (this seat has seen it): who won it and the score; else its two and their seeds.
      const won = fin?.winner && fin.aPoints !== null && fin.bPoints !== null ? (fin.winner === fin.a ? [a, b, fin.aPoints, fin.bPoints] as const : [b, a, fin.bPoints, fin.aPoints] as const) : null;
      const finalLine: WeekCard["last"] =
        a && b && bracket
          ? won && won[0] && won[1]
            ? { episode: bracket.episode, line: `${epName(W, bracket.episode, "tag")} · ${FINAL} · ${first(won[0].name)} beat ${first(won[1].name)} · ${scoreWords(won[2]!, won[3]!)}`, result: "final", playerId: won[0].playerId }
            : { episode: bracket.episode, line: `${epName(W, bracket.episode, "tag")} · ${FINAL} · ${first(a.name)}${seedOf(a)} vs ${first(b.name)}${seedOf(b)}`, result: "final", playerId: a.playerId }
          : last;
      return {
        kind: "standing",
        label: c.sport ? "Out of the championship" : po && po.rounds === 1 ? `The final · ${epName(W, po.from, "tag")}` : `The playoffs · from ${epName(W, po?.from, "tag")}`,
        you,
        them: null,
        stand: null,
        ...(c.sport ? { big: `${place[0].toUpperCase()}${place.slice(1)} · ${you.record}` } : {}),
        state: c.sport ? (won && won[0] ? `${first(won[0].name)} won the title` : bracket ? `The top two play for the title in ${epName(W, bracket.episode, "tag")}` : "The top two play for the title") : `${went} · ${place} · ${recordInWords(me.record)}`,
        tone: "out",
        score: null,
        mine: null,
        theirs: null,
        last: finalLine,
        champion: null,
        episode: null,
      };
    }
    // Both lineups as they stand (`open`: before the lock, the game showing starters once set), or as they locked.
    const both = c.locked && next && c.locked.episode === next.episode ? c.locked : null;
    const lock = both && !both.open ? both : null;
    // A game with no lineup (lane 6 part 52, the Head-to-head pick'em: picks, no starters) has no places to hold: two dashed boxes
    // under the opponent read as a lineup still to come.
    const theirsBefore = both?.open ? both.theirs : next?.opponent && g.lineup ? "hidden" : null;
    const mine = lock ? lock.mine : g.lineup && g.lineup.episode === next?.episode ? g.lineup.starters : null;
    let state: string;
    let tone: WeekTone;
    // Lane 6 part 8: the week being played and counted for you (never in a held copy: weekLive is null there).
    const live = !behind && g.weekLive && next && g.weekLive.episode === next.episode ? g.weekLive : null;
    if (behind) {
      const w = waitingEp as number;
      // A week still being played has no results to wait for (lane 6 part 59): said as on, apart ("Wk 11's results are waiting for
      // you. Wk 12 is on now.").
      const on = c.on != null && c.on === latest && latest > w ? latest : null;
      const done = on === null ? latest : latest - 1;
      const more = done > w && !early ? `${epName(W, w, "tag")} ${done === w + 1 ? "and" : "to"} ${done} are` : `${epName(W, w, "tag")}'s ${early ? "early results are" : "results are"}`;
      state = `You're up to ${epName(W, w - 1, "tag")}. ${more} waiting for you.${on === null ? "" : ` ${epName(W, on, "tag")} is on now.`}`;
      tone = early ? "early" : "behind";
    } else if (live) {
      state = liveWords(g, live, them?.name ?? null, { counted: true });
      tone = "live";
    } else if (c.move && c.move.kind !== "lineup" && c.move.kind !== "pick") {
      state = "";
      tone = due ? "due" : "waiting";
    } else if (g.lineup?.locked && g.lineup.lockedBy && g.lineup.episode === next?.episode) {
      // Locked by its day's or week's first game, before its own (BACKLOG 76): what locked it, said once.
      state = `Locked when the ${g.lineup.lockedBy}'s first game began · it plays as it stands`;
      tone = "locked";
    } else if (lock) {
      state = "Lineups locked · results when they're in";
      tone = "locked";
    } else if (g.lineupDue && g.lineupDue.episode === next?.episode) {
      // A sport's lineup that needs you: its strip says why, and never "You're set" over "Hunt out" (lane 6 part 58).
      state = "";
      tone = "due";
    } else if (g.lineup && !g.lineup.set) {
      state = g.lineup.captainless ? "Nobody is your captain" : g.lineup.carried ? "Your lineup isn't set · last week's stands in till then" : "Your lineup isn't set";
      tone = due ? "due" : "plain";
    } else if (g.lineup?.set && g.lineup.games && g.lineup.starters.some((id) => g.lineup!.games![id]?.bye)) {
      // Round e3n: a starter whose team has no game this week isn't set: said by name.
      const byes = g.lineup.starters.filter((id) => g.lineup!.games![id]?.bye).map((id) => first(g.cast.find((x) => x.id === id)?.name ?? "someone"));
      state = `${g.lineup.starters.length - byes.length} of ${g.lineup.slots} play · ${byes.join(" and ")} ${byes.length === 1 ? "is" : "are"} on a bye`;
      tone = "due";
    } else if (g.lineup?.set) {
      state = opp && !both?.open ? `You're set · ${them?.name}'s ${c.sport ? "starters show as each game starts" : "shows when it locks"}` : "You're set";
      tone = "set";
    } else {
      state = "";
      tone = "plain";
    }
    // Lane 6 part 8: a week under way but held for you (its scores hidden, or your own pace): that it's under way and how many of
    // yours are still to play (kickoffs, no spoiler); the page puts the week's Show under it.
    const begun = !behind && !live && c.sport && g.weekBegun && next && g.weekBegun.episode === next.episode && g.lineup?.episode === next.episode && g.lineup.games ? g.lineup : null;
    if (begun && tone === "set") {
      const toPlay = begun.starters.filter((id) => !begun.games![id]?.locked).length;
      // Lane 6 part 9 (the part 8 cold read: "scores hidden" beside last week's shown score): which week's.
      const held = `${epName(W, next!.episode, "short")}'s scores hidden`;
      state = toPlay ? `Under way · ${toPlay} of your ${begun.starters.length} still to play · ${held}` : `Under way · ${held}`;
    }
    // The championship: what decides it, said once (Round e3n).
    if (roundName === FINAL && c.sport && !behind) state = state ? `Most points wins the title · ${state}` : "Most points wins the title";
    // Last week's opponent hasn't watched it yet (own pace): you may see your result; say they haven't.
    const lastOpp = m.last ? row(m.last.opponent) : null;
    const lastBehind = !behind && lastOpp && m.last && g.pace?.others.some((o) => o.name === lastOpp.name && o.week !== null && o.week <= m.last!.episode);
    // A sport's says nothing: it changes nothing for you (the main session, lane 6 part 3: "cryptic for grandma").
    if (lastBehind && last && !c.sport) last.line += ` · ${first(lastOpp!.name)} hasn't watched it yet`;
    return {
      kind: "matchup",
      label,
      you,
      them,
      stand: next?.stand ?? null,
      state,
      tone,
      score: !live ? null : g.categories ? ((n) => (n ? { you: String(n.won), them: String(n.lost), early: true } : null))(glanceCats(g)?.now) : { you: fmt(live.you), them: live.them === null ? "–" : fmt(live.them), early: true },
      mine,
      theirs: lock ? (lock.theirs ?? null) : theirsBefore,
      ...(both?.open && both.hidden ? { theirsHidden: both.hidden } : {}),
      last: behind ? null : last,
      champion: null,
      episode: next?.episode ?? null,
    };
  }

  // ---- solo, and every other game: your place and the gap ----
  const total = g.plays.kind === "result" ? recordWords(me.record) : c.total ? c.total(me) : `${fmt(me.total)} ${me.total === 1 ? "point" : "points"}`;
  if (solo) {
    const best = me.weeks.length ? Math.max(...me.weeks.map((w) => w.total)) : null;
    return {
      kind: "solo",
      label: [nextEp !== null ? `${epName(W, nextEp, "tag")}` : null, when].filter(Boolean).join(" · "),
      you,
      them: null,
      stand: null,
      state: [`${total} so far`, best !== null ? `best week ${fmt(best)}` : null].filter(Boolean).join(" · "),
      tone: due ? "due" : behind ? "behind" : "plain",
      score: null,
      mine: g.lineup?.starters ?? null,
      theirs: null,
      last: null,
      champion: null,
      episode: me.weeks.at(-1)?.episode ?? null,
    };
  }
  const above = g.table.find((r) => r.place === me.place - 1) ?? g.table.find((r) => r.place < me.place && !r.you) ?? null;
  // The gap in what the game ranks by: weeks won, or points.
  const count = (r: TableRow) => (g.weeksWon ? (g.weeksWon[r.playerId] ?? 0) : r.total);
  const gap = above && g.plays.kind !== "result" ? count(above) - count(me) : null;
  // In front by how much, to whom (the check: a bare "in front" had no distance).
  const below = me.place === 1 && g.plays.kind !== "result" ? ([...g.table].filter((r) => !r.you && count(r) < count(me)).sort((a, b) => count(b) - count(a))[0] ?? null) : null;
  const gapWords = (n: number) => (g.weeksWon ? `${fmt(n)} ${n === 1 ? "week" : "weeks"}` : fmt(n));
  const place = me.rank.startsWith("T") ? `Tied ${ordinal(Number(me.rank.slice(1)))}` : ordinal(me.place);
  return {
    kind: "standing",
    label: g.over ? "Final" : [nextEp !== null ? `${epName(W, nextEp, "tag")}` : null, when].filter(Boolean).join(" · "),
    you,
    them: null,
    stand: null,
    // Before its first episode counts everyone's level: how many are playing, never a place (round 5's check). Knocked out
    // (Round 5, BACKLOG 47): the finish, never a chase; the strip says the cut and who plays on.
    // BACKLOG 471, 10: a game being counted as it's played: your place so far.
    state:
      g.from === null || (g.through < g.from && !(g.early != null && g.early >= g.from))
        ? `${g.players} playing · nothing counted yet`
        : g.twists?.outAfter != null ? `${place} of ${g.players} · ${total} · out` : `${place} of ${g.players} · ${total}${g.early != null ? " so far" : ""}${gap && gap > 0 ? ` · ${gapWords(gap)} behind ${whoAt(g.table.filter((r) => r.place === above!.place).map((r) => first(r.name)), above!.place)}` : me.place === 1 && !me.rank.startsWith("T") ? (below ? ` · ${gapWords(count(me) - count(below))} ahead of ${first(below.name)}` : " · in front") : ""}`,
    ...(shutWords ? { note: shutWords } : {}),
    tone: g.over ? "over" : due ? "due" : behind ? "behind" : "plain",
    score: null,
    mine: g.lineup?.starters ?? null,
    theirs: null,
    last: null,
    champion: null,
    episode: me.weeks.at(-1)?.episode ?? null,
  };
}

function lastLine(g: GameView, l: NonNullable<NonNullable<GameView["matchups"]>["last"]>, W: WeekContext["words"]): WeekCard["last"] {
  const opp = g.table.find((r) => r.playerId === l.opponent);
  const who = opp ? first(opp.name) : l.stand === "median" ? (g.categories ? "the others' middle" : "the middle score") : "a bye";
  if (l.result === null) return { episode: l.episode, line: `${epName(W, l.episode, "tag")} · Counted for nobody · records unchanged`, result: "quiet" };
  // Lane 6 part 7 (the part 6 cold read's first miss: "Beat Fan" beside Fan's held week): at their own pace an opponent who hasn't
  // played the week yet can still change that lineup, so it's a lead, not a result, and never the win's colour.
  if (opp?.toPlay?.includes(l.episode)) {
    const lead = l.result === "win" ? `Ahead of ${who}` : l.result === "loss" ? `Behind ${who}` : `Level with ${who}`;
    return { episode: l.episode, line: `${epName(W, l.episode, "tag")} · ${lead} · ${matchScore(l.points ?? 0, l.against, !!g.matchups?.right)}`, result: "quiet", open: who };
  }
  const verb = l.result === "win" ? `Beat ${who}` : l.result === "loss" ? `Lost to ${who}` : `Tied ${who}`;
  // A categories game's plate says the verdict alone: the categories card under it opens on the same week and says how many ("You
  // took 8 of 9 against Cy" over its strip), so the plate's "8 of 9 categories" said it twice (lane 6 part 12's check, P1).
  if (g.categories) return { episode: l.episode, line: `${epName(W, l.episode, "tag")} · ${verb}`, result: l.result };
  return { episode: l.episode, line: `${epName(W, l.episode, "tag")} · ${verb} · ${matchScore(l.points ?? 0, l.against, !!g.matchups?.right)}`, result: l.result };
}
