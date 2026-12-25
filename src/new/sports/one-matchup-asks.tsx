"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { answersApi, useAfterAnswers, type GameQuestions, type GameView, type MatchupGame, type QuestionFace, type QuestionView } from "../data";
import { answerWords, stakeIn } from "../show/questions";
import { Avatar } from "../ui/bars";
import { secondTap } from "../ui/busy";
import { FitLine } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { Answer } from "../show/answer-controls";
import { castName, faceIn } from "../show/moves";
import { Face } from "../show/parts";
import { someNamed } from "@/lib/game/people-named";
import { callAt } from "@/lib/sports/call-settle";
import { startWord } from "@/lib/sports/make-game";
import { marginIn } from "@/lib/sports/bank-view";
import { LEADER_STATS } from "@/lib/sports/game-asks";
import type { Moment } from "./matchup/model";
import type { PickStats } from "./sport-game-page";

// The questions of a game made on one matchup, on its page (docs/design-round/one-matchup-spec.md): before kickoff each with its answers as
// halves to tap (two teams, over and under, yes and no, a few choices), the couch's faces on the half they took where the game shows them;
// each answer saves on its tap, as the matchup's own do, and tapping it again takes it back. Once it's begun, the same halves, everyone's
// faces on them, how it's going beside the question; at the final the right one ticked, the other faded, what it was worth to you. A
// question naming players keeps its own picker while it's open, and after that is who picked whom, a row a player. Held (scores hidden, or
// behind on your own clock), the picks alone: nothing right or wrong, no number.

const isIn = (v: unknown) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);
const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
const idsOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : []);

type Picked = Record<string, unknown>;

/** Your answers on this page, each written as it's tapped: one write at a time, the latest winning; a refusal puts that question back as the
 *  server has it. A number waits for the tapping to stop. */
export function useTapAnswers(seasonId: string, leagueId: string, d: GameQuestions | undefined, league: string) {
  const after = useAfterAnswers();
  const [picked, setPicked] = useState<Picked>({});
  const latest = useRef(d);
  useEffect(() => {
    latest.current = d;
  }, [d]);
  const w = useRef<{ busy: boolean; next: Picked; wait: ReturnType<typeof setTimeout> | null }>({ busy: false, next: {}, wait: null });
  const flush = useCallback(async () => {
    const q = w.current;
    if (q.busy) return;
    q.busy = true;
    try {
      while (Object.keys(q.next).length) {
        const body = q.next;
        q.next = {};
        const drop = () => setPicked((x) => Object.fromEntries(Object.entries(x).filter(([id]) => !(id in body) || id in q.next)));
        try {
          after(await answersApi.answer(seasonId, leagueId, latest.current?.episode ?? null, body), seasonId, null);
          drop();
        } catch (e) {
          drop();
          const why = (e as Error).message || "";
          toast.quiet(/too late|too long/i.test(why) ? why : /start|closed|lock/i.test(why) ? `Locked at ${startWord(league)}` : "That didn't save. Tap it again.");
        }
      }
    } finally {
      q.busy = false;
    }
  }, [after, league, leagueId, seasonId]);
  const answer = useCallback(
    (q: QuestionView, v: unknown) => {
      // A double tap is a pick, never a pick and a take-back (a number's plus and minus are tapped quickly on purpose).
      if (q.answer !== "number" && secondTap()) return;
      setPicked((x) => ({ ...x, [q.id]: isIn(v) ? v : null }));
      w.current.next[q.id] = isIn(v) ? v : null;
      if (w.current.wait) clearTimeout(w.current.wait);
      if (q.answer === "number") w.current.wait = setTimeout(() => void flush(), 600);
      else void flush();
    },
    [flush]
  );
  const mineOf = useCallback((q: QuestionView): unknown => (q.id in picked ? picked[q.id] : q.mine), [picked]);
  return { mineOf, answer };
}

