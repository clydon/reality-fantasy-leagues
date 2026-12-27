"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { someNamed } from "@/lib/game/people-named";
import { ChevronRight } from "lucide-react";
import { cameLate } from "@/lib/late-words";
import { TAP, tableOf, winOf, type NightRow } from "@/lib/sports/call-points";
import { countOf, resultOf } from "@/lib/sports/call-view";
import { Avatar } from "../../ui/bars";
import { Chip, useChipMoves } from "../../ui/chip";
import type { Side } from "../live-strip";
import { TeamMark } from "../parts";
import { Away, Big, Climb, Mark, NightTable, Pair, TimeLeft, Tray, Wins, kindOf, names } from "./parts";
import { nightOf, pointOf, type MidItem, type MidStand, type Midgame } from "./use-midgame";

// A mid-game call on the watch along (docs/design-round/midgame-calls.md; the user, 2026-12-21: "Mid game calls, I'll take your recs"):
// a graphic that slides out from under the field to ask, over the chat's oldest lines, and your games' row to watch it, a bar that
// fills. Answered, only whose call it is goes up to the Calls chip. Settled, the graphic comes back for four seconds. Where the chat's
// too short for it (a 667 px phone), the row asks. A person's call is the size up, their face and name on it, the line a waiting call
// wears. What's up and for how long: use-midgame.ts.
//
// Its points (docs/design-round/calls-points.md): what each answer wins beside how likely it is, and under them three chips; a tap slides
// yours onto the answer. In the row, the chips are over it in the Calls chip's place. A win's go up into your bank, the Calls chip's.

const UP_MS = 25_000;
const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";

type Shown = { mid: Midgame; sides: Side[]; league: string };

/** The plate's place: hung from the seam over the chat's oldest lines, clipped there so it comes out from behind the field. In the chat's
 *  pane, whose height it tells (short: the row asks). */
