"use client";

// An episode's bets (docs/design-round/reveal-and-bets-spec.md, "Betting"; the user's yes, 2027-01-01): a question, its answers, and a tray of chips under them. What's on the table is the bet: there's
// no button that places it, it's sent as it's put down (lib/game/chips.ts keeps the count), and it can be changed until its own time runs out. A betting pool's sheet, a show's and a sport's alike,
// and the same bets in a row each on the game's own page.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import { ChevronRight } from "lucide-react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { answerOf, BetTable, comboKey, legsOf, onIt, TRAY, type Ask, type Purse, type Short } from "@/lib/game/chips";
import { ticketWins, timesOf } from "@/lib/game/bet-times";
import { yesNoSaid } from "@/lib/game/yes-no-said";
import { answersApi, useAfterAnswers, type GameQuestions, type QuestionFace, type QuestionView } from "../data";
import { takenOut } from "../outbox";
import { Peek } from "../face/peek";
import { slideChip } from "../ui/chip";
import { ChipTray, Pile, useNoSlip } from "../ui/chip-tray";
import { FitLine, FitName } from "../ui/fit-line";
import { Btn } from "../ui/parts";
import type { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { lockTime } from "../clock";
import { Answer } from "./answer-controls";
import { RunBar, runSaved } from "./moves-run-store";
import { Face } from "./parts";
import { answerWords, askDoes, epOf, idsOf, n0, same as sameAnswer, shortAsk, stakeIn, withRoom, type SheetTarget } from "./questions";

// ---------- what's on the table, whoever's looking at it ----------

type Kept = { table: BetTable; after: ReturnType<typeof useAfterAnswers>; client: QueryClient };
const tables = new Map<string, Kept>();

/** A bet drawn on the episode's pot: one asked once is outside any episode, so it has the page's own way (QuestionsForm). */
const onTable = (d: GameQuestions, q: QuestionView) => q.stakeRoom != null && q.wager !== null && !(d.bank?.bonus && q.asked === "once") && ["open", "closed"].includes(q.status);
const shutAt = (q: QuestionView, now: number) => q.status !== "open" || (!!q.closesAt && !q.late && Date.parse(q.closesAt) <= now);

/** The game's bets as the table needs them: each question, what there is to bet, and yours. */
function termsOf(d: GameQuestions, now: number): { asks: Ask[]; purse: Purse; mine: Record<string, unknown> } {
  const qs = d.questions.filter((q) => onTable(d, q) && q.episode === (d.questions.find((x) => x.status === "open")?.episode ?? q.episode));
  const asks = qs.map((q): Ask => ({ id: q.id, piles: q.split?.most ?? 1, cap: typeof q.wager === "number" ? q.wager : null, open: !shutAt(q, now), ...(q.answer === "ticket" ? { ticket: true as const } : {}) }));
  const b = d.bank!;
  // (Behind on a game everybody plays together, the bank waits till you've seen who's still in: the route holds it to the same.)
  const waits = d.questions.some((q) => q.status === "behind" && q.stakeRoom != null && q.catchUp != null);
  const purse = b.bonus ? { free: b.bonus.each, one: b.bonus.one, bank: waits ? 0 : b.room, up: !waits && b.room > 0 && (b.most === null || b.room < b.most) ? Math.round(b.balance) - Math.floor(b.balance) : 0 } : { free: 0, one: null, bank: b.left + qs.reduce((n, q) => n + stakeIn(q.mine), 0) };
  return { asks, purse, mine: Object.fromEntries(qs.map((q) => [q.id, q.mine])) };
}

const NONE = new BetTable({ send: async () => {}, refused: () => {} });
/** The bets on a game's episode, kept while the page is open: the sheet and the page's rows are the same table, and closing one sends what it had. */
function useTable(target: Pick<SheetTarget, "seasonId" | "leagueId" | "episode"> | null, d: GameQuestions | null): [BetTable, number] {
  const after = useAfterAnswers();
  const client = useQueryClient();
  // (Looked at again as the next of them closes.)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const next = (d?.questions ?? []).flatMap((q) => (q.status === "open" && q.closesAt && Date.parse(q.closesAt) > now ? [Date.parse(q.closesAt)] : [])).sort((a, b) => a - b)[0];
    if (next == null) return;
    const t = setTimeout(() => setNow(Date.now()), Math.min(Math.max(0, next - Date.now()) + 50, 86_400_000));
    return () => clearTimeout(t);
  }, [d, now]);
  const key = target && d ? `${target.seasonId}:${target.leagueId}:${d.episode ?? ""}` : null;
  let kept = key ? tables.get(key) : null;
  if (!kept && target && d && key) {
    const { seasonId, leagueId } = target;
    const made: Kept = {
      after, client,
      table: new BetTable({
        send: (values) => answersApi.answer(seasonId, leagueId, d.episode, values, undefined, "bets"),
        landed: (g) => made.after(g as GameQuestions, seasonId, target.episode),
        refused: (e) => {
          // What there is to bet may have changed too (another phone): all of it's read again.
          void made.client.invalidateQueries({ queryKey: ["new-design", "answers", seasonId] });
          if (takenOut(e)) return;
          const why = (e as { status?: number } | null)?.status ? (e as Error).message : "";
          toast.quiet(why || "That didn't go through. Try again.");
        },
      }),
    };
    const t = termsOf(d, now);
    made.table.heard(t.asks, t.purse, t.mine);
    tables.set(key, (kept = made));
  }
  const table = kept?.table ?? NONE;
  const shut = d?.questions.filter((q) => shutAt(q, now)).length;
  useLayoutEffect(() => {
    const k = key ? tables.get(key) : null;
    if (k) [k.after, k.client] = [after, client];
  }, [key, after, client]);
  useLayoutEffect(() => {
    if (!d) return;
    const t = termsOf(d, Date.now());
    table.heard(t.asks, t.purse, t.mine);
  }, [table, d, shut]);
  useEffect(() => {
    const go = () => void table.flush();
    const away = () => document.visibilityState === "hidden" && go();
    document.addEventListener("visibilitychange", away);
    window.addEventListener("pagehide", go);
    return () => {
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("pagehide", go);
      go();
    };
  }, [table]);
  useSyncExternalStore(table.listen, table.seen, table.seen);
  return [table, now];
}

