"use client";

// Round the game, in a room (docs/design-round/guests-shape.md, "A public room's board", "Who's here, and doing something about somebody"; drawn
// in the lab: play.tsx, board.tsx, people.tsx): one column of what's happening and what everyone says about it, the host's row, the night's one
// sheet, and how far behind your television is. The field, the question and the points are game.tsx's, as they are for somebody alone.
import { Fragment, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, FastForward } from "lucide-react";
import type { Line, Reddit, Who } from "../../../rooms/src/protocol";
import { breakLog, foldRows, type RowItem, type RowsItem } from "../../lib/sports/break-log";
import { bigPlay, footballLog, type LogPlay } from "../../lib/sports/football-log";
import { ledgerOf } from "../../lib/sports/call-points";
import { viewOf } from "../../lib/sports/call-view";
import type { Side } from "../../new/sports/live-strip";
import { FitFirst } from "../../new/ui/fit-line";
import { BreakFold, BreakLine, BreakMoment, pointsIn } from "../break-log";
import { isFootball } from "../sports";
import { Team, TeamCode } from "../team";
import { cameOf, label, LandingContext, shortOf, snapped, Yours } from "../game";
import { movedOf } from "../record";
import type { Me } from "../keep";
import { Sheet } from "../parts";
import { Pet } from "../pet";
import { Table } from "../table";
import { askedBy } from "./asking";
import { onlyEmoji } from "./emoji";
import { plainly } from "./plainly";
import { hears, hearsSub, keyOf, onAll, woven, type Fans, type Woven } from "./fans";
import { FansMark, Words } from "./foot";
import type { CrownLine } from "./half";
import { CrownItem } from "./half-card";
import { namesOf, type Joined } from "./joined";
import { Btn, Say } from "./kit";
import type { Saying } from "./lobby";
import { Everyone, isIn, Rules, seenOf, TriviaSwitch, type Room } from "./people";
import type { Together } from "./together";

// ---- what's happening, and what everyone says about it ----

const signed = (y: number) => (y > 0 ? `+${y}` : y < 0 ? `−${-y}` : "0");
/** The ball gone over, or a kick that missed: said as that, whoever's it was. */
const turned = (r: LogPlay) => (!r.noteBad || r.scored ? null : r.note === "intercepted" ? "Intercepted" : r.note === "no good" ? "Missed" : "Fumbled away");

/** What Reddit made of a play, under it: quieter than anybody who's here, with no face, and nothing to tap. `stream`: one of all they're saying, where whose it is is the mark's to say. */
const FromReddit = ({ x, g, stream = false }: { x: Reddit; g: Together; stream?: boolean }) => (
  <li data-reddit={x.sub} data-stream={stream ? "" : undefined} className="-mt-0.5 flex flex-none items-start gap-2 pl-3 pr-1 text-body-small leading-snug text-muted-foreground">
    <span className="mt-px flex-none">
      <FansMark size={18} color={g.facts.sides.find((s) => s.id === x.team)?.color} />
    </span>
    <span className="min-w-0 [overflow-wrap:anywhere]">
      {x.text} <span className={stream ? "sr-only" : "opacity-75"}>r/{x.sub}</span>
    </span>
  </li>
);

/** The rest of a run of them, on one line: a tap has them all. */
const MoreFans = ({ n, onOpen }: { n: number; onOpen: () => void }) => (
  <li className="flex-none">
    <button type="button" data-more-fans={n} onClick={onOpen} className="nd-press relative flex items-center gap-2 pl-[38px] text-left text-body-small leading-snug text-muted-foreground after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground">
      {n} more from fans
      <ChevronDown className="size-3.5 flex-none" aria-hidden />
    </button>
  </li>
);

