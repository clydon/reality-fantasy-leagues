"use client";

// A football watch along at the new pace, and a question from somebody who's watching: the app's own parts (the field, your row, a question's table, the sheet, the box you say something in), in the two places there
// are: a room or a party (play/game.tsx) and the couch's own watch along (sports/live-view.tsx). What's new is here: who asks, the two you're watching for, Ask, and being asked less.
import { useState, type ReactNode } from "react";
import { ChevronRight, Clock3, Gamepad2, Smile, X } from "lucide-react";
import type { Play } from "@/lib/sports/sport";
import { ground } from "@/lib/team-look/colours";
import { Btn, Say } from "../../../play/room/kit";
import { RedditMark } from "../../../play/room/foot";
import { Sheet } from "../../../play/parts";
import { Pet } from "../../../play/pet";
import { NFL as LEAGUE } from "../../../play/sports";
import { Team, TeamCode } from "../../../play/team";
import { YouRow, type Clock } from "../../../play/you-row";
import { GameChips, YoursPanel } from "../../show/watch-overview";
import { SpotStrip, type FieldState } from "../../sports/live-strip";
import { MidChip } from "../../sports/midgame/midgame";
import { Climb, headshotOf, Mark } from "../../sports/midgame/parts";
import { SizesContext, Table, type OnTable } from "../../sports/midgame/table";
import type { Question } from "./picker";
import { StartWord } from "@/lib/sports/make-game";
import { CAST, labelOf, nameOf, PEOPLE, PLAYS, rightOf, rowsOf, SIDES, standingAt, viewFor, winFor, yardsTo, YOU } from "./night";

const NO_CHANGES = {};
/** The sizes there'd be, and in the 4th quarter. */
export const CHIPS = [5, 10, 20];
export const LATE_CHIPS = [10, 20, 40];

/** One that's asked: whose, where it's somebody's, and everybody who asked it with them. */
export interface Asked {
  q: Question;
  by?: string[];
}
export interface Up extends Asked {
  phase: "ask" | "mine" | "closed";
  on: OnTable[];
  bet: number;
  left: number;
  waiting?: string[];
  /** Yours, and it isn't the one you picked. */
  swapped?: boolean;
}
export interface Riding extends Asked {
  mine: string;
  bet: number;
}
export interface Line {
  who: string;
  text: string;
}
export interface Scene {
  /** The last play there's been. */
  upto: number;
  banks: Record<string, number>;
  /** In the room, where that's more than are in `banks`. */
  of?: number;
  place?: string;
  clock: Clock;
  up?: Up | null;
  /** Settled by one play, together. */
  both?: Riding[] | null;
  riding?: Riding[];
  /** What's been said, by the play it came after; and what came of a question, as the talk keeps it. */
  talk?: Record<number, Line[]>;
  came?: Record<number, { a: Riding; had: string[]; of: number }[]>;
  /** Yours is waiting. */
  asked?: boolean;
  sheet?: "ask" | "mine" | null;
  /** Yours, in the sheet: where it is, in words, and who's before it. */
  mine?: Asked & { where: string; before: string[] };
  /** What can be asked, and who's waiting to ask the same. */
  asks?: (Asked & { often: number })[];
  /** Just skipped one; or it's been turned down. */
  quiet?: "offer" | "done" | null;
  often?: "all" | "big" | "none";
  /** As it is today: no Ask, and one of yours shown. */
  today?: boolean;
}

/** Whoever asks, as it's said: "You ask", "Rose asks", "Rose and 6 others ask". */
export const whoAsks = (by: string[]) => {
  const rest = by.length - 1;
  const first = by[0] === YOU ? "You" : nameOf(by[0]);
  return !rest ? (by[0] === YOU ? "You ask" : `${first} asks`) : rest === 1 ? `${first} and ${by[1] === YOU ? "you" : nameOf(by[1])} ask` : `${first} and ${rest} others ask`;
};

// ---- the game ----

