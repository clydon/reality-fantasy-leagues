"use client";

// Head to head in the app (docs/design-round/h2h-spec.md): the game's page on its Matchup tab, somebody else's game, the season and somebody's own sheet, all
// from the one read (GameView.h2h, worked out in lib/game/h2h/read.ts; an episode an arrow away from GET /api/seasons/[id]/matchups). Nothing here adds a game up.
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ord } from "@/lib/game/glance";
import type { GameView, TableRow } from "@/lib/game/game-view";
import { dress, levelSaid, num, onPaper, paperOf, room, rowsOf, said, seasonOf, type H2HRead, type Match, type MatchRead, type People, type Person, type Side } from "@/lib/game/h2h/match";
import { epName, epTitle } from "@/lib/game/show-words";
import { useMatchups, useMatchupsNear } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { Btn } from "../../ui/parts";
import { first, castName, faceIn } from "../moves";
import { Face } from "../parts";
import { CastDoor, Fig, Group, InPlace, MatchHead, MatchRow, Nights, Record, Scaled, scaleOf, SeasonRow, Sides, StepBtn, Teams, Threat, Title, usePlace, type Place, type Step } from "./parts";

/** Whoever a game's read is about, off the game: its seats, and its cast with the episodes they've been in. */
function peopleOf(wg: GameView, h: H2HRead): People {
  const seats = new Map(wg.table.map((r) => [r.playerId, r]));
  const cw = wg.castWeeks ?? null;
  return {
    me: h.me,
    seat: (id) => {
      const r = seats.get(id);
      return { name: r ? first(r.name) : "Somebody", face: r?.userId ?? id, bot: !!r?.bot };
    },
    cast: (id) => {
      const c = faceIn(wg, id);
      const away = new Set(h.missed?.[id] ?? []);
      return { name: castName(c, wg), photo: c?.photo ?? null, nights: (cw?.episodes ?? []).flatMap((n, i) => (away.has(n) ? [] : [{ n, p: cw!.points[id]?.[i] ?? 0 }])) };
    },
  };
}
export const usePeople = (wg: GameView, h: H2HRead) => useMemo(() => peopleOf(wg, h), [wg, h]);

/** Whether a game's page is this one: somebody to play, in some episode. */
export const isDuel = (wg: GameView): wg is GameView & { h2h: H2HRead } => !!wg.h2h?.weeks.length;
/** The newest episode there's a page for: the next one, else the last. */
const newestOf = (h: H2HRead) => h.weeks.find((w) => w.phase !== "after")?.n ?? h.weeks.at(-1)!.n;
/** The episode the tab opens on: the next one. */
export const opensOn = (h: H2HRead) => newestOf(h);

/** When who somebody starts locks, as the head has it: two short lines. */
export type Locks = [string, string] | null;

/** One episode of it, for whoever it's about (`of`: you, or whoever's row was tapped): their game whole, and the others'. Their week with no game of theirs in it
 *  (out of the playoffs) is everybody else's. */
