"use client";

import { called as first } from "@/lib/game/cast-name.js";
import { momentMark, payWords } from "@/lib/game/watch-line";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, ChevronRight, ListChecks, X } from "lucide-react";
import { calm, lockTime, ticks } from "../clock";
import { answersApi, useAfterAnswers, useGameQuestions, useSeasonStats, type GameQuestions, type QuestionFace, type QuestionView, type SheetMove } from "../data";
import { Avatar, useNow } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import { picked as hasPick } from "@/lib/sports/week-pick";
import { sortRows } from "@/lib/stats/table";
import { surname } from "@/lib/sports/matchup-game";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Face, IconBox } from "./parts";
import { Answer, ANSWERED_HERE } from "./answer-controls";
import { RunBar, runClosed, runSaved } from "./moves-run-store";
import { someNamed } from "@/lib/game/people-named";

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
      <small className="type-label block text-muted-foreground">{label}</small>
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
/** A bank's number, whole with a thousands comma (lane 5, C25: "1,047", never "1046.7"; a bet's why keeps the exact value). */
const n0 = (x: number) => Math.round(x).toLocaleString("en-US");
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
  if (v.state === "off") return `${offReason(v.why)} · no points`;
  // A8's: the split as said, an order's names in order, pairs one by one.
  if (q.answer === "split") return v.right[0] ?? "";
  if (q.answer === "pairs") return "Settled pair by pair";
  if (q.answer === "order") return v.right.map((id) => first(cast.get(id)?.name ?? "Someone")).join(" › ");
  if (q.each) return "Settled for each one";
  if (q.answer === "group") return (v.groups ?? []).map((id) => cast.get(id)?.name ?? "A group").join(", ");
  // A game's side is a team, never one of the cast ("Someone" stood under a Prop sheet's "Kansas City Chiefs": lane 6 part 65).
  if (q.answer === "side") return v.right.length ? `The ${answerWords(q, v.right[0], cast)}` : "";
  const names = v.right.map((id) => (q.answer === "person" ? personWords(q, id, cast, "Someone") : cast.has(id) ? first(cast.get(id)!.name) : q.answer === "choice" || q.answer === "number" ? id : "Someone"));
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

/** An off verdict's reason as the engine says it, said once (lane 5, C8: "It was a tie: it doesn't count either way: it doesn't count"
 *  read the rule three times): "A tie", "Nobody went home"; the line adds " · no points". */