/** A score, or a turnover: the few plays that get a caption of their own. */
/** Whoever a play's about: the one who did it with the ball. */
const manOf = (r: LogPlay): string | null => ((d) => Object.keys(d).find((id) => /^\d+$/.test(id) && ["RATT", "REC", "PATT"].some((k) => d[id]?.[k])) ?? null)(((d) => Object.fromEntries(Object.entries(d).sort((a, b) => Number(!!b[1].REC || !!b[1].RATT) - Number(!!a[1].REC || !!a[1].RATT))))(r.play.deltas ?? {}));
function Moment({ r, g, onMan }: { onMan?: (id: string) => void; r: LogPlay; g: Together }) {
  const [a, h] = g.facts.sides;
  const lost = turned(r);
  const by = [a, h].find((s) => s.id === (r.scored ?? r.play.team));
  if (!by) return null;
  const to = by === a ? h : a;
  const mark = lost && lost !== "Missed" ? to : by;
  return (
    <li data-play-line={r.play.id} data-scored={r.scored ? "" : undefined} data-turned={lost ?? undefined} className="gl-in relative flex flex-none items-center gap-2.5 rounded-[3px] bg-plate px-3 py-2.5 text-plate-foreground">
      <Team side={mark} size="sm" />
      <span className="min-w-0 flex-1">
        <b className="type-caption gl-20 block leading-none">{lost === "Missed" ? `${by.short} miss the kick` : lost ? `${lost}, ${to.short} ball` : `${r.td ? "Touchdown" : r.type}, ${by.short}`}</b>
        <span className="mt-1 block whitespace-nowrap text-body-small text-plate-muted"><FitFirst>{[plainly(r.who), plainly(r.who).split(", ")[0]]}</FitFirst></span>
        {onMan && manOf(r) && <button type="button" data-man-of={manOf(r)!} aria-label={`${plainly(r.who)}. The numbers`} onClick={() => onMan(manOf(r)!)} className="absolute inset-0 rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground" />}
      </span>
      {!lost && (
        <span className="grid flex-none grid-cols-[auto_auto] items-baseline gap-x-2" role="img" aria-label={`${a.short} ${r.play.score[a.id] ?? 0}, ${h.short} ${r.play.score[h.id] ?? 0}`}>
          {[a, h].map((s) => (
            <Fragment key={s.id}>
              <small className="text-detail font-bold leading-none text-plate-muted">
                <TeamCode side={s} />
              </small>
              <b className="type-num gl-20 text-right leading-[1.05]">{r.play.score[s.id] ?? 0}</b>
            </Fragment>
          ))}
        </span>
      )}
    </li>
  );
}
/** One play, quietly: the field over it has just shown it. */
function PlayLine({ r, g, onMan }: { onMan?: (id: string) => void; r: LogPlay; g: Together }) {
  const side = g.facts.sides.find((s) => s.id === r.play.team);
  return (
    <li data-play-line={r.play.id} className="relative flex flex-none items-baseline gap-2 text-body-small text-muted-foreground">
      <span className={`type-num min-w-[34px] flex-none text-right text-num-row ${(r.yards ?? 0) > 0 ? "text-good" : (r.yards ?? 0) < 0 ? "text-live" : ""}`}>{r.icon || r.yards == null ? "" : signed(r.yards)}</span>
      {side && <span className="min-w-8 flex-none font-bold"><TeamCode side={side} /></span>}
      <span className="line-clamp-2 min-w-0 leading-snug">
        {r.note === "incomplete" ? "No catch" : r.type}
        {r.who ? `, ${plainly(r.who)}` : ""}
      </span>
      {onMan && manOf(r) && <button type="button" data-man-of={manOf(r)!} aria-label={`${plainly(r.who)}. His numbers`} onClick={() => onMan(manOf(r)!)} className="absolute -inset-y-1 inset-x-0 focus-visible:outline-2 focus-visible:outline-foreground" />}
    </li>
  );
}
interface Fold {
  side: Side | null;
  plays: LogPlay[];
}
/** A drive's plays on one line, once something's been said since: what it came to. A tap has them back one by one. */
function Drive({ f, onOpen }: { f: Fold; onOpen: () => void }) {
  const snaps = f.plays.filter((r) => !r.icon);
  const yards = snaps.reduce((n, r) => n + (r.yards ?? 0), 0);
  const end = f.plays[f.plays.length - 1];
  const words = [snaps.length ? `${snaps.length} play${snaps.length > 1 ? "s" : ""}, ${yards < 0 ? `−${-yards}` : yards} yard${Math.abs(yards) === 1 ? "" : "s"}` : "", end.icon ? end.type.toLowerCase() : ""].filter(Boolean).join(", ");
  return (
    <li className="flex-none">
      <button type="button" data-drive={f.plays.length} onClick={onOpen} aria-label={`${f.side?.abbr ?? ""} ${words}. Show each one`} className="nd-press relative flex w-full items-baseline gap-2 text-left text-body-small text-muted-foreground after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground">
        <span className="w-[34px] flex-none" />
        <span className="min-w-8 flex-none font-bold">{f.side && <TeamCode side={f.side} />}</span>
        <span className="min-w-0 truncate">{words.replace(/^./, (x) => x.toUpperCase())}</span>
        <ChevronDown className="size-3.5 flex-none self-center" aria-hidden />
      </button>
    </li>
  );
}
/** A question that's settled: what it was and what it came to, which of you had it, and what it did for you. */
function CameLine({ g, id, now, names: who }: { g: Together; id: string; now: number; names: ReadonlyMap<string, Who> }) {
  const i = g.saved.asked.findIndex((x) => x.q.id === id);
  const a = g.saved.asked[i];
  const c = g.calls(now)[i];
  const v = viewOf(a.q.make, a.q.at, g.plays, g.facts.sides, g.facts.people);
  const had = c.off ? [] : c.answers.filter((x) => c.right?.includes(x.answer)).sort((x, y) => Number(y.you) - Number(x.you));
  const mine = g.betOn(a, now);
  const names = had.map((x) => (x.you ? "You" : x.name));
  const by = askedBy(g, a, who)?.faces?.(32);
  return (
    <li data-came-line={id} className="flex flex-none items-center gap-2.5 rounded-[3px] bg-card px-3 py-2">
      {by}
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-row">
          {shortOf(a, v, g.facts.sides)} {!c.off && <b className="font-bold">{label(v, c.right?.[0])}</b>}
        </span>
        <span className="mt-1 flex items-center gap-1 text-body-small text-muted-foreground">
          {had.slice(0, 5).map((x) => (
            <Pet key={x.who} id={x.you ? "you" : x.who} size={18} />
          ))}
          {/* (Why it was called off is a sentence, and has a second line for it.) */}
          <span className={`min-w-0 ${c.off ? "" : "truncate"} ${had.length ? "ml-1" : ""}`}>{c.off ? (g.standing(a, now).why ? `Called off. ${cameOf(g, a, v, now).what}` : "It counts for nobody") : !had.length ? "Nobody had it" : had.length > 2 ? `${had.length} of ${c.answers.length} had it` : `${names.join(" and ")} had it`}</span>
        </span>
      </span>
      {!!mine?.bet && !c.off && <b className={`type-num gl-22 flex-none ${mine.came === "won" ? "text-good" : "text-muted-foreground"}`}>{mine.came === "won" ? `+${mine.win}` : `−${mine.bet}`}</b>}
    </li>
  );
}

