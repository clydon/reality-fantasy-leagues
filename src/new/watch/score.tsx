"use client";

// Scoring from the foot of the watch along (docs/design-round/watch-along-one-spec.md, "The cast and Score it"): everybody still in, in one row that keeps its order all night. A tap on a face is what they just
// did: six things, likeliest first (score-likely.ts), each a tap that scores it at the time the face was tapped. Score it opens the same with nobody chosen. What's typed in the one box there is reads the same way,
// over the keys (score-read.ts, on the phone). What it did is said on its line in the talk, with Undo.

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Plus, Undo2 } from "lucide-react";
import { bodiesFor, namesAlone, readTyped, type Read, type ReadBody, type ReadSource } from "@/lib/game/score-read";
import { likelyFor, type Likely } from "@/lib/game/score-likely";
import { addOrFix, votesSeen, type Landing, type Stage } from "@/lib/game/score-stages";
import type { LiveGames, LiveSeen, ScoreIt } from "../data";
import { Avatar } from "../ui/bars";
import { FitLine } from "../ui/fit-line";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { firstOf, GroupChip, whatOf, whoCan } from "../show/live-view";
import { RING } from "./parts";

/** "+6", "−4", with a real minus. */
const signed = (n: number) => `${n < 0 ? "−" : "+"}${Math.abs(Math.round(n * 10) / 10)}`;

/** What Score it knows tonight, for the row, the card and the box: one reading of it for all three. */
export interface Night {
  sc: ScoreIt;
  stages: Stage[];
  results: LiveSeen[];
  /** How far in they could be by now, 0 to 1: somebody late isn't offered what happened twelve minutes ago. */
  far: number;
}
const sourceOf = ({ sc, stages, results }: Night): ReadSource => {
  const voted = stages.find((s) => s.outcome?.wayOut?.length);
  return { shapes: sc.shapes, labels: sc.labels, cast: sc.cast, groups: sc.groups, stages, vote: voted ? votesSeen(voted, results).length + 1 : 1 };
};
/** What one of them's worth, where that's known. A way out is by its own name. */
const worthOf = (sc: ScoreIt, m: Pick<Likely, "how" | "entry">): number | null => {
  if (!sc.worth) return null;
  const way = m.how.as === "vote" ? (sc.waysOut.find((w) => sc.labels[w] === m.how.way) ?? sc.waysOut[0]) : null;
  return sc.worth[m.how.moment ?? way ?? m.entry] ?? null;
};
const likelyOf = (night: Night, who: string | null): Likely[] =>
  likelyFor(sourceOf(night), who ? { name: who, group: night.sc.cast.find((c) => c.name === who)?.group ?? null } : null, {
    far: night.far,
    results: night.results,
    twice: night.sc.twice,
    leaves: new Set(night.sc.waysOut),
    worth: (m) => worthOf(night.sc, m),
    can: who ? (e) => whoCan(night.sc, e.who, night.results).names.includes(who) : undefined,
  });

/** What each of them has done tonight, in points, by what's been seen; nobody in it hasn't done anything. */
export function tonightOf(sc: ScoreIt, results: LiveSeen[]): Map<string, number> {
  const ids = new Map(Object.entries(sc.events).map(([id, ev]) => [ev, id]));
  const out = new Map<string, number>();
  for (const r of results) {
    const x = r.result;
    if (r.covered || !x || r.verdict === "contradicts") continue;
    const way = x.kind === "elimination" ? (sc.waysOut.find((w) => sc.labels[w]?.toLowerCase() === (x.method ?? "").toLowerCase()) ?? null) : null;
    const id = way ?? ids.get(x.moment) ?? x.moment;
    const worth = (sc.worth?.[id] ?? 0) * (x.kind === "elimination" ? 1 : (x.units ?? 1));
    for (const n of x.group && !x.people.length ? sc.cast.filter((c) => c.group === x.group).map((c) => c.name) : x.people) out.set(n, (out.get(n) ?? 0) + worth);
  }
  return out;
}

/** One of them as a picture that fills its place; their first letter where there's none. */
export function Photo({ sc, name, className }: { sc: ScoreIt; name: string; className: string }) {
  const c = sc.cast.find((x) => x.name === name);
  return c?.photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- the season's own cast photo
    <img src={c.photo} alt="" className={`block flex-none rounded-[2px] bg-secondary object-cover object-top ${className}`} />
  ) : (
    <span aria-hidden className={`grid flex-none place-items-center rounded-[2px] bg-secondary ${className}`}><b className="type-caption text-num">{name[0]}</b></span>
  );
}

