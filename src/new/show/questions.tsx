"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronRight, ListChecks, X } from "lucide-react";
import { calm, lockTime, ticks } from "../clock";
import { answersApi, useAfterAnswers, useGameQuestions, type GameQuestions, type QuestionFace, type QuestionView, type SheetMove } from "../data";
import { Avatar, useNow } from "../ui/bars";
import { Btn } from "../ui/parts";
import { picked as hasPick } from "@/lib/sports/week-pick";
import { surname } from "@/lib/sports/matchup-game";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Face, IconBox } from "./parts";
import { Answer, ANSWERED_HERE } from "./answer-controls";
import { RunBar, runClosed, runSaved } from "./moves-run-store";

// A game's questions (docs/PLAN-start-a-game-gpt.md step A4 part 2; the server's answers.ts): a Prediction Sheet's, or a draft's
// finale predictions, opened from anywhere signed in with openSheet. One sheet, as Call it's (calls.tsx):
//   - before they lock: each question with its points, grouped by when it locks (this episode's at its start, the season's at
//     the game's first, finale predictions at the finale), with the countdown; a person as faces (who's still in as far as you've
//     seen, from the server), yes or no, over or under and choices as chips, a number on a stepper. A tap again takes an answer
//     back; Save sends what changed (null for one taken back). Someone behind sees "it waits until you've seen Episode 5" where
//     the faces would be: who's still in would give it away. Nobody's answer leaves the server before its lock, only a count.
//   - once one locks: everyone's answers, yours first; once it's settled as far as you've seen, what was right, a tick or a
//     cross, what each earned, and your points on a plate. Graded on the server at your mark, never ahead of it.
// Also the rows that open it: Tonight's Extras and This week (to fill it in), an episode you've seen (how it went), finale
// predictions on a draft. Nothing polls.

export type SheetTarget = {
  seasonId: string;
  leagueId: string;
  /** An episode's questions (how they went); null: this week's. */
  episode: number | null;
  /** The game's name ("Prediction Sheet", or a draft's, for its finale predictions). */
  game: string;
  finale?: boolean;
};