export function Duel({ show, wg, of, n, onStep, locks, place, stepper = true }: { show: ShowData; wg: GameView & { h2h: H2HRead }; of: string | null; n: number; onStep: (n: number) => void; locks: Locks; place: Omit<Place, "words">; /** False where what it's in has its own (a sheet's head). */ stepper?: boolean }) {
  const h = wg.h2h;
  const people = usePeople(wg, h);
  const at = h.weeks.findIndex((w) => w.n === n);
  const w = h.weeks[at];
  const has = (m: MatchRead | null) => !!m && m.n === n && of !== null && (m.a.id === of || m.b?.id === of);
  const own = [h.next, h.last].find(has) ?? null;
  const ns = h.weeks.map((x) => x.n).filter((x) => x <= newestOf(h));
  const i = ns.indexOf(n);
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  // (Somebody watching plays none of it: everybody's games, as a list.)
  const mine = !!w && of !== null && w.games.some((g) => g.a === of || g.b === of);
  const q = useMatchups(seasonId, couchId, wg.leagueId, n, !!w && mine && !own);
  useMatchupsNear(seasonId, couchId, wg.leagueId, [ns[i - 1], ns[i + 1]].filter((x): x is number => x !== undefined));
  const read = own ?? q.data?.games.find(has) ?? null;
  const m = useMemo(() => {
    if (!read) return null;
    // Whoever's row was tapped is on the left, unless it's yours (you always are).
    const d = dress(read, people);
    return of !== null && of !== people.me && d.b?.id === of && !d.a.you ? turned(d) : d;
  }, [read, people, of]);
  const step: Step | null = stepper ? { back: i > 0 ? () => onStep(ns[i - 1]) : null, on: i >= 0 && i < ns.length - 1 ? () => onStep(ns[i + 1]) : null } : null;
  if (!w) return null;
  const rows = rowsOf(h, w, people);
  const rest = m ? rows.filter((x) => x.a.id !== m.a.id && x.b?.id !== m.a.id) : rows;
  return (
    <InPlace at={{ ...place, words: show.words }}>
      {m ? <MatchPage key={`${m.a.id}:${m.n}`} h={h} m={m} hides={h.best || m.phase !== "before" ? null : showsWhen(wg, m)} rest={rest} last={lastTime(h, m, people)} locks={locks} step={step} /> : mine ? (
        <Loading step={step} n={n} round={w.round} failed={q.isError ? () => void q.refetch() : null} none={!!q.data} />
      ) : (
        <Everyone n={n} round={w.round} list={rows} step={step} out={of !== null && of === people.me} />
      )}
    </InPlace>
  );
}
/** The same game from the other side. */
const turned = (m: Match): Match => {
  const flip = <T,>(x: T): T => (x === "a" ? "b" : x === "b" ? "a" : x) as T;
  return { ...m, a: m.b!, b: m.a, winner: flip(m.winner), level: flip(m.level), tieTo: flip(m.tieTo), pairs: m.pairs.map((p) => ({ a: p.b, b: p.a, gap: -p.gap || 0 })) };
};
/** The last time these two played. */
const lastTime = (h: H2HRead, m: Match, people: People): Match | null =>
  m.b && m.phase === "before" ? (seasonOf(h, m.a.id, people).filter((x) => x.n < m.n && x.phase === "after" && x.b?.id === m.b!.id).pop() ?? null) : null;

/** When who somebody else starts shows. At your own pace everybody's locks as they start watching, and it waits for yours too (still-to-watch.ts othersCanSet); a bot
 *  has nothing to watch. */
function showsWhen(wg: GameView, m: Match): string {
  if (!wg.ownPace) return "when it locks";
  if (!m.a.you) return "once you’re all watching";
  const mine = wg.watching === m.n || (wg.lineup?.episode === m.n && wg.lineup.locked);
  return mine ? "once they’re watching" : m.b?.bot ? "once you start watching" : "once you’re both watching";
}

