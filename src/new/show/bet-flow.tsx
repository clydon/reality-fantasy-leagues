"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { amounts } from "@/lib/game/bet-amounts";
import { ticketWins, timesOf } from "@/lib/game/bet-times";
import { called as first } from "@/lib/game/cast-name.js";
import { answersApi, useAfterAnswers, type GameQuestions, type QuestionFace, type QuestionView } from "../data";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { FitLine } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { Face } from "./parts";
import { Answer } from "./answer-controls";
import { answerWords, askDoes, betWin, epOf, idsOf, n0, same, shareOf, stakeIn, stakesNow, winsWords, withRoom, type SheetTarget } from "./questions";
import { lockTime } from "../clock";

// Placing bets, one at a time (docs/design-round/place-a-bet-spec.md; BACKLOG 705). A betting pool's sheet was two and a half screens: every
// question at once, each amount a screen under its faces, a ticket box already ticked. Now one question is open: how much, who, and one
// button that says what it does. Placed, it's a line on top and the next one opens; any can be skipped, changed or taken back until they
// close. Nothing's chosen for you but an amount to start from, and nothing's bet until the button. A show's pool and a sport's alike, in
// the moves sheet and on the game's page (questions.tsx QuestionsBody hands its open bets here).

type Draft = { answer: unknown; stake: number | null };

