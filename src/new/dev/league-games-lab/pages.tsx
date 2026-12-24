"use client";

// What opens from the Games tab (docs/design-round/league-games-spec.md): a week's sheet with everybody's picks on it, you and one friend game by game, the
// season, and the picks you still owe. Every way of the tab leads to these; each is one sentence said out loud.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Eye } from "lucide-react";
import { toast } from "../../ui/toast";
import { Btn } from "../../ui/parts";
import { teamField } from "../../sports/team-field";
import { aheadOf, begun, cameOf, clockOf, dayKey, dayOf, gameOf, gamesOf, gone, mayShow, pairOf, personOf, pickOf, raceOf, ranked, share, shortDay, splitOf, SPLITS, tally, winnerOf, wonBy, youFirst, type RealGame, type World } from "./model";
import { CAME_WORDS, Door, EndedList, Head, Held, Mark, PageBar, Seat, Steps, type Doing } from "./parts";

// ---------- a game's own line ----------

/** The two teams and how it ended: the winner in the ink, the other quiet; its hour while it's to come (`hour`: unless a heading over it says so);
 *  an eye while it's held from you. */
export function GameWords({ w, g, doing, hour = true }: { w: World; g: RealGame; doing?: Doing; hour?: boolean }) {
  const won = winnerOf(w, g);
  const held = begun(w, g) && w.held.includes(g.id);
  const rows = [
    [g.away, g.score?.[0]],
    [g.home, g.score?.[1]],
  ] as const;
  return (
    <span className={`grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center ${held ? "gap-x-0.5" : "gap-x-2"}`}>
      {rows.map(([id, n], i) => (
        <span key={id} className={`contents ${won && won !== "tie" && won !== id ? "text-muted-foreground" : ""}`}>
          <span className={`col-start-1 truncate text-body-small leading-[1.45] @max-[340px]:text-detail ${won === id ? "font-bold" : "font-medium"}`}>{w.teams[id].short}</span>
          {held ? (
            i === 0 &&
            (doing ? (
              <button type="button" data-show={g.id} aria-label={`Show ${w.teams[g.away].short} at ${w.teams[g.home].short}`} onClick={() => doing.show([g.id])} className="nd-press row-span-2 -mr-1.5 grid h-11 w-9 place-items-center rounded-[3px]">
                <Eye className="size-[18px] text-muted-foreground" aria-hidden />
              </button>
            ) : (
              <Held className="row-span-2 h-6 w-8" />
            ))
          ) : won ? (
            <b className="type-num text-right text-num-row">{n}</b>
          ) : (
            hour && i === 0 && <span className="row-span-2 whitespace-nowrap text-right text-detail text-muted-foreground">{clockOf(g.at)}</span>
          )}
        </span>
      ))}
    </span>
  );
}
/** What somebody said about a game: the team's letters, faded once it lost, ticked once it won, and a tie says so. */
export function Said({ w, who, g, size = "sm" }: { w: World; who: string; g: RealGame; size?: "xs" | "sm" | "md" }) {
  const p = pickOf(w, who, g.id);
  const name = personOf(w, who).name;
  if (!p || !mayShow(w, p)) return <span role="img" aria-label={`${name}: ${p ? "shows once it starts" : "no pick"}`} className="block h-[3px] w-3 rounded-full bg-foreground/[0.12]" />;
  const came = cameOf(w, p);
  const t = w.teams[p.side];
  return (
    <span role="img" aria-label={`${name}: ${t.short}, ${CAME_WORDS[came]}`} className="flex flex-col items-center">
      <Mark t={t} size={size} faded={came === "wrong" || came === "tie"} tick={came === "right"} />
      {came === "tie" && <span className="mt-0.5 text-badge leading-none text-muted-foreground">Tie</span>}
    </span>
  );
}

// ---------- everybody's picks on one sheet ----------

