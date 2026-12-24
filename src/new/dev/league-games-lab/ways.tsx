"use client";

// The Games tab three ways (docs/design-round/league-games-spec.md). Same facts, same words, same parts; what the page is built around is what differs:
//   sheet   the week's football games, and everybody's pick on each      "Everybody's picks on one sheet."
//   rooms   what you came to do                                          "Play, how we did, the season."
//   table   us                                                           "How we're all doing, and what's on."

import { useState } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Pictogram } from "../../couch/gallery-bold/icons";
import { bestOf, begun, clockOf, gameOf, gamesOf, gone, inOrder, mayShow, pairOf, personOf, pickOf, ranked, tally, whenWord, winnerOf, youFirst, type RealGame, type World } from "./model";
import { Count, Due, EndedList, Head, Held, Mark, NightCard, NightRow, PageBar, PlayList, Seat, Seats, ShowAll, Steps, type Doing } from "./parts";
import { GameWords, Race, Said, SeasonBody, Sheet, SplitTable, stepsOf, WeeksWon } from "./pages";

type Props = { w: World; doing: Doing };

/** The one place a game starts, beside the list of what's on. */
const StartBeside = ({ doing }: { doing: Doing }) => (
  <button type="button" data-start onClick={() => doing.go({ to: "start" })} className="nd-press -my-2 flex h-11 flex-none items-center gap-1.5 rounded-[3px] bg-card px-3 text-row font-bold outline-1 -outline-offset-1 outline-edge">
    <Plus className="size-[18px]" aria-hidden />
    Start a game
  </button>
);
/** What's on: the next night we watch together, then our games, each by how long it lasts. */
export function Playing({ w, doing, yellow = false, start = true }: Props & { yellow?: boolean; start?: boolean }) {
  const nights = w.nights.filter((n) => n.state === "before");
  const named = nights.filter((n) => n.occasion);
  if (w.shut && !w.playing.length) return null;
  return (
    <section className="px-4 pt-8" data-playing>
      <Head aside={start ? <StartBeside doing={doing} /> : undefined}>What’s on</Head>
      <div className="mt-4 flex flex-col gap-3">
        {named.length < 2 && nights.map((n) => <NightCard key={n.id} w={w} n={n} doing={doing} yellow={yellow} />)}
        <PlayList w={w} doing={doing} />
        {!nights.length && !w.playing.length && !w.nights.length && <p className="text-row text-muted-foreground">Nothing yet.</p>}
      </div>
    </section>
  );
}
/** A day with a name: said once, over its game or its games. One game stands at the matchup's own size; of several, the one between two of your teams is
 *  the tall one. */
const occasionOf = (w: World) => {
  const ns = w.nights.filter((n) => n.state === "before" && n.occasion);
  return ns.length && !w.nights.some((n) => n.state === "over") && (ns.length > 1 || bigDay(w)) ? ns : null;
};
function Occasion({ w, doing }: Props) {
  const ns = occasionOf(w);
  if (!ns) return null;
  const ours = (id: string) => w.people.filter((p) => p.team && [gameOf(w, id).away, gameOf(w, id).home].includes(p.team)).length > 1;
  return (
    <section className="px-4 pt-7" data-occasion={ns[0].occasion}>
      <Head>{ns[0].occasion}</Head>
      <div className="mt-4">
        {ns.length === 1 ? (
          <NightCard w={w} n={ns[0]} doing={doing} big />
        ) : (
          <div className="overflow-hidden rounded-[4px] bg-card">
            {ns.map((n) => <NightRow key={n.id} w={w} n={n} doing={doing} tall={ours(n.game)} />)}
          </div>
        )}
      </div>
    </section>
  );
}
/** A night that's on now leads the page, and has its one yellow. */
const OnNow = ({ w, doing }: Props) => {
  const n = w.nights.find((x) => x.state === "on");
  return n ? (
    <section className="px-4 pt-4">
      <NightCard w={w} n={n} doing={doing} yellow />
    </section>
  ) : null;
};

// ---------- the table: us ----------

