"use client";

// Head to head's parts (docs/design-round/h2h-spec.md), each drawn from one `Match` (model.ts). You're always on the left and they're always on the right,
// on every screen and at every size, so once it's learnt it's learnt.
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { groundOf } from "@/lib/face/draw";
import { BOT_FACE } from "@/lib/faces";
import { Avatar } from "../../ui/bars";
import { faceUri } from "../../ui/face-art";
import { FitLine, FitName } from "../../ui/fit-line";
import { Face } from "../../show/parts";
import { useLook } from "../../show/people-look";
import { lines, missed, num, said, threat, type Match, type Person, type Rec, type Side } from "./model";

export const who = (s: Side) => (s.you ? "You" : s.name);
export const th = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;

/** "Won 3 · Lost 2 · Tied 1": the word before every number, a tie only where there's been one. Broken only between its parts. */
export function Record({ rec, className = "" }: { rec: Rec; className?: string }) {
  const parts = [`Won ${rec.won}`, `Lost ${rec.lost}`, ...(rec.tied ? [`Tied ${rec.tied}`] : [])];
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
  const seed = s.bot ? BOT_FACE : look.face(s.id);
  // eslint-disable-next-line @next/next/no-img-element -- a face drawn here from its seed (a data URL), nothing fetched
  return seed ? <img src={faceUri(seed, s.bot ? null : look.colour(s.id), size)} alt="" draggable={false} style={{ width: size, height: size }} className="block flex-none" /> : <Avatar id={s.id} name={s.name} size={size} />;
}

/** The ground of somebody with no colour of their own: a computer player, or the middle score. */
const NOBODY = "#262d3d";