/** The heads of the sheet: each of you, and how many you got. You first, then the best, and a tap on a friend is you against them. */
function SheetHeads({ w, round, who, doing }: { w: World; round: string; who: string[]; doing: Doing }) {
  const best = Math.max(0, ...who.map((id) => tally(w, id, [round]).right));
  // Nothing picked: not yet, while they still could; after that nothing at all, since a nought reads as a bad week.
  const over = gone(w, [round]);
  return (
    <div className="flex items-start">
      <span className="min-w-0 flex-1 self-end pb-2.5 text-detail font-semibold text-muted-foreground">Picked right</span>
      {who.map((id) => {
        const p = personOf(w, id);
        const t = tally(w, id, [round]);
        const words = (
          <>
            <Seat p={p} size={34} />
            <span className={`mt-1.5 flex max-w-full items-center text-detail ${p.you ? "font-extrabold" : "font-semibold"}`}>
              <span className="truncate">{p.name}</span>
              {!p.you && <ChevronRight className="-mr-1 size-3.5 flex-none text-muted-foreground @max-[340px]:hidden" aria-hidden />}
            </span>
            {t.held && !t.of ? <Held className="mt-1.5 h-[22px] w-8" /> : t.picked ? <b className={`type-num mt-1.5 text-num-lead ${t.right === best && t.of ? "" : "text-foreground/60"}`}>{t.of ? t.right : t.picked}</b> : <span className="mt-1.5 h-[22px]" />}
            <span className="text-badge leading-[1.5] text-muted-foreground">{t.of ? `of ${t.of}` : t.held ? "hidden" : t.picked ? "picked" : over ? "\u00a0" : "not yet"}</span>
          </>
        );
        const cls = "flex w-(--cell) flex-none flex-col items-center pb-2.5 pt-3";
        return p.you ? (
          <span key={id} className={cls}>
            {words}
          </span>
        ) : (
          <button key={id} type="button" data-head={id} onClick={() => doing.go({ to: "pair", who: id, round })} className={`nd-press ${cls}`}>
            {words}
          </button>
        );
      })}
    </div>
  );
}
export function Sheet({ w, round, doing, first, picked = true }: { w: World; round: string; doing: Doing; /** Only the first few, the rest a tap on. */ first?: number; picked?: boolean }) {
  const [all, setAll] = useState(false);
  const order = youFirst(w, ranked(w, [round]).map((x) => x.p.id));
  // A team's name is never cut short: it keeps 122 px at 390, and you share what's left. Past four of you, you and whoever did best stand; the rest slide by.
  const n = order.length;
  const cell = n > 4 ? "52px" : `clamp(44px, calc((100cqw - 158px) / ${n}), 72px)`;
  const games = gamesOf(w, round, picked);
  // The first few: the ones you didn't all agree on, which is what there is to see.
  const split = (g: RealGame) => new Set(w.picks.filter((p) => p.game === g.id && mayShow(w, p)).map((p) => p.side)).size > 1;
  const few = first && !all ? [...games.filter(split), ...games.filter((g) => !split(g))].slice(0, first) : games;
  const shown = games.filter((g) => few.includes(g));
  /** What's said over a game: its day once it's been played, its day and its hour while it's to come. */
  const over = (g: RealGame) => (begun(w, g) ? (first || w.league.unit === "night" ? null : dayOf(g.at)) : `${dayOf(g.at).split(",")[0]}, ${clockOf(g.at)}`);
  const body = (
    <div style={{ ["--cell" as string]: cell, minWidth: n > 4 ? 158 + n * 52 : undefined }} className="px-3.5">
      <SheetHeads w={w} round={round} who={order} doing={doing} />
      {shown.map((g, i) => {
        const says = over(g);
        return (
          <div key={g.id} data-game={g.id}>
            {says && (i === 0 || over(shown[i - 1]) !== says) && <p className="type-label border-t border-border pb-1 pt-4 text-muted-foreground">{says}</p>}
            <div className="flex min-h-[58px] items-center border-t border-border py-1.5">
              <GameWords w={w} g={g} doing={doing} hour={false} />
              <span className="w-2 flex-none" />
              {order.map((id) => (
                <span key={id} className="grid w-(--cell) flex-none place-items-center">
                  <Said w={w} who={id} g={g} />
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
  return (
    <div data-sheet={round} className="@container overflow-hidden rounded-[4px] bg-card">
      <div className={n > 4 ? "overflow-x-auto [scrollbar-width:none]" : ""}>{body}</div>
      {first && games.length > first && (
        <button type="button" data-sheet-all aria-expanded={all} onClick={() => setAll((x) => !x)} className="nd-press flex min-h-12 w-full items-center justify-center gap-1.5 border-t border-border text-row font-bold">
          {all ? "Fewer" : `All ${games.length} games`}
          <ChevronDown className={`size-[18px] ${all ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
    </div>
  );
}
/** The rounds somebody here has picked in, or could: what the arrows step through. */
export const stepsOf = (w: World) => w.rounds.filter((r) => w.games.some((g) => g.round === r.key && (begun(w, g) ? w.picks.some((p) => p.game === g.id) : true)) && w.picks.some((p) => gameOf(w, p.game).round === r.key));

export function WeekPage({ w, round, doing }: { w: World; round: string; doing: Doing }) {
  const [at, setAt] = useState(round);
  const steps = stepsOf(w);
  const i = steps.findIndex((r) => r.key === at);
  const r = w.rounds.find((x) => x.key === at)!;
  return (
    <>
      <PageBar back="Games" title={r.label} onBack={doing.back} />
      <div className="px-2.5 pt-2">
        <Steps label={r.said === r.label ? r.label : r.said} prev={i > 0} next={i < steps.length - 1} onStep={(d) => setAt(steps[i + d].key)} />
      </div>
      <div className="px-4 pb-10 pt-2" key={at}>
        <Sheet w={w} round={at} doing={doing} />
        <EndedList w={w} round={at} go={doing.go} />
      </div>
    </>
  );
}

// ---------- you and a friend, game by game ----------

const BigCount = ({ w, id, rounds, best }: { w: World; id: string; rounds: string[] | null; best: boolean }) => {
  const t = tally(w, id, rounds);
  return t.held && !t.of ? (
    <Held className="h-10 w-14" />
  ) : !t.picked ? (
    <span className="pt-3 text-detail text-muted-foreground">No picks</span>
  ) : (
    <span className="flex flex-col items-center">
      <b className={`type-score text-headline ${best ? "" : "text-foreground/60"}`}>{t.right}</b>
      <span className="mt-1.5 text-detail text-muted-foreground">{`of ${t.of} right`}</span>
    </span>
  );
};
function PairRow({ w, g, them, doing }: { w: World; g: RealGame; them: string; doing: Doing }) {
  return (
    <div data-pair-game={g.id} className="flex min-h-[62px] items-center gap-3 border-t border-border py-2">
      <span className="relative z-0 grid w-12 flex-none place-items-center">
        <Said w={w} who={w.you} g={g} />
      </span>
      <GameWords w={w} g={g} doing={doing} />
      <span className="relative z-0 grid w-12 flex-none place-items-center">
        <Said w={w} who={them} g={g} />
      </span>
    </div>
  );
}
function PairGroup({ title, aside, games, ...row }: { title: string; aside?: string; games: RealGame[]; w: World; them: string; doing: Doing }) {
  if (!games.length) return null;
  return (
    <section className="mt-5" data-group={title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="type-head">{title}</h2>
        {aside && <span className="flex-none text-detail text-muted-foreground">{aside}</span>}
      </div>
      <div className="mt-2 rounded-[4px] bg-card px-1.5 [&>div:first-child]:border-t-0">
        {games.map((g) => (
          <PairRow key={g.id} g={g} {...row} />
        ))}
      </div>
    </section>
  );
}
/** You against somebody: the two counts, the games you split on first, then where you agreed, then the ones only one of you picked, then the season. */
export function PairBody({ w, them, round, doing }: { w: World; them: string; round: string; doing: Doing }) {
  const p = personOf(w, them);
  const you = personOf(w, w.you);
  const [a, b] = [tally(w, w.you, [round]), tally(w, them, [round])];
  const x = pairOf(w, them, round);
  const known = !w.held.length || a.of + b.of > 0;
  const rightOf = (who: string, games: RealGame[]) => `${games.filter((g) => cameOf(w, pickOf(w, who, g.id)!) === "right").length} right`;
  const row = { w, them, doing };
  return (
    <div data-pair={them}>
      <div className="flex items-center rounded-[4px] bg-card px-3 py-4">
        <span className="flex w-[72px] flex-none flex-col items-center">
          <Seat p={you} size={48} />
          <b className="type-row mt-2">You</b>
        </span>
        <span className="flex flex-1 items-start justify-around">
          <BigCount w={w} id={w.you} rounds={[round]} best={a.right >= b.right} />
          <BigCount w={w} id={them} rounds={[round]} best={b.right >= a.right} />
        </span>
        <span className="flex w-[72px] flex-none flex-col items-center">
          <Seat p={p} size={48} />
          <b className="type-row mt-2 max-w-full truncate">{p.name}</b>
        </span>
      </div>
      <PairGroup title="You picked differently" aside={known && x.differ.length ? `You got ${x.won[0]}, ${p.name} got ${x.won[1]}` : undefined} games={x.differ} {...row} />
      <PairGroup title="You picked the same" aside={known ? rightOf(w.you, x.same) : undefined} games={x.same} {...row} />
      <PairGroup title={`Only ${p.name} picked`} aside={known ? rightOf(them, x.onlyThem) : undefined} games={x.onlyThem} {...row} />
      <PairGroup title="Only you picked" aside={known ? rightOf(w.you, x.onlyYou) : undefined} games={x.onlyYou} {...row} />
      {!x.differ.length && !x.same.length && !x.onlyThem.length && !x.onlyYou.length && <p className="mt-6 text-row text-muted-foreground">{`Neither of you picked that ${w.league.unit}.`}</p>}
    </div>
  );
}
/** The season between the two of you: each round's two counts side by side (said over them while there's room), then how often each of you is right. */
export function PairSeason({ w, them, onRound }: { w: World; them: string; onRound: (key: string) => void }) {
  const race = raceOf(w);
  const [you, they] = [race.lines.find((l) => l.p.id === w.you), race.lines.find((l) => l.p.id === them)];
  const top = Math.max(1, ...(you?.each ?? []).map((t) => t.right), ...(they?.each ?? []).map((t) => t.right));
  const p = personOf(w, them);
  const said = race.rounds.length < 9;
  const bar = (n: number, of: number, mine: boolean) => (
    <span className={`flex flex-col items-center gap-1 ${of ? "" : "opacity-0"}`}>
      {said && <b className={`type-num text-num-row ${mine ? "" : "text-foreground/60"}`}>{n}</b>}
      <i className={`block rounded-[1px] ${said ? "w-3" : "w-[7px]"} ${mine ? "bg-foreground" : ""}`} style={{ height: Math.max(2, (n / top) * 64), ...(mine ? {} : { background: p.colour }) }} />
    </span>
  );
  return (
    <section className="mt-9">
      <Head aside={<span className="flex items-center gap-1.5 text-detail text-muted-foreground"><i className="size-2.5 rounded-[1px] bg-foreground" />You<i className="ml-1.5 size-2.5 rounded-[1px]" style={{ background: p.colour }} />{p.name}</span>}>All season</Head>
      <div className="mt-4 overflow-hidden rounded-[4px] bg-card">
        <p className="px-3.5 pt-3 text-body-small font-semibold">{`Right picks, ${w.league.unit} by ${w.league.unit}`}</p>
        <div className="flex items-end overflow-x-auto px-2 pt-3 [scrollbar-width:none]">
          {race.rounds.map((r, i) => (
            <button key={r.key} type="button" data-bar={r.key} aria-label={`${r.label}: you ${you?.each[i].right} of ${you?.each[i].of}, ${p.name} ${they?.each[i].right} of ${they?.each[i].of}`} onClick={() => onRound(r.key)} className="nd-press flex min-w-[23px] flex-1 flex-col items-center gap-1.5 pb-2.5">
              <span className={`flex items-end ${said ? "h-[88px] gap-1.5" : "h-[66px] gap-[2px]"}`}>
                {bar(you?.each[i].right ?? 0, you?.each[i].of ?? 0, true)}
                {bar(they?.each[i].right ?? 0, they?.each[i].of ?? 0, false)}
              </span>
              <span className="text-badge text-muted-foreground">{i || race.rounds.length > 8 || w.league.unit === "night" ? r.short : r.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 overflow-hidden rounded-[4px] bg-card">
        <SplitTable w={w} who={[w.you, them]} />
      </div>
    </section>
  );
}
/** How often each of you is right, a question a line, everybody on one scale. One of you is lit where they're clearly ahead, and nobody where it's close. */
export function SplitTable({ w, who }: { w: World; who: string[] }) {
  const cell = "w-[72px] flex-none text-right";
  const line = (name: string, of: (id: string) => { right: number; of: number }) => {
    const xs = who.map((id) => ({ id, ...of(id) }));
    const best = aheadOf(xs);
    return (
      <div key={name} className="flex min-h-[56px] items-center border-t border-border px-3.5 py-2">
        <span className="min-w-0 flex-1 text-pretty text-body-small font-semibold leading-tight">{name}</span>
        {xs.map((x) => (
          <span key={x.id} className={cell}>
            <b className={`type-num block text-num ${!best || x.id === best ? "" : "text-foreground/60"}`}>{x.of ? `${share(x)}%` : ""}</b>
            <span className="text-badge text-muted-foreground">{x.of ? `${x.right} of ${x.of}` : "none"}</span>
          </span>
        ))}
      </div>
    );
  };
  return (
    <div data-splits>
      <div className="flex items-baseline px-3.5 pb-1.5 pt-3">
        <span className="min-w-0 flex-1 text-body-small font-semibold">How often we’re right</span>
        {who.map((id) => (
          <span key={id} className={`${cell} truncate text-detail font-semibold`}>
            {personOf(w, id).name}
          </span>
        ))}
      </div>
      {line("Every pick", (id) => tally(w, id, null))}
      {SPLITS.map((s) => line(s.name, (id) => splitOf(w, id, s.id)))}
    </div>
  );
}
export function PairPage({ w, who, round, doing }: { w: World; who: string; round: string | null; doing: Doing }) {
  const steps = stepsOf(w);
  const [at, setAt] = useState(round ?? steps[steps.length - 1]?.key);
  const i = steps.findIndex((r) => r.key === at);
  const r = w.rounds.find((x) => x.key === at);
  const name = personOf(w, who).name;
  // Opened from their season's number: at the season.
  const season = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!round) requestAnimationFrame(() => season.current?.scrollIntoView({ block: "start" }));
  }, [round]);
  return (
    <>
      <PageBar back="Games" title={`You and ${name}`} onBack={doing.back} />
      <div className="px-2.5 pt-2">
        <Steps label={r?.said ?? ""} prev={i > 0} next={i < steps.length - 1} onStep={(d) => setAt(steps[i + d].key)} />
      </div>
      <div className="px-4 pb-12 pt-1">
        <PairBody key={at} w={w} them={who} round={at} doing={doing} />
        <div ref={season} className="scroll-mt-[calc(var(--lab-top,0px)+56px)]">
          <PairSeason w={w} them={who} onRound={(k) => (setAt(k), window.scrollTo({ top: 0, behavior: "smooth" }))} />
        </div>
      </div>
    </>
  );
}

// ---------- the season ----------

/** Everybody's right picks added up, week by week, each line from where they started. */
export function Race({ w }: { w: World }) {
  const { rounds, lines } = raceOf(w);
  if (rounds.length < 2) return null;
  const [W, H, R] = [358, 200, 74];
  const pts = lines.map((l) => ({ l, ys: l.at }));
  const hi = Math.max(1, ...pts.flatMap((x) => x.ys));
  const x = (i: number) => 14 + (i / (rounds.length - 1)) * (W - R - 18);
  const y = (n: number) => 12 + (1 - n / hi) * (H - 42);
  // The names at the lines' ends, each with room.
  const ends = pts.map((p) => ({ p, at: y(p.ys[p.ys.length - 1]) })).sort((a, b) => a.at - b.at);
  ends.forEach((e, i) => (e.at = i ? Math.max(e.at, ends[i - 1].at + 23) : Math.max(e.at, 14)));
  // ...and the lot of them back up by half of what that moved them, so each stays near its line.
  const last = ends[ends.length - 1];
  const down = last ? (last.at - y(last.p.ys[last.p.ys.length - 1])) / 2 : 0;
  const up = Math.max(down, (last?.at ?? 0) - (H - 22));
  ends.forEach((e) => (e.at -= Math.min(up, Math.max(0, ends[0].at - 14))));
  return (
    <div data-race className="overflow-hidden rounded-[4px] bg-card">
      <p className="px-3.5 pb-2 pt-3 text-body-small font-semibold">Right picks, added up</p>
      <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`The season so far: ${ends.map((e) => `${e.p.l.p.name} ${e.p.l.at[e.p.l.at.length - 1]}`).join(", ")}`}>
        {[...pts].sort((a, b) => Number(!!a.l.p.you) - Number(!!b.l.p.you)).map((p) => (
          <polyline key={p.l.p.id} fill="none" stroke={p.l.p.you ? "#fff" : p.l.p.colour} strokeWidth={p.l.p.you ? 3.5 : 2.5} strokeLinejoin="round" strokeLinecap="round" points={p.ys.map((n, i) => (i < p.l.from ? null : `${x(i).toFixed(1)},${y(n).toFixed(1)}`)).filter(Boolean).join(" ")} />
        ))}
        {rounds.map((r, i) => (i === 0 ? <text key={r.key} x={10} y={H - 6} textAnchor="start" fontSize={11} fill="var(--muted-foreground)">{w.league.unit === "week" ? r.label : r.short}</text> : rounds.length < 8 || (i > 2 && i % 2 === (rounds.length - 1) % 2) ? <text key={r.key} x={x(i)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">{r.short}</text> : null))}
      </svg>
      {ends.map((e) => (
        <span key={e.p.l.p.id} className="absolute right-3 flex -translate-y-1/2 items-center gap-2" style={{ top: `${(e.at / H) * 100}%` }}>
          <Seat p={e.p.l.p} size={20} />
          <b className="type-num w-8 text-right text-body">{e.p.l.at[e.p.l.at.length - 1]}</b>
        </span>
      ))}
      </div>
    </div>
  );
}
/** Who won each week: their face over its number, both where they were level; a tap is that week. */
export function WeeksWon({ w, doing }: { w: World; doing: Doing }) {
  const { rounds } = raceOf(w);
  if (rounds.length < 2) return null;
  const won = rounds.map((r) => ({ r, who: wonBy(w, r.key) }));
  const most = Math.min(3, Math.max(1, ...won.map((x) => x.who.length)));
  const size = rounds.length > 12 ? 19 : 24;
  return (
    <div data-weeks-won className="mt-3 rounded-[4px] bg-card px-2 pb-1 pt-3">
      <p className="px-1.5 text-body-small font-semibold">{`Who won each ${w.league.unit}`}</p>
      <div className="flex overflow-x-auto pt-2 [scrollbar-width:none]">
        {won.map(({ r, who }) => (
          <button key={r.key} type="button" data-week-won={r.key} aria-label={`${r.label}: ${who.length ? who.map((p) => p.name).join(" and ") : "nobody"}`} onClick={() => doing.go({ to: "week", round: r.key })} className="nd-press flex min-w-[22px] flex-1 flex-col items-center justify-end gap-1 pb-2">
            <span className="flex flex-col items-center justify-end gap-[3px]" style={{ minHeight: most * (size + 3) }}>
              {who.slice(0, 3).map((p) => <Seat key={p.id} p={{ ...p, you: undefined }} size={size} />)}
            </span>
            <span className="text-badge text-muted-foreground">{r.short}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
export function SeasonBody({ w, doing }: { w: World; doing: Doing }) {
  const order = youFirst(w, ranked(w, null).map((x) => x.p.id));
  const few = order.slice(0, 3);
  const [who, setWho] = useState(few);
  return (
    <>
      <Race w={w} />
      <WeeksWon w={w} doing={doing} />
      {order.length > 3 && (
        <div className="mt-6 flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Who to compare">
          {order.filter((id) => id !== w.you).map((id) => {
            const on = who.includes(id);
            return (
              <button key={id} type="button" data-compare={id} aria-pressed={on} onClick={() => setWho([w.you, id, ...who.filter((x) => x !== w.you && x !== id)].slice(0, 3))} className={`nd-press flex h-11 flex-none items-center gap-2 rounded-[3px] px-3 text-body-small font-semibold ${on ? "chosen" : "bg-card"}`}>
                <Seat p={personOf(w, id)} size={22} />
                {personOf(w, id).name}
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-3 overflow-hidden rounded-[4px] bg-card">
        <SplitTable w={w} who={who} />
      </div>
      <div className="mt-3 overflow-hidden rounded-[4px] bg-card [&>button:first-child]:border-t-0">
        {order.filter((id) => id !== w.you).slice(0, 5).map((id) => (
          <Door key={id} data={`pair-${id}`} onClick={() => doing.go({ to: "pair", who: id, round: null })}>
            <span className="flex items-center gap-2.5">
              <Seat p={personOf(w, id)} size={26} />
              {`You and ${personOf(w, id).name}, game by game`}
            </span>
          </Door>
        ))}
      </div>
    </>
  );
}
export const SeasonPage = ({ w, doing }: { w: World; doing: Doing }) => (
  <>
    <PageBar back="Games" title="Our season" onBack={doing.back} />
    <div className="px-4 pb-12 pt-4">
      <SeasonBody w={w} doing={doing} />
    </div>
  </>
);

// ---------- the picks you owe ----------

/** One game to pick: two halves, each its team's colour, a tap on one is your pick and it's saved. */
function PickRow({ w, g, side, onPick }: { w: World; g: RealGame; side: string | null; onPick: (side: string | null) => void }) {
  const shut = begun(w, g);
  const half = (id: string, left: boolean): ReactNode => {
    const t = w.teams[id];
    const on = side === id;
    return (
      <button key={id} type="button" data-side={id} disabled={shut} aria-pressed={on} aria-label={on ? `Your pick: ${t.short}. Tap to take it back` : `Pick ${t.short}`} onClick={() => onPick(on ? null : id)} className={`relative flex min-h-[62px] min-w-0 flex-1 items-center gap-2.5 px-3 ${left ? "text-left" : "flex-row-reverse text-right"}`} style={{ background: teamField(t.color, on ? "lit" : "rest"), opacity: side && !on ? 0.55 : 1, boxShadow: on ? "inset 0 3px 0 #fff" : undefined }}>
        <Mark t={t} size="sm" />
        <span className="min-w-0">
          <b className="type-caption block truncate text-body text-white">{t.short}</b>
          {on ? <span className="mt-1 block text-badge font-bold uppercase tracking-[.08em] text-white">Your pick</span> : g.fav?.team === id ? <span className="mt-1 block text-badge text-white/75">{`Favored by ${g.fav.by}`}</span> : null}
        </span>
      </button>
    );
  };
  return (
    <div data-pick={g.id} className="overflow-hidden rounded-[4px]">
      <div className="flex gap-[3px]">
        {half(g.away, true)}
        {half(g.home, false)}
      </div>
    </div>
  );
}
export function PicksPage({ w, round, onPick, onFavorites, doing }: { w: World; round: string; onPick: (game: string, side: string | null) => void; onFavorites: () => void; doing: Doing }) {
  const r = w.rounds.find((x) => x.key === round)!;
  const games = gamesOf(w, round).filter((g) => !begun(w, g));
  const mine = (g: RealGame) => pickOf(w, w.you, g.id)?.side ?? null;
  const n = games.filter(mine).length;
  const days = [...new Set(games.map((g) => dayKey(g.at)))];
  return (
    <>
      <PageBar back="Games" title={r.label} onBack={doing.back} />
      <div className="px-4 pb-28 pt-4" data-picks-page>
        <div className="flex items-end justify-between gap-3">
          <p className="type-section">Tap who wins</p>
          {n < games.length && (
            <button type="button" data-favorites onClick={onFavorites} className="nd-press -my-2 flex h-11 items-center text-body-small font-bold underline underline-offset-[3px]">
              Pick the favored teams
            </button>
          )}
        </div>
        {days.map((d) => {
          const xs = games.filter((g) => dayKey(g.at) === d);
          return (
            <section key={d}>
              <p className="type-label pb-2 pt-5 text-muted-foreground">{dayOf(xs[0].at)}</p>
              <div className="flex flex-col gap-2">
                {xs.map((g, i) => (
                  <div key={g.id}>
                    {(i === 0 || xs[i - 1].at !== g.at) && <p className="pb-1.5 pt-1 text-detail font-semibold">{`${clockOf(g.at)}${g.net ? `, ${g.net}` : ""}`}</p>}
                    <PickRow w={w} g={g} side={mine(g)} onPick={(side) => onPick(g.id, side)} />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <div className="nd-fixed-x fixed bottom-0 z-30 flex items-center gap-4 border-t border-border bg-background px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 shadow-bar">
        <span aria-live="polite" className="min-w-0 flex-1">
          <b className="type-num text-num">{n}</b>
          <span className="text-row text-muted-foreground">{` of ${games.length} picked`}</span>
          <span className="block text-detail text-muted-foreground">{n ? "Saved as you tap" : `The first game starts ${shortDay(games[0].at)} ${clockOf(games[0].at)}`}</span>
        </span>
        {n > 0 && (
          <Btn tone={n === games.length ? "must" : "optional"} data-done onClick={() => (doing.back(), toast(n === games.length ? `All ${n} picked` : `${n} picked, ${games.length - n} to go`))} className="px-6">
            Done
          </Btn>
        )}
      </div>
    </>
  );
}