const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;
function Top({ plays, field, couch, live }: { plays: Play[]; field: (FieldState & { down?: string | null }) | null; couch: boolean; live: string }) {
  const [away, home] = SIDES;
  const last = plays[plays.length - 1];
  const score = field?.hold ?? last.score;
  const [a, h] = [score[away.id] ?? 0, score[home.id] ?? 0];
  const s = last.spot?.sport === "football" ? last.spot : null;
  const toGo = s?.yardLine == null ? 0 : s.ball === home.id ? 100 - s.yardLine : s.yardLine;
  // (The new field says it, once the ball's down; today's hasn't a word for it.)
  const down = field && "down" in field ? field.down : s?.down ? `${ord(s.down)} & ${(s.distance ?? 0) >= toGo ? "Goal" : s.distance}` : null;
  const ball = SIDES.find((x) => x.id === s?.ball);
  const at = `Q${last.period} ${last.clock}`;
  const mark = (x: (typeof SIDES)[number]) => (
    <span className="fp-mwrap" data-has={field?.poss === x.id || undefined}>
      <Team side={x} size="sm" />
      <i className="fp-pball" aria-hidden />
    </span>
  );
  return (
    <header className={`grid items-center gap-2 px-4 pt-2.5 ${couch ? "grid-cols-[44px_1fr_auto_44px] max-[379px]:gap-1 max-[379px]:px-3" : "grid-cols-[44px_1fr_auto]"}`}>
      <span className="grid size-11 place-items-center rounded-full bg-card">
        <X className="size-5" aria-hidden />
      </span>
      <span className="flex items-center gap-1.5">
        {mark(away)}
        <b className={`type-num gl-30 w-7 text-center leading-none ${a >= h ? "" : "text-muted-foreground"}`}>{a}</b>
        <b className={`type-num gl-30 w-7 text-center leading-none ${h >= a ? "" : "text-muted-foreground"}`}>{h}</b>
        {mark(home)}
      </span>
      <span className="flex flex-col items-end gap-[3px] text-right">
        {down ? (
          <b className="ql-down" style={{ background: ball ? ground(ball) : undefined }}>
            {down}
          </b>
        ) : (
          <b className="type-caption gl-22 h-[25px] leading-[25px] tabular-nums">{at}</b>
        )}
        <small className="flex h-4 items-center gap-1.5 whitespace-nowrap text-detail leading-none text-muted-foreground">
          {down && <b className="type-caption text-row tabular-nums text-foreground">{at}</b>}
          <i aria-hidden className="size-2 flex-none rounded-full bg-live" />
          {live}
        </small>
      </span>
      {couch && (
        <span className="grid size-11 place-items-center rounded-full outline-1 -outline-offset-1 outline-border">
          <Clock3 className="size-5" aria-hidden />
        </span>
      )}
    </header>
  );
}

/** A line on the grass that's been asked about, while you've something on it: where they have to get, and whose question it is at its foot. */
function LineAt({ a }: { a: Riding | undefined }) {
  if (!a?.q.line) return null;
  // (The field's drawn with the away side's end on the left: the home side's after that one.)
  const yard = a.q.team === a.q.home ? a.q.line : 100 - a.q.line;
  const left = ((33 + (292 * yard) / 100) / 358) * 100;
  const c = a.by ? CAST[a.by[0]]?.colour : "#dfe5ef";
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-4 bottom-0 z-[2] block aspect-[358/96]">
      <i className="ql-line" style={{ left: `${left}%`, background: c }} />
      {a.by && (
        <span className="ql-in absolute -bottom-px -ml-[11px] block rounded-[3px] shadow-[0_0_0_2px_#101812]" style={{ left: `${left}%` }}>
          <Pet id={a.by[0]} size={22} />
        </span>
      )}
    </span>
  );
}

// ---- what you're watching for ----