type Store = { target: SheetTarget | null; n: number };
let store: Store = { target: null, n: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { target: null, n: 0 };

/** Open a game's questions: this week's (to answer), or an episode's (how they went). */
export function openSheet(target: SheetTarget) {
  store = { ...store, target: null };
  emit();
  setTimeout(() => {
    store = { target, n: store.n + 1 };
    emit();
  }, 30);
}

const close = () => {
  store = { ...store, target: null };
  emit();
  runClosed("questions");
};
/** Close the questions sheet unsaved (a run's Skip: moves-run.tsx). */
export const closeQuestions = close;

/** The sheet's host, in the signed-in layout. */
export function QuestionSheets() {
  const { target, n } = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
  return <QuestionSheet key={n} target={target} onOpenChange={(o) => !o && close()} />;
}

// ---------- the words ----------

const first = (name: string) => name.split(" ")[0];
const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
/** An episode as people name it: a team's game by its opponent ("Week 11 at Bengals"), else the season's word ("Episode 4", a slate's
 *  "Week 9": show-words.ts epName). */
const epOf = (d: Pick<GameQuestions, "names" | "word">, n: number) => d.names?.[n]?.long ?? `${d.word ?? "Episode"} ${n}`;
const isIn = (v: unknown) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** A stake in an answer ({ answer, stake } or a ticket's { legs, stake }), 0 for none. */
const stakeIn = (v: unknown) => {
  const n = v && typeof v === "object" ? (v as { stake?: unknown }).stake : 0;
  return typeof n === "number" && n > 0 ? n : 0;
};
/** The question with its stake's most for what's in the sheet now (the user, 2026-12-03: a slider never goes past your balance):
 *  the server's room (what's left of the bank, its other saved stakes off) less what the sheet's other questions stake beyond what
 *  they'd saved, then the wager's own cap. With bonus bets (the user, 2026-12-11): tonight's budget, the bonus bets and, only once
 *  `bankOn` (Add from your bank), the bank's room tonight, less what the sheet's other bets stake. */
function withRoom(q: QuestionView, all: QuestionView[], picked: Record<string, unknown>, d: GameQuestions, bankOn: boolean): QuestionView {
  if (q.stakeRoom == null) return q;
  const cap = typeof q.wager === "number" ? q.wager : Infinity;
  const b = d.bank;
  if (b?.bonus && q.status === "open" && q.asked !== "once") {
    // The user, 2026-12-12: a bet uses at most `one` of the bonus bets (half of them), the rest of it the bank's. The bonus bets this
    // bet can still use, then (with the bank on) what the bank may still give tonight past what the other bets draw from it.
    const others = all.filter((o) => o.id !== q.id && o.stakeRoom != null && o.status === "open" && o.asked !== "once").map((o) => stakeIn(picked[o.id]));
    const total = others.reduce((n, x) => n + x, 0);
    const shared = Math.min(b.bonus.each, shareOf(others, b.bonus.one));
    const bonusHere = Math.min(b.bonus.one ?? Infinity, Math.max(0, b.bonus.each - shared));
    const bankHere = bankOn ? Math.max(0, b.room - (total - shared)) : 0;
    return { ...q, bonusBets: true, bankCanAdd: !bankOn && b.room > 0, stakeMost: Math.max(0, Math.min(bonusHere + bankHere, cap)) };
  }
  // (A bet that waits, playing together and behind, is still one of the game's bets: it says what it wins as the open ones do.)
  if (b?.bonus && q.asked !== "once" && q.status !== "closed") return { ...q, bonusBets: true };
  const more = all.filter((o) => o.id !== q.id && o.stakeRoom != null && o.status === "open").reduce((n, o) => n + stakeIn(picked[o.id]) - stakeIn(o.mine), 0);
  return { ...q, stakeMost: Math.max(0, Math.min(q.stakeRoom - more, cap)) };
}
/** Tonight's stakes as the sheet has them (typed or saved), on the bets that draw on the bank. */
const stakesNow = (d: GameQuestions, picked: Record<string, unknown>) => d.questions.filter((q) => q.status === "open" && q.stakeRoom != null && q.asked !== "once").map((q) => stakeIn(picked[q.id]));
const stakedNow = (d: GameQuestions, picked: Record<string, unknown>) => stakesNow(d, picked).reduce((n, x) => n + x, 0);
/** The bonus bets some stakes can use, each held to the most on one bet (`one`; null: any): the wallet's share. */
const shareOf = (stakes: number[], one: number | null | undefined) => stakes.reduce((n, x) => n + (one == null ? x : Math.min(x, one)), 0);
/** Round e3b: a bank's three figures at the head of its bets (R2, R3: "bank" names one number; what's on these bets and what's left are
 *  their own), `left` moving as a stake is typed: the bank less what's on the line, less what's typed here and not saved yet. (A bank
 *  with no bonus bets; one with them has BudgetHead.) */
function BankBar({ d, picked }: { d: GameQuestions; picked: Record<string, unknown> }) {
  const b = d.bank;
  if (!b) return null;
  const open = d.questions.filter((q) => q.status === "open" && q.stakeRoom != null);
  const typed = open.reduce((n, q) => n + stakeIn(picked[q.id]), 0);
  const saved = open.reduce((n, q) => n + stakeIn(q.mine), 0);
  const left = Math.max(0, Math.round((b.left - typed + saved) * 10) / 10);
  const cell = (label: string, v: number, strong = false) => (
    <span className="min-w-0 flex-1 px-3 py-2">
      <small className="type-caption block text-[11.5px] tracking-[0.06em] text-muted-foreground">{label}</small>
      <b className={`type-num block text-num leading-none ${strong ? "text-foreground" : "text-muted-foreground"}`}>{v}</b>
    </span>
  );
  return (
    <div data-bank-bar data-bank-left={left} className="mb-1 mt-1 flex divide-x divide-border rounded-[10px] bg-secondary">
      {cell("Bank", b.balance)}
      {cell("On these", Math.round((typed + (b.onLine - saved)) * 10) / 10)}
      {cell("Left", left, true)}
    </div>
  );
}
const n0 = (x: number) => String(Math.round(x * 10) / 10);
/** A payout times as it reads: 2, 1½, 0.4. */
const timesWord = (x: number) =>
  Number.isInteger(x) ? String(x) : Number.isInteger(x * 4) ? `${Math.floor(x) || ""}${["", "¼", "½", "¾"][(x * 4) % 4]}` : String(Math.round(x * 100) / 100);
/**
 * Tonight's budget, the head of a betting pool's sheet (the user, 2026-12-11: a bank plus bonus bets each episode; airy). One figure,
 * the bonus bets still to place; one track in two parts, the bonus bets filling first, then (after the mark) what's drawn from the
 * bank up to its limit; one sentence for the whole night's risk (the bonus bets cover a night's losing stakes first, so the risk is the
 * night's, never a bet's); and Add from your bank, off until asked for, so a slider dragged too far can't spend the bank
 * (docs/design-round/e3b-shape.md, "The new rules' shape"). "Bank" names one number here: the balance, quiet at the edge.
 */
function BudgetHead({ d, picked, bankOn, onBank, until }: { d: GameQuestions; picked: Record<string, unknown>; bankOn: boolean; onBank: (on: boolean) => void; until: string }) {
  const b = d.bank!;
  const each = b.bonus!.each;
  const staked = stakedNow(d, picked);
  // A bet's bonus bets are held to the most on one bet; the rest of it is the bank's.
  const used = Math.min(each, shareOf(stakesNow(d, picked), b.bonus!.one));
  const left = Math.max(0, each - used);
  const fromBank = Math.max(0, staked - used);
  // The bank's part of the track, held to twice the bonus bets' so a bank with no limit doesn't shrink them to a sliver.
  const bankSpan = Math.min(b.room, each * 2);
  const waits = d.questions.filter((q) => q.status === "behind" && q.stakeRoom != null && q.catchUp != null);
  const risk = !staked ? `Use them before ${until} or they're gone.` : fromBank ? `${n0(fromBank)} of your bank at risk.` : "Nothing at risk: your bonus bets cover these.";
  return (
    <div data-bank-bar data-bonus-left={left} data-from-bank={fromBank} data-bank-balance={b.balance} className="mb-6 mt-2">
      <div className="flex items-end justify-between gap-3">
        {left > 0 ? (
          <p className="min-w-0">
            <b className="type-num text-[44px] leading-[.9]">{n0(left)}</b>
            <span className="ml-2 text-body text-muted-foreground">bonus {left === 1 ? "bet" : "bets"} left</span>
          </p>
        ) : (
          <b className="min-w-0 text-[20px] leading-tight">All {n0(each)} bonus bets placed</b>
        )}
        <span className="type-num flex-none pb-0.5 text-num-row text-muted-foreground">Bank {n0(b.balance)}</span>
      </div>
      <div aria-hidden className="mt-3 flex gap-0.5">
        <span className="h-1.5 overflow-hidden rounded-[2px] bg-border" style={{ flexGrow: each, flexBasis: 0 }}>
          <i className="block h-full bg-foreground transition-[width] duration-200 ease-out" style={{ width: `${Math.min(100, (used / each) * 100)}%` }} />
        </span>
        {b.room > 0 && (
          <span className={`h-1.5 overflow-hidden rounded-[2px] ${bankOn ? "bg-border" : "outline-1 -outline-offset-1 outline-border"}`} style={{ flexGrow: bankSpan, flexBasis: 0 }}>
            <i className="block h-full bg-muted-foreground transition-[width] duration-200 ease-out" style={{ width: `${Math.min(100, (fromBank / b.room) * 100)}%` }} />
          </span>
        )}
      </div>
      <p data-bank-risk className={`mt-2.5 text-body-small leading-snug ${fromBank ? "text-foreground" : "text-muted-foreground"}`}>
        {risk}
      </p>
      {/* Playing together and behind: which bets are yours now and which wait, said once at the head (the review of 2026-12-12: three
          surfaces gave three answers). */}
      {waits.length > 0 && (
        <p data-bank-waits className="mt-1 text-detail leading-snug text-muted-foreground">
          {waits.length === 1 ? "One bet opens" : `${waits.length} bets open`} once you&rsquo;ve seen {epOf(d, waits[0].catchUp!)}. The rest {d.questions.filter((q) => q.status === "open" && q.stakeRoom != null && q.answer !== "ticket").length === 1 ? "is" : "are"} open now.
        </p>
      )}
      {b.room > 0 ? (
        <button
          type="button"
          role="switch"
          aria-checked={bankOn}
          data-bank-add={bankOn ? "on" : "off"}
          disabled={fromBank > 0}
          onClick={() => onBank(!bankOn)}
          className="nd-press mt-3 flex min-h-12 w-full items-center gap-3 border-t border-border pt-1 text-left"
        >
          <span className="min-w-0 flex-1 text-row">
            {bankOn ? (
              <>
                From your bank · <b className="type-num">{n0(fromBank)}</b> of {n0(b.room)}
              </>
            ) : (
              <>Add from your bank · up to {n0(b.room)}</>
            )}
          </span>
          <span aria-hidden className={`relative h-[30px] w-[52px] flex-none rounded-full transition-colors ${bankOn ? "bg-foreground" : "bg-secondary shadow-[inset_0_0_0_1px_var(--edge)]"}`}>
            <i className={`absolute top-[3px] size-6 rounded-full transition-[left] ${bankOn ? "left-[25px] bg-background" : "left-[3px] bg-muted-foreground"}`} />
          </span>
        </button>
      ) : b.balance <= 0 ? (
        <p data-bank-empty className="mt-3 border-t border-border pt-3 text-detail leading-snug text-muted-foreground">
          Bank empty: your bonus bets still play.
        </p>
      ) : null}
    </div>
  );
}
const idsOf = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : typeof v === "string" && v ? [v] : []);


/** "Kristin", "Kristin, Sue and Ozzy", "Yes", "4", "Over 3.5". */
/** A question whose answer saves on each tap: a week's picks (a question about each game, still open), as a card's pick does. */
export const savesOnTap = (q: QuestionView) => q.each === "game" && q.status === "open";

/** Whether your answer to a question is all in: a question about each game (a week's Pick'em) once every game still to pick has
 *  your pick (one pick of seven folded the sheet away with six to go: the user, 2026-12-06), any other once it has an answer. */
export function answerComplete(q: QuestionView): boolean {
  const v = q.mine;
  if (v === null || v === undefined || v === "") return false;
  if (q.each !== "game" || !q.games || typeof v !== "object" || Array.isArray(v)) return true;
  const mine = v as Record<string, unknown>;
  return q.games.filter((g) => !g.started && !g.called).every((g) => hasPick(mine[g.id]));
}

export function answerWords(q: QuestionView, v: unknown, cast: Map<string, QuestionFace>): string {
  if (!isIn(v)) return "";
  // Step C6 part 2: a ticket says how many legs and its stake (its legs are the sheet's other questions).
  if (q.answer === "ticket" && v && typeof v === "object" && Array.isArray((v as { legs?: unknown }).legs)) {
    const t = v as { legs: string[]; stake?: number };
    return `${t.legs.length} on a ticket (${t.stake ?? 0} staked)`;
  }
  // A8's: a wager says its stake; an order or confidence its names in order; chips each one's; a split its numbers.
  if (q.wager !== null && v && typeof v === "object" && "answer" in (v as object)) {
    const bet = v as { answer: unknown; stake?: number };
    // A split bet reads "Cirie or Angelina", as the game page's row (the user, 2026-12-12: "and" or "+" read as both needed).
    if (q.split && Array.isArray(bet.answer) && bet.answer.length > 1)
      return `${(bet.answer as string[]).map((id) => first(cast.get(id)?.name ?? "someone")).join(" or ")} (${bet.stake ?? 0} staked)`;
    return `${answerWords({ ...q, wager: null }, bet.answer, cast)} (${bet.stake ?? 0} staked)`;
  }
  if ((q.answer === "order" || q.answer === "confidence") && Array.isArray(v)) return (v as string[]).map((id) => first(cast.get(id)?.name ?? "someone")).join(" › ");
  if (q.answer === "split" && Array.isArray(v)) return (v as number[]).join("-");
  if ((q.answer === "chips" || q.answer === "pairs") && v && typeof v === "object") {
    return Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => (q.answer === "chips" ? `${first(cast.get(k)?.name ?? "someone")} ${String(x)}` : first(cast.get(String(x))?.name ?? "someone")))
      .join(", ");
  }
  // A question about each game (a week's Pick'em): how many picked and the teams, "3 of 7 picked: Eagles, Bills, Ravens" (the
  // games' ids aren't the cast's: it read "someone: ZT Eagles" a game).
  if (q.each === "game" && v && typeof v === "object" && !Array.isArray(v)) {
    const picks = Object.values(v as Record<string, unknown>).map((a) => answerWords({ ...q, each: null }, a && typeof a === "object" ? (a as { answer?: unknown }).answer : a, cast));
    const of = (q.games ?? []).filter((g) => !g.called).length || picks.length;
    return `${picks.length} of ${of} picked: ${picks.join(", ")}`;
  }
  // A question about each person (A6): an answer for each, "Ana: 24, Ben: 22".
  if (q.each && v && typeof v === "object" && !Array.isArray(v)) {
    return Object.entries(v as Record<string, unknown>)
      .map(([id, a]) => `${first(cast.get(id)?.name ?? "someone")}: ${answerWords({ ...q, each: null }, a, cast)}`)
      .join(", ");
  }
  if (q.answer === "group") return idsOf(v).map((id) => cast.get(id)?.name ?? "a group").join(", ");
  if (q.answer === "person") {
    const names = idsOf(v).map((id) => personWords(q, id, cast, "someone"));
    return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  }
  if (q.answer === "yesNo") return v === "yes" ? "Yes" : "No";
  if (q.answer === "overUnder") return `${v === "over" ? "Over" : "Under"} ${q.line ?? ""}`.trim();
  // A side: the team by name (its game's faces, or each game's sides), never its id (C1's public sides showed "9301").
  if (q.answer === "side") return [...(q.faces ?? []), ...(q.games ?? []).flatMap((g) => g.sides)].find((f) => f.id === v)?.name ?? "a team";
  // A kind with no words of its own here (a trivia round, a bracket): that it's in, never how it's stored.
  if (typeof v === "object") return "Answered";
  return String(v);
}

