"use client";

// Your answers (lane 7, part 9; docs/design-round/l7-p9-page-shape.md): a question game's season for you, under its season grid on
// Standings (mid-season, "so far") and Final (once it's over). A row a question asked each episode, most points first: how often you
// were right, what it earned, a mark a night (each opening that night on the Answers tab), what its payoff rule did to you, and the
// couch's counts one tap down. An order question (the boot order) as slots against who really left when. Weekly Calls reads its
// calls; every other game of questions its answers read, a night at a time, the same queries the Answers tab steps through.
import { useState } from "react";
import { Check, ChevronDown, ChevronRight, X } from "lucide-react";
import { answerSeasonOf, orderSlotsOf, type AnswerRow, type Mark, type NightAnswer } from "@/lib/game/answer-season";
import { epName } from "@/lib/game/show-words";
import type { GameView } from "@/lib/game/game-view";
import { firstName, num, signed, type GlanceM } from "@/lib/game/glance";
import { useEpisodesCalls, useGameQuestions, useSheetsQuestions } from "../data";
import { useMe } from "../session";
import { Avatar } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import type { ShowData } from "../screens/show-space";
import { Face } from "./parts";

type Settle = { by?: string; take?: string } | null | undefined;

export function YourAnswers({ show, wg, gl, onNight }: { show: ShowData; wg: GameView; gl: GlanceM; /** Opens that episode on the Answers tab. */ onNight?: (episode: number) => void }) {
  const me = useMe();
  const seasonId = show.header?.seasonId ?? null;
  const from = Math.max(1, wg.from ?? 1);
  const eps = Array.from({ length: Math.max(0, gl.through - from + 1) }, (_, i) => from + i);
  const byCalls = gl.design.value === "calls";
  const bank = typeof wg.page.facts.bank === "number" ? wg.page.facts.bank : null;
  const answers = useSheetsQuestions(byCalls || !seasonId ? [] : eps.map((n) => ({ seasonId, leagueId: wg.leagueId, episode: n })));
  const calls = useEpisodesCalls(seasonId, show.couch?.id ?? null, byCalls ? eps : [], byCalls);
  const once = useGameQuestions(seasonId, wg.leagueId, null, !byCalls);
  const ep = (n: number) => epName(show.words, n, "short");
  if (!gl.you) return null;
  const reads = byCalls ? calls : answers;
  if (reads.some((r) => r.isPending) || (!byCalls && once.isPending))
    return (
      <section data-your-answers="loading" className="rounded-[4px] bg-card p-3.5">
        <h3 className="type-head">{byCalls ? "Your calls" : bank != null ? "Your bets" : "Your answers"}</h3>
        <div aria-busy className="mt-3 h-[120px] rounded-[3px] bg-secondary/60" />
      </section>
    );
  const nights: NightAnswer[] = [];
  if (byCalls)
    calls.forEach((r, i) => {
      const d = r.data;
      if (!d?.verdicts) return;
      for (const q of d.questions) {
        const v = d.verdicts[q.key];
        const rightOf = (a: string | undefined) => (!a || !v || v.state === "waiting" || v.state === "off" ? null : v.right.includes(a));
        const mine = d.mine[q.key];
        nights.push({
          episode: eps[i],
          id: q.key === "out" ? "out" : "moment",
          ask: q.key === "out" ? q.lead : "The moment call",
          mine: !!mine,
          right: rightOf(mine),
          off: v?.state === "off",
          earned: rightOf(mine) ? 1 : 0,
          people: d.people.filter((p) => p.calls[q.key]).map((p) => ({ id: p.userId, name: p.name, you: p.userId === me.id, right: rightOf(p.calls[q.key]), earned: rightOf(p.calls[q.key]) ? 1 : 0 })),
        });
      }
    });
  else
    answers.forEach((r, i) => {
      for (const q of r.data?.questions ?? []) {
        if (q.asked === "once" || q.episode !== eps[i] || !q.verdict) continue;
        const you = q.people.find((p) => p.you);
        const off = q.verdict.state === "off";
        const s = q.settle as Settle;
        nights.push({
          episode: eps[i],
          id: q.id,
          ask: q.ask,
          mine: !!you,
          right: off ? null : (you?.right ?? null),
          off,
          earned: you?.earned ?? 0,
          people: q.people.map((p) => ({ id: p.userId ?? p.playerId, name: p.name, you: p.you, right: off ? null : p.right, earned: p.earned })),
          share: q.share,
          rollover: q.rollover,
          majority: s?.by === "players" && s?.take === "majority",
        });
      }
    });
  // A bank's bonus bets: what they covered of losing stakes through your last night (the last read's own count, as the grid's).
  const lastBank = byCalls ? null : [...answers].reverse().find((r) => r.data?.bank)?.data?.bank;
  const covered = Math.round((lastBank?.nights ?? []).filter((n) => n.episode <= gl.through).reduce((t, n) => t + n.covered, 0));
  const season = answerSeasonOf(nights, { from, through: gl.through, unit: byCalls ? "calls" : bank != null ? "bets" : "points", start: bank, now: gl.you.value, ep, so: !wg.over });
  // The boot order (an order question asked once): its slots against who's left so far, as you've seen it.
  const order = byCalls ? null : (once.data?.questions ?? []).find((q) => q.asked === "once" && q.answer === "order");
  const calls1 = order ? ([] as unknown[]).concat(order.mine ?? []).filter((x): x is string => typeof x === "string") : [];
  const slots = order && calls1.length ? orderSlotsOf(calls1, wg.cast) : null;
  const orderPts = order?.people.find((p) => p.you)?.earned ?? 0;
  if (!nights.length && !slots) return null;
  const title = byCalls ? "Your calls" : bank != null ? "Your bets" : "Your answers";
  return (
    <section data-your-answers className="rounded-[4px] bg-card p-3.5">
      {season.rows.length > 0 && (
        <>
          <h3 className="type-head">{title}</h3>
          {/* The verdict leads as the card's number (the check: set as a row, it weighed the same as every question). */}
          <p data-your-answers-sum aria-label={season.summary} className="mt-1.5 flex items-baseline gap-2">
            <span className="type-num text-num-lead">{season.lead}</span>
            <span className="text-detail text-muted-foreground">{season.sub}</span>
          </p>
          <div className="mt-2">
            {season.rows
              .filter((r) => !r.never)
              .map((r) => (
                <AnswerRowView key={r.id} r={r} bank={bank != null} calls={byCalls} ep={ep} onNight={onNight} />
              ))}
            {/* Bonus bets cover part of a losing stake: their own line, so the rows add up to the bank (the check: 120 unaccounted). */}
            {covered > 0 && (
              <p data-answer-covered className="flex items-baseline justify-between gap-2.5 border-t border-border pt-3 pb-1">
                <span className="type-row">Bonus bets covered</span>
                <span className="type-num text-num-row">{signed(covered)}</span>
              </p>
            )}
            {/* A question that never came up is a line at the foot, never a strip of nothing (the check). */}
            {season.rows
              .filter((r) => r.never)
              .map((r) => (
                <p key={r.id} data-answer-never={r.id} className="border-t border-border pt-3 text-detail text-muted-foreground">
                  <b className="font-semibold text-foreground">{r.ask}</b> · {wg.over ? "never came up" : "hasn't come up yet"}
                </p>
              ))}
          </div>
        </>
      )}
      {slots && order && (
        <div data-order-slots className={season.rows.length ? "mt-3 border-t border-border pt-3" : ""}>
          {season.rows.length ? (
            <p className="type-label text-muted-foreground">{order.ask.replace(/\?$/, "")}</p>
          ) : (
            <h3 className="type-head">{order.ask.replace(/\?$/, "")}</h3>
          )}
          <p className="mt-1 text-detail text-muted-foreground">
            {slots.of ? `${slots.right} of ${slots.of} in place${orderPts ? ` · ${signed(orderPts)}` : ""}${wg.over ? "" : ` so far · ${slots.slots.length - slots.of} still to come`}` : "Nobody's gone yet"}
          </p>
          {/* The key, once (the cold read: whose face is whose wasn't said). */}
          <p className="mt-0.5 text-detail text-muted-foreground">Who went, your call small where it differs{wg.over ? "" : " · faded: your calls still to come"}</p>
          {/* Six a row: the first name under each whole ("Sharonda" fits at 55px). */}
          <div className="mt-3 grid grid-cols-6 gap-x-1 gap-y-3">
            {slots.slots.map((s) => {
              const t = s.truth ? wg.cast.find((c) => c.id === s.truth) : null;
              const c = s.call ? wg.cast.find((x) => x.id === s.call) : null;
              // Two out on one night count either way round, so a right slot can wear someone you didn't name: "same night" says so.
              const same = s.ok === true && !!t && !!c && s.call !== s.truth;
              const label = `${ord1(s.place)} out · ${t ? `${t.name}` : "still to come"} · you said ${c?.name ?? "nobody"}${s.ok === true ? (same ? " · right, the same night" : " · right") : s.ok === false ? " · wrong" : ""}`;
              return (
                <div key={s.place} data-slot={s.place} role="img" aria-label={label} title={label} className="flex min-w-0 flex-col items-center gap-1">
                  <span className="type-caption text-muted-foreground">{s.place}</span>
                  <span className="relative">
                    {t ? <Face src={t.photo} name={firstName(t.name)} className="size-[34px] rounded-[3px]" /> : c ? <Face src={c.photo} name={firstName(c.name)} className="size-[34px] rounded-[3px] opacity-50" /> : <span className="grid size-[34px] rounded-[3px] shadow-[inset_0_0_0_1px_var(--edge)]" />}
                    {t && c && s.call !== s.truth && <Face src={c.photo} name={firstName(c.name)} className="absolute -bottom-1 -left-1.5 size-5 rounded-[3px] ring-2 ring-card" />}
                    {s.ok !== null && (
                      <i aria-hidden className={`absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full ${s.ok ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>
                        {s.ok ? <Check className="size-3" strokeWidth={3.5} /> : <X className="size-3" strokeWidth={3.5} />}
                      </i>
                    )}
                  </span>
                  <span className={`max-w-full text-center text-badge ${t ? "text-foreground" : "text-muted-foreground"}`}>
                    <FitName px={11}>{firstName((t ?? c)?.name ?? "")}</FitName>
                  </span>
                  {same && <span className="-mt-1 text-badge text-muted-foreground">same night</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

const ord1 = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

function AnswerRowView({ r, bank, calls, ep, onNight }: { r: AnswerRow; bank: boolean; calls: boolean; ep: (n: number) => string; onNight?: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const count = r.of ? (bank ? `won ${r.right} of ${r.of}` : `${r.right} of ${r.of} right`) : "Not answered";
  return (
    <div data-answer-row={r.id} className="border-t border-border py-3 first:border-t-0 first:pt-1 last:pb-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="nd-press flex w-full items-start gap-2.5 text-left">
        <span className="min-w-0 grow">
          <b className="type-row block">{r.ask}</b>
          <small className="block text-detail text-muted-foreground">{count}</small>
        </span>
        {!calls && <span className="type-num text-num-row flex-none pt-0.5">{bank ? signed(Math.round(r.points)) : num(r.points)}</span>}
        <ChevronDown aria-hidden className={`mt-0.5 size-4 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {/* A cell a night: filled where you were right (the texture reads at a squint), the glyph names it (R2: never colour alone).
          Marks, not buttons (the check: 20px targets, 13 to a row): the row opens, and the nights are one link inside it. A line holds
          thirteen; each line's first and last are numbered. */}
      {Array.from({ length: Math.ceil(r.cells.length / 13) }, (_, li) => r.cells.slice(li * 13, li * 13 + 13)).map((line, li) => (
        <div key={li} className="mt-2 flex gap-[3px]">
          {line.map((c, i) => (
            <span key={c.episode} data-mark={c.mark} role="img" aria-label={`${ep(c.episode)} · ${MARK_WORDS[c.mark]}${c.earned ? ` · ${signed(c.earned)}` : ""}`} className="flex flex-col items-center gap-0.5">
              <MarkCell mark={c.mark} />
              <span className={`h-3 text-badge leading-3 text-muted-foreground ${i === 0 || i === line.length - 1 ? "" : "invisible"}`}>{c.episode}</span>
            </span>
          ))}
        </div>
      ))}
      {r.payoff && <p className="mt-1 text-detail text-muted-foreground">{r.payoff}</p>}
      {open && r.hardest && <p className="mt-2 text-detail text-muted-foreground">The couch&apos;s hardest question</p>}
      {open && (
        <ul data-answer-couch className="mt-2 grid gap-1.5">
          {r.couch.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <Avatar id={c.id} name={c.name} size={18} />
              <span className={`grow text-detail ${c.you ? "font-bold" : "font-semibold"}`}>{c.you ? "You" : firstName(c.name)}</span>
              <span className="type-num text-num-row">
                {c.right} <span className="text-detail font-normal not-italic text-muted-foreground">of {c.of}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && onNight && (
        <button type="button" onClick={() => onNight(r.cells.at(-1)?.episode ?? 1)} className="nd-press mt-1 flex min-h-11 items-center gap-1 text-detail font-semibold text-foreground">
          Each night on {calls ? "Calls" : bank ? "Bets" : "Answers"} <ChevronRight aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}

const MARK_WORDS: Record<Mark, string> = { right: "right", wrong: "wrong", none: "no answer", off: "it didn't happen", waiting: "still to settle" };

function MarkCell({ mark }: { mark: Mark }) {
  if (mark === "right")
    return (
      <span className="grid size-5 place-items-center rounded-[3px] bg-good text-good-foreground">
        <Check className="size-3.5" strokeWidth={3.5} />
      </span>
    );
  if (mark === "wrong")
    return (
      <span className="grid size-5 place-items-center rounded-[3px] bg-quiet-tag text-quiet-tag-foreground">
        <X className="size-3.5" strokeWidth={3.5} />
      </span>
    );
  return (
    <span className="grid size-5 place-items-center rounded-[3px] shadow-[inset_0_0_0_1px_var(--edge)]">
      {mark === "off" && <i className="size-2 rounded-full shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]" />}
      {mark === "waiting" && <i className="size-1.5 rounded-full bg-muted-foreground" />}
    </span>
  );
}