/** Everybody still in, always in the one order: yours first. `asking`: a question's faces are up, so these wait in their place and there's one set of faces to tap. */
export function CastRow({ sc, order, tonight, out, asking = false, onPick, onAny }: { sc: ScoreIt; order: string[]; tonight: Map<string, number>; /** Gone tonight. */ out: ReadonlySet<string>; asking?: boolean; onPick: (name: string) => void; onAny: () => void }) {
  return (
    <div data-cast data-toast-floor className="relative z-10 flex flex-none gap-1.5 overflow-x-auto border-t border-border bg-background px-3 pb-1 pt-2.5 [scrollbar-width:none]">
      <button type="button" data-score-it onClick={onAny} className={`nd-press w-[62px] flex-none rounded-[3px] text-center ${RING}`}>
        <span className="grid h-[52px] place-items-center rounded-[2px] bg-secondary"><Plus className="size-7" strokeWidth={2.5} aria-hidden /></span>
        <b className="mt-1.5 block h-4 text-detail font-bold leading-4">Score it</b>
      </button>
      {order.map((name) => {
        const p = tonight.get(name);
        return (
          <button key={name} type="button" data-pick={name} aria-label={`${name}. What did they just do?`} disabled={asking} onClick={() => onPick(name)} className={`nd-press w-[58px] flex-none rounded-[3px] text-center transition-opacity duration-200 disabled:opacity-25 ${RING}`}>
            <span className="relative block">
              <Photo sc={sc} name={name} className={`h-[52px] w-full ${out.has(name) ? "opacity-50 grayscale" : ""}`} />
              {!!p && <b data-tonight={p} className="type-num absolute bottom-0 right-0 bg-background/90 px-1 pb-px pt-0.5 text-num-row">{signed(p)}</b>}
            </span>
            <b className="mt-1.5 block h-4 text-detail font-semibold leading-4"><FitLine sizes={[13, 12, 11]}>{firstOf(sc, name)}</FitLine></b>
          </button>
        );
      })}
    </div>
  );
}