/** A person an answer names: an athlete by surname and number ("Robinson #17", the user's standing rule: lane 6 part 27), never by
 *  first name ("Patrick"), whether the number comes from the open question's pick stats or the game's cast (part 32: a closed one's);
 *  a cast member by first name. */
function personWords(q: QuestionView, id: string, cast: Map<string, QuestionFace>, nobody: string): string {
  const f = cast.get(id);
  const n = q.stats?.rows[id]?.number ?? f?.number ?? null;
  if (!q.stats && !n) return first(f?.name ?? nobody);
  return `${surname(f?.name ?? nobody, f?.last)}${n ? ` #${n}` : ""}`;
}

/** The settle as "by:take" ("results:out"). */
const how = (q: QuestionView) => `${q.settle.by}${"take" in q.settle ? `:${q.settle.take}` : ""}`;
/** The season's to settle: who wins, where they finish. */
const seasonal = (q: QuestionView) => ["results:winner", "results:top", "results:placed", "results:split"].includes(how(q));

/** What the right answer was, in a line ("Kristin went home", "It happened"), or what it waits for. */
export function verdictWords(q: QuestionView, d: GameQuestions, cast: Map<string, QuestionFace>): string {
  const v = q.verdict;
  const ep = q.episode;
  if (!v || v.state === "waiting") {
    if (ep !== null && d.mark !== null && d.mark < ep) return `See ${epOf(d, ep)} to find out`;
    if (seasonal(q)) return "Settles when the season ends";
    if (ep === null && how(q) === "results:out") return "Waiting for the first to go home";
    return ep !== null ? `Waiting for ${epOf(d, ep)}'s results` : "Waiting for the results";
  }
  if (v.state === "off") return `${v.why}: it doesn't count`;
  // A8's: the split as said, an order's names in order, pairs one by one.
  if (q.answer === "split") return v.right[0] ?? "";
  if (q.answer === "pairs") return "Settled pair by pair";
  if (q.answer === "order") return v.right.map((id) => first(cast.get(id)?.name ?? "Someone")).join(" › ");
  if (q.each) return "Settled for each one";
  if (q.answer === "group") return (v.groups ?? []).map((id) => cast.get(id)?.name ?? "A group").join(", ");
  const names = v.right.map((id) => (q.answer === "person" ? personWords(q, id, cast, "Someone") : first(cast.get(id)?.name ?? "Someone")));
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
  if (q.answer === "person") {
    if (how(q) === "results:out") return `${list} went home${ep === null ? " first" : ""}`;
    if (how(q) === "results:winner") return `${list} won`;
    if (how(q) === "results:top") return `The final ${names.length}: ${list}`;
    return list;
  }
  if (q.answer === "yesNo") return v.right[0] === "yes" ? "It happened" : "It didn't happen";
  if (typeof v.value === "number") return q.answer === "overUnder" && q.line !== null ? `It was ${v.value}: ${v.value > q.line ? "over" : v.value < q.line ? "under" : "right on the line"}` : `It was ${v.value}`;
  return list;
}