/** One game: the same page before, during and after, so what's learnt before an episode is where it's looked for after it. */
function MatchPage({ h, m, hides, rest, last, locks, step }: { h: H2HRead; m: Match; hides: string | null; rest: Match[]; last: Match | null; locks: Locks; step: Step | null }) {
  const { sheet } = usePlace();
  const over = m.phase === "after";
  const words = over ? said(m) : "";
  const goes = !over && m.tieTo ? (m.tieTo === "a" ? m.a : m.b) : null;
  const paper = m.phase === "before" ? onPaper(m) : null;
  const how = levelSaid(m.by);
  // (Somebody's row says where they come before an episode; once the lineups are in, that's the same.)
  return (
    <Scaled page={[m, ...rest, ...(last ? [last] : [])]} whole={[m]}>
      <div data-h2h-page={m.phase} data-h2h-n={m.n}>
        <div className={sheet ? "-mx-4" : "mt-3"}>
          <MatchHead m={m} locks={over ? null : m.phase === "locked" ? ["", "Locked"] : locks} step={step} />
        </div>
        <div className={`grid grid-cols-[minmax(0,1fr)] gap-6 pt-4 ${sheet ? "pb-3" : "px-4"}`}>
          {words && (
            <div>
              <p data-h2h-said className="type-caption text-balance text-headline-card italic leading-[0.95]">{words}</p>
              {over && m.level && m.by && <p className="type-sub mt-1.5 text-muted-foreground">{how.charAt(0).toUpperCase() + how.slice(1)}</p>}
              {over && m.soFar && <p className="type-sub mt-1.5 text-muted-foreground">{waits(m)}</p>}
            </div>
          )}
          {paper && <p data-h2h-paper className="type-row -mb-2 text-center">{paper}</p>}
          {!over ? (
            <>
              {m.b && m.a.you && m.phase === "before" && <Threat m={m} />}
              <Teams m={m} hides={hides} />
              {goes && <p data-h2h-tie className="type-small -mt-3 text-center text-muted-foreground">{`A tie goes to ${goes.you ? "you" : goes.name}: ${how}`}</p>}
              {last && (
                <section>
                  <Title>Last time</Title>
                  <Group><MatchRow m={last} /></Group>
                </section>
              )}
            </>
          ) : m.b ? (
            <Sides m={m} best={h.best} />
          ) : (
            <Alone m={m} />
          )}
          <Rest list={rest} title={over ? "The rest of the league" : "Also this episode"} />
        </div>
      </div>
    </Scaled>
  );
}
/** Whoever a scored game waits for: one of the two hasn't watched it, and can still change theirs. */
export function waits(m: Match): string {
  const l = [m.a, m.b].filter((s): s is Side => !!s?.waiting);
  return l.length === 1 ? `It counts once ${l[0].you ? "you’ve" : `${l[0].name} has`} watched it` : m.b ? `It counts once ${m.a.you ? "you’ve" : "they’ve"} both watched it` : "It counts once everybody’s watched it";
}
function Rest({ list, title }: { list: Match[]; title: string }) {
  const { words } = usePlace();
  if (!list.length) return null;
  return (
    <section data-h2h-rest>
      <Title>{title.replace("episode", words.episode.toLowerCase())}</Title>
      <Group>{list.map((m) => <MatchRow key={m.a.id} m={m} />)}</Group>
    </section>
  );
}
/** An episode with nobody to play, or the middle score to: what theirs did. */
export function Alone({ m }: { m: Match }) {
  const l = [...(m.a.starters ?? [])].sort((x, y) => (y.points ?? 0) - (x.points ?? 0));
  const { w, half } = room(l.map((p) => p.points ?? 0));
  if (!l.length) return null;
  return (
    <Group className="px-3 py-1.5" data-h2h-alone={m.a.id}>
      {l.map((p) => (
        <CastDoor key={p.id} p={p} n={m.n} label={`${p.name}, ${num(p.points ?? 0)}`} className="flex min-h-12 w-full items-center gap-2.5 border-t border-border py-1.5 text-left first:border-t-0">
          <Face src={p.photo} name={p.name} className="size-9 flex-none rounded-[3px]" />
          <b className="flex-1 text-row font-semibold">{p.name}</b>
          <Fig v={p.points ?? 0} w={w} half={half} className="text-num" />
        </CastDoor>
      ))}
    </Group>
  );
}
/** The bar over an episode with no two people at the top of it. */
function Bar({ n, round, step }: { n: number; round: string | null; step: Step | null }) {
  const { words } = usePlace();
  if (!step) return null;
  return (
    <div className="mt-1 flex h-12 items-center justify-between">
      <StepBtn dir="back" go={step.back} />
      <b className="type-caption min-w-0 text-center text-body leading-none" data-h2h-ep={n}>{`${epTitle(words, n, "long")}${round ? ` · ${round}` : ""}`}</b>
      <StepBtn dir="on" go={step.on} />
    </div>
  );
}
/** An episode you've nobody in: everybody's games in it. */
function Everyone({ n, round, list, step, out }: { n: number; round: string | null; list: Match[]; step: Step | null; out: boolean }) {
  const { sheet } = usePlace();
  return (
    <Scaled page={list}>
      <div data-h2h-page="everyone" data-h2h-n={n}>
        <div className={sheet ? "" : "px-1"}><Bar n={n} round={round} step={step} /></div>
        <div className={sheet ? "pb-3" : "px-4"}>
          {out && round && <p className="type-body mb-3 text-muted-foreground">You’re out of the playoffs.</p>}
          <Group>{list.map((m) => <MatchRow key={m.a.id} m={m} />)}</Group>
        </div>
      </div>
    </Scaled>
  );
}
function Loading({ step, n, round, failed, none }: { step: Step | null; n: number; round: string | null; failed: (() => void) | null; none: boolean }) {
  const { sheet } = usePlace();
  return (
    <div data-h2h-page="loading" className={sheet ? "pb-3" : ""}>
      <div className={sheet ? "" : "px-1"}><Bar n={n} round={round} step={step} /></div>
      {failed ? (
        <div className={sheet ? "" : "px-4"}>
          <p className="type-body mb-3">This one didn’t load.</p>
          <Btn onClick={failed}>Try again</Btn>
        </div>
      ) : none ? (
        <p className={`type-body text-muted-foreground ${sheet ? "" : "px-4"}`}>Nothing here yet.</p>
      ) : (
        <div aria-busy className={`h-52 animate-pulse bg-card ${sheet ? "-mx-4" : ""}`} />
      )}
    </div>
  );
}

