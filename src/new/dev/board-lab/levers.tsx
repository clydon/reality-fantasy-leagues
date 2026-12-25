"use client";

// What changes a part of a game (docs/design-round/game-board-shape.md). The catalogue says what can be set and to what (start-gallery's changes and their controls); this
// draws it, six ways and no more, chosen by the kind of value, whatever the game:
//   a count     that many of the thing, and minus and plus           a choice    each way as a picture, side by side
//   an amount   the numbers themselves                               on or off   a switch
//   when        a place on the season's line                         what it's worth  its own page (Scoring)
// Nothing here is written for one game. No name is longer than three words, and nothing explains itself.
import { Fragment, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, Lock, Minus, Pencil, Plus, Tv, EyeOff } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { Owned, SETS, Versus, winOf, type Season, type Spec } from "./board";
import { Heart, Icon, Num, Over, Pick, Tick, You } from "./kit";
import { Back, Long, PeopleSheet, Questions, TakeOut } from "./sheets";
import { Ask, PARTS, Said, whyLever } from "./why";

/* eslint-disable @typescript-eslint/no-explicit-any -- the catalogue is read loosely here */

/** Every choice there is, in three words at most, by change, control and value. */
const SAY: Record<string, [string, Record<string, string>?]> = {
  // A catch is the one thing fantasy football's three kinds differ by, so it's what the choice is called.
  "stats.preset": ["Each catch", { standard: "Standard", half: "Half PPR", ppr: "PPR", own: "Your own" }],
  "teams.of": ["Teams"], "teams.made": ["Made by", { draw: "Drawn", choose: "You choose" }], "teams.score": ["Their points", { mean: "Average", sum: "Added up" }], "teams.unplaced": ["Nobody’s team", { smallest: "Smallest team", none: "Plays alone" }], "teams.names": ["Names"],
  "share.people": ["On one team"], "bot.n": ["Bots"], "bot.level": ["How good", { easy: "Easy", normal: "Normal", sharp: "Sharp" }], "handicap.points": ["Each episode"], "handicap.newTo": ["New to", { couch: "This couch", show: "This show" }],
  "matchups.playoffs": ["Finale", { 0: "None", 2: "Top 2", 4: "Top 4" }], "matchups.odd": ["Odd one out", { median: "Middle score", bye: "Week off" }], "matchups.quiet": ["Nobody scores", { skip: "Doesn’t count", tie: "All tie" }], "weeks.ties": ["A tie", { all: "All win it", split: "Shared", none: "Nobody" }],
  "knockouts.at": ["When", { every: "Every few", episode: "One episode", phase: "New stage" }], "knockouts.every": ["Every"], "knockouts.out": ["How many go", { half: "Half" }], "knockouts.tie": ["A tie", { keep: "Both stay", all: "Both go" }], "knockouts.quiet": ["Quiet night", { cut: "Cut anyway", skip: "Skip it" }], "knockouts.oneLeft": ["One left", { ends: "It ends", plays: "Plays on" }],
  "question.asked": ["Asked", { each: "Each episode", once: "Once", every: "Every few", phase: "Each stage" }], "question.closes": ["Open till", { start: "It starts", finale: "The finale" }], "question.points": ["Worth"], "question.pick": ["Name how many"], "question.over": ["Episodes it covers"], "question.moment": ["Counting"], "question.about": ["Whose", { all: "Everyone’s", votedOut: "The next one out", each: "Each one’s" }], "question.ways": ["Which way out"], "question.line": ["The line"],
  "race.to": ["First to"], "standing.lives": ["Lives"], "standing.mulligans": ["Free misses"], "standing.buyback": ["Ways back in"], "standing.cost": ["It costs"], "standing.allOut": ["All out together", { points: "By points", share: "Share it", back: "All back in" }],
  "coop.lives": ["Lives, shared"], "coop.saves": ["Safe when", { one: "One’s right", most: "Most are right", all: "All are right" }], "stake.most": ["Most on one"], "stake.odds": ["It pays", { even: "Double", pool: "The wrong ones’" }],
  "bank.start": ["To start"], "bank.bonus": ["Each episode", { 0: "None" }], "bank.most": ["Most a night", { none: "Any" }], "bank.one": ["Most free ones", { none: "Any" }], "bank.take": ["Most on one", { total: "Any" }], "bank.split": ["Split a bet", { true: "On", false: "Off" }], "bank.out": ["At zero", { false: "Keep playing", true: "You’re out" }],
  "pot.pot": ["The pot"], "parlay.times": ["It pays"], "ticket.min": ["At least"], "ticket.max": ["At most"],
  "size.each": ["On your team"], "size.plays": ["Who scores", { start: "You choose", best: "Your best", all: "Everyone" }], "size.n": ["Play"], "draft.own": ["Whose they are", { shared: "Anyone’s", exclusive: "Yours alone" }], "draft.order": ["The draft", { snake: "Take turns", blind: "In secret", draw: "Out of a hat", auction: "Bids" }], "draft.budget": ["To bid"], "draft.short": ["Not enough bids", { fill: "Fill it", short: "Left short" }],
  "cap.total": ["To spend"], "cap.gone": ["Somebody out", { zero: "Costs nothing", last: "Still costs" }], "market.left": ["Left over", { cash: "Keep it", lost: "It’s gone", bids: "For bids" }], "market.fee": ["A trade costs"], "spread.of": ["One from each", { group: "Tribe", gender: "Men, women" }],
  "slots.slots": ["Pairs"], "slots.own": ["Whose they are", { shared: "Anyone’s", exclusive: "Yours alone" }], "slots.fallback": ["Not sure who", { void: "Doesn’t count", "carry-on": "Follow them", "next-stage": "Next stage" }], "slots.points": ["Their points", { mean: "Average", sum: "Added up" }],
  "keepers.each": ["Keep"], "keepers.cost": ["It costs", { place: "A place", round: "Early pick", price: "Their price" }], "keepers.fallback": ["Nobody named", { best: "Your best", none: "Nobody" }], "replacements.replace": ["", { always: "Pick new", whenShort: "When short", windows: "Out is out" }], "replacements.own": ["Choose from", { exclusive: "Who’s free", shared: "Anyone in" }], "pool.where": ["Choose from", { stillIn: "Everyone in", props: "One kind", teams: "One team", positions: "One position", group: "One tribe" }],
  "pickmeans.means": ["Right when", { staysIn: "They stay", scores: "They score", points: "Their points" }], "pickmeans.each": ["Picks"], "pickmeans.ways": ["Which way out"], "repeat.repeat": ["Same one again", { cycle: "Not till all", never: "Never", any: "Any time" }], "repeat.fallback": ["Nobody left", { miss: "A miss", skip: "Sit out" }], "second.fallback": ["Only one goes", { void: "Doesn’t count", counts: "Counts too" }],
  "card.from": ["Who asks", { moments: "In turn", bot: "Our bot" }], "card.each": ["Questions"], "card.fallback": ["Not ready", { spec: "Next ones", void: "None" }], "what.by": ["Points for", { moments: "What they do", place: "Lasting longest" }], "only.hits": ["Each counts", { every: "Every time", pick: "Once each", objective: "Once for you" }], "captain.times": ["Captain"], "times.when": ["Points double", { finale: "Finale", episode: "One episode", from: "From then on", phase: "New stage" }], "times.x": ["Worth"],
  "joined.joined": ["Who", { replacement: "New ones", pickup: "Any pickup", swap: "Swaps", draft: "Drafted" }], "joined.per": ["Counted by", { team: "Your team", slot: "Each place" }], "joined.then": ["After that", { repeat: "The same", ratio: "Halves" }], "bounty.points": ["Vote theirs out"],
  "traitors.count": ["Traitors"], "traitors.on": ["They score when", { out: "One goes home", votedOut: "One’s voted out" }], "traitors.points": ["Each time"], "traitors.mates": ["Know each other"], "traitors.name": ["Called"], "host.each": ["Questions"], "host.closes": ["Hours before"], "host.hostAnswers": ["Host plays too"],
  "toptwist.who": ["Who picks", { top: "Top scorer", bottom: "Bottom scorer" }], "toptwist.by": ["Of", { episode: "That episode", total: "The season" }], "toptwist.tie": ["A tie", { total: "Season decides", none: "Nobody" }], "toptwist.closes": ["Hours before"], "majority.tie": ["A tie", { none: "Nobody’s right", all: "All right" }], "beatbot.none": ["Bot’s quiet", { plays: "Still counts", void: "Doesn’t count" }], "early.per": ["Shrinks with", { episode: "Each episode", change: "Each change" }], "callearly.early": ["Episodes before"],
  "redraft.overall": ["The winner", { points: "Most points", wins: "Most stages", places: "Best places" }], "shakeup.ok": ["Who says", { auto: "By itself", maker: "You", vote: "All vote" }], "shakeup.unanswered": ["No answer", { start: "Starts anyway", "carry-on": "Carries on" }],
  "waivers.order": ["Who’s first", { rolling: "Take turns", leastPoints: "Last place", mostPoints: "First place" }], "waivers.hours": ["Closes", { 12: "12 hours", 24: "24 hours", 48: "48 hours" }], "waivers.feel": ["Strictness", { casual: "Relaxed", balanced: "Standard", competitive: "Strict" }],
  "room.opens": ["Opens", { any: "Any time", start: "Once it’s set" }], "room.timer": ["Clock", { 0: "None", 60: "1 min", 120: "2 min" }], "room.away": ["Somebody’s away", { wait: "Wait", queue: "Their list" }], "lock.closes": ["Due", { game: "Their kickoff", daily: "Each day", weekly: "Each week", start: "At the start" }], "join.join": ["New people", { open: "Walk in", ask: "Ask first", locked: "Nobody new" }],
};
export const sayOf = (change: string, c: { id: string; label: string }) => SAY[`${change}.${c.id}`]?.[0] ?? c.label;
export const optionOf = (change: string, id: string, v: unknown, own: string) => SAY[`${change}.${id}`]?.[1]?.[String(v)] ?? own;
export const SAID = SAY;