const COUNT_WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** "Name 3 · ", unless the question already says how many ("Pick three: who has the most receiving yards?": lane 6 part 27, as How it
 *  plays says it once). */
function nameCount(q: QuestionView): string {
  const n = q.pick ?? 1;
  if (n <= 1) return "";
  return new RegExp(`^(?:pick|name) (?:${COUNT_WORDS[n] || n}|${n})\\b`, "i").test(q.ask ?? "") ? "" : `Name ${n} · `;
}

/** The line under a question: what a right answer earns. */
function worth(q: QuestionView): string {
  // Beat the bot (Round 5, Designs needed 21): the rule's own words, once, for every kind (game-spec describe.js beatWords).
  if (q.bot) {
    if (q.answer === "number") return `Closest gets ${pts(q.points)}, if closer than the bot`;
    if ((q.answer === "person" || q.answer === "group") && ((q.pick ?? 1) > 1 || q.each)) return `${nameCount(q)}${pts(q.points)} for each one right that the bot didn't name`;
    // (Round 2's words: "the bot isn't"; while it's open, that the bot answers too and when its call shows.)
    return `${pts(q.points)} if you're right and the bot isn't${q.status === "open" ? ". The bot answers too: its call shows when it locks." : ""}`;
  }
  if (q.answer === "chips") return `${pts(q.points)} for each chip on someone right`;
  if (q.answer === "order") return `${pts(q.points)} for each one in the right place`;
  if (q.answer === "confidence") return "Your surest scores the most";
  if (q.answer === "pairs") return `${pts(q.points)} for each pair right`;
  // A bracket (lane 6 part 24): each right pick, worth more each round.
  if (q.answer === "bracket") return `${pts(q.points)} for each one right in the first round${q.rounds === "same" ? " and every round after" : ", double each round after"}`;
  if (q.answer === "ticket") return q.bonusBets ? "" : "Pays if every leg hits";
  // A bet worth nothing of its own (a betting pool's): what it plays for is the stake.
  // (With bonus bets the bet's head says what it wins, once: "wins 2×".)
  if (q.wager !== null && !q.points) return q.odds === "pool" ? "Stake to play · right shares the wrong stakes" : q.bonusBets ? "" : typeof q.odds === "number" && q.odds !== 2 ? `Right wins ${q.odds - 1} times what you stake` : "Stake to play · right wins what you stake";
  if (q.each) return q.answer === "number" ? `Closest on each gets ${pts(q.points)}` : `${pts(q.points)} for each one right`;
  if ((q.answer === "person" || q.answer === "group") && (q.pick ?? 1) > 1) return `${nameCount(q)}${pts(q.points)} for each one right`;
  if (q.answer === "number") return `Closest gets ${pts(q.points)}`;
  return `${pts(q.points)} if you're right`;
}

/** When a group of questions locks: "Locks Wed 8:05 PM · in 2 days", ticking inside the last day; a question about each game of a
 *  week locks one game at a time, the last at `at` (BACKLOG 382: "Each locks at its kickoff · the last Mon 8:15 PM"). */
function LockLine({ at, closed, byGame = false, untilWatching = false }: { at: string | null; closed: boolean; byGame?: boolean; untilWatching?: boolean }) {
  const t = at ? Date.parse(at) : null;
  const now = useNow(t != null && ticks(t));
  if (closed) return <span className="text-detail font-semibold text-muted-foreground">Locked</span>;
  // At your own pace starting the episode locks it, never a clock (E3's Outlast: "Locks Fri 9:12 AM · in 7 days" on a call still open after).
  if (t == null) return untilWatching ? <span data-sheet-locks className="text-detail text-muted-foreground">Until you start watching</span> : null;
  return (
    <span data-sheet-locks className="text-detail tabular-nums text-muted-foreground">
      {byGame ? `Each locks as its game starts · the last ${lockTime(t, now)}` : `Locks ${lockTime(t, now)} · ${calm(t, now)}`}
    </span>
  );
}