const MOST = 5;
/** Games a friend has still to pick of the round that's due, once they've begun on it: never which. */
const leftOf = (w: World, id: string) => {
  if (!w.due || id === w.you) return 0;
  const all = gamesOf(w, w.due.round);
  const [mine, open] = [all.filter((g) => pickOf(w, id, g.id)), all.filter((g) => !begun(w, g))];
  return mine.length ? open.filter((g) => !mine.includes(g)).length : 0;
};
/** What a column's games are called, on the way to them. */
const gamesWords = (label: string) => (/^The /.test(label) ? `${label} so far` : `${label}’s games`);
export function OurTable({ w, doing }: Props) {
  const [all, setAll] = useState(false);
  const order = inOrder(w);
  // On a big couch: the best few and you, the rest a tap on.
  const top = order.slice(0, MOST - 1);
  const few = order.length > MOST + 1 && !all ? [...top, ...(top.some((p) => p.you) ? order.slice(MOST - 1, MOST) : order.filter((p) => p.you))] : order;
  // Three columns: "9" stands over "of 15", so a name keeps its room.
  const tight = w.cols.length > 2;
  const wide = (c: World["cols"][number]) => (tight ? (c.rounds ? 62 : 56) : 84);
  // Where a tap on somebody goes: the first round with something decided. A tap on a number goes to that number's own games.
  const latest = w.cols.filter((c) => c.rounds).find((c) => order.some((p) => tally(w, p.id, c.rounds).of > 0 || tally(w, p.id, c.rounds).held > 0)) ?? null;
  const keyOf = (c: World["cols"][number]) => c.rounds?.[c.rounds.length - 1] ?? null;
  return (
    <section className="px-4 pt-8" data-table>
      <Head>How we’re doing</Head>
      <div className="@container mt-4 overflow-hidden rounded-[4px] bg-card">
        <div className={`flex h-10 items-center pr-[38px] font-semibold text-muted-foreground ${tight ? "text-badge" : "text-detail"}`}>
          <span className="min-w-0 flex-1 truncate pl-3.5">Picked right</span>
          {w.cols.map((c) => (
            <span key={c.key} className="flex-none whitespace-nowrap text-right" style={{ width: wide(c) }}>
              {c.label}
            </span>
          ))}
        </div>
        {few.map((p) => {
          const to = (c: World["cols"][number] | null) => () => {
            const round = c ? keyOf(c) : null;
            doing.go(p.you ? (round ? { to: "week", round } : { to: "season" }) : { to: "pair", who: p.id, round });
          };
          const left = leftOf(w, p.id);
          return (
            <div key={p.id} className="flex items-stretch border-t border-border pr-2.5">
              <button type="button" data-row={p.id} onClick={to(latest)} className="nd-press flex min-h-[62px] min-w-0 flex-1 items-center gap-3 pl-3.5 text-left">
                <Seat p={p} size={36} />
                <span className="min-w-0">
                  <span className={`block truncate text-body ${p.you ? "font-extrabold" : "font-semibold"}`}>{p.name}</span>
                  {left > 0 && (
                    <span className="block whitespace-nowrap text-badge text-muted-foreground">
                      {left}
                      <span className="@max-[340px]:hidden"> left</span> to pick
                    </span>
                  )}
                </span>
              </button>
              {w.cols.map((c) => {
                const t = tally(w, p.id, c.rounds);
                const held = t.held > 0 && !t.of;
                // The best of a week stands out. Nobody does over the season, where some of you have picked twice as many.
                const lit = !c.rounds || (t.of > 0 && t.right === bestOf(w, c.rounds));
                return (
                  <button key={c.key} type="button" data-cell={`${p.id}-${c.key}`} aria-label={`${p.name}, ${c.label}: ${held ? "hidden" : t.of ? `${t.right} of ${t.of}` : "not yet"}`} onClick={to(c)} className="nd-press flex flex-none items-center justify-end" style={{ width: wide(c) }}>
                    {held ? (
                      <Held className="h-6 w-11" />
                    ) : !t.of && c.rounds && gone(w, c.rounds) ? null : tight && t.of ? (
                      <span className="flex flex-col items-end">
                        <b className={`type-num ${c.rounds ? "text-num-lead" : "text-num"} ${lit ? "" : "text-foreground/60"}`}>{t.right}</b>
                        <span className="mt-1 text-badge leading-none text-muted-foreground">{`of ${t.of}`}</span>
                      </span>
                    ) : (
                      <Count n={t.right} of={t.of} best={lit} size={c.rounds ? "text-num-lead" : "text-num"} />
                    )}
                  </button>
                );
              })}
              <button type="button" tabIndex={-1} aria-hidden onClick={to(latest)} className="grid w-7 flex-none place-items-center justify-items-end">
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </div>
          );
        })}
        {few.length < order.length && (
          <button type="button" data-all-people onClick={() => setAll(true)} className="nd-press flex min-h-12 w-full items-center justify-center gap-1.5 border-t border-border text-row font-bold">
            {`All ${order.length} of you`}
            <ChevronDown className="size-[18px]" aria-hidden />
          </button>
        )}
        <ShowAll w={w} doing={doing} label="Show this week’s scores" />
        <div className="flex border-t border-border">
          {latest && (
            <button type="button" data-game-by-game onClick={() => doing.go({ to: "week", round: keyOf(latest)! })} className="nd-press flex min-h-12 flex-[1.15] items-center justify-between gap-1 px-3.5 py-1.5 text-left text-row font-semibold leading-tight">
              {gamesWords(latest.label)}
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          )}
          <button type="button" data-season onClick={() => doing.go({ to: "season" })} className="nd-press flex min-h-12 flex-1 items-center justify-between gap-1 border-l border-border px-3.5 text-row font-semibold">
            All season
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}
/** Before anybody's picked: that, and somebody to ask. */
const NobodyYet = ({ w, doing }: Props) => (
  <section className="px-4 pt-8" data-nobody>
    <Head>How we’re doing</Head>
    <div className="mt-4 flex items-center gap-3 rounded-[4px] bg-card px-3.5 py-3.5">
      <Seat p={personOf(w, w.you)} size={38} />
      <span className="min-w-0 flex-1 text-body font-semibold">Nobody’s picked yet</span>
      <button type="button" data-ask="friend" onClick={() => doing.go({ to: "ask", night: w.nights[0]?.id ?? "" })} className="nd-press h-11 flex-none rounded-[3px] px-3 text-row font-bold outline-1 -outline-offset-1 outline-edge">
        Ask a friend
      </button>
    </div>
  </section>
);
/** The season has a big day: it stands over everything else. */
const bigDay = (w: World) => w.nights.length === 1 && /^(Super Bowl|World Series)/.test(w.nights[0].occasion ?? "");
export function TableTab({ w, doing }: Props) {
  const on = w.nights.some((n) => n.state === "on");
  // A day with a name leads: over the pick it asks for where it's the one game, under it where the day has more to pick.
  if (occasionOf(w))
    return (
      <div className="pb-28" data-way="table">
        {!bigDay(w) && <Due w={w} go={doing.go} />}
        <Occasion w={w} doing={doing} />
        {bigDay(w) && <div className="pt-3"><Due w={w} go={doing.go} /></div>}
        <OurTable w={w} doing={doing} />
        <Playing w={{ ...w, nights: [] }} doing={doing} />
      </div>
    );
  return (
    <div className="pb-28" data-way="table">
      <OnNow w={w} doing={doing} />
      <Due w={w} go={doing.go} quiet={on} />
      {w.cols.length ? <OurTable w={w} doing={doing} /> : <NobodyYet w={w} doing={doing} />}
      <Playing w={w} doing={doing} />
    </div>
  );
}

// ---------- the sheet: the week's games ----------

/** The weeks in a row, then the season; the one you're on lifted. */
function Weeks({ w, at, onAt }: { w: World; at: string; onAt: (k: string) => void }) {
  const steps = stepsOf(w);
  const next = w.rounds.find((r) => r.key === w.due?.round && !steps.some((s) => s.key === r.key));
  const xs = [...steps.slice(-5), ...(next ? [next] : []), { key: "season", said: "Season" }];
  return (
    <div className="flex gap-1.5 overflow-x-auto px-4 pt-4 [scrollbar-width:none]" role="group" aria-label="Which week" ref={(el) => { if (el && !el.dataset.set) { el.dataset.set = "1"; el.scrollLeft = el.scrollWidth; } }}>
      {xs.map((r) => (
        <button key={r.key} type="button" data-chip={r.key} aria-pressed={at === r.key} onClick={() => onAt(r.key)} className={`nd-press h-11 flex-none rounded-[3px] px-3.5 text-row font-semibold ${at === r.key ? "chosen" : "bg-card text-muted-foreground"}`}>
          {r.said}
        </button>
      ))}
    </div>
  );
}
export function SheetTab({ w, doing }: Props) {
  const steps = stepsOf(w);
  const [at, setAt] = useState(steps[steps.length - 1]?.key ?? w.due?.round ?? "season");
  const on = w.nights.some((n) => n.state === "on");
  return (
    <div className="pb-28" data-way="sheet">
      <OnNow w={w} doing={doing} />
      {bigDay(w) && <Occasion w={w} doing={doing} />}
      <Due w={w} go={doing.go} quiet={on} />
      {!bigDay(w) && <Occasion w={w} doing={doing} />}
      <Weeks w={w} at={at} onAt={setAt} />
      <div className="px-4 pt-3" key={at}>
        {at === "season" ? <SeasonBody w={w} doing={doing} /> : <Sheet w={w} round={at} doing={doing} first={3} picked={steps.some((r) => r.key === at)} />}
        {w.held.length > 0 && at !== "season" && (
          <div className="mt-2 overflow-hidden rounded-[4px] bg-card [&>button]:border-t-0">
            <ShowAll w={w} doing={doing} label="Show this week’s scores" />
          </div>
        )}
      </div>
      <Playing w={occasionOf(w) ? { ...w, nights: [] } : w} doing={doing} />
    </div>
  );
}
/** You and a friend on the sheet: their column and yours, the games you split on first. */
export function PairOnSheet({ w, who, round, doing }: Props & { who: string; round: string }) {
  const x = pairOf(w, who, round);
  const [a, b] = [tally(w, w.you, [round]), tally(w, who, [round])];
  const p = personOf(w, who);
  const groups: [string, RealGame[]][] = [["You picked differently", x.differ], ["You picked the same", x.same], [`Only ${p.name} picked`, x.onlyThem], ["Only you picked", x.onlyYou]];
  const cols = [
    { p: personOf(w, w.you), t: a, best: a.right >= b.right },
    { p, t: b, best: b.right >= a.right },
  ];
  return (
    <>
      <PageBar back="Games" title={`You and ${p.name}`} onBack={doing.back} />
      <div className="px-4 pb-12 pt-4">
        <div className="rounded-[4px] bg-card px-3.5">
          <div className="flex items-end">
            <span className="min-w-0 flex-1 pb-2.5">
              <b className="type-head block">{w.rounds.find((r) => r.key === round)?.said}</b>
              <span className="mt-1 block text-detail font-semibold text-muted-foreground">Picked right</span>
            </span>
            {cols.map(({ p: q, t, best }) => (
              <span key={q.id} className="flex w-[72px] flex-none flex-col items-center pb-2.5 pt-3">
                <Seat p={q} size={38} />
                <b className="mt-1.5 text-detail">{q.name}</b>
                <b className={`type-num mt-1.5 text-headline-card ${best ? "" : "text-foreground/60"}`}>{t.right}</b>
                <span className="text-badge leading-[1.5] text-muted-foreground">of {t.of}</span>
              </span>
            ))}
          </div>
          {groups.filter(([, xs]) => xs.length).map(([title, xs]) => (
            <div key={title}>
              <p className="type-label border-t border-border pb-1.5 pt-4 text-muted-foreground">{title}</p>
              {xs.map((g) => (
                <div key={g.id} className="flex min-h-[58px] items-center border-t border-border py-1.5">
                  <GameWords w={w} g={g} doing={doing} />
                  <span className="w-2" />
                  {cols.map(({ p: q }) => (
                    <span key={q.id} className="grid w-[72px] flex-none place-items-center">
                      <Said w={w} who={q.id} g={g} />
                    </span>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

// ---------- three rooms ----------

export type Room = "play" | "did" | "season";
const ROOMS: [Room, string][] = [["play", "Play"], ["did", "How we did"], ["season", "Season"]];
const LONGS = [
  ["night", "s-squares", "Tonight", "Squares, a quick draft, over or under"],
  ["week", "confidence", "This week", "Rank your picks, or draft three players"],
  ["season", "fantasy", "All season", "Draft a team, face a friend each week"],
] as const;
/** A game with everybody's face on the line of the team they picked, as a scoreboard with us on it: ticked where the team won. */
function FacesRow({ w, g, who, doing }: Props & { g: RealGame; who: string[] }) {
  const won = winnerOf(w, g);
  const held = begun(w, g) && w.held.includes(g.id);
  const day = whenWord(g.at, w.now);
  return (
    <div data-faces={g.id} className="border-t border-border px-3.5 py-2">
      {[g.away, g.home].map((id, i) => {
        const here = who.filter((x) => {
          const p = pickOf(w, x, g.id);
          return p && mayShow(w, p) && p.side === id;
        });
        const lost = won && won !== "tie" && won !== id;
        return (
          <div key={id} className="flex min-h-[34px] items-center gap-2.5">
            <Mark t={w.teams[id]} faded={!!lost} />
            <span className={`min-w-0 flex-1 truncate text-row ${won === id ? "font-bold" : lost ? "text-muted-foreground" : "font-medium"}`}>{w.teams[id].short}</span>
            {won === "tie" && i === 1 && <span className="text-detail text-muted-foreground">Tie</span>}
            <span className={lost ? "opacity-45" : won === "tie" ? "opacity-70" : ""}>
              <Seats w={w} ids={here} size={24} max={5} tick={won === id} />
            </span>
            {begun(w, g) ? (
              <b className={`type-num w-8 flex-none text-right text-num ${lost ? "text-muted-foreground" : ""}`}>{won ? g.score?.[i] : ""}</b>
            ) : (
              i === 0 && <span className="flex-none text-right text-detail text-muted-foreground">{`${/^To(night|day)$/.test(day) ? "" : day === "Tomorrow" ? "Tomorrow " : `${day.slice(0, 3)} `}${clockOf(g.at)}`}</span>
            )}
          </div>
        );
      })}
      {held && (
        <button type="button" data-show={g.id} onClick={() => doing.show([g.id])} className="nd-press flex h-11 items-center text-body-small font-semibold underline underline-offset-[3px]">
          Show the score
        </button>
      )}
    </div>
  );
}
function DidRoom({ w, doing, who }: Props & { who?: string }) {
  const steps = stepsOf(w);
  const [at, setAt] = useState(steps[steps.length - 1]?.key ?? "");
  const i = steps.findIndex((r) => r.key === at);
  if (i < 0) return <p className="px-4 pt-8 text-row text-muted-foreground">Nobody’s picked yet.</p>;
  const order = ranked(w, [at]).filter((x) => (who ? x.p.you || x.p.id === who : x.t.picked > 0));
  const best = bestOf(w, [at]);
  const ids = youFirst(w, order.map((x) => x.p.id));
  const x = who ? pairOf(w, who, at) : null;
  const groups: [string | null, RealGame[]][] = x
    ? [["You picked differently", x.differ], ["You picked the same", x.same], [`Only ${personOf(w, who!).name} picked`, x.onlyThem], ["Only you picked", x.onlyYou]]
    : [[null, gamesOf(w, at, true)]];
  return (
    <div className="px-4 pt-3">
      <div className="-mx-1.5">
        <Steps label={steps[i].said} prev={i > 0} next={i < steps.length - 1} onStep={(d) => setAt(steps[i + d].key)} />
      </div>
      <div className="mt-2 overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0">
        {order.map(({ p, t }) => (
          <button key={p.id} type="button" data-row={p.id} disabled={!!p.you || !!who} onClick={() => doing.go({ to: "pair", who: p.id, round: at })} className="nd-press flex min-h-[62px] w-full items-center gap-3 border-t border-border px-3.5 text-left">
            <Seat p={p} size={38} />
            <span className={`min-w-0 flex-1 text-body ${p.you ? "font-extrabold" : "font-semibold"}`}>{p.name}</span>
            {t.held && !t.of ? <Held className="h-6 w-11" /> : <Count n={t.right} of={t.of} best={t.right === best} right />}
            {!who && <ChevronRight className={`size-4 text-muted-foreground ${p.you ? "opacity-0" : ""}`} aria-hidden />}
          </button>
        ))}
        <ShowAll w={w} doing={doing} label="Show this week’s scores" />
      </div>
      {groups.filter(([, xs]) => xs.length).map(([title, xs]) => (
        <div key={title ?? "all"}>
          {title && <h2 className="type-head mt-5">{title}</h2>}
          <div className={`${title ? "mt-2" : "mt-3"} overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0`}>
            {xs.map((g) => (
              <FacesRow key={g.id} w={w} g={g} who={ids} doing={doing} />
            ))}
          </div>
        </div>
      ))}
      {!who && <EndedList w={w} round={at} go={doing.go} />}
    </div>
  );
}
/** The day the next game's on: what a quick game is for. */
const nextDay = (w: World) => {
  const next = w.games.filter((g) => !begun(w, g)).sort((a, b) => a.at.localeCompare(b.at))[0];
  return next ? whenWord(next.at, w.now) : "Tonight";
};
export function RoomsTab({ w, doing, room, onRoom }: Props & { room: Room; onRoom: (r: Room) => void }) {
  const on = w.nights.some((n) => n.state === "on");
  const nights = w.nights.filter((n) => n.state === "before");
  return (
    <div className="pb-28" data-way="rooms">
      <div role="tablist" aria-label="Games" className="mx-4 mt-4 flex rounded-[3px] bg-card p-[3px]">
        {ROOMS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={room === k} data-room={k} onClick={() => onRoom(k)} className={`nd-press h-11 flex-1 rounded-[2px] text-row font-bold ${room === k ? "chosen" : "text-muted-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
      {room === "play" && (
        <>
          <OnNow w={w} doing={doing} />
          <Due w={w} go={doing.go} quiet={on} />
          <Occasion w={w} doing={doing} />
          <div className="flex flex-col gap-3 px-4 pt-4">
            {!occasionOf(w) && nights.map((n) => <NightCard key={n.id} w={w} n={n} doing={doing} />)}
            <PlayList w={{ ...w, nights: [] }} doing={doing} />
          </div>
          <section className={w.shut ? "hidden" : "px-4 pt-8"}>
            <Head>Start a game</Head>
            <div className="mt-4 overflow-hidden rounded-[4px] bg-card [&>*:first-child]:border-t-0">
              {LONGS.filter(([k]) => k === "night" || !w.last).map(([k, icon, name, line]) => (
                <button key={k} type="button" data-start={k} onClick={() => doing.go({ to: "start", length: k })} className="nd-press flex min-h-[68px] w-full items-center gap-3 border-t border-border px-3.5 text-left">
                  <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
                    <Pictogram id={icon} className="size-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="type-row block">{k === "night" ? nextDay(w) : name}</b>
                    <span className="block text-detail text-muted-foreground">{line}</span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </button>
              ))}
            </div>
          </section>
        </>
      )}
      {room === "did" && <DidRoom w={w} doing={doing} />}
      {room === "season" && (
        <div className="px-4 pt-4">
          <Race w={w} />
          <WeeksWon w={w} doing={doing} />
          <div className="mt-3 overflow-hidden rounded-[4px] bg-card">
            <SplitTable w={w} who={youFirst(w, ranked(w, null).map((x) => x.p.id)).slice(0, 3)} />
          </div>
          <div className="mt-3">
            <PlayList w={{ ...w, nights: [] }} doing={doing} only={["season"]} />
          </div>
        </div>
      )}
    </div>
  );
}
export function PairInRooms({ w, who, doing }: Props & { who: string }) {
  return (
    <>
      <PageBar back="How we did" title={`You and ${personOf(w, who).name}`} onBack={doing.back} />
      <div className="pb-12">
        <DidRoom w={w} doing={doing} who={who} />
      </div>
    </>
  );
}
