"use client";

import { useEffect, useState } from "react";
import { Check, Heart, X } from "lucide-react";
import { Hearts } from "../ui/hearts";
import type { RevealSlide } from "@/lib/game/episode-view";
import type { GameView } from "@/lib/game/game-view";
import { leadOf, leadWords, ordinal, placeWords } from "@/lib/game/modules";
import type { SeasonReveal } from "../data";
import { gameMark } from "../ui/fold";
import { Avatar } from "../ui/bars";
import { usePeopleLook } from "./people-look";
import { Face } from "./parts";
import { signed } from "@/lib/game/lineup-view";
import { seasonRaceOf } from "@/lib/sports/race";
import { recordWords } from "@/lib/game/glance";
import { LEVEL_WORDS, playoffRun, runTail, wonFinal } from "@/lib/game/playoff-runs";
import { RaceChart } from "../sports/race-chart";
import { CategoryStrip } from "../sports/categories";

// The reveal's game slides (docs/design-round/l1-views-shape.md §6): a slide a game, every game in the page's order (each with its own
// lineup, never only the first game's), then at a season's end a winner's slide a game and one "Your season". Full screen on Night;
// a place in words ("Up to 2nd", never "T2"); going home in Live Red; nothing yellow.

const first = (s: string) => String(s ?? "").split(" ")[0];
/** A total as the app says numbers: whole with a thousands separator from 100 (a bank's "1,047"), one decimal under it. */
const total = (x: number) => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString("en-US") : String(Math.round(x * 10) / 10));

/** The table's unit as leadWords says it (episodes won are said by their lead's own words). */
const unitOf = (u: NonNullable<RevealSlide["table"]>["unit"]) => (u === "episodes" ? undefined : u);

/** The kicker: the game's square and "LINEUP LEAGUE · EPISODE 6". */
function Kicker({ id, name, tail }: { id: string; name: string; tail: string }) {
  const { color } = gameMark(id, name);
  return (
    <span className="type-kicker mb-3 flex items-center gap-2 text-muted-foreground">
      <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: color }} />
      <span className="truncate">
        {name} · {tail}
      </span>
    </span>
  );
}

/** The table's place as the reveal says it: "1st", "2nd", a tie the same place twice (never "T2"). */
const placeOf = (rank: string, place: number) => ordinal(place || Number(rank.replace(/^T/, "")) || 0);

/** How the night moved you, in words: "Up to 2nd", "Still 1st", "Down to 3rd" (a tie said: "Still tied 2nd"). */
function changeOf(t: NonNullable<RevealSlide["table"]>): { words: string; fact: string } | null {
  const me = t.rows.find((x) => x.you);
  const seats = t.rows.map((x) => ({ name: x.name, place: x.after.place, value: x.after.total, you: x.you }));
  if (!me) {
    const w = leadWords({ lead: "points-race", seats, unit: unitOf(t.unit) });
    return { words: w.watcher.split(" · ")[0], fact: w.watcher.split(" · ").slice(1).join(" · ") };
  }
  const tied = t.rows.some((x) => x !== me && x.after.place === me.after.place);
  const at = placeWords(me.after.place, tied).toLowerCase();
  const words = me.after.place < me.before.place ? `Up to ${at}` : me.after.place > me.before.place ? `Down to ${at}` : `Still ${at}`;
  return { words, fact: leadWords({ lead: "points-race", seats, unit: unitOf(t.unit) }).fact };
}

/**
 * One game's slide: the kicker, the change big ("UP TO 2ND"; a pool's "Danny stayed"; Outlast's "You lost Ori" in Live Red), the fact
 * under it, yours as faces with their points, and the ladder (everyone, six rows at most, yours lifted) that reorders after a beat.
 */