export function offReason(why: string): string {
  const w = why.replace(/:\s*it doesn['’]t count either way\.?$/i, "").trim();
  return /^it was a tie$/i.test(w) ? "A tie" : w;
}

/** A question's payoff, the same words before the tap and after it (lane 5, C5; l5-pfd.md P5): "2 points", "6 points · only if you're
 *  the only one right", "1 point · match the couch", "Pot 20 points · split between everyone right". Any other way
 *  of scoring keeps its own rule (worth). */
export function payoffWords(q: QuestionView): string {
  const p = q.worth ?? q.points;
  const by = (q.settle as { by?: string; take?: string } | null)?.by;
  const take = (q.settle as { take?: string } | null)?.take;
  const plain = (q.answer === "person" || q.answer === "group") ? (q.pick ?? 1) === 1 && !q.each : ["yesNo", "overUnder", "choice", "number"].includes(q.answer);
  if (q.bot || q.wager !== null || !plain) return worth(q);
  if (by === "players") return `${pts(p)} · ${take === "minority" ? "say what fewest of the couch say" : "match the couch"}`;
  if (q.share === "only") return `${pts(p)} · only if you're the only one right`;
  if (q.share === "split") return `Pot ${pts(p + (q.jackpot ?? 0))} · split between everyone right`;
  if (q.answer === "number") return `${pts(p)} · closest`;
  return pts(p);
}

/** One line a verdict (lane 5, C8), for a question you've seen settle: who called it and what it paid ("You called it: Carter went
 *  home · +2"), an only-right question's one ("Only one right scores · Riley alone · +6"), a tie said once ("A tie · no points"). */
export function verdictLine(q: QuestionView, d: GameQuestions, cast: Map<string, QuestionFace>): string {
  const v = q.verdict;
  if (!v || v.state !== "known") return verdictWords(q, d, cast);
  const fact = verdictWords(q, d, cast);
  const right = q.people.filter((p) => p.right);
  const who = (p: { you: boolean; name: string }) => (p.you ? "You" : first(p.name));
  const tieAll = (q.settle as { tie?: string } | null)?.tie === "all" && v.right.length > 1;
  if (tieAll) return right.length ? `A tie · all tied score · ${someNamed(right.map(who))} +${right[0].earned}` : "A tie · all tied score";
  if (q.share === "only") {
    const alone = right.filter((p) => p.earned > 0);
    if (alone.length === 1) return `${fact} · only one right scores · ${alone[0].you ? "you alone" : `${first(alone[0].name)} alone`} · +${alone[0].earned}`;
    const named = v.right.map((id) => first(cast.get(id)?.name ?? "Someone")).join(" and ");
    return right.length > 1 ? `${right.length} said ${named} · nobody alone · no points` : `${fact} · nobody right`;
  }
  if (!right.length) return `${fact} · nobody called it`;
  const callers = right.map(who);
  const list = someNamed(callers.sort((a, b) => Number(b === "You") - Number(a === "You")), q.people.length, "Everyone");
  const paid = right[0].earned;
  return `${list} called it: ${fact}${paid ? ` · +${paid}` : ""}`;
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
  if (q.answer === "trivia") return `${pts(q.points)} for each one right`;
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
        <b className="type-head">{q.ask}</b>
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
      <small className={`block text-muted-foreground ${titled ? "type-sub" : "mt-0.5 text-detail"}`}>
        {/* "0 of 3 named" is the picker's own, at its end beside the save (lane 6 part 27: said once a screen). */}
        {worth(q)}
      </small>
      {q.status === "open" && !ANSWERED_HERE.includes(q.answer) ? (
        // Weekly Calls' calls are Call it's (calls.tsx).
        <p data-question-later className="mt-2.5 text-sm leading-snug text-muted-foreground">
          This one is answered in Call it.
        </p>
      ) : q.status === "open" && ((q.answer === "person" || q.answer === "confidence") && !d.cast.length) ? (
        // A season nobody's been announced for (docs/design-round/coming-season.md): there's nobody to name yet.
        <p data-question-nobody className="mt-2.5 text-sm leading-snug text-muted-foreground">
          Opens when the show says who&rsquo;s in it.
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
            <Face key={c.id} src={c.photo} name={c.name} out={out} className="size-[64px] rounded-[3px] text-num" />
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

/** Your answer's face (or its word) wearing its fate (lane 5, C6; l5-pfd.md P1): right, a Win Green disc with a tick at its lower
 *  right; wrong, a Raised disc with a muted cross and the face at 55%; a void, "No points"; still to settle, the face alone. */
export function MarkedAnswer({ q, cast, size = 32, at = null }: { q: QuestionView; cast: Map<string, QuestionFace>; size?: number; /** Its mark at your moment, before the sheet has one (momentMark). */ at?: boolean | null }) {
  // Yours from the couch's list once it's there, else your own copy (`mine`: the list leaves you out until it settles; lane 7 part 5's
  // door showed "–" beside every answer you'd made).
  const listed = q.people.find((p) => p.you);
  const me = listed ?? (q.mine != null ? ({ ...(q.people[0] ?? {}), you: true, answer: q.mine, right: null } as unknown as NonNullable<typeof listed>) : undefined);
  // A ranking (lane 5, C31): the one who went home as you ranked them, never the whole order in a line.
  const boot = q.answer === "confidence" && me && Array.isArray(me.answer) ? (me.answer as string[]).find((id) => ((q.verdict as { right?: unknown } | null)?.right as string[] | undefined)?.includes?.(id)) : undefined;
  const v = me ? (boot ?? (Array.isArray(me.answer) ? me.answer[0] : me.answer)) : null;
  const face = typeof v === "string" && (q.answer === "person" || q.answer === "group" || q.answer === "confidence") ? (cast.get(v) ?? null) : null;
  const off = q.verdict?.state === "off";
  const mark = off || !me ? null : (me.right ?? at);
  const label = me ? (boot && face ? `${first(face.name)}, your ${ordinal((me.answer as string[]).indexOf(boot) + 1)}` : answerWords(q, me.answer, cast)) : "No answer";
  return (
    <span data-marked={mark === true ? "right" : mark === false ? "wrong" : off ? "void" : "open"} aria-label={`${label}${mark === true ? ", right" : mark === false ? ", wrong" : off ? ", no points" : ""}`} className="relative inline-grid flex-none justify-items-center">
      {face ? (
        <Face src={face.photo} name={face.name} className={`rounded-[2px] text-detail ${mark === false ? "opacity-55" : ""}`} style={{ width: size, height: size }} />
      ) : (
        <b className={`type-row grid place-items-center rounded-[2px] bg-secondary px-1.5 ${mark === false ? "text-muted-foreground" : ""}`} style={{ minWidth: size, height: size }}>
          {me ? label : "–"}
        </b>
      )}
      {mark === true && (
        <i aria-hidden className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-good text-good-foreground">
          <Check className="size-2.5" strokeWidth={4} />
        </i>
      )}
      {mark === false && (
        <i aria-hidden className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-secondary text-muted-foreground">
          <X className="size-2.5" strokeWidth={4} />
        </i>
      )}
      {off && <small className="text-badge text-muted-foreground">No points</small>}
    </span>
  );
}

/** How an episode's sheet went, for one you've seen (lane 5, C6): "Ep 5: 3 of 4 right · +3 points", then your answers, each wearing
 *  its mark. A row that opens it (`onOpen`: the game page's Answers at that episode; else the sheet). Tonight's Extras; the episode
 *  page, under the game's name as a `heading`; nothing when nobody answered it. */
export function SheetResultRow({ target, heading, onOpen, short = false }: { target: SheetTarget & { episode: number }; heading?: boolean; onOpen?: () => void; short?: boolean }) {
  const r = useGameQuestions(target.seasonId, target.leagueId, target.episode);
  const d = r.data;
  const each = (d?.questions ?? []).filter((q) => q.asked !== "once" && q.status === "closed");
  if (!d || !each.length || !each.some((q) => q.people.length)) return null;
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const mine = each.flatMap((q) => q.people.filter((p) => p.you));
  const known = each.filter((q) => q.verdict?.state === "known");
  const earned = mine.reduce((n, p) => n + p.earned, 0);
  const rightN = each.filter((q) => q.verdict?.state === "known" && q.people.find((p) => p.you)?.right).length;
  const wrongN = each.filter((q) => q.verdict?.state === "known" && q.people.find((p) => p.you)?.right === false).length;
  // "2 right, 1 wrong" (a void is neither: its mark says "No points"), never "2 of 2 right" over four answers.
  const tally = rightN ? `${rightN} right${wrongN ? `, ${wrongN} wrong` : ""}` : wrongN ? "none right" : "no points";
  // Off (nobody went home) is settled too: it just doesn't count.
  const settling = each.some((q) => !q.verdict || q.verdict.state === "waiting");
  const ep = short ? `Ep ${d.episode}` : epOf(d, d.episode!);
  const row = (
    <button
      type="button"
      data-sheet-result-row={d.episode}
      data-sheet-league={target.leagueId}
      onClick={() => (onOpen ? onOpen() : openSheet(target))}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <b className="type-row block">
          {mine.length ? (known.length ? `${ep}: ${tally}${earned ? ` · +${pts(earned)}` : tally === "no points" ? "" : " · no points"}` : `${ep}: still settling`) : `${ep}: the couch's answers`}
        </b>
        {mine.length > 0 ? (
          <span data-sheet-marks className="mt-2 flex flex-wrap items-start gap-2.5">
            {each.filter((q) => q.people.some((p) => p.you)).map((q) => (
              <MarkedAnswer key={q.id} q={q} cast={cast} />
            ))}
          </span>
        ) : (
          <small className="type-small mt-0.5 block text-muted-foreground">{settling ? "Still settling" : "See who said what"}</small>
        )}
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
  if (!heading) return row;
  return (
    <section className="mt-[26px]" data-episode-sheet={target.leagueId}>
      <h2 className="type-section mb-1">{target.game}</h2>
      {row}
    </section>
  );
}

// ---------- lane 5, part 4: a game of season calls (l5-shape.md C12, C14) ----------

/** A castaway as the game's view sees them at your mark (GameView.cast): gone home or not, when, where they finished. */
export type CallCast = { id: string; name: string; photo: string | null; left: boolean; won?: boolean; knocked?: boolean; out: number | null; place: number | null };
type CallKind = "winner" | "top" | "order" | "other";
const callKindOf = (q: QuestionView): CallKind =>
  q.answer === "order" ? "order" : q.answer === "person" && (q.pick ?? 1) > 1 ? "top" : q.answer === "person" && /\bwin/i.test(q.ask) ? "winner" : "other";
const callTitle = (q: QuestionView) => ({ winner: "Winner", top: `Final ${["", "one", "two", "three", "four", "five"][q.pick ?? 0] ?? q.pick}`, order: "Boot order", other: q.ask })[callKindOf(q)];
export const idList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);
const gone = (c: CallCast | undefined) => !!c && c.left && !c.won;
/** Who has gone home so far as you've seen, first out first (place: the first boot finished last). */
export const bootsOf = (cast: CallCast[]) => cast.filter(gone).sort((a, b) => (a.out ?? 99) - (b.out ?? 99) || (b.place ?? 0) - (a.place ?? 0));

/** A game of season calls before a point (C13): the most each person's calls can still score at your mark (a call's points for each pick still
 *  standing; the boot order's for each place still in reach), the most first, and whom each picked to win. Empty while none has locked. */
export function stillIn<P extends { playerId: string; you: boolean }>(d: GameQuestions, cast: CallCast[], people: P[]): (P & { most: number; winner: { id: string; photo: string | null; gone: boolean } | null })[] {
  const qs = d.questions.filter((q) => q.asked === "once");
  if (qs.every((q) => q.status !== "closed")) return [];
  const by = new Map(cast.map((c) => [c.id, c]));
  const boots = bootsOf(cast);
  const alive = (id: string) => !gone(by.get(id));
  const saidOf = (q: QuestionView, pid: string) => idList(q.people.find((p) => p.playerId === pid)?.answer);
  const most = (pid: string) =>
    qs.reduce((n, q) => {
      const ids = saidOf(q, pid);
      const k = callKindOf(q);
      if (k === "order") return n + ids.filter((id, i) => (i < boots.length ? boots[i].id === id : alive(id))).length * q.points;
      if (k === "winner" || k === "top") return n + ids.filter(alive).length * q.points;
      return n + (ids.length || q.people.some((p) => p.playerId === pid) ? q.points : 0);
    }, 0);
  const won = qs.find((q) => callKindOf(q) === "winner") ?? null;
  return people
    .map((p) => {
      const c = won ? by.get(saidOf(won, p.playerId)[0] ?? "") : undefined;
      return { ...p, most: most(p.playerId), winner: c ? { id: c.id, photo: c.photo, gone: gone(c) } : null };
    })
    .sort((a, b) => b.most - a.most || Number(b.you) - Number(a.you));
}

/** The questions of episode `n` that have closed and somebody answered, in the sheet's order. */
export const shownAsks = (d: GameQuestions, n: number): QuestionView[] => d.questions.filter((q) => q.episode === n && q.status === "closed" && q.people.length > 0);

/** Where a season call stands at your mark, in a line: "Sharonda · still in", "All 3 still in", "5 of 5 in place · you said Cristian next". */
export function callStands(q: QuestionView, mine: unknown, cast: CallCast[]): string {
  const by = new Map(cast.map((c) => [c.id, c]));
  const ids = idList(mine);
  if (!ids.length) return "No call";
  const k = callKindOf(q);
  if (k === "order") {
    const boots = bootsOf(cast);
    const right = boots.filter((b, i) => ids[i] === b.id).length;
    const next = ids.slice(boots.length).find((id) => !gone(by.get(id)));
    return `${right} of ${boots.length} in place${next ? ` · you said ${first(by.get(next)?.name ?? "someone")} next` : ""}`;
  }
  const alive = ids.filter((id) => !gone(by.get(id)));
  if (k === "top") return alive.length === ids.length ? `All ${ids.length} still in` : `${alive.length} of ${ids.length} still in`;
  const c = by.get(ids[0]);
  return c ? `${first(c.name)} · ${gone(c) ? `out Ep ${c.out ?? "?"}` : "still in"}` : "No call";
}

/** A face in a season call: dimmed and greyed once out, with "Out Ep 4" under it (C12). */
function CallFace({ c, size, label = true }: { c: CallCast | undefined; size: number; label?: boolean }) {
  if (!c) return null;
  const out = gone(c);
  return (
    // The whole first name, never cut ("Shar…": the main session's 9:00 PM notes): the column grows to it.
    <span data-call-face={c.id} data-out={out ? "yes" : "no"} className="grid flex-none justify-items-center gap-0.5" style={{ minWidth: Math.max(size, 60) }}>
      <Face src={c.photo} name={c.name} out={out} className={`rounded-[2px] text-detail ${out ? "opacity-45" : ""}`} style={{ width: size, height: size }} />
      {label && <small className={`whitespace-nowrap text-detail font-semibold ${out ? "text-muted-foreground" : ""}`}>{first(c.name)}</small>}
      {label && c.won && <small className="text-badge font-semibold text-good">Won</small>}
      {label && out && <small className="text-badge text-muted-foreground">{c.knocked === false && c.place ? `Finished ${ordinal(c.place)}` : `Out Ep ${c.out ?? "?"}`}</small>}
    </span>
  );
}

/** The boot order as slots (C12): one a boot, filled once that boot has gone, a Win Green foot where yours landed in place. */
function BootSlots({ mine, cast }: { mine: string[]; cast: CallCast[] }) {
  const boots = bootsOf(cast);
  const n = Math.max(0, cast.length - 1);
  return (
    // One row whatever the cast's size (a 17th slot wrapped alone at 390): the slots share the row, 20 px at most.
    <span aria-hidden className="grid w-full max-w-[calc(22px*var(--n))] gap-0.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, ["--n" as string]: n }} data-boot-slots>
      {Array.from({ length: n }, (_, i) => {
        const b = boots[i];
        return <i key={i} className={`aspect-square rounded-[2px] ${b ? "bg-foreground" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"} ${b && mine[i] === b.id ? "shadow-[inset_0_-2px_0_var(--good)]" : ""}`} />;
      })}
    </span>
  );
}

/**
 * My calls for a game of season calls once they've locked (C12): a row a call, your pick (or picks) and where it stands at your mark;
 * the boot order as its slots. Called before Ep 1, it pays at the finale.
 */
export function SeasonCalls({ d, cast }: { d: GameQuestions; cast: CallCast[] }) {
  const by = new Map(cast.map((c) => [c.id, c]));
  const qs = d.questions.filter((q) => q.asked === "once");
  const mineOf = (q: QuestionView) => q.mine ?? q.people.find((p) => p.you)?.answer ?? null;
  return (
    <div data-season-calls>
      <b className="type-head block">Your season calls</b>
      <ul className="mt-1.5">
        {qs.map((q) => {
          const ids = idList(mineOf(q));
          const k = callKindOf(q);
          return (
            <li key={q.id} data-call={k} className="border-t border-border py-2.5 first:border-t-0">
              <b className="type-label block text-muted-foreground">{callTitle(q)}</b>
              <div className="mt-1.5 flex items-center gap-3">
                {k === "order" ? (
                  <BootSlots mine={ids} cast={cast} />
                ) : k === "winner" || k === "top" ? (
                  <span className="flex gap-2">
                    {ids.map((id) => (
                      <CallFace key={id} c={by.get(id)} size={k === "winner" ? 44 : 40} label={k === "top"} />
                    ))}
                  </span>
                ) : null}
                {k !== "top" && k !== "order" && <span className="type-row min-w-0">{k === "other" ? answerWords(q, mineOf(q), new Map(d.cast.map((c) => [c.id, c]))) : callStands(q, mineOf(q), cast)}</span>}
              </div>
              {k === "top" && <small className="type-small mt-1 block text-muted-foreground">{callStands(q, mineOf(q), cast)}</small>}
              {k === "order" && <small className="type-small mt-1 block text-muted-foreground">{callStands(q, mineOf(q), cast)}</small>}
            </li>
          );
        })}
      </ul>
      <p className="type-small mt-1 text-muted-foreground">Called before Ep 1 · pays at the finale</p>
    </div>
  );
}

/**
 * Calls for a game of season calls (C14), never filed under an episode: a row a call with everyone's answer (their faces, dimmed once
 * out, their name under); the boot order a grid, positions down and people across, a Win Green disc where one landed. Sealed until
 * the lock.
 */
export function CallsBoard({ d, cast, people, order: withOrder = true }: { d: GameQuestions; cast: CallCast[]; people: { playerId: string; name: string; you: boolean }[]; /** The boot order's board too (Final has its slots already). */ order?: boolean }) {
  const by = new Map(cast.map((c) => [c.id, c]));
  const qs = d.questions.filter((q) => q.asked === "once" && (withOrder || q.answer !== "order"));
  // What a call paid, once it's settled ("+5"), beside whoever made it (lane 8 part 4).
  const paid = (q: QuestionView, pid: string) => (q.verdict?.state === "known" ? (q.people.find((p) => p.playerId === pid)?.earned ?? 0) : null);
  const sealed = qs.every((q) => q.status !== "closed");
  if (sealed) return <p className="type-row text-muted-foreground">Calls show at the lock</p>;
  const said = (q: QuestionView, pid: string) => idList(q.people.find((p) => p.playerId === pid)?.answer);
  // An answer that's nobody's name ("Over 5.5", a number, Yes) in its words.
  const faces = new Map(d.cast.map((c) => [c.id, c]));
  const inWords = (q: QuestionView, pid: string) => answerWords(q, q.people.find((p) => p.playerId === pid)?.answer, faces);
  const order = [...people].sort((a, b) => Number(b.you) - Number(a.you));
  const who = (p: { name: string; you: boolean }) => (p.you ? "You" : first(p.name));
  return (
    <div data-calls-board className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {qs.map((q) => {
        const k = callKindOf(q);
        if (k === "order") return <BootBoard key={q.id} q={q} cast={cast} order={order} said={(pid) => said(q, pid)} who={who} />;
        if (k === "winner" || k === "top") {
          // Grouped by the answer (the main session's 9:00 PM notes): "Sharonda: You, Riley · Mike: Jordan, Sam", yours first, then the
          // most said; the same final three said by three people is one row.
          const groups: { ids: string[]; who: string[]; you: boolean; paid: number | null }[] = [];
          for (const p of order) {
            const ids = said(q, p.playerId);
            const key = [...ids].sort().join("|");
            const g = groups.find((x) => [...x.ids].sort().join("|") === key);
            if (g) {
              g.who.push(who(p));
              g.you ||= p.you;
            } else groups.push({ ids, who: [who(p)], you: p.you, paid: paid(q, p.playerId) });
          }
          groups.sort((a, b) => Number(b.you) - Number(a.you) || Number(!!b.ids.length) - Number(!!a.ids.length) || b.who.length - a.who.length);
          return (
            <section key={q.id} data-calls={k}>
              <b className="type-row block">{callTitle(q)}</b>
              <ul className="mt-1">
                {groups.map((g) => (
                  <li key={g.ids.join("|") || "none"} data-call-group className="flex min-h-14 items-center gap-3 border-t border-border py-2 first:border-t-0">
                    {g.ids.length ? (
                      <span className="flex flex-none gap-1.5">
                        {g.ids.map((id) => (
                          <CallFace key={id} c={by.get(id)} size={k === "winner" ? 40 : 32} />
                        ))}
                      </span>
                    ) : (
                      <small className="type-small w-[60px] flex-none text-muted-foreground">No call</small>
                    )}
                    <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${g.who.length > 3 ? "text-detail font-semibold" : "type-row"}`}>{g.who.join(", ")}</span>
                    {g.paid != null && <b className={`type-num flex-none text-num-row ${g.paid > 0 ? "" : "text-muted-foreground"}`}>{g.paid > 0 ? `+${g.paid}` : "0"}</b>}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        return (
          <section key={q.id} data-calls={k}>
            <b className="type-row block">{callTitle(q)}</b>
            <ul className="mt-1">
              {order.map((p) => (
                <li key={p.playerId} className="flex min-h-12 items-center gap-2.5 border-t border-border py-1.5 first:border-t-0">
                  <span className="type-row w-16 flex-none truncate">{who(p)}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {said(q, p.playerId).some((id) => by.has(id)) ? (
                      said(q, p.playerId).map((id) => <CallFace key={id} c={by.get(id)} size={32} />)
                    ) : inWords(q, p.playerId) ? (
                      <span className="text-row">{inWords(q, p.playerId)}</span>
                    ) : (
                      <small className="type-small text-muted-foreground">No call</small>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * The boot order on Calls (the main session's 9:00 PM notes): positions down, the real order so far first ("Went home", face and
 * name), then each person's column; a face that landed in place wears a Win Green ring on the face itself. A tap on any face says who
 * it is and lights it in every column, so "who did everyone put 3rd?" and "where did they all put Ori?" both read.
 */
function BootBoard({ q, cast, order, said, who }: { q: QuestionView; cast: CallCast[]; order: { playerId: string; name: string; you: boolean }[]; said: (pid: string) => string[]; who: (p: { name: string; you: boolean }) => string }) {
  const [spot, setSpot] = useState<string | null>(null);
  const by = new Map(cast.map((c) => [c.id, c]));
  const boots = bootsOf(cast);
  const n = Math.max(0, cast.length - 1);
  const lit = spot ? by.get(spot) : undefined;
  const placeOf = (pid: string) => said(pid).indexOf(spot ?? "") + 1;
  const tap = (id: string) => setSpot((s) => (s === id ? null : id));
  // `real`: the Went home column, the order itself, in full colour (a pick there is neither right nor busted).
  const face = (c: CallCast, hit: boolean, size: string, real = false) => {
    const dim = gone(c) && !hit && !real;
    return (
      <button type="button" aria-label={c.name} aria-pressed={spot === c.id} onClick={() => tap(c.id)} className={`inline-grid rounded-[2px] ${spot && spot !== c.id ? "opacity-25" : ""}`}>
        <Face src={c.photo} name={c.name} out={dim} className={`${size} rounded-[2px] text-badge ${dim && spot !== c.id ? "opacity-45" : ""} ${hit ? "outline-2 outline-offset-1 outline-good" : spot === c.id ? "outline-2 outline-offset-1 outline-foreground" : ""}`} />
      </button>
    );
  };
  return (
    <section data-calls="order">
      <b className="type-row block">{callTitle(q)}</b>
      <p className="type-small mt-0.5 min-h-[2.6em] text-muted-foreground" aria-live="polite" data-boot-spot>
        {lit ? (
          <>
            <b className="font-semibold text-foreground">{lit.name}</b>
            {" · "}
            {gone(lit) ? `went home ${ordinal(boots.findIndex((b) => b.id === lit.id) + 1)}` : "still in"}
            {" · "}
            {order.map((p) => (placeOf(p.playerId) ? `${who(p)} ${ordinal(placeOf(p.playerId))}` : null)).filter(Boolean).join(", ")}
          </>
        ) : (
          "Tap a face to see who it is"
        )}
      </p>
      <div className="mt-1 overflow-x-auto">
        <table className="border-separate border-spacing-x-1 border-spacing-y-1">
          <thead>
            <tr>
              <th />
              <th className="type-label whitespace-nowrap pr-2 text-left font-normal text-muted-foreground">Went home</th>
              {order.map((p) => (
                <th key={p.playerId} className="type-label w-12 text-center font-normal text-muted-foreground">
                  {who(p)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, i) => {
              const b = boots[i];
              return (
                <tr key={i} data-boot-row={i + 1}>
                  <td className="type-label pr-0.5 text-right text-muted-foreground">{i + 1}</td>
                  <td className="pr-2">
                    {b ? (
                      <span className="flex items-center gap-1.5">
                        {face(b, false, "size-7", true)}
                        <small className="type-small whitespace-nowrap">{first(b.name)}</small>
                      </span>
                    ) : null}
                  </td>
                  {order.map((p) => {
                    const id = said(p.playerId)[i];
                    const c = id ? by.get(id) : undefined;
                    const hit = !!b && b.id === id;
                    return (
                      <td key={p.playerId} className="w-12 text-center" data-in-place={hit ? "yes" : undefined}>
                        {c ? face(c, hit, "size-7") : <span className="text-detail text-muted-foreground">–</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}


/**
 * Standings for a game of season calls before a point (l5-shape.md C13): "Still in play", a row a person, the most their calls can
 * still score at your mark (a call's points for each pick still standing; the boot order's for each place still in reach), the most
 * first. The ladder takes over once a point exists.
 */
export function StillInPlay({ d, cast, people }: { d: GameQuestions; cast: CallCast[]; people: { playerId: string; userId: string | null; name: string; you: boolean; bot?: boolean }[] }) {
  const rows = stillIn(d, cast, people);
  if (!rows.length) return null;
  return (
    <section data-still-in-play className="rounded-[4px] bg-card p-3.5">
      <b className="type-label block text-muted-foreground">Still in play</b>
      {/* When it scores, once (the check's cold read: "up to 44" with no score and no place said nothing of when). */}
      <small className="type-small block text-muted-foreground">Points at the finale · the most each can still get</small>
      <ul className="mt-1">
        {rows.map((p) => (
          <li key={p.playerId} className={`flex min-h-12 items-center gap-2.5 border-t border-border py-1.5 first:border-t-0 ${p.you ? "font-semibold" : ""}`}>
            <Avatar id={p.userId ?? p.playerId} name={p.name} size={28} />
            <span className="type-row min-w-0 flex-1 truncate">{p.you ? "You" : first(p.name)}</span>
            <span className="type-num whitespace-nowrap">up to {p.most} {p.most === 1 ? "point" : "points"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- lane 5, part 3: a game of questions, a row a question (l5-shape.md C3, C4) ----------

/** A question answered with one tap in its row (the main session's choice A, 2026-12-20: PFD's way, Undo after): yes or no, over or
 *  under, a choice of two. */
const binaryOf = (q: QuestionView) => q.answer === "yesNo" || q.answer === "overUnder" || (q.answer === "choice" && (q.options?.length ?? 0) === 2);
/** A question whose sheet saves on the tap (one person, one group, one choice); the rest save with the sheet's own button. */
const oneTap = (q: QuestionView) => ((q.answer === "person" || q.answer === "group") && (q.pick ?? 1) === 1) || q.answer === "choice";
const pairOf = (q: QuestionView): [string, string][] =>
  q.answer === "yesNo" ? [["yes", "Yes"], ["no", "No"]] : q.answer === "overUnder" ? [["over", `Over ${q.line ?? ""}`.trim()], ["under", `Under ${q.line ?? ""}`.trim()]] : (q.options ?? []).map((o) => [o, o]);

/** Whether a game's sheet reads as rows (lane 5, C3): this episode's questions, each a person, a group, yes or no, over or under, a
 *  choice or a number. A bank's bets, a week's picks, a card, trivia, a ticket, beat the bot and the season's own calls keep their
 *  own forms (their parts come later in the lane). */
export function rowsFit(d: GameQuestions | null | undefined): boolean {
  if (!d || d.bank) return false;
  const live = d.questions.filter((q) => q.status !== "closed");
  return (
    live.length > 0 &&
    (live.every((q) => q.asked !== "once") || live.every((q) => q.asked === "once")) &&
    live.every((q) => !q.each && q.wager === null && !q.bot && !q.card && !q.trivia && !q.ticket && ["person", "group", "yesNo", "overUnder", "choice", "number"].includes(q.answer))
  );
}

/**
 * My answers (lane 5, C3): the head ("Ep 6 · answer 4 questions", when it locks, the due dot while any is blank: the page's one
 * yellow, no button, a tap saves), a pip a question and "3 of 4 answered", then a row a question: the ask, its payoff, and at the
 * right your answer (a face, a word) or "Answer". A yes or no is answered in its row; any other opens its picker sheet (C4). Every
 * save says what it saved, with Undo.
 */
export function SheetRows({ target, d, lock, onPlayer, last }: { target: SheetTarget; d: GameQuestions; lock: string; onPlayer?: (id: string, name: string) => void; last?: ReactNode }) {
  const after = useAfterAnswers();
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  // What's been tapped and not read back yet, over the server's answers.
  const [over, setOver] = useState<Record<string, unknown>>({});
  const [picking, setPicking] = useState<string | null>(null);
  const live = d.questions.filter((q) => q.status !== "closed");
  const open = live.filter((q) => q.status === "open");
  const valueOf = (q: QuestionView) => (q.id in over ? over[q.id] : q.mine);
  const answered = open.filter((q) => isIn(valueOf(q))).length;
  const ep = d.episode ? `Ep ${d.episode}` : "This episode";
  const behind = live.find((q) => q.status === "behind");
  // The questions with a save in flight (release 1's double-tap gate): a second tap on a Yes/No chip read the first's answer back and
  // took it back, two writes racing; now it waits for the first to land.
  const going = useRef(new Set<string>());
  const save = async (q: QuestionView, v: unknown, undo = true) => {
    if (going.current.has(q.id)) return;
    going.current.add(q.id);
    const prev = valueOf(q);
    setOver((x) => ({ ...x, [q.id]: v }));
    try {
      after(await answersApi.answer(target.seasonId, target.leagueId, d.episode, { [q.id]: isIn(v) ? v : null }), target.seasonId, null);
      setOver((x) => {
        const y = { ...x };
        delete y[q.id];
        return y;
      });
      if (!undo) return toast("Undone");
      toast(isIn(v) ? `${answerWords(q, v, cast)} · your answer for ${ep}` : `Answer taken back · ${q.ask}`, { undo: () => void save(q, prev, false) });
    } catch (e) {
      setOver((x) => ({ ...x, [q.id]: prev }));
      const why = (e as Error).message || "";
      toast.quiet(/locked|started/i.test(why) ? why : "Not saved · Try again");
    } finally {
      going.current.delete(q.id);
    }
  };
  const picked = picking ? (d.questions.find((q) => q.id === picking) ?? null) : null;
  return (
    <div data-sheet-rows={target.leagueId} data-sheet-episode={d.episode ?? ""}>
      <b className="type-head block">
        {open.length > answered && <i aria-hidden data-head-due className="mr-2 inline-block size-2 rounded-full bg-chyron-line align-[0.12em]" />}
        {live.every((q) => q.asked === "once") ? `Make your ${live.length === 1 ? "call" : `${live.length} season calls`}` : open.length ? (answered >= open.length ? `${ep} · your ${live.length === 1 ? "answer is" : `${live.length} answers are`} in` : `${ep} · answer ${live.length === 1 ? "1 question" : `${live.length} questions`}`) : behind?.catchUp ? `${ep} · see Ep ${behind.catchUp} first` : `${ep} · ${live.length} questions`}
      </b>
      {/* The count and the lock on one line under the head (at 390 the head and the lock beside it wrapped). */}
      <p data-sheet-pips={`${answered}/${open.length}`} className="mt-1.5 flex items-center gap-2">
        {open.length > 0 && (
          <span aria-hidden className="flex gap-1">
            {open.map((q) => (
              <i key={q.id} className={`size-2 rounded-full ${isIn(valueOf(q)) ? "bg-foreground" : "shadow-[inset_0_0_0_1.5px_var(--edge)]"}`} />
            ))}
          </span>
        )}
        {open.length > 0 && (
          <span className="type-small text-muted-foreground">
            {/* Behind (sam): what's open counted, what waits said ("1 answered · 3 after Ep 5"), never "All 1 answered". */}
            {live.length > open.length ? `${answered} answered · ${live.length - open.length} after Ep ${behind?.catchUp ?? ""}`.trim() : answered === open.length ? `All ${open.length} answered` : `${answered} of ${open.length} answered`}
          </span>
        )}
        {lock && <span className="type-small ml-auto whitespace-nowrap font-semibold text-muted-foreground">{lock}</span>}
      </p>
      <ul className="mt-2">
        {live.map((q) => {
          const v = valueOf(q);
          const id = Array.isArray(v) ? v[0] : v;
          const face = typeof id === "string" && (q.answer === "person" || q.answer === "group") ? (cast.get(id) ?? null) : null;
          const ask = (
            <span className="min-w-0 flex-1">
              <b className="type-row block">{q.ask}</b>
              <small className="type-small block text-muted-foreground">{payoffWords(q)}</small>
            </span>
          );
          if (q.status !== "open")
            return (
              <li key={q.id} data-sheet-row-q={q.id} data-question-status={q.status} className="flex min-h-14 items-center gap-3 border-t border-border py-2 first:border-t-0">
                {ask}
                <span className="type-small flex-none text-muted-foreground">
                  {q.status === "behind" ? (q.catchUp ? `See Ep ${q.catchUp} first` : "Catch up first") : q.status === "later" ? `Opens after Ep ${q.opensAfter}` : "Line coming"}
                </span>
              </li>
            );
          if (binaryOf(q))
            return (
              <li key={q.id} data-sheet-row-q={q.id} className="flex min-h-14 items-center gap-3 border-t border-border py-2 first:border-t-0">
                {ask}
                <span role="group" aria-label={q.ask} className="flex flex-none overflow-hidden rounded-[3px] bg-secondary">
                  {pairOf(q).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={v === key}
                      data-answer-option={key}
                      onClick={() => void save(q, v === key ? null : key)}
                      className={`nd-press type-row h-11 min-w-14 px-3 ${v === key ? "chosen" : "text-muted-foreground"}`}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </li>
            );
          return (
            <li key={q.id} data-sheet-row-q={q.id} className="border-t border-border first:border-t-0">
              <button type="button" data-sheet-row-open={q.id} onClick={() => setPicking(q.id)} className="nd-press flex min-h-14 w-full items-center gap-3 py-2 text-left">
                {ask}
                {face ? (
                  <span data-sheet-answer={face.id} className="grid flex-none justify-items-center gap-0.5">
                    <Face src={face.photo} name={face.name} className="size-10 rounded-[2px] text-body" />
                    <small className="max-w-14 text-center text-detail font-semibold">
                      <FitName px={13}>{first(face.name)}</FitName>
                    </small>
                  </span>
                ) : isIn(v) ? (
                  <b data-sheet-answer className="type-row flex-none">{answerWords(q, v, cast)}</b>
                ) : (
                  <span className="flex flex-none items-center gap-0.5 text-body font-semibold text-muted-foreground">
                    Answer
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {last}
      <PickerSheet q={picked} value={picked ? valueOf(picked) : null} others={d.questions} onPlayer={onPlayer} onClose={() => setPicking(null)} onSave={(v) => picked && void save(picked, v)} />
    </div>
  );
}

// ---------- lane 5, part 6: a bank's bets (l5-shape.md C25 to C29) ----------

/** What a right bet wins, in words before the tap (C26's offers): "wins what you bet", "wins twice what you bet". (A bonus bet's stake
 *  isn't won back, so the figure is the win, never the return: the review of 2026-12-12.) */
function winsWords(q: QuestionView): string {
  const t = (typeof q.odds === "number" ? q.odds : 2) - 1;
  return t === 1 ? "wins what you bet" : t === 2 ? "wins twice what you bet" : `wins ${timesWord(t)}× what you bet`;
}
/** A bet's win for a stake: its points, plus the stake times the payout less the stake (a split's on its share). */
function betWin(q: QuestionView, v: unknown): number {
  const stake = stakeIn(v);
  const ids = idsOf((v as { answer?: unknown } | null)?.answer);
  const sp = q.split && ids.length > 1 ? q.split : null;
  return (q.points ?? 0) + (sp ? (stake / ids.length) * (sp.odds - 1) : stake * ((typeof q.odds === "number" ? q.odds : 2) - 1));
}
/** A bet as a sentence: "Carter goes home", "Sharonda or Ori wins immunity", "Is an idol found? No". */
function betWords(q: QuestionView, v: unknown, cast: Map<string, QuestionFace>): string {
  const a = (v as { answer?: unknown } | null)?.answer;
  const ids = idsOf(a);
  if ((q.answer === "person" || q.answer === "group") && /^Who /.test(q.ask)) {
    const names = ids.map((id) => first(cast.get(id)?.name ?? id));
    return `${names.join(" or ")} ${q.ask.slice(4).replace(/\?$/, "")}`;
  }
  return `${q.ask} ${answerWords(q, a, cast)}`;
}
/** Stakes as chips (C27): 25, 50 and all the bonus bets this bet can take, one connected choice, the chosen the `chosen` lift. */
function StakeChips({ options, stake, onStake }: { options: number[]; stake: number; onStake: (n: number) => void }) {
  return (
    <span role="radiogroup" aria-label="Stake" className="mt-4 flex overflow-hidden rounded-[3px] bg-secondary">
      {options.map((n, i) => (
        <button key={n} type="button" role="radio" aria-checked={stake === n} data-stake={n} onClick={() => onStake(n)} className={`nd-press type-row h-11 flex-1 ${stake === n ? "chosen" : "text-muted-foreground"}`}>
          {i === options.length - 1 && options.length > 1 ? `All ${n0(n)}` : n0(n)}
        </button>
      ))}
    </span>
  );
}

/**
 * My bets (C26): one line for the bank ("Your bank 1,047") and the bonus bets with when they go; then Your slip (each bet placed, what
 * it wins, Remove), the pot (C28), and On offer (each bet, what it wins, opening its sheet). Someone behind bets from bonus bets only
 * until they've caught up, said where they bet (the main session's choice 5). `last` follows (the last episode).
 */
export function BankRows({ target, d, lock, onPlayer, last }: { target: SheetTarget; d: GameQuestions; lock: string; onPlayer?: (id: string, name: string) => void; last?: ReactNode }) {
  const after = useAfterAnswers();
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const b = d.bank!;
  const [over, setOver] = useState<Record<string, unknown>>({});
  const [betting, setBetting] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [ticketing, setTicketing] = useState(false);
  const valueOf = (q: QuestionView) => (q.id in over ? over[q.id] : q.mine);
  const picked: Record<string, unknown> = Object.fromEntries(d.questions.map((q) => [q.id, valueOf(q)]));
  const open = d.questions.filter((q) => q.status === "open");
  const bets = open.filter((q) => q.stakeRoom != null && q.answer !== "ticket" && q.asked !== "once");
  const ticketQ = open.find((q) => q.answer === "ticket" && q.ticket) ?? null;
  const plain = open.filter((q) => q.stakeRoom == null && q.answer !== "ticket" && q.wager === null);
  const behind = d.questions.find((q) => q.status === "behind" && q.catchUp != null) ?? null;
  const slip = bets.filter((q) => stakeIn(valueOf(q)) > 0);
  const ticketV = ticketQ ? valueOf(ticketQ) : null;
  const ticketOn = ticketQ && stakeIn(ticketV) > 0 ? (ticketV as { legs: string[]; stake: number }) : null;
  const used = b.bonus ? Math.min(b.bonus.each, shareOf(stakesNow(d, picked), b.bonus.one)) : 0;
  const bonusLeft = b.bonus ? Math.max(0, b.bonus.each - used) : 0;
  const ep = d.episode ? `Ep ${d.episode}` : "this episode";
  /** True once it's saved; a failure is said (and the bet put back) here, so a sheet's Place it stays open on false. */
  const save = async (q: QuestionView, v: unknown, words: string, undo = true): Promise<boolean> => {
    const prev = valueOf(q);
    setOver((x) => ({ ...x, [q.id]: v }));
    try {
      after(await answersApi.answer(target.seasonId, target.leagueId, d.episode, { [q.id]: isIn(v) ? v : null }), target.seasonId, null);
      setOver((x) => {
        const y = { ...x };
        delete y[q.id];
        return y;
      });
      if (!undo) toast("Undone");
      else toast(words, { undo: () => void save(q, prev, "", false) });
      return true;
    } catch (e) {
      setOver((x) => ({ ...x, [q.id]: prev }));
      const why = (e as Error).message || "";
      toast.quiet(/locked|started|more than|bank/i.test(why) ? why : "Not saved · Try again");
      return false;
    }
  };
  const bet = betting ? (bets.find((q) => q.id === betting) ?? null) : null;
  const pickQ = picking ? (plain.find((q) => q.id === picking) ?? null) : null;
  // When the bonus bets go: the open bets' own lock (the page's lock line can be a reveal's words for someone behind).
  const closes = bets.find((q) => q.closesAt)?.closesAt ?? null;
  const until = closes ? lockTime(Date.parse(closes)) : /\d/.test(lock) ? lock.replace(/^locks /i, "") : "";
  return (
    <div data-bank-rows={target.leagueId} data-bank-bar data-bonus-left={bonusLeft} data-from-bank={Math.max(0, stakedNow(d, picked) - used)} data-bank-balance={b.balance}>
      <b className="type-head block">
        {bonusLeft > 0 && bets.length > 0 && <i aria-hidden data-head-due className="mr-2 inline-block size-2 rounded-full bg-chyron-line align-[0.12em]" />}
        Your bank <span className="type-num">{n0(b.balance)}</span>
      </b>
      <small className="type-sub block text-muted-foreground">
        {b.bonus ? (bonusLeft > 0 ? `${n0(bonusLeft)} bonus bets for ${ep}${until ? ` · use by ${until}` : ""}` : `All ${n0(b.bonus.each)} bonus bets placed`) : `${n0(b.left)} left to bet${until ? ` · locks ${until}` : ""}`}
      </small>
      {behind && <small data-bank-behind className="type-small mt-1 block text-muted-foreground">Bonus bets only until you&apos;ve seen Ep {behind.catchUp} · your bank waits</small>}
      <p className="type-label mt-4 text-muted-foreground">Your slip</p>
      <ul data-bank-slip={slip.length}>
        {slip.map((q) => {
          const v = valueOf(q);
          return (
            <li key={q.id} data-slip-bet={q.id} className="flex min-h-14 items-center gap-3 border-t border-border py-2 first:border-t-0">
              <button type="button" onClick={() => setBetting(q.id)} className="nd-press min-w-0 flex-1 text-left">
                <b className="type-row block">{betWords(q, v, cast)}</b>
                <small className="type-small block text-muted-foreground">
                  <span className="type-num">{n0(stakeIn(v))}</span> · wins <span className="type-num">{n0(betWin(q, v))}</span>
                </small>
              </button>
              <button type="button" data-slip-remove={q.id} onClick={() => void save(q, null, "Bet removed")} className="nd-press min-h-11 flex-none px-1 text-detail font-semibold text-muted-foreground">
                Remove
              </button>
            </li>
          );
        })}
        {ticketQ && ticketOn && (
          <li data-slip-ticket className="flex min-h-14 items-center gap-3 border-t border-border py-2 first:border-t-0">
            <span className="min-w-0 flex-1">
              <b className="type-row block">Ticket: {ticketOn.legs.map((id) => { const q = d.questions.find((x) => x.id === id); return q ? betWords(q, valueOf(q), cast) : id; }).join(" and ")}</b>
              <small className="type-small block text-muted-foreground">
                <span className="type-num">{n0(ticketOn.stake)}</span> · all must hit · wins <span className="type-num">{n0(ticketOn.stake * (ticketQ.ticket!.pays[ticketOn.legs.length - ticketQ.ticket!.min] ?? 0))}</span>
              </small>
            </span>
            <button type="button" data-slip-remove="ticket" onClick={() => void save(ticketQ, null, "Ticket removed")} className="nd-press min-h-11 flex-none px-1 text-detail font-semibold text-muted-foreground">
              Remove
            </button>
          </li>
        )}
        {!slip.length && !ticketOn && <li className="type-small py-2 text-muted-foreground">No bets yet</li>}
      </ul>
      {ticketQ && !ticketOn && slip.filter((q) => ticketQ.ticket!.of.includes(q.id)).length >= ticketQ.ticket!.min && (
        <button type="button" data-ticket-make onClick={() => setTicketing(true)} className="nd-press mt-1 min-h-11 text-detail font-semibold underline underline-offset-[3px]">
          Put {slip.filter((q) => ticketQ.ticket!.of.includes(q.id)).length > ticketQ.ticket!.min ? "them" : ticketQ.ticket!.min} on a ticket
        </button>
      )}
      {plain.length > 0 && (
        <ul className="mt-3">
          {plain.map((q) => {
            const v = valueOf(q);
            const pot = /^Pot /.test(payoffWords(q));
            const face = typeof v === "string" && (q.answer === "person" || q.answer === "group") ? (cast.get(v) ?? null) : null;
            return (
              <li key={q.id} data-bank-plain={q.id} className="border-t border-border">
                <button type="button" onClick={() => setPicking(q.id)} className="nd-press flex min-h-14 w-full items-center gap-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <b className="type-row block">{pot ? "The pot" : q.ask}</b>
                    <small className="type-small block text-muted-foreground">{pot ? `${q.ask} · ${payoffWords(q).replace(/^Pot /, "")}` : payoffWords(q)}</small>
                  </span>
                  {face ? (
                    <span className="grid flex-none justify-items-center gap-0.5">
                      <Face src={face.photo} name={face.name} className="size-10 rounded-[2px] text-body" />
                      <small className="max-w-14 text-center text-detail font-semibold">
                        <FitName px={13}>{first(face.name)}</FitName>
                      </small>
                    </span>
                  ) : isIn(v) ? (
                    <b className="type-row flex-none">{answerWords(q, v, cast)}</b>
                  ) : (
                    <span className="flex flex-none items-center gap-0.5 text-body font-semibold text-muted-foreground">
                      Answer
                      <ChevronRight className="size-4" aria-hidden />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {bets.length > 0 && (
        <>
          <p className="type-label mt-4 text-muted-foreground">On offer</p>
          <ul data-bank-offers={bets.length}>
            {bets.map((q) => (
              <li key={q.id} className="border-t border-border first:border-t-0">
                <button type="button" data-offer={q.id} onClick={() => setBetting(q.id)} className="nd-press flex min-h-14 w-full items-center gap-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <b className="type-row block">{q.ask}</b>
                    <small className="type-small block text-muted-foreground">{winsWords(q)}</small>
                  </span>
                  <span className="flex flex-none items-center gap-0.5 text-body font-semibold text-muted-foreground">
                    {stakeIn(valueOf(q)) > 0 ? "Change" : "Bet"}
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {last}
      <BetSheet
        q={bet}
        d={d}
        picked={picked}
        bankOn={!behind}
        bonusLeft={bonusLeft}
        cast={cast}
        onPlayer={onPlayer}
        onClose={() => setBetting(null)}
        onSave={(q, v) => save(q, v, "Bet placed")}
      />
      <PickerSheet q={pickQ} value={pickQ ? valueOf(pickQ) : null} others={d.questions} onPlayer={onPlayer} onClose={() => setPicking(null)} onSave={(v) => pickQ && void save(pickQ, v, isIn(v) ? `${answerWords(pickQ, v, cast)} · your answer` : "Answer taken back")} />
      {ticketQ && (
        <Sheet open={ticketing} onOpenChange={(o) => !o && setTicketing(false)} title="A ticket" subtitle="All must hit">
          {ticketing && <TicketSheet q={ticketQ} legs={slip.filter((x) => ticketQ.ticket!.of.includes(x.id)).slice(0, ticketQ.ticket!.max)} d={d} picked={picked} cast={cast} onSave={async (v) => (await save(ticketQ, v, "Ticket placed")) && setTicketing(false)} />}
        </Sheet>
      )}
    </div>
  );
}

/** A bet's sheet (C27): the question and what it wins, the faces (or Yes and No), then the stake as chips preset to the bonus bets
 *  this bet can take, the outcome in words above the button, "Place it" (the sheet's one yellow). Over what you have: said, the button
 *  off. */
function BetSheet({ q, d, picked, bankOn, bonusLeft, cast, onPlayer, onClose, onSave }: { q: QuestionView | null; d: GameQuestions; picked: Record<string, unknown>; bankOn: boolean; bonusLeft: number; cast: Map<string, QuestionFace>; onPlayer?: (id: string, name: string) => void; onClose: () => void; onSave: (q: QuestionView, v: unknown) => Promise<boolean> }) {
  const [draft, setDraft] = useState<{ id: string; answer: unknown; stake: number | null; two: boolean } | null>(null);
  const roomy = q ? withRoom(q, d.questions, { ...picked, [q.id]: null }, d, bankOn) : null;
  const most = Math.floor((roomy?.stakeMost ?? 0) / 5) * 5;
  const mine = q ? (picked[q.id] as { answer?: unknown; stake?: number } | null) : null;
  const one = d.bank?.bonus?.one ?? Infinity;
  // Preset to the bonus bets this bet can take (held to the most on one bet), never past what it can take at all.
  const preset = Math.max(0, Math.min(most, Math.floor(Math.min(bonusLeft + stakeIn(mine), one) / 5) * 5));
  const cur = q && draft?.id === q.id ? draft : { id: q?.id ?? "", answer: mine?.answer ?? null, stake: null, two: idsOf(mine?.answer).length > 1 };
  const stake = cur.stake ?? (stakeIn(mine) || preset);
  const sp = q?.split ?? null;
  const picks = idsOf(cur.answer).length;
  const options = [...new Set([25, 50, preset || most].filter((n) => n > 0))].sort((a, b) => a - b);
  const overBy = stake - most;
  const value = q && isIn(cur.answer) && stake > 0 ? { answer: cur.answer, stake } : null;
  const close = () => {
    setDraft(null);
    onClose();
  };
  return (
    <Sheet open={!!q} onOpenChange={(o) => !o && close()} title={q?.ask ?? ""} subtitle={q ? winsWords(q) : undefined}>
      {q && (
        <div data-bet-sheet={q.id}>
          <Answer q={{ ...q, wager: null, pick: sp && cur.two ? sp.most : q.pick, bonusBets: false }} value={cur.answer} plain others={d.questions} onPlayer={onPlayer} onValue={(a) => setDraft({ ...cur, answer: a, stake: cur.stake })} />
          {sp && !cur.two && (
            <button type="button" data-bet-two onClick={() => setDraft({ ...cur, two: true })} className="nd-press mt-1 min-h-11 text-left text-detail text-muted-foreground">
              Can&rsquo;t decide? <span className="font-semibold text-foreground underline underline-offset-[3px]">Pick two</span>
            </button>
          )}
          <StakeChips options={options} stake={stake} onStake={(n) => setDraft({ ...cur, stake: n })} />
          <p data-bet-outcome className="type-row mt-3">
            {value ? `${betWords(q, value, cast)} · ${n0(stake)} · wins ${n0(betWin(q, value))} if right${sp && picks > 1 ? " (either)" : ""}` : "Pick first"}
          </p>
          {overBy > 0 && <small className="type-small block text-muted-foreground">{n0(overBy)} more than you have</small>}
          {!bankOn && <small className="type-small block text-muted-foreground">Bonus bets only until you&apos;ve caught up</small>}
          <Btn tone="must" wide className="mt-3" disabled={!value || overBy > 0 || same(value, mine)} data-bet-place action={async () => value && (await onSave(q, value)) && close()} busyLabel="Placing…">
            Place it
          </Btn>
        </div>
      )}
    </Sheet>
  );
}

/** A ticket from the slip (C29): its legs as they're on the slip, "All must hit · wins …" with its stake's chips, Place it. */
function TicketSheet({ q, legs, d, picked, cast, onSave }: { q: QuestionView; legs: QuestionView[]; d: GameQuestions; picked: Record<string, unknown>; cast: Map<string, QuestionFace>; onSave: (v: unknown) => Promise<unknown> }) {
  const t = q.ticket!;
  const most = Math.floor((withRoom(q, d.questions, { ...picked, [q.id]: null }, d, true).stakeMost ?? 0) / 5) * 5;
  const [stake, setStake] = useState(Math.min(20, most));
  const pays = t.pays[legs.length - t.min] ?? 0;
  return (
    <div data-ticket-sheet>
      <ul>
        {legs.map((x) => (
          <li key={x.id} className="type-row flex min-h-12 items-center border-t border-border first:border-t-0">
            {betWords(x, picked[x.id], cast)}
          </li>
        ))}
      </ul>
      <StakeChips options={[...new Set([10, 20, most].filter((n) => n > 0))].sort((a, b) => a - b)} stake={stake} onStake={setStake} />
      <p data-ticket-outcome className="type-row mt-3">
        {n0(stake)} · wins {n0(stake * pays)} if all {legs.length} hit
      </p>
      <Btn tone="must" wide className="mt-3" disabled={!stake || stake > most} data-ticket-place action={() => onSave({ legs: legs.map((x) => x.id), stake })} busyLabel="Placing…">
        Place it
      </Btn>
    </div>
  );
}

// ---------- lane 5, part 6: a ranking (l5-shape.md C31) ----------

/** A game whose one open question is a ranking by confidence (Sure Thing): that question, else null. */
/** A yes/no's ask, short ("Is an idol found?" "Idol found?"). */
const shortAsk = (ask: string) => {
  const s = ask.replace(/^(is|are|will|does|do|did)\s+(an?\s+|the\s+)?/i, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * A game of questions' part in the watch along's door (lane 5, C35; lane 7 part 5: inside the game's card, whose standings follow it).
 * A sheet (W8): a row a question, your answer wearing its mark, everyone's after the lock as 20 px faces, its verdict once it's in;
 * season calls (W9) as My calls has them; a bank (W12): your bets tonight, each with what it wins; a ranking (W13): your top three.
 * While it's open and nothing of yours is in, the move. `gone`: who's gone home as far as you are (the watch along's), for the calls.
 */
export { momentMark };

/** What your answer pays beside who else gave it, for the watch along's row (lib/game/watch-line.ts payWords); null once it's settled. */
export function payTag(q: QuestionView): string | null {
  if (q.verdict && q.verdict.state !== "waiting") return null;
  const said = (v: unknown) => JSON.stringify(v && typeof v === "object" && !Array.isArray(v) && "answer" in v ? (v as { answer: unknown }).answer : v);
  const mine = q.mine ?? q.people.find((p) => p.you)?.answer ?? null;
  const locked = q.status === "closed";
  const answered = q.people.filter((p) => p.answer != null);
  return payWords({
    share: q.share,
    byPlayers: (q.settle as { by?: string }).by === "players" && (q.settle as { take?: string }).take !== "minority",
    pot: q.share === "split" && q.jackpot ? q.points + q.jackpot : null,
    locked,
    same: locked ? answered.filter((p) => !p.you && said(p.answer) === said(mine)).map((p) => first(p.name)) : [],
    answered: Math.max(answered.length, 1),
  });
}

/** What a waiting answer pays where its payoff isn't plain points for a right answer (lane 7 part 5): only one right, most of us, the
 *  pot. Null for a plain question. */
function payoffOf(q: QuestionView): string | null {
  if (q.wager != null) return null;
  const by = (q.settle as { by?: string; take?: string }).by;
  if (q.share === "only") return "Only one right scores";
  if (by === "players") return "Scores if most of us say the same";
  if (q.rollover && q.jackpot) return `The pot: ${n0(q.jackpot)} points`;
  if (q.share === "split") return `${n0(q.points)} points, split between the right`;
  return q.points ? `${n0(q.points)} ${q.points === 1 ? "point" : "points"} if right` : null;
}

export function SheetDoor({ target, gone, night }: { target: SheetTarget & { episode: number }; gone: { name: string; episode: number }[]; /** What's happened at your moment (live-cast-card.tsx momentsOf), so the door marks what the row marks. */ night: { left: Set<string>; happened: Set<string>; did: Map<string, Set<string>> } }) {
  const r = useGameQuestions(target.seasonId, target.leagueId, target.episode);
  const d = r.data;
  if (!d)
    return r.isError ? (
      <p className="type-small text-muted-foreground">
        Couldn&apos;t load ·{" "}
        <button type="button" className="font-bold text-foreground underline" onClick={() => r.refetch()}>
          Try again
        </button>
      </p>
    ) : (
      <span aria-hidden className="block h-24" />
    );
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const mineOf = (q: QuestionView) => q.mine ?? q.people.find((p) => p.you)?.answer ?? null;
  const ep = `Ep ${target.episode}`;
  const markOf = (q: QuestionView, answer: unknown, right?: boolean | null) => (answer == null ? null : momentMark(q, answer, right, night, (id) => cast.get(id)?.name ?? null));
  const mineMark = (q: QuestionView) => markOf(q, mineOf(q), q.people.find((p) => p.you)?.right);
  // What's settled first, right before wrong, then what's still open: the news on top.
  const rank = (q: QuestionView) => (((m) => (m === true ? 0 : m === false ? 1 : 2))(mineMark(q)));
  const tonight = d.questions.filter((q) => q.episode === target.episode && !q.ticket).sort((a, b) => rank(a) - rank(b));
  const open = (q: QuestionView) => q.status === "open";
  // Quiet in the door: the watch along's one yellow is Score it, and the row over the door already offers the move with its dot.
  const move = (words: string) => (
    <Btn wide className="mt-2" onClick={() => openSheet({ ...target, episode: null })}>
      {words}
    </Btn>
  );
  // Season calls (W9): My calls' rows, where each stands as far as you are.
  const once = d.questions.filter((q) => q.asked === "once");
  if (!tonight.length && once.length) {
    const out = new Map(gone.map((g) => [g.name, g.episode]));
    const cc: CallCast[] = d.cast.map((c) => ({ id: c.id, name: c.name, photo: c.photo, left: out.has(c.name), out: out.get(c.name) ?? null, place: null }));
    if (once.every((q) => mineOf(q) == null)) return <div data-sheet-door="calls"><b className="block text-detail text-muted-foreground">Your season calls</b>{once.some(open) ? move(`Make your ${once.length} season ${once.length === 1 ? "call" : "calls"}`) : <p className="type-small mt-1 text-muted-foreground">No calls from you</p>}</div>;
    return (
      <div data-sheet-door="calls">
        <SeasonCalls d={d} cast={cc} />
      </div>
    );
  }
  // A bank (W12): your bets tonight, each with what it wins.
  if (d.bank) {
    const bets = tonight.filter((q) => q.wager != null && isIn(mineOf(q)));
    return (
      <div data-sheet-door="bets">
        <b className="block text-detail text-muted-foreground">Your bets for {ep}</b>
        {bets.length ? (
          <ul className="mt-1">
            {bets.map((q) => {
              const v = mineOf(q);
              const me = q.people.find((p) => p.you);
              const settled = q.verdict && q.verdict.state !== "waiting";
              const now = mineMark(q);
              return (
                <li key={q.id} data-door-bet={q.id} className="flex items-baseline gap-2 border-t border-border py-2 first:border-t-0">
                  <span className={`type-row min-w-0 flex-1 ${now === false ? "text-muted-foreground" : ""}`}>{betWords(q, v, cast)}</span>
                  {!settled && now != null ? (
                    <b className={`flex flex-none items-center gap-1 text-detail ${now ? "" : "text-muted-foreground"}`}>
                      {now ? <Check aria-hidden className="size-3.5 text-good" strokeWidth={3.5} /> : <X aria-hidden className="size-3.5" strokeWidth={3} />}
                      {now ? `Won ${n0(betWin(q, v))}` : `Lost ${n0(stakeIn(v))}`}
                    </b>
                  ) : (
                  <span className={`type-num flex-none text-num-row ${settled && me?.right ? "text-good" : settled ? "text-muted-foreground" : ""}`}>
                    {settled ? (me?.right ? `+${n0(me.earned)}` : q.verdict?.state === "off" ? "back" : `−${n0(stakeIn(v))}`) : `${n0(stakeIn(v))} · wins ${n0(betWin(q, v))}`}
                  </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : tonight.some(open) ? (
          move("Place your bets")
        ) : (
          <p className="type-small mt-1 text-muted-foreground">No bets for {ep}</p>
        )}
      </div>
    );
  }
  // A ranking (W13): your top three, the boot ringed once it's in.
  const ranking = tonight.find((q) => q.answer === "confidence");
  if (ranking) {
    const order = idList(mineOf(ranking));
    return (
      <div data-sheet-door="ranking">
        <b className="block text-detail text-muted-foreground">Your ranking for {ep}</b>
        {order.length ? (
          <div className="mt-2 flex items-start gap-3">
            {order.slice(0, 3).map((id, i) => {
              const c = cast.get(id);
              return c ? (
                <span key={id} className="grid w-[60px] justify-items-center gap-0.5">
                  <Face src={c.photo} name={c.name} className="size-10 rounded-[2px] text-detail" />
                  <small className="min-w-0 max-w-full text-center text-detail font-semibold">
                    <FitName px={13}>{first(c.name)}</FitName>
                  </small>
                  <small className="text-badge text-muted-foreground">{ordinal(i + 1)}</small>
                </span>
              ) : null;
            })}
            {order.length > 3 && <small className="type-small self-center text-muted-foreground">and {order.length - 3} more</small>}
          </div>
        ) : open(ranking) ? (
          move("Rank who goes home")
        ) : (
          <p className="type-small mt-1 text-muted-foreground">No ranking for {ep}</p>
        )}
        {ranking.verdict?.state === "known" && <MarkedAnswer q={ranking} cast={cast} size={28} />}
      </div>
    );
  }
  // A sheet (W8): a row a question.
  if (!tonight.some((q) => isIn(mineOf(q))))
    return (
      <div data-sheet-door="answers">
        <b className="block text-detail text-muted-foreground">Your answers for {ep}</b>
        {tonight.some(open) ? move(tonight.filter(open).every((q) => q.answer === "trivia") ? "Play the trivia" : `Answer ${tonight.filter(open).length} ${tonight.filter(open).length === 1 ? "question" : "questions"}`) : <p className="type-small mt-1 text-muted-foreground">No answers from you</p>}
      </div>
    );
  return (
    <div data-sheet-door="answers">
      <b className="block text-detail text-muted-foreground">Your answers for {ep}</b>
      <ul className="mt-1">
        {tonight.map((q) => {
          const others = q.status === "closed" ? q.people.filter((p) => !p.you) : [];
          const known = q.verdict && q.verdict.state !== "waiting";
          const now = mineMark(q);
          return (
            <li key={q.id} data-door-question={q.id} className="border-t border-border py-2 first:border-t-0">
              <div className="flex items-center gap-2.5">
                <MarkedAnswer q={q} cast={cast} size={28} at={now} />
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{q.answer === "yesNo" ? shortAsk(q.ask) : q.ask}</b>
                  {/* Yours named (a face alone said nothing to a cold read); none is said, never a "–" tile. */}
                  <small className="type-small block text-muted-foreground">{[isIn(mineOf(q)) ? `You: ${answerWords(q, mineOf(q), cast)}` : "No answer", known ? null : now != null ? (now ? "right" : "wrong") : payoffOf(q)].filter(Boolean).join(" · ")}</small>
                  {known && <small className="type-small block truncate text-muted-foreground">{verdictLine(q, d, cast)}</small>}
                </span>
              </div>
              {/* The couch's answers once it's locked, in words: who said what (unnamed faces read as nothing; the check). */}
              {others.length > 0 && (
                <p className="type-small mt-1 pl-[38px] text-muted-foreground">
                  {others.map((p, i) => (
                    <span key={p.playerId}>
                      {i ? " · " : ""}
                      {first(p.name)}: {answerWords(q, p.answer, cast)}
                      {((m) => (m == null ? "" : m ? <Check aria-label="right" className="ml-0.5 inline size-3 text-good" strokeWidth={3.5} /> : <X aria-label="wrong" className="ml-0.5 inline size-3" strokeWidth={3} />))(markOf(q, p.answer, p.right))}
                    </span>
                  ))}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Tonight's card's picture for a game of questions (lane 5, C36), the episode's sheet as you've seen it: a sheet's answers wearing
 * their marks (four at most); a bank's settled bets ("Carter +100", "No idol +50", "and 2 more"); a ranking's boot as you ranked them;
 * season calls, your winner and final three (one out dimmed). `out`: who's gone home as far as you've seen. Nothing while it loads.
 */
export function SheetNight({ seasonId, leagueId, episode, out, bare = false }: { seasonId: string; leagueId: string; episode: number; out: Set<string>; /** The card's night says it when there's nothing here (lane 7 part 16): draw nothing. */ bare?: boolean }) {
  const r = useGameQuestions(seasonId, leagueId, episode);
  const d = r.data;
  if (!d) return <span aria-hidden className="block h-11" />;
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const mineOf = (q: QuestionView) => q.mine ?? q.people.find((p) => p.you)?.answer ?? null;
  const tonight = d.questions.filter((q) => q.episode === episode && !q.ticket && isIn(mineOf(q)));
  const quiet = (s: string) => <small className="type-small text-muted-foreground">{s}</small>;
  if (d.bank) {
    const won = d.questions.filter((q) => q.episode === episode && isIn(mineOf(q)) && q.verdict && q.verdict.state !== "waiting");
    if (!won.length) return quiet(tonight.length ? `${tonight.length} ${tonight.length === 1 ? "bet" : "bets"} waiting on Ep ${episode}` : `No bets on Ep ${episode}`);
    const said = (q: QuestionView) => {
      const me = q.people.find((p) => p.you);
      const v = mineOf(q);
      const a = (v as { answer?: unknown } | null)?.answer;
      const who = q.ticket ? "Ticket" : q.answer === "yesNo" ? `${a === "yes" ? "" : "No "}${shortAsk(q.ask).replace(/\?$/, "").replace(/ found$/i, "").toLowerCase()}`.replace(/^./, (c) => c.toUpperCase()) : idsOf(a).map((id) => first(cast.get(id)?.name ?? "")).join(" or ");
      const net = q.verdict?.state === "off" ? 0 : me?.right ? (me.earned ?? 0) : -stakeIn(v);
      return { key: q.id, who, net };
    };
    const rows = won.map(said);
    return (
      <span data-sheet-night="bets" className="flex min-w-0 items-center gap-3 overflow-hidden">
        {rows.slice(0, 3).map((x) => (
          <span key={x.key} className="flex flex-none items-baseline gap-1">
            <b className="text-detail font-semibold">{x.who}</b>
            <b className={`type-num text-num-row font-normal ${x.net > 0 ? "text-good" : "text-muted-foreground"}`}>{x.net > 0 ? `+${n0(x.net)}` : x.net < 0 ? `−${n0(-x.net)}` : "refunded"}</b>
          </span>
        ))}
        {rows.length > 3 && <small className="type-small flex-none text-muted-foreground">and {rows.length - 3} more</small>}
      </span>
    );
  }
  const once = d.questions.filter((q) => q.asked === "once" && isIn(mineOf(q)) && q.answer === "person");
  if (!tonight.length && once.length) {
    const ids = [...new Set(once.flatMap((q) => idList(mineOf(q))))];
    return (
      <span data-sheet-night="calls" className="flex items-center gap-2">
        {ids.slice(0, 4).map((id) => {
          const c = cast.get(id);
          const gone = !!c && out.has(c.name);
          return c ? (
            <span key={id} className="flex items-center gap-1.5">
              <Face src={c.photo} name={c.name} out={gone} className={`size-7 rounded-[2px] text-detail ${gone ? "opacity-45" : ""}`} />
              <span className="flex flex-col leading-tight">
                <b className={`text-detail font-semibold ${gone ? "text-muted-foreground" : ""}`}>{first(c.name)}</b>
                {(gone || !bare) && <small className="text-badge text-muted-foreground">{gone ? "Out" : "Still in"}</small>}
              </span>
            </span>
          ) : null;
        })}
      </span>
    );
  }
  if (!tonight.length) return bare ? null : quiet(`No answers on Ep ${episode}`);
  return (
    <span data-sheet-night="answers" className="flex items-center gap-2.5">
      {(bare ? tonight.filter((q) => q.verdict?.state !== "off") : tonight).slice(0, 4).map((q) =>
        bare && typeof mineOf(q) === "string" && cast.has(mineOf(q) as string) ? (
          <span key={q.id} className="flex items-center gap-2">
            <MarkedAnswer q={q} cast={cast} size={28} />
            <b className="text-detail font-semibold text-foreground">{first(cast.get(mineOf(q) as string)!.name)}</b>
          </span>
        ) : (
          <MarkedAnswer key={q.id} q={q} cast={cast} size={28} />
        )
      )}
    </span>
  );
}

export function rankingOf(d: GameQuestions | null | undefined): QuestionView | null {
  const live = (d?.questions ?? []).filter((q) => q.status !== "closed");
  return live.length === 1 && live[0].answer === "confidence" ? live[0] : null;
}

/** The likely order (the main session's choice 2): the faces by the number that leads the question over the season so far (who's in
 *  danger for who goes home: the server's lead.ts), most first; empty until a stat says anything. */
function useLikelyOrder(q: QuestionView | null): string[] {
  const s = useSeasonStats(q?.seasonId ?? "", null, null, !!q?.seasonId && !!q?.lead);
  const d = s.data;
  if (!q?.lead || !d?.through || !d.table.rows.length) return [];
  const faces = q.faces ?? [];
  const rows = new Map(d.table.rows.map((r) => [r.name.toLowerCase(), r]));
  const order = sortRows(
    faces.map((f) => rows.get(f.name.toLowerCase()) ?? { id: f.id, name: f.name, short: first(f.name), photo: f.photo, tag: null, sub: null, team: null, games: 0, stats: {} }),
    null,
    q.lead
  ).map((x) => x.row.name.toLowerCase());
  const at = new Map(order.map((n, i) => [n, i]));
  return [...faces].sort((a, b) => (at.get(a.name.toLowerCase()) ?? 999) - (at.get(b.name.toLowerCase()) ?? 999)).map((f) => f.id);
}

/**
 * My ranking (C31): the rule as the head, once ("Rank who goes home · surest first") with the lock; what each place pays before a tap;
 * the count ranked; the faces (C15's control) filled with the likely order where the season gives one, yours to change, nothing saved
 * until you save (the main session's choice 2). Save toasts with Undo.
 */
export function RankingRows({ target, d, lock, onPlayer, last }: { target: SheetTarget; d: GameQuestions; lock: string; onPlayer?: (id: string, name: string) => void; last?: ReactNode }) {
  const after = useAfterAnswers();
  const q = rankingOf(d)!;
  const likely = useLikelyOrder(q);
  const [draft, setDraft] = useState<string[] | null>(null);
  const mine = idsOf(q.mine);
  const value = draft ?? (mine.length ? mine : likely);
  const prefilled = !draft && !mine.length && likely.length > 0;
  const faces = q.faces ?? [];
  const top = typeof q.pick === "number" && q.pick > 0 ? q.pick : faces.length;
  const pts = q.points ?? 1;
  const open = q.status === "open";
  const save = async (v: string[] | null, undo = true) => {
    const prev = mine;
    try {
      after(await answersApi.answer(target.seasonId, target.leagueId, d.episode, { [q.id]: v && v.length ? v : null }), target.seasonId, null);
      setDraft(null);
      if (!undo) return toast("Undone");
      toast(v && v.length ? `Ranking saved · ${first(faces.find((f) => f.id === v[0])?.name ?? "")} your surest` : "Ranking taken back", { undo: () => void save(prev.length ? prev : null, false) });
    } catch (e) {
      const why = (e as Error).message || "";
      toast.quiet(/locked|started/i.test(why) ? why : "Not saved · Try again");
    }
  };
  return (
    <div data-ranking-rows={target.leagueId} data-prefilled={prefilled ? "yes" : "no"}>
      <b className="type-head block">
        {open && !mine.length && <i aria-hidden data-head-due className="mr-2 inline-block size-2 rounded-full bg-chyron-line align-[0.12em]" />}
        Rank who goes home · surest first
      </b>
      <p className="mt-1 flex items-center gap-2">
        <span className="type-small text-muted-foreground">{open ? (mine.length ? `${value.length} of ${faces.length} ranked` : "Filled in · not saved yet") : q.status === "behind" && q.catchUp ? `See Ep ${q.catchUp} first` : "Locked"}</span>
        {lock && <span className="type-small ml-auto whitespace-nowrap font-semibold text-muted-foreground">{lock}</span>}
      </p>
      <small data-ranking-pays className="type-small mt-1 block text-muted-foreground">
        {[0, 1, 2].filter((i) => top - i > 0).map((i) => `${ordinal(i + 1)} · ${(top - i) * pts} ${(top - i) * pts === 1 ? "point" : "points"}`).join(" · ")} … if they go home
      </small>
      {open && (
        <div className="mt-3">
          {prefilled && <small data-ranking-filled className="type-small mb-2 block text-muted-foreground">Filled in from the season so far · yours to change</small>}
          <Answer q={q} value={value} plain others={d.questions} onPlayer={onPlayer} onValue={(v) => setDraft(idsOf(v))} />
          <div className="mt-3 flex items-center gap-3">
            {value.length > 0 && (
              <button type="button" data-ranking-clear onClick={() => setDraft([])} className="nd-press min-h-11 flex-none px-1 text-detail font-semibold text-muted-foreground">
                Start blank
              </button>
            )}
            <Btn tone="must" className="flex-1" disabled={!value.length || same(value, mine)} data-ranking-save action={() => save(value)} busyLabel="Saving…">
              Save my ranking
            </Btn>
          </div>
        </div>
      )}
      {last}
    </div>
  );
}

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

/** A question's picker (lane 5, C4): the question, its payoff, then the faces (the cast's order, nothing under them, Stats a tap
 *  away). One person, one group or one choice saves on the tap and closes; anything with more to it (several names, a number) saves
 *  with its button. */
function PickerSheet({ q, value, others, onPlayer, onClose, onSave }: { q: QuestionView | null; value: unknown; others: QuestionView[]; onPlayer?: (id: string, name: string) => void; onClose: () => void; onSave: (v: unknown) => void }) {
  const [draft, setDraft] = useState<{ id: string; v: unknown } | null>(null);
  const v = q && draft?.id === q.id ? draft.v : value;
  const tapped = q ? oneTap(q) : false;
  const close = () => {
    setDraft(null);
    onClose();
  };
  return (
    <Sheet open={!!q} onOpenChange={(o) => !o && close()} title={q?.ask ?? ""} subtitle={q ? payoffWords(q) : undefined}>
      {q && (
        <div data-picker-sheet={q.id}>
          <Answer
            q={q}
            value={v}
            plain
            others={others}
            onPlayer={onPlayer}
            onValue={(nv) => {
              if (tapped) {
                onSave(nv);
                close();
              } else setDraft({ id: q.id, v: nv });
            }}
          />
          {!tapped && (
            <Btn tone="must" wide className="mt-4" disabled={same(v, value)} data-picker-save onClick={() => (onSave(isIn(v) ? v : null), close())}>
              Save
            </Btn>
          )}
        </div>
      )}
    </Sheet>
  );
}