// ---------- the tab, and somebody's game in a sheet ----------

/** The Matchup tab: the next game, an arrow either way. `at`: an episode asked for, read once. */
export function MatchupHome({ show, wg, locks, place, at }: { show: ShowData; wg: GameView & { h2h: H2HRead }; locks: Locks; place: Omit<Place, "words">; at: () => number | null }) {
  const h = wg.h2h;
  const [asked, setN] = useState<number | null>(at);
  const n = asked !== null && h.weeks.some((w) => w.n === asked) ? asked : opensOn(h);
  return <Duel show={show} wg={wg} of={h.me} n={n} onStep={setN} locks={n === newestOf(h) ? locks : null} place={place} />;
}
/** What a sheet over somebody's game steps through, and its title. */
export function duelSheet(show: ShowData, wg: GameView & { h2h: H2HRead }, n: number) {
  const ns = wg.h2h.weeks.map((w) => w.n).filter((x) => x <= newestOf(wg.h2h));
  const i = ns.indexOf(n);
  const round = wg.h2h.weeks.find((w) => w.n === n)?.round ?? null;
  return { title: `${epTitle(show.words, n, "long")}${round ? ` · ${round}` : ""}`, prev: ns[i - 1] ?? null, next: i < 0 ? null : (ns[i + 1] ?? null) };
}

/** "On paper: Rose by 2" where you change who you start: the same line as the page's, from who you've starting this moment. */
export function onPaperNow(wg: GameView, starters: string[], captain: string | null, times: number): string | null {
  const m = wg.h2h?.next;
  if (!m?.b || !m.a.nightly || m.phase !== "before" || m.a.id !== wg.h2h!.me || m.n !== wg.lineup?.episode) return null;
  const on = starters.filter((id) => m.a.team.includes(id));
  const name = wg.table.find((r) => r.playerId === m.b!.id)?.name ?? "Somebody";
  return onPaper({ a: { name: "You", you: true, paper: on.length ? paperOf(m.a.nightly, on, captain, times) : null }, b: { name: first(name), you: false, paper: m.b.paper } });
}

// ---------- the season ----------