/** `league` and `episode`: a sport's (its categories' names; its own name for the week, "Week 4", never "Episode 4"). */
export function GameSlide({
  s,
  n,
  same = null,
  league = null,
  episode = null,
}: {
  s: RevealSlide;
  n: number;
  /** An earlier slide's game with the same starters (the check's cold read: the same rows six times read as a stuck reveal). */
  same?: string | null;
  league?: string | null;
  episode?: string | null;
}) {
  const tail = episode ?? `Episode ${n}`;
  const name = s.table?.gameName === "Overall" && s.name ? `${s.name} · Overall` : (s.table?.gameName ?? s.lineup?.gameName ?? s.game?.gameName ?? "Your game");
  const g = s.game;
  const change = s.table ? changeOf(s.table) : null;
  // A pool's pick or a team's night says it in the game's own words; a lineup's, by the table.
  const own = g && (g.streak || g.faces?.length) ? g : null;
  const lost = !!own?.faces?.some((f) => f.fate === "out" && !g?.streak) || (!!g?.streak && g.streak.to === 0 && g.streak.from > 0 && !g.saved);
  // A pool's night (A15): the pick's face big, then the run filling or a heart emptying, before the ladder.
  const pool = !s.lineup && own?.streak ? own : null;
  // A lineup with no table to say a place from (an own-pace reveal): its episode's points.
  const l = s.lineup;
  const scored = l ? `${signed(l.total)} ${Math.abs(l.total) === 1 ? "point" : "points"}` : "";
  // Head to head leads with the week's game ("You lost to Riley by 2"), then where it left you and your record in words.
  const m = s.match ?? null;
  // No place before a point (lane 5, C13): while nobody has scored, a season's calls say where yours stand, anything else that nobody
  // has yet; no ladder of zeros.
  const none = !!s.table && s.table.rows.length > 1 && s.table.rows.every((x) => x.after.total === 0) && !m && !own && !s.lineup;
  const calls = none && g?.answers?.length ? g.answers : null;
  const noneWords = calls ? (calls.some((a) => a.mark === "wrong") ? `${calls.filter((a) => a.mark !== "wrong").length} of ${calls.length} calls still in` : "Your calls all still in") : "Nobody's scored yet";
  // A team game's night (lane 7 part 2): the bell's own words, from one read (episode-view.ts nightOf), the cost in Live Red. A week
  // by categories keeps its own slide (lane 6 part 39: "Took 2 of 9" over the week's strip, never a margin or the starters' points).
  const nt = !none && s.night && !m?.cats ? s.night : null;
  const big = nt ? cap(nt.head) : none ? noneWords : m ? m.words : own ? own.title : (change?.words ?? g?.title ?? scored);
  const fact = nt ? nt.standing : none ? "" : m ? [m.cats?.took, change?.words, m.record].filter(Boolean).join(" · ") : own ? own.line : change ? change.fact : g?.line ? g.line : l?.soFar ? "So far · full scores to come" : "";
  const red = nt ? nt.cost : lost;
  // Rows a starter while they fit beside the ladder; a lineup of six or more keeps the faces.
  const rows = !!nt && !same && !!s.lineup && s.lineup.starters.length > 0 && s.lineup.starters.length <= 5;
  // Co-op (lane 4, A27): the couch's hearts, tonight's one emptying when nobody saw it coming, the night in words.
  if (g?.coop)
    return (
      <div data-reveal-slide={s.leagueId} data-reveal-coop={g.coop.saved ? "saved" : "lost"}>
        <Kicker id={s.leagueId} name={name} tail={tail} />
        <CoopNight c={g.coop} />
        <Big lost={!g.coop.saved}>{g.title}</Big>
        <p className="mt-2 text-body leading-snug text-muted-foreground">{g.line}</p>
      </div>
    );
  if (pool)
    return (
      <div data-reveal-slide={s.leagueId} data-reveal-pool={pool.lives ? "lives" : "run"}>
        <Kicker id={s.leagueId} name={name} tail={tail} />
        <PoolNight g={pool} lost={lost} />
        {s.table && s.table.rows.length > 1 && <Ladder t={s.table} />}
      </div>
    );
  return (
    <div data-reveal-slide={s.leagueId}>
      <Kicker id={s.leagueId} name={name} tail={tail} />
      <Big lost={red}>{big}</Big>
      {fact && <p className="type-body mt-2 leading-snug text-muted-foreground">{fact}</p>}
      {nt?.claim && <Claim c={nt.claim} />}
      {/* By categories: the week's strip, never the starters' points (a categories game has none: every one said "0"). */}
      {m?.cats && league && (
        <div data-reveal-cats className="mt-4">
          <CategoryStrip league={league} cells={m.cats.cells} />
        </div>
      )}
      {rows && <Yours l={s.lineup!} passes={nt!.bench?.passes ?? null} />}
      {same && !m?.cats && <p className="type-small mt-4 text-muted-foreground">Same lineup as {same}</p>}
      {!rows && !m?.cats && s.lineup && s.lineup.starters.length > 0 && (
        <div data-reveal-yours className="mt-4 flex flex-wrap gap-x-3 gap-y-2">
          {s.lineup.starters.map((x) => (
            <span key={x.name} className={`flex w-[64px] flex-col items-center gap-1 ${same ? "mt-2" : ""}`}>
              <Face src={x.photo} name={x.name} className={`size-11 rounded-[3px] ${x.out ? "grayscale" : ""}`} />
              <span className="w-full truncate text-center text-detail font-semibold">{first(x.name)}</span>
              <b className={`type-num text-num-row leading-none ${x.points > 0 ? "text-foreground" : "text-muted-foreground"}`}>{signed(x.points)}</b>
            </span>
          ))}
        </div>
      )}
      {!s.lineup && g?.answers && g.answers.length > 0 && <Answers list={g.answers} />}
      {!s.lineup && own?.faces && own.faces.length > 0 && (
        <div data-reveal-yours className="mt-4 flex flex-wrap gap-x-3 gap-y-2">
          {own.faces.slice(0, 6).map((f) => (
            <span key={f.name} className={`flex w-[64px] flex-col items-center gap-1 ${f.fate === "gone" ? "opacity-55" : ""}`}>
              <Face src={f.photo} name={f.name} className={`size-11 rounded-[3px] ${f.fate === "out" || f.fate === "gone" ? "grayscale" : ""}`} />
              <span className="w-full truncate text-center text-detail font-semibold">{first(f.name)}</span>
              <small className={`text-badge font-bold uppercase ${f.fate === "out" ? "text-live" : "text-muted-foreground"}`}>
                {/* A finalist reached the end (lib/game/exits.ts): their place, never Out. */}
                {f.fate === "out" ? "Out" : f.fate === "won" ? "Won" : f.fate === "final" ? (f.place ? ordinal(f.place) : "Finalist") : f.fate === "gone" ? `Out Ep ${f.outEp ?? "?"}` : "In"}
              </small>
            </span>
          ))}
        </div>
      )}
      {/* Everyone else's losses, quiet under yours (the night's others: "Riley's Danny went home"). */}
      {nt && !s.lineup && own?.others && own.others.length > 0 && <p className="type-small mt-2 text-muted-foreground">{own.line}</p>}
      {s.table && s.table.rows.length > 1 && !none && <Ladder t={s.table} />}
    </div>
  );
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** A replacement owed (lane 7 part 2, the waivers' question 2): whom and by when, in the viewer's own time; ink, never yellow (the
 *  slide's tap goes on). */
function Claim({ c }: { c: NonNullable<NonNullable<RevealSlide["night"]>["claim"]> }) {
  const names = c.names.length > 1 ? `${c.names.slice(0, -1).join(", ")} and ${c.names.at(-1)}` : c.names[0];
  const by = c.by ? new Date(c.by) : null;
  const when = by && !Number.isNaN(by.getTime()) ? ` by ${by.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }).replace(",", "")}` : "";
  return (
    <p data-reveal-claim className="type-body mt-1.5 font-semibold leading-snug">
      {c.nobodyFree ? `Nobody's free to replace ${names}` : `Replace ${names}${when}`}
    </p>
  );
}

/** A moment list as the slide says it: what scored first, then what cost, each with its points ("Found an idol +3 · Voted out −2"). */
const whyOf = (items: { label: string; points: number }[] | undefined) => {
  const xs = [...(items ?? [])].sort((a, b) => Number(b.points < 0 ? 0 : 1) - Number(a.points < 0 ? 0 : 1));
  return xs.length ? xs.map((i) => `${i.label} ${signed(i.points)}`).join(" · ") : "No points";
};

function Row({ x, line, look, also, points = true }: { x: NonNullable<RevealSlide["lineup"]>["starters"][number]; line: string; look: ReturnType<typeof usePeopleLook>; also: boolean; points?: boolean }) {
  return (
    <li className="flex items-center gap-3">
      <Face src={x.photo} name={x.name} className={`size-10 flex-none rounded-[3px] ${x.out ? "grayscale" : ""}`} />
      <span className="min-w-0 flex-1">
        <b className="type-row block">{x.name}</b>
        <small className="type-small line-clamp-2 text-muted-foreground">{line}</small>
      </span>
      {also && (
        <span className="flex w-[58px] flex-none justify-end" aria-label={x.also?.length ? `Also started by ${x.also.map((y) => first(y.name)).join(" and ")}` : undefined}>
          {(x.also ?? []).slice(0, 4).map((y, i) => (
            <span key={y.id} className={i ? "-ml-1.5" : ""}>
              <Avatar id={y.id} name={y.name} size={18} colour={look.colour(y.id)} />
            </span>
          ))}
        </span>
      )}
      <b className={`type-num w-10 flex-none text-right text-num-row ${x.points > 0 ? "text-foreground" : x.points < 0 ? "text-live" : "text-muted-foreground"}`}>{points ? signed(x.points) : ""}</b>
    </li>
  );
}

/**
 * Yours on a team game's slide (lane 7 part 2, l7-p2-slide-shape.md): a row a starter (face, full name, why they scored, who else
 * started them, the points), then the bench's best at 55%, said as the pass it cost ("Starting Ori would've passed Jordan"), best ball's
 * as not counted.
 */
function Yours({ l, passes }: { l: NonNullable<RevealSlide["lineup"]>; passes: string | null }) {
  const people = l.starters.flatMap((x) => x.also ?? []);
  const look = usePeopleLook(people);
  const bench = l.bench?.[0] ?? null;
  const also = people.length > 0;
  return (
    <ul data-reveal-yours="rows" className="mt-5 grid gap-2.5 px-2.5">
      {/* The faces' column says what it is once (the check's cold read: every reader stopped on them). */}
      {also && (
        <li className="-mb-1.5 flex justify-end">
          <small className="text-badge font-bold uppercase text-muted-foreground" style={{ marginRight: 40 + 12 }}>
            Also started
          </small>
        </li>
      )}
      {l.starters.map((x) => (
        <Row key={x.name} x={x} line={whyOf(x.items)} look={look} also={also} />
      ))}
      {/* What no row carries (predictions, the rest), so the rows add up to the night (the check's first finding). */}
      {l.other?.map((o) => (
        <li key={o.label} className="flex items-center gap-3">
          <small className="type-small min-w-0 flex-1 text-muted-foreground" style={{ paddingLeft: 52 }}>
            {o.label}
          </small>
          <b className={`type-num w-10 flex-none text-right text-num-row ${o.points < 0 ? "text-live" : "text-foreground"}`}>{signed(o.points)}</b>
        </li>
      ))}
      {bench && (
        <li data-reveal-bench className="list-none border-t border-edge pt-2.5 opacity-55">
          <ul>
            <Row x={bench} line={bench.out ? `Went home · ${l.best ? "not counted" : "on your bench"}` : l.best ? "Not counted" : (passes ?? "On your bench")} look={look} also={also} points={!(l.best && bench.out)} />
          </ul>
        </li>
      )}
    </ul>
  );
}

/**
 * Your answers on a game of questions' slide (lane 5, C39): a row each, the face (56 px) or the answer in words, what it asked and what
 * it paid; each mark lands in turn (opacity and scale, 300 ms, 250 ms apart), then the ladder. A season's call out fades to 45%.
 */
function Answers({ list }: { list: NonNullable<NonNullable<RevealSlide["game"]>["answers"]> }) {
  return (
    <ul data-reveal-answers className="mt-4 grid gap-2.5">
      {list.slice(0, 5).map((a, i) => (
        <li key={`${a.ask}:${i}`} data-reveal-answer={a.mark} className={`flex items-center gap-3 ${a.mark === "wrong" ? "opacity-45" : ""}`}>
          <span className="relative flex-none">
            {a.photo ? (
              <Face src={a.photo} name={a.said} className={`size-14 rounded-[3px] ${a.mark === "wrong" ? "grayscale" : ""}`} />
            ) : (
              <b className="type-row grid size-14 place-items-center rounded-[3px] bg-secondary">{a.said}</b>
            )}
            {(a.mark === "right" || a.mark === "wrong") && (
              <i
                aria-hidden
                className={`absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full motion-safe:animate-[chip-land_.3s_cubic-bezier(.16,1,.3,1)_both] ${a.mark === "right" ? "bg-good text-good-foreground" : "bg-secondary text-muted-foreground"}`}
                style={{ animationDelay: `${300 + i * 250}ms` }}
              >
                {a.mark === "right" ? <Check className="size-3" strokeWidth={4} /> : <X className="size-3" strokeWidth={4} />}
              </i>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <small className="type-small block truncate text-muted-foreground">{a.ask}</small>
            <b className="type-row block truncate">{a.said}</b>
            <small className={`type-small block ${a.mark === "right" ? "text-good" : "text-muted-foreground"}`}>{a.payoff}</small>
          </span>
          <span className="sr-only">{a.mark === "right" ? "Right" : a.mark === "wrong" ? "Wrong" : a.mark === "off" ? "Doesn't count" : "Still to settle"}</span>
        </li>
      ))}
    </ul>
  );
}

/** The slide's change, big: "UP TO 2ND", "Danny stayed", Outlast's "You lost Ori" (Live Red when it cost you). */
function Big({ lost, children }: { lost: boolean; children: React.ReactNode }) {
  return (
    <b data-reveal-change className={`type-caption block text-headline italic leading-[0.95] [text-wrap:balance] ${lost ? "text-live" : ""}`}>
      {children}
    </b>
  );
}

/** A pool's night, yours first (A15): the pick's face at 120 px, "Ori stayed" (or "went home" in Live Red), then the run as cells with
 *  the new one filling ("6 in a row"), or the hearts with tonight's one emptying, and the night's words. Reduced motion: the end state. */
function CoopNight({ c }: { c: NonNullable<NonNullable<RevealSlide["game"]>["coop"]> }) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAfter(true), 450);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="mb-3">
      <Hearts left={after ? c.to : c.from} of={c.of} size={40} />
    </div>
  );
}

function PoolNight({ g, lost }: { g: NonNullable<RevealSlide["game"]>; lost: boolean }) {
  const [after, setAfter] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setAfter(true), 450);
    return () => clearTimeout(id);
  }, []);
  const f = g.faces?.[0] ?? null;
  const st = g.streak!;
  const lv = g.lives ?? null;
  const cells = Math.min(13, st.to);
  return (
    <div className="grid justify-items-start gap-3">
      {f && <Face src={f.photo} name={f.name} className={`size-30 rounded-[4px] text-num-lead ${f.fate === "out" ? "grayscale" : ""}`} />}
      <Big lost={lost}>{g.title}</Big>
      {lv ? (
        <span data-reveal-hearts className="flex items-center gap-2" aria-label={`${lv.to} of ${lv.of} lives left`}>
          {Array.from({ length: lv.of }, (_, i) => {
            const full = i < (after ? lv.to : lv.from);
            return <Heart key={i} aria-hidden className={`size-10 transition-[fill,color,transform] duration-300 motion-reduce:transition-none ${full ? "fill-foreground text-foreground" : "text-edge"} ${!full && i < lv.from && after ? "scale-90" : ""}`} />;
          })}
        </span>
      ) : st.to > 0 ? (
        <span className="grid gap-2">
          <span data-reveal-run className="flex flex-wrap gap-[3px]" aria-hidden>
            {Array.from({ length: cells }, (_, i) => {
              const fresh = i === cells - 1 && st.to > st.from;
              return <i key={i} className={`block size-[18px] rounded-[2px] bg-foreground transition-[opacity,transform] duration-300 motion-reduce:transition-none ${fresh && !after ? "scale-50 opacity-0" : ""}`} />;
            })}
          </span>
          <span className="flex items-baseline gap-2">
            <b className="type-score text-num-lead">{st.to}</b>
            <span className="text-body text-muted-foreground">in a row</span>
          </span>
        </span>
      ) : null}
      {(lv || st.to === 0) && g.line && <p className="text-body leading-snug text-muted-foreground">{g.line}</p>}
    </div>
  );
}