/** An answer that was tapped in time and held up by no signal: the table's just moved, and this is why. */
function LateLine({ g, id, who, name, now }: { g: Together; id: string; who: string; name: string; now: number }) {
  const i = g.saved.asked.findIndex((a) => a.q.id === id);
  const b = i < 0 ? null : (ledgerOf(g.calls(now), who).bets.get(i) ?? null);
  const what = b?.came === "won" ? `, +${b.win}` : b?.came === "lost" ? `, −${b.bet}` : "";
  return (
    <li data-late-line={name} className="flex flex-none items-center gap-2.5 text-body-small font-semibold text-muted-foreground">
      <Pet id={who} size={22} />
      {name}’s answer came in late{what}
    </li>
  );
}

/** Somebody came in, or a few of them did: as quiet as the talk's other small lines. */
export const CameIn = ({ j, className = "" }: { j: Joined; className?: string }) => (
  <li data-came-in={j.who.length} className={`flex flex-none items-center gap-2.5 text-body-small font-semibold text-muted-foreground ${className}`}>
    <span className="flex flex-none gap-1">
      {j.who.slice(0, 2).map((w) => (
        <Pet key={w.id} id={w.id} size={22} />
      ))}
    </span>
    <span className="min-w-0 leading-snug [overflow-wrap:anywhere]">{namesOf(j.who)} joined</span>
  </li>
);

