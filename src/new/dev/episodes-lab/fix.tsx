"use client";

// The Episodes lab's opened moment and its fixes (docs/design-round/episodes-round2.md; the rules are round 1's, episodes-shape.md): who and
// what as a plate, who says so, what it was worth, then Wrong person, It was something else, Someone else too, It didn't happen, and a
// second opinion. Every fix shows who it moves before it's sent (the lab's what-if: the real scoring on a copy). LAB ONLY: nothing is sent
// (store.tsx). Development only.
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarRange, Check, ChevronRight, ExternalLink, Gavel, Plus, Search, Tag as TagIcon, Trash2, UserRound, UsersRound } from "lucide-react";
import { m, useReducedMotion } from "@/components/motion";
import { bodiesFor, readTyped, type Read, type ReadBody, type ReadChoice } from "@/lib/game/score-read";
import { stagesOf } from "@/lib/game/score-stages";
import { api } from "./client";
import type { ScoreIt } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { useMe } from "../../session";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { EASE } from "../../show/tonight/motion";
import { changesOf, eventOf, listed, nightOf, nth, partName, partsOf, signed, unitsOf, whoOf, worthOf, type Call, type Change, type Fact, type LabGame, type Moment, type SeasonRecord, type Unit } from "./moments";
import type { WhatIf } from "./read";
import { Pic, Plate, StateTag, UnitPic, movedWords } from "./pieces";
import { applyFixes, newsOf, useFixes, type Asked, type Fixing } from "./store";

// ---------- what a fix does ----------

interface Fix {
  verb: "person" | "moment" | "another" | "remove" | "add";
  out: Change[];
  in: Change[];
  from: Unit[];
  to: Unit[];
  label: string;
  toLabel?: string;
  /** What the row says while it's checked: "It was Devin". */
  says: string;
  /** What it really was is already in the record for them (a Shot in the Dark also written down as an idol): only the wrong one goes. */
  stays?: boolean;
  /** It only takes something off (says is then who). */
  struck?: boolean;
  /** Another of their moments that only makes sense with the one coming off ("... an idol that cancelled votes"): offered, never taken. */
  linked?: { names: string[]; label: string; with: () => Fix };
  /** Others with the same pair of moments that night, offered once and never added by themselves; and the fix with them in it. */
  twins?: { units: Unit[]; with: () => Fix };
}

/** Whose place it changes: yours in words, the rest as how many. */
function placeWords(w: WhatIf): string {
  if (!w.places.length) return "No places change";
  const you = w.places.filter((p) => p.you);
  const rest = w.places.length - you.length;
  const by = new Map<string, string[]>();
  for (const p of you) by.set(`${nth(p.from)} to ${nth(p.to)}`, [...(by.get(`${nth(p.from)} to ${nth(p.to)}`) ?? []), p.game]);
  return [...[...by].map(([k, games]) => `You go ${k} in ${listed(games)}`), ...(rest ? [you.length ? `${rest} more ${rest === 1 ? "place changes" : "places change"}` : `${rest} ${rest === 1 ? "place changes" : "places change"}, not yours`] : [])].join(". ");
}

