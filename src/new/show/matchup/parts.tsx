"use client";

// Head to head's parts (docs/design-round/h2h-spec.md), each drawn from one `Match` (lib/game/h2h/match.ts: the server's sums, with their people on them).
// You're always on the left and they're always on the right, on every screen and at every size, so once it's learnt it's learnt.
//
// HOW A SCORE IS DRAWN, for any card that sets one person beside another (the reveal's other cards too). Three parts, one picture at every size:
//
//   <ScoreLine>  Two scores either side of a middle line, and under them the bar. A row of the league, a game of somebody's season, the tile. The head and a pair of
//            castaways are the same thing larger.
//   <Lead>   The bar: who came out ahead, and by how much. It starts at the middle line and goes toward whoever did, in their own colour, as long as the
//            difference. It's drawn from a difference, never from a score: a score of −5 has no bar of its own.
//   <Level>  Nobody ahead: an equals sign between the two scores, in the middle line's place. 8 = 8.
//   <Fig>    A score. Digits under digits in a column of its own, as wide as the page's widest, the minus hanging outside it.
//
//   1. One scale a page. <Scaled> round the page sets it (match.ts `reach`), and every bar's box is as wide as every other (28px in from each side of the phone),
//      so a pair's bar can be held against the whole game's and against anybody else's. The pairs add up to the head.
//   2. Whoever's ahead is in the ink, the other's muted. Somebody's colour is only ever their face's and their bar's: no number, good or bad, has one.
//   3. Alone (the head, a pair), a score stands in the middle of its half. In a list it's in the column.
//   4. A reason reads left to right on both sides, its points first with their sign: +2, −4. The biggest first. Past four, three and "2 more" with what they come
//      to, so the column still adds up; a tap opens them.
//   5. A column is that person's team. Somebody you both have is in both, and a pair like any other: 12 = 12. A captain wears ×2 and their number has it in.
import { ChevronDown, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { createContext, useContext, useState, type ReactNode } from "react";
import { groundOf } from "@/lib/face/draw";
import { BOT_FACE } from "@/lib/faces";
import { ord } from "@/lib/game/glance";
import { ahead, brief, missed, num, reach, reasons, recordParts, room, roomOf, said, sum, threat, who, type Match, type Pair, type Person, type Rec, type Side } from "@/lib/game/h2h/match";
import { epName, epTitle } from "@/lib/game/show-words";
import { Avatar } from "../../ui/bars";
import { CaptainTag } from "../../ui/captain";
import { faceUri } from "../../ui/face-art";
import { FitFirst, FitName } from "../../ui/fit-line";
import { Face } from "../parts";
import { useLook } from "../people-look";

/** What's round a game: the show's words for an episode, where its faces and rows lead, and what it stands on (a sheet is a card already, so its groups are the
 *  page's ground). */
export interface Place {
  words: Parameters<typeof epName>[0] & { episode: string };
  onCast?: (id: string, n: number) => void;
  onGame?: (person: string, n: number) => void;
  onPerson?: (id: string) => void;
  sheet?: boolean;
}
const At = createContext<Place>({ words: { episode: "Episode" } });
export const InPlace = ({ at, children }: { at: Place; children: ReactNode }) => <At value={at}>{children}</At>;
export const usePlace = () => useContext(At);
/** What a group of rows stands on. */
export function useGround() {
  return usePlace().sheet ? "bg-background" : "bg-card";
}
export function Group({ className = "", children, ...rest }: { className?: string; children: ReactNode } & Record<`data-${string}`, string | number | boolean | undefined>) {
  return <div {...rest} className={`rounded-[4px] ${useGround()} ${className}`}>{children}</div>;
}
/** A castaway's face, the way to their card. */
export function CastDoor({ p, n, label = p.name, className = "", children }: { p: Person; n: number; label?: string; className?: string; children: ReactNode }) {
  const { onCast } = usePlace();
  return onCast ? <button type="button" aria-label={label} onClick={() => onCast(p.id, n)} className={`nd-press ${className}`}>{children}</button> : <span className={className}>{children}</span>;
}

/** "Won 3 · Lost 2 · Tied 1": the word before every number, a tie only where there's been one. Broken only between its parts. */
export function Record({ rec, className = "" }: { rec: Rec; className?: string }) {
  const parts = recordParts(rec);
  return (
    <span className={`text-detail tabular-nums ${className}`}>
      {parts.map((p, i) => (
        <span key={p}>
          <span className="whitespace-nowrap">{`${p}${i < parts.length - 1 ? " ·" : ""}`}</span>{" "}
        </span>
      ))}
    </span>
  );
}

/** Somebody's face standing on their own colour, with no box round it (a picture of theirs keeps its square). */
function Standing({ s, size }: { s: Side; size: number }) {
  const look = useLook();
  const pic = s.bot ? null : look.picture(s.face);
  const seed = s.bot ? BOT_FACE : pic ? null : look.face(s.face);
  // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
  return seed ? <img src={faceUri(seed, s.bot ? null : look.colour(s.face), size)} alt="" draggable={false} style={{ width: size, height: size }} className="block flex-none" /> : <Avatar id={s.face} name={s.name} size={size} />;
}

/** The ground of somebody with no colour of their own: a bot (what its face is drawn on: lib/face/draw.ts), or the middle score. */
const NOBODY = "#262c39";

/** A page's scale: what its longest bar stands for, and how wide a score is on it. */
const Scale = createContext({ most: 1, w: 2, half: false });
/** Round everything on a page that shows a score. `page`: every game on it; `whole`: those shown person by person. */
export function Scaled({ page, whole = [], children }: { page: Match[]; whole?: Match[]; children: ReactNode }) {
  return <Scale value={{ most: reach(page, whole), ...roomOf(page) }}>{children}</Scale>;
}
/** A score in its column: the digits to the right of a box as wide as the widest, whatever's before them hanging out to its left. */
export function Fig({ v, w, half = false, signed = false, className = "" }: { v: number; w?: number; half?: boolean; signed?: boolean; className?: string }) {
  const page = useContext(Scale);
  const [wide, h] = w === undefined ? [page.w, page.half] : [w, half];
  return (
    <b className={`type-num inline-flex flex-none justify-end whitespace-nowrap ${className}`} style={{ width: `${wide + (h ? 1.5 : 0)}ch` }}>
      <span>{`${signed && v > 0 ? "+" : ""}${num(v)}`}</span>
      {h && Number.isInteger(v) && <span aria-hidden className="w-[1.5ch]" />}
    </b>
  );
}
/** A score by itself: its digits in the middle of the room it has, the minus outside them. */
const Alone = ({ v, className = "", style }: { v: number; className?: string; style?: { fontSize: string } }) => (
  <b className={`relative whitespace-nowrap leading-none ${className}`} style={style}>
    {v < 0 && <span className="absolute right-full [font-stretch:62%]">−</span>}
    {num(Math.abs(v))}
  </b>
);
/** What a bar of theirs is drawn in: their face's own colour; the robot's grey for a bot, and for the middle score. */
function useTone() {
  const look = useLook();
  return (s: Side | null) => (!s || s.bot ? "#aab3c2" : `color-mix(in srgb, ${look.colour(s.face)}, #fff 10%)`);
}
/** How much of each half a bar leaves clear at its far end: a face stands there, or "by 8" does. */
const CLEAR = 44;
/** Who came out ahead, and by how much. `tones`: the left one's colour and the right one's. `by`: said at its end too. */
function Lead({ gap, tones, thick = 8, by = false, className = "" }: { gap: number; tones: [string, string]; thick?: number; by?: boolean; className?: string }) {
  const { most } = useContext(Scale);
  const left = gap > 0;
  const long = `max(3px, calc((50% - ${CLEAR}px) * ${Math.min(1, Math.abs(gap) / most)}))`;
  return (
    <span className={`relative block w-full ${className}`} style={{ height: thick }} data-h2h-lead={gap}>
      <i aria-hidden className={`absolute inset-y-0 ${left ? "right-1/2 rounded-l-[2px]" : "left-1/2 rounded-r-[2px]"}`} style={{ width: long, background: tones[left ? 0 : 1] }} />
      {by && <b className="type-num absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-num-row" style={{ [left ? "right" : "left"]: `calc(50% + ${long} + 6px)` }}>{`by ${num(Math.abs(gap))}`}</b>}
    </span>
  );
}
/** Nobody ahead: an equals sign, where the middle line would be. */
const Level = ({ big = false, className = "" }: { big?: boolean; className?: string }) => (
  <span role="img" aria-label="Level" data-h2h-level className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 ${className}`}>
    <i className={`block border-current ${big ? "h-3 w-[18px] border-y-[3px]" : "h-2 w-3.5 border-y-2"}`} />
  </span>
);
/** The middle line. (It lies over the reasons, which are a button: never in a thumb's way.) */
const Middle = ({ className = "" }: { className?: string }) => <i aria-hidden className={`pointer-events-none absolute left-1/2 w-px -translate-x-1/2 ${className}`} />;
/** ×2 on a captain's face, in a league that has one (few do: nobody has to): the app's own tag, where every other page has it. Their number has it in. */
const Twice = ({ p }: { p: Person }) => (p.times ? <span data-h2h-captain={p.id}><CaptainTag times={p.times} /></span> : null);
/** One game as a line: whoever's on each side, their scores either side of the middle, and the bar under them. With no score yet, only who. */
export function ScoreLine({ left, right, a, b, tones, dim }: { left: ReactNode; right: ReactNode; a: number | null; b: number | null; tones: [string, string]; /** Whose score is the lesser. */ dim: "a" | "b" | null }) {
  const on = a !== null && b !== null;
  return (
    <span className="relative grid min-h-[34px] grid-cols-2">
      <span className={`flex min-w-0 items-start gap-1.5 ${on ? "pr-3.5" : "pr-2"}`}>
        {left}
        {on && <Fig v={a} className={`text-num ${dim === "a" ? "text-muted-foreground" : ""}`} />}
      </span>
      <span className={`flex min-w-0 items-start gap-1.5 ${on ? "pl-3.5" : "pl-2"}`}>
        {on && <Fig v={b} className={`text-num ${dim === "b" ? "text-muted-foreground" : ""}`} />}
        {right}
      </span>
      {on && a === b && <Level className="top-[11px]" />}
      {on && a !== b && <Middle className="inset-y-[-2px] bg-edge/70" />}
      {on && a !== b && <Lead gap={a - b} tones={tones} className="!absolute bottom-0 left-0" />}
    </span>
  );
}

export interface Step {
  back: (() => void) | null;
  on: (() => void) | null;
}
/** The head: the two of you, a half each in your own colours, and between you what there is to say so far: when it locks, then the scores. */
export function MatchHead({ m, locks = null, step }: { m: Match; locks?: [string, string] | null; step?: Step | null }) {
  const look = useLook();
  const tone = useTone();
  const { words } = usePlace();
  const ground = (s: Side) => (s.bot ? NOBODY : groundOf(look.colour(s.face)));
  const lost = (k: "a" | "b") => (m.winner === "a" || m.winner === "b") && m.winner !== k;
  const two = !!m.b || !!m.middle;
  const against = m.b ? m.b.total : (m.middle?.total ?? null);
  const gap = ahead(m);
  const behind = m.level ? (m.level === "a" ? "b" : "a") : gap ? (gap > 0 ? "b" : "a") : null;
  const blend = "linear-gradient(90deg, transparent 0, #000 72px)";
  // (Both the same size, whichever's longer.)
  const both = [m.a.total ?? 0, against ?? 0];
  const { w, half: halves } = room(both);
  const size = ["", "min(44px, 10.4vw)", "min(44px, 10.4vw)", "min(34px, 8vw)", "min(27px, 6.4vw)"][Math.min(4, w + (halves || both.some((x) => x <= -10) ? 1 : 0))];
  const half = (s: Side, k: "a" | "b") => (
    <div className={`flex min-w-0 flex-col ${k === "a" ? "items-start pl-3.5 pr-2" : "items-end pl-2 pr-3.5 text-right"}`} data-h2h-side={k}>
      <b className="type-caption max-w-full text-num-lead leading-none [overflow-wrap:anywhere]">{who(s)}</b>
      <Record rec={s.rec} className="mt-1.5 text-white/75" />
      {(s.notSet || s.waiting) && <span className="mt-1 text-detail font-semibold">{s.notSet ? "Lineup not set yet" : "Hasn’t watched yet"}</span>}
    </div>
  );
  const score = (total: number, k: "a" | "b") => (
    <span className="grid place-items-center" data-h2h-total={k}>
      <Alone v={total} className={`type-score ${behind === k ? "text-white/60" : "text-white"}`} style={{ fontSize: size }} />
    </span>
  );
  return (
    <section data-h2h-head={m.phase} className="relative isolate overflow-hidden text-white">
      <span aria-hidden className="absolute inset-y-0 left-0 -z-10 w-[calc(50%+36px)]" style={{ background: ground(m.a), ...(two ? {} : { width: "100%" }) }} />
      {two && <span aria-hidden className="absolute inset-y-0 right-0 -z-10 w-[calc(50%+36px)]" style={{ background: m.b ? ground(m.b) : NOBODY, maskImage: blend, WebkitMaskImage: blend }} />}
      {step ? (
        <div className="flex h-12 items-center justify-between px-1">
          <StepBtn dir="back" go={step.back} />
          <b className="type-caption min-w-0 text-center text-body leading-none" data-h2h-ep={m.n}>{`${epTitle(words, m.n, "long")}${m.round ? ` · ${m.round}` : ""}`}</b>
          <StepBtn dir="on" go={step.on} />
        </div>
      ) : <div className="h-4" />}
      <div className="relative flex h-[88px] items-end justify-between px-3.5">
        <span className={lost("a") ? "opacity-55" : ""}><Standing s={m.a} size={88} /></span>
        {m.b && <span className={lost("b") ? "opacity-55" : ""}><Standing s={m.b} size={88} /></span>}
        {two && (
          <div className="pointer-events-none absolute inset-x-[96px] inset-y-0">
            {m.a.total !== null && against !== null ? (
              <>
                <span className="grid h-full grid-cols-2 items-center">
                  {score(m.a.total, "a")}
                  {score(against, "b")}
                </span>
                {gap ? <Middle className="bottom-[-22px] top-3 bg-white/45" /> : <Level big className="top-1/2" />}
              </>
            ) : locks ? (
              <span className="grid h-full content-center text-center">
                {locks[0] && <span className="block text-detail text-white/75">{locks[0]}</span>}
                <b className="type-row mt-0.5 block text-balance leading-tight">{locks[1]}</b>
              </span>
            ) : null}
          </div>
        )}
      </div>
      {!!gap && <div className="relative mx-7 mt-2"><Lead gap={gap} tones={[tone(m.a), tone(m.b)]} thick={12} /></div>}
      <div className={`grid grid-cols-2 pb-3.5 ${gap ? "mt-2.5" : "mt-2"}`}>
        {half(m.a, "a")}
        {m.b ? half(m.b, "b") : m.middle ? (
          <div className="flex min-w-0 flex-col items-end pl-2 pr-3.5 text-right" data-h2h-side="b">
            <b className="type-caption text-num-lead leading-none">The middle score</b>
            <span className="mt-1.5 text-detail text-white/75">Half score more, half less</span>
          </div>
        ) : <div className="-mt-14 flex flex-col items-start justify-center pr-3.5"><b className="type-head">Nobody to play this time</b><span className="mt-1 text-detail text-white/75">{m.round ? `${who(m.a)} ${m.a.you ? "go" : "goes"} straight through.` : `${m.a.you ? "Your" : "Their"} points still count for the season.`}</span></div>}
      </div>
    </section>
  );
}
export function StepBtn({ dir, go }: { dir: "back" | "on"; go: (() => void) | null }) {
  const { words } = usePlace();
  const I = dir === "back" ? ChevronLeft : ChevronRight;
  return (
    <button type="button" aria-label={dir === "back" ? `The ${words.episode.toLowerCase()} before` : `The next ${words.episode.toLowerCase()}`} data-h2h-step={dir} disabled={!go} onClick={() => go?.()} className="nd-press grid size-11 place-items-center disabled:opacity-30">
      <I className="size-6" aria-hidden />
    </button>
  );
}

/** Somebody's nights, a bar each on the page's one scale, a night they lost points under the line. `big`: the best in the ink, it and the worst with their
 *  numbers, and which episode each is. */
export function Nights({ p, top, low, height, big = false, lit = null }: { p: Person; top: number; low: number; height: number; big?: boolean; /** Only these nights drawn, all in the ink, on a line as long as they've been in it: the ones that counted for somebody. */ lit?: Set<number> | null }) {
  const { words } = usePlace();
  const span = Math.max(1, top - low);
  const px = (v: number) => (Math.abs(v) / span) * height;
  const best = Math.max(...p.nights.map((x) => x.p));
  const worst = Math.min(...p.nights.map((x) => x.p));
  const at = (v: number) => p.nights.findIndex((x) => x.p === v);
  const [hi, lo] = [at(best), at(worst)];
  if (!p.nights.length) return null;
  return (
    <span role="img" aria-label={`${p.name}: best ${num(best)} in ${epName(words, p.nights[hi].n, "long")}, worst ${num(worst)} in ${epName(words, p.nights[lo].n, "long")}`} className={`relative flex w-full items-stretch ${big ? "gap-1.5" : "gap-[2px]"}`} data-h2h-nights={p.id}>
      {lit && <i aria-hidden className="absolute left-0 h-px bg-edge/70" style={{ bottom: px(Math.min(low, 0)), width: `min(100%, ${p.nights.length * 14 - 2}px)` }} />}
      {p.nights.map((x, i) => {
        const mark = big && (i === hi || i === lo);
        return (
          <span key={x.n} aria-hidden className={`flex min-w-0 flex-1 flex-col ${big ? "max-w-[34px]" : "max-w-[12px]"}`}>
            {big && <b className={`type-num mb-1 h-[15px] text-center text-num-row ${mark ? (i === hi ? "text-foreground" : "text-muted-foreground") : "invisible"}`}>{num(x.p)}</b>}
            <span className="relative block w-full" style={{ height: height + 2 }}>
              {lit && !lit.has(x.n) ? null : <i className={`absolute inset-x-0 rounded-[1px] ${lit || (big && i === hi) ? "bg-foreground" : "bg-edge"}`} style={x.p >= 0 ? { bottom: px(Math.min(low, 0)), height: px(x.p) + 2 } : { top: height + 2 - px(low), height: px(x.p), opacity: lit ? 1 : 0.6 }} />}
            </span>
            {big && <small className="mt-1.5 text-center text-badge leading-none text-muted-foreground">{x.n}</small>}
          </span>
        );
      })}
    </span>
  );
}
export function scaleOf(m: Match): { top: number; low: number } {
  const all = [...m.a.team, ...(m.b?.team ?? [])].flatMap((p) => p.nights.map((x) => x.p));
  return { top: Math.max(1, ...all), low: Math.min(0, ...all) };
}

/** The one of theirs to watch out for. */
export function Threat({ m }: { m: Match }) {
  const { words } = usePlace();
  const ground = useGround();
  const p = threat(m);
  if (!p) return null;
  const best = Math.max(...p.nights.map((x) => x.p));
  return (
    <section data-h2h-threat={p.id} className={`flex items-stretch gap-3.5 overflow-hidden rounded-[4px] ${ground} pr-3.5`}>
      <CastDoor p={p} n={m.n} className="relative block w-[104px] flex-none self-stretch">
        <Face src={p.photo} name={p.name} className="absolute inset-0 size-full object-cover" />
      </CastDoor>
      <div className="min-w-0 flex-1 py-3">
        <span className="type-small block text-muted-foreground">Watch out for</span>
        <b className="type-caption mt-1 block text-num-lead leading-none [overflow-wrap:anywhere]">{p.name}</b>
        <div className="mt-3">
          <Nights p={p} top={best} low={Math.min(0, ...p.nights.map((x) => x.p))} height={46} big />
        </div>
        <span className="type-small mt-1.5 block text-muted-foreground">{`Points each ${words.episode.toLowerCase()}`}</span>
      </div>
    </section>
  );
}

/** Somebody on a team before the episode: their face, their points so far, and the nights that make them up. Sitting this one out is said on them, not over a group of
 *  them, so both teams keep in step. */
function TeamRow({ p, n, end, scale, w, bench }: { p: Person; n: number; end: boolean; scale: { top: number; low: number }; /** The room the biggest takes; null while nobody's scored. */ w: { w: number; half: boolean } | null; bench: boolean }) {
  return (
    <div className={`flex min-h-14 min-w-0 items-start gap-2 py-2 ${end ? "flex-row-reverse text-right" : ""}`} data-h2h-has={p.id} data-h2h-sits={bench || undefined}>
      <CastDoor p={p} n={n} className="relative block size-10 flex-none before:absolute before:-inset-1 before:content-['']">
        <Face src={p.photo} name={p.name} className={`size-10 rounded-[3px] ${bench ? "opacity-55" : ""}`} />
        <Twice p={p} />
      </CastDoor>
      <span className={`min-w-0 flex-1 ${w ? "" : "self-center"}`}>
        <span className={`flex items-center gap-2 ${end ? "flex-row-reverse" : ""} ${bench ? "text-muted-foreground" : ""}`}>
          <b className="min-w-0 flex-1 text-row font-semibold leading-[20px]"><FitName px={15}>{p.name}</FitName></b>
          {w ? <Fig v={p.sofar} {...w} className="text-num leading-[20px]" /> : bench && <span className="flex-none text-detail">Bench</span>}
        </span>
        {w && (
          <span className={`flex h-[18px] items-end gap-2 ${end ? "flex-row-reverse" : ""}`}>
            <span className={`flex min-w-0 flex-1 ${end ? "justify-end" : ""}`}><Nights p={p} {...scale} height={14} /></span>
            <span className="w-9 flex-none text-right text-detail leading-none text-muted-foreground">{bench ? "Bench" : ""}</span>
          </span>
        )}
      </span>
    </div>
  );
}

/** Both teams before the episode, side by side: a column is that person's whole team, and somebody you both have is in both. Yours as you've set it, the bench
 *  last; theirs the best first, and nothing says who they've started until it locks. */
export function Teams({ m, hides }: { m: Match; /** When who they start shows, while it’s kept ("when it locks"); null where it does, or where nobody chooses (a best few). */ hides: string | null }) {
  const scale = scaleOf(m);
  const best = (l: Person[]) => [...l].sort((p, q) => q.sofar - p.sofar);
  const list = (s: Side) => (s.starters ? [...best(s.starters), ...best(s.bench)] : best(s.team));
  const [a, b] = [list(m.a), m.b ? list(m.b) : []];
  const w = [...a, ...b].some((p) => p.nights.length) ? room([...a, ...b].map((p) => p.sofar)) : null;
  const row = (s: Side, p: Person | undefined, end: boolean) => (p ? <TeamRow p={p} n={m.n} end={end} scale={scale} w={w} bench={!!s.starters && s.bench.includes(p)} /> : <span />);
  return (
    <section data-h2h-teams>
      <Title aside={w && "Points so far"}>{m.b ? "The teams" : m.a.you ? "Your team" : `${m.a.name}’s team`}</Title>
      <Group className={`px-3 pb-3 ${m.b ? "pt-3" : "pt-1.5"}`}>
        {m.b && (
          <div className="mb-1 grid grid-cols-2 gap-x-4 border-b border-border pb-1.5">
            {[m.a, m.b].map((s, i) => <h3 key={s.id} className={`type-label min-w-0 text-muted-foreground ${i ? "text-right" : ""}`}>{who(s)}</h3>)}
          </div>
        )}
        {Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (
          <div key={i} className={m.b ? "grid grid-cols-2 gap-x-4" : ""}>
            {row(m.a, a[i], false)}
            {m.b && row(m.b, b[i], true)}
          </div>
        ))}
        {m.b && hides && (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-balance border-t border-border pt-3 text-detail text-muted-foreground" data-h2h-locked>
            <Lock className="size-3.5 flex-none" aria-hidden />
            {`${m.a.you ? `Who ${m.b.name} starts shows` : "Who they start shows"} ${hides}`}
          </p>
        )}
      </Group>
    </section>
  );
}
export const Title = ({ aside, children }: { aside?: ReactNode; children: ReactNode }) => (
  <div className="mb-2 flex items-baseline justify-between gap-3">
    <h2 className="type-section">{children}</h2>
    {aside && <span className="type-small text-muted-foreground">{aside}</span>}
  </div>
);

/** What somebody got theirs for, in under their face: each with its points, and they add up to the number over them. */
function Whys({ p, open, w }: { p: Person; open: boolean; /** How wide the points are, in digits. */ w: number }) {
  const { first, more, twice } = reasons(p);
  const row = (k: string, v: number, words: ReactNode) => (
    <span key={k} className="flex items-baseline gap-[5px] text-detail leading-[19px]" data-h2h-why={v}>
      <Fig v={v} w={w + 0.9} signed className="text-num-row" />
      <span className="min-w-0 flex-1 text-muted-foreground">{words}</span>
    </span>
  );
  return (
    <>
      {[...first, ...(open ? more : [])].map((x) => row(x.label, x.p, brief(x.label)))}
      {!open && more.length > 0 && row("more", sum(more.map((x) => ({ points: x.p }))), <span className="flex items-center gap-1 font-semibold">{`${more.length} more`}<ChevronDown className="size-3.5" aria-hidden /></span>)}
      {twice && row(twice.label, twice.p, twice.label)}
    </>
  );
}
/** Two castaways read across, as the head reads the two of you: a face, a name and a score either side of the middle, and the bar from it to whoever's came out
 *  ahead. Under each, what they got it for. The same castaway twice, where you both started them, is a pair like any other. */
function Across({ p, n, tones }: { p: Pair; n: number; tones: [string, string] }) {
  const [open, setOpen] = useState(false);
  const gap = p.gap;
  const ground = useGround();
  const all = [p.a, p.b].flatMap((x) => x?.why ?? []);
  const w = Math.max(1, ...all.map((x) => String(Math.trunc(Math.abs(x.p))).length));
  const long = !open && [p.a, p.b].some((x) => x && reasons(x).more.length);
  const face = (x: Person | null) =>
    x ? (
      <CastDoor p={x} n={n} className="relative block size-14 flex-none">
        <Face src={x.photo} name={x.name} className="size-14 rounded-[3px]" />
        <Twice p={x} />
      </CastDoor>
    ) : <span className="size-14" />;
  const said = (x: Person | null, less: boolean) =>
    x ? (
      <span className="flex min-w-0 flex-col items-center justify-between py-0.5" data-h2h-line={x.id}>
        <b className={`max-w-full text-row font-semibold leading-tight ${less ? "text-muted-foreground" : ""}`}><FitName px={15} least={11}>{x.name}</FitName></b>
        <Alone v={x.points ?? 0} className={`type-num text-headline-card ${less ? "text-muted-foreground" : ""}`} />
      </span>
    ) : <span className="self-center px-1 text-center text-detail leading-tight text-muted-foreground">Nobody left to start</span>;
  const why = (
    <span className="mt-2 grid grid-cols-2 gap-x-4">
      <span className="grid min-w-0 content-start">{p.a && <Whys p={p.a} open={open} w={w} />}</span>
      <span className="grid min-w-0 content-start">{p.b && <Whys p={p.b} open={open} w={w} />}</span>
    </span>
  );
  return (
    <div className="border-t border-border py-3 first:border-t-0" data-h2h-across={gap}>
      <div className="relative">
        <Middle className="inset-y-0 bg-edge/70" />
        {gap === 0 && <Level className={`top-[41px] ${ground} py-1.5`} />}
        <div className="grid grid-cols-[56px_1fr_1fr_56px]">
          {face(p.a)}
          {said(p.a, gap < 0)}
          {said(p.b, gap > 0)}
          {face(p.b)}
        </div>
        {gap !== 0 && <Lead gap={gap} tones={tones} thick={10} by className="mt-2" />}
        {all.length > 0 && (long ? <button type="button" aria-label="Everything they got points for" onClick={() => setOpen(true)} className="nd-press block w-full text-left">{why}</button> : why)}
      </div>
    </div>
  );
}

/** Everybody who started, person beside person, what decided it first; what else counted that episode, so they add up to the two scores; then the benches, by the
 *  same word as before the episode (a best few choose themselves: whoever's left over didn't count). */
export function Sides({ m, bench = true, best = false }: { m: Match; bench?: boolean; best?: boolean }) {
  const tone = useTone();
  const ground = useGround();
  const tones: [string, string] = [tone(m.a), tone(m.b)];
  const sat = room([...m.a.bench, ...(m.b?.bench ?? [])].map((p) => p.points ?? 0));
  const would = new Set([missed(m, m.a) && `a${missed(m, m.a)}`, m.b && missed(m, m.b) && `b${missed(m, m.b)}`]);
  const [ba, bb] = [m.a.bench, m.b?.bench ?? []].map((b) => [...b].sort((p, q) => (q.points ?? 0) - (p.points ?? 0)));
  const seat = (p: Person | undefined, end: boolean) => {
    if (!p) return <span />;
    const w = would.has(`${end ? "b" : "a"}${p.id}`);
    return (
      <div className={`flex min-h-10 items-center gap-2 py-1 ${end ? "flex-row-reverse pl-3.5 text-right" : "pr-3.5"}`}>
        <CastDoor p={p} n={m.n} className="relative block flex-none before:absolute before:-inset-1.5 before:content-['']"><Face src={p.photo} name={p.name} className="size-7 rounded-[2px]" /></CastDoor>
        <span className="min-w-0 flex-1">
          <span className={`block text-row leading-tight ${w ? "font-semibold" : "text-muted-foreground"}`}><FitName px={15}>{p.name}</FitName></span>
          {w && <span className="block text-detail leading-tight"><FitFirst>{["Would’ve won"]}</FitFirst></span>}
        </span>
        <Fig v={p.points ?? 0} {...sat} className={`text-num ${w ? "" : "text-muted-foreground"}`} />
      </div>
    );
  };
  return (
    <section data-h2h-sides className={`rounded-[4px] ${ground} px-3`}>
      {m.pairs.map((p) => <Across key={`${p.a?.id}:${p.b?.id}`} p={p} n={m.n} tones={tones} />)}
      {m.b && (m.a.beside !== 0 || m.b.beside !== 0) && (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-border py-2.5 first:border-t-0" data-h2h-beside>
          <span className="grid justify-items-end"><Alone v={m.a.beside} className="type-num text-num" /></span>
          <span className="text-detail text-muted-foreground">Beside the lineup</span>
          <span className="grid justify-items-start"><Alone v={m.b.beside} className="type-num text-num" /></span>
        </div>
      )}
      {bench && (m.a.bench.length > 0 || !!m.b?.bench.length) && (
        <div className="border-t border-border py-3" data-h2h-bench>
          <p className="type-label mb-1 text-center text-muted-foreground">{best ? "Didn’t count" : "Bench"}</p>
          {Array.from({ length: Math.max(ba.length, bb.length) }, (_, i) => (
            <div key={i} className="grid grid-cols-2">
              {seat(ba[i], false)}
              {seat(bb[i], true)}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** A matchup as a row: the two of them at the ends, their scores meeting in the middle. The whole row is the way to its page; `still`, it's part
 *  of something that is already. */
export function MatchRow({ m, still = false, className = "" }: { m: Match; still?: boolean; className?: string }) {
  const tone = useTone();
  const { onGame } = usePlace();
  const gap = ahead(m);
  const less = m.level ? (m.level === "a" ? "b" : "a") : gap ? (gap > 0 ? "b" : "a") : null;
  const over = m.winner === "a" || m.winner === "b";
  const side = (s: Side, k: "a" | "b") => (
    <span className={`flex min-w-0 flex-1 gap-2 ${s.total === null ? "items-center" : "items-start"} ${k === "a" ? "" : "flex-row-reverse text-right"}`}>
      <Avatar id={s.face} name={s.name} size={34} bot={s.bot} />
      <span className="min-w-0 flex-1">
        <b className={`block text-row leading-[22px] ${s.you ? "font-extrabold" : "font-semibold"} ${over && less === k ? "text-muted-foreground" : ""}`}><FitName px={15} least={10}>{who(s)}</FitName></b>
        {m.level === k && <span className="block text-detail leading-tight text-muted-foreground">Won the tie</span>}
        {s.total === null && (s.notSet ? <span className="block text-detail leading-tight">Not set yet</span> : s.place !== null && <span className="block text-detail leading-tight text-muted-foreground">{ord(s.place)}</span>)}
      </span>
    </span>
  );
  const line = (
    <ScoreLine
      a={m.a.total}
      b={m.b ? m.b.total : (m.middle?.total ?? null)}
      tones={[tone(m.a), tone(m.b)]}
      dim={less}
      left={side(m.a, "a")}
      right={m.b ? side(m.b, "b") : <span className={`min-w-0 flex-1 self-center text-right text-row font-semibold leading-tight ${m.middle ? (over && less === "b" ? "text-muted-foreground" : "") : "!font-normal text-muted-foreground"}`}>{m.middle ? "The middle score" : "Sits this one out"}</span>}
    />
  );
  const at = { "data-h2h-row": `${m.a.id}:${m.b?.id ?? ""}` };
  if (still) return <span {...at} className={`block w-full ${className}`}>{line}</span>;
  return (
    <button type="button" {...at} aria-label={m.a.total === null ? `${who(m.a)} and ${m.b ? who(m.b) : m.middle ? "the middle score" : "nobody"}` : said(m)} onClick={() => onGame?.(m.a.id, m.n)} className={`nd-press block w-full border-t border-border px-3 py-2.5 text-left first:border-t-0 ${className}`}>
      {line}
    </button>
  );
}

/** A game of somebody's season: the episode and how it went where they'd be, their score on the left, whoever they played on the right. The same line as a game
 *  of the league, so ten of them down a page are the shape of a season. */
export function SeasonRow({ m, next, far = false }: { m: Match; next: boolean; /** Past the next one: nothing to open yet. */ far?: boolean }) {
  const tone = useTone();
  const { words, onGame } = usePlace();
  const gap = m.phase === "after" ? ahead(m) : null;
  const res = gap === null ? null : m.soFar ? "So far" : m.void ? "No score" : m.winner === "a" ? (m.level ? "Won the tie" : "Won") : m.winner === "b" ? (m.level ? "Lost the tie" : "Lost") : "Tied";
  const sat = m.phase === "after" && !m.b && !m.middle;
  const less = m.level ? (m.level === "a" ? "b" : "a") : gap ? (gap > 0 ? "b" : "a") : null;
  const word = res ?? (next ? "Next" : null);
  const they = m.b ? who(m.b) : m.middle ? "the middle score" : "nobody";
  return (
    <button type="button" data-h2h-week={m.n} disabled={far} aria-label={`${epTitle(words, m.n, "long")}: ${res ? said(m) : `${who(m.a)} and ${they}`}`} onClick={() => onGame?.(m.a.id, m.n)} className={`nd-press block w-full border-t border-border px-3 text-left first:border-t-0 ${res ? "py-2" : "py-1.5"} ${next ? "chosen" : ""}`}>
      <ScoreLine
        a={res ? m.a.total : null}
        b={res ? (m.b ?? m.middle)!.total : null}
        tones={[tone(m.a), tone(m.b)]}
        dim={less}
        left={
          <span className={`min-w-0 flex-1 ${res ? "" : "self-center"}`}>
            <span className="type-num block text-num-row leading-[19px] text-muted-foreground">{epTitle(words, m.n, "short")}</span>
            {word && <b className={`block text-detail leading-[15px] ${m.winner === "a" || next ? "font-bold" : "font-normal text-muted-foreground"}`}>{word}</b>}
          </span>
        }
        right={
          <span className={`flex min-w-0 flex-1 flex-row-reverse gap-2 text-right ${res ? "items-start" : "min-h-9 items-center"}`}>
            {m.b && <Avatar id={m.b.face} name={m.b.name} size={res ? 34 : 30} bot={m.b.bot} />}
            <b className={`min-w-0 flex-1 text-row leading-[22px] ${m.b || m.middle ? "font-semibold" : "font-normal text-muted-foreground"}`}>{m.b ? <FitName px={15} least={10}>{who(m.b)}</FitName> : m.middle ? "Middle score" : sat ? "Sat out" : "Nobody to play"}</b>
          </span>
        }
      />
    </button>
  );
}