type Item = RowItem | RowsItem | Football;
type Football = { t: number; key: string } & ({ k: "joined"; j: Joined } | { k: "play"; r: LogPlay } | { k: "drive"; f: Fold } | { k: "part"; words: string } | { k: "line"; l: Line } | { k: "came"; id: string } | { k: "late"; id: string; who: string } | { k: "toolate"; id: string; snap: boolean } | { k: "crown"; x: CrownLine });
/** How much of the night it keeps: enough to scroll back through a few drives and what was said over them. */
const PLAYS = 60;
/** Up the column and not touching it this long: they've read it, or a thumb slipped. */
const READING_MS = 30_000;
/** The newest plays are a line each. Before them, and before the last thing anybody said, a drive's one line. */
const NEWEST = 3;
type Played = Extract<Item, { k: "play" }>;
const quiet = (r: LogPlay) => !bigPlay(r);
/** Friends first: the plays between two things said fold up, a drive to a line, unless it's been opened. */
function folded(items: (Item | Woven)[], heard: (r: LogPlay) => boolean, sideOf: (unit: string | null | undefined) => Side | null, open: ReadonlySet<string>): (Item | Woven)[] {
  const out: (Item | Woven)[] = [];
  for (let i = 0; i < items.length; ) {
    const run: Played[] = [];
    for (let x = items[i]; x?.k === "play" && quiet(x.r) && !heard(x.r); x = items[++i]) run.push(x);
    if (!run.length) {
      out.push(items[i++]);
      continue;
    }
    const rest = run.slice(0, Math.max(0, run.length - (i === items.length ? NEWEST : 0)));
    for (let k = 0; k < rest.length; ) {
      const unit = rest[k].r.play.unit;
      const of = rest.slice(k).findIndex((x) => x.r.play.unit !== unit);
      const drive = rest.slice(k, of < 0 ? undefined : k + of);
      const key = `d${drive[0].key}`;
      if (drive.length < 2 || open.has(key)) out.push(...drive);
      else out.push({ k: "drive", key, t: drive[0].t, f: { side: sideOf(unit), plays: drive.map((x) => x.r) } });
      k += drive.length;
    }
    out.push(...run.slice(rest.length));
  }
  return out;
}
export function Column({ g, now, names, lines, joined, unsaid, taps, crowned, fans, onMan, onOne }: { /** Somebody in a play, tapped. */ onMan?: (id: string) => void; /** What this phone hears of Reddit; null where there's none of it. */ fans: Fans | null; /** Emoji you've tapped that go in a moment. */ taps: string[]; /** Who won half-time's trivia, once it's been. */ crowned: CrownLine | null; /** Typed with no signal: yours, waiting. */ unsaid: string[]; g: Together; now: number; names: ReadonlyMap<string, Who>; lines: Line[]; /** Who's come in since you did. */ joined: Joined[]; onOne: (id: string, line: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  /** When a hand was last on it: only that takes it off what's newest. A question coming up over it moves it too. */
  const held = useRef(-Infinity);
  /** Under a finger it stands still, or a line goes by before it's tapped. */
  const finger = useRef(false);
  /** Scrolled back up it: what's new is a tap away, and nothing moves under them. */
  const [up, setUp] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const plays = g.plays;
  // "Touchdown, 7 to 0" was up while the field was still throwing it (2026-12-25).
  const landing = useContext(LandingContext);
  // Not while the graphic's still saying it, over this.
  const told = g.saved.asked.filter((a) => a.told && g.callOf(a)?.said?.length && !(g.up?.phase === "result" && (g.up.key === a.q.id || g.up.also?.includes(a.q.id)))).map((a) => a.q.id).join();
  const lates = g.lates(now);
  const late = lates.map((x) => `${x.id}/${x.who}/${x.at}`).join();
  const missed = g.tooLate(now).map((x) => `${x.id}/${x.at}/${x.snapped ? "snap" : ""}`).join();
  const crown = JSON.stringify(crowned);
  const reddit = g.link.s.reddit;
  const saying = g.link.s.fans;
  // The fans' own stream, where it's asked for. One that's in it and was picked for a play as well stays where it was said, and isn't said twice.
  const all = onAll(fans);
  const stream = useMemo(() => new Map((all ? (saying ?? []) : []).map((c) => [keyOf(c), c])), [all, saying]);
  const heardOf = useCallback((r: LogPlay) => (fans ? (reddit?.[r.play.id] ?? []).filter((c) => hears(fans, c) && !stream.has(keyOf(c))) : []), [fans, reddit, stream]);
  const at = g.link.time(now);
  const dripped = [...stream.values()].filter((c) => hearsSub(fans!, c.sub) && at >= g.fan(c).from).map(keyOf).join("\n");
  const items = useMemo<(Item | Woven)[]>(() => {
    const { league, sides, people } = g.facts;
    const football = isFootball(league);
    const log = plays.length && football ? footballLog(plays, sides) : [];
    const rest = plays.length && !football ? breakLog(league, plays, people) : [];
    const out: Item[] = [
      ...log
        .flatMap((d) => d.rows)
        .slice(-PLAYS)
        .flatMap((r): Item[] => (r.kind === "play" ? (r.play.id === landing ? [] : [{ k: "play", r, t: g.upAt(r.play.id), key: r.play.id }]) : /^(End of|Halftime)/.test(r.words) ? [{ k: "part", words: r.words, t: g.upAt(r.play.id), key: `p${r.play.id}` }] : [])),
      ...rest
        .flatMap((s) => s.rows.map((r) => ({ r, of: s.id })))
        .slice(-PLAYS)
        .flatMap(({ r, of }): Item[] => (r.kind === "part" ? [{ k: "part", words: r.words, t: g.upAt(r.play.id), key: `p${r.play.id}` }] : r.play.id === landing ? [] : [{ k: "row", r, of, t: g.upAt(r.play.id), key: r.play.id }])),
      ...lines.map((l): Item => ({ k: "line", l, t: g.lineAt(l), key: `l${l.id}` })),
      ...joined.map((j): Item => ({ k: "joined", j, t: g.joinedAt(j.key, j.t, j.who[0].behind), key: j.key })),
      ...(told ? told.split(",") : []).map((id): Item => ({ k: "came", id, t: g.toldAt(id), key: `c${id}` })).filter((x) => x.t > 0),
      ...(late ? late.split(",") : []).map((x): Item => (([id, who, t]) => ({ k: "late", id, who, t: Number(t), key: `w${id}${who}` }))(x.split("/"))),
      ...(missed ? missed.split(",") : []).map((x): Item => (([id, t, snap]) => ({ k: "toolate", id, t: Number(t), snap: !!snap, key: `m${id}` }))(x.split("/"))),
      ...[JSON.parse(crown) as CrownLine | null].flatMap((x): Item[] => (x ? [{ k: "crown", x, t: x.t, key: x.key }] : [])),
    ];
    out.sort((a, b) => a.t - b.t);
    const start = g.link.s.meta?.started ?? 0;
    if (lines[0]?.lobby || (joined[0]?.t ?? Infinity) < start) out.unshift({ k: "part", words: "Before the game", t: 0, key: "before" });
    const team = new Map(log.map((d) => [d.unit, d.team]));
    // A play Reddit's said something about doesn't fold away with the rest.
    const up = new Set(dripped ? dripped.split("\n") : []);
    const said = [...stream].flatMap(([k, c]) => (up.has(k) ? [{ t: g.fan(c).t, c }] : [])).sort((a, b) => a.t - b.t);
    // A big play's one from each side is never folded away in the rest of what they said.
    const bigs = said.length ? new Set(out.flatMap((x) => (x.k === "play" && !quiet(x.r) ? (reddit?.[x.r.play.id] ?? []).map(keyOf) : []))) : null;
    const withFans = said.length ? woven(out, said, { keep: (c) => bigs!.has(keyOf(c)), open }) : out;
    if (!football) return foldRows(withFans, open, NEWEST) as (Item | Woven)[];
    return folded(withFans, (r) => heardOf(r).length > 0, (unit) => g.facts.sides.find((s) => s.id === team.get(unit ?? "")) ?? null, open);
  }, [plays, landing, lines, joined, told, late, missed, crown, heardOf, stream, dripped, reddit, g, open]);
  useEffect(() => {
    const el = box.current;
    if (el && stuck.current && !finger.current) el.scrollTop = el.scrollHeight;
  }, [items, taps]);
  // Whatever slides out over it takes its height off the top: the last thing anybody said stays at the foot, with nothing new to say so.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => void (stuck.current && !finger.current && (el.scrollTop = el.scrollHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const lifted = useCallback(() => {
    finger.current = false;
    window.setTimeout(() => stuck.current && !finger.current && box.current && (box.current.scrollTop = box.current.scrollHeight), 500);
  }, []);
  /** Back down to what's happening: at a tap, and by itself once they've stopped reading. */
  const down = useCallback(() => {
    stuck.current = true;
    setUp(false);
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, []);
  const [read, setRead] = useState(0);
  useEffect(() => {
    if (!up) return;
    const id = window.setTimeout(down, READING_MS);
    return () => window.clearTimeout(id);
  }, [up, read, down]);
  const newest = lines.at(-1);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={box}
        data-column={items.length}
        onScroll={(e) => {
          const el = e.currentTarget;
          const foot = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          if (!foot && stuck.current && e.timeStamp - held.current > 1_500) return void (el.scrollTop = el.scrollHeight);
          stuck.current = foot;
          setUp(!stuck.current);
          if (!stuck.current) setRead((n) => n + 1);
        }}
        onTouchMove={(e) => (held.current = e.timeStamp)}
        onWheel={(e) => (held.current = e.timeStamp)}
        onKeyDown={(e) => (held.current = e.timeStamp)}
        onPointerDown={(e) => ((held.current = e.timeStamp), (finger.current = true))}
        onPointerUp={lifted}
        onPointerCancel={lifted}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,#000_14px)] [scrollbar-width:none]"
        tabIndex={0}
        role="log"
        aria-label="The plays, and what everyone's saying"
      >
        <ol className="flex min-h-full flex-col justify-end gap-2 px-4 pb-3 pt-3">
          {!items.length && <li className="pb-1 text-body-small text-muted-foreground">The plays come here, and whatever anybody says.</li>}
          {items.map((x) => {
            if (x.k === "play") {
              const Play = quiet(x.r) ? PlayLine : Moment;
              return (
                <Fragment key={x.key}>
                  <Play r={x.r} g={g} onMan={onMan} />
                  {heardOf(x.r).filter((c) => g.shown(c.at, now)).map((c) => (
                    <FromReddit key={c.sub} x={c} g={g} />
                  ))}
                </Fragment>
              );
            }
            if (x.k === "row") return x.r.head ? <BreakMoment key={x.key} r={x.r} sides={g.facts.sides} /> : <BreakLine key={x.key} r={x.r} sides={g.facts.sides} points={pointsIn(g.facts.league)} />;
            if (x.k === "rows") return <BreakFold key={x.key} rows={x.rows} sides={g.facts.sides} points={pointsIn(g.facts.league)} onOpen={() => setOpen((s) => new Set([...s, x.key]))} />;
            if (x.k === "fan") return <FromReddit key={x.key} x={x.c} g={g} stream />;
            if (x.k === "fans") return <MoreFans key={x.key} n={x.n} onOpen={() => setOpen((s) => new Set([...s, x.key]))} />;
            if (x.k === "drive") return <Drive key={x.key} f={x.f} onOpen={() => setOpen((s) => new Set([...s, x.key]))} />;
            if (x.k === "part")
              return (
                <li key={x.key} data-part={x.words} className="flex flex-none items-center gap-3 py-0.5 text-detail font-semibold text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                  {x.words}
                </li>
              );
            if (x.k === "late") return <LateLine key={x.key} g={g} id={x.id} who={x.who} name={names.get(x.who)?.name ?? ""} now={now} />;
            if (x.k === "toolate")
              return (
                <li key={x.key} data-too-late={x.id} className="flex flex-none items-center gap-2.5 text-body-small font-semibold">
                  <Pet id="you" size={22} />
                  {x.snap ? snapped(g.saved.asked.find((a) => a.q.id === x.id)!, g.facts.league) : "Your answer got here too late to count"}
                </li>
              );
            if (x.k === "came") return <CameLine key={x.key} g={g} id={x.id} now={now} names={names} />;
            if (x.k === "joined") return <CameIn key={x.key} j={x.j} />;
            if (x.k === "crown") return <CrownItem key={x.key} x={x.x} names={names} me={g.link.s.me} />;
            const w = names.get(x.l.who);
            const fresh = at - x.t < 1_000;
            if (x.l.who === g.link.s.me)
              return (
                <li key={x.key} data-line-of="you" className={`flex flex-none justify-end ${rise(fresh)}`}>
                  <Own text={x.l.text} />
                </li>
              );
            return (
              <li key={x.key} data-line-of={w?.name} className={`flex-none py-0.5 ${rise(fresh)}`}>
                <Friend w={w} l={x.l} onOne={onOne} />
              </li>
            );
          })}
          {/* Till there's been one since they came: whoever walks in at the third quarter was never told either. */}
          {!g.link.s.calls.some((c) => c.t >= (names.get(g.link.s.me ?? "")?.came ?? 0)) && (
            <li data-first-line className="py-1 text-body leading-snug">
              Everyone starts with 200 points. A question comes when the teams take a break: tap an answer, win some or lose some.
            </li>
          )}
          {[...unsaid, ...(taps.length ? [taps.join("")] : [])].map((x, i) => (
            <li key={`u${i}`} data-unsaid={i === unsaid.length ? "held" : "typed"} className="flex flex-none flex-col items-end gap-0.5 opacity-70">
              <Own text={x} />
              {g.link.way !== "in" && <small className="text-detail text-muted-foreground">It goes when you’re back</small>}
            </li>
          ))}
        </ol>
      </div>
      {up && (
        <button
          type="button"
          data-to-newest
          onClick={down}
          className="nd-press absolute bottom-2.5 left-1/2 z-10 flex h-11 max-w-[80%] -translate-x-1/2 items-center gap-1.5 rounded-full bg-plate pl-4 pr-3.5 text-body-small font-bold text-plate-foreground shadow-[var(--plate-shadow)] focus-visible:outline-2 focus-visible:outline-foreground"
        >
          <span className="min-w-0 truncate">{newest && newest.who !== g.link.s.me && at - g.lineAt(newest) < 60_000 ? `${names.get(newest.who)?.name ?? ""} said something` : "Back to now"}</span>
          <ChevronDown className="size-4 flex-none" aria-hidden />
        </button>
      )}
    </div>
  );
}
/** What you've said, to your own side; an emoji by itself beside your face, with nothing round it. */
const Own = ({ text }: { text: string }) =>
  onlyEmoji(text) ? (
    <span className="flex items-center gap-2.5">
      <Words>{text}</Words>
      <Pet id="you" size={34} />
    </span>
  ) : (
    <span className="chosen max-w-[82%] rounded-[4px] px-3 py-1.5 text-body leading-[1.3] [overflow-wrap:anywhere]">
      <Words>{text}</Words>
    </span>
  );