/** Who's where, made of wins: each column says what it counts. */
function Standings({ h, people }: { h: H2HRead; people: People }) {
  const { onPerson, words } = usePlace();
  const ties = h.rows.some((r) => r.rec.tied);
  const po = h.playoffs;
  const cut = po?.teams ?? 0;
  const cols = ties ? "grid-cols-[22px_30px_minmax(0,1fr)_34px_34px_34px_52px]" : "grid-cols-[22px_30px_minmax(0,1fr)_40px_40px_56px]";
  const n = "type-num text-right text-num";
  const started = h.rows.some((r) => r.place !== null);
  const begun = h.weeks.some((w) => w.round !== null && w.phase === "after");
  return (
    <Group data-h2h-standings="">
      <div className={`grid ${cols} items-end gap-x-1.5 px-3 pb-1.5 pt-3 text-detail text-muted-foreground`}>
        <span className="col-span-3" />
        {["Won", "Lost", ...(ties ? ["Tied"] : []), "Points"].map((x) => <span key={x} className="text-right">{x}</span>)}
      </div>
      {h.rows.map((r, i) => {
        const s = people.seat(r.id);
        const you = r.id === people.me;
        return (
          <Fragment key={r.id}>
            <button type="button" data-h2h-stands={r.id} onClick={() => onPerson?.(r.id)} className={`nd-press grid ${cols} min-h-12 w-full items-center gap-x-1.5 border-t border-border px-3 py-1.5 text-left ${you ? "chosen" : ""}`}>
              <span className="type-num text-num-row">{r.place ?? ""}</span>
              <Avatar id={s.face} name={s.name} size={28} bot={s.bot} />
              <b className={`min-w-0 pl-1 text-row leading-tight ${you ? "font-extrabold" : "font-semibold"}`}><FitName px={15}>{you ? "You" : s.name}</FitName></b>
              <b className={n}>{r.rec.won}</b>
              <b className={`${n} text-muted-foreground`}>{r.rec.lost}</b>
              {ties && <b className={`${n} text-muted-foreground`}>{r.rec.tied}</b>}
              <b className={`${n} text-muted-foreground`}>{num(r.points)}</b>
            </button>
            {started && i === cut - 1 && i < h.rows.length - 1 && (
              <p className="flex items-center gap-2 px-3 text-detail font-semibold text-muted-foreground"><i aria-hidden className="h-px flex-1 bg-edge" />{begun ? `Top ${cut} went to the playoffs` : `Top ${cut} go to the playoffs${po?.from ? ` in ${epName(words, po.from, "long")}` : ""}`}<i aria-hidden className="h-px flex-1 bg-edge" /></p>
            )}
          </Fragment>
        );
      })}
    </Group>
  );
}
/** Somebody's games, a line an episode, those to come too. */
function Schedule({ list, next }: { list: Match[]; next: number | null }) {
  if (!list.length) return null;
  return <Group data-h2h-schedule={list[0].a.id}>{list.map((m) => <SeasonRow key={m.n} m={m} next={m.n === next} far={next !== null && m.n > next} />)}</Group>;
}
/** The playoffs so far and the round to come, each game a row like any other. */
const roundsOf = (h: H2HRead, people: People) =>
  h.weeks.filter((w) => w.round !== null && w.n <= newestOf(h)).map((w) => ({ n: w.n, name: w.round === "Semifinal" && w.games.length > 1 ? "Semifinals" : w.round!, list: rowsOf(h, w, people) }));

/** The Season tab: the playoffs once they're on, where everybody stands, then your schedule. `graph`: the wins as they came in, which the tab had already.
 *  `more`: what else this league's standings say (bounties, the draft). */
