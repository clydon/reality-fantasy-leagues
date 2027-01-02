"use client";

import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { someNamed } from "@/lib/game/people-named";
import { ChevronRight } from "lucide-react";
import { cameLate } from "@/lib/late-words";
import { tableOf, winOf, type NightRow } from "@/lib/sports/call-points";
import { countOf, resultOf } from "@/lib/sports/call-view";
import { quickOf } from "@/lib/sports/quick";
import { knownWhen, waitWords } from "@/lib/sports/riding";
import { Avatar } from "../../ui/bars";
import { Chip } from "../../ui/chip";
import type { Side } from "../live-strip";
import { backWords, factOf, whyWords } from "./fact";
import { surname } from "@/lib/sports/matchup-game";
import { LATE_PX } from "../../watch/parts";
import { useAsker } from "./couch-ask";
import { Fewer, RideRow } from "./night-parts";
import { paceWords } from "@/lib/sports/ask-pace";
import { howMany } from "@/lib/sports/ask-words";
import { answersOn, Climb, Mark, NightTable, Plate, ShirtsContext, toChange } from "./parts";
import { Table, type OnTable } from "./table";
import { HOME_MS } from "./told";
import { netOf, nightOf, pointOf, type MidItem, type MidStand, type Midgame, type Phase } from "./use-midgame";

// A mid-game call on the watch along (docs/design-round/midgame-calls.md; the user, 2026-12-21: "Mid game calls, I'll take your recs"):
// a graphic that slides out from under the field to ask, over the chat's oldest lines, and in its place, answered, a line to watch it by.
// Settled, the graphic comes back for four seconds. A person's call is the size up, their face and name on it, the line a waiting call
// wears. What's up and for how long: use-midgame.ts.
//
// Its points (docs/design-round/calls-points.md): what each answer wins beside how likely it is, and under them three chips; a tap slides
// yours onto the answer. A win's go up into your bank, in the row under the score.

type Shown = { mid: Midgame; sides: Side[]; league: string };

/** The plate's place: hung from the seam over the chat's oldest lines, clipped there so it comes out from behind the field. In the chat's
 *  pane, whose height it tells, with what's over the talk in it: that gives way to a card with no room (live-view.tsx). */
export function MidPlate({ mid, sides, league, onCalls }: Shown & { onCalls: () => void }) {
  const place = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const { setChat, up } = mid;
  useEffect(() => {
    const pane = place.current?.parentElement;
    if (!pane) return;
    const read = () => setChat(pane.clientHeight + (pane.previousElementSibling?.matches("[data-late]") ? LATE_PX : 0));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(pane);
    return () => ro.disconnect();
  }, [setChat]);
  // Answered, it drops back and whose call it is goes to its line, where it's watched.
  const flying = !!up && up.leaving && (up.phase === "said" || up.phase === "kept");
  useLayoutEffect(() => {
    if (flying) flyToCalls(face.current);
  }, [flying]);
  const item = mid.item;
  const shown = up;
  const fewer = shown?.phase === "fewer" || shown?.phase === "fewest";
  const label = !shown ? "" : fewer ? "How often you\u2019re asked" : shown.phase === "result" ? "How your call went" : shown.phase === "tally" ? "Calls tonight" : item?.by ? `${item.by.name}'s call` : "A call, if you want it";
  return (
    <div ref={place} data-mid-place className="pointer-events-none absolute inset-x-0 top-px z-10 overflow-hidden pb-10 pl-4">
      {shown && item && asked(shown.phase) && (
        <section key={`${item.key}:${shown.phase === "result"}`} aria-label={label} data-mid-plate className="contents">
          <div className={`pointer-events-auto relative -ml-4 max-w-[560px] ${shown.leaving ? "tb-gone" : "motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]"}`} onPointerEnter={() => mid.hold(true)} onPointerLeave={() => mid.hold(false)} onFocus={(e) => e.target.matches(":focus-visible") && mid.hold(true)} onBlur={() => mid.hold(false)}>
            <OnTheTable mid={mid} item={item} mine={shown.mine} sides={sides} league={league} face={face} />
          </div>
        </section>
      )}
      {shown && fewer && (
        <section aria-label={label} className="contents">
          <div className={`pointer-events-auto relative -ml-4 max-w-[560px] ${shown.leaving ? "tb-gone" : "motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]"}`}>
            <Fewer done={shown.phase === "fewest"} league={league} where={mid.asking ? "Ask" : undefined} onLess={mid.askLess} onUndo={mid.askAll} />
          </div>
        </section>
      )}
      {shown?.phase === "tally" && (
        <Plate key={`${item?.key}:tally`} up={!shown.leaving} label={label} wide={560}>
          <Tally mid={mid} onOpen={() => (mid.leave(), onCalls())} />
        </Plate>
      )}
    </div>
  );
}

/** Drawn as a table (table.tsx): the rest of what comes there are the tally and being asked less. */
const asked = (p: Phase) => p !== "tally" && p !== "fewer" && p !== "fewest";