const Box = ({ children }: { children: ReactNode }) => <span className="flex h-[46px] items-center justify-center gap-1">{children}</span>;
const small = (i: number, o: { dim?: boolean; out?: boolean } = {}) => <Pick i={i} w={24} h={30} {...o} />;
/** A choice, drawn, where a drawing says it before the word does. */
const DRAWN: Record<string, () => ReactNode> = {
  "size.plays.start": () => <Box>{small(0)}{small(1)}<i className="h-7 w-[2px] -skew-x-12 bg-edge/60" /><Pick i={4} w={17} h={21} className="self-end opacity-80" /></Box>,
  "size.plays.best": () => <Box>{[0, 1, 4].map((i, k) => <span key={i} className="relative">{small(i)}{k < 2 && <span className="absolute -right-1 -top-1.5"><Tick size={13} /></span>}</span>)}</Box>,
  "size.plays.all": () => <Box>{small(0)}{small(1)}{small(4)}</Box>,
  "draft.own.shared": () => <Box><Owned shared size={40} /></Box>,
  "draft.own.exclusive": () => <Box><Owned shared={false} size={40} /></Box>,
  "draft.order.snake": () => <Box>{(["sam", "mo", "rose"] as const).map((w, i) => <span key={w} className="flex flex-col items-center gap-0.5"><Num size={12}>{i + 1}</Num><You who={w} size={20} /></span>)}</Box>,
  "draft.order.blind": () => <Box><EyeOff className="size-8" /></Box>,
  "draft.order.draw": () => <Box><Icon id="hat" size={32} /></Box>,
  "draft.order.auction": () => <Box><Num size={28}>$</Num></Box>,
  "replacements.replace.always": () => <Box>{small(8, { out: true })}<ArrowRight className="size-3.5" />{small(3)}</Box>,
  "replacements.replace.whenShort": () => <Box>{small(8, { out: true })}{small(6, { out: true })}<ArrowRight className="size-3.5" />{small(3)}</Box>,
  "replacements.replace.windows": () => <Box>{small(8, { out: true })}</Box>,
  "stats.preset.standard": () => <Box><Num size={30} className="text-muted-foreground">0</Num></Box>,
  "stats.preset.half": () => <Box><Num size={30}>+0.5</Num></Box>,
  "stats.preset.ppr": () => <Box><Num size={30}>+1</Num></Box>,
  "stats.preset.own": () => <Box><Pencil className="size-6" strokeWidth={2.5} /></Box>,
  "what.by.moments": () => <Box><Num size={26}>+3.5</Num></Box>,
  "what.by.place": () => <Box><span className="flex w-16 items-center"><i className="h-[4px] flex-1 rounded-l bg-foreground/35" />{small(0)}</span></Box>,
  "repeat.repeat.cycle": () => <Box>{small(2)}{small(5)}{small(7)}<ArrowRight className="size-3.5" />{small(2)}</Box>,
  "repeat.repeat.never": () => <Box>{small(2, { out: true })}{small(5, { out: true })}</Box>,
  "repeat.repeat.any": () => <Box>{small(2)}{small(2)}{small(2)}</Box>,
  "pickmeans.means.staysIn": () => <Box>{small(2)}<Tick size={18} /></Box>,
  "pickmeans.means.scores": () => <Box>{small(2)}<Num size={22}>+</Num></Box>,
  "pickmeans.means.points": () => <Box>{small(2)}<Num size={20}>8.5</Num></Box>,
  "coop.saves.one": () => <Box><You who="sam" size={26} /><You who="mo" size={20} dim /><You who="rose" size={20} dim /></Box>,
  "coop.saves.most": () => <Box><You who="sam" size={24} /><You who="mo" size={24} /><You who="rose" size={20} dim /></Box>,
  "coop.saves.all": () => <Box><You who="sam" size={24} /><You who="mo" size={24} /><You who="rose" size={24} /></Box>,
  "join.join.open": () => <Box><You who="dev" size={30} /><Tick size={18} /></Box>,
  "join.join.ask": () => <Box><You who="dev" size={30} /><Num size={26}>?</Num></Box>,
  "join.join.locked": () => <Box><Lock className="size-7" /></Box>,
  "matchups.odd.median": () => <Box><You who="sam" size={28} /><Num size={18}>12</Num></Box>,
  "matchups.odd.bye": () => <Box><You who="sam" size={28} dim /></Box>,
};