/** What they're likeliest to have just done. `few`: over the keys, three of them and the rest. */
function Moments({ sc, list, few = 6, onScore, onMore }: { sc: ScoreIt; list: Likely[]; few?: number; onScore: (m: Likely) => void; onMore: (() => void) | null }) {
  const cells = list.slice(0, few);
  const h = few < 6 ? "h-12" : onMore ? "h-[62px]" : "min-h-[58px] py-2";
  // (Words that don't fit in two lines go in three, a size down; the whole list's as tall as its words.)
  const words = (card: string) => (!onMore ? "text-body-small" : few === 6 && card.length > 26 ? "line-clamp-3 text-detail" : "line-clamp-2 text-body-small sm:text-row");
  // (An odd one out takes the line it's on.)
  const alone = (i: number) => (i === cells.length - 1 && cells.length % 2 === 1 && !(onMore && few < 6) ? "col-span-2" : "");
  return (
    <div data-moments className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
      {cells.map((m, i) => {
        const w = worthOf(sc, m);
        return (
          <button key={`${m.entry}:${m.card}`} type="button" data-moment={m.entry} data-asks={m.asks || undefined} onClick={() => onScore(m)} className={`nd-press flex ${h} ${alone(i)} items-center justify-between gap-2 bg-secondary px-3 text-left ${m.done ? "text-muted-foreground" : ""} ${RING}`}>
            <b className={`min-w-0 font-bold leading-tight ${words(m.card)}`}>{m.card}</b>
            {m.done ? <Check className="size-4 flex-none" strokeWidth={3} aria-label="Scored already" /> : w !== null && w !== 0 && <span className="type-num flex-none text-num-row text-muted-foreground">{signed(w)}</span>}
          </button>
        );
      })}
      {onMore && (
        <button type="button" data-more onClick={onMore} className={`nd-press flex ${few < 6 ? "h-12" : "col-span-2 h-[52px]"} items-center justify-between bg-secondary px-3 text-left text-row font-semibold leading-tight text-muted-foreground ${RING}`}>
          Something else
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** What's known to have been said already about a stage, where saying it again needs a choice (another, or in its place): watch-along.tsx sends it to the card that asks. */
export type Saved = (m: Likely, bodies: ReadBody[], whose: string[]) => void;

/** Something scored where its part of the night has an answer already. */
export interface Ask { m: Pick<Likely, "entry" | "card" | "how">; bodies: ReadBody[]; whose: string[] }
/** Whether it has one: then it's asked which it is, before anything's saved. */
export const answered = (night: Pick<Night, "sc" | "stages" | "results">, entry: string) => {
  const stage = night.stages.find((s) => s.outcome?.key === entry);
  return stage ? addOrFix(stage, night.results, night.sc.twice ?? []) : null;
};
/** Another of it, or a mistake put right: the one that's there, and the two things this can be. */
function Again({ ask, night, onAsked, onSame, onClose }: { ask: Ask; night: Night; onAsked: (bodies: ReadBody[], how?: Landing) => void; onSame: (id: string) => void; onClose: () => void }) {
  const { sc } = night;
  // (As it was when it was asked: somebody else's landing now doesn't change what a button does.)
  const [af] = useState(() => answered(night, ask.m.entry)!);
  const was = af.latest.result!, group = ask.bodies[0]?.group ?? null;
  const nameOf = (people: string[], g: string | null | undefined) => g ?? (people.length ? people.map((p) => firstOf(sc, p)).join(" and ") : "Nobody");
  const had = nameOf(was.people, was.group), now = nameOf(ask.whose, group);
  const same = was.group ? was.group === group : !group && [...was.people].sort().join() === [...ask.whose].sort().join();
  const at = (b: ReadBody, nth: number): ReadBody => (ask.m.how.as === "vote" ? { ...b, vote: nth } : { ...b, nth });
  const mine = af.latest.mine && af.latest.id ? af.latest.id : null;
  const row = `nd-press flex h-[62px] w-full items-center justify-between gap-3 bg-secondary px-4 text-left text-body font-bold ${RING}`;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={ask.m.card} subtitle={`${had} has it already tonight`}>
      <div data-score-card="ask" data-lead={af.lead ?? undefined} className={`flex gap-px overflow-hidden rounded-[4px] bg-border ${af.lead === "add" ? "flex-col-reverse" : "flex-col"}`}>
        {!same && !af.latest.research && (
          <button type="button" data-read-fix onClick={() => onAsked(ask.bodies.map((b) => ({ ...at(b, af.nth), ...(mine ? { replaces: mine } : {}) })), { note: `Replaced ${had}`, ...(mine ? { restore: mine } : {}) })} className={row}>
            It was {now}, not {had}
          </button>
        )}
        {same && !af.latest.mine && !af.latest.research && af.latest.id && (
          <button type="button" data-read-same onClick={() => onSame(af.latest.id!)} className={row}>
            Yes, {now}
          </button>
        )}
        <button type="button" data-read-add onClick={() => onAsked(ask.bodies.map((b, i) => at(b, af.next + i)), { note: af.tonight })} className={row}>
          {af.another}
          <span className="flex-none text-detail font-normal text-muted-foreground">The {af.tonight}</span>
        </button>
      </div>
    </Sheet>
  );
}

/** A face, tapped: what they just did. Nobody in particular: what happened, then everybody it was. */
export function Card({ night, who, says, ask = null, top = null, onScore, onAsked, onSame, onPage, onElse, onClose }: { night: Night; who: string | null; /** The number on their television then. */ says: string; /** Its stage has an answer tonight: another one, or in its place? */ ask?: Ask | null; /** What's waiting to be scored from a call. */ top?: React.ReactNode; onScore: Saved; /** It's settled which: saved as the other one, or for what was there. */ onAsked: (bodies: ReadBody[], how?: Landing) => void; /** It's what's there already, and theirs too. */ onSame: (id: string) => void; /** Their season's page. */ onPage: (name: string) => void; /** What needs more than a tap: who voted for whom, an order of finish. */ onElse: () => void; onClose: () => void }) {
  const { sc } = night;
  const [all, setAll] = useState(false);
  const [what, setWhat] = useState<Likely | null>(null);
  const [whose, setWhose] = useState<string[]>([]);
  // (The night goes on behind it: what's offered is what was likeliest as it opened, so nothing moves under a thumb.)
  const [list] = useState(() => likelyOf(night, who));
  // (Something just said, "Locked in for Episode 12", would sit over the middle of it.)
  useEffect(() => toast.dismiss(), []);
  const first = who ? firstOf(sc, who) : null;
  const can = what ? whoCan(sc, what.of.who, night.results).names : [];
  // (A way out, a win one person has: one of them; the rest can be several at once.)
  const one = what?.of.type === "one" || what?.of.type === "order" || what?.of.type === "faceOff" || what?.of.type === "save";
  const back = what ? { label: "What happened?", onClick: () => (setWhat(null), setWhose([])) } : who && all ? { label: first!, onClick: () => setAll(false) } : undefined;
  if (ask) return <Again ask={ask} night={night} onAsked={onAsked} onSame={onSame} onClose={onClose} />;
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={
        who ? (
          <span className="flex items-center gap-3">
            <Photo sc={sc} name={who} className="size-[56px]" />
            <span>What did {first} do?<span className="mt-1.5 block font-sans text-detail font-normal not-italic normal-case tracking-normal text-muted-foreground [font-stretch:100%]">At {says}</span></span>
          </span>
        ) : what ? what.card : "What happened?"
      }
      subtitle={what ? (one ? "Tap who it was" : "Tap everybody it was") : undefined}
      back={back}
    >
      <div data-score-card={who ?? "any"}>
        {!who && !what && top}
        {who && !all ? (
          <>
            <Moments sc={sc} list={list} onScore={(m) => onScore(m, m.bodies, [who])} onMore={() => setAll(true)} />
            <button type="button" data-their-page onClick={() => onPage(who)} className={`nd-press mt-1 flex h-12 w-full items-center justify-between rounded-[3px] px-3 text-row font-semibold text-muted-foreground ${RING}`}>
              {who}’s season
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        ) : what ? (
          <>
            <div className="grid grid-cols-5 gap-1.5">
              {can.map((x) => {
                const on = whose.includes(x);
                return (
                  <button key={x} type="button" aria-pressed={on} data-whose={x} onClick={() => setWhose(on ? whose.filter((y) => y !== x) : one ? [x] : [...whose, x])} className={`nd-press relative rounded-[3px] p-1 text-center ${on ? "chosen" : ""} ${RING}`}>
                    <Photo sc={sc} name={x} className="h-[60px] w-full" />
                    {on && <Check className="absolute right-1 top-1 size-5 rounded-[2px] bg-background p-0.5" strokeWidth={3} aria-hidden />}
                    <b className="mt-1 block h-4 text-detail font-semibold leading-4"><FitLine sizes={[13, 12, 11]}>{firstOf(sc, x)}</FitLine></b>
                  </button>
                );
              })}
            </div>
            <div className="sticky bottom-0 bg-card pb-1 pt-3">
              <button type="button" data-score-them disabled={!whose.length} onClick={() => onScore(what, bodiesFor(what.entry, what.how, whose, null, sourceOf(night).vote ?? 1), whose)} className={`nd-press h-14 w-full rounded-[3px] bg-secondary text-body font-bold outline-1 -outline-offset-1 outline-edge disabled:text-muted-foreground disabled:outline-0 ${RING}`}>
                {whose.length > 1 ? `Score ${whose.length} of them` : "Score it"}
              </button>
            </div>
          </>
        ) : (
          <>
            <Moments sc={sc} list={list} few={list.length} onScore={(m) => (who ? onScore(m, m.bodies, [who]) : m.asks ? setWhat(m) : onScore(m, m.bodies, []))} onMore={null} />
            <button type="button" data-score-else onClick={onElse} className={`nd-press mt-1 flex h-12 w-full items-center justify-between rounded-[3px] px-3 text-row font-semibold text-muted-foreground ${RING}`}>
              Votes, places and the rest
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** What's typed in the box says somebody, or what somebody did: it, over the keys. Null where it's only talk, which is nearly always. */
export function typedOf(text: string, night: Night): { alone: string } | { reads: Read[] } | null {
  const t = text.trim();
  if (t.length < 3) return null;
  const src = sourceOf(night);
  const named = namesAlone(t, src);
  if (named && named.people.length === 1 && !named.group) return { alone: named.people[0] };
  if (named) return null;
  // (Something nobody tracks is talk, and so is a moment with nobody's name in it: "what an idol" is a thing people say.)
  const reads = readTyped(t, src).filter((r) => (r.kind === "sure" && (r.people.length > 0 || r.group)) || (r.kind === "pick" && (r.people.length > 0 || r.group)));
  return reads.length ? { reads: reads.slice(0, 1) } : null;
}
/** The row, narrowed to what's typed: one tap scores it, and sending it says it. */
export function Typed({ said, night, onScore, onMore }: { said: NonNullable<ReturnType<typeof typedOf>>; night: Night; onScore: Saved; onMore: (name: string) => void }) {
  const { sc } = night;
  const name = "alone" in said ? said.alone : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- as it was when their name was typed: it doesn't move while the rest is
  const list = useMemo(() => (name ? likelyOf(night, name) : []), [name]);
  const r = "reads" in said ? said.reads[0] : null;
  const people = r && r.kind !== "who" ? r.people : [];
  const group = r && r.kind !== "who" ? r.group : null;
  const whose = group ?? people.map((p) => firstOf(sc, p)).join(", ");
  const choices = r?.kind === "sure" ? [r.choice] : r?.kind === "pick" ? r.choices : [];
  const as = (c: (typeof choices)[number]): Likely => ({ ...likelyFrom(night, c), ...c, card: c.label, done: false, asks: false });
  return (
    <div data-typed={name ?? whose} data-toast-floor className="relative z-10 flex-none border-t border-border bg-background px-3 pb-1 pt-2.5">
      {name ? (
        <span className="grid grid-cols-[62px_1fr] gap-2.5">
          <span className="text-center">
            <Photo sc={sc} name={name} className="h-[74px] w-full" />
            <b className="mt-1 block h-4 text-detail font-bold leading-4"><FitLine sizes={[13, 12, 11]}>{firstOf(sc, name)}</FitLine></b>
          </span>
          <Moments sc={sc} list={list} few={3} onScore={(m) => onScore(m, m.bodies, [name])} onMore={() => onMore(name)} />
        </span>
      ) : (
        <span className="flex flex-col gap-px overflow-hidden rounded-[4px] bg-border">
          {choices.map((c) => {
            const m = as(c), w = worthOf(sc, m);
            return (
              <button key={`${c.entry}:${c.label}`} type="button" data-moment={c.entry} onClick={() => onScore(m, c.bodies, people)} className={`nd-press flex min-h-[62px] w-full items-center gap-3 bg-secondary py-2 pl-2 pr-4 text-left ${RING}`}>
                {group ? <GroupChip name={group} sc={sc} /> : people[0] && <Photo sc={sc} name={people[0]} className="size-[46px]" />}
                <b className="min-w-0 flex-1 text-body font-bold leading-tight">{whose} {c.label[0].toLowerCase()}{c.label.slice(1)}</b>
                <span className="flex-none text-row font-bold">Score it</span>
                {w !== null && w !== 0 && <span className="type-num flex-none text-num">{signed(w)}</span>}
              </button>
            );
          })}
        </span>
      )}
    </div>
  );
}
/** A moment read from what's typed, with the rest of what the card knows of it. */
const likelyFrom = (night: Night, c: { entry: string }): Likely => {
  const all = likelyOf(night, null);
  return all.find((m) => m.entry === c.entry) ?? all[0];
};

/** What somebody scored, in the talk at its own minute: what happened, each game of yours it moved and by how much, and the way back out of it. */
export function Scored({ r, sc, moved, on = null, settles = null, undo, back = "Undo", onTap }: { r: LiveSeen; sc: ScoreIt; moved: { id: string; name: string; plus: number }[]; /** Their clock went on with it, by how much. */ on?: string | null; /** "You guessed Devin." */ settles?: string | null; undo: (() => void) | null; back?: string; onTap?: () => void }) {
  if (r.covered || !r.result)
    return (
      <button type="button" data-chat-result={r.id} data-chat-moment="covered" onClick={onTap} disabled={!onTap} className={`nd-press flex min-h-[56px] w-full items-center gap-2.5 rounded-[4px] bg-card py-2 pl-2 pr-3 text-left ${RING}`}>
        <span aria-hidden className="held-hatch size-10 flex-none rounded-[2px]" />
        <b className="min-w-0 flex-1 text-row font-semibold text-muted-foreground">A result · covered</b>
        {onTap && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
      </button>
    );
  const w = whatOf(r.result, sc), group = r.result.group ?? null;
  const line = group && !/ /.test(w.who.replace(group, "").trim()) ? `${w.who} ${w.what}`.trim() : w.who;
  const theirs = r.mine ? r.by.slice(1) : r.by;
  const say = (
    <>
      {group ? <GroupChip name={group} sc={sc} /> : r.result.people[0] && <Photo sc={sc} name={r.result.people[0]} className="size-10" />}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-bold leading-tight">{line}</b>
        {moved.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-detail leading-tight text-muted-foreground">
            {moved.slice(0, 4).map((d) => <span key={d.id} data-moment-moved={d.id} className="whitespace-nowrap">{d.name} <b className="type-num text-num-row text-foreground">{signed(d.plus)}</b></span>)}
            {moved.length > 4 && <span data-moment-more>and {moved.length - 4} more</span>}
          </span>
        )}
        {on && <span data-clock-on className="mt-1 block text-detail font-bold leading-tight">Clock moved on {on}</span>}
        {settles && <span data-settled className="mt-1 block text-detail leading-tight text-muted-foreground">{settles}</span>}
      </span>
      {!r.research && theirs.length > 0 && <span className="flex flex-none -space-x-1.5">{theirs.slice(0, 2).map((id) => <Avatar key={id} id={id} name="" size={20} />)}</span>}
    </>
  );
  return (
    <span data-chat-result={r.id} data-chat-moment data-scored className={`flex min-h-[56px] items-center gap-2.5 rounded-[4px] bg-card py-2 pl-2 pr-1.5 ${undo ? "wl-land" : ""}`}>
      {onTap ? <button type="button" onClick={onTap} className={`nd-press flex min-w-0 flex-1 items-center gap-2.5 rounded-[3px] text-left ${RING}`}>{say}</button> : say}
      {undo && (
        <button type="button" data-undo onClick={undo} className={`nd-press flex h-11 flex-none items-center gap-1.5 rounded-[3px] bg-secondary px-3 text-row font-bold ${RING}`}>
          <Undo2 className="size-4" strokeWidth={2.5} aria-hidden />
          {back}
        </button>
      )}
    </span>
  );
}

/** What a friend says happened, in the talk at your own minute: their word, and yours with one tap. Nothing of yours is settled by it till then. */
export function Told({ r, sc, onToo }: { r: LiveSeen; sc: ScoreIt; onToo: () => void }) {
  if (!r.told) return null;
  const w = whatOf(r.told, sc), group = r.told.group ?? null, who = r.names.filter(Boolean);
  return (
    <span data-chat-result={r.id} data-told className="flex min-h-[52px] items-center gap-2.5 rounded-[4px] bg-card py-1.5 pl-2 pr-1.5">
      {group ? <GroupChip name={group} sc={sc} /> : r.told.people[0] && <Photo sc={sc} name={r.told.people[0]} className="size-9" />}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold leading-tight">{group && !/ /.test(w.who.replace(group, "").trim()) ? `${w.who} ${w.what}`.trim() : w.who}</b>
        <span className="mt-0.5 flex items-center gap-1.5 text-detail text-muted-foreground">
          <span className="flex flex-none -space-x-1">{r.by.slice(0, 3).map((id, i) => <Avatar key={id} id={id} name={r.names[i] ?? ""} size={16} />)}</span>
          {who.length > 2 ? `${who[0]} and ${who.length - 1} more say` : who.length === 2 ? `${who[0]} and ${who[1]} say` : `${who[0] ?? "A friend"} says`}
        </span>
      </span>
      <button type="button" data-too onClick={onToo} className={`nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-row font-bold ${RING}`}>Me too</button>
    </span>
  );
}

/** Who's yours in your games, as they have them. */
export const yoursFirst = (games: LiveGames["games"]): string[] =>
  games.flatMap((g) => {
    const x = g.picture, me = g.rows.find((r) => r.you)?.playerId;
    if (x?.kind === "lineup") return x.players.find((p) => p.playerId === me)?.faces.map((f) => f.name) ?? [];
    if (x?.kind === "team") return x.players.find((p) => p.playerId === me)?.team.filter((t) => t.outEp === null).map((f) => f.name) ?? [];
    return x?.kind === "picks" ? x.picks.filter((p) => p.playerId === me).flatMap((p) => [p.castaway, p.second ?? null].filter((c): c is string => !!c)) : [];
  });
/** The cast's order for a night, steady from start to end: yours first, then the show's. */
export function orderOf(sc: ScoreIt, yours: Iterable<string>): string[] {
  const all = sc.cast.map((c) => c.name);
  const mine = [...new Set(yours)].filter((n) => all.includes(n));
  return [...mine, ...all.filter((n) => !mine.includes(n))];
}
