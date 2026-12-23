"use client";

// Round the game, in a room (docs/design-round/guests-shape.md, "A public room's board", "Who's here, and doing something about somebody"; drawn
// in the lab: play.tsx, board.tsx, people.tsx): one column of what's happening and what everyone says about it, the host's row, the night's one
// sheet, and how far behind your television is. The field, the question and the points are game.tsx's, as they are for somebody alone.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, FastForward } from "lucide-react";
import type { Line, Who } from "../../../rooms/src/protocol";
import { footballLog, type LogPlay } from "../../lib/sports/football-log";
import { ledgerOf } from "../../lib/sports/call-points";
import { viewOf } from "../../lib/sports/call-view";
import { TeamMark } from "../../new/sports/parts";
import { cameOf, Table } from "../game";
import type { Me } from "../keep";
import { Sheet } from "../parts";
import { Pet } from "../pet";
import { Btn } from "./kit";
import { Everyone, isIn, Rules, seenOf, type Room } from "./people";
import type { Together } from "./together";

// ---- what's happening, and what everyone says about it ----

/** The feed's own asides, which a line has no room for. */
const plainly = (x: string) => x.replace(/^.*(reported in as eligible|Direct snap to [^.]*\.[^.]*)\.\s*/, "").replace(/ (to|at|ob at) [A-Z]{2,3} \d+ for .*$/, "").replace(/ intended for /, " for ");
const signed = (y: number) => (y > 0 ? `+${y}` : y < 0 ? `−${-y}` : "0");
function PlayLine({ r, g }: { r: LogPlay; g: Together }) {
  const side = g.facts.sides.find((s) => s.id === r.play.team);
  const by = g.facts.sides.find((s) => s.id === r.scored);
  if (by) {
    const [a, h] = g.facts.sides;
    return (
      <li data-play-line={r.play.id} data-scored className="gl-in flex flex-none items-center gap-2.5 rounded-[3px] bg-plate px-3 py-2.5 text-plate-foreground">
        <TeamMark abbr={by.abbr} color={by.color} size="sm" />
        <span className="min-w-0 flex-1">
          <b className="type-caption gl-20 block leading-none">{r.td ? "Touchdown" : r.type}, {by.short}</b>
          <span className="mt-1 block truncate text-body-small text-plate-muted">{r.who}</span>
        </span>
        <b className="type-num gl-22 flex-none leading-none">
          {r.play.score[a.id] ?? 0} to {r.play.score[h.id] ?? 0}
        </b>
      </li>
    );
  }
  return (
    <li data-play-line={r.play.id} className="flex flex-none items-baseline gap-2 px-1 text-body-small text-muted-foreground">
      <span className={`type-num w-8 flex-none text-right text-num-row ${(r.yards ?? 0) > 0 ? "text-good" : (r.yards ?? 0) < 0 ? "text-live" : ""}`}>{r.icon || r.yards == null ? "" : signed(r.yards)}</span>
      {side && <span className="w-8 flex-none font-bold text-foreground">{side.abbr}</span>}
      <span className="min-w-0 truncate">
        {r.type}
        {r.who ? `, ${plainly(r.who)}` : ""}
      </span>
    </li>
  );
}
/** A question that's settled: what it was, and how many of you had it. */
function CameLine({ g, id, now }: { g: Together; id: string; now: number }) {
  const a = g.saved.asked.find((x) => x.q.id === id)!;
  const c = g.calls(now)[g.saved.asked.indexOf(a)];
  const v = viewOf(a.q.make, a.q.at, g.plays, g.facts.sides, g.facts.people);
  const had = c.answers.filter((x) => c.right?.includes(x.answer)).length;
  return (
    <li data-came-line={id} className="flex flex-none items-center gap-2.5 rounded-[3px] bg-card px-3 py-2">
      <Check className={`size-5 flex-none ${had ? "text-good" : "text-muted-foreground"}`} strokeWidth={3} aria-hidden />
      <span className="min-w-0 flex-1 leading-snug">
        <b className="block text-row font-bold">{cameOf(g, a, v, now).what}</b>
        <span className="block text-body-small text-muted-foreground">{c.off ? "It counts for nobody" : had ? `${had} of ${c.answers.length} had it` : "Nobody had it"}</span>
      </span>
    </li>
  );
}

/** An answer that was tapped in time and held up by no signal: the table's just moved, and this is why. */
function LateLine({ g, id, who, name, now }: { g: Together; id: string; who: string; name: string; now: number }) {
  const i = g.saved.asked.findIndex((a) => a.q.id === id);
  const b = i < 0 ? null : (ledgerOf(g.calls(now), who).bets.get(i) ?? null);
  const what = b?.came === "won" ? `, +${b.win}` : b?.came === "lost" ? `, −${b.bet}` : "";
  return (
    <li data-late-line={name} className="flex flex-none items-center gap-2.5 px-1 text-body-small font-semibold text-muted-foreground">
      <Pet id={who} size={22} />
      {name}’s answer came in{what}
    </li>
  );
}