export function BetFlow({ target, d, onDone, place, onPlayer }: { target: SheetTarget; d: GameQuestions; onDone: () => void; place: "sheet" | "page"; onPlayer?: (id: string, name: string) => void }) {
  const after = useAfterAnswers();
  const b = d.bank!;
  const cast = new Map<string, QuestionFace>([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const [over, setOver] = useState<Record<string, unknown>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  const [asked, setAsked] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  // A split (the user, 2026-12-12: "Can't decide? Pick two."): a second pick joins the first, the amount shared between them.
  const [two, setTwo] = useState(false);
  const [bankOn, setBankOn] = useState(() => !b.bonus || b.fromBank > 0);
  const [ticketing, setTicketing] = useState(false);
  const valueOf = (q: QuestionView) => (q.id in over ? over[q.id] : q.mine);
  const picked = Object.fromEntries(d.questions.map((q) => [q.id, valueOf(q)]));
  const open = d.questions.filter((q) => q.status === "open");
  const steps = open.filter((q) => q.answer !== "ticket");
  const wagered = (q: QuestionView) => q.wager !== null;
  const isPlaced = (q: QuestionView) => (wagered(q) ? stakeIn(valueOf(q)) > 0 : valueOf(q) != null && valueOf(q) !== "");
  const placed = steps.filter(isPlaced);
  const used = b.bonus ? Math.min(b.bonus.each, shareOf(stakesNow(d, picked), b.bonus.one)) : 0;
  const bonusLeft = b.bonus ? Math.max(0, b.bonus.each - used) : 0;
  // Nothing left to bet with, the bonus bets used or the whole bank in: what's not bet on is listed, never asked with no amount to give it.
  const roomFor = (q: QuestionView) => Math.floor((withRoom(q, d.questions, { ...picked, [q.id]: null }, d, bankOn).stakeMost ?? 0) / 5) * 5;
  const unbet = steps.filter((q) => wagered(q) && !isPlaced(q));
  const spent = unbet.length > 0 && unbet.every((q) => roomFor(q) < 5);
  const allIn = spent && placed.some(wagered) && (!b.bonus || bankOn || b.room <= 0);
  const cur = steps.find((q) => q.id === asked) ?? steps.find((q) => !isPlaced(q) && !skipped.includes(q.id) && !(spent && wagered(q))) ?? null;
  const left = steps.filter((q) => !isPlaced(q) && q.id !== cur?.id);
  const fromBank = Math.max(0, stakesNow(d, picked).reduce((n, x) => n + x, 0) - used);
  const closes = open.map((q) => q.closesAt).filter((x): x is string => !!x).sort()[0] ?? null;
  const until = closes ? lockTime(Date.parse(closes)) : d.untilWatching ? "you start watching" : "they close";
  const waits = d.questions.filter((q) => q.status === "behind" && q.stakeRoom != null && q.catchUp != null);

  const save = async (q: QuestionView, v: unknown): Promise<boolean> => {
    const was = valueOf(q);
    setOver((x) => ({ ...x, [q.id]: v }));
    try {
      after(await answersApi.answer(target.seasonId, target.leagueId, d.episode, { [q.id]: v ?? null }), target.seasonId, target.episode);
      setOver((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== q.id)));
      return true;
    } catch (e) {
      setOver((x) => ({ ...x, [q.id]: was }));
      const why = (e as Error).message || "";
      toast.quiet(/locked|started|more than|bank/i.test(why) ? why : "That didn't go through. Try again.");
      return false;
    }
  };
  const forget = (id: string) => setDrafts((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== id)));
  const go = (id: string | null) => {
    setAsked(id);
    setChanging(false);
    setTwo(false);
  };

  // ---- the open one ----
  const most = cur ? roomFor(cur) : 0;
  // Asked for with nothing to put on it: it says where it all went, and nothing here waits on an amount.
  const none = !!cur && wagered(cur) && most <= 0;
  const saved = cur ? (valueOf(cur) as { answer?: unknown; stake?: number } | unknown) : null;
  const savedAnswer = cur ? (wagered(cur) ? ((saved as { answer?: unknown } | null)?.answer ?? null) : saved) : null;
  const draft: Draft = (cur && drafts[cur.id]) || { answer: savedAnswer ?? null, stake: null };
  const mineBonus = b.bonus ? Math.min(b.bonus.one ?? Infinity, bonusLeft + stakeIn(saved)) : 0;
  const ids = idsOf(draft.answer);
  const sp = cur?.split && ids.length > 1 ? cur.split : null;
  // A split's amounts go in steps both picks can share, at least its least on each.
  const fits = (n: number) => (sp ? Math.min(Math.max(sp.least * ids.length, Math.floor(n / (sp.step * ids.length)) * sp.step * ids.length), most) : n);
  const options = [...new Set(amounts(most).map(fits))];
  // Somewhere to start from: what you'd saved, else 50 or what's free (all of it on the first question left nothing for the rest).
  const start = stakeIn(saved) || Math.min(50, mineBonus ? Math.floor(mineBonus / 5) * 5 : most, most);
  const stake = fits(Math.min(draft.stake ?? start, most));
  const set = (next: Partial<Draft>) => cur && setDrafts((x) => ({ ...x, [cur.id]: { ...draft, ...next } }));
  const chosen = draft.answer != null && draft.answer !== "" && !(Array.isArray(draft.answer) && !draft.answer.length);
  const faces = cur && (cur.answer === "person" || cur.answer === "group");
  const folded = faces && chosen && !changing && ids.length >= (two ? 2 : (cur.pick ?? 1));
  const value = cur && chosen ? (wagered(cur) ? (stake > 0 ? { answer: draft.answer, stake } : null) : draft.answer) : null;
  const few = cur && !faces ? choicesOf(cur) : null;
  const number = steps.findIndex((q) => q.id === cur?.id) + 1;
  const placeIt = async () => {
    if (!cur || !value) return;
    if (await save(cur, value)) {
      forget(cur.id);
      go(null);
    }
  };

  const removing = useAction();
  const takeOff = async (q: QuestionView) => {
    if (!(await save(q, null))) return;
    forget(q.id);
    setSkipped((x) => [...new Set([...x, q.id])]);
    go(null);
  };

  const ticketQ = open.find((q) => q.answer === "ticket" && q.ticket) ?? null;
  const ticketV = ticketQ ? valueOf(ticketQ) : null;
  const ticketOn = ticketQ && stakeIn(ticketV) > 0 ? (ticketV as { legs: string[]; stake: number }) : null;
  const legs = ticketQ ? placed.filter((q) => ticketQ.ticket!.of.includes(q.id)) : [];
  const wins = (on: QuestionView[]) => (ticketQ ? (ticketWins(ticketQ.ticket!, on.map((q) => ({ q, answer: betOn(q, valueOf(q)) }))) ?? 0) : 0);

  return (
    <div data-bets={target.leagueId} data-sheet={target.leagueId} data-sheet-episode={d.episode ?? ""} data-sheet-status="open" data-bank-bar data-bonus-left={bonusLeft} data-from-bank={fromBank} data-bank-balance={b.balance}>
      {/* What there is to bet, one figure, and until when. */}
      <div className="flex items-end justify-between gap-3">
        <p data-bets-left className="min-w-0">
          <b className="type-num text-headline-card leading-[.9]">{n0(b.bonus ? bonusLeft : Math.max(0, b.left - stakesNow(d, picked).reduce((n, x) => n + x, 0) + open.reduce((n, q) => n + stakeIn(q.mine), 0)))}</b>
          <span className="ml-2 text-body text-muted-foreground">{b.bonus ? "free to bet" : "left to bet"}</span>
        </p>
        {b.bonus && <span className="type-num flex-none pb-0.5 text-num-row text-muted-foreground">Bank {n0(b.balance)}</span>}
      </div>
      <p data-bank-risk className="mt-1.5 text-body-small text-muted-foreground">{b.bonus ? [bonusLeft ? `Use them before ${until}, or they're gone` : `All placed · change them until ${until}`, stakesNow(d, picked).some((x) => x > 0) ? (fromBank ? `${n0(fromBank)} of your bank at risk` : "nothing of your bank at risk") : null].filter(Boolean).join(" · ") : `Bets close ${/^you|^they/.test(until) ? `when ${until}` : until}`}</p>
      {waits.length > 0 && (
        <p data-bank-waits className="mt-1 text-detail text-muted-foreground">
          {waits.length === 1 ? "One more bet opens" : `${waits.length} more bets open`} once you&rsquo;ve seen {epOf(d, waits[0].catchUp!)}
        </p>
      )}

      {placed.length > 0 && (
        <ul data-bets-placed={placed.length} className="mt-4 border-t border-border">
          {placed.filter((q) => q.id !== cur?.id).map((q) => (
            <li key={q.id} data-bet-placed={q.id} className="flex min-h-14 items-center gap-3 border-b border-border py-2">
              <Check aria-hidden className="chip-land size-5 flex-none stroke-[3] text-good" />
              <span className="min-w-0 flex-1">
                <b className="block text-row font-semibold leading-snug">{placedWords(q, valueOf(q), cast).said}</b>
                <small className="block text-detail tabular-nums text-muted-foreground">{[placedWords(q, valueOf(q), cast).of, wagered(q) ? `${n0(stakeIn(valueOf(q)))} to win ${n0(betWin(q, valueOf(q)))}` : null].filter(Boolean).join(" · ")}</small>
              </span>
              <button type="button" data-bet-change={q.id} onClick={() => go(q.id)} className="nd-press min-h-11 flex-none px-1 text-body-small font-semibold underline underline-offset-[3px]">
                Change
              </button>
            </li>
          ))}
          {ticketOn && ticketQ && (
            <li data-bet-placed="ticket" className="flex min-h-14 items-center gap-3 border-b border-border py-2">
              <Check aria-hidden className="chip-land size-5 flex-none stroke-[3] text-good" />
              <span className="min-w-0 flex-1">
                <b className="block text-row font-semibold leading-snug">{ticketOn.legs.length === 2 ? "Both" : `All ${ticketOn.legs.length}`} come true</b>
                <small className="block text-detail tabular-nums text-muted-foreground">{`An extra bet · ${n0(ticketOn.stake)} to win ${n0(Math.round(ticketOn.stake * wins(steps.filter((q) => ticketOn.legs.includes(q.id)))))}`}</small>
              </span>
              <button type="button" data-bet-remove="ticket" disabled={removing.state !== "idle"} onClick={() => void removing.run(() => save(ticketQ, null))} className="nd-press min-h-11 flex-none px-1 text-body-small font-semibold underline underline-offset-[3px]">
                Take off
              </button>
            </li>
          )}
        </ul>
      )}

      {cur ? (
        <section key={cur.id} data-bet-ask={cur.id} aria-label={cur.ask} className="mt-5 motion-safe:animate-[nd-fade-in_200ms_ease-out_both]">
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              {steps.length > 1 && <small className="block text-detail text-muted-foreground">{`${number} of ${steps.length}`}</small>}
              <b className="type-caption mt-0.5 block text-num-lead leading-[1.02]">{cur.ask}</b>
            </span>
            {isPlaced(cur) ? (
              <button type="button" data-bet-keep onClick={() => (forget(cur.id), go(null))} className="nd-press -mr-1 min-h-11 flex-none px-1 text-body-small font-semibold text-muted-foreground">
                Keep it
              </button>
            ) : steps.length > 1 ? (
              <button type="button" data-bet-skip onClick={() => (setSkipped((x) => [...new Set([...x, cur.id])]), go(null))} className="nd-press -mr-1 min-h-11 flex-none px-1 text-body-small font-semibold text-muted-foreground">
                Skip
              </button>
            ) : null}
          </div>
          {wagered(cur) && (
            <>
              <p className="mt-0.5 text-body-small text-muted-foreground">{cur.oddsOf ? "The less likely one wins more" : `Right ${winsWords(cur)}`}</p>
              {most > 0 ? (
                <div className={`mt-3 flex ${options.length > 4 ? "flex-col gap-2" : "items-center gap-3"}`}>
                  <span className="flex-none text-body-small font-semibold">How much?</span>
                  <span role="radiogroup" aria-label="How much?" className={`flex min-w-0 overflow-hidden rounded-[3px] bg-secondary ${options.length > 4 ? "" : "flex-1"}`}>
                    {options.map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={stake === n} data-stake={n} onClick={() => set({ stake: n })} className={`nd-press type-num h-11 min-w-0 flex-auto text-num-row ${stake === n ? "chosen text-foreground" : "text-muted-foreground"}`}>
                        {n === most && options.length > 1 && n > 100 ? `All ${n0(n)}` : n0(n)}
                      </button>
                    ))}
                  </span>
                </div>
              ) : (
                <p data-stake-none className="mt-3 text-body-small text-muted-foreground">It&rsquo;s all on your other bets. Change one above to bet here.</p>
              )}
              {!bankOn && b.room > 0 && (
                <button type="button" data-bank-add="off" onClick={() => setBankOn(true)} className="nd-press min-h-11 text-left text-detail text-muted-foreground">
                  Want more on it? <span className="font-semibold text-foreground underline underline-offset-[3px]">Bet from your bank</span>
                </button>
              )}
            </>
          )}
          {!none && <div className="mt-3">
            {folded ? (
              <div data-bet-picked={ids.join(",")} className="flex items-center gap-3 rounded-[4px] bg-secondary p-2.5 shadow-[inset_0_3px_0_var(--foreground)]">
                <span className="flex flex-none">
                  {ids.slice(0, 3).map((id, i) => {
                    const f = (cur.faces ?? []).find((x) => x.id === id) ?? cast.get(id);
                    return <Face key={id} src={f?.photo ?? null} name={f?.name} className={`size-14 rounded-[3px] text-body ${i ? "-ml-3 ring-2 ring-secondary" : ""}`} />;
                  })}
                </span>
                <b className="min-w-0 flex-1 text-body leading-snug">{ids.map((id) => answerWords({ ...cur, wager: null }, id, cast) || first(cast.get(id)?.name ?? "")).join(" or ")}</b>
                <button type="button" data-answer-change onClick={() => setChanging(true)} className="nd-press min-h-11 flex-none px-1 text-body-small font-semibold underline underline-offset-[3px]">
                  Change
                </button>
              </div>
            ) : few ? (
              <div role="group" aria-label={cur.ask} className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${few.length === 4 ? 2 : few.length}, minmax(0,1fr))` }}>
                {few.map((o) => {
                  const on = draft.answer === o.value;
                  return (
                    <button key={o.value} type="button" data-answer-option={o.value} aria-pressed={on} onClick={() => set({ answer: on ? null : o.value })} className={`nd-press flex min-h-[64px] min-w-0 items-center justify-center gap-2 px-2 ${on ? "bg-secondary shadow-[inset_0_3px_0_var(--foreground)]" : "bg-card outline-1 -outline-offset-1 outline-edge/70"}`}>
                      {/* A dot, never a tick: ticked is placed (the cold read: Under looked done before the button). */}
                      <span aria-hidden className={`grid size-[18px] flex-none place-items-center rounded-full border-2 ${on ? "border-foreground" : "border-edge"}`}>{on && <i className="chip-land size-2 rounded-full bg-foreground" />}</span>
                      <span className="type-caption min-w-0 text-num leading-none">
                        <FitLine two sizes={[22, 20, 18, 16, 14]}>{o.label}</FitLine>
                        {cur.oddsOf && stake > 0 && <small data-option-wins className="mt-1 block text-detail normal-case tabular-nums text-muted-foreground">wins {n0(Math.round(stake * (timesOf(cur, o.value) - 1)))}</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <Answer
                q={{ ...cur, wager: null, bonusBets: false, pick: cur.split && (two || ids.length > 1) ? cur.split.most : cur.pick }}
                value={draft.answer}
                plain
                others={d.questions}
                onPlayer={onPlayer}
                onValue={(a) => {
                  // One left of a split is a bet on one again; none, nothing.
                  const l = Array.isArray(a) && cur.split ? idsOf(a) : null;
                  set({ answer: l ? (l.length > 1 ? l : (l[0] ?? null)) : a });
                  if (!l || l.length > 1) setChanging(false);
                }}
              />
            )}
            {folded && cur.split && ids.length === 1 && (
              <button type="button" data-answer-split onClick={() => setTwo(true)} className="nd-press mt-1 min-h-11 text-left text-detail text-muted-foreground">
                Can&rsquo;t decide? <span className="font-semibold text-foreground underline underline-offset-[3px]">Pick two</span>
              </button>
            )}
            {two && ids.length < 2 && <p data-answer-split-hint className="mt-2 text-detail text-muted-foreground">Pick a second. Half your bet goes on each, so either one wins.</p>}
          </div>}
          {!none && <Btn tone="must" wide className="mt-4" disabled={!value || same(value, valueOf(cur))} data-bet-place action={placeIt} busyLabel="Placing…">
            {!chosen ? (faces ? "Pick someone first" : "Pick one first") : wagered(cur) ? (value ? `Place this bet: ${n0(stake)} to win ${n0(betWin(cur, value))}` : "Pick an amount") : "Save my answer"}
          </Btn>}
          {isPlaced(cur) && (
            <button type="button" data-bet-remove={cur.id} disabled={removing.state !== "idle"} onClick={() => void removing.run(() => takeOff(cur))} className="nd-press mt-1 min-h-11 w-full text-center text-body-small font-semibold text-muted-foreground">
              Take this bet off
            </button>
          )}
        </section>
      ) : null}

      {cur === null && allIn && <p data-all-in className="type-caption mt-5 text-num-lead leading-[1.02]">You&rsquo;re all in</p>}

      {/* The ones left out, a tap from being bet on. */}
      {left.length > 0 && (cur === null || skipped.length > 0 || spent) && (
        <ul data-bets-left-out className={cur ? "mt-5 border-t border-border" : ""}>
          {left.filter((q) => skipped.includes(q.id) || cur === null || (spent && wagered(q))).map((q) => (
            <li key={q.id} className="border-b border-border">
              <button type="button" data-offer={q.id} onClick={() => (setSkipped((x) => x.filter((y) => y !== q.id)), go(q.id))} className="nd-press flex min-h-14 w-full items-center gap-3 py-2 text-left">
                <span className="min-w-0 flex-1 text-row">{q.ask}</span>
                <span className="flex-none text-body-small font-semibold underline underline-offset-[3px]">{wagered(q) ? "Bet" : "Answer"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Two or more placed: they can ride together. Offered, nothing ticked. */}
      {cur === null && ticketQ && !ticketOn && legs.length >= ticketQ.ticket!.min && (
        ticketing ? (
          <Ticket q={ticketQ} legs={legs} d={d} picked={picked} cast={cast} onSave={async (v) => (await save(ticketQ, v)) && setTicketing(false)} onClose={() => setTicketing(false)} />
        ) : (
          <button type="button" data-ticket-make onClick={() => setTicketing(true)} className="nd-press mt-4 flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 py-2 text-left">
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">One extra bet: {ticketQ.ticket!.min === 2 ? "two of yours both come true" : `${ticketQ.ticket!.min} of yours all come true`}</b>
              <small className="block text-detail text-muted-foreground">{`25 would win ${n0(Math.round(25 * wins(legs.slice(0, ticketQ.ticket!.min))))}${ticketQ.ticket!.likely && legs.length > ticketQ.ticket!.min ? " or so" : ""}. One wrong and it's gone`}</small>
            </span>
          </button>
        )
      )}
      {place === "sheet" && (cur === null || none) && (
        <Btn tone="must" wide className="mt-5" onClick={onDone} data-sheet-save>
          Done
        </Btn>
      )}
    </div>
  );
}