// ---------- the sheet ----------

function QuestionSheet({ target, onOpenChange }: { target: SheetTarget | null; onOpenChange: (open: boolean) => void }) {
  const open = !!target;
  const r = useGameQuestions(target?.seasonId ?? null, target?.leagueId ?? null, target?.episode ?? null, open);
  const d = r.data;
  const status = (r.error as { status?: number } | null)?.status;
  const answering = !!d?.questions.some((q) => q.status === "open");
  const title = target?.finale ? "Finale predictions" : (target?.game ?? "");
  // Finale predictions are the game's own, not this week's: they say which game, not an episode.
  const when = target?.finale ? target.game : d?.episode ? epOf(d, d.episode) : null;
  // A sports pick game shows its picks as they're made (2026-12-19); a show's stay sealed until the lock.
  const shownAll = !!d && d.questions.some((q) => q.status === "open") && d.questions.filter((q) => q.status === "open").every((q) => q.shown);
  const subtitle = !target ? undefined : answering ? `${when ? `${when} · ` : ""}${shownAll ? "picks show as they're made" : "private until it locks"}` : when ? `${when} · how it went` : target.game;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} subtitle={subtitle} bar={<RunBar sheet="questions" />}>
      {r.isPending && open ? (
        <div aria-busy className="h-[300px] animate-pulse rounded-[4px] bg-secondary" />
      ) : !d || !target ? (
        <p className="py-4 text-sm text-muted-foreground">{status && status < 500 ? ((r.error as Error)?.message ?? "Not open.") : "Couldn't load it. Try again in a moment."}</p>
      ) : !d.questions.length ? (
        <p className="py-4 text-sm text-muted-foreground">Nothing to answer here yet.</p>
      ) : (
        <QuestionsBody key={JSON.stringify(d.questions.map((q) => [q.id, q.mine, q.status]))} target={target} d={d} onDone={() => onOpenChange(false)} />
      )}
    </Sheet>
  );
}

/** Each group of questions (this episode's, then the season's), what you can still answer, and Save. In the sheet (Your moves) Save is
 *  the yellow; on a game's own page (`place` "page", the move made in place: game-page.tsx) the strip has the screen's one yellow, so
 *  Save is a white confirm that names what it saves, and the score is the page's big graphic, not a plate here. */
