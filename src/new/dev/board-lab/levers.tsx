"use client";

// What changes a part of a game (docs/design-round/game-board-shape.md). The catalogue says what can be set and to what (start-gallery's changes and their controls); this
// draws it, six ways and no more, chosen by the kind of value, whatever the game:
//   a count     that many of the thing, and minus and plus           a choice    each way as a picture, side by side
//   an amount   the numbers themselves                               on or off   a switch
//   when        a place on the season's line                         what it's worth  its own page (Scoring)
// Nothing here is written for one game. No name is longer than three words, and nothing explains itself.
import { Fragment, type ReactNode } from "react";
import { ArrowRight, Check, Lock, Minus, Plus, Tv, EyeOff } from "lucide-react";
import * as C from "@/lib/game/start-gallery/index.js";
import type { PageFacts } from "@/lib/game/start-gallery/index.js";
import { Line, Owned, Versus, winOf, type Season, type Spec } from "./board";
import { Heart, Icon, Num, Over, Pick, Tick, You } from "./kit";

/* eslint-disable @typescript-eslint/no-explicit-any -- the catalogue is read loosely here */

/** Every choice there is, in three words at most, by change, control and value. */
const SAY: Record<string, [string, Record<string, string>?]> = {
  "teams.of": ["Teams"], "teams.made": ["Made by", { draw: "Drawn", choose: "You choose" }], "teams.score": ["Their points", { mean: "Average", sum: "Added up" }], "teams.unplaced": ["Nobody’s team", { smallest: "Smallest team", none: "Plays alone" }], "teams.names": ["Names"],
  "share.people": ["On one team"], "bot.n": ["Bots"], "bot.level": ["How good", { easy: "Easy", normal: "Normal", sharp: "Sharp" }], "handicap.points": ["Each episode"], "handicap.newTo": ["New to", { couch: "This couch", show: "This show" }],
  "matchups.playoffs": ["Finale", { 0: "None", 2: "Top 2", 4: "Top 4" }], "matchups.odd": ["Odd one out", { median: "Middle score", bye: "Week off" }], "matchups.quiet": ["Nobody scores", { skip: "Doesn’t count", tie: "All tie" }], "weeks.ties": ["A tie", { all: "All win it", split: "Shared", none: "Nobody" }],
  "knockouts.at": ["When", { every: "Every few", episode: "One episode", phase: "New stage" }], "knockouts.every": ["Every"], "knockouts.out": ["How many go", { half: "Half" }], "knockouts.tie": ["A tie", { keep: "Both stay", all: "Both go" }], "knockouts.quiet": ["Quiet night", { cut: "Cut anyway", skip: "Skip it" }], "knockouts.oneLeft": ["One left", { ends: "It ends", plays: "Plays on" }],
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
  "joined.joined": ["Who", { replacement: "New ones", pickup: "Any pickup", swap: "Swaps", draft: "Drafted" }], "joined.per": ["Counted by", { team: "Your team", slot: "Each place" }], "joined.then": ["After that", { repeat: "The same", ratio: "Halves" }], "bounty.points": ["Vote theirs out"], "stats.preset": ["Points", { standard: "Standard", half: "Half PPR", ppr: "PPR", own: "Your own" }],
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

const Frame = ({ children, tall = false }: { children: ReactNode; tall?: boolean }) => <div className={`border-t border-border first:border-t-0 ${tall ? "px-3.5 pb-3.5 pt-3" : "flex min-h-[66px] items-center gap-3 px-3.5"}`}>{children}</div>;
const Label = ({ children, fixed = false }: { children: ReactNode; fixed?: boolean }) => <b className={`flex min-w-0 flex-1 items-center gap-1.5 text-row font-bold ${fixed ? "text-muted-foreground" : ""}`}>{children}</b>;
const Step = ({ dir, off, onClick }: { dir: 1 | -1; off: boolean; onClick: () => void }) => (
  <button type="button" disabled={off} onClick={onClick} aria-label={dir > 0 ? "More" : "Fewer"} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-foreground/[.1] disabled:opacity-30">
    {dir > 0 ? <Plus className="size-5" strokeWidth={2.75} /> : <Minus className="size-5" strokeWidth={2.75} />}
  </button>
);
const LIT = "bg-[color-mix(in_oklab,var(--color-foreground)_16%,var(--color-card))] shadow-[inset_0_2px_0_#fff]";

/** One thing that can be set, drawn by the kind of thing it is. */
export function Lever({ change, c, onSet, fixed = false }: { change: string; c: C.Control; onSet: (v: unknown) => void; fixed?: boolean }) {
  const key = `${change}.${c.id}`;
  const name = sayOf(change, c);
  const v = c.value ?? c.def;
  if (c.kind === "stepper") {
    const [lo, hi] = [Math.max(c.range?.[0] ?? 0, c.limit?.min ?? -Infinity), Math.min(c.range?.[1] ?? 99, c.limit?.max ?? Infinity)];
    const n = Number(v);
    const hearts = /lives$/.test(c.id);
    return (
      <Frame>
        <Label fixed={fixed}>{name}</Label>
        {hearts && <span className="flex gap-0.5">{Array.from({ length: hi }, (_, i) => <Heart key={i} size={20} on={i < n} />)}</span>}
        {fixed ? <Num size={30}>{n}</Num> : (
          <span className="flex items-center gap-1">
            <Step dir={-1} off={n <= lo} onClick={() => onSet(n - 1)} />
            <Num size={34} className="w-[46px] text-center">{n}</Num>
            <Step dir={1} off={n >= hi} onClick={() => onSet(n + 1)} />
          </span>
        )}
      </Frame>
    );
  }
  if (c.kind === "switch")
    return (
      <Frame>
        <Label fixed={fixed}>{name}</Label>
        <Toggle on={!!v} onClick={() => onSet(!v)} />
      </Frame>
    );
  if (c.kind === "text")
    return (
      <Frame>
        <Label fixed={fixed}>{name}</Label>
        <span className="text-row font-semibold text-muted-foreground">{String(v ?? "")}</span>
      </Frame>
    );
  const options = (c.options ?? []) as [unknown, string][];
  if (fixed) {
    const o = options.find(([x]) => x === v);
    return (
      <Frame>
        <Label fixed>{name || titleOf("out")}</Label>
        <b className="text-row font-bold">{o ? optionOf(change, c.id, v, o[1]) : String(v ?? "")}</b>
      </Frame>
    );
  }
  if (options.length === 2 && options.every(([o]) => typeof o === "boolean"))
    return (
      <Frame>
        <Label fixed={fixed}>{name}</Label>
        <Toggle on={!!v} onClick={() => onSet(!v)} />
      </Frame>
    );
  // An amount: the numbers. A choice: each way drawn, where it can be.
  const amounts = c.kind === "chips" || options.every(([o]) => typeof o === "number");
  const shown = options.filter(([o]) => key !== "pool.where" || o === "stillIn" || o === "props");
  if (!shown.length) return null;
  return (
    <Frame tall>
      {name && <Label>{name}</Label>}
      <div className={`${name ? "mt-2.5" : "mt-0.5"} grid gap-1.5`} style={{ gridTemplateColumns: `repeat(${shown.length > 4 ? 3 : shown.length}, minmax(0, 1fr))` }}>
        {shown.map(([o, own]) => {
          const on = o === v;
          const art = DRAWN[`${key}.${String(o)}`]?.();
          const said = optionOf(change, c.id, o, own);
          return (
            <button key={String(o)} type="button" aria-pressed={on} onClick={() => onSet(o)} className={`nd-press flex min-w-0 flex-col items-center justify-center rounded-[3px] px-1 text-center ${art ? "min-h-[86px] gap-1.5 py-2" : "min-h-[52px] py-1.5"} ${on ? LIT : "bg-foreground/[.06]"}`}>
              {art}
              {amounts && /^[×x$+\d.,½]+$/.test(said) ? <Num size={26}>{said}</Num> : <b className="text-balance text-body-small font-bold leading-tight">{said}</b>}
            </button>
          );
        })}
      </div>
    </Frame>
  );
}
export const Toggle = ({ on, onClick }: { on: boolean; onClick?: () => void }) => (
  <button type="button" role="switch" aria-checked={on} onClick={onClick} className={`flex h-[30px] w-[52px] flex-none items-center rounded-full p-[3px] transition-colors ${on ? "justify-end bg-good" : "bg-foreground/25"}`}>
    <span className="grid size-6 place-items-center rounded-full bg-white text-good-foreground">{on && <Check className="size-3.5" strokeWidth={3.5} />}</span>
  </button>
);

/** Which of the catalogue's changes a part of the block opens, in the order they're wanted. */
const OPENS: Record<string, { title: string; changes: string[]; row?: string }> = {
  team: { title: "Your team", changes: ["size", "spread", "slots", "keepers", "pool"] },
  pick: { title: "Your pick", changes: ["pickmeans", "repeat", "second", "pool"] },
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
  odds: { title: "Both right", changes: ["parlay", "ticket"] },
  points: { title: "Points", changes: ["what", "captain", "times", "only"] },
  stages: { title: "The stages", changes: ["redraft", "shakeup"] },
};
export const titleOf = (id: string) => OPENS[id]?.title ?? ({ due: "When it’s due", season: "How long" } as Record<string, string>)[id] ?? "";

/** The controls a part opens, for this game as it stands: only what this game has. */
export function leversOf(id: string, s: Spec, pg: PageFacts): { change: string; c: C.Control }[] {
  const o = OPENS[id];
  if (!o) return [];
  const states = C.ROWS.flatMap((r) => C.changeStates(s, r.id, pg));
  const seen = new Set<string>();
  return o.changes.flatMap((ch) => {
    const st = states.find((x) => x.id === ch);
    if (!st?.on && !(ch === "size" || ch === "draft" || ch === "what")) return [];
    if (ch === "waivers" && !pg.sport) return [];
    return (st?.controls ?? []).filter((c) => (id === "own" ? c.id === "own" : id === "way" ? c.id !== "own" : id === "cap" ? c.id !== "own" && c.id !== "order" && (ch !== "draft" || s.get.order === "auction") && (ch !== "cap" || s.get.order !== "auction") : id === "buyback" ? /buyback|cost/.test(c.id) : id === "lives" ? !/buyback|cost/.test(c.id) : true) && c.kind !== ("moments" as string) && !seen.has(`${ch}.${c.id}`) && seen.add(`${ch}.${c.id}`)).map((c) => ({ change: ch, c }));
  });
}

export function Levers({ id, s, pg, se, art, fixed, onSet, onChange, onSpec }: { id: string; s: Spec; pg: PageFacts; se: Season; art: ReactNode; fixed: (key: string) => boolean; onSet: (change: string, control: string, v: unknown) => void; onChange: (change: string) => void; onSpec: (f: (s: Spec) => Spec) => void }) {
  const list = id === "out" && !pg.sport ? [] : leversOf(id, s, pg);
  const open = list.filter((x) => !fixed(`${x.change}.${x.c.id}`));
  const shut = list.filter((x) => fixed(`${x.change}.${x.c.id}`));
  return (
    <Over title={titleOf(id)} h="auto" done>
      <div className="max-h-[70dvh]">
        {["team", "pick", "asks", "season", "stages"].includes(id) && <div className="mb-2 overflow-hidden rounded-[4px] bg-background/45">{art}</div>}
        {id === "win" && <Ways s={s} pg={pg} onChange={onChange} onSet={onSet} />}
        {id === "out" && !pg.sport && <Outs s={s} pg={pg} onSpec={onSpec} onSet={onSet} />}
        {id === "due" && (
          <div className="grid grid-cols-2 gap-1.5">
            {[["When you watch", true], ["When it airs", false]].map(([t, on]) => (
              <span key={String(t)} className={`flex flex-col items-center gap-2 rounded-[4px] px-2 pb-3 pt-4 text-center ${on ? LIT : "bg-foreground/[.06]"}`}>
                <span className="flex h-12 items-center gap-2">{on ? <><You who="sam" size={34} /><Tv className="size-9" strokeWidth={1.75} /></> : <Num size={34}>8 PM</Num>}</span>
                <b className="text-row font-bold">{t}</b>
              </span>
            ))}
          </div>
        )}
        {id === "season" && (
          <div className="grid grid-cols-3 gap-1.5">
            {([["One night", 8, 8], ["To the merge", 1, 7], ["To the finale", 1, 13]] as const).map(([t, a, b]) => (
              <span key={t} className={`flex flex-col gap-2 rounded-[4px] px-2 pb-3 pt-2 text-center ${b === 13 ? LIT : "bg-foreground/[.06]"}`}>
                <Line se={{ ...se, next: 0 }} from={a} to={b} h={46} />
                <b className="text-body-small font-bold">{t}</b>
              </span>
            ))}
          </div>
        )}
        {open.length > 0 && <div className="overflow-hidden rounded-[4px] bg-card">{open.map((x) => <Lever key={`${x.change}.${x.c.id}`} change={x.change} c={x.c} onSet={(v) => onSet(x.change, x.c.id, v)} />)}</div>}
        {shut.length > 0 && <div className="mt-2 overflow-hidden rounded-[4px] bg-background/45"><b className="type-label block px-3.5 pt-3 text-muted-foreground">Already set</b>{shut.map((x) => <Lever key={`${x.change}.${x.c.id}`} change={x.change} c={x.c} fixed onSet={() => {}} />)}</div>}
      </div>
    </Over>
  );
}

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
      {own && <div className="mt-2 overflow-hidden rounded-[4px] bg-card"><Lever change="replacements" c={own} onSet={(v) => onSet("replacements", "own", v)} /></div>}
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
        {ways.map((c) => {
          const w = winOf(c.on ? s : C.applyChange(s, c.id, pg));
          return (
            <button key={c.id} type="button" aria-pressed={c.on} onClick={() => onChange(c.id)} className={`nd-press flex min-w-0 flex-col items-center gap-2 rounded-[4px] px-2 pb-2.5 pt-3 ${c.on ? LIT : "bg-foreground/[.06]"}`}>
              <span className="flex h-[52px] w-full items-center justify-center">{w.art}</span>
              <b className="text-center text-body-small font-bold leading-tight">{w.name}</b>
            </button>
          );
        })}
      </div>
      {on && on.controls.length > 0 && <div className="mt-2 overflow-hidden rounded-[4px] bg-card">{on.controls.filter((c) => !c.more).map((c) => <Lever key={c.id} change={on.id} c={c} onSet={(v) => onSet(on.id, c.id, v)} />)}</div>}
    </Fragment>
  );
}
export { Icon, Versus };