/** The head: the two of you, a half each in your own colours, and between you what there is to say so far: when it locks, then the scores. */
export function MatchHead({ m, locks = null, step }: { m: Match; locks?: [string, string] | null; step?: { back: boolean; on: boolean } }) {
  const look = useLook();
  const ground = (s: Side) => (s.bot ? NOBODY : groundOf(look.colour(s.id)));
  const lost = (k: "a" | "b") => (m.winner === "a" || m.winner === "b") && m.winner !== k;
  const two = !!m.b || !!m.middle;
  const against = m.b ? m.b.total : (m.middle?.total ?? null);
  const blend = "linear-gradient(90deg, transparent 0, #000 72px)";
  const half = (s: Side, k: "a" | "b") => (
    <div className={`relative flex min-w-0 flex-col ${k === "a" ? "items-start pl-3.5 pr-2" : "items-end pl-2 pr-3.5 text-right"}`} data-h2h-side={k}>
      <div className={`flex h-[88px] w-full items-end justify-between ${k === "a" ? "" : "flex-row-reverse"} ${lost(k) ? "opacity-55" : ""}`}>
        <Standing s={s} size={88} />
      </div>
      <b className="type-caption mt-2 max-w-full text-num-lead leading-none [overflow-wrap:anywhere]">{who(s)}</b>
      <Record rec={s.rec} className="mt-1.5 text-white/75" />
      {(s.notSet || s.waiting) && <span className="mt-1 text-detail font-semibold">{s.notSet ? "Lineup not set yet" : "Hasn’t watched yet"}</span>}
    </div>
  );
  const score = (total: number, k: "a" | "b") => (
    <span className={`min-w-0 flex-1 ${k === "a" ? "text-right" : "text-left"} ${lost(k) ? "text-white/60" : "text-white"}`} data-h2h-total={k}>
      <FitLine sizes={[40, 32, 26, 22]} className="type-score">{num(total)}</FitLine>
    </span>
  );
  return (
    <section data-h2h-head={m.phase} className="relative isolate overflow-hidden text-white">
      <span aria-hidden className="absolute inset-y-0 left-0 -z-10 w-[calc(50%+36px)]" style={{ background: ground(m.a), ...(two ? {} : { width: "100%" }) }} />
      {two && <span aria-hidden className="absolute inset-y-0 right-0 -z-10 w-[calc(50%+36px)]" style={{ background: m.b ? ground(m.b) : NOBODY, maskImage: blend, WebkitMaskImage: blend }} />}
      <span aria-hidden className={`absolute left-0 top-0 h-[3px] ${two ? "w-1/2" : "w-full"} bg-white`} hidden={!m.a.you} />
      <div className="flex h-12 items-center justify-between px-1">
        {step ? <StepBtn dir="back" on={step.back} /> : <span className="w-11" />}
        <b className="type-caption text-body leading-none">{`Episode ${m.n}${m.round ? ` · ${m.round}` : ""}`}</b>
        {step ? <StepBtn dir="on" on={step.on} /> : <span className="w-11" />}
      </div>
      <div className="relative grid grid-cols-2 pb-3.5">
        {half(m.a, "a")}
        {m.b ? half(m.b, "b") : m.middle ? (
          <div className="flex min-w-0 flex-col items-end pl-2 pr-3.5 text-right" data-h2h-side="b">
            <span className="h-[88px]" />
            <b className="type-caption mt-2 text-num-lead leading-none">The middle score</b>
            <span className="mt-1.5 text-detail text-white/75">Half score more, half less</span>
          </div>
        ) : <div className="flex flex-col items-start justify-center pr-3.5"><b className="type-head">Nobody to play this time</b><span className="mt-1 text-detail text-white/75">Your points still count for the season.</span></div>}
        {two && (
          <div className="pointer-events-none absolute inset-x-[106px] top-0 flex h-[88px] items-center justify-center">
            {m.a.total !== null && against !== null ? (
              <span className="flex w-full items-center gap-4">
                {score(m.a.total, "a")}
                {score(against, "b")}
              </span>
            ) : locks ? (
              <span className="text-center">
                <span className="block text-detail text-white/75">{locks[0]}</span>
                <b className="type-row mt-0.5 block text-balance leading-tight">{locks[1]}</b>
              </span>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
function StepBtn({ dir, on }: { dir: "back" | "on"; on: boolean }) {
  const I = dir === "back" ? ChevronLeft : ChevronRight;
  return (
    <button type="button" aria-label={dir === "back" ? "The episode before" : "The next episode"} disabled={!on} className="nd-press grid size-11 place-items-center disabled:opacity-30">
      <I className="size-6" aria-hidden />
    </button>
  );
}

/** Somebody's nights, a bar each on the page's one scale: the best in the ink, a night they lost points under the line. `said`: the best and the worst with
 *  their numbers and which episode. */
export function Nights({ p, top, low, height, big = false, lit = null }: { p: Person; top: number; low: number; height: number; big?: boolean; /** These nights in the ink, in place of the best. */ lit?: Set<number> | null }) {
  const span = Math.max(1, top - low);
  const px = (v: number) => (Math.abs(v) / span) * height;
  const best = Math.max(...p.nights.map((x) => x.p));
  const worst = Math.min(...p.nights.map((x) => x.p));
  const at = (v: number) => p.nights.findIndex((x) => x.p === v);
  const [hi, lo] = [at(best), at(worst)];
  if (!p.nights.length) return null;
  return (
    <span role="img" aria-label={`${p.name}: best ${num(best)} in Episode ${p.nights[hi].n}, worst ${num(worst)} in Episode ${p.nights[lo].n}`} className={`flex w-full items-stretch ${big ? "gap-1.5" : "gap-[2px]"}`} data-h2h-nights={p.id}>
      {p.nights.map((x, i) => {
        const mark = big && (i === hi || i === lo);
        return (
          <span key={x.n} aria-hidden className={`flex min-w-0 flex-1 flex-col ${big ? "max-w-[34px]" : "max-w-[12px]"}`}>
            {big && <b className={`type-num mb-1 h-[15px] text-center text-num-row ${mark ? (i === hi ? "text-foreground" : "text-muted-foreground") : "invisible"}`}>{num(x.p)}</b>}
            <span className="relative block w-full" style={{ height: height + 2 }}>
              <i className={`absolute inset-x-0 rounded-[1px] ${(lit ? lit.has(x.n) : i === hi) ? "bg-foreground" : "bg-edge"}`} style={x.p >= 0 ? { bottom: px(Math.min(low, 0)), height: px(x.p) + 2 } : { top: height + 2 - px(low), height: px(x.p), opacity: 0.6 }} />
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
  const p = threat(m);
  if (!p) return null;
  const best = Math.max(...p.nights.map((x) => x.p));
  return (
    <section data-h2h-threat={p.id} className="flex items-stretch gap-3.5 overflow-hidden rounded-[4px] bg-card pr-3.5">
      <Face src={p.photo} name={p.name} className="w-[104px] flex-none self-stretch object-cover" />
      <div className="min-w-0 flex-1 py-3">
        <span className="type-small block text-muted-foreground">Watch out for</span>
        <b className="type-caption mt-1 block text-num-lead leading-none [overflow-wrap:anywhere]">{p.name}</b>
        <div className="mt-3">
          <Nights p={p} top={best} low={Math.min(0, ...p.nights.map((x) => x.p))} height={46} big />
        </div>
        <span className="type-small mt-1.5 block text-muted-foreground">Points each episode</span>
      </div>
    </section>
  );
}

/** Someone on a team before the episode: their face, their nights, and what they usually bring. */
function TeamRow({ p, end, scale, dim = false }: { p: Person; end: boolean; scale: { top: number; low: number }; dim?: boolean }) {
  return (
    <div className={`flex min-h-[56px] items-center gap-2 py-1.5 ${end ? "flex-row-reverse text-right" : ""} ${dim ? "opacity-60" : ""}`} data-h2h-has={p.id}>
      <Face src={p.photo} name={p.name} className="size-10 flex-none rounded-[3px]" />
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold leading-tight"><FitName px={15}>{p.name}</FitName></b>
        <span className={`mt-1 flex ${end ? "justify-end" : ""}`}>
          <Nights p={p} {...scale} height={16} />
        </span>
      </span>
      <b className="type-num w-9 flex-none text-center text-num">{num(p.usual)}</b>
    </div>
  );
}
const GroupHead = ({ end = false, children }: { end?: boolean; children: ReactNode }) => <h3 className={`type-label border-b border-border pb-1.5 text-muted-foreground ${end ? "text-right" : ""}`}>{children}</h3>;

/** Both teams before the episode, side by side. Yours as you've set it; theirs whole, whoever only they have first, with who they've started once it shows. */
export function Teams({ m }: { m: Match }) {
  const scale = scaleOf(m);
  const by = (l: Person[]) => [...l].sort((p, q) => q.usual - p.usual);
  const mine = new Set(m.a.team.map((p) => p.id));
  const col = (s: Side, end: boolean) => {
    const groups: [string, Person[], boolean][] = s.starters
      ? [["Starting", by(s.starters), false], ["On the bench", by(s.bench), true]]
      : [[`Only ${s.name} has`, by(s.team.filter((p) => !mine.has(p.id))), false], [m.a.you ? "You both have" : "Both have", by(s.team.filter((p) => mine.has(p.id))), false]];
    return (
      <div className="grid min-w-0 content-start gap-3">
        {groups.filter(([, l]) => l.length).map(([t, l, dim]) => (
          <div key={t}>
            <GroupHead end={end}>{t}</GroupHead>
            {l.map((p) => <TeamRow key={p.id} p={p} end={end} scale={scale} dim={dim} />)}
          </div>
        ))}
      </div>
    );
  };
  return (
    <section data-h2h-teams>
      <Title aside="Points on a usual night">{m.b ? "The teams" : "Your team"}</Title>
      <div className="rounded-[4px] bg-card px-3 pb-3 pt-3.5">
        <div className={m.b ? "grid grid-cols-2 gap-x-4" : ""}>
          {col(m.a, false)}
          {m.b && col(m.b, true)}
        </div>
        {m.b && !m.b.starters && (
          <p className="mt-3 flex items-center justify-center gap-1.5 border-t border-border pt-3 text-detail text-muted-foreground" data-h2h-locked>
            <Lock className="size-3.5 flex-none" aria-hidden />
            {m.a.you ? `Who ${m.b.name} starts shows when it locks` : "Who they start shows when it locks"}
          </p>
        )}
      </div>
    </section>
  );
}
export const Title = ({ aside, children }: { aside?: ReactNode; children: ReactNode }) => (
  <div className="mb-2 flex items-baseline justify-between gap-3">
    <h2 className="type-section">{children}</h2>
    {aside && <span className="type-small text-muted-foreground">{aside}</span>}
  </div>
);

const YOURS = "var(--foreground)";
const THEIRS = "#8f8aa3";
/** Two people read across: who had more is in the ink, and both bars grow from the middle on one scale. */
function Across({ a, b, max, big = false, note }: { a: Person | null; b: Person | null; max: number; big?: boolean; note?: string | null }) {
  const [x, y] = [a?.points ?? 0, b?.points ?? 0];
  const side = (p: Person | null, end: boolean) => {
    if (!p) return <span className={`self-center text-detail text-muted-foreground ${end ? "text-right" : ""}`}>Nobody left to start</span>;
    const less = end ? y < x : x < y;
    return (
      <span className="flex min-w-0 flex-col" data-h2h-line={p.id}>
        <span className={`flex items-center gap-2 ${end ? "flex-row-reverse text-right" : ""}`}>
          <Face src={p.photo} name={p.name} className={`${big ? "size-14 max-[375px]:size-11" : "size-10"} flex-none rounded-[3px]`} />
          <b className={`min-w-0 flex-1 font-semibold leading-tight ${big ? "text-body" : "text-row"} ${less ? "text-muted-foreground" : ""}`}><FitName px={big ? 16 : 15}>{p.name}</FitName></b>
          <b className={`type-num flex-none ${big ? "text-num-lead" : "text-num"} ${less ? "text-muted-foreground" : ""}`}>{num(p.points ?? 0)}</b>
        </span>
        <span className={`relative mt-1.5 flex h-1.5 w-full ${end ? "" : "justify-end"}`} aria-hidden>
          {!!p.points && <span className={`h-full rounded-[1px] ${p.points < 0 ? "opacity-45" : ""}`} style={{ width: `${Math.max(3, (Math.abs(p.points) / max) * 100)}%`, background: end ? THEIRS : YOURS }} />}
        </span>
        {/* (Each with its points, in under the total: they add up to it.) */}
        {p.why.length > 0 && (
          <span className="mt-1.5 grid gap-1">
            {p.why.map((w, i) => (
              <span key={i} className={`flex items-baseline gap-2 text-detail leading-snug text-muted-foreground ${end ? "flex-row-reverse text-right" : ""}`} data-h2h-why={w.p}>
                <span className="min-w-0 flex-1">{w.label}</span>
                <span className="flex-none tabular-nums">{num(w.p)}</span>
              </span>
            ))}
          </span>
        )}
      </span>
    );
  };
  return (
    <div className="border-t border-border py-3 first:border-t-0" data-h2h-across>
      {note && <p className="type-label mb-2.5 text-center text-muted-foreground">{note}</p>}
      <div className="grid grid-cols-2 gap-x-2.5">
        {side(a, false)}
        {side(b, true)}
      </div>
    </div>
  );
}

/** Person beside person: where it was won first, then the rest, then whoever you both started (level, whatever they did), then the benches. */
export function Sides({ m, bench = true, short = false }: { m: Match; bench?: boolean; short?: boolean }) {
  const l = lines(m);
  const all = [...l.pairs.flatMap((p) => [p.a, p.b]), ...m.a.bench, ...(m.b?.bench ?? [])].map((p) => Math.abs(p?.points ?? 0));
  const max = Math.max(1, ...all);
  const won = m.winner === "a" ? !m.a.you || "won" : "lost";
  const pairs = short ? l.pairs.slice(0, 1) : l.pairs;
  const would = new Set([missed(m, m.a) && `a${missed(m, m.a)}`, m.b && missed(m, m.b) && `b${missed(m, m.b)}`]);
  const [ba, bb] = [m.a.bench, m.b?.bench ?? []].map((b) => [...b].sort((p, q) => (q.points ?? 0) - (p.points ?? 0)));
  const seat = (p: Person | undefined, end: boolean) => {
    if (!p) return <span />;
    const w = would.has(`${end ? "b" : "a"}${p.id}`);
    return (
      <div className={`flex min-h-11 items-center gap-2 py-1 ${end ? "flex-row-reverse text-right" : ""}`}>
        <Face src={p.photo} name={p.name} className="size-7 flex-none rounded-[2px]" />
        <span className="min-w-0 flex-1">
          <span className={`block text-row leading-tight ${w ? "font-semibold" : "text-muted-foreground"}`}><FitName px={15}>{p.name}</FitName></span>
          {w && <span className="block whitespace-nowrap text-detail leading-tight">Would’ve won</span>}
        </span>
        <b className={`type-num flex-none text-num ${w ? "" : "text-muted-foreground"}`}>{num(p.points ?? 0)}</b>
      </div>
    );
  };
  return (
    <section data-h2h-sides className="rounded-[4px] bg-card px-3">
      {pairs.map((p, i) => <Across key={i} a={p.a} b={p.b} max={max} big={i === l.turn} note={i === l.turn ? (m.a.you && won === "lost" ? "Where it was lost" : "Where it was won") : null} />)}
      {!short && l.both.length > 0 && (
        <div className="border-t border-border py-3 first:border-t-0" data-h2h-both>
          <p className="type-label mb-2 text-center text-muted-foreground">{m.a.you ? "You both started" : "Both started"}</p>
          <div className="grid gap-2">
            {l.both.map((p) => (
              <div key={p.id} className="grid grid-cols-[1fr_132px_1fr] items-center gap-3">
                <b className="type-num text-right text-num text-muted-foreground">{num(p.points ?? 0)}</b>
                <span className="flex items-center gap-2">
                  <Face src={p.photo} name={p.name} className="size-9 flex-none rounded-[3px]" />
                  <b className="text-row font-semibold">{p.name}</b>
                </span>
                <b className="type-num text-num text-muted-foreground">{num(p.points ?? 0)}</b>
              </div>
            ))}
          </div>
        </div>
      )}
      {bench && !short && (m.a.bench.length > 0 || !!m.b?.bench.length) && (
        <div className="border-t border-border py-3" data-h2h-bench>
          <p className="type-label mb-1 text-center text-muted-foreground">On the bench</p>
          {Array.from({ length: Math.max(ba.length, bb.length) }, (_, i) => (
            <div key={i} className="grid grid-cols-2 gap-x-4">
              {seat(ba[i], false)}
              {seat(bb[i], true)}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** A matchup as a row: the two of them at the ends, their scores meeting in the middle. The whole row is the way to its page. */
export function MatchRow({ m, className = "", children }: { m: Match; className?: string; children?: ReactNode }) {
  const lost = (k: "a" | "b") => (m.winner === "a" || m.winner === "b") && m.winner !== k;
  const side = (s: Side, k: "a" | "b") => (
    <span className={`flex min-w-0 items-center gap-2 ${k === "a" ? "" : "flex-row-reverse text-right"}`}>
      <Avatar id={s.id} name={s.name} size={32} bot={s.bot} />
      <span className="min-w-0 flex-1">
        <b className={`block text-row leading-tight ${s.you ? "font-extrabold" : "font-semibold"} ${lost(k) ? "text-muted-foreground" : ""}`}><FitName px={15}>{who(s)}</FitName></b>
        {m.level === k && <span className="block text-detail leading-tight text-muted-foreground">Won the tie</span>}
        {s.total === null && (s.notSet ? <span className="block text-detail leading-tight">Not set yet</span> : <span className="block text-detail leading-tight text-muted-foreground">{th(s.place)}</span>)}
      </span>
      {s.total !== null && <b className={`type-num flex-none text-num ${lost(k) ? "text-muted-foreground" : ""}`}>{num(s.total)}</b>}
    </span>
  );
  return (
    <button type="button" data-h2h-row={`${m.a.id}:${m.b?.id ?? ""}`} aria-label={m.phase === "before" ? `${who(m.a)} and ${m.b?.name ?? "nobody"}` : said(m)} className={`nd-press block w-full border-t border-border px-3 py-2.5 text-left first:border-t-0 ${className}`}>
      <span className="grid min-h-9 grid-cols-[1fr_1px_1fr] items-center gap-x-3">
        {side(m.a, "a")}
        <i aria-hidden className="h-7 w-px -skew-x-12 bg-edge/60" />
        {m.b ? side(m.b, "b") : m.middle ? (
          <span className="flex min-w-0 items-center gap-2 text-right">
            {m.middle.total !== null && <b className={`type-num flex-none text-num ${lost("b") ? "text-muted-foreground" : ""}`}>{num(m.middle.total)}</b>}
            <b className={`min-w-0 flex-1 text-row font-semibold leading-tight ${lost("b") ? "text-muted-foreground" : ""}`}>The middle score</b>
          </span>
        ) : <span className="text-right text-detail text-muted-foreground">Sits this one out</span>}
      </span>
      {children}
    </button>
  );
}