/** Tapped with no signal, on its plate; in Calls it's "Waiting to send" till it's in. */
const KEPT = "No signal. It\u2019ll count";

/** One of the app's or a person's, the same table as a party's room has. Yours is on it from the tap; the others' come down once it's sent (the server doesn't say what they are till
 *  then), and go on landing while it's up, yours to change all the while. A person's has no points on it, and only faces. */
function OnTheTable({ mid, item, mine, sides, league, face }: { mid: Midgame; item: MidItem; mine: string | null; sides: Side[]; league: string; face: React.Ref<HTMLSpanElement> }) {
  const { view: v, by } = item;
  const { phase, sent } = mid.up!;
  const { land, bet } = mid;
  const told = phase === "result";
  const s = mid.standing;
  const shirts = useContext(ShirtsContext);
  // One of the app's that somebody asked for: it's them over it, and their face where its picture would be.
  const asker = useAsker(item, mid.meId);
  // Your bank has what it did once its chips are home, or gone (use-midgame.ts bank).
  useEffect(() => {
    if (!told) return;
    const t = window.setTimeout(land, HOME_MS);
    return () => window.clearTimeout(t);
  }, [told, land]);
  const others = mid.said.filter((x) => !x.you);
  const on: OnTable[] = [...(mine ? [{ who: mid.meId, name: "You", you: true, answer: mine, bet: told ? (mid.paid?.bet ?? null) : bet }] : []), ...others.map((x) => ({ who: x.userId ?? x.who, name: x.name, you: false, bot: x.bot, answer: x.answer, bet: x.bet ?? null }))];
  const was = told && item.make ? resultOf(v, item.make, s, sides, mine) : null;
  const why = whyWords(s.why, { who: s.who ? surname(mid.nameOf(s.who) ?? "") || null : null, team: sides.find((x) => x.id === v.team)?.short, snap: !paceWords(league).began });
  const r = was && why ? { ...was, what: why } : was;
  const had = told ? others.filter((x) => x.answer === s.answer) : [];
  const off = told && s.answer === "off";
  const label = v.answers.find((a) => a.value === mine)?.label;
  const words =
    phase === "mine"
      ? sent === "kept" ? KEPT : bet == null ? toChange(v.answers.length) : mid.left > 0 ? null : "Out of points. This still counts"
      : phase !== "ask" || mid.pile.length
        ? null
        : bet === 0
          ? mid.riding ? "All your points are on calls. This still counts" : "Out of points. This still counts"
          : mid.doubled ? `${paceWords(league).late}. Chips are double` : bet != null && mid.fresh ? "Gone if it\u2019s wrong" : (mid.ahead ?? (bet != null && mid.left < mid.most ? `${mid.left} left to bet` : null));
  return (
    <div {...(told ? { "data-mid-result": r?.right == null ? "off" : r.right ? "right" : "wrong" } : { "data-mid-ask": item.key, "data-mid-phase": phase, ...(by && { "data-mid-person": true }) })}>
      <Table
        id={item.key}
        lead={by ? `${by.name}\u2019s call` : (asker?.lead ?? v.lead)}
        ask={by ? item.text : v.ask}
        mark={<span ref={face} className="block">{by ? <Avatar id={by.id} name={by.name} size={40} /> : (asker?.faces?.(40) ?? <Mark v={v} sides={sides} league={league} />)}</span>}
        asker={asker?.faces?.(20)}
        middle={told && (v.track || s.both) ? <Climb v={v} s={s} league={league} mine={mine} tall /> : undefined}
        league={league}
        answers={answersOn(v, { odds: item.odds, sides, league, shirts })}
        phase={told ? "told" : phase === "ask" || phase === "mine" ? phase : "closed"}
        bet={told ? (mid.points && item.play ? (mid.paid?.bet ?? 0) : null) : bet}
        left={mid.left}
        chips={mid.chips ?? undefined}
        most={mid.most}
        pile={mid.pile}
        on={on}
        me={{ who: mid.meId, name: "You" }}
        told={told ? { right: off ? null : s.answer, fact: item.make ? factOf(mid.plays, v, s, off, !!s.why, quickOf(item.make.part?.asks)?.sport.fact) : "", points: netOf(mid.paid) } : null}
        note={
          told && r
            ? why ? <b className="font-semibold text-plate-foreground">{`${why}. ${mid.points ? backWords(mid.paid?.bet) : "It counts for nobody"}`}</b> : [r.what, off ? (mid.paid?.bet ? `Your ${mid.paid.bet} came back` : r.how) : had.length ? `${someNamed(had.map((x) => x.name))} called it${r.right ? " too" : ""}` : mid.paid?.bet ? "" : r.how, cameLate(had)].filter(Boolean).join(". ")
            : phase === "kept" ? KEPT : [bet ? `${bet} on ${label} wins ${winOf(bet, item.odds?.[mine!] ?? 50)}` : bet === 0 ? "It counts for your right calls" : null, item.play && item.make ? `We\u2019ll know ${knownWhen(item.make, mid.plays)}` : null].filter(Boolean).join(". ") || null
        }
        words={words}
        onAnswer={phase === "ask" || phase === "mine" ? mid.choose : undefined}
        onChip={mid.chip ?? undefined}
        onBack={mid.less ?? undefined}
        onSkip={mid.putAway}
        tight={mid.chat < 380}
      />
    </div>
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

/** Whose call it is goes to its line as the plate drops back (or, where there's none, up to how you stand): only the face, never the plate over the field or the ball. */
function flyToCalls(face: HTMLElement | null) {
  const line = document.querySelector<HTMLElement>("[data-riding]"), chip = line?.firstElementChild ?? document.querySelector<HTMLElement>("[data-night]");
  if (!face || !chip || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
    .finally(() => ghost.remove());
}

// ---- answered: its line, and when the next one is ----

/** Whose a call is once you're in it: of a question between two, yours, and him alone where they're two players. */
const yourSide = (w: MidStand) => {
  const a = w.item.view.answers.find((x) => x.value === w.mine);
  return a?.person || a?.team ? { ...w.item.view, person: a.person ?? null, and: undefined, team: a.team ?? null } : w.item.view;
};

/** The longest name there's room for on your night's line, with "asks the next one". */
const NAME_MOST = 14;
const minutes = (ms: number) => ((s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`)(Math.max(0, Math.ceil(ms / 1_000)));
/** When to look back: how long the one that's up has; one of yours that's waiting, and where it is in the line; whose is next; the soonest the next can come, and then only that it's at a break. */
export function nextWords(mid: Midgame): string | null {
  const n = mid.next;
  // What's open comes first; then one of yours that's waiting, and where it is in the line.
  const yours = mid.asking && mid.asking.shut !== "over" ? mid.asking.mine : null;
  if (yours && n?.k !== "open") return yours.later ? "Yours comes up further on" : yours.ahead.length ? `Yours has ${howMany(yours.ahead.length)}` : "Yours is next";
  if (!n) return null;
  if (n.k === "open") return n.ms == null ? "A call’s open" : `${minutes(n.ms)} to answer`;
  // Whose is next, by a name there's room for: never cut.
  const who = mid.nextAsks?.names[0];
  if (who && who.length <= NAME_MOST && (n.k === "at" || n.k === "break")) return `${who} asks the next one`;
  if (n.k === "at") return `Next call in ${minutes(n.ms)}`;
  // (A sport with two long rests says which.)
  if (n.part && n.k !== "none") return n.k === "half" ? `Next call after the ${n.part}` : `Next call in the ${n.part}`;
  return n.k === "none" ? null : n.k === "half" ? "Next call at the half" : n.k === "second" ? "Next call in the 3rd quarter" : "Next call at a break";
}

/** The Calls chip while one of yours is on: who to watch, and how far along its foot. With points, your bank, always. */
export function MidChip({ w, sides, league, bank, place = null }: { w: MidStand | null; sides: Side[]; league: string; bank: number | null; /** Your place, where what's over it is when the next one comes. */ place?: string | null }) {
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
        {bank != null && place && <small className="type-small self-end pb-px leading-none text-muted-foreground">{place}</small>}
      </span>
      {t && (
        <i className="absolute inset-x-0 bottom-0 h-[3px] bg-secondary">
          <i className="absolute inset-0 origin-left bg-foreground transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `scaleX(${share})` }} />
        </i>
      )}
    </span>
  );
}

/** What you've something on, over the talk till it's known: the soonest of them, and how many more behind it (they're all in Your games). Out of the way while the graphic's there. */
export function Riding({ mid, sides, league, onOpen }: Shown & { onOpen: () => void }) {
  const w = mid.running[0];
  if (!w || (mid.up && !mid.up.leaving)) return null;
  return (
    <div data-mid-rides className="absolute inset-x-3 top-1.5 z-[9] overflow-hidden rounded-[4px] bg-card shadow-[0_6px_18px_rgba(0,0,0,.5)] [&>*]:border-t-0">
      <Rides w={w} mid={mid} sides={sides} league={league} more={mid.running.length - 1} onOpen={onOpen} />
    </div>
  );
}

/** One of yours still going: what it is, how near or when it's known, and what's on it. */
function Rides({ w, mid, sides, league, more, onOpen }: { w: MidStand; mid: Midgame; sides: Side[]; league: string; more: number; onOpen: () => void }) {
  const v = w.item.view;
  const asker = useAsker(w.item, mid.meId);
  return (
    <RideRow
      flat
      id={w.item.key}
      mark={asker?.faces?.(32) ?? <Mark v={yourSide(w)} sides={sides} league={league} size={32} />}
      title={v.title}
      climb={v.track || w.s.both ? <Climb v={v} s={w.s} league={league} mine={w.mine} /> : undefined}
      when={w.unsent ? "Waiting to send" : w.item.make ? waitWords(w.item.make, mid.plays) : v.short}
      said={v.answers.find((a) => a.value === w.mine)?.label ?? w.mine ?? ""}
      pays={w.bet?.bet ? `${w.bet.bet} wins ${w.bet.win}` : "Your answer"}
      more={more}
      onOpen={onOpen}
    />
  );
}