export const Frame = ({ children, tall = false, moved = false }: { children: ReactNode; tall?: boolean; /** Something else that was tapped moved it. */ moved?: boolean }) => (
  <div data-moved={moved ? "" : undefined} className={`relative border-t border-border first:border-t-0 ${moved ? "lever-moved" : ""} ${tall ? "px-3.5 pb-3.5 pt-3" : "flex min-h-[66px] items-center gap-3 px-3.5 py-1.5"}`}>{children}</div>
);
/** Its name; and, only once it can go no further, why it stops there. */
export const Label = ({ children, fixed = false, say = null }: { children: ReactNode; fixed?: boolean; say?: string | null }) => (
  <b className={`min-w-0 flex-1 text-row font-bold ${fixed ? "text-muted-foreground" : ""}`}>
    {children}
    {say && <small data-say className="board-in mt-0.5 block text-detail font-semibold text-muted-foreground">{say}</small>}
  </b>
);
export const Step = ({ dir, off, onClick, what }: { dir: 1 | -1; off: boolean; onClick: () => void; what: string }) => (
  <button type="button" disabled={off} onClick={onClick} aria-label={`${dir > 0 ? "More" : "Fewer"}: ${what}`} data-step={dir} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-foreground/[.1] transition-opacity disabled:opacity-25">
    {dir > 0 ? <Plus className="size-5" strokeWidth={2.75} aria-hidden /> : <Minus className="size-5" strokeWidth={2.75} aria-hidden />}
  </button>
);
export const LIT = "bg-[color-mix(in_oklab,var(--color-foreground)_16%,var(--color-card))] shadow-[inset_0_2px_0_#fff]";
/** A count nobody would tap up one by one is offered as amounts. */
const AMOUNTS: Record<string, number[]> = { "host.closes": [2, 12, 24, 48], "toptwist.closes": [0, 2, 12, 24], "standing.cost": [0, 2, 5, 10] };
const said = (n: number) => n.toLocaleString("en-US");
/** A sensible step for an amount of this size: ones to twenty, then fives, tens, fifties, hundreds. */
const stepFor = (n: number, step: number) => (step < 1 ? step : n < 20 ? 1 : n < 50 ? 5 : n < 200 ? 10 : n < 1000 ? 50 : 100);