/** `onPlayer`: open a named player's season (a sport's pick table: the game page's drill, BACKLOG 263). */
export function QuestionsBody({ target, d, onDone, place = "sheet", onPlayer, titled = false }: { target: SheetTarget; d: GameQuestions; onDone: () => void; place?: "sheet" | "page"; onPlayer?: (id: string, name: string) => void; titled?: boolean }) {
  const after = useAfterAnswers();
  // The groups (tribes) too, for a group answer (A6): their ids never meet a castaway's.
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const [picked, setPicked] = useState<Record<string, unknown>>(() => Object.fromEntries(d.questions.map((q) => [q.id, q.mine])));
  const [saving, setSaving] = useState(false);
  const open = d.questions.filter((q) => q.status === "open");
  // Add from your bank (a betting pool with bonus bets): off until asked for, on already when the saved stakes pass the bonus bets.
  const [bankOn, setBankOn] = useState(() => !!d.bank?.bonus && d.bank.fromBank > 0);
  // A week's picks (a question about each game) save on the tap, as a card's do: tapped and not saved, they were gone after Back
  // (walkthrough round 21; docs/design-round/week-pickem-journey.md). Every other question waits for Save.
  const changed = open.filter((q) => !savesOnTap(q) && !same(isIn(picked[q.id]) ? picked[q.id] : null, isIn(q.mine) ? q.mine : null));
  const onlyTaps = open.length > 0 && open.every(savesOnTap);
  // One write at a time, the latest picks winning; a failed write puts its question back as the server has it.
  const latest = useRef(d);
  useEffect(() => {
    latest.current = d;
  }, [d]);
  const writes = useRef<{ busy: boolean; next: Record<string, unknown> }>({ busy: false, next: {} });
  const writeTaps = async () => {
    const w = writes.current;
    if (w.busy) return;
    w.busy = true;
    try {
      while (Object.keys(w.next).length) {
        const body = w.next;
        w.next = {};
        try {
          after(await answersApi.answer(target.seasonId, target.leagueId, latest.current.episode, body), target.seasonId, target.episode);
        } catch (e) {
          setPicked((x) => {
            const y = { ...x };
            for (const id of Object.keys(body)) if (!(id in w.next)) y[id] = latest.current.questions.find((q) => q.id === id)?.mine ?? null;
            return y;
          });
          const why = (e as Error).message || "";
          toast.quiet(/started|locked|postponed|cancelled/i.test(why) ? why : "Your pick didn't save. Check your connection and tap again.");
        }
      }
    } finally {
      w.busy = false;
    }
  };
  const answerOf = (q: QuestionView) => (v: unknown) => {
    setPicked((x) => ({ ...x, [q.id]: v }));
    if (!savesOnTap(q)) return;
    writes.current.next[q.id] = isIn(v) ? v : null;
    void writeTaps();
  };
  const groups = [
    // Asked each episode, and over a run or a phase (A7): this week's.
    { key: "each", label: d.episode ? epOf(d, d.episode) : "This episode", list: d.questions.filter((q) => q.asked !== "once") },
    // Calls that close at the finale are the finale's (round e3o: Outlast's one call read "Episode 13 · … · For the season").
    { key: "once", label: target.finale || d.questions.filter((q) => q.asked === "once").every((q) => q.closes === "finale") ? "The finale" : "For the season", list: d.questions.filter((q) => q.asked === "once") },
  ].filter((g) => g.list.length);
  const closedOnes = d.questions.filter((q) => q.status === "closed");
  const mineEarned = closedOnes.flatMap((q) => q.people.filter((p) => p.you)).reduce((n, p) => n + p.earned, 0);
  const settled = closedOnes.filter((q) => q.verdict?.state === "known" && q.people.some((p) => p.you));
  const rightOnes = settled.filter((q) => q.people.find((p) => p.you)?.right).length;
  const firstLock = open.map((q) => (q.closesAt ? Date.parse(q.closesAt) : Infinity)).reduce((a, b) => Math.min(a, b), Infinity);
  // At your own pace no clock closes them: starting the episode does (one lock, one form: round e3r §8).
  const until = Number.isFinite(firstLock) ? lockTime(firstLock) : d.untilWatching ? "you start watching" : "it locks";
  const answered = Math.max(0, ...open.map((q) => q.answered));
  // One call naming one person: Save names the pick ("Call Joe": round e3o's check, R4).
  const callQ = open.length === 1 && open[0].answer === "person" && (open[0].pick ?? 1) === 1 ? open[0] : null;
  const callName = callQ && typeof picked[callQ.id] === "string" ? (d.cast.find((c) => c.id === picked[callQ.id])?.name ?? null) : null;

  const save = async () => {
    if (!changed.length) return onDone();
    setSaving(true);
    try {
      const body = Object.fromEntries(changed.map((q) => [q.id, isIn(picked[q.id]) ? picked[q.id] : null]));
      after(await answersApi.answer(target.seasonId, target.leagueId, d.episode, body), target.seasonId, target.episode);
      // In a run (moves-run.tsx) the run says "Saved" and what's next.
      const ran = place === "sheet" && runSaved();
      onDone();
      // No reminder ask after it (remind.tsx): the reminders are a lineup's and a pick's, not a sheet's.
      if (!ran) toast(`Saved · change until ${until}`);
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-sheet={target.leagueId} data-sheet-episode={d.episode ?? ""} data-sheet-status={open.length ? "open" : "closed"}>
      {d.bank && open.some((q) => q.stakeRoom != null) && (d.bank.bonus ? <BudgetHead d={d} picked={picked} bankOn={bankOn} onBank={setBankOn} until={until} /> : <BankBar d={d} picked={picked} />)}
      {settled.length > 0 && place === "sheet" && (
        <div data-sheet-score className="nd-beat mt-1 rounded-[4px] bg-plate p-4 text-plate-foreground shadow-plate">
          <span className="type-caption inline-block bg-chyron py-1 pl-2 pr-4 text-xs tracking-[0.06em] text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
            {target.finale ? "Your predictions" : "Your sheet"}
          </span>
          <div className="mt-2 flex items-end gap-2.5">
            <b className="type-num text-[56px] leading-[.85]">{mineEarned}</b>
            <span className="pb-1 text-detail text-plate-muted">
              {mineEarned === 1 ? "point" : "points"} · {rightOnes} of {settled.length} right{settled.length < closedOnes.length ? " so far" : ""}
            </span>
          </div>
        </div>
      )}
      {groups.map((g) => {
        const gOpen = g.list.filter((q) => q.status === "open");
        const lock = gOpen.map((q) => q.closesAt).filter((x): x is string => !!x).sort()[0] ?? null;
        return (
          <section key={g.key} data-sheet-group={g.key} className="mt-4 first:mt-1">
            <div className={`flex items-baseline justify-between gap-3 border-b border-border pb-1.5 ${place === "page" && groups.length === 1 ? "sr-only" : ""}`}>
              <b className="type-label text-muted-foreground">{g.label}</b>
              <LockLine at={lock} closed={!gOpen.length} untilWatching={!!d.untilWatching} byGame={gOpen.length > 0 && gOpen.every((q) => q.each === "game" && (q.games?.length ?? 0) > 1)} />
            </div>
            {g.list.map((q) => (
              <Question key={q.id} q={withRoom(q, d.questions, picked, d, bankOn)} d={d} cast={cast} value={picked[q.id]} onValue={answerOf(q)} others={d.questions} onPlayer={onPlayer} titled={titled} />
            ))}
          </section>
        );
      })}
      {open.length > 0 && (
        <>
          {/* Bonus bets still unplaced once some are (the user, 2026-12-11: use them or lose them): said, never a second "due". */}
          {d.bank?.bonus && stakedNow(d, picked) > 0 && stakedNow(d, picked) < d.bank.bonus.each && (
            <p data-bonus-leftover className="mt-5 text-body-small leading-snug text-foreground">
              {n0(d.bank.bonus.each - stakedNow(d, picked))} bonus bets not placed yet: they&rsquo;re gone when {d.episode ? epOf(d, d.episode) : "this"} locks.
            </p>
          )}
          <p data-sheet-count className="mt-4 text-detail leading-snug text-muted-foreground">
            {d.bank?.bonus ? (
              // A betting pool's words (the review of 2026-12-12: "answered", "answers" and "questions" for bets).
              `${answered ? `${answered} on the couch ${answered === 1 ? "has" : "have"} bet` : "Nobody on the couch has bet yet"} · nobody sees a bet until it locks.`
            ) : (
              <>
                {/* Lane 6 part 28: answers shown as they're made are listed above, so the count and who sees them aren't said again. */}
                {answered && open.length && open.every((q) => q.shown) ? null : (
                  <>
                    {answered ? `${answered} on the couch ${answered === 1 ? "has" : "have"} answered` : "Nobody on the couch has answered yet"} ·{" "}
                  </>
                )}
                {answered && open.length && open.every((q) => q.shown) ? (onlyTaps ? "Each pick saves as you tap it; tap it again to take it back." : "Tap an answer again to take it back.") : onlyTaps
                  ? `${open.every((q) => q.shown) ? "everyone sees each pick as it's made" : "everyone's pick for a game shows when it starts"}. Each pick saves as you tap it; tap it again to take it back.`
                  : `${open.every((q) => q.shown) ? "everyone sees each answer as it's made" : open.some((q) => q.shown) ? "some answers show as they're made, the rest when it locks" : "nobody sees an answer until it locks"}. Tap an answer again to take it back.`}
              </>
            )}
          </p>
          {place === "page" ? (
            // A sheet of only a week's picks has nothing to save: each saved on its tap.
            !onlyTaps && (
              <button
                type="button"
                data-sheet-save
                disabled={saving || !changed.length}
                onClick={save}
                className="nd-press type-caption mt-3 grid min-h-[52px] w-full place-items-center rounded-[3px] bg-plate text-[20px] tracking-[0.02em] text-plate-foreground shadow-plate disabled:bg-secondary disabled:text-muted-foreground disabled:shadow-none"
              >
                {saving ? "Saving…" : d.bank ? (changed.length ? "Place my bets" : open.some((q) => isIn(q.mine)) ? "Bets placed" : "Pick a bet to place it") : changed.length ? `Save ${changed.length === 1 ? "my answer" : `${changed.length} answers`}` : open.some((q) => isIn(q.mine)) ? "Saved" : "Answer to save"}
              </button>
            )
          ) : (
            <Btn tone={changed.length ? "must" : "optional"} wide className="mt-3" disabled={saving} onClick={save} data-sheet-save>
              {saving ? "Saving…" : changed.length ? (callName ? `Call ${first(callName)}` : d.bank ? "Place my bets" : "Save my answers") : "Done"}
            </Btn>
          )}
        </>
      )}
    </div>
  );
}

/** One question: its answer to give (open), why it waits (behind, its game's line not out yet, or a call that opens late), or how it
 *  went (closed). */
function Question({ q, d, cast, value, onValue, others, onPlayer, titled = false }: { q: QuestionView; d: GameQuestions; cast: Map<string, QuestionFace>; value: unknown; onValue: (v: unknown) => void; others: QuestionView[]; onPlayer?: (id: string, name: string) => void; titled?: boolean }) {
  // `titled`: the panel's head already asks it (a game of one question on the league page), so its own heading is for screen readers.
  return (
    <div data-question={q.id} data-question-status={q.status} className={`border-b border-border last:border-b-0 ${titled ? "pb-3.5 pt-0" : q.bonusBets ? "py-6" : "py-3.5"}`}>
      <div className={titled ? "sr-only" : "flex items-baseline justify-between gap-3"}>
        <b className="text-[17px] leading-snug">{q.ask}</b>
        {/* Round e3b: a ticket is a way to bet, never a bet owed. */}
        {q.answer === "ticket" && q.status === "open" && <span data-optional className="flex-none text-detail text-muted-foreground">Optional{q.bonusBets && q.ticket?.pays.length ? ` · wins ${q.ticket.pays.length > 1 ? "up to " : ""}${Math.max(...q.ticket.pays)}×` : ""}</span>}
        {/* What a right bet wins, times its stake, said once (the review of 2026-12-12: "pays ×3" beside "wins twice" beside "+100" read
            as three figures; a bonus bet's stake isn't won back, so the figure a person can check is the win: 50 wins 100). */}
        {q.bonusBets && q.answer !== "ticket" && q.wager !== null && q.odds !== "pool" && (
          <span data-pays className="flex-none text-detail text-muted-foreground">
            {q.split && idsOf((value as { answer?: unknown } | null)?.answer).length > 1 ? (
              <>
                {/* What the whole split stake wins when either pick is right (the user, 2026-12-12: "each" read as confusing): 40 wins 30. */}
                wins <b className="type-num">{timesWord((q.split.odds - 1) / idsOf((value as { answer?: unknown } | null)?.answer).length)}×</b>
              </>
            ) : (
              <>
                wins <b className="type-num">{(typeof q.odds === "number" ? q.odds : 2) - 1}×</b>
              </>
            )}
          </span>
        )}
        {(q.points || (q.wager === null && q.answer !== "ticket")) && <span className="type-num flex-none text-num-row text-muted-foreground">+{q.points}</span>}
      </div>
      <small className={`block text-muted-foreground ${titled ? "text-[14.5px] leading-snug" : "mt-0.5 text-detail"}`}>
        {/* "0 of 3 named" is the picker's own, at its end beside the save (lane 6 part 27: said once a screen). */}
        {worth(q)}
      </small>
      {q.status === "open" && !ANSWERED_HERE.includes(q.answer) ? (
        // Weekly Calls' calls are Call it's (calls.tsx).
        <p data-question-later className="mt-2.5 text-sm leading-snug text-muted-foreground">
          This one is answered in Call it.
        </p>
      ) : q.status === "open" ? (
        <div className="mt-2.5">
          <Answer q={q} value={value} onValue={onValue} others={others} onPlayer={onPlayer} />
          {/* C1: a side shown as it's picked (a rivalry's public sides): who's on which, before the lock. */}
          {q.shown && q.people.some((p) => !p.you) && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2" data-question-sides>
              {q.people
                .filter((p) => !p.you)
                .map((p) => (
                  <span key={p.playerId} className="flex items-center gap-1.5 text-sm" data-question-person={p.name}>
                    {p.userId ? <Avatar id={p.userId} name={p.name} size={24} /> : null}
                    <span className="text-muted-foreground">{p.name}</span>
                    <b className="font-semibold">{answerWords(q, p.answer, cast)}</b>
                  </span>
                ))}
            </div>
          )}
        </div>
      ) : q.status === "behind" ? (
        <p data-question-behind={q.catchUp ?? "game"} className="mt-2.5 rounded-[4px] bg-background p-3 text-sm leading-snug text-muted-foreground outline-1 -outline-offset-1 outline-border">
          {q.catchUp === null
            ? "Catch up on the game first: its questions open once you're on the live episode."
            : d.bank?.bonus && q.stakeRoom != null
              ? // Playing together and behind (the user, 2026-12-11: strict stays strict): said with what it costs, before it locks.
                // (Your bonus bets go with the lock only when no other bet is open to take them: a yes or no names nobody, so it
                // stays open to a seat behind.)
                `This bet opens once you've seen ${epOf(d, q.catchUp)}.${q.closesAt ? ` It locks ${lockTime(Date.parse(q.closesAt))}${d.questions.some((o) => o.status === "open" && o.stakeRoom != null && o.answer !== "ticket") ? "." : `, and your bonus bets for ${d.episode ? epOf(d, d.episode) : "it"} go with it.`}` : ""}`
              : `Who's still in decides this one, so it waits until you've seen Episode ${q.catchUp}.`}
        </p>
      ) : q.status === "later" ? (
        // A call open only for the finale's last episodes (`opens`): it waits until you know who's left.
        <p data-question-later-opens={q.opensAfter ?? ""} className="mt-2.5 rounded-[4px] bg-background p-3 text-sm leading-snug text-muted-foreground outline-1 -outline-offset-1 outline-border">
          This one opens once you&apos;ve seen Episode {q.opensAfter}, when you know who&apos;s left.
        </p>
      ) : q.status === "waiting" ? (
        // L3 part 3b: an over/under on the game's own line, before the line's out (impeccable clarify's words).
        <p data-question-waiting="line" className="mt-2.5 rounded-[4px] bg-background p-3 text-sm leading-snug text-muted-foreground outline-1 -outline-offset-1 outline-border">
          Line coming: this one opens as soon as the game&apos;s line is out.
        </p>
      ) : (
        <HowItWent q={q} d={d} cast={cast} />
      )}
    </div>
  );
}