/** Who a change moves, a line a game, you first; "No points change" when nobody. */
function Moves({ w, head, none = "Nobody’s points change", places }: { w: WhatIf | undefined; head: string; none?: string; places?: boolean }) {
  // Everyone it moves, you first: one column each, the same in every game.
  const who = [...new Map((w?.games ?? []).flatMap((g) => g.players).map((p) => [p.name, p])).values()].sort((a, b) => Number(b.you) - Number(a.you));
  return (
    <div data-moves>
      <h4 className="type-label pb-1.5 text-muted-foreground">{head}</h4>
      {!w ? (
        <div aria-busy className="h-[60px] rounded-[3px] bg-secondary/60" />
      ) : !w.games.length ? (
        <p className="type-row font-normal text-muted-foreground">{none}</p>
      ) : (
        <table className="w-full table-fixed border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="w-[84px] p-0" />
              {who.map((p) => (
                <th key={p.name} className={`truncate p-0 pb-1 text-right text-detail ${p.you ? "font-extrabold" : "font-semibold text-muted-foreground"}`}>
                  {p.you ? "You" : p.name.replace(/^ZT\s+/, "").split(" ")[0]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {w.games.map((g) => (
              <tr key={g.id}>
                <th scope="row" className="type-small h-10 border-t border-border p-0 text-left font-normal leading-tight text-muted-foreground">{g.name}</th>
                {who.map((p) => {
                  const d = g.players.find((x) => x.name === p.name)?.delta;
                  return (
                    <td key={p.name} className="type-num border-t border-border p-0 text-right text-body">
                      {d ? signed(d) : <i aria-label="no change" className="mr-1 inline-block size-[3px] rounded-full bg-muted-foreground/60 align-middle" />}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {places && w && w.games.length > 0 && (
        <p data-places className="type-row mt-2.5">
          {placeWords(w)}
        </p>
      )}
    </div>
  );
}
const useWhatIf = (ctx: Ctx, ep: number, out: Change[], add: Change[], on = true) =>
  useQuery({ queryKey: ["episodes-lab-what-if", ctx.seasonId, ctx.couchId, ep, out, add], queryFn: () => api.whatIf(ctx.seasonId, ctx.couchId, { ep, out, in: add, without: ctx.without }), enabled: on && (out.length > 0 || add.length > 0), staleTime: Infinity });

export interface Ctx {
  seasonId: string;
  couchId: string | null;
  show: ShowData;
  record: SeasonRecord;
  facts: Fact[];
  sc: ScoreIt;
  game: LabGame | undefined;
  /** What the season calls someone, the same on every screen ("Kilby"). */
  call: Call;
  /** Results the case shows as not in yet, so a fix is priced from there. */
  without?: Change[];
  /** The other tab's door: someone's season in Castaways, a stat's (every-stat.md), or an episode here. */
  go: (to: { tab: "cast"; name: string } | { tab: "stat"; id: string; name?: string } | { tab: "episodes"; ep: number }) => void;
  /** What Castaways calls the stat a result is counted in, when it has one. */
  statName?: (type: string) => string | undefined;
}

/** A row's faces, up to three (a tribe as its field). */
function Faces({ units, ctx, size = 44, on = "var(--card)" }: { units: Unit[]; ctx: Ctx; size?: number; on?: string }) {
  return (
    <span className="flex flex-none" aria-hidden>
      {units.slice(0, 3).map((u, i) => (
        <span key={u.name} className="rounded-[2px]" style={i ? { marginLeft: u.group ? 4 : -size * 0.3, boxShadow: u.group ? undefined : `0 0 0 2px ${on}` } : undefined}>
          <UnitPic u={u} ctx={ctx} size={size} />
        </span>
      ))}
    </span>
  );
}

/** The outcome, the round's one moment: the old face, an arrow, the new face, and the players it moves. */
function Outcome({ ctx, ep, fix, onSend, onTwins }: { ctx: Ctx; ep: number; fix: Fix; onSend: (w: WhatIf | undefined) => void; onTwins: (f: Fix) => void }) {
  const { call } = ctx;
  const calm = useReducedMotion();
  const w = useWhatIf(ctx, ep, fix.out, fix.in);
  // Each person's night in your game, before and after: the number the page will roll.
  const turns = useMemo(() => {
    const after = applyFixes(ctx.record, [{ id: 0, ep, out: fix.out, in: fix.in }]).games[0];
    if (!ctx.game || !after) return [];
    const who = [...new Set([...fix.out, ...fix.in].map((c) => c.name))];
    return who.length > 4 ? [] : who.map((name) => ({ name, was: nightOf(ctx.game, ep, name), now: nightOf(after, ep, name) })).filter((t) => t.was !== t.now);
  }, [ctx.record, ctx.game, ep, fix]);
  const rise = calm ? {} : { initial: { x: 18, opacity: 0.4 }, animate: { x: 0, opacity: 1 }, transition: { duration: 0.28, ease: EASE } };
  const face = (us: Unit[], o: { gone?: boolean; quiet?: boolean; label?: string; strike?: boolean }) => (
    <span className={`flex min-w-0 flex-col items-center gap-1.5 text-center ${o.gone || o.quiet ? "opacity-55" : ""}`}>
      <span className="flex gap-1">{us.slice(0, 3).map((u) => <UnitPic key={u.name} u={u} ctx={ctx} size={84} />)}</span>
      <b className={`type-row max-w-[150px] ${o.gone && !o.strike ? "text-muted-foreground line-through decoration-1" : ""}`}>{whoOf(us, call)}</b>
      {o.label && <small className={`type-small max-w-[150px] ${o.strike ? "text-muted-foreground line-through" : "text-foreground"}`}>{o.label}</small>}
    </span>
  );
  return (
    <div data-outcome={fix.verb} className="flex flex-col gap-4 pt-1">
      <div className="flex items-start justify-center gap-4 py-2">
        {fix.verb === "remove" ? (
          face(fix.from, { label: fix.label, strike: true })
        ) : fix.verb === "add" ? (
          <m.span {...rise}>{face(fix.to, {})}</m.span>
        ) : fix.verb === "another" ? (
          <>
            {face(fix.from, { quiet: true })}
            <Plus className="mt-6 size-6 flex-none text-muted-foreground" aria-label="and" />
            <m.span {...rise}>{face(fix.to, {})}</m.span>
          </>
        ) : fix.verb === "moment" ? (
          face(fix.from, { label: undefined })
        ) : (
          <>
            {face(fix.from, { gone: true })}
            <ArrowRight className="mt-6 size-6 flex-none text-muted-foreground" aria-label="becomes" />
            <m.span {...rise}>{face(fix.to, {})}</m.span>
          </>
        )}
      </div>
      {turns.length > 0 && (
        <p data-turns className="-mt-1 flex flex-wrap justify-center gap-x-5 gap-y-1">
          {turns.map((t) => (
            <span key={t.name} className="flex items-baseline gap-1.5">
              <span className="type-small text-muted-foreground">{call(t.name)}{turns.length < 2 && ` in ${ctx.game!.name}`}</span>
              <span className="type-num text-num text-muted-foreground line-through decoration-1">{signed(t.was)}</span>
              <span className="type-num text-num-lead">{signed(t.now)}</span>
            </span>
          ))}
        </p>
      )}
      {fix.verb === "moment" && (
        <p className="-mt-3 flex flex-col items-center gap-1 text-center type-row">
          <span className="text-muted-foreground line-through decoration-1">{fix.label}</span>
          <span>
            {fix.toLabel}
            {fix.stays && <span className="font-normal text-muted-foreground"> · stays</span>}
          </span>
        </p>
      )}
      {fix.twins && (
        <button type="button" data-twins onClick={() => onTwins(fix.twins!.with())} className="nd-press flex min-h-[60px] items-center gap-3 rounded-[4px] bg-secondary px-2 text-left">
          <Faces units={fix.twins.units} ctx={ctx} size={44} on="var(--secondary)" />
          <span className="min-w-0 flex-1">
            <b className="type-row block">{whoOf(fix.twins.units, call)} too?</b>
            <small className="type-small block text-muted-foreground">Down for both that night as well</small>
          </span>
          <span className="type-row mr-2 flex items-center gap-1.5 font-bold">
            <Plus className="size-[18px]" aria-hidden />
            Add
          </span>
        </button>
      )}
      {!fix.twins && fix.linked && (
        <button type="button" data-linked onClick={() => onTwins(fix.linked!.with())} className="nd-press flex min-h-[60px] items-center gap-3 rounded-[4px] bg-secondary pl-3.5 pr-2 text-left">
          <span className="min-w-0 flex-1">
            <b className="type-row block">Take this off {listed(fix.linked.names.map(call))} too?</b>
            <small className="type-small block text-muted-foreground">{fix.linked.label}</small>
          </span>
          <span className="type-row mr-2 flex items-center gap-1.5 font-bold">
            <Plus className="size-[18px]" aria-hidden />
            Add
          </span>
        </button>
      )}
      <Moves w={w.data} head="If it checks out" none={`Nobody had ${listed([...new Set([...fix.out, ...fix.in].map((c) => call(c.name)))], 2)} in, so no game changes`} places />
      <Btn wide tone="must" data-send-fix onClick={() => onSend(w.data)}>
        Send it to be checked
      </Btn>
    </div>
  );
}

// ---------- picking ----------

/** Tribes first, then everyone in it that night, four across: one tap goes on. */
function PickWho({ ctx, groups, except, onPick }: { ctx: Ctx; groups: boolean; except: string[]; onPick: (u: Unit) => void }) {
  const { sc, call } = ctx;
  const no = new Set(except);
  return (
    <div data-pick-who className="flex flex-col gap-4">
      {groups && sc.groups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sc.groups.filter((g) => !no.has(g.name)).map((g) => {
            const u = { name: g.name, group: true, people: sc.cast.filter((c) => c.group === g.name).map((c) => c.name) };
            return (
              <button key={g.name} type="button" data-who={g.name} onClick={() => onPick(u)} className="nd-press flex min-h-14 items-center gap-2.5 rounded-[3px] bg-secondary py-1.5 pl-1.5 pr-4 text-left">
                <UnitPic u={u} ctx={ctx} size={44} />
                <b className="type-row">All of {g.name}</b>
              </button>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-4 gap-x-2 gap-y-3">
        {sc.cast.filter((c) => !no.has(c.name)).map((c) => (
          <button key={c.name} type="button" data-who={c.name} onClick={() => onPick({ name: c.name, group: false, people: [c.name] })} className="nd-press flex min-w-0 flex-col items-center gap-1">
            <Pic name={c.name} ctx={ctx} size={80} />
            <span className="w-full truncate text-center text-detail font-semibold">{call(c.name)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Every moment the show has, by its part: what it really was. `also`: their other moments that night, first, since one thing written down
 *  twice is the usual mistake. */
function PickMoment({ sc, except, also = [], onPick, onNone }: { sc: ScoreIt; except: string; onNone?: () => void; also?: { type: string; label: string }[]; onPick: (type: string, label: string) => void }) {
  const stages = stagesOf(sc);
  const row = (moment: string) => {
    const type = sc.events[moment] ?? moment;
    return { type, label: eventOf(sc, type).label };
  };
  const theirs = new Set(also.map((r) => r.type));
  const parts = [
    { name: "Also down for them that night", rows: also },
    ...stages.map((s) => ({ name: partName(s.segName), rows: (sc.shapes.segments.find((g) => g.id === s.id)?.entries ?? []).flatMap((e) => e.moments.map(row)) })),
    { name: "Along the way", rows: sc.shapes.anyTime.flatMap((e) => e.moments.map(row)) },
  ];
  return (
    <div data-pick-moment className="flex flex-col gap-4">
      {parts.map((p) => {
        const rows = p.rows.filter((r, i) => r.type !== except && (p.rows === also || !theirs.has(r.type)) && p.rows.findIndex((x) => x.label === r.label) === i);
        return rows.length ? (
          <section key={p.name}>
            <h4 className="type-label pb-1 text-muted-foreground">{p.name}</h4>
            {rows.map((r, i) => (
              <button key={r.type} type="button" data-moment-to={r.type} onClick={() => onPick(r.type, r.label)} className={`nd-press type-row flex min-h-12 w-full items-center text-left ${i ? "border-t border-border" : ""}`}>
                {r.label}
              </button>
            ))}
          </section>
        ) : null;
      })}
      {onNone && (
        <button type="button" data-none onClick={onNone} className="nd-press type-row flex min-h-12 w-full items-center border-t border-border text-left text-muted-foreground">
          It isn’t here
        </button>
      )}
    </div>
  );
}

/** Which of several it's about (Toka or Dina, Devin or Jelly); `all`: or the whole of it. */
function PickUnit({ units, ctx, all, onPick }: { units: Unit[]; ctx: Ctx; all?: boolean; onPick: (us: Unit[]) => void }) {
  return (
    <div data-pick-unit className="flex flex-col">
      {all && (
        <button type="button" data-unit="all" onClick={() => onPick(units)} className="nd-press type-row flex min-h-[72px] items-center gap-3 text-left">
          <Faces units={units} ctx={ctx} size={56} />
          <b>{units.length === 2 ? "Both" : "All of them"}</b>
        </button>
      )}
      {units.map((u, i) => (
        <button key={u.name} type="button" data-unit={u.name} onClick={() => onPick([u])} className={`nd-press type-row flex min-h-[72px] items-center gap-3 text-left ${i || all ? "border-t border-border" : ""}`}>
          <UnitPic u={u} ctx={ctx} size={56} />
          <b>{u.group ? u.name : ctx.call(u.name)}</b>
        </button>
      ))}
    </div>
  );
}

// ---------- the opened moment ----------

type Step = { k: "main" } | { k: "unit"; verb: "person" | "remove" | "moment" } | { k: "who"; out: Unit[]; verb: "person" | "another" } | { k: "what"; units: Unit[] } | { k: "outcome"; fix: Fix; from: Step } | { k: "ask" };

export function MomentSheet({ ctx, moment: mo, who, onClose, onBack }: { ctx: Ctx; moment: Moment; /** Opened from one person's night: it's about them, so nothing asks which one. */ who?: string | null; onClose: () => void; /** Back to the night it was opened from. */ onBack?: () => void }) {
  const { sc, show, call } = ctx;
  const me = useMe();
  const { fixes, asked, send: sendFix, takeBack, ask } = useFixes();
  const f = newsOf(fixes, mo.ep, mo.type);
  const mine = who ? mo.units.filter((u) => u.people.includes(who) && !u.group) : [];
  const said = asked.filter((a) => a.ep === mo.ep && a.type === mo.type);
  const [step, setStep] = useState<Step>({ k: "main" });
  const [pages, setPages] = useState(false);
  const all = changesOf(mo);
  // What it was worth as it stands: what taking it out would cost, turned round.
  const worth = useWhatIf(ctx, mo.ep, mine.length ? changesOf(mo, mine) : all, [], mo.kind === "event");
  const value: WhatIf | undefined = worth.data && { places: [], games: worth.data.games.map((g) => ({ ...g, players: g.players.map((p) => ({ ...p, delta: -p.delta })) })) };
  const saysNo = said.some((o) => o.no);
  const byGroups = !!sc.groups.length && (mo.units.some((u) => u.group) || eventOf(sc, mo.type).entry?.type === "group");
  const names = whoOf(mo.units, call, 3);
  const checking = mo.sources.length ? `Reading ${listed(mo.sources.map((p) => p.name), 2)}` : "Reading the pages that cover it";
  const about = mine[0] ?? (said[0] ? mo.units.find((u) => u.name === said[0].about) : undefined);
  const label = (type: string) => eventOf(sc, type).label;
  const go = (fix: Fix) => setStep({ k: "outcome", fix, from: step });
  const personFix = (out: Unit[], to: Unit) => go({ verb: "person", out: changesOf(mo, out), in: to.people.map((name) => ({ name, type: mo.type })), from: out, to: [to], label: mo.label, says: `It was ${to.group ? to.name : call(to.name)}` });
  /** Their other moment that can't stand once this one's off: its words begin with these ("Played an idol or advantage" · "that cancelled votes"). */
  const linkedTo = (us: Unit[], add: Change[], out: Change[]): Fix["linked"] => {
    const names = us.flatMap((u) => u.people);
    const hit = ctx.facts.filter((x) => x.ep === mo.ep && x.kind === "event" && names.includes(x.name) && label(x.type).startsWith(`${mo.label} that `));
    if (!hit.length) return undefined;
    const more = hit.map((x) => ({ name: x.name, type: x.type }));
    return { names: [...new Set(hit.map((x) => x.name))], label: label(hit[0].type), with: () => ({ verb: "remove", out: [...out, ...more], in: add, from: us, to: [], label: mo.label, says: whoOf(us, call, 3), struck: true }) };
  };
  const removeFix = (us: Unit[]) => go({ verb: "remove", out: changesOf(mo, us), in: [], from: us, to: [], label: mo.label, says: whoOf(us, call, 3), struck: true, linked: linkedTo(us, [], changesOf(mo, us)) });
  const typesOf = (n: string) => new Set(ctx.facts.filter((f) => f.ep === mo.ep && f.name === n && f.kind === "event").map((f) => f.type));
  /** It was something else: what it was goes in, unless it's there already; then anyone else with the same two is offered (once). */
  const momentFix = (us: Unit[], type: string, offer = true): Fix => {
    const who = us.flatMap((u) => u.people);
    const has = who.filter((n) => typesOf(n).has(type));
    const twins = offer && has.length ? mo.units.filter((u) => !us.includes(u) && u.people.every((n) => typesOf(n).has(type))) : [];
    const add = who.filter((n) => !has.includes(n)).map((name) => ({ name, type }));
    const stays = has.length === who.length;
    return {
      verb: "moment",
      out: changesOf(mo, us),
      in: add,
      struck: stays,
      linked: linkedTo(us, add, changesOf(mo, us)),
      from: us,
      to: us,
      label: mo.label,
      toLabel: label(type),
      stays,
      says: stays ? whoOf(us, call, 3) : `${whoOf(us, call)}: it was “${label(type)}”`,
      twins: twins.length ? { units: twins, with: () => momentFix([...us, ...twins], type, false) } : undefined,
    };
  };
  const send = (fix: Fix) => (w: WhatIf | undefined) => {
    sendFix({ ep: mo.ep, type: mo.type, people: [...new Set([...fix.out, ...fix.in].map((c) => c.name))], by: "You", says: fix.says, struck: fix.struck, label: mo.label, out: fix.out, in: fix.in, asking: checking, why: checkedBy(mo, fix), moved: w });
    onClose();
  };
  const back = step.k === "main" ? (onBack ? { label: "Back", onClick: onBack } : undefined) : { label: "Back", onClick: () => setStep(step.k === "outcome" ? step.from : { k: "main" }) };
  const tribe = mo.units.every((u) => u.group);
  /** The one it's about, when that's already known. */
  const one = mine.length ? mine : mo.units.length === 1 ? mo.units : null;
  const titles: Record<Step["k"], string> = { main: mo.label, unit: "Which one?", who: step.k === "who" && step.verb === "another" ? "Who else?" : "Who was it?", what: "What was it?", outcome: mo.label, ask: "A second opinion" };
  if (step.k === "outcome") {
    const x = step.fix;
    titles.outcome = x.struck ? `Take this off ${whoOf(x.from, call)}?` : x.verb === "another" ? `Add ${whoOf(x.to, call)}?` : x.verb === "person" ? `${whoOf(x.to, call)}, not ${whoOf(x.from, call)}?` : "It was this instead?";
  }
  const others = (show.people ?? []).filter((p) => p.userId !== me.id);
  const runs = (show.games ?? []).find((g) => g.leagueId === ctx.game?.id && g.yourRole === "commissioner");
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={titles[step.k]} subtitle={step.k === "main" ? `Episode ${mo.ep}` : step.k === "outcome" ? mo.label : `${step.k === "what" ? whoOf(step.units, call) : step.k !== "unit" && about ? call(about.name) : names} · ${mo.label}`} back={back}>
      <div data-moment-sheet={step.k}>
        {step.k === "main" && (
          <div className="flex flex-col gap-4 pt-1">
            <div className="-mx-4 -mt-2">
              <Plate mo={mine.length ? { ...mo, units: mine } : mo} ctx={ctx} h={168} foot={false} still />
            </div>
            {mine.length > 0 && mo.units.length > mine.length && <p className="type-small -mt-2 text-muted-foreground">Also {whoOf(mo.units.filter((u) => !mine.includes(u)), call)}</p>}
            {mo.units.some((u) => u.group) && <p className="type-small -mt-2 text-muted-foreground">{mo.units.flatMap((u) => u.people).map(call).join(", ")}</p>}
            {f && (
              <Stands
                f={f}
                onTakeBack={
                  f.by === "You" && f.state === "checking"
                    ? () => {
                        takeBack(f.id);
                        onClose();
                      }
                    : undefined
                }
              />
            )}
            {said.map((o) => (
              <Opinion key={o.who.id} o={o} q={mo.units.length > 1 ? `${call(o.about)}?` : null} />
            ))}
            {!f && saysNo && (
              <Btn wide tone="must" data-opinion-fix onClick={() => setStep({ k: "what", units: about ? [about] : mo.units })}>
                Fix it
              </Btn>
            )}
            <div>
              <h4 className="type-label text-muted-foreground">Who says so</h4>
              {mo.sources.length ? (
                <button type="button" data-pages onClick={() => setPages((v) => !v)} aria-expanded={pages} className="nd-press flex min-h-11 w-full items-center gap-2 text-left">
                  <span className="type-row min-w-0 flex-1">{listed(mo.sources.map((p) => p.name), 2)}</span>
                  <ChevronRight className={`size-5 flex-none text-muted-foreground transition-transform ${pages ? "rotate-90" : ""}`} aria-hidden />
                </button>
              ) : (
                <p className="type-row flex min-h-11 items-center font-normal text-muted-foreground">Added by hand</p>
              )}
              {pages && (
                <ul className="pb-1">
                  {mo.sources.map((p) => (
                    <li key={p.name}>
                      <a href={p.url} target="_blank" rel="noreferrer" className="type-row flex min-h-11 items-center gap-2 border-t border-border font-normal">
                        <span className="flex-1">{p.name}</span>
                        <ExternalLink className="size-4 text-muted-foreground" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {mo.kind === "event" && ctx.statName?.(mo.type) && (
              <button type="button" data-door="stat" onClick={() => ctx.go({ tab: "stat", id: mo.type, name: about && !about.group ? about.name : undefined })} className="nd-press -mx-4 flex min-h-14 items-center gap-3 border-y border-border px-4 text-left">
                <CalendarRange className="size-5 flex-none text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <b className="type-row block">{ctx.statName(mo.type)}</b>
                  <small className="type-small block text-muted-foreground">Everyone, all season</small>
                </span>
                <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
              </button>
            )}
            {ctx.game && mo.kind === "event" && f?.state !== "checking" && <Moves w={value} head="What it was worth" none={worthOf(mo, ctx.game, ctx.facts) ? `Nobody had ${mine.length ? whoOf(mine, call) : names} in` : "0 in every game"} />}
            {f?.state !== "checking" && (
              <>
                <h4 className="type-label -mb-2.5 text-muted-foreground">What’s wrong?</h4>
                <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
                  <Choice icon={UserRound} label={tribe ? "Wrong tribe" : "Wrong person"} attr="person" onClick={() => setStep(one ? { k: "who", out: one, verb: "person" } : { k: "unit", verb: "person" })} />
                  <Choice icon={TagIcon} label="It was something else" attr="moment" onClick={() => setStep(one ? { k: "what", units: one } : { k: "unit", verb: "moment" })} />
                  <Choice icon={UsersRound} label={tribe ? "Another tribe too" : "Someone else too"} attr="another" onClick={() => setStep({ k: "who", out: [], verb: "another" })} />
                  <Choice icon={Trash2} label="It didn't happen" attr="remove" onClick={() => (one ? removeFix(one) : setStep({ k: "unit", verb: "remove" }))} />
                </div>
                <button type="button" data-second hidden={saysNo} onClick={() => setStep({ k: "ask" })} className="nd-press -mt-1 flex min-h-12 items-center gap-2.5 px-3 text-left">
                  <Search className="size-5 flex-none text-muted-foreground" aria-hidden />
                  <b className="type-row flex-1">Not sure? Ask for a second opinion</b>
                  <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
                </button>
                {runs && (
                  <button type="button" data-overrule className="nd-press -mt-2 flex min-h-11 items-center gap-2 text-left text-body-small font-semibold text-muted-foreground">
                    <Gavel className="size-4" aria-hidden />
                    <span className="underline decoration-border underline-offset-4">Change it only in {ctx.game!.name}</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
        {step.k === "unit" && <PickUnit units={mo.units} ctx={ctx} all={step.verb === "remove"} onPick={(us) => (step.verb === "remove" ? removeFix(us) : step.verb === "moment" ? setStep({ k: "what", units: us }) : setStep({ k: "who", out: us, verb: "person" }))} />}
        {step.k === "who" && (
          <PickWho
            ctx={ctx}
            groups={byGroups}
            except={mo.units.flatMap((u) => [u.name, ...u.people])}
            onPick={(u) =>
              step.verb === "person"
                ? personFix(step.out, u)
                : go({ verb: "another", out: [], in: u.people.map((name) => ({ name, type: mo.type })), from: mo.units, to: [u], label: mo.label, says: `${u.group ? u.name : call(u.name)} too` })
            }
          />
        )}
        {step.k === "what" && <PickMoment sc={sc} except={mo.type} also={[...typesOf(step.units[0].people[0])].filter((t) => t !== mo.type).map((type) => ({ type, label: label(type) }))} onPick={(type) => go(momentFix(step.units, type))} onNone={() => setStep({ k: "ask" })} />}
        {step.k === "outcome" && <Outcome ctx={ctx} ep={mo.ep} fix={step.fix} onSend={send(step.fix)} onTwins={(fix) => setStep({ ...step, fix })} />}
        {step.k === "ask" && (
          <div className="flex flex-col gap-px pt-1">
            <button
              type="button"
              data-ask-bot
              onClick={() => {
                sendFix({ ep: mo.ep, type: mo.type, people: mo.units.flatMap((u) => (u.group ? [] : u.people)), by: "You", says: "Check it again", label: `${names} · ${mo.label}`, out: [], in: [], asking: checking });
                onClose();
              }}
              className="nd-press flex min-h-[72px] items-center gap-3.5 rounded-t-[4px] bg-secondary px-3.5 text-left"
            >
              <span className="grid size-11 flex-none place-items-center rounded-[3px] bg-card">
                <Search className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <b className="type-row block">Check it again</b>
                <small className="type-small block text-muted-foreground">Can change the result</small>
              </span>
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
            {others.length > 0 && (
              <div className="rounded-b-[4px] bg-secondary px-3.5 pb-3.5 pt-3">
                <b className="type-row block">Ask someone</b>
                <small className="type-small block text-muted-foreground">Just their answer</small>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-2">
                  {others.map((p) => {
                    const behind = p.seen != null && p.seen < mo.ep;
                    const n = p.name.replace(/^ZT\s+/, "").split(" ")[0];
                    return (
                      <button
                        key={p.userId}
                        type="button"
                        data-ask={n}
                        disabled={behind}
                        onClick={() => {
                          ask({ ep: mo.ep, type: mo.type, about: about?.name ?? mo.units[0].name, who: { id: p.userId, name: n }, text: null });
                          setStep({ k: "main" });
                          toast(`Asked ${n}.`);
                        }}
                        className="nd-press flex w-[64px] flex-col items-center gap-1"
                      >
                        <span className={behind ? "opacity-40 grayscale" : ""}>
                          <Avatar id={p.userId} name={p.name} size={48} />
                        </span>
                        <span className="w-full truncate text-center text-detail font-semibold">{n}</span>
                        {behind && <span className="-mt-1 text-badge text-muted-foreground">on Ep {p.seen}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

function Choice({ icon: Icon, label, attr, onClick }: { icon: typeof Search; label: string; attr: string; onClick: () => void }) {
  return (
    <button type="button" data-fix={attr} onClick={onClick} className="nd-press flex min-h-[60px] items-center gap-2.5 bg-secondary px-3 text-left">
      <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />
      <b className="type-row leading-tight">{label}</b>
    </button>
  );
}

/** Who the lab's check says agreed (the user's real correction names its own three pages). */
const checkedBy = (mo: Moment, fix: Fix) => (mo.ep === 8 && mo.type === "idolPlayed" && fix.stays ? "Inside Survivor, Pop Heist and Yahoo have them playing only a Shot in the Dark." : mo.sources.length ? `${listed(mo.sources.map((p) => p.name), 2)} agree.` : undefined);

/** Where a fix stands, in the opened moment: who said what, and what came of it. */
function Stands({ f, onTakeBack }: { f: Fixing; onTakeBack?: () => void }) {
  return (
    <div data-stands={f.state} className="rounded-[4px] bg-secondary px-3.5 py-3">
      <StateTag state={f.state} />
      <p className="type-row mt-2">
        {f.by}: <span className="font-normal">{f.says}</span>
        {f.struck && <s className="ml-1 font-normal text-muted-foreground decoration-1">{f.label}</s>}
      </p>
      <p className="type-row mt-1 font-normal text-muted-foreground">{f.state === "checking" ? f.asking : f.why}</p>
      {f.moved && f.state === "fixed" && <p className="type-row mt-1 font-normal text-muted-foreground">{movedWords(f)}</p>}
      {f.moved && f.state === "checking" && (
        <div className="mt-3">
          <Moves w={f.moved} head="If it checks out" />
        </div>
      )}
      {onTakeBack && (
        <button type="button" data-take-back-here onClick={onTakeBack} className="nd-press mt-1 min-h-11 text-row font-bold underline decoration-input underline-offset-4">
          Take it back
        </button>
      )}
    </div>
  );
}

/** Someone you asked: their face, and what they said. */
function Opinion({ o, q }: { o: Asked; q: string | null }) {
  return (
    <div data-opinion={o.who.name} className="flex items-center gap-3">
      <Avatar id={o.who.id} name={o.who.name} size={44} />
      <span className="min-w-0 flex-1">
        <b className="type-row block">
          {o.text ? o.who.name : `Asked ${o.who.name}`}
          {q && <span className="font-normal text-muted-foreground"> · {q}</span>}
        </b>
        <span className={`type-row block font-normal leading-snug ${o.text ? "" : "text-muted-foreground"}`}>{o.text ?? "No answer yet"}</span>
      </span>
    </div>
  );
}

// ---------- add a moment: Score it, typed, for an episode that's over ----------

export function AddSheet({ ctx, ep, seed, onClose }: { ctx: Ctx; ep: number; seed?: string; onClose: () => void }) {
  const { sc } = ctx;
  const { send } = useFixes();
  const [text, setText] = useState(seed ?? "");
  const [noted, setNoted] = useState(false);
  const stages = useMemo(() => stagesOf(sc), [sc]);
  const reads = useMemo(() => (text.trim() ? readTyped(text, { shapes: sc.shapes, labels: sc.labels, cast: sc.cast, groups: sc.groups, stages, next: null }) : []), [text, sc, stages]);
  const r = reads[0] ?? null;
  const save = (units: Unit[], type: string, label: string, w: WhatIf | undefined, out: Change[]) => {
    const add = units.flatMap((u) => u.people.map((name) => ({ name, type })));
    send({ ep, type, people: units.flatMap((u) => u.people), by: "You", says: whoOf(units, ctx.call, 3), label, out, in: add, moved: w, why: "The pages agree." });
    onClose();
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="Add a moment" subtitle={`Episode ${ep}`} tall>
      <div data-add-sheet className="flex flex-col gap-3">
        <input
          data-add-box
          autoFocus
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setNoted(false);
          }}
          maxLength={160}
          placeholder="What happened?"
          aria-label="What happened? Type it and it's read as you go"
          enterKeyHint="done"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 w-full rounded-[4px] bg-background px-3.5 text-body outline-1 -outline-offset-1 outline-edge placeholder:text-muted-foreground focus:outline-foreground"
        />
        {!r && text.trim() && <p className="type-row text-muted-foreground">Nothing the record keeps in that</p>}
        {r && <ReadIt key={`${r.kind}:${r.words}`} r={r} ctx={ctx} ep={ep} onSave={save} noted={noted} onNote={() => setNoted(true)} />}
      </div>
    </Sheet>
  );
}

/** The kinds of moment a vague word can mean: the reader's own few, then every other the show has that says it ("idol": got one, played one,
 *  gave one away...). */
function everyKind(r: Read, sc: ScoreIt): ReadChoice[] {
  const first = r.kind === "who" || r.kind === "pick" ? r.choices : [];
  const said = r.words.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
  const more = [...sc.shapes.segments.flatMap((s) => s.entries), ...sc.shapes.anyTime].flatMap((e) =>
    e.moments.flatMap((m): ReadChoice[] => {
      const label = eventOf(sc, sc.events[m] ?? m).label;
      return said.some((w) => label.toLowerCase().includes(w)) && !first.some((c) => c.label === label) ? [{ label, entry: e.key, bodies: [], how: { moment: m, as: e.type === "group" ? "group" : "each" } }] : [];
    })
  );
  return r.kind === "who" ? [...first, ...more].slice(0, 7) : first;
}

/** One read: sure, it's shown with who it moves; a vague one ("idol") asks which, then who with their faces. */
function ReadIt({ r, ctx, ep, onSave, noted, onNote }: { r: Read; ctx: Ctx; ep: number; onSave: (u: Unit[], type: string, label: string, w: WhatIf | undefined, out: Change[]) => void; noted: boolean; onNote: () => void }) {
  const { sc, call } = ctx;
  const [chosen, setChosen] = useState<ReadChoice | null>(r.kind === "sure" ? r.choice : null);
  const [who, setWho] = useState<string[]>(r.kind === "who" ? [] : r.people);
  const [replace, setReplace] = useState<boolean | null>(null);
  const [any, setAny] = useState(false);
  const choices = useMemo(() => everyKind(r, sc), [r, sc]);
  const group = r.kind === "who" ? null : r.group;
  const bodies: ReadBody[] = chosen ? bodiesFor(chosen.entry, chosen.how, who, group, 1) : [];
  const moment = bodies[0]?.moment ?? null;
  const type = moment ? (sc.events[moment] ?? moment) : bodies[0]?.out ? "out:Voted Out" : null;
  const label = type ? eventOf(sc, type).label : (chosen?.label ?? "");
  const people = who.length ? who : group ? sc.cast.filter((c) => c.group === group).map((c) => c.name) : [];
  const units = group && !who.length ? [{ name: group, group: true, people }] : unitsOf(people, sc, new Set());
  // Someone already has it tonight: another beside them, or instead of them. The same person: it's here already.
  const here = useMemo(() => partsOf(ctx.facts, ep, sc).flatMap((p) => p.moments).filter((x) => x.type === type), [ctx.facts, ep, sc, type]);
  const had = new Set(here.flatMap((x) => x.units.flatMap((u) => u.people)));
  const already = people.length > 0 && people.every((n) => had.has(n));
  const winner = !!type && eventOf(sc, type).outcome && here.length > 0 && !already;
  const out = winner && replace ? here.flatMap((x) => changesOf(x)) : [];
  const add = already || !type || type.startsWith("out:") ? [] : people.map((name) => ({ name, type }));
  const ready = !!chosen && people.length > 0 && !already && (!winner || replace !== null);
  const w = useWhatIf(ctx, ep, out, add, ready);
  if (r.kind === "note")
    return (
      <div data-read="note" className="flex min-h-[64px] items-center gap-3 rounded-[4px] bg-secondary px-3">
        <span className="min-w-0 flex-1">
          <b className="type-row block">“{r.words}”</b>
          <small className="type-small text-muted-foreground">No game scores this</small>
        </span>
        <Btn data-note-it onClick={onNote} disabled={noted}>{noted ? "Noted" : "Note it"}</Btn>
      </div>
    );
  if (!chosen && any)
    return (
      <PickMoment
        sc={sc}
        except=""
        onPick={(t, l) => {
          const e = eventOf(sc, t).entry;
          const m = e?.moments.find((x) => (sc.events[x] ?? x) === t);
          if (e && m) setChosen({ label: l, entry: e.key, bodies: [], how: { moment: m, as: e.type === "group" ? "group" : "each" } });
        }}
      />
    );
  if (!chosen)
    return (
      <div data-read={r.kind} className="flex flex-col gap-2">
        <h4 className="type-head">Which was it?</h4>
        <div className="flex flex-col overflow-hidden rounded-[4px] bg-secondary">
          {choices.map((c, i) => (
            <button key={c.entry + c.label} type="button" data-choice={c.entry} onClick={() => setChosen(c)} className={`nd-press type-row flex min-h-[52px] items-center px-3.5 text-left ${i ? "border-t border-border" : ""}`}>
              {c.label}
            </button>
          ))}
          <button type="button" data-something-else onClick={() => setAny(true)} className="nd-press type-row flex min-h-[52px] items-center border-t border-border px-3.5 text-left text-muted-foreground">
            Something else
          </button>
        </div>
      </div>
    );
  if (!people.length)
    return (
      <div data-read="who" className="flex flex-col gap-3">
        <h4 className="type-head">{label}: who?</h4>
        <PickWho ctx={ctx} groups={chosen.how.as === "group"} except={[]} onPick={(u) => setWho(u.people)} />
      </div>
    );
  return (
    <div data-read="sure" className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-[4px] bg-secondary p-2.5">
        <Faces units={units} ctx={ctx} size={56} on="var(--secondary)" />
        <span className="min-w-0 flex-1">
          <b className="type-head block">{whoOf(units, call, 3)}</b>
          <small className="type-sub block text-muted-foreground">{label}</small>
        </span>
        {r.kind === "who" && (
          <button type="button" data-change-who onClick={() => setWho([])} className="nd-press h-11 px-2 text-row font-bold underline decoration-input underline-offset-4">
            Change
          </button>
        )}
      </div>
      {already ? (
        <p data-already className="type-row flex items-center gap-2 text-muted-foreground">
          <Check className="size-5" aria-hidden /> Already in the record
        </p>
      ) : (
        <>
          {winner && (
            <div data-add-or-replace className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
              {([[false, `As well as ${whoOf(here.flatMap((x) => x.units), call)}`, `${here.length + 1} winners that night`], [true, `Instead of ${whoOf(here.flatMap((x) => x.units), call)}`, "One winner"]] as [boolean, string, string][]).map(([v, big, small]) => (
                <button key={big} type="button" data-replace={String(v)} aria-pressed={replace === v} onClick={() => setReplace(v)} className={`nd-press min-h-[60px] px-3 text-left ${replace === v ? "chosen" : "bg-secondary"}`} style={replace === v ? { background: "color-mix(in oklab, var(--foreground) 14%, var(--card))" } : undefined}>
                  <b className="type-row block leading-tight">{big}</b>
                  <small className="type-small text-muted-foreground">{small}</small>
                </button>
              ))}
            </div>
          )}
          {ready && <Moves w={w.data} head="If it checks out" />}
          <Btn wide tone="must" data-send-add disabled={!ready} onClick={() => onSave(units, type!, label, w.data, out)}>
            Send it to be checked
          </Btn>
        </>
      )}
    </div>
  );
}
