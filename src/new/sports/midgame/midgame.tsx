"use client";

import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { someNamed } from "@/lib/game/people-named";
import { ChevronRight } from "lucide-react";
import { cameLate } from "@/lib/late-words";
import { SIZES, tableOf, winOf, type NightRow } from "@/lib/sports/call-points";
import { countOf, resultOf } from "@/lib/sports/call-view";
import { quickOf } from "@/lib/sports/quick";
import { knownWhen, waitWords } from "@/lib/sports/riding";
import { Avatar } from "../../ui/bars";
import { Chip, useChipMoves } from "../../ui/chip";
import { FitLine } from "../../ui/fit-line";
import type { Side } from "../live-strip";
import { backWords, factOf, whyWords } from "./fact";
import { surname } from "@/lib/sports/matchup-game";
import { LATE_PX } from "../../watch/parts";
import { useAsker } from "./couch-ask";
import { Fewer, RideRow } from "./night-parts";
import { paceWords } from "@/lib/sports/ask-pace";
import { howMany } from "@/lib/sports/ask-words";
import { ordinal } from "../../games";
import { answersOn, Climb, Mark, NightTable, Plate, ShirtsContext, TimeLeft, toChange, Wins } from "./parts";
import { ground, kindIn, SizesContext, Table, Theirs, type OnTable } from "./table";
import { HOME_MS } from "./told";
import { netOf, nightOf, pointOf, UP_MS, type MidItem, type MidStand, type Midgame, type Phase } from "./use-midgame";

// A mid-game call on the watch along (docs/design-round/midgame-calls.md; the user, 2026-12-21: "Mid game calls, I'll take your recs"):
// a graphic that slides out from under the field to ask, over the chat's oldest lines, and your games' row to watch it, a bar that
// fills. Answered, only whose call it is goes up to the Calls chip. Settled, the graphic comes back for four seconds. Where the chat's
// too short for it (a 667 px phone), the row asks. A person's call is the size up, their face and name on it, the line a waiting call
// wears. What's up and for how long: use-midgame.ts.
//
// Its points (docs/design-round/calls-points.md): what each answer wins beside how likely it is, and under them three chips; a tap slides
// yours onto the answer. In the row, the chips are over it in the Calls chip's place. A win's go up into your bank, the Calls chip's.

type Shown = { mid: Midgame; sides: Side[]; league: string };

/** The plate's place: hung from the seam over the chat's oldest lines, clipped there so it comes out from behind the field. In the chat's
 *  pane, whose height it tells (short: the row asks), with what's over the talk in it: that gives way to a card with no room (live-view.tsx). */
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
  // Answered, it drops back and whose call it is goes up to the chip, where it's watched.
  const flying = !!up && up.leaving && (up.phase === "said" || up.phase === "kept") && !up.row;
  useLayoutEffect(() => {
    if (flying) flyToCalls(face.current);
  }, [flying]);
  const item = mid.item;
  const shown = up && !up.row ? up : null;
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
  const chip = { kind: kindIn(mid.item?.make?.chips ?? SIZES, b.bet), size: small ? 18 : 26 };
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

/** Whose a call is once you're in it: of a question between two, yours, and him alone where they're two players. */
const yourSide = (w: MidStand) => {
  const a = w.item.view.answers.find((x) => x.value === w.mine);
  return a?.person || a?.team ? { ...w.item.view, person: a.person ?? null, and: undefined, team: a.team ?? null } : w.item.view;
};