/** Locked: what was right (as far as you've seen), yours, and the couch's beside it. */
function HowItWent({ q, d, cast }: { q: QuestionView; d: GameQuestions; cast: Map<string, QuestionFace> }) {
  const v = q.verdict;
  const me = q.people.find((p) => p.you);
  const others = q.people.filter((p) => !p.you);
  const people = q.answer === "person" && v?.state === "known" ? v.right.map((id) => cast.get(id)).filter((c): c is QuestionFace => !!c) : [];
  const out = how(q) === "results:out";
  return (
    <div data-question-result={v?.state ?? "waiting"}>
      {people.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2" data-question-right>
          {people.slice(0, 4).map((c) => (
            <Face key={c.id} src={c.photo} name={c.name} out={out} className="size-[64px] rounded-[3px] text-[22px]" />
          ))}
        </div>
      )}
      <p data-question-answer className="mt-2 text-row font-semibold">
        {verdictWords(q, d, cast)}
      </p>
      <p data-question-mine={me ? (me.right === null ? "waiting" : me.right ? "right" : "wrong") : "none"} className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        {me?.right === true ? <Check className="size-4 text-good" strokeWidth={3} aria-hidden /> : me?.right === false ? <X className="size-4 text-muted-foreground" strokeWidth={3} aria-hidden /> : null}
        {me ? `You said ${answerWords(q, me.answer, cast)}${me.right ? ` · +${me.earned}` : ""}` : "No answer from you"}
      </p>
      {others.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2" data-question-people>
          {others.map((p) => (
            <span key={p.playerId} className="flex items-center gap-1.5 text-sm" data-question-person={p.name}>
              {p.userId ? <Avatar id={p.userId} name={p.name} size={24} /> : null}
              <span className="text-muted-foreground">{p.name}</span>
              <b className="font-semibold">{answerWords(q, p.answer, cast)}</b>
              {p.right === true ? <Check className="size-3.5 text-good" strokeWidth={3} aria-label="right" /> : p.right === false ? <X className="size-3.5 text-muted-foreground" strokeWidth={3} aria-label="wrong" /> : null}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- where it opens from ----------

/** A row that opens this week's sheet: "Fill in your sheet for Episode 7", or yours is in (This week, Tonight's Extras). */
export function SheetRow({ target, move: m, icon }: { target: SheetTarget; move: SheetMove; icon?: boolean }) {
  // The Games read's summary of it (answers.ts sheetOf), so a row costs no read of its own.
  const done = m.of > 0 && m.answered === m.of;
  const lock = m.closesAt;
  const what = target.finale ? "your finale predictions" : `your sheet${m.episode ? ` for Episode ${m.episode}` : ""}`;
  const title = done ? `${what.charAt(0).toUpperCase()}${what.slice(1)} ${target.finale ? "are" : "is"} in` : target.finale ? "Finale predictions" : `Fill in ${what}`;
  const line = done
    ? `Change until ${lock ? lockTime(Date.parse(lock)) : "it locks"}`
    : !m.of
      ? `See Episode ${m.behind} first`
      : target.finale
        ? `Your final three and the winner${lock ? ` · until ${lockTime(Date.parse(lock))}` : ""}`
        : `${m.of} ${m.of === 1 ? "question" : "questions"}${lock ? ` · locks ${lockTime(Date.parse(lock))}` : ""}`;
  const state = done ? "In" : m.answered ? `${m.answered} of ${m.of}` : m.of ? "Open" : "";
  return (
    <button
      type="button"
      data-sheet-row={target.leagueId}
      data-sheet-done={done ? "yes" : "no"}
      onClick={() => openSheet(target)}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left"
    >
      {icon && <IconBox icon={ListChecks} />}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{title}</b>
        <small className="mt-0.5 block text-detail text-muted-foreground">{line}</small>
      </span>
      {state && <span className="text-detail font-semibold text-muted-foreground">{state}</span>}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** How an episode's sheet went, for one you've seen: a row that opens it (Tonight's Extras; the episode page, under the game's
 *  name as a `heading`); nothing when nobody answered it. */
export function SheetResultRow({ target, heading }: { target: SheetTarget & { episode: number }; heading?: boolean }) {
  const r = useGameQuestions(target.seasonId, target.leagueId, target.episode);
  const d = r.data;
  const each = (d?.questions ?? []).filter((q) => q.asked !== "once" && q.status === "closed");
  if (!d || !each.length || !each.some((q) => q.people.length)) return null;
  const mine = each.flatMap((q) => q.people.filter((p) => p.you));
  const known = each.filter((q) => q.verdict?.state === "known");
  const earned = mine.reduce((n, p) => n + p.earned, 0);
  // Off (nobody went home) is settled too: it just doesn't count.
  const settling = each.some((q) => !q.verdict || q.verdict.state === "waiting");
  const row = (
    <button
      type="button"
      data-sheet-result-row={d.episode}
      data-sheet-league={target.leagueId}
      onClick={() => openSheet(target)}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left"
    >
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">
          {mine.length ? (known.length ? `${epOf(d, d.episode!)}: your sheet, ${pts(earned)}` : `Your sheet for ${epOf(d, d.episode!)}`) : `${epOf(d, d.episode!)}: the couch's sheets`}
        </b>
        <small className="mt-0.5 block text-detail text-muted-foreground">{settling ? "Still settling · see the couch's answers" : "See the couch's answers"}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
  if (!heading) return row;
  return (
    <section className="mt-[26px]" data-episode-sheet={target.leagueId}>
      <h2 className="type-caption mb-1 text-[24px]">{target.game}</h2>
      {row}
    </section>
  );
}