// ---------- its words ----------

/** A question in a word or two, for its tab: "Goes home", "Immunity", "Idol found". */
function tabOf(q: QuestionView): string {
  if (q.ticket) return q.ticket.min === 2 && q.ticket.max === 2 ? "Both right" : "All right";
  const does = askDoes(q)?.replace(/^(wins|is|gets|finds|plays) (the |an? )?/, "");
  const s = does ?? shortAsk(q.ask).replace(/\?$/, "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const untilOf = (d: GameQuestions) => {
  const closes = d.questions.filter((q) => q.status === "open" && !q.late).map((q) => q.closesAt).filter((x): x is string => !!x).sort()[0];
  return d.untilWatching ? "you watch" : closes ? lockTime(Date.parse(closes)) : "they close";
};
/** What a right bet adds, beside the bet itself. */
const profit = (stake: number, times: number) => n0(stake * (times - 1));
const every = (q: QuestionView, a: string, times = timesOf(q, a)) => (q.odds === "pool" ? "Right shares the pot" : `20 wins ${profit(20, times)}`);

type Choice = { id: string; name: string; face?: QuestionFace | null; legs?: { id: string; name: string; /** What would happen: "Danny goes home", "An idol is found". */ said: string; face: QuestionFace | null }[]; times: number };

/** A question's answers, as they're shown: everybody in the order of their names, or its few words. Null where who can be picked is a list with a search and numbers of its own. */
function choicesOf(q: QuestionView, cast: Map<string, QuestionFace>): Choice[] | null {
  const plain = { ...q, wager: null };
  const of = (id: string, face: QuestionFace | null = null): Choice => ({ id, name: answerWords(plain, id, cast), face, times: timesOf(q, id) });
  if (q.answer === "yesNo") return ["yes", "no"].map((v) => of(v));
  if (q.answer === "overUnder") return ["over", "under"].map((v) => of(v));
  if (q.answer === "choice") return (q.options ?? []).map((v) => of(v));
  if (q.stats || q.league || (q.faces?.length ?? 0) > 30) return null;
  if (q.faces) return q.faces.map((f) => of(f.id, f)).sort((a, b) => a.name.localeCompare(b.name));
  return null;
}
const ofNames = (q: QuestionView) => q.answer === "person" || q.answer === "group";

/** What a ticket can be made of: every two (or more) of your bets, each what it pays. */
function combos(q: QuestionView, qs: QuestionView[], t: BetTable, cast: Map<string, QuestionFace>): Choice[] {
  const on = qs.filter((x) => q.ticket!.of.includes(x.id) && onIt(t.on(x.id)) > 0);
  const sets: QuestionView[][] = [[]];
  for (const x of on) sets.push(...sets.map((s) => [...s, x]));
  return sets
    .filter((s) => s.length >= q.ticket!.min && s.length <= q.ticket!.max)
    .sort((a, b) => a.length - b.length)
    .map((s) => {
      const parts = s.map((x) => ({ q: x, answer: (answerOf(t.on(x.id)) as { answer: unknown }).answer }));
      return {
        id: comboKey(s.map((x) => x.id)),
        name: s.length === 2 ? "both" : `all ${["", "", "", "three", "four", "five", "six"][s.length] ?? s.length}`,
        times: (ticketWins(q.ticket!, parts) ?? 0) + 1,
        legs: parts.map(({ q: x, answer }) => {
          const ids = idsOf(answer);
          const does = askDoes(x), name = ids.map((id) => answerWords({ ...x, wager: null }, id, cast)).join(" or ");
          return { id: x.id, name, said: does ? `${name} ${does}` : (x.answer === "yesNo" && yesNoSaid(x.ask, ids[0] === "yes")) || `${x.ask} ${name}`, face: ofNames(x) ? ((x.faces ?? []).find((f) => f.id === ids[0]) ?? cast.get(ids[0]) ?? null) : null };
        }),
      };
    });
}

// ---------- the answers ----------

function Answers({ choices, piles, on, shut, labels, look, onPick, onBack }: { choices: Choice[]; /** Whose card the i on a face opens, and from which game. Null: they aren't people. */ look: { seasonId: string; game: string } | null; piles: Record<string, number[]>; on: string | null; shut: boolean; /** What each pays, on itself: they're different, or few. */ labels: (c: Choice) => string | null; onPick: (id: string) => void; onBack: (id: string) => void }) {
  const faces = choices.some((a) => a.face?.photo);
  const across = choices.length > 12 ? 5 : 4;
  // As large as the room there is, so nobody has to scroll to find who they want.
  const tall = `clamp(56px, calc((100dvh - 452px) / ${Math.ceil(choices.length / across)} - 31px), 104px)`;
  return (
    <div className={`grid gap-[5px] ${!faces ? (choices.length > 1 && !choices[0].legs ? "grid-cols-2" : "") : across === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
      {choices.map((a) => {
        const chips = piles[a.id] ?? [];
        const lit = on === a.id || chips.length > 0;
        const pays = labels(a);
        return (
          <div key={a.id} className={`relative min-w-0 ${lit ? "chosen" : "bg-card"}`} data-answer={a.id} data-on={on === a.id || undefined}>
            <button type="button" disabled={shut} aria-pressed={on === a.id} data-answer-option={a.id} onClick={() => onPick(a.id)} className="nd-press block w-full">
              {faces ? (
                <>
                  <Face src={a.face?.photo ?? null} name={a.name} style={{ height: tall }} className="block w-full object-[center_15%] text-headline-card" />
                  {lit && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-foreground" />}
                  <span className="flex h-[26px] items-center justify-center px-0.5 text-center text-detail font-semibold leading-none">
                    <FitName px={13} least={10}>{a.name}</FitName>
                  </span>
                </>
              ) : a.legs ? (
                <span className="flex items-center gap-3 p-3 text-left">
                  {a.legs.some((l) => l.face?.photo) && <span className="flex flex-none gap-[3px]">{a.legs.filter((l) => l.face).map((l) => <Face key={l.id} src={l.face!.photo} name={l.name} className="h-[76px] w-[60px] text-num-lead" />)}</span>}
                  <span className="min-w-0 flex-1 pr-12">
                    {a.legs.map((l) => <b key={l.id} className="type-row block leading-tight">{l.said}</b>)}
                    <span className="mt-1.5 block text-detail text-muted-foreground">{pays}</span>
                  </span>
                </span>
              ) : (
                <span className="flex h-[104px] flex-col items-start justify-center gap-1 pl-4 pr-14 text-left">
                  <b className="type-caption w-full text-num-lead leading-none"><FitLine two sizes={[28, 24, 20, 17, 15]}>{a.name}</FitLine></b>
                  {pays && <span className="text-detail text-muted-foreground">{pays}</span>}
                </span>
              )}
            </button>
            {/* (Who that is, without a chip going on them: the i's a button of its own. Its card bets on them as a tap on the face does, while there's nothing there yet.) */}
            {look && a.face && (
              <Peek snug seasonId={look.seasonId} who={{ name: a.face.name, photo: a.face.photo }} called={a.name} game={look.game} choose={shut || chips.length ? undefined : { label: `Bet on ${a.name}`, onChoose: () => onPick(a.id) }} />
            )}
            {chips.length > 0 && <Pile chips={chips} low={faces} held={shut} onBack={() => onBack(a.id)} label={`Take ${n0(chips[chips.length - 1])} back off ${a.name}`} />}
          </div>
        );
      })}
    </div>
  );
}

// ---------- the sheet ----------

/** Whether a game has bets to put down now: what opens as the sheet below, and as rows on its page. */
export const betting = (d: GameQuestions | null | undefined): d is GameQuestions => !!d?.bank && d.questions.some((q) => q.status === "open" && q.wager !== null);

type SheetProps = Partial<Omit<ComponentProps<typeof Sheet>, "open" | "onOpenChange">> & { onOpenChange: (open: boolean) => void };
/** An episode's bets as a sheet's parts (the sheet's the questions' own: questions.tsx), a tab each, every one saying what you've on it. The button under them is the next question, or Done on the last
 *  one and whenever there's nothing left to bet, so all in is never a dead end. The tabs still go anywhere, and a chip taken back makes room. Null for anything that isn't bets. */
export function useBetsSheet(target: SheetTarget | null, all: GameQuestions | null | undefined, onOpenChange: (open: boolean) => void, onDone?: () => void): SheetProps | null {
  const d = target && betting(all) ? all : null;
  const [t, now] = useTable(target, d);
  const [at, setAt] = useState<string | null>(target?.at ?? null);
  const [on, setOn] = useState<string | null | undefined>(undefined);
  const [short, setShort] = useState<Short | "dropped">(null);
  const [adding, setAdding] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const once = useNoSlip();
  if (!d || !target) return null;
  const cast = new Map<string, QuestionFace>([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const bets = d.questions.filter((q) => onTable(d, q) && (q.status === "open" || onIt(t.on(q.id)) > 0) && (d.episode == null || q.episode == null || q.episode === d.episode));
  // What's bet on, anything it asks with nothing to bet, then the one that's made of the bets.
  const qs = [...bets.filter((q) => !q.ticket), ...d.questions.filter((q) => q.status === "open" && !onTable(d, q)), ...bets.filter((q) => q.ticket)];
  const first = (x: QuestionView | undefined) => (x ? (Object.keys(t.on(x.id))[0] ?? null) : null);
  const k = Math.max(0, qs.findIndex((x) => x.id === at));
  const q = qs[k];
  if (!q) return null;
  // (It opens on the one that was tapped, or the first with nothing on it, and stays there as it's bet on.)
  if (at !== q.id) setAt((qs.find((x) => x.id === target.at) ?? qs.find((x) => onTable(d, x) && !onIt(t.on(x.id))) ?? q).id);
  if (on === undefined) setOn(first(at === q.id ? q : undefined));
  // Any way it's closed, what's down is the bet: a run goes on to the next move with this one made.
  const close = (said = false) => {
    void t.flush();
    const any = bets.some((x) => onIt(t.on(x.id)) > 0);
    if (any) runSaved();
    onOpenChange(false);
    if (said && any) onDone?.();
  };
  const piles = t.on(q.id);
  const { left, free } = t.left();
  const plain = !onTable(d, q);
  const shut = shutAt(q, now);
  const made = q.ticket ? combos(q, qs, t, cast) : choicesOf(q, cast);
  // (Whoever's been found in a list is on the table as their own card.)
  const choices = made ?? Object.keys(piles).map((id): Choice => ({ id, name: answerWords({ ...q, wager: null }, id, cast), face: (q.faces ?? []).find((f) => f.id === id) ?? cast.get(id) ?? null, times: timesOf(q, id) }));
  const next = qs[k + 1] as QuestionView | undefined;
  const done = left <= 0 || !next || (!!next.ticket && !combos(next, qs, t, cast).length);
  const go = (x: QuestionView) => {
    setAt(x.id);
    setOn(first(x));
    setShort(null);
    setAdding(false);
  };
  const chipOn = (a: string) => root.current?.querySelector(`[data-answer="${CSS.escape(a)}"] [data-chip-at=top] .chip-land > span`) ?? null;
  const fly = (a: string, from: DOMRect | null | undefined) => from && requestAnimationFrame(() => slideChip(chipOn(a), from));
  const pick = (a: string) =>
    once(() => {
      // (Where there's one pile to a question, it goes across from the answer it was on.)
      const was = (q.split?.most ?? 1) < 2 ? Object.keys(piles).find((x) => x !== a) : undefined;
      const from = was ? chipOn(was)?.getBoundingClientRect() : null;
      const r = t.tap(q.id, a);
      setOn(r.on);
      setShort(r.short);
      setAdding(false);
      fly(a, from);
    });
  const back = (a: string) =>
    once(() => {
      t.back(q.id, a);
      setOn(a);
      setShort(t.dropped ? "dropped" : null);
    });
  const chosen = choices.find((c) => c.id === on) ?? null;
  const sum = chosen ? onIt({ x: piles[chosen.id] ?? [] }) : 0;
  const says = shut
    ? "It’s too late to change this one"
    : short === "dropped"
      ? "Your bet on both came off with it"
      : short === "piles"
        ? `${q.split?.most === 2 ? "Two" : q.split?.most} at most. Tap a pile to take it back`
        : q.ticket && !choices.length
          ? `Bet on ${q.ticket.min === 2 ? "two" : q.ticket.min} of the others first`
          : !sum && left <= 0
            ? "Nothing left. Take some back first"
            : !chosen
              ? made?.some((c) => c.face?.photo)
                ? "Tap who you think it is"
                : q.ticket && choices.length > 1
                  ? "Tap the two you’re surest of"
                  : "Tap your answer"
              : !sum
                ? `Now put chips on ${chosen.legs ? "it" : chosen.name}`
                : `${n0(sum)} on ${chosen.name}${q.odds === "pool" ? "" : ` wins ${profit(sum, chosen.times)}`}${short === "most" ? " · that’s the most" : ""}`;
  const same = choices.every((c) => c.times === choices[0].times);
  const waits = d.questions.filter((x) => x.status === "behind" && x.stakeRoom != null && x.catchUp != null);
  const ep = d.episode ? epOf(d, d.episode) : null;
  const button = (
    <Btn wide data-bets-next={done ? "done" : next!.id} onClick={() => (done ? close(true) : go(next!))}>
      {done ? "Done" : `Next · ${next!.ticket ? tabOf(next!) : next!.ask}`}
    </Btn>
  );
  return {
    onOpenChange: (o) => !o && close(),
    title: ep ? `${ep} bets` : "Your bets",
    subtitle: `Change them till ${untilOf(d)}`,
    done: "Close",
    full: true,
    bar: (
      <>
        <RunBar sheet="questions" />
        <div role="tablist" aria-label="Bets" className="mx-4 flex flex-none gap-[3px] overflow-x-auto [scrollbar-width:none]">
          {qs.map((x) => {
            const n = onIt(t.on(x.id));
            return (
              <button key={x.id} type="button" role="tab" aria-selected={x === q} data-bet-tab={x.id} onClick={() => go(x)} className={`nd-press h-[54px] min-w-[76px] flex-1 basis-0 px-1 text-center ${x === q ? "chosen" : "bg-card text-muted-foreground"}`}>
                <span className="block text-detail font-bold leading-none">
                  <FitName px={13} least={11}>{x.share === "split" && qs.some((y) => y !== x && tabOf(y) === tabOf(x)) ? "Split pot" : tabOf(x)}</FitName>
                </span>
                <b className={`type-num mt-1.5 block text-body ${n ? "text-foreground" : "text-muted-foreground"}`}>{onTable(d, x) ? n0(n) : x.mine != null ? "In" : "–"}</b>
              </button>
            );
          })}
        </div>
      </>
    ),
    foot: (
      <div className="-mx-4 -mb-4 -mt-2 bg-plate">
        {!plain && (
          <ChipTray
            sizes={TRAY}
            left={left}
            free={free}
            ready={!!chosen && !shut}
            room={t.more(q.id)}
            says={says}
            onChip={(n, from) =>
              once(() => {
                setShort(t.chip(q.id, chosen!.id, n));
                fly(chosen!.id, from);
              })
            }
            onAll={(from) =>
              once(() => {
                t.all(q.id, chosen!.id);
                setShort(null);
                fly(chosen!.id, from);
              })
            }
          />
        )}
        <div className={`px-4 pb-4 ${plain ? "pt-3" : ""}`}>{button}</div>
      </div>
    ),
    children: (
      <div ref={root} data-bets={target.leagueId} data-bets-episode={d.episode ?? ""} data-bet-ask={q.id} className="pt-5">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="type-caption min-w-0 flex-1 italic [word-spacing:.12em]"><FitLine two leading={0.95} sizes={[30, 28, 26, 24]}>{q.ticket ? (q.ticket.max === 2 ? "Both of these?" : "All of these?") : q.ask}</FitLine></h2>
          {!plain && ofNames(q) && choices.length > 0 && same && <span data-pays className="flex-none text-row text-muted-foreground">{every(q, choices[0].id)}</span>}
        </div>
        {waits.length > 0 && (
          <p data-bank-waits className="mb-3 text-detail text-muted-foreground">
            {waits.length === 1 ? "One more bet opens" : `${waits.length} more bets open`}, and your bank with {waits.length === 1 ? "it" : "them"}, once you&rsquo;ve seen {epOf(d, waits[0].catchUp!)}
          </p>
        )}
        {q.ticket && choices.length > 0 && <p className="mb-3 text-row text-muted-foreground">{q.ticket.max === 2 ? "Both have to be right. One wrong and it’s gone." : "All of them have to be right. One wrong and it’s gone."}</p>}
        {plain ? (
          <PlainAsk key={q.id} target={target} d={d} q={q} />
        ) : (
          <>
            <Answers choices={choices} piles={piles} on={on ?? null} shut={shut} look={q.answer === "person" ? { seasonId: target.seasonId, game: target.leagueId } : null} labels={(c) => (c.legs || !ofNames(q) || !same ? every(q, c.id, c.times) : null)} onPick={pick} onBack={back} />
            {!made && !shut && (!choices.length || adding) && (
              <div className={choices.length ? "mt-4" : ""}>
                <Answer q={{ ...q, wager: null, bonusBets: false }} value={null} plain others={d.questions} onValue={(a) => idsOf(a).at(-1) && pick(idsOf(a).at(-1)!)} />
              </div>
            )}
            {!made && !shut && choices.length > 0 && !adding && (
              <Btn className="mt-3" data-bet-other onClick={() => setAdding(true)}>
                {q.split && choices.length < q.split.most ? "Bet on somebody else too" : "Somebody else"}
              </Btn>
            )}
          </>
        )}
      </div>
    ),
  };
}

/** A question of a betting game with nothing to bet on it from the episode's pot: answered and saved, as any other's. */
function PlainAsk({ target, d, q }: { target: SheetTarget; d: GameQuestions; q: QuestionView }) {
  const after = useAfterAnswers();
  const [value, setValue] = useState<unknown>(q.mine);
  return (
    <>
      <Answer q={withRoom(q, d.questions, { [q.id]: value }, d, true)} value={value} others={d.questions} onValue={setValue} />
      <Btn wide className="mt-4" data-plain-save disabled={sameAnswer(value, q.mine)} action={async () => after(await answersApi.answer(target.seasonId, target.leagueId, d.episode, { [q.id]: value ?? null }), target.seasonId, target.episode)}>
        {sameAnswer(value, q.mine) && q.mine != null ? "Saved" : "Save my answer"}
      </Btn>
    </>
  );
}

// ---------- the same bets on the game's own page ----------

/** What you've left and what's on each, a tap from the sheet at that question. */
export function BetRows({ target, d, onOpen }: { target: SheetTarget; d: GameQuestions; onOpen: (at: string | null) => void }) {
  const [t] = useTable(target, d);
  const cast = new Map<string, QuestionFace>([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const qs = d.questions.filter((q) => onTable(d, q) && q.status === "open").sort((a, b) => Number(!!a.ticket) - Number(!!b.ticket));
  const { left, free } = t.left();
  const any = qs.some((q) => onIt(t.on(q.id)) > 0);
  return (
    <div data-bet-rows={target.leagueId} data-bets-left={left} data-bets-free={free}>
      <div className="flex items-end justify-between gap-3">
        <p className="min-w-0">
          <b className="type-num text-headline-card leading-[.9]">{n0(left)}</b>
          <span className="ml-2 text-body text-muted-foreground">{free ? `left, ${n0(free)} of it free` : "left to bet"}</span>
        </p>
      </div>
      <p className="mt-1.5 text-body-small text-muted-foreground">{any ? `Change them till ${untilOf(d)}` : free ? `The free ${n0(free)} are gone if they’re not used by ${d.untilWatching ? "the time you watch" : untilOf(d)}` : `Bets close ${d.untilWatching ? "when you watch" : untilOf(d)}`}</p>
      <ul className="mt-3 border-t border-border">
        {qs.map((q) => {
          const piles = t.on(q.id);
          const on = Object.entries(piles).filter(([, c]) => c.length);
          const all = q.ticket ? combos(q, qs, t, cast) : [];
          if (q.ticket && !all.length) return null;
          const line = on.map(([a, c]) => {
            const times = q.ticket ? (all.find((x) => x.id === a)?.times ?? 1) : timesOf(q, a);
            const n = onIt({ a: c });
            return { a, said: q.ticket ? `${n0(n)} on ${legsOf(a).length === 2 ? "both" : `all ${legsOf(a).length}`}` : `${n0(n)} on ${answerWords({ ...q, wager: null }, a, cast)}`, wins: q.odds === "pool" ? null : profit(n, times) };
          });
          const faces = ofNames(q) ? on.map(([a]) => (q.faces ?? []).find((f) => f.id === a) ?? cast.get(a)).filter((f): f is QuestionFace => !!f?.photo) : [];
          return (
            <li key={q.id} className="border-b border-border">
              <button type="button" data-bet-row={q.id} data-bet-on={onIt(piles)} onClick={() => onOpen(q.id)} className="nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{q.ticket ? tabOf(q) : q.ask}</b>
                  <small className="type-small mt-0.5 block text-muted-foreground">{line.length ? line.map((x) => `${x.said}${x.wins ? ` wins ${x.wins}` : ""}`).join(" · ") : "Nothing on it"}</small>
                </span>
                {faces.length > 0 && <span className="flex flex-none gap-1">{faces.map((f) => <Face key={f.id} src={f.photo} name={f.name} className="size-10 text-body" />)}</span>}
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <Btn wide tone={any ? "optional" : "must"} className="mt-4" data-bets-open onClick={() => onOpen(null)}>
        {any ? "Change your bets" : "Place your bets"}
      </Btn>
    </div>
  );
}