type Option = { value: string; label: string };
/** A question's answers as halves (or thirds) to tap, or null where it takes another control. */
function optionsOf(q: QuestionView, g: MatchupGame): Option[] | null {
  if (q.answer === "side") return g.sides.map((s) => ({ value: s.id, label: s.name }));
  if (q.answer === "overUnder") return ["over", "under"].map((v) => ({ value: v, label: `${v === "over" ? "Over" : "Under"} ${q.line ?? ""}`.trim() }));
  if (q.answer === "yesNo") return [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }];
  if (q.answer === "choice" && (q.options?.length ?? 0) >= 2 && q.options!.length <= 4) return q.options!.map((o) => ({ value: o, label: o }));
  return null;
}

type Who = { id: string; name: string; you: boolean };

/** The couch's faces on an answer, yours first and ringed, everyone named under them. */
function OnIt({ who, ticked }: { who: Who[]; ticked: boolean }) {
  const all = [...who].sort((a, b) => Number(b.you) - Number(a.you));
  if (!all.length) return null;
  const faces = all.slice(0, all.length > 4 ? 3 : 4);
  return (
    <span data-one-faces className="flex max-w-full flex-col items-center gap-1">
      <span className="flex items-center gap-1">
        {faces.map((p) => (
          <span key={p.id} className={`roll-in relative rounded-[3px] ${p.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
            <Avatar id={p.id} name={p.name} size={24} />
            {ticked && (
              <span aria-hidden className="absolute -bottom-1 -right-1 grid size-3.5 place-items-center rounded-full bg-good text-good-foreground">
                <Check className="size-2.5 stroke-[4]" />
              </span>
            )}
          </span>
        ))}
        {all.length > faces.length && <span aria-hidden className="grid h-6 place-items-center rounded-[3px] bg-background/60 px-1 text-badge font-bold tabular-nums text-muted-foreground">+{all.length - faces.length}</span>}
      </span>
      <span className="max-w-full text-balance text-center text-detail leading-snug text-muted-foreground">{all.map((p) => (p.you ? "You" : p.name)).join(", ").replace(/, ([^,]*)$/, " and $1")}</span>
    </span>
  );
}

function Halves({ q, options, mine, open, league, people, right, note, onAnswer }: { q: QuestionView; options: Option[]; mine: string | null; open: boolean; league: string; people: (value: string) => Who[]; right: string[] | null; note: string | null; onAnswer: (v: string | null) => void }) {
  const two = options.length === 2;
  return (
    <div role="group" aria-label={q.ask} className="mt-2.5 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${options.length === 4 ? 2 : options.length}, minmax(0, 1fr))` }}>
      {options.map((o, i) => {
        const yours = mine === o.value;
        const won = !!right?.includes(o.value);
        const lost = !!right && !won;
        const who = people(o.value);
        const style: React.CSSProperties = {
          background: yours && !lost ? "color-mix(in oklab, var(--foreground) 13%, var(--card))" : "var(--card)",
          boxShadow: yours ? `inset 0 3px 0 ${won ? "var(--good)" : "var(--foreground)"}` : undefined,
          ...(two ? { clipPath: i ? "polygon(8px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)", marginLeft: i ? -5 : 0 } : {}),
        };
        const cls = `relative flex min-h-[76px] min-w-0 flex-col items-center justify-center gap-1.5 px-2.5 py-3 text-center transition-[background-color,box-shadow,opacity] duration-200 motion-reduce:transition-none ${lost ? (yours ? "[&>*]:opacity-60" : "opacity-55") : ""} ${open && !yours ? "outline-1 -outline-offset-1 outline-edge/70" : ""}`;
        const body = (
          <>
            <span className="flex w-full items-center justify-center gap-2">
              {open && <span aria-hidden className={`grid size-[18px] flex-none place-items-center rounded-full ${yours ? "chip-land bg-foreground text-background" : "border-2 border-edge"}`}>{yours && <Check className="size-3 stroke-[4]" />}</span>}
              <span className="type-caption min-w-0 max-w-full text-num leading-none">
                <FitLine two sizes={[22, 20, 18, 16, 15, 14]}>{o.label}</FitLine>
              </span>
              {won && <Check aria-label="Right" className="size-5 flex-none stroke-[3] text-good" />}
            </span>
            {won && note && <span data-one-outcome className="text-detail font-semibold tabular-nums">{note}</span>}
            <OnIt who={who} ticked={won} />
          </>
        );
        return open ? (
          <button key={o.value} type="button" data-one-answer={o.value} aria-pressed={yours} aria-label={yours ? `Your pick: ${o.label}. Tap to take it back.` : `${q.ask} ${o.label}`} onClick={() => onAnswer(yours ? null : o.value)} className={`nd-press ${cls} focus-visible:outline-2 focus-visible:outline-foreground`} style={style}>
            {body}
          </button>
        ) : (
          <button key={o.value} type="button" data-one-answer={o.value} aria-disabled onClick={() => toast.quiet(`Locked at ${startWord(league)}`)} className={cls} style={style}>
            {body}
          </button>
        );
      })}
    </div>
  );
}

/** Who picked whom: a row a player, how they're doing, and the couch's faces on them (a question naming one player). */
function WhoPickedWhom({ q, g, answers, right, stats }: { q: QuestionView; g: GameView; answers: { who: Who; ids: string[] }[]; right: string[] | null; stats: PickStats | null }) {
  const by = new Map<string, Who[]>();
  for (const a of answers) for (const id of a.ids) by.set(id, [...(by.get(id) ?? []), a.who]);
  const rows = [...by.entries()].sort((a, b) => Number(right?.includes(b[0]) ?? 0) - Number(right?.includes(a[0]) ?? 0) || b[1].length - a[1].length);
  return (
    <ul className="mt-1.5 divide-y divide-border" data-one-people={q.id}>
      {rows.map(([id, who]) => {
        const c = faceIn(g, id);
        const f = q.faces?.find((x) => x.id === id);
        const won = !!right?.includes(id);
        return (
          <li key={id} className={`flex min-h-[60px] items-center gap-3 py-2 ${right && !won ? "opacity-60" : ""}`}>
            <Face src={c?.photo ?? f?.photo ?? null} name={c?.name ?? f?.name} className="size-10 flex-none rounded-[2px] text-detail" />
            <span className="min-w-0 flex-1">
              <b className="flex items-center gap-1.5 text-row font-semibold">
                <span className="truncate">{c ? castName(c, g) : (f?.name ?? "someone")}</span>
                {c?.number ? <span className="flex-none text-detail font-normal text-muted-foreground">#{c.number}</span> : null}
                {won && <Check aria-label="Right" className="size-4 flex-none stroke-[3] text-good" />}
              </b>
              {stats?.[id] && <span className="block text-detail tabular-nums text-muted-foreground">{stats[id].line}</span>}
            </span>
            <span className="flex max-w-[45%] flex-none flex-col items-end gap-1">
              <span className="flex gap-1">
                {[...who].sort((a, b) => Number(b.you) - Number(a.you)).slice(0, 5).map((p) => (
                  <span key={p.id} className={`rounded-[3px] ${p.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                    <Avatar id={p.id} name={p.name} size={22} />
                  </span>
                ))}
              </span>
              <span className="text-right text-detail leading-tight text-muted-foreground">{someNamed([...who].sort((a, b) => Number(b.you) - Number(a.you)).map((p) => (p.you ? "You" : p.name)))}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** One person's several (Pick a few's three, a draft's team), each a face with its name and its number, and what they come to. */
export function PersonPicks({ who, picks, end, sub = null, dim = false, slots = 0, onOpen }: { /** At least this many places, the ones still to fill empty: it keeps its height as they go in. */ slots?: number; who: Who; picks: { id: string; name: string; photo: string | null; number: string | null; note: ReactNode; state: "right" | "wrong" | null }[]; end: ReactNode; sub?: string | null; dim?: boolean; onOpen?: () => void }) {
  const head = (
    <span className="flex min-h-9 items-center gap-2.5">
      <span className={`flex-none rounded-[3px] ${who.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Avatar id={who.id} name={who.name} size={28} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold">{who.you ? "You" : who.name}</b>
        {sub && <small className="block text-detail text-muted-foreground">{sub}</small>}
      </span>
      {end}
    </span>
  );
  const body = (
    <>
      {head}
      {picks.length || slots ? (
        <span className="mt-2 grid grid-cols-3 gap-x-2 gap-y-3">
          {picks.map((p) => (
            <span key={p.id} className={`flex min-w-0 items-center gap-2 ${p.state === "wrong" ? "opacity-55" : ""}`}>
              <span className="relative flex-none">
                <Face src={p.photo} name={p.name} className="size-9 rounded-[2px] text-detail" />
                {p.state === "right" && (
                  <span aria-label="Right" className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-good text-good-foreground">
                    <Check className="size-3 stroke-[4]" aria-hidden />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-detail font-semibold leading-tight">
                  <FitLine two sizes={[13, 12, 11, 10]}>{p.name}</FitLine>
                </span>
                {p.note != null && <span className="block truncate text-badge tabular-nums text-muted-foreground">{p.note}</span>}
              </span>
            </span>
          ))}
          {Array.from({ length: Math.max(0, slots - picks.length) }, (_, i) => (
            <span key={`left-${i}`} aria-hidden className="block size-9 rounded-[2px] bg-secondary" />
          ))}
        </span>
      ) : null}
    </>
  );
  return (
    <li data-one-person={who.name} className={`border-b border-border py-3 last:border-b-0 ${dim ? "opacity-60" : ""}`}>
      {onOpen ? (
        <button type="button" onClick={onOpen} className="nd-press block w-full text-left">
          {body}
        </button>
      ) : (
        <span className="block">{body}</span>
      )}
    </li>
  );
}

/** The question's number as the game stands: the points in all, a margin; null for one with none the score says. */
function soFar(q: QuestionView, g: MatchupGame): number | null {
  if (q.settle?.by !== "final" || g.sides.some((s) => s.score == null)) return null;
  const [a, h] = g.sides.map((s) => s.score!);
  const take = (q.settle as { take?: string }).take;
  return take === "total" ? a + h : take === "margin" ? Math.abs(a - h) : null;
}

export function OneAsks({ d, skip, g, view, league, moment, held, me, mineOf, onAnswer, stats, projected, onPlayer }: { d: GameQuestions; /** The question the head asks (who wins): not asked again. */ skip: string | null; g: MatchupGame; view: GameView; league: string; moment: Moment; held: boolean; me: string; mineOf: (q: QuestionView) => unknown; onAnswer: (q: QuestionView, v: unknown) => void; stats: PickStats | null; projected: (q: QuestionView) => string | null; onPlayer: (name: string) => void }) {
  const qs = d.questions.filter((q) => q.id !== skip && q.wager === null && q.answer !== "ticket");
  const points = new Set(qs.map((q) => q.points)).size > 1;
  if (!qs.length) return null;
  return (
    <section data-one-asks className="mx-4 mt-3 divide-y divide-border">
      {qs.map((q) => {
        const open = q.status === "open";
        const mine = mineOf(q);
        const options = optionsOf(q, g);
        const v = held ? null : q.verdict;
        const line = v?.state === "known" && typeof v.line === "number" ? v.line : q.line;
        const known = v?.state === "known" ? (v.right.length || q.answer !== "overUnder" || typeof v.value !== "number" || line == null ? v.right.map(String) : v.value > line ? ["over"] : v.value < line ? ["under"] : []) : null;
        const now = !held && moment !== "pre" ? soFar(q, g) : null;
        // A total settled before the final (call-settle.ts): over its line, it can't come back. Its point is still the final's.
        const early = known === null && moment === "live" && q.answer === "overUnder" && now !== null && line != null && callAt({ line, mine: "over" }, { sides: ["all"], score: { all: now }, ends: [], over: false }).state === "right";
        const right = known ?? (early ? ["over"] : null);
        const others = q.people.filter((p) => !p.you);
        const who = (p: { userId: string | null; playerId: string; name: string }): Who => ({ id: p.userId ?? p.playerId, name: p.name.split(" ")[0], you: false });
        const you: Who = { id: me, name: "You", you: true };
        const on = (value: string): Who[] => [...(mine === value ? [you] : []), ...others.filter((p) => p.answer === value).map(who)];
        const answers = [...(isIn(mine) ? [{ who: you, ids: idsOf(mine) }] : []), ...others.filter((p) => isIn(p.answer)).map((p) => ({ who: who(p), ids: idsOf(p.answer) }))];
        const earned = q.people.find((p) => p.you)?.earned ?? 0;
        const won = isIn(mine) && !!right && idsOf(mine).some((x) => right.includes(x));
        const value = v?.state === "known" && typeof v.value === "number" ? v.value : now;
        // Why the right one's right: the points in all, how many it was by.
        const note = right && value !== null && q.settle?.by === "final" ? ((q.settle as { take?: string }).take === "margin" ? `by ${value}` : `${value} in all${early ? " so far" : ""}`) : null;
        const several = (q.pick ?? 1) > 1;
        const end =
          open && isIn(mine) && options ? (
            <button type="button" data-one-takeback onClick={() => onAnswer(q, null)} className="nd-press relative inline-flex h-8 flex-none items-center rounded-[2px] px-2.5 text-body-small font-bold tracking-[0.03em] outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5">
              Take back
            </button>
          ) : v?.state === "off" ? (
            <span className="flex-none text-detail text-muted-foreground">Called off</span>
          ) : right && isIn(mine) && !several ? (
            <b data-one-result={won ? "right" : "wrong"} className={`flex-none ${known && won ? "type-score text-num text-good" : `text-body-small font-semibold ${won ? "text-good" : "text-muted-foreground"}`}`}>{known ? (won ? `+${earned || q.points}` : "0 points") : won ? "Right" : "Wrong"}</b>
          ) : now !== null && !right ? (
            <span data-one-now className="flex-none text-body-small font-semibold tabular-nums">{(q.settle as { take?: string }).take === "margin" ? `by ${now} now` : `${now} so far`}</span>
          ) : points && open && !(q.settle?.by === "stat" && q.settle.take === "sum") ? (
            <span className="type-num flex-none text-num-row text-muted-foreground">+{q.points}</span>
          ) : null;
        const sub = open ? projected(q) : held || q.status !== "closed" || right ? null : leaderSaid(q, g);
        return (
          <div key={q.id} data-one-ask={q.id} data-one-status={q.status} className="py-5 first:pt-3">
            <div className="flex min-h-8 items-center gap-3">
              <span className="min-w-0 flex-1">
                {/* Closed, a question and not an order (the cold read: "Pick three" on a game under way). */}
                <b className="type-head block leading-tight">{open ? q.ask : q.ask.replace(/^(?:pick|name) (?:any )?\w+:\s*(.)/i, (_, c: string) => c.toUpperCase())}</b>
                {sub && <span className="mt-0.5 block text-detail text-muted-foreground">{sub}</span>}
              </span>
              {end}
            </div>
            {q.status === "waiting" ? (
              <p className="mt-2 text-body-small text-muted-foreground">It opens as soon as the game&rsquo;s line is out.</p>
            ) : options ? (
              <Halves q={q} options={options} mine={typeof mine === "string" ? mine : null} open={open} league={league} people={on} right={right} note={note} onAnswer={(x) => onAnswer(q, x)} />
            ) : open ? (
              <div className="mt-2.5">
                {/* Several of them: yours over the list, a place each from the start (Sam's three were sixteen rows down it, one inside its fold,
                    and the page still said "Pick three": the live night of 2026-12-23). */}
                {several && q.answer === "person" && (
                  <ul className="-mt-1 mb-3" data-one-mine={idsOf(mine).length}>
                    <PersonPicks who={you} picks={idsOf(mine).map((id) => pickOf(q, view, id, null, null))} slots={q.pick ?? 1} end={<span className="flex-none text-body-small font-semibold tabular-nums text-muted-foreground">{idsOf(mine).length} of {q.pick}</span>} />
                  </ul>
                )}
                <Answer q={q} value={mine} onValue={(x) => onAnswer(q, x)} others={d.questions} onPlayer={(_, name) => onPlayer(name)} />
              </div>
            ) : q.answer === "person" && !several ? (
              answers.length ? <WhoPickedWhom q={q} g={view} answers={answers} right={right} stats={held ? null : stats} /> : null
            ) : q.answer === "person" ? null : (
              // A number each (by how many?): who said what, the closest to it ticked once it's known.
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2.5" data-one-numbers>
                {answers.map(({ who: p }) => {
                  const a = p.you ? mine : others.find((o) => (o.userId ?? o.playerId) === p.id)?.answer;
                  const got = known ? (p.you ? earned > 0 : (others.find((o) => (o.userId ?? o.playerId) === p.id)?.earned ?? 0) > 0) : false;
                  return (
                    <li key={p.id} className="flex items-center gap-1.5 text-body-small">
                      <span className={`rounded-[3px] ${p.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                        <Avatar id={p.id} name={p.name} size={24} />
                      </span>
                      <span className="text-muted-foreground">{p.name}</span>
                      <b className="type-num text-num-row">{String(a)}</b>
                      {got && <Check aria-label="Right" className="size-4 stroke-[3] text-good" />}
                    </li>
                  );
                })}
              </ul>
            )}
            {q.shown && open && several && others.some((p) => isIn(p.answer)) && (
              <ul className="mt-4 border-t border-border" data-one-theirs>
                {others.filter((p) => isIn(p.answer)).map((p) => (
                  <PersonPicks key={p.playerId} who={who(p)} picks={idsOf(p.answer).map((id) => pickOf(q, view, id, null, null))} end={null} />
                ))}
              </ul>
            )}
            {v?.state === "off" && <p className="mt-2 text-detail text-muted-foreground">{v.why}</p>}
            {!open && !isIn(mine) && q.status === "closed" && <p data-one-none className="mt-2 text-detail text-muted-foreground">No pick from you</p>}
          </div>
        );
      })}
    </section>
  );
}

/** A betting pool once it's closed: each person's bets, how the game stands on each, what each won or lost once it's settled. */
export function EveryonesBets({ d, g, game, held, order, stats, onOpen }: { d: GameQuestions; g: GameView; game: MatchupGame; held: boolean; order: GameView["table"]; stats: PickStats | null; onOpen: (playerId: string) => () => void }) {
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, { ...c, number: g.cast.find((x) => x.id === c.id)?.number ?? null }]));
  const qs = d.questions.filter((q) => q.wager !== null && q.answer !== "ticket");
  const tickets = d.questions.filter((q) => q.answer === "ticket");
  const start = d.bank?.start ?? 0;
  const over = game.state === "post";
  const facts = held ? null : factsOf(game, qs);
  /** A bet as it stands: settled, what it did; while it's on, what it would do if the game ended now (null: nobody can say yet). */
  const stand = (q: QuestionView, p: { answer: unknown; right: boolean | null; earned: number }): { won: boolean; net: number; now: boolean } | null => {
    if (held) return null;
    if (q.verdict?.state === "known") return { won: !!p.right, net: p.earned, now: false };
    if (over || q.answer === "ticket") return null;
    const won = winningNow(q, (p.answer as { answer?: unknown }).answer, game, stats);
    const n = stakeIn(p.answer);
    return won === null ? null : { won, net: won ? n * ((typeof q.odds === "number" ? q.odds : 2) - 1) : -n, now: true };
  };
  return (
    <section data-one-bets className="mt-4 px-4">
      {facts && <p data-one-facts className="mb-1 text-body-small font-semibold tabular-nums">{facts}</p>}
      <ul>
        {order.map((r) => {
          const bets = [...qs, ...tickets].flatMap((q) => { const p = q.people.find((x) => x.playerId === r.playerId); return p && stakeIn(p.answer) > 0 ? [{ q, p, at: stand(q, p) }] : []; });
          const known = bets.filter((b) => b.at);
          const net = known.reduce((n, b) => n + b.at!.net, 0);
          const live = known.some((b) => b.at!.now);
          return (
            <li key={r.playerId} data-one-person={r.name} className="border-b border-border py-3 last:border-b-0">
              <button type="button" onClick={onOpen(r.playerId)} className="nd-press flex min-h-9 w-full items-center gap-2.5 text-left">
                <span className={`flex-none rounded-[3px] ${r.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
                  <Avatar id={r.userId ?? r.playerId} name={r.name} size={28} />
                </span>
                <b className="min-w-0 flex-1 truncate text-row font-semibold">{r.you ? "You" : r.name.split(" ")[0]}</b>
                {!bets.length ? (
                  <span className="text-detail text-muted-foreground">No bets</span>
                ) : known.length ? (
                  <span className="flex-none text-right">
                    <b className="type-num block text-num leading-none">{live ? start + net : `${net > 0 ? "+" : net < 0 ? "−" : ""}${Math.abs(net)}`}</b>
                    {live && <small className="text-badge text-muted-foreground">if it ended now</small>}
                  </span>
                ) : null}
              </button>
              {bets.length > 0 && (
                <ul className="mt-1.5 space-y-1.5 pl-[38px]">
                  {bets.map(({ q, p, at }) => {
                    return (
                      <li key={q.id} data-one-bet={q.id} data-one-stands={at ? `${at.now ? "now-" : ""}${at.won ? "won" : "lost"}` : ""} className={`flex items-baseline gap-3 text-body-small ${at && !at.won ? "text-muted-foreground" : ""}`}>
                        <span className="min-w-0 flex-1">
                          {q.answer === "ticket" ? `An extra bet: ${((p.answer as { legs?: string[] }).legs ?? []).length} of them all come true` : betSaid(q, p.answer, cast)}
                          <span className="whitespace-nowrap tabular-nums text-muted-foreground"> · bet {stakeIn(p.answer)}</span>
                        </span>
                        {at?.now ? (
                          <span className={`flex-none text-detail font-semibold ${at.won ? "text-good" : "text-muted-foreground"}`}>{at.won ? "Winning" : "Losing"}</span>
                        ) : at ? (
                          <b className={`type-num flex-none text-num-row ${at.net > 0 ? "text-good" : "text-muted-foreground"}`}>{at.net > 0 ? `+${at.net}` : at.net < 0 ? `−${Math.abs(at.net)}` : "0"}</b>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Whether an answer would be right if the game ended as it stands (both cold reads: with money on it, nothing said how a bet was going):
 *  the points against the line, the margin in its range, the leader of the stat; null where the score and the stats can't say. */
export function winningNow(q: QuestionView, answer: unknown, g: MatchupGame, stats: PickStats | null): boolean | null {
  const n = soFar(q, g);
  if (q.answer === "overUnder" && n !== null && q.line != null) return n === q.line ? null : n > q.line === (answer === "over");
  if (q.answer === "choice" && n !== null && typeof answer === "string") return n === 0 ? null : marginIn(answer, n);
  if (q.answer === "side" && q.settle?.by === "final") {
    const [a, h] = g.sides;
    return a.score == null || h.score == null || a.score === h.score ? null : answer === (a.score > h.score ? a.id : h.id);
  }
  if (q.answer === "person" && stats && Object.values(stats).some((s) => s.lead)) return idsOf(answer).some((id) => stats[id]?.lead);
  return null;
}

/** What settles these questions, as it stands or came out: "51 points · Bills by 3 · Mahomes leads, 223 yds". */
function factsOf(g: MatchupGame, qs: QuestionView[]): string | null {
  const [a, h] = g.sides;
  if (a.score == null || h.score == null) return null;
  const over = g.state === "post";
  const takes = new Set(qs.flatMap((q) => (q.settle?.by === "final" ? [(q.settle as { take?: string }).take] : [])));
  const margin = Math.abs(a.score - h.score);
  return [
    takes.has("total") ? `${a.score + h.score} points${over ? "" : " so far"}` : null,
    takes.has("margin") ? (margin ? `${(a.score > h.score ? a : h).name} by ${margin}` : "level") : null,
    ...qs.map((q) => leaderSaid(q, g)),
  ].filter(Boolean).join(" · ") || null;
}

/** Who has the most of what a question's about, and how much ("Kelce 87 yds"), where the game's leaders have that stat; null before
 *  anybody has any. */
export function leaderSaid(q: QuestionView, g: MatchupGame): string | null {
  const stat = q.settle?.by === "stat" ? (q.settle as { stat?: string }).stat : null;
  const key = LEADER_STATS.find((c) => c.stat === stat)?.key;
  if (!key || g.leadersOf !== "game") return null;
  const best = (g.leaders.find((r) => r.key === key)?.sides ?? []).flatMap((l) => (l ? [{ l, n: Number(/[\d,]+/.exec(l.stat)?.[0].replace(/,/g, "") ?? 0) }] : [])).sort((x, y) => y.n - x.n)[0];
  return best && best.n > 0 ? g.state === "post" ? `${best.l.name} ${best.l.stat}` : `${best.l.name} leads with ${best.l.stat}` : null;
}

/** A sport's bet in a few words: "Under 47.5", "By 1-6", "Mahomes, most yards". */
function betSaid(q: QuestionView, v: unknown, cast: Map<string, QuestionFace>): string {
  const said = answerWords({ ...q, wager: null }, (v as { answer?: unknown }).answer, cast);
  return q.answer === "choice" && /how many/i.test(q.ask) ? `Won by ${said.replace(/(\d)-(\d)/, "$1 to $2").replace(/\+$/, " or more")}` : q.answer === "person" ? `${said} ${q.ask.replace(/^Who /i, "").replace(/\?$/, "")}` : said;
}

/** One named player as a pick draws them. */
export function pickOf(q: QuestionView | null, g: GameView, id: string, right: string[] | null, note: ReactNode) {
  const c = faceIn(g, id);
  const f = q?.faces?.find((x) => x.id === id);
  return { id, name: c ? castName(c, g) : (f?.name ?? "someone"), photo: c?.photo ?? f?.photo ?? null, number: c?.number ?? null, note, state: right ? (right.includes(id) ? ("right" as const) : ("wrong" as const)) : null };
}

/** "+1 if you're right", "+3 for each one right", "+1 for each one right": what a sheet of these questions pays, once. */
export function paysLine(qs: QuestionView[]): string | null {
  if (!qs.length) return null;
  const same = new Set(qs.map((q) => q.points)).size === 1;
  if (qs.length === 1 && qs[0].settle?.by === "stat" && qs[0].settle.take === "sum") return "The most points wins";
  if (qs.length === 1) return `+${qs[0].points} ${(qs[0].pick ?? 1) > 1 ? (qs[0].settle?.by === "stat" && (qs[0].settle as { take?: string }).take === "most" ? "if one of yours has the most" : "for each one right") : qs[0].answer === "number" ? "for the closest" : "if you're right"}`;
  return same && !qs.some((q) => q.answer === "number") ? `+${qs[0].points} for each one right` : `${qs.length} questions, up to ${pts(qs.reduce((n, q) => n + q.points * (q.pick ?? 1), 0))}`;
}