/** What a friend's said: the brightest thing in the column. A tap is who they are, and so's holding it, which is what some do first. An emoji by itself is on their name's own line: a
 *  touchdown brings ten of them, and the plays are still to be seen. */
const Friend = ({ w, l, onOne }: { w: Who | undefined; l: Line; onOne: (id: string, line: number) => void }) => {
  const emoji = onlyEmoji(l.text) > 0;
  return (
    <button type="button" onClick={() => onOne(l.who, l.id)} onContextMenu={(e) => (e.preventDefault(), onOne(l.who, l.id))} className={`grid w-full select-none grid-cols-[34px_1fr] gap-2.5 text-left [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-foreground ${emoji ? "items-center" : "items-start"}`}>
      <Pet id={l.who} size={34} />
      <span className={emoji ? "flex min-w-0 items-center gap-2.5" : "min-w-0"}>
        <b className={`text-body-small font-bold leading-none ${emoji ? "min-w-0 flex-none" : "block"}`} style={{ color: `color-mix(in oklab, ${w?.colour ?? "#fff"} 78%, var(--foreground))` }}>
          {w?.name}
        </b>
        {emoji ? <Words>{l.text}</Words> : <span className="mt-1 block text-body leading-[1.3] [overflow-wrap:anywhere]"><Words>{l.text}</Words></span>}
      </span>
    </button>
  );
};
/** The app's own way with a line of the talk (new/ui/live-chat.tsx). */
const rise = (fresh: boolean) => (fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : "");