/** The longest name there's room for over the Calls chip, with "asks". */
const NAME_MOST = 8;
const minutes = (ms: number) => ((s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`)(Math.max(0, Math.ceil(ms / 1_000)));
/** When to look back, over the Calls chip: how long the one that's up has, the soonest the next can come, and then only that it's at a break. In words for whoever's read to. */
export function nextWords(mid: Midgame): { chip: string; said: string; /** It says which in a line something is, so your place among everybody isn't put beside it. */ nth?: true } | null {
  const n = mid.next;
  // What's open comes first; then one of yours that's waiting, and where it is in the line.
  const yours = mid.asking && mid.asking.shut !== "over" ? mid.asking.mine : null;
  if (yours && n?.k !== "open") return yours.later ? { chip: "Yours later", said: "Yours comes up further on" } : yours.ahead.length ? { chip: `Yours ${ordinal(yours.ahead.length + 1)}`, said: `Yours has ${howMany(yours.ahead.length)}`, nth: true } : { chip: "Yours next", said: "Yours is next" };
  if (!n) return null;
  // Whose is next, by a name there's room for: never cut.
  const who = mid.nextAsks?.names[0];
  if (who && who.length <= NAME_MOST && (n.k === "at" || n.k === "break")) return { chip: `${who} asks`, said: `${who} asks the next one` };
  if (n.k === "open") return n.ms == null ? { chip: "Call open", said: "One's open" } : { chip: `${minutes(n.ms)} to call`, said: `${minutes(n.ms)} to answer` };
  if (n.k === "at") return { chip: `Call in ${minutes(n.ms)}`, said: `The next in ${minutes(n.ms)} at the soonest` };
  // (A sport with two long rests says which.)
  if (n.part && n.k !== "none") return n.k === "half" ? { chip: `Call after ${n.part}`, said: `The next when the ${n.part} ends` } : { chip: `Call in ${n.part}`, said: `The next in the ${n.part}` };
  return n.k === "none" ? { chip: "", said: "No more tonight" } : n.k === "half" ? { chip: "Call at half", said: "The next at the half" } : n.k === "second" ? { chip: "Call in 3rd", said: "The next in the 3rd quarter" } : { chip: "Call at break", said: "The next at a break" };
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

/** What the row's for: the call that's asking or telling where the chat's too short, else, while Calls is the chosen chip, the one of
 *  yours still running, or with none the one let go by; null and the row is your games' as ever. */
export function midRowOn(mid: Midgame, callsOn: boolean): boolean {
  if (mid.up?.row && asked(mid.up.phase)) return true;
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
  } else if (callsOn && mid.watched && !mid.watched.s.answer) {
    // Yours still going: the two that are known soonest, and how many more behind them.
    const two = mid.running.slice(0, 2);
    return (
      <div data-wa-row="calls" data-mid-row={`w:${two[0].item.key}`} role="tabpanel" aria-label="Your calls" className="[&>:first-child]:border-t-0">
        {two.map((w, i) => (
          <Rides key={w.item.key} w={w} mid={mid} sides={sides} league={league} more={i === two.length - 1 ? mid.running.length - two.length : 0} onOpen={onDoor} />
        ))}
      </div>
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
    <div data-wa-row="calls" data-mid-row={key} role="tabpanel" aria-label="Your calls" className={`relative flex h-[58px] items-center overflow-hidden pl-3 ${key === "ask" ? "bg-plate text-plate-foreground" : ""}`}>
      <div key={key} className="flex min-w-0 flex-1 items-center gap-2.5 self-stretch motion-safe:animate-[count-roll_.42s_cubic-bezier(.16,1,.3,1)_both]">
        {body}
      </div>
      {(inRow?.phase === "ask" || (inRow?.phase === "mine" && item?.play)) && !inRow.stays && <TimeLeft ms={UP_MS} held={mid.held && inRow.phase === "ask"} />}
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

/** One of yours, as it's told: whose, the climb, what you said. */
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
        {/* (Narrower than that, what was asked has the room: the arrow's enough.) */}
        {more > 0 && <small className="type-small tabular-nums max-[389px]:hidden">{more} more</small>}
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

/** A row's two sides, cut on the table's slant; the last goes to the edge. */
const ROW_CUT = ["polygon(9px 0,100% 0,calc(100% - 9px) 100%,0 100%)", "polygon(9px 0,100% 0,100% 100%,0 100%)"];

/** Asked in the row: the table's look (table.tsx) in the height there is. The question, then its two sides on the table's ground, cut on its slant, each with how likely it is; yours lit, with your
 *  face down on it; then who said what. */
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
  const sizes = mid.chips ?? SIZES;
  /** Everybody's that are in: yours is, and it's still yours to change. */
  const seen = phase === "said" || (phase === "mine" && mid.up!.sent === "in" && others.length > 0);
  const out = mid.bet === 0 ? (mid.riding ? "Points all on calls: still counts" : "Out of points: still counts") : null;
  const bets = mid.bet != null;
  // With what each wins beside it there's less room: "rush yds" for "rushing yards".
  const lead = bets ? v.lead.replace(/ (rush|pass)ing yards/, " $1 yds").replace("receiving yards", "rec. yds") : v.lead;
  const over = phase === "kept" || (phase === "mine" && mid.up!.sent === "kept") ? KEPT : phase === "mine" ? (bets ? "Or tap the other one" : toChange(v.answers.length)) : phase === "ask" && out ? out : item.by ? `${item.by.name}'s call` : named && phase === "ask" && v.short.length > 24 ? null : lead.replace(", both teams together", "");
  const alone = (named && !item.by && phase !== "ask") || (bets && seen && others.length > 0);
  /** Two of them, each with their answer, where that fits whole; else how many on each. */
  const told = others.map((x) => `${x.name}${x.late ? ", late" : ""}: ${labelOf(x.answer).replace(/^(Yes|No)$/, (y) => y.toLowerCase())}`);
  const crowd = others.length > 2 || (bets && told.some((x) => x.length > 17));
  return (
    <SizesContext.Provider value={sizes}>
      {item.by ? <Avatar id={item.by.id} name={item.by.name} size={32} /> : named || (bets && can) ? null : <Mark v={v} sides={sides} league={league} size={32} />}
      <span aria-live="polite" className="min-w-0 flex-1" data-mid-ask={item.key} data-mid-phase={phase}>
        {seen && crowd && mine ? (
          <span className="type-small flex flex-col text-muted-foreground">
            {[mine, ...v.answers.map((a) => a.value).filter((a) => a !== mine)].slice(0, 2).map((value) => (
              <span key={value}>
                {others.filter((x) => x.answer === value).length} {value === mine ? "with you" : `on ${labelOf(value)}`}
              </span>
            ))}
          </span>
        ) : seen && others.length ? (
          <span className={`type-small flex text-muted-foreground ${alone ? "flex-col" : "items-center gap-3"}`}>
            {others.slice(0, 2).map((x, i) => (
              <span key={x.who} className="flex min-w-0 items-center gap-1">
                <Avatar id={x.userId ?? x.who} name={x.name} size={16} bot={x.bot} />
                <span className="truncate">{told[i]}</span>
                {!!x.bet && <Chip n={x.bet} kind={kindIn(sizes, x.bet)} size={17} />}
                {!!x.bet && <span className="sr-only">, bet {x.bet}</span>}
              </span>
            ))}
          </span>
        ) : over ? (
          <span className={`type-small text-muted-foreground ${alone ? "line-clamp-2 text-balance" : "block min-w-0"}`}>{alone ? over : <FitLine sizes={[13, 12, 11]}>{over}</FitLine>}</span>
        ) : null}
        {!alone && <b className={`type-title mt-0.5 line-clamp-2 text-balance leading-[.98] ${(item.by ? item.text : v.short).length <= 26 ? "text-body" : "text-row"}`}>{item.by ? item.text : v.short}</b>}
      </span>
      {wide ? (
        <button type="button" data-mid-card={item.key} onClick={onCard} className="nd-press type-button mr-3 h-11 flex-none rounded-[3px] px-4 outline-1 -outline-offset-1 outline-edge">
          Answer
        </button>
      ) : (
        <span className="flex flex-none self-stretch">
          {v.answers.map((a, i) => {
            const pc = mine ? null : (item.odds?.[a.value] ?? null);
            const on = mine === a.value;
            const wins = bets ? winOf(mid.bet!, item.odds?.[a.value] ?? 50) : null;
            const side = a.team ? sides.find((x) => x.id === a.team) : null;
            return (
              <button key={a.value} type="button" data-mid-answer={a.value} aria-pressed={on} aria-label={pc == null ? (on && mid.bet ? `${a.label}, your ${mid.bet} wins ${wins}` : a.label) : `${a.label}, ${pc}% likely${wins ? `, ${mid.bet} wins ${wins}` : ""}`} disabled={!can} onClick={() => mid.choose(a.value)} className={`nd-press group/answer relative flex min-w-[66px] items-center gap-1.5 text-left focus-visible:outline-none ${i ? "-ml-[6px] pl-[17px] pr-3" : "pl-[17px] pr-4"}`}>
                <span aria-hidden className="absolute inset-0 block overflow-hidden" style={{ clipPath: ROW_CUT[i], background: side ? ground(side.color) : "var(--card)" }}>
                  {on && <i className="absolute inset-0 bg-foreground/10" />}
                  {on && <i className="tb-rule absolute inset-x-0 top-0 block h-[3px] origin-left bg-foreground" />}
                  <i className="absolute inset-0 hidden border-[3px] border-foreground group-focus-visible/answer:block" />
                </span>
                {on ? (
                  <span data-chip-on={mid.bet || undefined} className="relative block flex-none">
                    <Theirs x={{ who: mid.meId, name: "You" }} s={28} bet={mid.bet} />
                  </span>
                ) : (
                  a.person && !bets && <span className="relative flex-none"><Mark v={{ ...v, person: a.person, team: a.team ?? null }} sides={sides} league={league} size={22} /></span>
                )}
                <span className={`relative flex flex-col leading-tight ${mine && !on ? "opacity-55" : ""}`}>
                  {/* Never cut: a long name's a size down. */}
                  <b className={`type-title whitespace-nowrap leading-none ${a.label.length > 9 ? "text-detail" : named ? "text-row" : "text-num-row"}`}>
                    {a.label}
                    {bets && a.has != null && !mine && <span className="type-small ml-1 font-normal normal-case not-italic tabular-nums text-foreground/70">{a.has}</span>}
                  </b>
                  {wins != null ? (
                    // How likely and what it wins; once it's yours, what it wins.
                    <span data-mid-odds={pc ?? undefined} data-mid-wins={pc != null && wins ? wins : undefined} className={`type-small mt-0.5 whitespace-nowrap leading-tight tabular-nums text-foreground/70 ${mine && (!on || !wins) ? "invisible" : ""}`}>
                      {!on && `${item.odds?.[a.value]}%${wins > 0 ? " · " : ""}`}
                      {wins > 0 && <Wins n={wins} />}
                    </span>
                  ) : (
                    (pc != null || (a.has != null && !mine)) && <RowOdds pc={pc} has={a.has} />
                  )}
                </span>
              </button>
            );
          })}
        </span>
      )}
    </SizesContext.Provider>
  );
}