/** An amount of your own, between the least and the most this game can have. */
function OwnAmount({ v, other, x, onSet, line = false }: { v: number; other: { min: number; max: number; step: number }; x: string; onSet: (n: number) => void; /** An over/under's: always a half. */ line?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const hold = (n: number) => Math.min(other.max, Math.max(other.min, Math.round(n / other.step) * other.step));
  const by = line ? (v < 20 ? 1 : v < 100 ? 5 : 10) : stepFor(v, other.step);
  const up = line ? Math.min(other.max, v + by) : hold(v < other.min ? other.min : Math.floor(v / by) * by + by);
  const down = line ? Math.max(other.min, v - by) : hold(Math.ceil(v / by) * by - by);
  return (
    <div className="board-in mt-1.5 flex items-center justify-between gap-1.5 rounded-[3px] bg-foreground/[.06] p-1.5">
      <Step dir={-1} off={v <= other.min} what={x} onClick={() => onSet(down)} />
      <span className="flex min-w-0 flex-1 flex-col items-center">
        <input
          inputMode={other.step < 1 ? "decimal" : "numeric"}
          aria-label={x}
          value={text ?? said(v)}
          onFocus={(e) => (setText(String(v)), e.target.select())}
          onChange={(e) => setText(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
          onBlur={() => (text && Number.isFinite(Number(text)) && onSet(hold(Number(text))), setText(null))}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="type-num w-full min-w-0 bg-transparent text-center leading-none outline-none"
          style={{ fontSize: 30 }}
        />
        {text !== null && <small className="text-badge font-semibold text-muted-foreground">{`${said(other.min)} to ${said(other.max)}`}</small>}
      </span>
      <Step dir={1} off={v >= other.max} what={x} onClick={() => onSet(up)} />
    </div>
  );
}

/** One thing that can be set, drawn by the kind of thing it is, and offered only at what this game can really have (reachOf). Null where there's nothing to choose. */
export function Lever({ help = false, ...p }: { /** The sheet's question mark has been tapped: what it does, as it's set. */ help?: boolean } & Parameters<typeof LeverIt>[0]) {
  const w = help ? whyLever(`${p.change}.${p.c.id}`, p.c.value ?? p.c.def) : null;
  return w ? <div className="border-t border-border first:border-t-0"><LeverIt {...p} /><Said className="-mt-1 px-3.5 pb-3.5">{w}</Said></div> : <LeverIt {...p} />;
}
function LeverIt({ s, pg, change, c, onSet, fixed = false, moved = false, question = null, alone = false }: { /** The only one in its sheet: the sheet's title has said its name. */ alone?: boolean; s: Spec; pg: PageFacts; change: string; c: C.Control; onSet: (v: unknown) => void; fixed?: boolean; moved?: boolean; /** One of the game's questions' own. */ question?: number | null }) {
  const [own, setOwn] = useState(false);
  const key = `${change}.${c.id}`;
  const name = sayOf(change, c);
  const v = c.value ?? c.def;
  const reach = useMemo(() => (fixed ? null : question !== null ? C.reachOfQuestion(s, question, c.id, pg) : C.reachOf(s, change, c.id, pg)), [s, change, c.id, pg, fixed, question]);
  if (fixed) {
    const o = (c.options ?? []).find(([x]) => x === v);
    const words = o ? optionOf(change, c.id, v, o[1]) : c.kind === "switch" ? (v ? "On" : "Off") : v == null ? "" : String(v);
    if (!words) return null;
    return (
      <Frame>
        <Label fixed>{name}</Label>
        {/^[\d.,×$½]+$/.test(words) ? <Num size={28}>{words}</Num> : <b className="flex-none text-row font-bold">{words}</b>}
      </Frame>
    );
  }
  const presets = AMOUNTS[key];
  if (c.kind === "stepper" && !presets) {
    const n = Number(v);
    const { min = n, max = n, say = null } = reach ?? {};
    if (min >= max) return null;
    if (max - min > 60)
      return (
        <Frame tall moved={moved}>
          <Label>{name}</Label>
          <OwnAmount v={n} other={{ min, max, step: c.id === "line" ? 0.5 : 1 }} x={name} onSet={onSet} line={c.id === "line"} />
        </Frame>
      );
    const hearts = /lives$/.test(c.id);
    return (
      <Frame moved={moved}>
        <Label say={n >= max ? say : null}>{name}</Label>
        {hearts && <span className="flex flex-none gap-0.5 max-[359px]:hidden">{Array.from({ length: max }, (_, i) => <Heart key={i} size={20} on={i < n} />)}</span>}
        <span className="flex flex-none items-center gap-1">
          <Step dir={-1} off={n <= min} what={name} onClick={() => onSet(n - 1)} />
          <Num key={n} size={34} className="board-in w-[46px] text-center">{n}</Num>
          <Step dir={1} off={n >= max} what={name} onClick={() => onSet(n + 1)} />
        </span>
      </Frame>
    );
  }
  if (c.kind === "switch" || (c.options?.length === 2 && c.options.every(([o]) => typeof o === "boolean")))
    return (
      <Frame moved={moved}>
        <Label>{name}</Label>
        <Toggle on={!!v} name={name} onClick={() => onSet(!v)} />
      </Frame>
    );
  if (c.kind === "text")
    return (
      <Frame moved={moved}>
        <Label>{name}</Label>
        <span className="max-w-[55%] truncate text-row font-semibold text-muted-foreground">{String(v ?? "")}</span>
      </Frame>
    );
  // An amount: the numbers, and one of your own. A choice: each way drawn, where it can be.
  let options = (reach?.options ?? []) as [unknown, string][];
  let other = reach?.other ?? null;
  if (presets && reach?.min != null && reach.max != null) {
    options = presets.filter((n) => n >= reach.min! && n <= reach.max!).map((n) => [n, String(n)]);
    other = { min: reach.min, max: reach.max, step: 1 };
  }
  const amounts = !!presets || c.kind === "chips";
  const listed = options.some(([o]) => o === v);
  if (options.length + (other ? 1 : 0) < 2) return null;
  if (!amounts && options.length > 6) return <Many name={name} v={v} options={options.map(([o, long]) => [o, optionOf(change, c.id, o, long)])} onSet={onSet} moved={moved} />;
  const mine = other && typeof v === "number" && (own || !listed);
  const cells = options.length + (other ? 1 : 0);
  return (
    <Frame tall moved={moved}>
      {name && !alone && <Label>{name}</Label>}
      <div className={`${name && !alone ? "mt-2.5" : "mt-0.5"} grid gap-1.5`} style={{ gridTemplateColumns: `repeat(${cells > 5 ? 3 : cells}, minmax(0, 1fr))` }}>
        {options.map(([o, long]) => {
          const on = o === v && !mine;
          const art = DRAWN[`${key}.${String(o)}`]?.();
          const words = optionOf(change, c.id, o, typeof o === "number" && amounts ? long.replace(/^(\d+)$/, (n) => said(Number(n))) : long);
          return (
            <button key={String(o)} type="button" aria-pressed={on} onClick={() => (setOwn(false), onSet(o))} className={`nd-press flex min-w-0 flex-col items-center justify-center rounded-[3px] px-1 text-center ${art ? "min-h-[86px] gap-1.5 py-2" : "min-h-[52px] py-1.5"} ${on ? LIT : "bg-foreground/[.06]"}`}>
              {art}
              {amounts && /^[×x$+\d.,½]+$/.test(words) ? <Num size={cells > 4 ? 22 : 26}>{words}</Num> : <b className="text-balance text-body-small font-bold leading-tight">{words}</b>}
            </button>
          );
        })}
        {other && (
          <button type="button" aria-pressed={!!mine} aria-label={`${name}: your own`} onClick={() => setOwn(true)} className={`nd-press grid min-h-[52px] min-w-0 place-items-center rounded-[3px] ${mine ? LIT : "bg-foreground/[.06]"}`}>
            <Pencil className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {mine && other && <OwnAmount v={v as number} other={other} x={name} onSet={onSet} />}
    </Frame>
  );
}
/** One of many (which moment a question counts): how it's set, and every way under it once it's tapped. */
function Many({ name, v, options, onSet, moved }: { name: string; v: unknown; options: [unknown, string][]; onSet: (v: unknown) => void; moved: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Frame tall moved={moved}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-my-1.5 flex min-h-11 w-full items-center gap-3 text-left">
        <Label>{name}</Label>
        <b className="max-w-[58%] text-right text-row font-bold leading-tight text-muted-foreground">{options.find(([o]) => o === v)?.[1] ?? ""}</b>
        <ChevronDown className={`-mr-1 size-4 flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.75} aria-hidden />
      </button>
      {open && (
        <div className="board-in mt-2 max-h-[264px] overflow-y-auto rounded-[3px] bg-foreground/[.06]">
          {options.map(([o, words]) => (
            <button key={String(o)} type="button" aria-pressed={o === v} onClick={() => (onSet(o), setOpen(false))} className={`flex min-h-11 w-full items-center border-t border-border px-3 py-1.5 text-left text-row font-semibold leading-tight first:border-t-0 ${o === v ? LIT : ""}`}>
              {words}
            </button>
          ))}
        </div>
      )}
    </Frame>
  );
}
export const Toggle = ({ on, onClick, name }: { on: boolean; onClick?: () => void; name?: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={name} onClick={onClick} className={`flex h-[30px] w-[52px] flex-none items-center rounded-full p-[3px] transition-colors ${on ? "justify-end bg-good" : "bg-foreground/25"}`}>
    <span className="grid size-6 place-items-center rounded-full bg-white text-good-foreground">{on && <Check className="size-3.5" strokeWidth={3.5} />}</span>
  </button>
);

/** Which of the catalogue's changes a part of the block opens, in the order they're wanted. */
const OPENS: Record<string, { title: string; changes: string[]; row?: string }> = {
  team: { title: "Your team", changes: ["size", "spread", "slots", "keepers"] },
  pick: { title: "Your pick", changes: ["pickmeans", "repeat", "second"] },
  asks: { title: "The questions", changes: ["card", "host", "majority", "beatbot", "early", "bank", "stake", "parlay", "pot", "ticket"] },
  win: { title: "How you win", changes: [], row: "compete" },
  out: { title: "Somebody’s out", changes: ["replacements", "waivers"] },
  own: { title: "Whose they are", changes: ["draft"] },
  way: { title: "The draft", changes: ["draft", "room"] },
  cap: { title: "Prices", changes: ["cap", "market", "draft"] },
  lives: { title: "Lives", changes: ["standing", "coop"] },
  buyback: { title: "Way back in", changes: ["standing"] },
  repeat: { title: "Same one again", changes: ["repeat"] },
  captain: { title: "Captain", changes: ["captain"] },
  roles: { title: "Secret traitors", changes: ["traitors"] },
  bounty: { title: "Bounties", changes: ["bounty"] },
  due: { title: "When it’s due", changes: ["lock"] },
  odds: { title: "Both right", changes: ["parlay", "ticket"] },
  points: { title: "Points", changes: ["stats", "what", "captain", "times", "only"] },
  stages: { title: "The stages", changes: ["redraft", "shakeup"] },
};
export const titleOf = (id: string) => OPENS[id]?.title ?? ({ due: "When it’s due", season: "How long" } as Record<string, string>)[id] ?? "";

/** The controls a part opens, for this game as it stands: only what this game has. */
export function leversOf(id: string, s: Spec, pg: PageFacts): { change: string; c: C.Control }[] {
  const o = OPENS[id];
  if (!o) return [];
  const mine: Record<string, (ch: string, c: string) => boolean> = {
    own: (_, c) => c === "own",
    way: (_, c) => c !== "own",
    cap: (ch, c) => (ch === "draft" ? s.get.order === "auction" && (c === "budget" || c === "short") : ch !== "cap" || s.get.order !== "auction"),
    buyback: (_, c) => c === "buyback" || c === "cost",
    lives: (_, c) => c !== "buyback" && c !== "cost",
  };
  // A sport's lineup is its places: how many play is theirs to say, not a number of its own.
  const placed = !!s.count?.slots;
  return o.changes.flatMap((ch) => {
    const c = C.changeById(ch);
    const on = !!(c as unknown as { on?: (s: Spec, pg: PageFacts) => boolean })?.on?.(s, pg);
    if (!on || (ch === "waivers" && !pg.sport)) return [];
    return C.controlsFor(s, ch, pg)
      .filter((k) => (k.kind as string) !== "moments" && (k.kind as string) !== "stats" && (k.kind as string) !== "checklist" && (mine[id]?.(ch, k.id) ?? true) && !(placed && ch === "size" && k.id !== "each"))
      .map((k) => ({ change: ch, c: k }));
  });
}

/** The parts that were put in, not dealt: what takes each out again. */
const TAKES_OUT: Record<string, string[]> = { captain: ["captain"], roles: ["traitors"], bounty: ["bounty"], odds: ["parlay", "ticket"], cap: ["cap"] };

export function Levers({ id, s, pg, se, art, fixed, onSet, onChange, onSpec, sub = null, at = null, asked = false }: { /** Its question mark has been tapped. */ asked?: boolean; sub?: ReactNode; /** One of its questions, open already. */ at?: number | "add" | null; id: string; s: Spec; pg: PageFacts; se: Season; art: ReactNode; fixed: (key: string) => boolean; onSet: (change: string, control: string, v: unknown) => void; onChange: (change: string) => void; onSpec: (f: (s: Spec) => Spec) => void }) {
  const list = id === "out" && !pg.sport ? [] : leversOf(id, s, pg);
  const open = list.filter((x) => !fixed(`${x.change}.${x.c.id}`));
  const shut = list.filter((x) => fixed(`${x.change}.${x.c.id}`));
  // What a tap on one moved on another: it's lit for a moment, so nothing changes unseen.
  const tapped = useRef<string | null>(null);
  const before = useRef<Record<string, unknown>>({});
  const now = Object.fromEntries(list.map((x) => [`${x.change}.${x.c.id}`, x.c.value]));
  const moved = new Set(Object.keys(now).filter((k) => k in before.current && before.current[k] !== now[k] && k !== tapped.current));
  before.current = now;
  const [one, setOne] = useState<number | "add" | null>(at);
  const [help, setHelp] = useState(asked);
  const about = PARTS[id] ?? null;
  const some = !!about || open.some((x) => whyLever(`${x.change}.${x.c.id}`, x.c.value ?? x.c.def));
  const still = fixed("size.n") && fixed("questions");
  const out = !still && TAKES_OUT[id];
  const title = id === "asks" ? (one === "add" ? "Another question" : typeof one === "number" ? "This question" : s.score?.bank ? "The chips" : "The questions") : id === "people" ? "Who’s in" : id === "points" ? "Fantasy points" : titleOf(id);
  return (
    <Over title={one !== null ? <Back onClick={() => setOne(null)}>{title}</Back> : title} h="auto" done sub={sub} ask={some && one === null ? <Ask about={title} on={help} onClick={() => setHelp(!help)} /> : null}>
      <div className="max-h-[70dvh]">
        {help && about && one === null && <Said className="mb-3">{about}</Said>}
        {id === "asks" && !still && (!s.score?.bank || one !== null) && <Questions s={s} pg={pg} set={onSpec} one={one} setOne={setOne} />}
        {id === "people" && <PeopleSheet s={s} pg={pg} set={onSpec} />}
        {(id === "asks" ? still : ["team", "pick", "season", "stages"].includes(id)) && <div className="mb-2 overflow-hidden rounded-[4px] bg-background/45">{art}</div>}
        {id === "win" && <Ways s={s} pg={pg} onChange={onChange} onSet={onSet} />}
        {id === "out" && !pg.sport && <Outs s={s} pg={pg} onSpec={onSpec} onSet={onSet} />}
        {id === "due" && !pg.sport && (
          <div className="grid grid-cols-2 gap-1.5">
            {[["When you watch", true], ["When it airs", false]].map(([t, on]) => (
              <span key={String(t)} className={`flex flex-col items-center gap-2 rounded-[4px] px-2 pb-3 pt-4 text-center ${on ? LIT : "bg-foreground/[.06]"}`}>
                <span className="flex h-12 items-center gap-2">{on ? <><You who="sam" size={34} /><Tv className="size-9" strokeWidth={1.75} /></> : <Num size={34}>8 PM</Num>}</span>
                <b className="text-row font-bold">{t}</b>
              </span>
            ))}
          </div>
        )}
        {id === "season" && !still && <Long s={s} pg={pg} se={se} set={onSpec} />}
        {id === "points" && !pg.sport && <div className="-mt-2 mb-2"><Sets on={s.lab?.set ?? "show"} onPick={(v) => onSpec((x) => ({ ...x, lab: { ...x.lab, set: v } }))} /><Worth sport={false} zero={s.lab?.set === "nominus"} /></div>}
        {open.length > 0 && one === null && <div className="overflow-hidden rounded-[4px] bg-card">{open.map((x) => <Lever key={`${x.change}.${x.c.id}`} help={help} alone={open.length === 1} s={s} pg={pg} change={x.change} c={x.c} moved={moved.has(`${x.change}.${x.c.id}`)} onSet={(v) => ((tapped.current = `${x.change}.${x.c.id}`), onSet(x.change, x.c.id, v))} />)}</div>}
        {id === "points" && pg.sport && <Worth sport />}
        {id === "asks" && !still && s.score?.bank && one === null && <div className="mt-2"><Questions s={s} pg={pg} set={onSpec} one={one} setOne={setOne} /></div>}
        {out && s && <TakeOut onClick={() => onSpec((x) => out.reduce((y, ch) => (C.changeById(ch) as unknown as { on: (s: Spec, pg: PageFacts) => boolean }).on(y, pg) ? C.dropChange(y, ch, pg) : y, x))} />}
        {shut.length > 0 && one === null && <div className="mt-2 overflow-hidden rounded-[4px] bg-background/45"><b className="type-label block px-3.5 pt-3 text-muted-foreground">Already set</b>{shut.map((x) => <Lever key={`${x.change}.${x.c.id}`} s={s} pg={pg} change={x.change} c={x.c} fixed onSet={() => {}} />)}</div>}
      </div>
    </Over>
  );
}

/** Which points a show's game is on, by name (the Scoring page has these already): the show's own, none that take away, one somebody saved, or yours. */
const Sets = ({ on, onPick }: { on: string; onPick: (v: string) => void }) => (
  <div className="mt-2 grid grid-cols-2 gap-1.5">
    {(["show", "nominus", "saved"] as const).map((v) => (
      <button key={v} type="button" data-points-set={v} aria-pressed={on === v} onClick={() => onPick(v)} className={`nd-press flex min-h-[52px] items-center justify-center rounded-[3px] px-2 text-center text-row font-bold leading-tight ${on === v ? LIT : "bg-foreground/[.06]"}`}>{SETS[v]}</button>
    ))}
    <button type="button" data-points-set="own" aria-pressed={on === "own"} onClick={() => onPick("own")} className={`nd-press flex min-h-[52px] items-center justify-center gap-2 rounded-[3px] px-2 text-row font-bold ${on === "own" ? LIT : "bg-foreground/[.06]"}`}><Pencil className="size-4" strokeWidth={2.5} aria-hidden />Your own</button>
  </div>
);
const TOP = {
  sport: [["+6", "Touchdown"], ["+4", "Passing TD"], ["+1", "10 yards"], ["+1", "25 passing"], ["−2", "Fumble lost"], ["−1", "Interception"]],
  show: [["+3.5", "Wins immunity"], ["+2.5", "Plays an idol"], ["+2", "Tribe wins"], ["+1", "Finds an idol"], ["−1", "A vote against"], ["−2", "Voted out"]],
};
/** What each thing's worth, the few that matter most, and the rest a tap away (the Scoring page). */
const Worth = ({ sport, zero = false }: { sport: boolean; zero?: boolean }) => (
  <div className="mt-2 overflow-hidden rounded-[4px] bg-card">
    <div className="grid grid-cols-3 gap-px bg-border">
      {TOP[sport ? "sport" : "show"].map(([n, w]) => {
        const off = n.startsWith("−");
        return (
          <span key={w} className="flex flex-col items-center gap-1 bg-card px-1 pb-2.5 pt-3 text-center">
            <Num size={28} className={!off ? "" : zero ? "text-muted-foreground" : "text-live"}>{off && zero ? "0" : n}</Num>
            <span className="text-detail font-semibold leading-tight text-muted-foreground">{w}</span>
          </span>
        );
      })}
    </div>
    <button type="button" className="nd-press flex min-h-12 w-full items-center gap-2 border-t border-border px-3.5 text-left text-row font-bold"><span className="flex-1">{sport ? "All 25" : "All 28"}</span><ArrowRight className="size-5 text-muted-foreground" aria-hidden /></button>
  </div>
);

/** Somebody of yours is out: what this game can do about it, each drawn. A sport's is its waivers instead. */
function Outs({ s, pg, onSpec, onSet }: { s: Spec; pg: PageFacts; onSpec: (f: (s: Spec) => Spec) => void; onSet: (change: string, control: string, v: unknown) => void }) {
  const states = C.ROWS.flatMap((r) => C.changeStates(s, r.id, pg));
  const st = (id: string) => states.find((x) => x.id === id);
  const [rep, ref] = [st("replacements"), st("refill")];
  const how = ref?.on ? "refill" : rep?.on ? String(rep.controls.find((c) => c.id === "replace")?.value ?? "always") : "none";
  const swap = (v: string) => (x: Spec) => C.setControl(C.applyChange(x, "replacements", pg), "replacements", "replace", v, pg);
  const ways: [string, string, ReactNode, (x: Spec) => Spec, boolean][] = [
    ["always", "Pick new", <>{small(8, { out: true })}<ArrowRight className="size-3.5" />{small(3)}</>, swap("always"), !!rep && (rep.on || !rep.why)],
    ["whenShort", "When short", <>{small(8, { out: true })}{small(6, { out: true })}<ArrowRight className="size-3.5" />{small(3)}</>, swap("whenShort"), !!s.count?.start && !!rep && (rep.on || !rep.why)],
    ["refill", "At the merge", <>{small(8, { out: true })}<i className="h-8 w-[2px] bg-edge" />{small(3)}</>, (x) => C.applyChange(x, "refill", pg), !!ref && (ref.on || !ref.why)],
    ["none", "Out is out", <>{small(8, { out: true })}</>, (x) => C.dropChange(C.dropChange(x, "refill", pg), "replacements", pg), true],
  ];
  const own = how === "none" || how === "refill" ? null : rep?.controls.find((c) => c.id === "own");
  return (
    <>
      <div className="grid grid-cols-2 gap-1.5">
        {ways.filter(([, , , , can]) => can).map(([id, name, art, to]) => (
          <button key={id} type="button" aria-pressed={how === id} onClick={() => onSpec(to)} className={`nd-press flex min-w-0 flex-col items-center gap-1.5 rounded-[4px] px-2 pb-3 pt-3 ${how === id ? LIT : "bg-foreground/[.06]"}`}>
            <Box>{art}</Box>
            <b className="text-center text-row font-bold leading-tight">{name}</b>
          </button>
        ))}
      </div>
      {own && <div className="mt-2 overflow-hidden rounded-[4px] bg-card"><Lever s={s} pg={pg} change="replacements" c={own} onSet={(v) => onSet("replacements", "own", v)} /></div>}
    </>
  );
}

/** Every way this game could be won, each drawn; the one it's on, lit, with its own settings under it. */
function Ways({ s, pg, onChange, onSet }: { s: Spec; pg: PageFacts; onChange: (change: string) => void; onSet: (change: string, control: string, v: unknown) => void }) {
  const ways = C.changeStates(s, "compete", pg).filter((c) => (c.on || !c.why) && !c.coming);
  const on = ways.find((c) => c.on);
  return (
    <Fragment>
      <div className="grid grid-cols-2 gap-1.5">
        {ways.map((c, i) => {
          const wide = ways.length % 2 === 1 && i === ways.length - 1;
          const w = winOf(c.on ? s : C.applyChange(s, c.id, pg));
          return (
            <button key={c.id} type="button" aria-pressed={c.on} onClick={() => onChange(c.id)} className={`nd-press flex min-w-0 items-center rounded-[4px] ${wide ? "col-span-2 justify-center gap-4 px-6 py-2.5" : "flex-col gap-2 px-2 pb-2.5 pt-3"} ${c.on ? LIT : "bg-foreground/[.06]"}`}>
              <span className="flex h-[52px] w-full items-center justify-center max-[359px]:[zoom:.8]">{w.art}</span>
              <b className={`text-center font-bold leading-tight ${wide ? "whitespace-nowrap text-row" : "text-body-small"}`}>{w.name}</b>
            </button>
          );
        })}
      </div>
      {on && on.controls.length > 0 && <div className="mt-2 overflow-hidden rounded-[4px] bg-card">{on.controls.map((c) => <Lever key={c.id} s={s} pg={pg} change={on.id} c={c} onSet={(v) => onSet(on.id, c.id, v)} />)}</div>}
    </Fragment>
  );
}
export { Icon, Versus };