/** The talk goes on under who won: that's when there's most to say. */
export function Goodnight({ still, shut, names, lines, me, saying, onOne }: { /** A public lobby's: how many haven't gone. */ still?: number; /** It's closed: what it says in place of the box. */ shut?: string; names: ReadonlyMap<string, Who>; lines: Line[]; me: string; saying: Saying; onOne: (id: string, line: number) => void }) {
  return (
    <section data-goodnight className="px-4 pt-6 text-foreground">
      {still != null && !shut && (
        <h2 className="mb-3 flex items-baseline gap-1.5 text-body font-bold">
          Still here <span className="type-num text-num-row text-muted-foreground">{still}</span>
        </h2>
      )}
      <ol className="mb-3 flex flex-col gap-2.5">
        {lines.slice(-4).map((l) =>
          l.who === me ? (
            <li key={l.id} className="flex justify-end">
              <Own text={l.text} />
            </li>
          ) : (
            <li key={l.id}>
              <Friend w={names.get(l.who)} l={l} onOne={onOne} />
            </li>
          )
        )}
      </ol>
      {shut ? (
        <p role="status" data-closed className="py-3 text-body font-semibold text-muted-foreground">
          {shut}
        </p>
      ) : (
        <Say {...saying} ask="Say goodnight" />
      )}
    </section>
  );
}