/** What you bet on, as said on its line: "Claudia is banished"; an answer that isn't a person's, itself, and what it answers under it
 *  ("Under 42.5", "Total points"). */
function placedWords(q: QuestionView, v: unknown, cast: Map<string, QuestionFace>): { said: string; of: string | null } {
  const a = q.wager !== null ? (v as { answer?: unknown } | null)?.answer : v;
  // An athlete by surname and number, a show's cast as the couch calls them (answerWords); two of a split are either, never both.
  const does = askDoes(q);
  if (does) return { said: `${idsOf(a).map((id) => answerWords({ ...q, wager: null }, id, cast)).join(" or ")} ${does}`, of: null };
  return { said: answerWords({ ...q, wager: null }, a, cast), of: q.ask.replace(/:.*$/, "").replace(/\?$/, "") };
}

/** What a bet's on: its answer, without what's staked. */
const betOn = (q: QuestionView, v: unknown): unknown => (q.wager !== null ? ((v as { answer?: unknown } | null)?.answer ?? null) : v);

/** A question answered by one of a few words, or null. */
function choicesOf(q: QuestionView): { value: string; label: string }[] | null {
  if (q.answer === "yesNo") return [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
  if (q.answer === "overUnder") return ["over", "under"].map((v) => ({ value: v, label: `${v === "over" ? "Over" : "Under"} ${q.line ?? ""}`.trim() }));
  if (q.answer === "side" && q.faces?.length === 2) return q.faces.map((f) => ({ value: f.id, label: f.name }));
  if (q.answer === "choice" && q.options && q.options.length >= 2 && q.options.length <= 4) return q.options.map((o) => ({ value: o, label: o }));
  return null;
}

/** A ticket off the bets you've placed: tick the ones to ride together, an amount, one button. Nothing's ticked for you. */
function Ticket({ q, legs, d, picked, cast, onSave, onClose }: { q: QuestionView; legs: QuestionView[]; d: GameQuestions; picked: Record<string, unknown>; cast: Map<string, QuestionFace>; onSave: (v: unknown) => Promise<unknown>; onClose: () => void }) {
  const t = q.ticket!;
  const [on, setOn] = useState<string[]>([]);
  const most = Math.floor((withRoom(q, d.questions, { ...picked, [q.id]: null }, d, true).stakeMost ?? 0) / 5) * 5;
  const options = amounts(most);
  const [stake, setStake] = useState(Math.min(25, most));
  const wins = (ids: string[]) => ticketWins(t, legs.filter((x) => ids.includes(x.id)).map((x) => ({ q: x, answer: betOn(x, picked[x.id]) }))) ?? 0;
  const pays = wins(on);
  const shown = Math.round(stake * (pays || wins(legs.slice(0, t.min).map((x) => x.id))));
  return (
    <section data-ticket-sheet className="mt-4 rounded-[4px] bg-card p-3.5">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <b className="type-head block">One extra bet: they all come true</b>
          <small className="mt-0.5 block text-detail text-muted-foreground">{`Your bets above stay as they are. ${n0(stake)} on this ${!pays && t.likely ? "could win" : "wins"} ${n0(shown)}; one wrong and the ${n0(stake)} is gone.`}</small>
        </span>
        <button type="button" onClick={onClose} className="nd-press -mr-1 -mt-2 min-h-11 px-1 text-body-small font-semibold text-muted-foreground">
          Never mind
        </button>
      </div>
      {legs.map((x) => {
        const yes = on.includes(x.id);
        return (
          <button key={x.id} type="button" role="checkbox" aria-checked={yes} data-answer-leg={x.id} onClick={() => setOn(yes ? on.filter((i) => i !== x.id) : on.length >= t.max ? on : [...on, x.id])} className="nd-press flex min-h-12 w-full items-center gap-3 border-b border-border text-left last:border-b-0">
            <span aria-hidden className={`grid size-6 flex-none place-items-center rounded-[3px] ${yes ? "chip-land bg-foreground text-background" : "outline-2 -outline-offset-2 outline-edge"}`}>{yes && <Check className="size-4 stroke-[3.5]" />}</span>
            <span className="min-w-0 flex-1 text-row leading-snug">{[placedWords(x, picked[x.id], cast).said, placedWords(x, picked[x.id], cast).of].filter(Boolean).join(" · ")}</span>
          </button>
        );
      })}
      <div className={`mt-3 flex ${options.length > 4 ? "flex-col gap-2" : "items-center gap-3"}`}>
        <span className="flex-none text-body-small font-semibold">How much?</span>
        <span role="radiogroup" aria-label="How much?" className={`flex min-w-0 overflow-hidden rounded-[3px] bg-secondary ${options.length > 4 ? "" : "flex-1"}`}>
          {options.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stake === n} data-stake={n} onClick={() => setStake(n)} className={`nd-press type-num h-11 min-w-0 flex-1 text-num-row ${stake === n ? "chosen text-foreground" : "text-muted-foreground"}`}>
              {n0(n)}
            </button>
          ))}
        </span>
      </div>
      <Btn tone="must" wide className="mt-3.5" disabled={!pays || !stake} data-ticket-place action={() => onSave({ legs: on, stake })} busyLabel="Placing…">
        {pays ? `Place this bet: ${n0(stake)} to win ${n0(Math.round(stake * pays))}` : `Tick ${t.min === t.max ? t.min : `${t.min} or more`} of them`}
      </Btn>
    </section>
  );
}