/** Everyone, up to six rows of 36 px (place, face, name, the episode's change, total), yours lifted; it reorders once after 600 ms. */
function Ladder({ t }: { t: NonNullable<RevealSlide["table"]> }) {
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMoved(true), 600);
    return () => clearTimeout(id);
  }, []);
  const look = usePeopleLook(t.rows.map((x) => ({ id: x.userId ?? x.playerId, name: x.name })));
  const key = moved ? "after" : "before";
  const order = [...t.rows].sort((a, b) => a[key].place - b[key].place || a.name.localeCompare(b.name)).map((x) => x.playerId);
  const ROW = 40;
  const n = Math.min(6, t.rows.length);
  // The game's own unit (lane 7 part 2): worth in dollars, episodes won as a bare count, points otherwise.
  const $ = t.unit === "worth";
  const val = (v: number) => ($ ? `$${total(v)}` : total(v));
  const delta = (d: number) => `${d > 0 ? "+" : "−"}${$ ? "$" : ""}${Math.abs(d) >= 100 ? Math.round(Math.abs(d)).toLocaleString("en-US") : Math.round(Math.abs(d) * 10) / 10}`;
  if (t.teams?.length) return <TeamLadder t={t} moved={moved} />;
  // Knockouts' next cut: a Live Red rule over the first seat below it, once the ladder has moved.
  const going = new Set(t.cut?.going ?? []);
  const line = t.cut ? order.findIndex((id) => going.has(id)) : -1;
  const cutOut = new Set(t.outs ?? []);
  // The cut's own room: the seats under it move down to make it, its words above the rule at the right.
  const GAP = line > 0 && line < 6 ? 22 : 0;
  const y = (i: number) => i * ROW + (GAP && i >= line ? GAP : 0);
  return (
    <div data-reveal-ladder={moved ? "after" : "before"} className="relative mt-5" style={{ height: n * ROW + GAP }}>
      {GAP > 0 && (
        <div data-reveal-cut aria-label={`Cut after Ep ${t.cut!.after}`} className="absolute inset-x-0 flex items-end justify-end border-b border-live pb-0.5" style={{ top: line * ROW, height: GAP - 4 }}>
          <span className="text-badge font-bold uppercase leading-none text-live">Cut after Ep {t.cut!.after}</span>
        </div>
      )}
      {t.rows.map((x) => {
        const i = order.indexOf(x.playerId);
        if (i >= 6) return null;
        const at = x[key];
        const d = Math.round((x.after.total - x.before.total) * 10) / 10;
        return (
          <div
            key={x.playerId}
            className={`absolute inset-x-0 flex h-9 items-center gap-2.5 rounded-[3px] px-2.5 transition-transform duration-[420ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${x.you ? "z-[1] bg-secondary" : ""} ${cutOut.has(x.playerId) ? "opacity-45" : ""}`}
            style={{ transform: `translateY(${y(i)}px)` }}
          >
            <span className="type-num w-9 text-num-row">{cutOut.has(x.playerId) ? "Out" : placeOf(at.rank, at.place)}</span>
            <Avatar id={x.userId ?? x.playerId} name={x.name} size={24} colour={look.colour(x.userId ?? x.playerId)} />
            <b className="min-w-0 flex-1 truncate text-row font-semibold">{x.you ? "You" : first(x.name)}</b>
            {/* The playoffs decide the order once they're on (lane 7 part 11): how far each went, in with the new order. */}
            {x.ran && <small data-ran className={`flex-none text-detail font-semibold transition-opacity duration-300 motion-reduce:transition-none ${moved ? "" : "opacity-0"}`}>{x.ran.replace(/ · .*/, "")}</small>}
            {/* Head to head ranks by record, so the record is its number (points would contradict the order). */}
            {/* A pool on lives: its hearts, tonight's change in them, never a streak's number (A15). */}
            {x.lives ? (
              <Hearts left={moved ? x.lives.after : x.lives.before} of={x.lives.of} size={14} />
            ) : (
              <>
                {d !== 0 && !x.record && <small className="type-num text-detail text-muted-foreground">{delta(d)}</small>}
                <span className={`type-num text-right ${x.ran ? "text-detail text-muted-foreground" : x.record ? "text-num-row" : "min-w-10 text-num"}`}>{x.record ?? val(at.total)}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Couch teams' ladder (lane 7 part 2): a row a team (its name, its people's faces, its points), yours lifted; it reorders as the
 *  people's ladder does. */
function TeamLadder({ t, moved }: { t: NonNullable<RevealSlide["table"]>; moved: boolean }) {
  const teams = t.teams!;
  const look = usePeopleLook(teams.flatMap((x) => x.members));
  const key = moved ? "after" : "before";
  const order = [...teams].sort((a, b) => a[key].place - b[key].place || a.name.localeCompare(b.name)).map((x) => x.id);
  const ROW = 48;
  return (
    <div data-reveal-ladder={moved ? "after" : "before"} data-reveal-teams className="relative mt-5" style={{ height: Math.min(6, teams.length) * ROW }}>
      {teams.map((x) => {
        const i = order.indexOf(x.id);
        if (i >= 6) return null;
        const at = x[key];
        const d = Math.round((x.after.total - x.before.total) * 10) / 10;
        return (
          <div
            key={x.id}
            className={`absolute inset-x-0 flex h-11 items-center gap-2.5 rounded-[3px] px-2.5 transition-transform duration-[420ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${x.you ? "z-[1] bg-secondary" : ""}`}
            style={{ transform: `translateY(${i * ROW}px)` }}
          >
            <span className="type-num w-9 text-num-row">{ordinal(at.place)}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">{x.name}</b>
              <span className="mt-0.5 flex gap-1">
                {x.members.map((y) => (
                  <Avatar key={y.id} id={y.id} name={y.name} size={16} colour={look.colour(y.id)} />
                ))}
              </span>
            </span>
            {d !== 0 && <small className="type-num text-detail text-muted-foreground">{signed(d)}</small>}
            <span className="type-num min-w-10 text-right text-num">{total(at.total)}</span>
          </div>
        );
      })}
    </div>
  );
}

/** A game that ended with this episode, as its winner's slide draws it (from the game's own read, at your mark). */
export interface Podium {
  leagueId: string;
  name: string;
  /** The top three seats, by place (ties side by side on one step). */
  top: { id: string; name: string; place: number; total: number; you: boolean }[];
  you: { place: number; tied: boolean; total: number } | null;
  winners: string[];
  /** The gap to 2nd when you won it alone. */
  ahead: { by: number; of: string } | null;
  /** How its totals count: a pool's are runs ("5 in a row"), a pool on lives its lives left (A17), every other game's points. */
  unit: "points" | "run" | "lives" | "bank";
  /** Head to head (lane 2): won by its record and playoffs, never its points: your record in words, and whether a playoffs decided it. */
  h2h: { you: string | null; playoffs: boolean; /** How your playoffs went ("lost the final to Alex", "Beat Jordan in the final"), and whether a final decided it. */ ran: string | null; final: boolean } | null;
  /** Its season as a race (lib/sports/race.ts seasonRaceOf, as its Standings draws it), for Your season; null for a pool. */
  race: (NonNullable<ReturnType<typeof seasonRaceOf>> & { from: number }) | null;
}

/** Your playoffs on your own card (lane 7 part 11): whom you beat or lost to in the final, by name (a team's own name), else the round
 *  you went out in. */
function finalLineOf(g: GameView, me: GameView["table"][number] | null): string | null {
  const run = playoffRun(g.matchups?.playoffs, me ? (me.side?.id ?? me.playerId) : null);
  if (!run) return null;
  const them = run.vs ? g.table.find((r) => (r.side?.id ?? r.playerId) === run.vs) : null;
  const vs = them ? (them.side ? them.side.name : first(them.name)) : null;
  if (!vs || !run.round) return run.how === "won" ? null : runTail(run);
  // The final's score (the cold read: "8 to 8" was a tap away), and what split a level one.
  const score = run.score ? `${total(run.score.mine)} to ${total(run.score.theirs)}` : null;
  if (run.level) return run.how === "won" ? `Level with ${vs} in the final, ${score} · you had the ${LEVEL_WORDS}` : run.how === "lost" ? `level in the final, ${score} · ${vs} had the ${LEVEL_WORDS}` : runTail(run);
  if (run.how === "won") return [`Beat ${vs}`, score, "in the final"].filter(Boolean).join(" ");
  return run.how === "lost" ? ["lost the final to", vs, score].filter(Boolean).join(" ") : runTail(run);
}

export function podiumsOf(play: GameView[] | null | undefined, n: number): Podium[] {
  const out: Podium[] = [];
  for (const g of play ?? []) {
    if (!g.over || g.through !== n || g.table.length < 2) continue;
    const rows = [...g.table].sort((a, b) => a.place - b.place);
    const me = rows.find((x) => x.you) ?? null;
    const winners = rows.filter((x) => x.place === 1);
    const second = rows.find((x) => x.place > 1);
    const from = Math.max(1, g.from ?? 1);
    // A pool on lives is won by lasting (A17: "Last one standing: Sam · you were 2nd"), its number the lives left, never its points.
    const lives = g.table.some((x) => x.lives != null);
    const tot = (x: (typeof rows)[number]) => (lives ? (x.lives ?? 0) : x.total);
    const race =
      leadOf(g.page) === "streak" || lives
        ? null
        : seasonRaceOf({
            episodes: Array.from({ length: Math.max(0, g.through - from + 1) }, (_, i) => from + i),
            rows: g.plays.rows as Parameters<typeof seasonRaceOf>[0]["rows"],
            table: g.table.map((r) => ({ playerId: r.playerId, userId: r.userId ?? null, name: r.name })),
            you: me?.playerId ?? null,
          });
    out.push({
      leagueId: g.leagueId,
      name: g.name,
      top: rows.filter((x) => x.place <= 3).slice(0, 5).map((x) => ({ id: x.userId ?? x.playerId, name: x.name, place: x.place, total: tot(x), you: x.you })),
      you: me ? { place: me.place, tied: rows.some((x) => x !== me && x.place === me.place), total: tot(me) } : null,
      winners: winners.map((x) => (x.you ? "You" : first(x.name))),
      h2h: leadOf(g.page) === "head-to-head" ? { you: me ? recordWords(me.record) : null, playoffs: !!g.matchups?.playoffs, ran: finalLineOf(g, me), final: wonFinal(g.matchups?.playoffs) } : null,
      ahead: leadOf(g.page) !== "head-to-head" && !lives && me && me.place === 1 && winners.length === 1 && second ? { by: Math.round((me.total - second.total) * 10) / 10, of: first(second.name) } : null,
      unit: lives ? "lives" : leadOf(g.page) === "streak" ? "run" : g.page.facts.bank != null ? "bank" : "points",
      race: race ? { ...race, from } : null,
    });
  }
  // A game you won first: the night's news for you, never under a loss (BACKLOG 464).
  return out.sort((a, b) => Number(b.you?.place === 1) - Number(a.you?.place === 1));
}

const titleOf = (p: Podium) => (p.you?.place === 1 ? (p.winners.length > 1 ? `You and ${p.winners.filter((w) => w !== "You").join(" and ")} tied` : "You won") : `${p.winners.join(" and ")} ${p.winners.length > 1 ? "tied" : "won"}`);
// A bank is whole with a comma, never points (lane 5's end: "You won · 1951.66 points"); its gap a bare number ("900 ahead of Riley").
const bankN = (n: number) => `${n < 0 ? "−" : ""}${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
const pts = (n: number, unit: Podium["unit"] = "points") => (unit === "bank" ? `Bank ${bankN(n)}` : unit === "run" ? `${n} in a row` : unit === "lives" ? `${n} ${n === 1 ? "life" : "lives"} left` : `${n < 0 ? `−${-n}` : n} ${Math.abs(n) === 1 ? "point" : "points"}`);
/** A pool on lives, its end in words (A17): "Last one standing · 1 life left", "Last one standing: Sam · you were 2nd". */
const standingLine = (p: Podium) =>
  p.you?.place === 1
    ? p.winners.length > 1
      ? `Last ones standing · ${pts(p.you.total, "lives")}`
      : `Last one standing · ${pts(p.you.total, "lives")}`
    : `Last one standing: ${p.winners.join(" and ")}${p.you ? ` · you were ${placeWords(p.you.place, p.you.tied).toLowerCase()}` : ""}`;

/** A game's decisive numbers in one line (the data lover's: the final total and the margin): "40 points, by 7 over Jordan", "Jordan
 *  won with 41 points · you 38". */
function decisive(p: Podium): string {
  const u = (n: number) => pts(n, p.unit);
  // Head to head is won by its record and playoffs: "Jordan won the final · you were 5th".
  if (p.h2h) {
    const how = p.h2h.final ? "won the final" : p.h2h.playoffs ? "won the playoffs" : "won";
    if (p.you?.place === 1) return `You ${how}${p.h2h.you ? ` · ${p.h2h.you}` : ""}`;
    return `${p.winners.join(" and ")} ${how}${p.you ? ` · you were ${placeWords(p.you.place, p.you.tied).toLowerCase()}` : ""}`;
  }
  if (p.unit === "lives") return standingLine(p);
  const win = p.top.find((x) => x.place === 1);
  if (!p.you) return win ? `${p.winners.join(" and ")} won with ${u(win.total)}` : "";
  if (p.you.place === 1) return p.ahead ? `You won · ${u(p.you.total)}, by ${p.unit === "bank" ? bankN(p.ahead.by) : p.ahead.by} over ${p.ahead.of}` : `A tie for 1st · ${u(p.you.total)}`;
  return `${p.winners.join(" and ")} won with ${win ? u(win.total) : "the most"} · you ${p.unit === "run" ? `${p.you.total} in a row` : p.you.total}`;
}

/** At a season's end, a game's winner's slide (every kind): "YOU WON", your season in one line, the podium rising 3rd, 2nd, 1st. */
export function WinnerSlide({ p, inCard = false, before = null }: { p: Podium; /** The game page's end card (lane 1 part 5): no kicker, 30 px caps, still (nothing plays on a page's first paint). */ inCard?: boolean; /** Said first on the line ("Ended Episode 13"). */ before?: string | null }) {
  const title = titleOf(p);
  // Two named steps (C41): the slide's headline, a long title a card's; the card's always the card's.
  const size = inCard || title.length > 14 ? "text-headline-card" : "text-headline";
  const u = (n: number) => pts(n, p.unit);
  const own = p.unit === "lives" ? standingLine(p) : p.h2h && p.you ? (p.you.place === 1 ? (p.h2h.ran ?? p.h2h.you) : [`You were ${placeWords(p.you.place, p.you.tied).toLowerCase()}`, p.h2h.ran ?? p.h2h.you].filter(Boolean).join(" · ")) : p.you ? (p.ahead ? `${u(p.you.total)} · ${p.unit === "run" ? `${p.ahead.by} longer than` : `${p.unit === "bank" ? bankN(p.ahead.by) : pts(p.ahead.by)} ahead of`} ${p.ahead.of}` : p.you.place === 1 ? u(p.you.total) : `You were ${placeWords(p.you.place, p.you.tied).toLowerCase()} · ${u(p.you.total)}`) : null;
  // A watcher's (nobody's "you"): the winner's number.
  const theirs = !p.you && inCard && !p.h2h ? (((w) => (w ? u(w.total) : null))(p.top.find((x) => x.place === 1))) : null;
  const said = own ?? theirs;
  const line = before ? [before, said ? said.charAt(0).toLowerCase() + said.slice(1) : null].filter(Boolean).join(" · ") : said;
  const look = usePeopleLook(p.top.map((x) => ({ id: x.id, name: x.name })));
  // 2nd left, 1st in the middle and 16 px higher, 3rd right; ties side by side on their step.
  const step = (k: number) => p.top.filter((x) => x.place === k || (k === 3 && x.place > 3));
  const steps = [
    { k: 2, rise: 1, lift: 0 },
    { k: 1, rise: 2, lift: 16 },
    { k: 3, rise: 0, lift: 0 },
  ];
  return (
    <div data-reveal-winner={inCard ? undefined : p.leagueId} data-end-podium={inCard ? p.leagueId : undefined}>
      {!inCard && <Kicker id={p.leagueId} name={p.name} tail="Final" />}
      <b className={`type-caption block italic leading-[0.95] [text-wrap:balance] ${size} ${p.you?.place === 1 ? "text-good" : ""}`}>{title}</b>
      {line && <p className={`mt-2 text-muted-foreground ${inCard ? "text-row leading-snug" : "type-body"}`}>{line}</p>}
      <div aria-hidden className={`${inCard ? "mt-5" : "mt-8"} flex items-end justify-center gap-4`}>
        {steps.map(({ k, rise, lift }) => (
          <div key={k} className="flex gap-1.5" style={{ marginBottom: lift }}>
            {step(k).map((x) => (
              <span key={x.id} className={`${inCard ? "" : "nd-rise "}flex w-[64px] flex-col items-center gap-1`} style={inCard ? undefined : { animationDelay: `${rise * 120}ms` }}>
                <span className={`rounded-[9px] ${x.you ? "shadow-[0_0_0_2px_var(--background),0_0_0_4.5px_var(--foreground)]" : ""}`}>
                  <Avatar id={x.id} name={x.name} size={56} colour={look.colour(x.id)} />
                </span>
                <span className="w-full truncate text-center text-detail font-semibold">{x.you ? "You" : first(x.name)}</span>
                <b className="type-num text-num-row leading-none text-muted-foreground">{ordinal(x.place)}</b>
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="sr-only">{p.top.map((x) => `${ordinal(x.place)}: ${x.you ? "you" : x.name}`).join(", ")}</p>
    </div>
  );
}

/** After the winners' slides, one "Your season": a row a game, your finish big and who won. */
export function YourSeasonSlide({ podiums, season }: { podiums: Podium[]; season: string }) {
  // Lane 2 (576 (m)): the first points game's season as its race, yours the white line, drawn an episode at a time.
  const raced = podiums.find((p) => p.race && p.you) ?? null;
  const [lit, setLit] = useState<string | null>(null);
  const steps = raced?.race ? raced.race.race.steps.length : 0;
  return (
    <div data-reveal-season>
      <span className="type-kicker mb-3 block text-muted-foreground">{season}</span>
      <b className="type-caption block text-headline italic leading-[0.95] [text-wrap:balance]">Your season</b>
      {raced?.race && (
        <div data-reveal-race className="mt-4 motion-reduce:![animation:none]" style={{ animation: `out-wipe ${Math.min(2400, 160 * steps)}ms steps(${Math.max(1, steps)}, jump-end) 350ms both` }}>
          <RaceChart
            race={raced.race.race}
            caption={`${raced.name} · ${raced.race.h2h ? "wins" : "points"} after each episode`}
            unit={raced.race.h2h ? "Wins" : "Points"}
            top={raced.race.top}
            xLabels={raced.race.labels.map((l, i) => (l ? `Ep ${raced.race!.from + i}` : null))}
            lit={lit}
            onLit={setLit}
          />
        </div>
      )}
      <div className="mt-5 flex flex-col">
        {podiums.map((p, i) => {
          const won = p.you?.place === 1;
          return (
            <div key={p.leagueId} className="nd-rise flex min-h-14 items-center gap-3 border-t border-border py-2" style={{ animationDelay: `${120 + i * 120}ms` }}>
              <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: gameMark(p.leagueId, p.name).color }} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{p.name}</b>
                <small className="block truncate text-detail text-muted-foreground">{decisive(p)}</small>
              </span>
              {p.you && <b className={`type-num flex-none text-num leading-none ${won ? "text-good" : ""}`}>{ordinal(p.you.place)}</b>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Whether the reveal draws the slides (a read made since they were). */
export const hasSlides = (r: SeasonReveal) => Array.isArray(r.slides) && r.slides.length > 0;