// ---- the host's row, and the night's one sheet ----

export function HostBar({ here, lost, asks, g, onPeople }: { here: number; lost: number; asks: number; g: Together; onPeople: () => void }) {
  const run = g.link.s.meta?.run;
  const can = g.mode === "back" && !g.up && !g.ended && !g.hurried && !!run?.next && run.k < run.of;
  return (
    <div data-host-bar className="mx-4 mt-2 flex h-11 flex-none items-center gap-2 rounded-[4px] bg-card pl-3">
      <button type="button" data-host-people onClick={onPeople} className="nd-press flex h-11 min-w-0 flex-1 items-center gap-1.5 text-left text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
        {here} here
        {(asks > 0 || lost > 0) && <span className="min-w-0 truncate font-semibold text-muted-foreground">{asks ? `${asks} at the door` : `${lost} lost connection`}</span>}
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
      {g.mode === "back" && !g.ended && (
        <button type="button" data-hurry disabled={!can} onClick={() => g.skip()} className="nd-press flex h-11 flex-none items-center gap-1.5 px-3 text-body-small font-bold transition-opacity focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-40">
          <FastForward className="size-4" aria-hidden />
          {g.hurried ? "On to the next" : "Next question"}
        </button>
      )}
    </div>
  );
}

export type Tab = "points" | "here";
export function NightSheet({ open, tab, onTab, onClose, g, now, me, room, host, fresh, onOne, onId, onOutAll, onEnd, onWatching, onStats, letters, along, elsewhere }: { /** The two teams side by side. */ onStats?: () => void; /** Over who's here: the way to bring somebody. */ letters?: ReactNode; /** The other ways to watch it. */ elsewhere?: ReactNode; /** Somebody on the table, you and the computers too. */ onId: (id: string) => void; /** What you're playing along with, and how it's going. */ along?: ReactNode; open: boolean; tab: Tab; onTab: (t: Tab) => void; onClose: () => void; g: Together; now: number; me: Me | null; room: Room; host: boolean; fresh: Who[]; onOne: (w: Who) => void; onOutAll: () => void; onEnd: () => void; /** Live: how far behind your television is. */ onWatching?: () => void }) {
  const [ending, setEnding] = useState(false);
  const m = g.link.s.meta!;
  const seen = new Map(room.who.map((w) => [w.id, seenOf(w, room.at)]));
  const here = room.who.filter((w) => isIn(seen.get(w.id)!)).length;
  const rows = g.table(now);
  const level = rows.every((r) => r.place == null);
  const notes = new Map([...rows.filter((r) => r.place == null && !level).map((r): [string, string] => [r.who, "watching"]), ...room.who.filter((w) => !isIn(seen.get(w.id)!)).map((w): [string, string] => [w.id, w.out ? "removed" : "left"])]);
  const { all, inIt } = g.split(now);
  return (
    <Sheet open={open} onClose={onClose} title="Tonight" line={tab === "points" ? (g.saved.asked.some((a) => a.told) ? "Everyone started with 200. Arrows are since the last one was settled" : "Everyone started with 200 points") : undefined}>
      <div role="tablist" data-tab={tab} className="-mx-1 mb-2 flex gap-[3px]">
        {(
          [
            ["points", "Points"],
            ["here", `Who’s here, ${here}`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} data-tab-of={id} onClick={() => onTab(id)} className={`nd-press h-11 min-w-0 flex-1 truncate rounded-[3px] px-1.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground ${tab === id ? "chosen" : "text-muted-foreground"}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === "points" ? (
        <>
          <Table rows={rows} me={me} room notes={notes} moved={movedOf(all, inIt, rows)} onOne={onId} />
          {along}
          <Yours g={g} now={now} />
          {onStats && (
            <button type="button" data-stats-row onClick={onStats} className="nd-press mt-4 flex min-h-[56px] w-full items-center gap-3 rounded-[4px] bg-background px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground">
              <span className="min-w-0 flex-1">
                <b className="type-head block">Stats</b>
                <span className="mt-0.5 block text-body-small text-muted-foreground">Both teams, side by side</span>
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          )}
          {onWatching && (
            <button type="button" data-watching-row onClick={onWatching} className="nd-press mt-4 flex min-h-[56px] w-full items-center gap-3 rounded-[4px] bg-background px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground">
              <span className="min-w-0 flex-1">
                <b className="type-head block">Match your TV</b>
                <span className="mt-0.5 block text-body-small text-muted-foreground">{g.behind ? `Everything here waits ${g.behind} seconds for it` : "For when your phone knows before your TV does"}</span>
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          )}
        </>
      ) : (
        <>
          {host && (
            <div className="mb-3">
              <Rules door={m.door} onDoor={(door) => g.link.send({ k: "set", door })} type={m.type} onType={(type) => g.link.send({ k: "set", type })}>
                {m.game.mode === "live" && isFootball(m.game.league) && <TriviaSwitch on={m.quiz} live onChange={(quiz) => g.link.send({ k: "set", quiz })} />}
              </Rules>
            </div>
          )}
          {letters}
          <Everyone room={room} fresh={fresh} onOne={onOne} onOutAll={host ? onOutAll : undefined} />
          {elsewhere}
          {host &&
            !g.ended &&
            (ending ? (
              <div data-ending className="mt-6">
                <p className="text-body font-bold">End it for all {here}?</p>
                <p className="text-body-small text-muted-foreground">Whoever has the most points now has won. A question that’s still open counts for nobody.</p>
                <div className="mt-3 flex gap-2.5">
                  <Btn onClick={() => setEnding(false)}>Keep going</Btn>
                  <Btn red data="end-it" onClick={onEnd}>
                    End it
                  </Btn>
                </div>
              </div>
            ) : (
              <button type="button" data-end-all onClick={() => setEnding(true)} className="nd-press mt-6 h-12 w-full rounded-[3px] text-row font-bold text-live outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
                End it for everyone
              </button>
            ))}
        </>
      )}
    </Sheet>
  );
}

// ---- a television that's behind ----

const FAR = [0, 20, 40, 60];
/** How long this phone waits for the television, and the two ways to put it right: nobody knows it in seconds, everybody knows when they've been
 *  told too soon. */
export function BehindSheet({ open, onClose, g }: { open: boolean; onClose: () => void; g: Together }) {
  const b = g.behind;
  const nudge = (id: string, t: string, s: string, by: number, off = false) => (
    <button type="button" data-btn={id} disabled={off} onClick={() => g.setBehind(b + by, Date.now())} className="nd-press min-h-[60px] min-w-0 flex-1 rounded-[3px] px-3 py-2 text-left outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-45">
      <b className="block text-row font-bold leading-tight">{t}</b>
      <span className="mt-0.5 block text-body-small text-muted-foreground">{s}</span>
    </button>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Match your TV" line="An app like YouTube TV runs 20 to 60 seconds late. Cable and an antenna hardly do">
      <div data-behind-sheet={b}>
        <p aria-live="polite" className="flex min-h-[54px] items-baseline gap-2">
          {b > 0 && (
            <b key={b} className="type-num gl-54 gl-roll leading-none">
              {b}
            </b>
          )}
          <span className={b ? "text-body font-semibold" : "gl-22 self-end font-bold"}>{b ? "seconds. Your phone waits that long" : "Your phone isn’t waiting"}</span>
        </p>
        <p className="mt-1.5 text-body text-muted-foreground">{b > 60 ? "Past a minute, some questions are gone before your TV gets to them." : b ? "Plays, points and what anyone types, all of it. You get as long to answer as everybody else." : "You see everything the moment it happens."}</p>
        <div className="mt-4 flex gap-2">
          {nudge("later", "My phone knew first", "Wait 10 seconds more", 10)}
          {nudge("sooner", "My phone’s too late", "Wait 10 seconds less", -10, !b)}
        </div>
        <div role="radiogroup" aria-label="How long it waits" className="mt-2 grid grid-cols-4 gap-[3px]">
          {FAR.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={b === s} data-far={s} onClick={() => g.setBehind(s, Date.now())} className={`nd-press h-12 rounded-[3px] text-body-small font-bold focus-visible:outline-2 focus-visible:outline-foreground ${b === s ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
              {s ? `${s} sec` : "No wait"}
            </button>
          ))}
        </div>
        <button type="button" data-btn="matched" onClick={onClose} className="nd-press mt-4 h-12 w-full rounded-[3px] bg-foreground/[.12] text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground">
          Done
        </button>
      </div>
    </Sheet>
  );
}