export function SeasonTab({ show, wg, place, graph = null, more = null }: { show: ShowData; wg: GameView & { h2h: H2HRead }; place: Omit<Place, "words">; graph?: ReactNode; more?: ReactNode }) {
  const h = wg.h2h;
  const people = usePeople(wg, h);
  const rounds = roundsOf(h, people);
  const next = h.weeks.find((w) => w.phase !== "after")?.n ?? null;
  // (Two of you: every game to come is the same one, so only the next is there.)
  const two = h.rows.length === 2;
  const yours = h.me === null ? [] : seasonOf(h, h.me, people).filter((m) => m.round === null && (!two || next === null || m.n <= next));
  return (
    <InPlace at={{ ...place, words: show.words }}>
      <Scaled page={[...rounds.flatMap((r) => r.list), ...yours]}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6" data-h2h-season>
          {rounds.length > 0 && (
            <section data-h2h-playoffs>
              <Title>Playoffs</Title>
              <div className="grid gap-4">
                {rounds.map((r) => (
                  <div key={r.n}>
                    <p className="type-label mb-1.5 text-muted-foreground">{`${r.name} · ${epTitle(show.words, r.n, "long")}`}</p>
                    <Group>{r.list.map((m) => <MatchRow key={m.a.id} m={m} />)}</Group>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section><Title>Standings</Title><Standings h={h} people={people} /></section>
          {yours.length > 0 && <section><Title>{two ? "Every game" : "Your schedule"}</Title><Schedule list={yours} next={next} /></section>}
          {graph}
          {more}
        </div>
      </Scaled>
    </InPlace>
  );
}

/** Somebody's own sheet: every game of theirs as your schedule has yours, then who's scored for them, each episode that counted for them a bar. */
export function Somebody({ show, wg, r, place }: { show: ShowData; wg: GameView & { h2h: H2HRead }; r: TableRow; place: Omit<Place, "words"> }) {
  const h = wg.h2h;
  const people = usePeople(wg, h);
  const row = h.rows.find((x) => x.id === r.playerId);
  const next = h.weeks.find((w) => w.phase !== "after")?.n ?? null;
  const games = seasonOf(h, r.playerId, people).filter((m) => m.phase === "after" || m.n === next);
  const now = new Set(r.team);
  // What each of theirs got them, an episode at a time: what they started counts as it was counted (a captain's twice), the rest of a castaway's nights are only
  // there to say how long they've been in it.
  const got = new Map<string, Map<number, number>>();
  for (const w of r.weeks) for (const s of w.started) got.set(s.id, (got.get(s.id) ?? new Map()).set(w.episode, s.points));
  const list = [...got].map(([id, by]) => {
    const c = people.cast(id);
    const nights = c.nights.map((x) => ({ n: x.n, p: by.get(x.n) ?? x.p }));
    const p: Person = { id, name: c.name, photo: c.photo, nights, sofar: 0, points: null, why: [], times: null };
    return { p, got: Math.round([...by.values()].reduce((t, x) => t + x, 0) * 10) / 10, on: now.has(id), lit: new Set(by.keys()) };
  }).sort((a, b) => b.got - a.got);
  const tot = room(list.map((x) => x.got));
  const scale = scaleOf({ a: { team: list.map((x) => x.p) }, b: null } as unknown as Match);
  const name = first(r.name);
  return (
    <InPlace at={{ ...place, words: show.words, sheet: true }}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pb-3 pt-1" data-h2h-somebody={r.playerId}>
        <div className="flex items-center gap-3">
          <Avatar id={r.userId ?? r.playerId} name={r.name} size={44} bot={r.bot} />
          <span className="min-w-0">
            {row && <Record rec={row.rec} className="block text-foreground" />}
            {row?.place != null && <span className="block text-detail text-muted-foreground">{`${ord(row.place)} of ${h.rows.length} · ${num(row.points)} points`}</span>}
          </span>
        </div>
        {games.length > 0 && <section><Title>Every game</Title><Scaled page={games}><Schedule list={games} next={next} /></Scaled></section>}
        {list.length > 0 && (
          <section>
            <Title>{r.you ? "Who scored for you" : `Who scored for ${name}`}</Title>
            <Group className="px-3">
              {list.map(({ p, got: t, on, lit }) => (
                <button key={p.id} type="button" data-h2h-scored={p.id} onClick={() => place.onCast?.(p.id, wg.through)} className="nd-press flex min-h-14 w-full items-center gap-2.5 border-t border-border py-1.5 text-left first:border-t-0">
                  <Face src={p.photo} name={p.name} out={!on} className="size-10 flex-none rounded-[3px]" />
                  <span className="w-[104px] flex-none">
                    <b className={`block text-row font-semibold leading-tight ${on ? "" : "text-muted-foreground"}`}>{p.name}</b>
                    {!on && <span className="text-detail text-muted-foreground">Off the team</span>}
                  </span>
                  <span className="min-w-0 flex-1"><Nights p={p} {...scale} height={22} lit={lit} /></span>
                  <Fig v={t} w={tot.w} half={tot.half} className="ml-3 text-num" />
                </button>
              ))}
            </Group>
          </section>
        )}
      </div>
    </InPlace>
  );
}
