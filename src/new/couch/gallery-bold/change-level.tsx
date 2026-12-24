"use client";

import { useState, type ReactNode } from "react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { ChangeState, Control, PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import { Switch } from "../../settings/controls";
import { toast } from "../../ui/toast";
import { bidsOn, waysNow } from "./draft-words";
import { FOCUS } from "./parts";
import { Group, PartLabel, Row, Seg, Stepper } from "./setup";
import { BankHero, ChangePicture, PicTeam, StageStrip, usePic, WinArt } from "./pictures";

// Start a game's parts with their pictures and limits, B3 of docs/PLAN-create-a-game.md (mock frames d-fantasy, d-win, d-win-standing,
// d-win-coop, d-win-knock, d-win-h2h, d-draftway, d-draftway-bids, d-cap, d-scoring, d-bank, d-traitors, d-who-teams, d-who-share,
// d-stages, d-stages-shake, d-pool, d-qtwists). A part's level is no longer a grid of squares:
//   CtlRow         a catalog control in the setup's grammar (a stepper row, a caps label over a segment, a switch, words), held to the
//                  limit this couch and cast put on it: the + greys and the label says why ("The most: 13 still in, shared by 4")
//   TRow           a change as a row of a connected group: its name and line, a box; on, its picture and controls open under it
//   WinPart        How you win: every way as a small picture of how it ends, in one panel; the chosen way's picture and values below
//   ChangeLevel    a part's level: How you win's tiles; Who's playing's and Over the season's ways as one choice, the chosen one's
//                  picture under them; every other row's changes as toggle rows in named groups (Pay for them, Who you can have…)
//   TeamPart       a draft's team on the setup: the team as faces, the bench dimmed behind a rule; On a team, Who scores, how many
//   DraftWayPart   How you get them: the way drawn (the snake, the cards, the hat, a bid), the ways as one choice; a way that cuts
//                  the team fits it to the cast, said in a toast with Undo (fitToLimits)
//   BankTop        a betting pool's top block: the big number, 100 / 500 / 1,000, A guess can take, At zero

type GM = typeof GalleryModule;
type PG = PageFacts & { bots?: number };

// ---------- a control ----------

const lc = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
/** A limit's words under a label: "The most: …" at its most, "The least: …" at its least. */
function limitWords(k: Control, v: number, lo: number, hi: number): string | null {
  const l = k.limit;
  // The engine's own most (lives 1 to 5) says itself too, so a greyed + never reads as broken.
  if (!l) return k.range && v >= hi && hi === k.range[1] && k.range[1] > k.range[0] ? `The most: ${hi}` : null;
  const why = l.why.replace(/^The most: /, "");
  // A ticket's two ends hold each other: its least is said by its most, its most by the bets there are (limitsFor's one why is the
  // bound's other end).
  if (l.max !== undefined && v >= hi && l.max <= (k.range?.[1] ?? Infinity)) return /^No fewer than its least/.test(why) ? `The most: one guess for each bet` : /^No more than its most/.test(why) ? "The most: as many as At most" : `The most: ${lc(why)}`;
  if (l.min !== undefined && v <= lo && l.min >= (k.range?.[0] ?? -Infinity)) return /^No fewer than its least/.test(why) ? "The least: as many as At least" : `The least: ${lc(why)}`;
  return null;
}

/** An Other stepper's step: its own, else tens on a long range. */
const otherStep = (k: Control) => k.other?.step ?? ((k.other?.max ?? 0) > 100 ? 10 : 1);
/** A step that lands on its multiples (E2's review, BACKLOG 446): from 45 by tens, up is 50 then 60 (never only 55, 65), down is 40. */
function snapTo(n: number, was: number, step: number, min: number, max: number): number {
  if (step <= 1 || !Number.isInteger(step)) return n;
  const v = n > was ? Math.floor(n / step) * step : Math.ceil(n / step) * step;
  return Math.max(min, Math.min(max, v === was ? n : v));
}