const WHEN: Partial<Record<Question["kind"], string>> = { first: "On the first play", score: "By the end of this drive", catch: "By the end of this drive", how: "At the next score", line: "This drive" };
/** One you've something on, in a line: the question, how near it is, and what you said. */
function Ride({ a, upto, more, flat }: { a: Riding; upto: number; more: number; flat: boolean }) {
  const v = viewFor(a.q);
  const st = standingAt(a.q, upto);
  const yards = yardsTo(a.q, upto);
  return (
    <button type="button" data-ride={a.q.id} className={`nd-press flex h-[54px] w-full flex-none items-center gap-3 border-border text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${flat ? "border-t px-3" : "border-b px-4"}`}>
      {a.by ? <Pet id={a.by[0]} size={32} /> : <Mark v={v} sides={SIDES} league={LEAGUE} size={32} />}
      <span className="min-w-0 flex-1">
        <b className="type-small block font-semibold leading-tight text-foreground">{a.q.prompt ? v.title : a.q.short}</b>
        {st && (v.track || st.both) ? (
          <span className="mt-1 block">
            <Climb v={v} s={st} league={LEAGUE} mine={a.mine} />
          </span>
        ) : (
          <span className="type-small mt-0.5 block leading-tight text-muted-foreground">{yards ? `${yards} ${yards === 1 ? "yard" : "yards"} to go` : WHEN[a.q.kind]}</span>
        )}
      </span>
      <span className="flex-none text-right">
        <b className="type-small block font-bold leading-tight">{labelOf(a.q, a.mine)}</b>
        <small className="type-small mt-0.5 block leading-tight tabular-nums text-muted-foreground">{a.bet ? `${a.bet} wins ${winFor(a.q, a.mine, a.bet)}` : "Your answer"}</small>
      </span>
      {more > 0 && <span className="type-small flex-none text-muted-foreground">{more} more</span>}
    </button>
  );
}
/** As it is today: the last one, and how many more. */
function RideToday({ a, upto, more }: { a: Riding; upto: number; more: number }) {
  const v = viewFor(a.q);
  const st = standingAt(a.q, upto);
  return (
    <button type="button" className="flex min-h-[60px] w-full flex-none items-center gap-3 border-b border-border px-4 py-2 text-left">
      <Mark v={v} sides={SIDES} league={LEAGUE} size={32} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <b className="type-small font-semibold">{st?.both || v.track ? v.title : v.short}</b>
          <span className="type-small flex-none text-muted-foreground">
            You said <b className="font-bold text-foreground">{labelOf(a.q, a.mine)}</b>
          </span>
        </span>
        {st && (v.track || st.both) ? (
          <span className="mt-1 block">
            <Climb v={v} s={st} league={LEAGUE} mine={a.mine} />
          </span>
        ) : (
          <span className="type-small block text-muted-foreground">We’ll know at halftime</span>
        )}
      </span>
      {more > 0 ? <span className="type-small flex-none text-muted-foreground">{more} more</span> : <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </button>
  );
}

// ---- a question, and two told at once ----

function Ask({ up, onAnswer, onSize, onSkip }: { up: Up; onAnswer?: (v: string, bet?: number) => void; onSize?: (n: number) => void; onSkip?: () => void }) {
  const v = viewFor(up.q);
  const who = up.by && whoAsks(up.by);
  return (
    <div className="pointer-events-auto relative motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]">
      <Table
        id={up.q.id}
        lead={
          who ? (
            <>
              <b className="font-bold" style={{ color: `color-mix(in oklab, ${CAST[up.by![0]]?.colour ?? "#fff"} 78%, var(--foreground))` }}>
                {who}
              </b>
              {up.swapped && ". Yours didn’t fit, so here’s the nearest"}
            </>
          ) : (
            v.lead
          )
        }
        ask={v.ask}
        mark={up.by ? <Asking by={up.by} /> : <Mark v={v} sides={SIDES} league={LEAGUE} />}
        league={LEAGUE}
        answers={v.answers.map((x) => ({ value: x.value, label: x.label, pc: up.q.odds[x.value] ?? null, team: x.team ? (SIDES.find((s) => s.id === x.team) ?? null) : null, photo: x.person ? headshotOf(LEAGUE, x.person) : null }))}
        phase={up.phase}
        bet={up.bet}
        left={up.left}
        on={up.on}
        waiting={(up.waiting ?? []).map((who) => ({ who, name: nameOf(who) }))}
        onAnswer={onAnswer ?? (() => {})}
        onChip={onSize ?? (() => {})}
        onBack={() => {}}
        onSkip={onSkip ?? (() => {})}
      />
    </div>
  );
}
/** Whoever's asking, in the mark's place: their face, and behind it a second's where they aren't the only one. */
function Asking({ by }: { by: string[] }) {
  if (by.length < 2) return <Pet id={by[0]} size={40} />;
  return (
    <span className="relative block size-10" aria-hidden>
      <span className="absolute right-0 top-0 block">
        <Pet id={by[1]} size={27} />
      </span>
      <span className="absolute bottom-0 left-0 block rounded-[3px] shadow-[0_0_0_2px_var(--plate)]">
        <Pet id={by[0]} size={29} />
      </span>
    </span>
  );
}

const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";
/** Two known by the same play: one card (as play/game.tsx CameAll has it), each with whose it was. */
function Both({ told, upto }: { told: Riding[]; upto: number }) {
  const rows = told.map((a) => ((right) => ({ a, right, points: right === a.mine ? winFor(a.q, a.mine, a.bet) : -a.bet }))(rightOf(a.q, upto)));
  const sum = rows.reduce((n, r) => n + r.points, 0);
  const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
  return (
    <div className="pointer-events-auto relative ml-4 motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]" style={{ width: "calc(100% - 16px)", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}>
      <div role="status" className="relative bg-plate pb-3 pl-3 pr-5 pt-2.5 text-plate-foreground" style={{ clipPath: SLANT }}>
        <div className="flex items-baseline justify-between gap-3">
          <b className="type-head">Two settled at once</b>
          <b className={`type-num gl-26 ${sum > 0 ? "text-good" : "text-muted-foreground"}`}>{signed(sum)}</b>
        </div>
        <ul className="mt-1">
          {rows.map((r) => (
            <li key={r.a.q.id} className="flex items-center gap-2.5 border-t border-[color-mix(in_oklab,var(--foreground)_14%,transparent)] py-2">
              {r.a.by ? <Pet id={r.a.by[0]} size={28} /> : <Mark v={viewFor(r.a.q)} sides={SIDES} league={LEAGUE} size={28} />}
              <span className="type-small min-w-0 flex-1">
                {r.a.q.prompt ? `${viewFor(r.a.q).title.replace(/, .*/, "")} to ${viewFor(r.a.q).track?.to}` : r.a.q.short.replace("?", "")} <b className="font-bold">{labelOf(r.a.q, r.right)}</b>
                <span className="block text-plate-muted">{r.right === r.a.mine ? "You called it" : `You said ${labelOf(r.a.q, r.a.mine)}`}</span>
              </span>
              <b className={`type-num text-num-row flex-none ${r.points > 0 ? "text-good" : "text-muted-foreground"}`}>{signed(r.points)}</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---- asked less ----

/** After a Skip, once: in the question's own place, and gone by itself. */
function Less({ done, onLess }: { done: boolean; onLess?: () => void }) {
  return (
    <div role="status" className="pointer-events-auto relative flex min-h-[64px] items-center gap-3 bg-plate px-4 py-2 text-plate-foreground motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]">
      <span className="min-w-0 flex-1 leading-snug">
        <b className="block text-row font-bold">{done ? "Only the big ones now" : "Skipped"}</b>
        <span className="block text-body-small text-plate-muted">{done ? "About 5 a game. Change it in Ask" : "Missing one costs nothing"}</span>
      </span>
      <button type="button" onClick={onLess} className="nd-press h-11 flex-none rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-2 focus-visible:outline-foreground">
        {done ? "Undo" : "Ask me fewer"}
      </button>
    </div>
  );
}
const OFTEN: ["all" | "big" | "none", string, string][] = [
  ["all", "Every ad break", "About 18"],
  ["big", "The big ones", "About 5"],
  ["none", "None", "Only yours"],
];
function Often({ at }: { at: "all" | "big" | "none" }) {
  const [on, set] = useState(at);
  return (
    <section className="mt-5">
      <h3 className="type-head">Questions for you</h3>
      <div role="radiogroup" aria-label="Questions for you" className="mt-2 grid grid-cols-3 gap-1.5">
        {OFTEN.map(([id, name, n]) => (
          <button key={id} type="button" role="radio" aria-checked={on === id} onClick={() => set(id)} className={`nd-press min-h-[58px] rounded-[3px] px-1.5 text-center leading-tight focus-visible:outline-2 focus-visible:outline-foreground ${on === id ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
            <b className="block whitespace-nowrap text-body-small font-bold">{name}</b>
            <span className="mt-0.5 block text-detail">{n}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ---- asking one ----

const AROUND: Partial<Record<Question["kind"], string>> = { line: "Does the next drive get past midfield?", first: "Next drive: run or throw first?", score: "Does the next drive score?", how: "Next score: touchdown or field goal?" };
const sheetAsk = (q: Question) => AROUND[q.kind] ?? q.ask.replace("on this drive", "on their next drive");
/** What it comes to, over a season. */
const SAYS: Partial<Record<Question["kind"], (n: number) => string>> = { first: (n) => `They run ${n} times in 100`, how: (n) => `It’s a touchdown ${n} times in 100` };
function AskList({ asks, onAsk }: { asks: NonNullable<Scene["asks"]>; onAsk?: (q: Question) => void }) {
  return (
    <ul className="grid gap-1.5">
      {asks.map(({ q, by = [], often }) => {
        const man = q.people[0];
        const with_ = by.filter((x) => x !== YOU);
        return (
          <li key={q.id}>
            <button type="button" data-ask-one={q.kind} onClick={() => onAsk?.(q)} className="nd-press flex min-h-[62px] w-full items-center gap-3 rounded-[3px] bg-foreground/[.06] px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground">
              <span className="min-w-0 flex-1">
                <b className="block text-balance text-body font-bold leading-tight">{sheetAsk(q)}</b>
                <span className="mt-1 block text-body-small leading-tight text-muted-foreground">{with_.length ? `Ask it with ${nameOf(with_[0])}${with_.length > 1 ? ` and ${with_.length - 1} ${with_.length > 2 ? "others" : "other"}` : ""}` : man ? q.lead : (SAYS[q.kind]?.(often) ?? `It does ${often} times in 100`)}</span>
              </span>
              {with_.length > 0 && (
                <span className="flex flex-none items-center gap-1" aria-hidden>
                  {with_.slice(0, 3).map((x) => (
                    <Pet key={x} id={x} size={26} />
                  ))}
                </span>
              )}
              {man && !with_.length && (
                // eslint-disable-next-line @next/next/no-img-element -- ESPN's own picture of a player, as every question about one has it
                <img src={headshotOf(LEAGUE, man)} alt="" className="size-11 flex-none rounded-full bg-secondary object-cover" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
/** Yours, while it waits: the question, whose are before it, and the two things you can do about it. */
function Waiting({ m }: { m: NonNullable<Scene["mine"]> }) {
  return (
    <>
      <div className="rounded-[3px] bg-foreground/[.06] px-3.5 py-3">
        <b className="type-title block text-balance text-num leading-[1]">{sheetAsk(m.q)}</b>
        <p className="mt-2 text-pretty text-row text-muted-foreground">{m.where}</p>
      </div>
      <ol className="mt-3 flex items-center gap-2" aria-label={`Before yours: ${m.before.map(nameOf).join(", ") || "nobody"}`}>
        {m.before.slice(0, 5).map((x) => (
          <li key={x} className="opacity-60">
            <Pet id={x} size={36} />
          </li>
        ))}
        {m.before.length > 0 && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
        {(m.by ?? [YOU]).slice(0, 4).map((x) => (
          <li key={x} className={x === YOU ? "rounded-[3px] outline-2 outline-foreground" : ""}>
            <Pet id={x} size={36} />
          </li>
        ))}
        {(m.by?.length ?? 1) > 4 && <li className="text-body-small font-bold text-muted-foreground">+{m.by!.length - 4}</li>}
      </ol>
      <div className="mt-4 flex gap-2">
        <Btn>Ask a different one</Btn>
        <Btn>Take it back</Btn>
      </div>
    </>
  );
}

// ---- the talk ----

const plainly = (x: string) =>
  x
    .replace(/^\([^)]*\) /, "")
    .replace(/^.*Direct snap to [^.]*\.[^.]*\. /, "")
    .replace(/ The first down was.*$/, "")
    .replace(/ (to|ran ob at|pushed ob at) [A-Z]{2,3} \d+.*$/, "")
    .replace(/ pass (?:incomplete )?(short|deep) (left|middle|right) to /, " to ")
    .replace(/ \d+ yard field goal.*$/, "")
    .replace(/ (?:punts|kicks) (\d+ yards).*$/, ", $1")
    .replace(/\s*\(.*$/, "")
    .replace(/\.$/, "");
const TYPE: Record<string, string> = { rush: "Run", catch: "Pass", incomplete: "No catch", timeout: "Timeout", punt: "Punt", kickoff: StartWord("football/nfl"), interception: "Intercepted", sack: "Sack", "field-goal": "Field goal" };
function PlayLine({ p }: { p: Play }) {
  const side = SIDES.find((s) => (p.kind === "timeout" ? p.text.includes(` by ${s.abbr} `) : s.id === p.team));
  const y = /for (-?\d+) yards?/.exec(p.text)?.[1];
  const n = /^(incomplete|timeout|no-play|kickoff|punt)$/.test(p.kind) || y == null ? (/for no gain/.test(p.text) ? 0 : null) : Number(y);
  return (
    <li className="flex flex-none items-baseline gap-2 text-body-small text-muted-foreground">
      <span className={`type-num min-w-[34px] flex-none text-right text-num-row ${n && n > 0 ? "text-good" : n && n < 0 ? "text-live" : ""}`}>{n == null ? "" : n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0"}</span>
      {side && (
        <span className="min-w-8 flex-none font-bold">
          <TeamCode side={side} />
        </span>
      )}
      <span className="line-clamp-2 min-w-0 leading-snug">
        {TYPE[p.kind] ?? "Flag"}
        {p.kind === "timeout" ? "" : `, ${plainly(p.text)}`}
      </span>
    </li>
  );
}
function Talk({ s, couch }: { s: Scene; couch: boolean }) {
  const from = Math.max(0, s.upto - 9);
  return (
    <ol className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-4 pb-3 pt-2 [mask-image:linear-gradient(transparent,#000_14px)]">
      {PLAYS.slice(from, s.upto + 1).map((p, k) => [
        p.text && !/^official/.test(p.kind) && <PlayLine key={p.id} p={p} />,
        ...(s.came?.[from + k] ?? []).map(({ a, had, of }) => (
          <li key={`came${a.q.id}`} className="ql-in flex flex-none items-center gap-2.5 rounded-[3px] bg-card px-3 py-2">
            {a.by && <Pet id={a.by[0]} size={26} />}
            <span className="min-w-0 flex-1 leading-snug">
              <span className="block text-row">
                {a.q.prompt ? `${viewFor(a.q).title.replace(/, .*/, "")} to ${viewFor(a.q).track?.to}` : a.q.short.replace("?", "")} <b className="font-bold">{labelOf(a.q, rightOf(a.q, s.upto))}</b>
              </span>
              <span className="mt-1 flex items-center gap-1 text-body-small text-muted-foreground">
                {had.slice(0, 5).map((x) => (
                  <Pet key={x} id={x} size={18} />
                ))}
                <span className="ml-1">
                  {had.length} of {of} had it
                </span>
              </span>
            </span>
            <b className={`type-num gl-22 flex-none ${a.mine === rightOf(a.q, s.upto) ? "text-good" : "text-muted-foreground"}`}>{a.mine === rightOf(a.q, s.upto) ? `+${winFor(a.q, a.mine, a.bet)}` : `−${a.bet}`}</b>
          </li>
        )),
        ...(s.talk?.[from + k] ?? []).map((l) =>
          l.who === YOU ? (
            <li key={`${p.id}${l.text}`} className="ql-in flex flex-none justify-end">
              <span className="chosen max-w-[82%] rounded-[4px] px-3 py-1.5 text-body leading-[1.3]">{l.text}</span>
            </li>
          ) : (
            <li key={`${p.id}${l.text}`} className={`ql-in flex flex-none items-start gap-2.5 ${couch ? "rounded-[4px] bg-card px-2.5 py-2" : "py-0.5"}`}>
              <Pet id={l.who} size={couch ? 32 : 34} />
              <span className="min-w-0">
                <b className="block text-body-small font-bold leading-none" style={{ color: `color-mix(in oklab, ${CAST[l.who]?.colour ?? "#cfd6e4"} 78%, var(--foreground))` }}>
                  {nameOf(l.who)}
                </b>
                <span className={`mt-1 block leading-[1.3] ${couch ? "text-row" : "text-body"}`}>{l.text}</span>
              </span>
            </li>
          )
        ),
      ])}
    </ol>
  );
}

// ---- the whole screen ----

const AskBtn = ({ asked, onClick }: { asked: boolean; onClick?: () => void }) => (
  <button type="button" data-ask-open onClick={onClick} className={`nd-press h-12 min-w-[76px] flex-none rounded-full bg-card px-3 text-body font-bold focus-visible:outline-2 focus-visible:outline-foreground ${asked ? "text-muted-foreground" : ""}`}>
    {asked ? "Asked" : "Ask"}
  </button>
);

export function Screen({ s, couch = false, late = false, onAnswer, onSkip, onLess, onOpenAsk, onAsk, onClose }: { s: Scene; couch?: boolean; late?: boolean; onAnswer?: (v: string, bet?: number) => void; onSkip?: () => void; onLess?: () => void; onOpenAsk?: () => void; onAsk?: (q: Question) => void; onClose?: () => void }) {
  const [field, setField] = useState<FieldState | null>(null);
  const plays = PLAYS.slice(0, s.upto + 1);
  const rows = rowsOf(s.banks);
  const you = rows.find((r) => r.you)!;
  const riding = s.riding ?? [];
  const over = !!s.up || !!s.both || !!s.quiet;
  const shown = s.up ? [] : s.today ? riding.slice(0, 1) : riding.slice(0, 2);
  const more = riding.length - shown.length;
  const rides = shown.length > 0 && !s.both && (s.today ? <RideToday a={shown[0]} upto={s.upto} more={more} /> : shown.map((a, i) => <Ride key={a.q.id} a={a} upto={s.upto} more={i === shown.length - 1 ? more : 0} flat={couch} />));
  const card: ReactNode = s.up ? <Ask key={s.up.q.id} up={s.up} onAnswer={onAnswer} onSkip={onSkip} /> : s.both ? <Both told={s.both} upto={s.upto} /> : s.quiet ? <Less done={s.quiet === "done"} onLess={onLess} /> : null;
  return (
    <SizesContext.Provider value={s.today ? [10, 20, 40] : late ? LATE_CHIPS : CHIPS}>
      <div data-screen data-watch-along data-down="clock" className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
        <Top plays={plays} field={field} couch={couch} live="Live" />
        {couch ? (
          <span aria-hidden className="relative mx-4 mt-3 block h-[3px] flex-none rounded-sm bg-card">
            <i className="absolute inset-y-0 left-0 rounded-sm bg-edge" style={{ width: `${Math.round((100 * s.upto) / PLAYS.length)}%` }} />
          </span>
        ) : (
          <div className="mx-4 mt-2 flex-none">
            <YouRow rows={rows} words={`points, ${s.of ?? rows.length} playing`} clock={s.clock} onOpen={() => {}} />
          </div>
        )}
        <div className="relative mt-1.5 flex-none [&>section]:mt-0">
          <SpotStrip sides={SIDES} plays={plays} lines={{}} people={PEOPLE as never} onField={setField} />
          {!s.today && <LineAt a={riding.find((a) => a.q.line)} />}
        </div>
        {couch && (
          <div className="mt-2 flex-none">
            <YoursPanel
              said={null}
              chips={
                <GameChips
                  games={[{ leagueId: "zt-pickem", name: "Sunday Pick’em", rows: rows.map((r) => ({ you: r.you, name: r.name, userId: r.who })), lead: { chip: "2nd", line: "2nd of 5", fact: "" }, life: null } as never]}
                  calls={{ right: 4, decided: 7 }}
                  chosen={shown.length ? "calls" : null}
                  onChoose={() => {}}
                  fresh={NO_CHANGES}
                  callsWide
                  callsNext={s.clock.runs ? s.clock.big : s.clock.words === "Your question" ? (/before it$/.test(s.clock.big) ? s.clock.big.replace("it", "yours") : `Yours: ${s.clock.big.toLowerCase()}`) : s.clock.big}
                  callsLabel="Tonight’s calls"
                  callsMark={<MidChip w={null} sides={SIDES} league={LEAGUE} bank={you.bank} place={null} />}
                />
              }
              row={rides || null}
            />
          </div>
        )}
        <div className={`relative flex min-h-0 flex-1 flex-col border-t border-border ${couch ? "mt-2" : "mt-1"}`}>
          {card && <div className={`relative z-10 flex-none ${s.both ? "pb-3 pt-px" : ""}`}>{card}</div>}
          {!couch && rides}
          <Talk s={s} couch={couch} />
        </div>
        <div className={`flex-none border-t border-border bg-background px-4 ${couch ? "pb-3 pt-2" : "py-2.5"} ${over ? "relative z-20" : ""}`}>
          {couch ? (
            <div className="flex items-center gap-1.5">
              <span className="flex h-12 min-w-0 flex-1 items-center justify-between rounded-full bg-card pl-4 pr-3 text-body text-muted-foreground">
                <span className="whitespace-nowrap">Tell your friends…</span>
                <Smile className="size-5" aria-hidden />
              </span>
              {!s.today && <AskBtn asked={!!s.asked} onClick={onOpenAsk} />}
              <span className="grid size-12 flex-none place-items-center rounded-full bg-card">
                <Gamepad2 className="size-5" aria-label="Make a game on this" />
              </span>
            </div>
          ) : (
            <Say onSay={() => true} onTap={() => {}} why={null}>
              {!s.today && <AskBtn asked={!!s.asked} onClick={onOpenAsk} />}
              <span className="grid size-12 flex-none place-items-center">
                <RedditMark size={34} on="#ff4500" />
              </span>
            </Say>
          )}
        </div>
        <Sheet open={s.sheet === "ask"} onClose={onClose ?? (() => {})} title="Ask everyone" line="Whoever’s gone longest without one goes next">
          <AskList asks={s.asks ?? []} onAsk={onAsk} />
          <Often at={s.often ?? "all"} />
        </Sheet>
        <Sheet open={s.sheet === "mine"} onClose={onClose ?? (() => {})} title="Your question" line="Whoever’s gone longest without one goes next">
          {s.mine && <Waiting m={s.mine} />}
          <Often at={s.often ?? "all"} />
        </Sheet>
      </div>
    </SizesContext.Provider>
  );
}