type Item = { t: number; key: string } & ({ k: "play"; r: LogPlay } | { k: "line"; l: Line } | { k: "came"; id: string } | { k: "late"; id: string; who: string });
/** How much of the night it keeps: enough to scroll back through a drive or two and what was said over it. */
const PLAYS = 40;
export function Column({ g, now, names, lines, unsaid, onOne }: { /** Typed with no signal: yours, waiting. */ unsaid: string[]; g: Together; now: number; names: ReadonlyMap<string, Who>; lines: Line[]; onOne: (id: string, line: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  const plays = g.plays;
  const told = g.saved.asked.filter((a) => a.told && g.callOf(a)?.said?.length).map((a) => a.q.id).join();
  const lates = g.lates(now);
  const held = lates.map((x) => `${x.id}/${x.who}/${x.at}`).join();
  const items = useMemo<Item[]>(() => {
    const last = plays[plays.length - 1];
    const rows = plays.length ? footballLog(plays, g.facts.sides).flatMap((d) => d.rows).filter((r): r is LogPlay => r.kind === "play") : [];
    const out: Item[] = [
      ...rows.slice(-PLAYS).map((r): Item => ({ k: "play", r, t: g.upAt(r.play.id), key: r.play.id })),
      ...lines.map((l): Item => ({ k: "line", l, t: g.lineAt(l), key: `l${l.id}` })),
      ...(told ? told.split(",") : []).map((id): Item => ({ k: "came", id, t: g.toldAt(id), key: `c${id}` })).filter((x) => x.t > 0),
      ...(held ? held.split(",") : []).map((x): Item => (([id, who, t]) => ({ k: "late", id, who, t: Number(t), key: `w${id}${who}` }))(x.split("/"))),
    ];
    return void last, out.sort((a, b) => a.t - b.t);
  }, [plays, lines, told, held, g]);
  useEffect(() => {
    const el = box.current;
    if (el && stuck.current) el.scrollTop = el.scrollHeight;
  }, [items]);
  const at = g.link.time(now);
  return (
    <div
      ref={box}
      data-column={items.length}
      onScroll={(e) => {
        const el = e.currentTarget;
        stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]"
      tabIndex={0}
      role="log"
      aria-label="The plays, and what everyone's saying"
    >
      <ol className="flex min-h-full flex-col justify-end gap-2 px-3 pb-2.5 pt-3">
        {!items.length && <li className="px-1 pb-1 text-body-small text-muted-foreground">The plays come here, and whatever anybody says.</li>}
        {items.map((x) => {
          if (x.k === "play") return <PlayLine key={x.key} r={x.r} g={g} />;
          if (x.k === "late") return <LateLine key={x.key} g={g} id={x.id} who={x.who} name={names.get(x.who)?.name ?? ""} now={now} />;
          if (x.k === "came") return <CameLine key={x.key} g={g} id={x.id} now={now} />;
          const w = names.get(x.l.who);
          const when = x.l.lobby ? "Lobby" : clockAt(g, x.l) || (at - x.l.t < 60_000 ? "Now" : `${Math.floor((at - x.l.t) / 60_000)}m`);
          const fresh = at - x.t < 1_000;
          if (x.l.who === g.link.s.me)
            return (
              <li key={x.key} data-line-of="you" className={`flex flex-none flex-col items-end gap-0.5 ${rise(fresh)}`}>
                <span className="chosen max-w-[78%] rounded-[4px] px-2.5 py-1.5 text-row leading-[1.35] [overflow-wrap:anywhere]">{x.l.text}</span>
                <small className="text-detail text-muted-foreground">You, {when}</small>
              </li>
            );
          return (
            <li key={x.key} data-line-of={w?.name} className={`flex-none ${rise(fresh)}`}>
              <button type="button" onClick={() => onOne(x.l.who, x.l.id)} className="grid w-full grid-cols-[42px_1fr] gap-2 text-left focus-visible:outline-2 focus-visible:outline-foreground">
                <span className="type-num truncate pt-[3px] text-detail text-muted-foreground">{when}</span>
                <span className="min-w-0 rounded-[4px] bg-card px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5 text-body-small font-bold" style={{ color: `color-mix(in oklab, ${w?.colour ?? "#fff"} 78%, var(--foreground))` }}>
                    <Pet id={x.l.who} size={20} />
                    {w?.name}
                  </span>
                  <span className="mt-0.5 block text-row leading-[1.35] [overflow-wrap:anywhere]">{x.l.text}</span>
                </span>
              </button>
            </li>
          );
        })}
        {unsaid.map((x, i) => (
          <li key={`u${i}`} data-unsaid className="flex flex-none flex-col items-end gap-0.5 opacity-70">
            <span className="chosen max-w-[78%] rounded-[4px] px-2.5 py-1.5 text-row leading-[1.35] [overflow-wrap:anywhere]">{x}</span>
            <small className="text-detail text-muted-foreground">It goes when you’re back</small>
          </li>
        ))}
      </ol>
    </div>
  );
}
/** The app's own way with a line of the talk (new/ui/live-chat.tsx). */
const rise = (fresh: boolean) => (fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : "");
/** Where the game was as it was said, on this screen. */
function clockAt(g: Together, l: Line): string | null {
  let clock: string | null = null;
  for (const p of g.plays) {
    if (g.upAt(p.id) > g.lineAt(l)) break;
    clock = p.clock ?? clock;
  }
  return clock;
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
export function NightSheet({ open, tab, onTab, onClose, g, now, me, room, host, fresh, onOne, onOutAll, onEnd, onWatching }: { open: boolean; tab: Tab; onTab: (t: Tab) => void; onClose: () => void; g: Together; now: number; me: Me | null; room: Room; host: boolean; fresh: Who[]; onOne: (w: Who) => void; onOutAll: () => void; onEnd: () => void; /** Live: how far behind your television is. */ onWatching?: () => void }) {
  const [ending, setEnding] = useState(false);
  const m = g.link.s.meta!;
  const seen = new Map(room.who.map((w) => [w.id, seenOf(w, room.at)]));
  const here = room.who.filter((w) => isIn(seen.get(w.id)!)).length;
  const notes = new Map(room.who.filter((w) => !isIn(seen.get(w.id)!)).map((w) => [w.id, w.out ? "removed" : "left"]));
  return (
    <Sheet open={open} onClose={onClose} title="Tonight" line="Everyone began with 200">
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
          <Table rows={g.table(now)} me={me} room notes={notes} />
          {onWatching && (
            <button type="button" data-watching-row onClick={onWatching} className="nd-press mt-4 flex min-h-[56px] w-full items-center gap-3 rounded-[4px] bg-background px-3.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground">
              <span className="min-w-0 flex-1">
                <b className="type-head block">Is your TV behind?</b>
                <span className="mt-0.5 block text-body-small text-muted-foreground">{g.behind ? `${g.behind} seconds. Everything here waits for it` : "Level with the game"}</span>
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          )}
        </>
      ) : (
        <>
          {host && (
            <div className="mb-3">
              <Rules door={m.door} onDoor={(door) => g.link.send({ k: "set", door })} type={m.type} onType={(type) => g.link.send({ k: "set", type })} />
            </div>
          )}
          <Everyone room={room} fresh={fresh} onOne={onOne} onOutAll={host ? onOutAll : undefined} />
          {host &&
            !g.ended &&
            (ending ? (
              <div data-ending className="mt-6">
                <p className="text-body font-bold">End it for all {here}?</p>
                <p className="text-body-small text-muted-foreground">Everyone gets the table as it stands.</p>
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
/** How far behind, and the two ways to put it right: nobody knows it in seconds, everybody knows when they've been told too soon. */
export function BehindSheet({ open, onClose, g }: { open: boolean; onClose: () => void; g: Together }) {
  const b = g.behind;
  return (
    <Sheet open={open} onClose={onClose} title="Is your TV behind?" line="A stream runs 20 to 60 seconds late. Cable and an antenna hardly do">
      <div data-behind-sheet={b}>
        <p aria-live="polite" className="flex items-baseline gap-2">
          <b key={b} className="type-num gl-54 gl-roll leading-none">
            {b}
          </b>
          <span className="text-body font-semibold">seconds behind</span>
        </p>
        <p className="mt-1.5 text-body text-muted-foreground">{b > 60 ? "Past a minute, some questions are gone before your TV gets to them." : b ? "The plays, the points and what everyone types all wait till your TV’s there. You’ve as long to answer as anybody." : "You see everything as it comes."}</p>
        <div role="radiogroup" aria-label="How far behind" className="mt-4 grid grid-cols-4 gap-[3px]">
          {FAR.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={b === s} data-far={s} onClick={() => g.setBehind(s, Date.now())} className={`nd-press h-12 rounded-[3px] text-body-small font-bold focus-visible:outline-2 focus-visible:outline-foreground ${b === s ? "chosen" : "bg-foreground/[.06] text-muted-foreground"}`}>
              {s ? `${s} s` : "Level"}
            </button>
          ))}
        </div>
        <div className="mt-2.5 flex gap-2.5">
          <Btn data="later" onClick={() => g.setBehind(b + 10, Date.now())}>
            It came too soon
          </Btn>
          <Btn data="sooner" disabled={!b} onClick={() => g.setBehind(b - 10, Date.now())}>
            It’s all late
          </Btn>
        </div>
      </div>
    </Sheet>
  );
}