/** A catalog control in the setup's grammar (the mock's ctl), held to its limit. `label` overrides the catalog's words. */
export function CtlRow({ k, onSet, label }: { k: Control; onSet: (v: unknown) => void; label?: string }) {
  const [other, setOther] = useState(false);
  const name = label ?? k.label;
  const value = k.value ?? k.def;
  if (k.kind === "stepper" && k.range) {
    const v = Number(value) || 0;
    const lo = Math.max(k.range[0], k.limit?.min ?? -Infinity);
    // A value already past the engine's own most (a sport's lineup slots set 9 starters where the stepper's range stops at 8: B5's
    // check) stays as it is, never under a "most" smaller than itself; + is held there, and nothing claims a most it's over.
    const over = v > Math.min(k.range[1], k.limit?.max ?? Infinity);
    const hi = over ? v : Math.min(k.range[1], k.limit?.max ?? Infinity);
    const note = over ? null : limitWords(k, v, lo, hi);
    return (
      <Row
        control
        data={`ctl-${k.id}`}
        label={name}
        sub={note ? <span data-limit={k.id}>{note}</span> : null}
        value={<Stepper data={k.id} label={name} value={v} step={k.step ?? 1} min={lo} max={hi} onSet={(n) => onSet(n)} />}
      />
    );
  }
  if ((k.kind === "segment" || k.kind === "chips") && k.options) {
    const opts = k.options.map((o) => [String(o[0]), o[1]] as [string, string]);
    const known = opts.some(([o]) => o === String(value));
    const all: [string, string][] = k.other ? [...opts, ["__other", known ? "Other" : String(value)]] : opts;
    const back = (s: string) => k.options!.find((o) => String(o[0]) === s)?.[0];
    return (
      <div data-control={k.id} className="px-3.5 py-2">
        {name && <PartLabel aside={k.sub}>{name}</PartLabel>}
        <Seg data={k.id} label={name || k.label} cols={all.length === 5 && all.every(([, l]) => l.length <= 5) ? 5 : all.length > 4 ? 2 : all.length === 4 ? 4 : all.length} options={all} value={known && !other ? String(value) : k.other ? "__other" : String(value)} onPick={(s) => (s === "__other" ? setOther(true) : (setOther(false), onSet(back(s))))} />
        {k.other && (other || !known) && (
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-detail text-muted-foreground">
              {k.other.min} to {k.other.max >= 1000 ? k.other.max.toLocaleString("en-US") : k.other.max}
            </span>
            <Stepper data={`${k.id}-other`} label={name} value={Number(value) || k.other.min} step={otherStep(k)} min={k.other.min} max={k.other.max} onSet={(n) => onSet(snapTo(n, Number(value) || k.other!.min, otherStep(k), k.other!.min, k.other!.max))} />
          </div>
        )}
      </div>
    );
  }
  if (k.kind === "switch") {
    const on = !!value;
    return (
      <button type="button" role="switch" aria-checked={on} data-control={k.id} onClick={() => onSet(!on)} className={`flex min-h-14 w-full items-center justify-between gap-3 px-3.5 text-left ${FOCUS}`}>
        <span className="text-row font-bold">{name}</span>
        <Switch on={on} />
      </button>
    );
  }
  if (k.kind === "text") {
    return (
      <label data-control={k.id} className="block px-3.5 py-2">
        <PartLabel>{name}</PartLabel>
        <input defaultValue={value == null ? "" : String(value)} placeholder={k.id === "names" ? "Team 1, Team 2…" : undefined} maxLength={k.max} onBlur={(e) => onSet(e.target.value || null)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="h-[46px] w-full rounded-[12px] bg-transparent px-3.5 text-body outline-[1.5px] -outline-offset-[1.5px] outline-edge focus:outline-foreground" />
      </label>
    );
  }
  if (k.kind === "checklist" && k.options) {
    const list = Array.isArray(value) ? value.map(String) : [];
    return (
      <div data-control={k.id} className="px-3.5 py-2">
        <PartLabel>{name}</PartLabel>
        <div className="flex flex-wrap gap-1.5">
          {k.options.map((o) => {
            const on = list.includes(String(o[0]));
            return (
              <button key={String(o[0])} type="button" aria-pressed={on} data-option={String(o[0])} onClick={() => onSet(on ? list.filter((x) => x !== String(o[0])) : [...list, String(o[0])])} className={`inline-flex min-h-10 items-center rounded-full px-3 text-body-small font-semibold ${FOCUS} ${on ? "bg-foreground/[0.12] outline outline-[1.5px] -outline-offset-[1.5px] outline-foreground" : "bg-background text-muted-foreground"}`}>
                {o[1]}
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
}

/** A change's controls, each as its row; hairlines between them (they sit in a group). */
function Ctls({ controls, onSet, labels = {} }: { controls: Control[]; onSet: (id: string, v: unknown) => void; labels?: Record<string, string> }) {
  const shown = controls.filter((k) => k.kind !== ("moments" as never) && k.kind !== ("stats" as never));
  return (
    <>
      {shown.map((k) => (
        <CtlRow key={k.id} k={k} label={labels[k.id]} onSet={(v) => onSet(k.id, v)} />
      ))}
    </>
  );
}

/** A change's picture over its controls, in one block (the mock's .group with its pic and ctls). */
export function PicAndCtls({ c, spec, onSet, labels }: { c: ChangeState; spec: Spec; onSet: (id: string, v: unknown) => void; labels?: Record<string, string> }) {
  const v = (id: string) => c.controls.find((k) => k.id === id)?.value;
  const pic = <ChangePicture id={c.id} v={v} spec={spec} />;
  // Secret Traitors named Moles are counted as Moles.
  const named = c.id === "traitors" && typeof v("name") === "string" && v("name") ? { count: `How many ${String(v("name")).trim()}s`, ...labels } : labels;
  return (
    <div className="[&>*+*]:border-t [&>*+*]:border-border/70">
      {pic && <div className="px-3.5 pt-3">{pic}</div>}
      <Ctls controls={c.controls} onSet={onSet} labels={named} />
    </div>
  );
}

// ---------- a change as a row ----------

/** A change as a row of a connected group (the mock's .trow): its name and line, a switch; on, its picture and controls under it. One this game can't
 *  have has nothing to switch: why, and that's all. One that's part of the game and can't come off (`fixed`) has its values, no switch. */
export function TRow({ c, onToggle, fixed, children }: { c: ChangeState; onToggle: () => void; fixed?: boolean; children?: ReactNode }) {
  const off = !!c.why && !c.on;
  return (
    <div data-trow={c.id} data-on={c.on ? "" : undefined}>
      <button type="button" data-gallery-choice={c.id} data-chosen={c.on ? "" : undefined} data-off={off ? "" : undefined} aria-pressed={c.on} onClick={onToggle} className={`nd-press flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2 text-left ${FOCUS}`}>
        <span className="min-w-0 flex-1">
          <b className={`block text-row font-bold leading-snug ${off ? "text-muted-foreground" : ""}`}>{c.name}</b>
          <small className="mt-0.5 block text-detail font-medium leading-snug text-muted-foreground">{off ? c.why : c.line}</small>
        </span>
        {!off && !fixed && <Switch on={c.on} />}
      </button>
      {c.on && children && <div className="pb-1.5 animate-in fade-in slide-in-from-top-1.5 duration-200 motion-reduce:animate-none">{children}</div>}
    </div>
  );
}

const cantHave = (c: ChangeState) => !!c.why && !c.on;

/** A change as this season can have it: Who's in the pool offers teams and positions on a sport alone, a kind of person only where the cast has kinds,
 *  never what's still coming; with nobody left to choose between, it's no setting at all (null). */
export function asOffered(c: ChangeState, pg: PageFacts): ChangeState | null {
  if (c.id !== "pool") return c;
  const sport = !!(pg as { ctx?: { sport?: string } }).ctx?.sport;
  const kinds = ((pg as { properties?: unknown[] }).properties ?? []).length > 0;
  const controls = c.controls.map((k) => (k.id === "where" && k.options ? { ...k, options: k.options.filter((o) => String(o[0]) === String(k.value) || (o[2] !== "Coming" && (o[2] !== "A sport" || sport) && (o[0] !== "props" || kinds))) } : k));
  return controls.some((k) => (k.options?.length ?? 2) > 1) ? { ...c, controls } : null;
}

/** What this game can't have, shut to how many: each with why, for whoever wonders. `alone`: there's nothing else on the page, so it's open. */
function CantHave({ list, alone, onPick }: { list: ChangeState[]; alone?: boolean; onPick: (c: ChangeState) => void }) {
  const [open, setOpen] = useState(!!alone);
  if (!list.length) return null;
  return (
    <div data-cant-have={list.length} className={alone ? "" : "mt-[22px]"}>
      <Group data="cant-have">
        <Row data="cant-have" label="Not with this game" value={<span className="font-medium text-muted-foreground">{list.length}</span>} open={open} onClick={() => setOpen(!open)} />
        {open && list.map((c) => <TRow key={c.id} c={c} onToggle={() => onPick(c)} />)}
      </Group>
    </div>
  );
}

/** One of a few ways (the mock's .pick): a ring, the name and its line; the chosen one lifted. One that can't be had steps back, with why. */
function Ways({ items, value, onPick, label, data }: { items: { id: string; name: string; line: string; why?: string | null }[]; value: string | null; onPick: (id: string) => void; label: string; data: string }) {
  return (
    <div role="radiogroup" aria-label={label} data-setup-ways={data} className="overflow-hidden rounded-[14px] bg-background [&>*+*]:border-t [&>*+*]:border-border/70">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="radio" aria-checked={on} aria-disabled={it.why ? true : undefined} data-option={it.id} onClick={() => onPick(it.id)} className={`flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2 text-left ${FOCUS} ${on ? "bg-foreground/[0.1]" : ""}`}>
            <span aria-hidden className={`size-[22px] flex-none rounded-full ${on ? "shadow-[inset_0_0_0_7px_var(--color-foreground)]" : it.why ? "opacity-0" : "shadow-[inset_0_0_0_2px_var(--color-edge)]"}`} />
            <span className="min-w-0">
              <b className={`block font-bold leading-snug ${it.why ? "text-muted-foreground" : ""}`}>{it.name}</b>
              <small className="block text-detail leading-snug text-muted-foreground">{it.why ?? it.line}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- how you win ----------

const WIN_ORDER = ["total", "matchups", "race", "standing", "knockouts", "weeks", "coop", "worth", "streak", "categories", "roto"];
const WIN_LINE: Record<string, string> = { total: "The highest total", matchups: "You vs one of the couch each week", race: "The first to the target wins", standing: "A wrong pick costs a life", knockouts: "The lowest score is out", weeks: "Each week's top score wins it", coop: "All of you on one side, sharing lives", worth: "Cash plus your team's value", streak: "The longest run of right picks" };

/** How you win (d-win): every way as a small picture of how it ends, in one panel; the chosen way's picture and values under it. */
function WinPart({ states, spec, onPick, onSet }: { states: ChangeState[]; spec: Spec; onPick: (c: ChangeState) => void; onSet: (c: ChangeState, id: string, v: unknown) => void }) {
  const tiles = states.filter((c) => !cantHave(c)).sort((a, b) => (WIN_ORDER.indexOf(a.id) + 99) % 99 - (WIN_ORDER.indexOf(b.id) + 99) % 99);
  const on = states.find((s) => s.on) ?? null;
  return (
    <div className="flex flex-col">
      <div role="radiogroup" aria-label="How you win" data-setup-wins className="grid grid-cols-2 overflow-hidden rounded-[14px] bg-secondary">
        {tiles.map((c) => {
          const v = (id: string) => c.controls.find((k) => k.id === id)?.value;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={c.on} data-gallery-choice={c.id} data-chosen={c.on ? "" : undefined} onClick={() => onPick(c)} className={`nd-press flex min-h-[118px] min-w-0 flex-col gap-[3px] p-3 text-left ${FOCUS} ${c.on ? "rounded-[12px] bg-foreground/[0.1] shadow-[inset_0_0_0_1.5px_var(--color-foreground)]" : "shadow-[inset_-1px_-1px_0_var(--color-border)]"}`}>
              <span aria-hidden className="flex h-10 items-center gap-[5px]">
                <WinArt id={c.id} v={v} />
              </span>
              <b className="mt-1.5 text-row font-extrabold leading-tight">{c.name}</b>
              <small className="text-detail leading-[1.3] text-muted-foreground">{WIN_LINE[c.id] ?? c.line}</small>
            </button>
          );
        })}
      </div>
      {on && on.controls.length > 0 && (
        <div data-setup-win-part={on.id} className="mt-2.5 overflow-hidden rounded-[14px] bg-secondary">
          <PicAndCtls c={on} spec={spec} onSet={(id, v) => onSet(on, id, v)} />
        </div>
      )}
      <CantHave list={states.filter(cantHave)} onPick={onPick} />
    </div>
  );
}

// ---------- a part's level ----------

/** The groups a row's changes fall into (the mock's parts), by kind of game; the rest go in a last group. */
function sectionsOf(row: string, kind: string): { label: string; aside?: string; ids: string[] }[] {
  if (row === "play" && kind === "draft")
    return [
      { label: "Pay for them", aside: "a balance of points for buying", ids: ["cap", "market"] },
      { label: "Who you can have", ids: ["spread", "pool", "slots", "keepers", "replacements"] },
    ];
  if (row === "play" && kind === "pick") return [{ label: "Picking again", ids: ["repeat"] }, { label: "Also", ids: ["second", "pool"] }];
  if (row === "play" && kind === "questions") return [{ label: "Who writes them", ids: ["card"] }];
  if (row === "twists" && kind === "questions") return [{ label: "Who writes them", ids: ["host"] }, { label: "How answers score", ids: ["majority", "beatbot", "early"] }];
  if (row === "twists") return [{ label: "Twists", aside: "turn on any", ids: [] }];
  if (row === "scoring") return [{ label: "Ways to score", ids: [] }];
  if (row === "bets") return [{ label: "Ways to bet", aside: "turn on any", ids: [] }];
  return [{ label: "", ids: [] }];
}
/** A change that is a setting of the game (on, nothing to turn off): its values as a group, not a row with a box. */
const settingOf = (gm: GM, c: ChangeState) => c.on && !(gm.CHANGES.find((x) => x.id === c.id) as { off?: unknown } | undefined)?.off && c.controls.some((k) => k.kind !== ("moments" as never) && k.kind !== ("stats" as never));

const WHO_LINE: Record<string, string> = { couch: "Everyone against everyone", teams: "The couch splits into teams", share: "Two to four of you hold one team", solo: "Nobody joins; the couch isn't told" };
const STAGE_LINE: Record<string, string> = { onegame: "One set of rules all season", redraft: "Pick again when the next stage starts", shakeup: "New teams whenever the show shakes things up", halves: "One game to the next stage, another after", minis: "A different game for each stretch", alongside: "A second game beside this one, like trivia", sidegame: "A second game while a pair lasts", nextshow: "Carry on into another show's season" };

export interface LevelProps {
  row: string;
  states: ChangeState[];
  exclusive: boolean;
  focus?: string;
  gm: GM;
  spec: Spec;
  pg: PG;
  kind: string;
  /** Computer players (E1a): read and written on what Start sends, not the spec. */
  bots: { n: number; level: string } | null;
  botsWhy: string | null;
  onSpec: (s: Spec) => void;
  onPick: (c: ChangeState) => void;
  onSet: (c: ChangeState, id: string, v: unknown) => void;
  onBots: (b: { n: number; level: string } | null) => void;
  /** Over the season's strip: the next stage's start and its name. */
  stage: { at: number | null; name: string | null };
  /** How you get them's own top (the draft's ways), drawn by the level's caller. */
  top?: ReactNode;
  /** After the level's settings, before its changes (Scoring's moments and their points). */
  after?: ReactNode;
}

/** A part's level (B3): How you win's tiles; Who's playing's and Over the season's ways; every other row's changes as toggle rows. */
export function ChangeLevel(p: LevelProps) {
  const { spec, row, gm } = p;
  const states = p.states.flatMap((c) => asOffered(c, p.pg) ?? []);
  if (row === "compete") return <WinPart states={states} spec={spec} onPick={p.onPick} onSet={p.onSet} />;
  const one = row === "who" || row === "season";
  if (one) {
    const every = row === "who" ? states.filter((c) => ["couch", "teams", "share", "solo"].includes(c.id)) : states;
    const ways = every.filter((c) => !cantHave(c));
    // The bot's own reason (a game it can't play) is asked of the game, not of the change.
    const botOff = (c: ChangeState) => c.start === "bot" && !!p.botsWhy && !p.bots;
    const others = row === "who" ? states.filter((c) => !every.includes(c)) : [];
    const also = others.filter((c) => !cantHave(c) && !botOff(c));
    const cant = [...every.filter(cantHave), ...others.filter((c) => !also.includes(c)).map((c) => (botOff(c) ? { ...c, on: false, why: p.botsWhy } : c))];
    const on = ways.find((c) => c.on) ?? null;
    const st = (spec.stages ?? null) as { name?: string; on?: { at?: number } | number }[] | null;
    const split = row === "season" && Array.isArray(st) && st.length > 1 ? (p.stage.at != null ? [p.stage.at] : []) : [];
    // Its stretches named only where the strip can draw them (a stage whose start is known); a shake-up's timing is the show's.
    const names = row === "season" ? (split.length ? (st ?? []).map((x, i) => x.name ?? `Part ${i + 1}`) : !Array.isArray(st) || st.length < 2 ? ["One game"] : []) : [];
    return (
      <div className="flex flex-col">
        {row === "season" && on?.id !== "shakeup" && <StageStrip split={split} names={names} />}
        <Ways data={row} label={row === "who" ? "Who's playing" : "Over the season"} value={on?.id ?? null} onPick={(id) => p.onPick(ways.find((c) => c.id === id)!)} items={ways.map((c) => ({ id: c.id, name: c.name, line: (row === "who" ? WHO_LINE[c.id] : STAGE_LINE[c.id]) ?? c.line }))} />
        {on && on.controls.length > 0 && (
          <div data-setup-way-part={on.id} className="mt-2.5 overflow-hidden rounded-[14px] bg-secondary">
            <PicAndCtls c={on} spec={spec} onSet={(id, v) => p.onSet(on, id, v)} />
          </div>
        )}
        {also.length > 0 && (
          <section className="mt-[22px]">
            <PartLabel>Also</PartLabel>
            <Group data="also">
              {also.map((c) =>
                c.start === "bot" ? (
                  <TRow key={c.id} c={{ ...c, on: !!p.bots, why: p.botsWhy ?? c.why, line: "Seats our bot plays, beside you" }} onToggle={() => p.onPick(c)}>
                    {p.bots && (
                      <div className="[&>*+*]:border-t [&>*+*]:border-border/70">
                        <CtlRow k={{ id: "n", label: "Seats", kind: "stepper", range: [1, gm.MAX_BOTS], def: 1, more: false, value: p.bots.n }} onSet={(v) => p.onBots({ ...p.bots!, n: Number(v) })} />
                        <CtlRow k={{ id: "level", label: "How sharp", kind: "segment", options: [["easy", "Easy"], ["normal", "Normal"], ["sharp", "Sharp"]], def: "normal", more: false, value: p.bots.level }} onSet={(v) => p.onBots({ ...p.bots!, level: String(v) })} />
                      </div>
                    )}
                  </TRow>
                ) : (
                  <TRow key={c.id} c={c} onToggle={() => p.onPick(c)}>
                    <PicAndCtls c={c} spec={spec} onSet={(id, v) => p.onSet(c, id, v)} />
                  </TRow>
                ),
              )}
            </Group>
          </section>
        )}
        <CantHave list={cant} onPick={p.onPick} />
      </div>
    );
  }
  // Every other row: its settings first (a group each, picture and values), then its changes as toggle rows in the mock's groups.
  // A setting the mock places in a group (Who's in the pool, under Who you can have) stays a row there, its values open under it.
  const sections = sectionsOf(row, p.kind);
  const placed = new Set(sections.flatMap((s) => s.ids));
  const settings = states.filter((c) => settingOf(gm, c) && !["size", "draft"].includes(c.id) && !placed.has(c.id));
  const rest = states.filter((c) => !settings.includes(c) && !["size", "draft"].includes(c.id) && !cantHave(c));
  const cant = states.filter((c) => cantHave(c) && !["size", "draft"].includes(c.id));
  const groups = sections.map((s, i) => ({ ...s, list: s.ids.length ? rest.filter((c) => s.ids.includes(c.id)) : i === sections.length - 1 ? rest.filter((c) => !placed.has(c.id)) : [] }));
  const leftover = rest.filter((c) => !groups.some((g) => g.list.includes(c)));
  if (leftover.length) groups.push({ label: "More", ids: [], list: leftover });
  return (
    <div className="flex flex-col">
      {p.top}
      {settings.map((c, i) => (
        <section key={c.id} className={i || p.top ? "mt-[22px]" : ""}>
          {settings.length > 1 && <PartLabel>{c.name}</PartLabel>}
          <div data-setup-setting={c.id} className="overflow-hidden rounded-[14px] bg-secondary">
            <PicAndCtls c={c} spec={spec} onSet={(id, v) => p.onSet(c, id, v)} />
          </div>
        </section>
      ))}
      {p.after}
      {groups
        .filter((g) => g.list.length)
        .map((g, i) => g.list.length === 1 && settingOf(gm, g.list[0]) ? (
          // One setting that's always part of the game: its name once, then its values.
          <section key={g.label || i} className={i || settings.length || p.top ? "mt-[22px]" : ""}>
            <PartLabel>{g.list[0].name}</PartLabel>
            <div data-setup-setting={g.list[0].id} className="overflow-hidden rounded-[14px] bg-secondary">
              <PicAndCtls c={g.list[0]} spec={spec} labels={g.list[0].controls.length === 1 ? { [g.list[0].controls[0].id]: "" } : undefined} onSet={(id, v) => p.onSet(g.list[0], id, v)} />
            </div>
          </section>
        ) : (
          <section key={g.label || i} className={i || settings.length || p.top ? "mt-[22px]" : ""}>
            {g.label && <PartLabel aside={g.aside}>{g.label}</PartLabel>}
            <Group data={`changes-${i}`}>
              {g.list.map((c) => (
                <TRow key={c.id} c={c} fixed={settingOf(gm, c)} onToggle={() => p.onPick(c)}>
                  {c.controls.some((k) => k.kind !== ("moments" as never) && k.kind !== ("stats" as never)) && <PicAndCtls c={c} spec={spec} onSet={(id, v) => p.onSet(c, id, v)} />}
                </TRow>
              ))}
            </Group>
          </section>
        ))}
      <CantHave list={cant} alone={!settings.length && !rest.length && !p.top && !p.after} onPick={p.onPick} />
    </div>
  );
}

// ---------- a draft's team, on the setup ----------

/** A draft's positions set (get.needs: round e3x), a label a pick in their order (a kicker "K", a flex its slot), or null. */
function needLabels(spec: Spec): string[] | null {
  const needs = (spec.get as { needs?: { value?: string; label?: string; n: number }[] } | undefined)?.needs;
  if (!Array.isArray(needs) || !needs.length) return null;
  return needs.flatMap((x) => Array.from({ length: Number(x.n) || 0 }, () => (x.value === "PK" ? "K" : (x.value ?? x.label ?? "?"))));
}

const PLAYS: [string, string][] = [
  ["start", "You choose who plays"],
  ["best", "Your best count"],
  ["all", "Everyone counts"],
];

/** A draft's team (d-fantasy): the team as faces, On a team with its limit, Who scores each week, how many of them. */
export function TeamPart({ gm, spec, pg, onSpec, oneGame = false }: { gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void; oneGame?: boolean }) {
  const size = gm.changeStates(spec, "play", pg).find((c) => c.id === "size");
  if (!size) return null;
  const k = (id: string) => size.controls.find((x) => x.id === id);
  const each = Number(k("each")?.value ?? 3);
  const plays = String(k("plays")?.value ?? "all");
  const n = Number(k("n")?.value ?? each);
  const had = new Set(gm.check(spec, pg).problems);
  /** A value set, unless our check finds a problem the game didn't have: then it's said, and nothing changes. */
  const set = (id: string, v: unknown) => {
    // A smaller team brings who plays down with it (fitToLimits fits the count to the team).
    const next = gm.fitToLimits(gm.setControl(spec, "size", id, v, pg), pg).spec;
    const why = gm.check(next, pg).problems.find((x) => !had.has(x));
    if (why) return void toast.quiet(why);
    onSpec(next);
  };
  const eachK = k("each");
  const nK = k("n");
  // BACKLOG 471: one game's positions with a bench say who starts and who sits (your-way.tsx Positions): the choice is said there.
  const slotted = oneGame && Array.isArray((spec.count as { slots?: unknown } | undefined)?.slots);
  return (
    <section data-gallery-own-part data-setup-team className="overflow-hidden rounded-[14px] bg-secondary">
      <div className="px-3.5 pt-3">
        <PicTeam each={each} plays={plays} n={n} labels={needLabels(spec)} />
      </div>
      {/* Positions set (round e3x: your-way.tsx) say the team's size as their sum: the number once. */}
      {eachK && !(Array.isArray((spec.get as { needs?: unknown } | undefined)?.needs) && ((spec.get as { needs: unknown[] }).needs.length > 0)) && <CtlRow k={eachK} label="On a team" onSet={(v) => set("each", v)} />}
      {/* "each week" left out (round e3x): on one game there's no week; the choices say the weekly part themselves. On one game where
          everyone counts it's left out whole (a lineup for one game is a bench nobody needs): the team is the draft. */}
      {!(oneGame && plays === "all") && !slotted && (
        <div className="px-3.5 pb-1 pt-2">
          <PartLabel>Who scores</PartLabel>
          <Seg data="plays" label="Who scores" options={PLAYS} value={plays} onPick={(v) => set("plays", v)} />
        </div>
      )}
      {plays !== "all" && nK && !slotted && <CtlRow k={{ ...nK, range: [nK.range?.[0] ?? 1, Math.min(nK.range?.[1] ?? each, each)], limit: undefined }} label="How many of them" onSet={(v) => set("n", v)} />}
    </section>
  );
}

// ---------- how you get them ----------

const WAYS: { id: string; name: string; line: string }[] = [
  { id: "draw", name: "Out of a hat", line: "Nobody chooses; names are drawn for you" },
  { id: "blind", name: "Pick your own, in private", line: "Everyone picks; two of you can share one" },
  { id: "snake", name: "Draft in turns", line: "Nobody shares; the order snakes back" },
  { id: "auction", name: "Bids", line: "Points to bid with; the highest bid wins each" },
];

/** A way's settings: picking your own is shared; in turns and bids, nobody shares; a hat keeps its sharing. */
const waySets = (way: string, shared: boolean): [string, unknown][] => [
  ["order", way],
  ["own", way === "blind" ? "shared" : way === "draw" ? (shared ? "shared" : "exclusive") : "exclusive"],
];

/** How you get them (d-draftway): the way drawn, the ways as one choice; a way that cuts the team fits it, with Undo. */
export function DraftWayPart({ gm, spec, pg, onSpec, person }: { gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void; person: string }) {
  const draft = gm.changeStates(spec, "play", pg).find((c) => c.id === "draft");
  if (!draft) return null;
  const k = (id: string) => draft.controls.find((x) => x.id === id);
  const order = String(k("order")?.value ?? "snake");
  const shared = String(k("own")?.value ?? "shared") === "shared";
  const had = new Set(gm.check(spec, pg).problems);
  /** A way as the game would have it: its settings folded in, the team fitted to this couch and cast, or why it can't be. */
  const fitted = (sets: [string, unknown][]) => {
    const next = sets.reduce((s, [c, v]) => gm.setControl(s, "draft", c, v, pg), spec);
    const fit = gm.fitToLimits(next, pg);
    const why = gm.check(fit.spec, pg).problems.find((x) => !had.has(x)) ?? null;
    return { spec: fit.spec, fitted: fit.fitted, why };
  };
  const go = (sets: [string, unknown][], name: string) => {
    const r = fitted(sets);
    if (r.why) return void toast.quiet(`${name}: ${r.why}`);
    const was = spec;
    onSpec(r.spec);
    // The way's picture back in view (it's above the ways), so its change is seen.
    requestAnimationFrame(() => document.querySelector('[data-pic="draftway"]')?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    if (r.fitted.length) toast(r.fitted.map((f) => f.said).join("; "), { undo: () => onSpec(was) });
  };
  // A sport's bids only where it has a sheet for them (draft-words.ts bidsOn).
  const ctx = (pg as { ctx?: { stats?: unknown[]; sport?: string } }).ctx;
  const offered: string[] = waysNow(order, !ctx?.stats?.length || bidsOn(spec, ctx.sport));
  const items = WAYS.filter((w) => offered.includes(w.id)).map((w) => ({ ...w, why: w.id === order ? null : fitted(waySets(w.id, shared)).why }));
  const budget = k("budget");
  const short = k("short");
  return (
    <div className="flex flex-col">
      <div className="mb-2.5 rounded-[14px] bg-secondary px-3.5 pb-1 pt-3">
        <ChangePicture id="draft" v={(id) => k(id)?.value} spec={spec} />
      </div>
      <Ways data="draft" label="How you get them" value={order} items={items} onPick={(id) => id !== order && go(waySets(id, shared), WAYS.find((w) => w.id === id)!.name)} />
      {order === "auction" && (budget || short) && (
        <div className="mt-2.5 overflow-hidden rounded-[14px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border/70">
          {budget && <CtlRow k={budget} label="Everyone bids with" onSet={(v) => go([["budget", v]], "Bids")} />}
          {short && <CtlRow k={short} label="If bids leave a team short" onSet={(v) => go([["short", v]], "Bids")} />}
        </div>
      )}
      {order === "draw" && (
        <div className="mt-2.5 overflow-hidden rounded-[14px] bg-secondary">
          <CtlRow k={{ id: "own", label: `Can two of you be dealt the same ${person}?`, kind: "segment", options: [["exclusive", "Nobody shares"], ["shared", "Anyone can"]], def: "exclusive", more: false, value: shared ? "shared" : "exclusive" }} onSet={(v) => go([["own", v]], "Out of a hat")} />
        </div>
      )}
    </div>
  );
}

// ---------- a betting pool's top block ----------

/** A betting pool's bank (d-bank): the big number, what everyone starts with, the bonus bets each episode and the most from the bank
 *  each episode (the user, 2026-12-11), A guess can take, At zero (only without bonus bets); then the numbers worked through with the
 *  settings as they stand (gm.bankExample: a great night, never betting, an empty bank), so a setting's consequence is read, not guessed. */
export function BankTop({ gm, spec, pg, onSpec, ep = "episode" }: { gm: GM; spec: Spec; pg: PG; onSpec: (s: Spec) => void; ep?: string }) {
  const bank = gm.changeStates(spec, "bets", pg).find((c) => c.id === "bank");
  if (!bank?.on) return null;
  const k = (id: string) => bank.controls.find((x) => x.id === id);
  const start = Number(k("start")?.value ?? 100);
  const set = (id: string, v: unknown) => onSpec(gm.setControl(spec, "bank", id, v, pg));
  const startK = k("start");
  const ex = gm.bankExample(spec);
  const n = (x: number) => x.toLocaleString("en-US");
  return (
    <section data-gallery-own-part data-setup-bank className="mb-[22px]">
      <BankHero n={start} line={ex?.bonus ? `points each to start, and ${n(ex.bonus)} bonus bets each ${ep}` : "points each to bet with"} />
      {startK?.options && (
        <div className="mt-3">
          <PartLabel>Everyone starts with</PartLabel>
          <Seg data="bank-start" label="Everyone starts with" options={startK.options.map((o) => [String(o[0]), Number(o[0]) >= 1000 ? Number(o[0]).toLocaleString("en-US") : String(o[0])] as [string, string])} value={String(start)} onPick={(v) => set("start", Number(v))} />
        </div>
      )}
      <div className="mt-2.5 overflow-hidden rounded-[14px] bg-secondary">
        <Ctls controls={bank.controls.filter((x) => x.id !== "start")} labels={{ take: "Most on one bet", out: "At zero" }} onSet={set} />
      </div>
      {ex && (
        <ul data-bank-example className="mt-3 flex flex-col gap-1 px-1 text-detail leading-snug text-muted-foreground">
          {ex.great != null && (
            <li data-example="great">
              A great night: <b className="type-num text-foreground">+{n(ex.great)}</b>
              {ex.most === null && ex.start > 0 ? ", going all in" : ""}
            </li>
          )}
          <li data-example="never">
            Never bet: stay at <b className="type-num text-foreground">{n(ex.never)}</b>
            {ex.bonus ? "" : ", and you might win"}
          </li>
          {ex.bonus > 0 && <li data-example="empty">An empty bank still gets its bonus bets</li>}
        </ul>
      )}
    </section>
  );
}

/** A betting pool's Ways to bet, in its page (d-bank): the ways that go with the bank, each with its picture when on. */
export function WaysToBet({ gm, spec, pg, onPick, onSet }: { gm: GM; spec: Spec; pg: PG; onPick: (c: ChangeState) => void; onSet: (c: ChangeState, id: string, v: unknown) => void }) {
  // Only the ways that keep the bank (a parlay, a ticket): a stake, double or nothing or a pot is another kind of bet that takes the
  // bank's place, so it stays under More rules' Bets.
  const keeps = (c: ChangeState) => c.on || !!gm.changeStates(gm.applyChange(spec, c.id, pg), "bets", pg).find((x) => x.id === "bank")?.on;
  const states = gm.changeStates(spec, "bets", pg).filter((c) => c.id !== "bank" && c.id !== "nobets" && keeps(c));
  if (!states.length) return null;
  return (
    <section data-setup-ways-to-bet className="mt-[22px]">
      <PartLabel aside="turn on any">Ways to bet</PartLabel>
      <Group data="ways-to-bet">
        {states.map((c) => (
          <TRow key={c.id} c={c} onToggle={() => onPick(c)}>
            {c.controls.length > 0 && <PicAndCtls c={c} spec={spec} onSet={(id, v) => onSet(c, id, v)} />}
          </TRow>
        ))}
      </Group>
    </section>
  );
}

/** The couch's usual points an episode for one who counts, from the season's points as far as you've seen (never past your mark). */
export function perOneOf(stats: { cast?: { perEp?: (number | null)[] }[] } | null | undefined): number | null {
  const xs = (stats?.cast ?? []).flatMap((c) => (c.perEp ?? []).filter((x): x is number => typeof x === "number"));
  if (xs.length < 4) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** The pictures' context hook re-exported for the sheet. */
export { usePic };