export function MidPlate({ mid, sides, league, onCalls }: Shown & { onCalls: () => void }) {
  const place = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const { setChat, up } = mid;
  useEffect(() => {
    const pane = place.current?.parentElement;
    if (!pane) return;
    const read = () => setChat(pane.clientHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(pane);
    return () => ro.disconnect();
  }, [setChat]);
  // Answered, it drops back and whose call it is goes up to the chip, where it's watched.
  const flying = !!up && up.leaving && (up.phase === "said" || up.phase === "kept") && !up.row;
  useLayoutEffect(() => {
    if (flying) flyToCalls(face.current);
  }, [flying]);
  const item = mid.item;
  const shown = up && !up.row ? up : null;
  const label = !shown ? "" : shown.phase === "result" ? "How your call went" : shown.phase === "tally" ? "Calls tonight" : item?.by ? `${item.by.name}'s call` : "A call, if you want it";
  return (
    <div ref={place} data-mid-place className="pointer-events-none absolute inset-x-0 top-px z-10 overflow-hidden pb-10 pl-4">
      {shown && (
        <Plate key={`${item?.key}:${shown.phase === "result" || shown.phase === "tally" ? shown.phase : shown.phase === "put" || shown.phase === "off" ? "put" : "ask"}`} up={!shown.leaving} label={label} wide={shown.phase === "put" || shown.phase === "off" ? 296 : 560}>
          {shown.phase === "tally" ? (
            <Tally mid={mid} onOpen={() => (mid.leave(), onCalls())} />
          ) : shown.phase === "put" || shown.phase === "off" ? (
            <PutAway off={shown.phase === "off"} waits={mid.list.length > 0 || !!document.querySelector('[data-wa-chip="calls"]')} onOff={mid.turnOff} />
          ) : !item ? null : shown.phase === "result" ? (
            <Result item={item} mine={shown.mine} mid={mid} sides={sides} league={league} />
          ) : (
            <div onPointerEnter={() => mid.hold(true)} onPointerLeave={() => mid.hold(false)} onFocus={(e) => e.target.matches(":focus-visible") && mid.hold(true)} onBlur={() => mid.hold(false)}>
              {item.by ? <Persons mid={mid} item={item} sides={sides} league={league} face={face} /> : <Asks mid={mid} item={item} sides={sides} league={league} face={face} />}
              {shown.phase === "ask" && !shown.leaving && <TimeLeft ms={UP_MS} held={mid.held} />}
            </div>
          )}
        </Plate>
      )}
    </div>
  );
}

/** One move, down and in; back the way it came. With less motion asked for, it fades. */
function Plate({ up, label, wide, children }: { up: boolean; label: string; wide: number; children: ReactNode }) {
  return (
    <section aria-label={label} data-mid-plate className="contents">
      <div
        className={`relative ${up ? "pointer-events-auto motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both] motion-reduce:animate-[mid-fade_.12s_linear_both]" : "transition-[transform,opacity] duration-[420ms] motion-safe:-translate-y-[calc(100%+24px)] motion-reduce:opacity-0 motion-reduce:duration-[120ms]"}`}
        style={{ width: `min(${wide}px, calc(100% - 16px))`, transitionTimingFunction: "cubic-bezier(.4,0,1,1)", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}
      >
        {/* Its own ground, the phone's width: past its slant and at its two sides there's nothing of the line it's over to be seen. */}
        <i aria-hidden className="absolute -left-4 bottom-0 top-0 w-screen bg-background" />
        <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
          {children}
        </div>
        {/* The line it's over fades out from under it, never cut through. */}
        <i aria-hidden className="absolute -left-4 top-full h-6 w-screen bg-gradient-to-b from-background to-transparent" />
      </div>
    </section>
  );
}

type Asking = { mid: Midgame; item: MidItem; sides: Side[]; league: string; face: React.Ref<HTMLSpanElement> };

/** What's true now, the question, its two answers. */
function Asks({ mid, item, sides, league, face }: Asking) {
  const { view: v } = item;
  const { phase, mine } = mid.up!;
  const can = phase === "ask" || phase === "mine";
  useChipMoves(mine, mid.bet);
  return (
    <div data-mid-ask={item.key} data-mid-phase={phase} className="pb-3 pl-3 pr-5 pt-2.5">
      <div className="mb-2.5 flex items-start gap-2.5">
        <span ref={face} className="flex-none">
          <Mark v={v} sides={sides} league={league} />
        </span>
        <span aria-live="polite" className="min-w-0 flex-1">
          <span className="type-small block text-muted-foreground">{v.lead}</span>
          <b className="type-head mt-0.5 block text-balance font-bold">
            <Big text={v.ask} n={v.track?.to} />
          </b>
        </span>
        <span className={phase === "ask" ? "" : "invisible"}>
          <Away onClick={mid.putAway} />
        </span>
      </div>
      <Pair v={v} odds={item.odds} bet={mid.bet} sides={sides} league={league} mine={mine} said={mid.said.length ? mid.said : yours(mid)} onAnswer={can ? mid.choose : undefined} />
      <Under mid={mid} />
    </div>
  );
}
/** Your own answer, before everyone's is shown. */
const yours = (mid: Midgame) => (mid.up?.mine ? [{ who: mid.meId, name: "You", userId: mid.meId, you: true, bot: false, answer: mid.up.mine, bet: mid.bet }] : []);

/** Yours, for three seconds more. */
export const toChange = (answers: number) => (answers > 2 ? "Tap another to change it" : "Tap the other one to change it");

/** Tapped with no signal, on its plate; in Calls it's "Waiting to send" till it's in. */
const KEPT = "No signal. It\u2019ll count";

/** One line under the answers. With points: the chips, and who's in before you, or what a miss costs the first time. Without: only when
 *  there's something to say. */
function Under({ mid }: { mid: Midgame }) {
  const phase = mid.up?.phase;
  const { item, bet, up } = mid;
  if (bet != null && item) {
    const label = item.view.answers.find((a) => a.value === up?.mine)?.label;
    const said =
      phase === "kept"
        ? KEPT
        : phase === "mine"
        ? bet
          ? "You can still change it"
          : "Tap the other to change it"
        : phase !== "ask"
          ? bet
            ? `${bet} on ${label} · wins ${winOf(bet, item.odds?.[up!.mine!] ?? 50)}`
            : "It counts for your right calls"
          : !bet
            ? mid.riding
              ? "All your points are on calls. This still counts"
              : "Out of points. Your call still counts"
            : mid.fresh
              ? "Gone if it’s wrong"
              : (mid.ahead ?? (mid.left < TAP * 2 ? `${mid.left} left to bet` : null));
    return (
      <div className="-mb-2 mt-1 flex h-11 items-center gap-2.5">
        {mid.size && <Tray bet={bet} left={mid.left} onSize={mid.size} placed={phase === "mine"} />}
        {said && <small className="type-small min-w-0 truncate text-muted-foreground">{said}</small>}
      </div>
    );
  }
  const said = phase === "kept" ? KEPT : phase === "mine" ? toChange(item?.view.answers.length ?? 2) : phase === "ask" ? mid.ahead : null;
  return said ? <small className="type-small mt-2 block text-muted-foreground">{said}</small> : null;
}

/** A person's call: a size up from the app's, their face and name first, the answers they chose. */
function Persons({ mid, item, sides, league, face }: Asking) {
  const { view: v, by } = item;
  const { phase, mine } = mid.up!;
  const can = phase === "ask" || phase === "mine";
  const said = mid.said.length ? mid.said : yours(mid);
  return (
    <div data-mid-ask={item.key} data-mid-phase={phase} data-mid-person className="pb-3.5 pl-3.5 pr-5 pt-3">
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-chyron" />
      <div className="mb-3 flex items-start gap-3">
        <span ref={face} className="flex-none">
          <Avatar id={by!.id} name={by!.name} size={48} />
        </span>
        <span aria-live="polite" className="min-w-0 flex-1">
          <b className="type-row block truncate font-bold">{by!.name}&rsquo;s call</b>
          <b className="type-head mt-0.5 block text-balance">{item.text}</b>
        </span>
        <span className={phase === "ask" ? "" : "invisible"}>
          <Away onClick={mid.putAway} />
        </span>
      </div>
      {v.answers.length === 2 ? (
        <Pair v={v} odds={null} sides={sides} league={league} mine={mine} said={said} onAnswer={can ? mid.choose : undefined} />
      ) : (
        <div role="group" aria-label={item.text} className={`grid gap-[3px] ${v.answers.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
          {v.answers.map((a) => {
            const on = mine === a.value;
            const here = said.filter((x) => x.answer === a.value);
            const side = sides.find((s) => s.id === a.team) ?? null;
            return (
              <button key={a.value} type="button" data-mid-answer={a.value} aria-pressed={on} disabled={!can} onClick={() => mid.choose(a.value)} className={`nd-press type-row flex min-h-12 items-center gap-2 px-3 text-left font-bold outline-1 -outline-offset-1 outline-edge focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-foreground ${on ? "chosen" : mine && !here.length ? "opacity-55" : ""}`}>
                {side && <TeamMark abbr={side.abbr} color={side.color} size="xs" team={`team:${league}:${side.id}`} />}
                <span className="min-w-0 flex-1 truncate">{a.label}</span>
                {here.length > 0 && (
                  <span className="flex flex-none gap-0.5" aria-label={names(here)}>
                    {here.slice(0, 3).map((w) => (
                      <Avatar key={w.who} id={w.userId ?? w.who} name={w.name} size={18} bot={w.bot} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      <Under mid={mid} />
    </div>
  );
}

/** How it went: what happened, the climb as it ended, who had it. Wrong is a miss, said by how close, never red. */
function Result({ item, mine, mid, sides, league }: { item: MidItem; mine: string | null; mid: Midgame; sides: Side[]; league: string }) {
  const s = mid.standing;
  const r = resultOf(item.view, item.make!, s, sides, mine);
  // The others who had it (yours is said above).
  const had = mid.said.filter((x) => x.answer === s.answer && !x.you);
  return (
    <div className="pb-3 pl-3 pr-5 pt-2.5" role="status" data-mid-result={r.right == null ? "off" : r.right ? "right" : "wrong"}>
      <div className="flex items-start gap-2.5">
        <Mark v={item.view} sides={sides} league={league} />
        <span className="min-w-0 flex-1">
          <b className="type-head block text-balance">{r.what}</b>
          <span className={`type-small mt-0.5 block ${r.right ? "font-bold text-good" : "text-muted-foreground"}`}>{r.how}</span>
        </span>
        {mid.paid?.bet ? <Won mid={mid} /> : r.right && !mid.points && <b className="type-num flex-none pt-0.5 text-num-lead text-good motion-safe:animate-[chat-in_.42s_cubic-bezier(.16,1,.3,1)_both] [--rise:14px]">+1</b>}
      </div>
      {(item.view.track || s.both) && (
        <div className="mt-2.5">
          <Climb v={item.view} s={s} league={league} mine={mine} tall />
        </div>
      )}
      {had.length > 0 && (
        <span className="mt-2.5 flex items-center gap-1.5">
          <span className="flex flex-none gap-0.5">
            {had.slice(0, 4).map((x) => (
              <Avatar key={x.who} id={x.userId ?? x.who} name={x.name} size={20} bot={x.bot} />
            ))}
          </span>
          <small className="type-small truncate text-muted-foreground">
            {someNamed(had.map((x) => x.name))} called it{r.right ? " too" : ""}
            {cameLate(had) && ` · ${cameLate(had)}`}
          </small>
        </span>
      )}
    </div>
  );
}

/** What your bet came to. A win: your chip's back with a pile behind it, and up into your bank they go together, once: the bank has it as
 *  they land (`land`). A miss: it slips away, and it's only less. */
function Won({ mid, small = false }: { mid: Midgame; small?: boolean }) {
  const at = useRef<HTMLSpanElement>(null);
  const [banked, setBanked] = useState(false);
  const { land } = mid;
  const b = mid.paid!;
  const won = b.came === "won";
  useEffect(() => {
    if (!won) return;
    const t = window.setTimeout(() => {
      const went = flyToCalls(at.current, land);
      setBanked(went);
      if (!went) land();
    }, 1000);
    return () => window.clearTimeout(t);
  }, [won, land]);
  const chip = { kind: kindOf(b.bet), size: small ? 18 : 26 };
  return (
    <span data-mid-won={won ? b.win : b.came === "lost" ? -b.bet : 0} className={`inline-flex flex-none items-center align-middle ${small ? "gap-1" : "gap-1.5"}`}>
      <span ref={at} className={`isolate flex ${small ? "ml-1" : ""} ${banked ? "opacity-0" : ""}`}>
        <Chip {...chip} n={b.bet} className={`relative z-[1] ${b.came === "lost" ? "grayscale motion-safe:animate-[bet-slip_.34s_cubic-bezier(.4,0,1,1)_.95s_both]" : ""} ${won ? "rounded-full [box-shadow:0_0_0_1.5px_var(--plate)]" : ""}`} />
        {won &&
          Array.from({ length: b.win < b.bet ? 2 : 3 }, (_, i) => (
            <Chip key={i} {...chip} className="relative rounded-full [box-shadow:0_0_0_1.5px_var(--plate)] motion-safe:animate-[bet-more_.32s_cubic-bezier(.16,1,.3,1)_both]" style={{ zIndex: -i, marginLeft: chip.size * -0.68, animationDelay: `${460 + i * 70}ms` }} />
          ))}
      </span>
      <b className={`type-num ${small ? "text-num-row" : "text-num-lead"} ${won ? "text-good" : "text-muted-foreground"}`}>{won ? `+${b.win}` : b.came === "lost" ? `−${b.bet}` : <><span className="sr-only">{b.bet} </span>back</>}</b>
    </span>
  );
}

/** Put away by its x: gone, and for a moment the switch that stops them, since that's when it's wanted. */
function PutAway({ off, waits, onOff }: { off: boolean; /** There's a Calls chip for it to wait in. */ waits: boolean; onOff: () => void }) {
  return (
    <span data-mid-put role="status" className="type-small flex min-h-11 items-center gap-1 pl-3 pr-5">
      <span className="text-muted-foreground">{off ? "Off. The switch is with your calls, in Plays" : waits ? "Still in Calls" : "Put away"}</span>
      {!off && (
        <button type="button" data-mid-off onClick={onOff} className="h-11 px-2 text-body-small font-bold underline underline-offset-[3px]">
          Turn these calls off
        </button>
      )}
    </span>
  );
}

/** Who had the most, in a line. */
const leaders = (rows: NightRow[]) => {
  const first = rows.filter((r) => r.place === 1).map((r) => (r.you ? "You" : r.name));
  const next = rows.find((r) => r.place !== 1 && r.bank != null);
  if (!first.length) return "Everyone finished level";
  return first.length === 1 ? `${first[0]} had the most${!next ? "" : rows[0].bank === next.bank ? ", on right calls" : `, by ${rows[0].bank! - next.bank!}`}` : first.length === 2 ? `${first[0]} and ${first[1]} finished level` : `${first.length} of you finished level`;
};

/** The night's calls at the final, by person: whoever answered some. With points, the night's table, its first three. A tap opens them. */
function Tally({ mid, onOpen }: { mid: Midgame; onOpen: () => void }) {
  const { list } = mid;
  const table = mid.points ? tableOf(list.filter((x) => x.item.play).map(pointOf), list.filter((x) => !x.item.play).map(nightOf)) : [];
  if (table.some((r) => r.bank != null))
    return (
      <button type="button" data-mid-tally="points" onClick={onOpen} className="block w-full pb-2 pl-3 pr-5 pt-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground">
        <span className="mb-1 flex items-center justify-between">
          <b className="type-head">{table.length > 1 ? leaders(table) : "Your points tonight"}</b>
          <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
        </span>
        <NightTable rows={table} top={3} />
      </button>
    );
  const { rows } = countOf(list.map((x) => ({ right: x.s.answer ? [x.s.answer] : null, off: x.s.answer === "off", answers: x.said })));
  // Three at most, you always among them.
  const you = rows.findIndex((r) => r.you);
  const top = you > 2 ? [...rows.slice(0, 2), rows[you]] : rows.slice(0, 3);
  return (
    <button type="button" data-mid-tally onClick={onOpen} className="block w-full pb-3 pl-3 pr-5 pt-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground">
      <span className="flex items-center justify-between">
        <b className="type-head">Right calls tonight</b>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </span>
      <span className="mt-2 flex gap-4">
        {top.map((r) => (
          <span key={r.who} className="flex min-w-0 items-center gap-2">
            <Avatar id={r.who} name={r.name} size={28} bot={r.who.startsWith("bot:")} />
            <span className="min-w-0">
              <small className="type-small block truncate text-muted-foreground">{r.you ? "You" : r.name}</small>
              <b className={`type-row whitespace-nowrap ${r.points === rows[0].points ? "" : "text-muted-foreground"}`}>
                <span className="type-num text-num">{r.points}</span> <span className="text-muted-foreground">of {r.of}</span>
              </b>
            </span>
          </span>
        ))}
      </span>
    </button>
  );
}

/** Whose call it is goes up to the Calls chip as the plate drops back: only the face, out to the right edge and up it, never the plate
 *  over the field or the ball. A win's chips the same way. `landed`, as it gets there. Whether
 *  it went. */
function flyToCalls(face: HTMLElement | null, landed?: () => void): boolean {
  const chip = document.querySelector<HTMLElement>('[data-wa-chip="calls"]');
  if (!face || !chip || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const a = face.getBoundingClientRect();
  const b = chip.getBoundingClientRect();
  const ghost = face.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, { position: "fixed", display: "flex", left: `${a.left}px`, top: `${a.top}px`, zIndex: "15", pointerEvents: "none" });
  ghost.setAttribute("aria-hidden", "true");
  // A copy's own entrance would play again on the way.
  for (const el of ghost.querySelectorAll<HTMLElement | SVGElement>("*")) el.style.animation = "none";
  (document.querySelector("[data-watch-along]") ?? document.body).appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height * 0.62 - (a.top + a.height / 2);
  ghost
    .animate([{ transform: "none" }, { transform: `translate(${dx}px, 0) scale(.75)`, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(.55)` }], { duration: 560, easing: "cubic-bezier(.4,0,.2,1)" })
    .finished.catch(() => {})
    .finally(() => (ghost.remove(), landed?.()));
  return true;
}

// ---- the strip: the Calls chip, and your games' row ----

/** Whose a call is once you're in it: of a question between two, yours. */
const yourSide = (w: MidStand) => {
  const a = w.item.view.answers.find((x) => x.value === w.mine);
  return a?.person || a?.team ? { ...w.item.view, person: a.person ?? null, team: a.team ?? null } : w.item.view;
};

/** The Calls chip while one of yours is on: who to watch, and how far along its foot. With points, your bank, always. */
export function MidChip({ w, sides, league, bank }: { w: MidStand | null; sides: Side[]; league: string; bank: number | null }) {
  const t = w?.item.view.track;
  const share = t ? Math.max(0, Math.min(1, (w.s.now ?? t.from) / t.to)) : 0;
  return (
    <span aria-hidden data-mid-chip={w?.item.key ?? ""} className="contents">
      <span className="flex h-[22px] items-center gap-1.5">
        {w && (
          <span key={w.item.key} className="motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]">
            <Mark v={yourSide(w)} sides={sides} league={league} size={bank == null ? 22 : 20} />
          </span>
        )}
        {/* With none to watch: what the number is. */}
        {bank != null && !w && <Chip size={15} />}
        {bank != null && (
          <b key={bank} data-mid-bank={bank} className="type-num text-num leading-none motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]">
            {bank}
          </b>
        )}
      </span>
      {t && (
        <i className="absolute inset-x-0 bottom-0 h-[3px] bg-secondary">
          <i className="absolute inset-0 origin-left bg-foreground transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `scaleX(${share})` }} />
        </i>
      )}
    </span>
  );
}

/** What the row's for: the call that's asking or telling where the chat's too short, else, while Calls is the chosen chip, the one of
 *  yours still running, or with none the one let go by; null and the row is your games' as ever. */
export function midRowOn(mid: Midgame, callsOn: boolean): boolean {
  if (mid.up?.row && mid.up.phase !== "put" && mid.up.phase !== "off") return true;
  return callsOn && !!(mid.watched || mid.letGo);
}

export function MidRow({ mid, sides, league, callsOn, more, onDoor, onAsk, onCard }: Shown & { callsOn: boolean; /** Your other calls tonight. */ more: number; onDoor: () => void; /** One let go by, tapped. */ onAsk: () => void; /** A person's call of four answers: its card. */ onCard: (leagueId: string) => void }) {
  const { up, item } = mid;
  const inRow = up?.row && item && !up.leaving ? up : null;
  let key = "";
  let body: ReactNode = null;
  if (inRow && inRow.phase !== "result") {
    key = "ask";
    body = <RowAsks mid={mid} item={item!} sides={sides} league={league} onCard={() => onCard(item!.game!.leagueId)} />;
  } else if (inRow) {
    const r = resultOf(item!.view, item!.make!, mid.standing, sides, inRow.mine);
    key = "result";
    body = (
      <span role="status" data-mid-result={r.right == null ? "off" : r.right ? "right" : "wrong"} className="flex min-w-0 flex-1 items-center gap-2.5 pr-3">
        <Mark v={item!.view} sides={sides} league={league} size={32} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <b className="type-small truncate font-semibold">{r.what}</b>
            <span className={`type-small flex-none ${r.right ? "font-bold text-good" : "text-muted-foreground"}`}>
              {r.right ? `You called it${mid.points ? "" : " +1"}` : r.right == null ? "" : "Not this time"} {mid.paid?.bet ? <Won mid={mid} small /> : null}
            </span>
          </span>
          {(item!.view.track || mid.standing.both) && (
            <span className="mt-1 block">
              <Climb v={item!.view} s={mid.standing} league={league} mine={inRow.mine} />
            </span>
          )}
        </span>
      </span>
    );
  } else if (callsOn && mid.watched) {
    key = `w:${mid.watched.item.key}`;
    body = <RowWatches w={mid.watched} sides={sides} league={league} more={more} onDoor={onDoor} />;
  } else if (callsOn && mid.letGo) {
    const q = mid.letGo;
    key = `o:${q.key}`;
    body = (
      <button type="button" data-mid-open={q.key} onClick={onAsk} className="nd-press flex min-w-0 flex-1 items-center gap-2.5 self-stretch text-left">
        <Mark v={q.view} sides={sides} league={league} size={32} />
        <span className="min-w-0 flex-1">
          <b className="type-small block truncate font-semibold">{q.view.short}</b>
          <small className="type-small block text-muted-foreground">{q.make?.part?.from.kind === "next-unit" ? "Open till their drive starts" : q.make?.part?.from.kind === "period" ? "Open till the 2nd half" : "Open till the next play"}</small>
        </span>
        <ChevronRight className="mr-3.5 size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
    );
  }
  return (
    <div data-wa-row="calls" data-mid-row={key} role="tabpanel" aria-label="Your calls" className="relative flex h-[58px] items-center overflow-hidden pl-3">
      <div key={key} className="flex min-w-0 flex-1 items-center gap-2.5 self-stretch motion-safe:animate-[count-roll_.42s_cubic-bezier(.16,1,.3,1)_both]">
        {body}
      </div>
      {inRow?.phase === "ask" && !inRow.stays && <TimeLeft ms={UP_MS} held={mid.held} />}
    </div>
  );
}

/** One of yours, being watched: whose, the climb, what you said. */
function RowWatches({ w, sides, league, more, onDoor }: { w: MidStand; sides: Side[]; league: string; more: number; onDoor: () => void }) {
  const v = w.item.view;
  const said = v.answers.find((a) => a.value === w.mine)?.label ?? w.mine;
  const settled = w.s.answer;
  return (
    <>
      <Mark v={yourSide(w)} sides={sides} league={league} size={32} />
      <span data-mid-watch={w.item.key} className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <b className="type-small truncate font-semibold">{v.title}</b>
          <small className={`type-small flex-none ${settled && settled === w.mine ? "font-bold text-good" : "text-muted-foreground"}`}>{w.unsent ? "Waiting to send" : settled && settled === w.mine ? "You called it" : w.bet?.bet && !settled ? `${w.bet.bet} on ${said} · wins ${w.bet.win}` : `You said ${said}`}</small>
        </span>
        {v.track || w.s.both ? (
          <span className="mt-1 block">
            <Climb v={v} s={w.s} league={league} mine={w.mine} />
          </span>
        ) : (
          <small className="type-small block text-muted-foreground">{settled ? "" : v.lead === v.title ? v.short : v.lead}</small>
        )}
      </span>
      {/* Your other calls are behind it: the one still climbing leads. */}
      <button type="button" data-wa-door="calls" aria-label={`Open your calls${more ? `, ${more} more` : ""}`} onClick={onDoor} className="nd-press flex h-full flex-none items-center gap-0.5 pl-1 pr-3 text-muted-foreground">
        {more > 0 && <small className="type-small tabular-nums">{more} more</small>}
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </>
  );
}

const RowOdds = ({ pc, has }: { pc: number | null; /** What a player has so far, beside their name. */ has?: number }) => (
  <span data-mid-odds={pc ?? undefined} className="type-small whitespace-nowrap leading-tight tabular-nums text-muted-foreground">
    {[has == null ? null : `has ${has}`, pc == null ? null : `${pc}%`].filter(Boolean).join(" · ")}
  </span>
);

/** Asked in the row: the question on a line, its answers at the end, each with how likely it is; then who said what. */
function RowAsks({ mid, item, sides, league, onCard }: { mid: Midgame; item: MidItem; sides: Side[]; league: string; onCard: () => void }) {
  const v = item.view;
  const { phase, mine } = mid.up!;
  const can = phase === "ask" || phase === "mine";
  const others = mid.said.filter((x) => !x.you);
  const labelOf = (value: string) => v.answers.find((a) => a.value === value)?.label ?? value;
  const wide = v.answers.length > 2;
  useChipMoves(mine, mid.bet);
  /** Between two players or two sides: each answer has its face or mark and its name, in the question's own mark's room. */
  const named = v.answers.some((a) => a.person || a.team);
  /** What's said over the question. Between two, the question takes both lines (each one's number is at their name), and once you've
   *  tapped, what's said takes its place. */
  const out = mid.bet === 0 ? (mid.riding ? "Points all on calls: still counts" : "Out of points: still counts") : null;
  const bets = mid.bet != null;
  // With what each wins beside it there's less room: "rush yards" for "rushing yards".
  const lead = bets ? v.lead.replace(/ (rush|pass)ing yards/, " $1 yards").replace("receiving yards", "rec. yards") : v.lead;
  const over = phase === "kept" ? KEPT : phase === "mine" ? (bets ? "Or tap the other one" : toChange(v.answers.length)) : phase === "ask" && out ? out : item.by ? `${item.by.name}'s call` : named && phase === "ask" && v.short.length > 24 ? null : lead.replace(", both teams together", "");
  const alone = (named && !item.by && phase !== "ask") || (bets && phase === "said" && others.length > 0);
  /** Two of them, each with their answer, where that fits whole; else how many on each. */
  const told = others.map((x) => `${x.name}${x.late ? ", late" : ""}: ${labelOf(x.answer).replace(/^(Yes|No)$/, (y) => y.toLowerCase())}`);
  const crowd = others.length > 2 || (bets && told.some((x) => x.length > 17));
  return (
    <>
      {item.by ? <Avatar id={item.by.id} name={item.by.name} size={32} /> : named || (mid.bet != null && phase === "ask") ? null : <Mark v={v} sides={sides} league={league} size={32} />}
      <span aria-live="polite" className="min-w-0 flex-1" data-mid-ask={item.key} data-mid-phase={phase}>
        {phase === "said" && crowd && mine ? (
          <span className="type-small flex flex-col text-muted-foreground">
            {[mine, ...v.answers.map((a) => a.value).filter((a) => a !== mine)].slice(0, 2).map((value) => (
              <span key={value}>
                {others.filter((x) => x.answer === value).length} {value === mine ? "with you" : `on ${labelOf(value)}`}
              </span>
            ))}
          </span>
        ) : phase === "said" && others.length ? (
          <span className={`type-small flex text-muted-foreground ${alone ? "flex-col" : "items-center gap-3"}`}>
            {others.slice(0, 2).map((x, i) => (
              <span key={x.who} className="flex min-w-0 items-center gap-1">
                <Avatar id={x.userId ?? x.who} name={x.name} size={16} bot={x.bot} />
                <span className="truncate">{told[i]}</span>
                {!!x.bet && <Chip n={x.bet} kind={kindOf(x.bet)} size={17} />}
                {!!x.bet && <span className="sr-only">, bet {x.bet}</span>}
              </span>
            ))}
          </span>
        ) : over ? (
          <span className={`type-small text-muted-foreground ${alone ? "line-clamp-2 text-balance" : "block truncate"}`}>{over}</span>
        ) : null}
        {!alone && <b className={`font-bold leading-tight ${named && !item.by ? "line-clamp-2 text-balance" : bets ? "line-clamp-2" : "block truncate"} ${!item.by && !named && v.short.length <= 26 && mid.bet == null ? "type-row" : "type-small"}`}>{item.by ? item.text : v.short}</b>}
      </span>
      {wide ? (
        <button type="button" data-mid-card={item.key} onClick={onCard} className="nd-press type-button mr-3 h-11 flex-none rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          Answer
        </button>
      ) : (
        <span className="flex flex-none self-stretch">
          {v.answers.map((a) => {
            const pc = mine ? null : (item.odds?.[a.value] ?? null);
            const on = mine === a.value;
            const wins = bets ? winOf(mid.bet!, item.odds?.[a.value] ?? 50) : null;
            return (
              <button key={a.value} type="button" data-mid-answer={a.value} aria-pressed={on} aria-label={pc == null ? (on && mid.bet ? `${a.label}, your ${mid.bet} wins ${wins}` : a.label) : `${a.label}, ${pc}% likely${wins ? `, ${mid.bet} wins ${wins}` : ""}`} disabled={!can} onClick={() => mid.choose(a.value)} className={`nd-press grid min-w-12 content-center justify-items-center border-l border-border ${bets ? "pl-1.5 pr-1 last:pr-2" : "px-1"} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : mine ? "text-muted-foreground" : ""}`}>
                {wins != null ? (
                  // What a player has goes by their name: how likely and what it wins are the line under it; once it's yours, what's on it.
                  <span className="flex max-w-[104px] flex-col text-left leading-tight">
                    <span className="flex min-w-0 items-baseline gap-1">
                      <b className={`${named ? "type-small" : "type-row"} truncate font-bold leading-tight`}>{a.label}</b>
                      {a.has != null && !mine && <span className="type-small leading-tight tabular-nums text-muted-foreground">{a.has}</span>}
                    </span>
                    <span data-mid-odds={pc ?? undefined} data-mid-wins={pc != null && wins ? wins : undefined} className={`type-small whitespace-nowrap leading-tight tabular-nums text-muted-foreground ${on ? "flex items-center gap-1" : ""} ${mine && (!on || !wins) ? "invisible" : ""}`}>
                      {on ? !!mid.bet && <Chip n={mid.bet} kind={kindOf(mid.bet)} size={20} data-chip-on={mid.bet} /> : `${item.odds?.[a.value]}%${wins > 0 ? " · " : ""}`}
                      {wins > 0 && <Wins n={wins} />}
                    </span>
                  </span>
                ) : named ? (
                  <span className="flex items-center gap-1.5">
                    <Mark v={{ ...v, person: a.person ?? null, team: a.team ?? null }} sides={sides} league={league} size={22} />
                    <span className="flex min-w-0 max-w-[84px] flex-col text-left leading-tight">
                      <b className="type-small truncate font-bold">{a.label}</b>
                      {(pc != null || (a.has != null && !mine)) && <RowOdds pc={pc} has={a.has} />}
                    </span>
                  </span>
                ) : (
                  <>
                    <b className="type-row font-bold leading-tight">{a.label}</b>
                    {pc != null && <RowOdds pc={pc} />}
                  </>
                )}
              </button>
            );
          })}
        </span>
      )}
    </>
  );
}
