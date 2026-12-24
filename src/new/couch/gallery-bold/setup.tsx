"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpDown, Check, ChevronDown, ChevronRight, Coins, Hash, ListOrdered, Minus, Plus, Trophy, User, Users, X } from "lucide-react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Control, OwnQuestion, Spec } from "@/lib/game/start-gallery/index.js";
import { couchSays } from "@/lib/game/start-gallery/no-screen.js";
import type { CastStats } from "@/lib/game/cast-stats";
import { Face } from "../../show/parts";
import { FOCUS, PICKED } from "./parts";
import { epOf, say, type Input } from "./model";

// Start a game's setup, B2 of docs/PLAN-create-a-game.md (mock frames a-ou, a-ou-what, a-ou-ownwords, a-ou-rules, a-add, a-own,
// d-fantasy, d-qtwists, d-more): the parts a setup is built from, in one order, on the sheet's own surfaces (a part's group is
// bg-secondary over the bg-card sheet; a value a tap changes is a light lift; your own is dashed; the chosen is PICKED).
//
//   Part, Group, Row        a part's caps label; one connected group; a row that opens in place (▾) or a level (›), its value right
//   Sentence                a question as its sentence, each changeable part a slot that opens its row (decision 3)
//   QuestionSetup           the sentence's rows: what's counted (the show's, then your own words), about whom, the line with the last
//                           five you've seen drawn against it, asked when; then who settles it (decision 4)
//   QuestionList            a sheet of several: each a sentence with its kind's icon, the kind's word first (decision 18)
//   AddQuestionBody         Add a question: your own words first, then four kinds drawn as answers, More kinds (decision 5)
//   OwnQuestionBody         Your own question: the words, answered with, who settles it, asked, worth (decisions 4, 25 to 27)

type GM = typeof GalleryModule;
type Q = Record<string, unknown> & { ask?: string; answer?: string; line?: number; asked?: string; points?: number; own?: boolean; unit?: string; options?: string[]; settle?: Record<string, unknown> };

// ---------- the parts' surfaces ----------

/** A part's caps label, with a quiet aside on its right (mock .lab). */
export function PartLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="text-[12.5px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">{children}</span>
      {aside && <em className="text-detail font-semibold not-italic text-muted-foreground">{aside}</em>}
    </div>
  );
}

/** One connected group (mock .group): rows on one panel, hairlines between them. */
export function Group({ children, data, className = "" }: { children: ReactNode; data?: string; className?: string }) {
  return (
    <div data-setup-group={data} className={`overflow-hidden rounded-[14px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border/70 ${className}`}>
      {children}
    </div>
  );
}

/**
 * A setting as a row (mock .grow): its name, a line under it, its value right. `open` (true or false) makes it a row that opens in
 * place (▾, aria-expanded); `go` one that opens a level (›). Changed, it says so, with Undo beside it. `mark`: an icon in its tile, as
 * your page's settings have (settings/rows.tsx), for the setup's own list; its value steps back as theirs does.
 */
export function Row({ label, sub, value, open, go, onClick, data, changed, onUndo, control = false, mark }: { label: ReactNode; sub?: ReactNode; value?: ReactNode; open?: boolean; go?: boolean; onClick?: () => void; data: string; changed?: boolean; onUndo?: () => void; control?: boolean; mark?: ReactNode }) {
  // A value in words shrinks and wraps; a control (a stepper, a segment: `control`) keeps its own width.
  const plain = !control;
  const named = (
    <span className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug ${mark ? "text-body font-medium" : "text-row font-bold"}`}>
      {label}
      {changed && <em className="type-kicker tag-slide rounded-[2px] bg-quiet-tag px-1.5 not-italic text-quiet-tag-foreground">Changed</em>}
    </span>
  );
  const under = sub && <span className={`mt-px block text-detail leading-snug text-muted-foreground ${mark ? "" : "font-medium"}`}>{sub}</span>;
  const ends = (
    <>
      {open !== undefined && <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />}
      {go && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const inner = mark ? (
    // Its name and how it's set on one line; what else it could be under both, so three words at the right never fold it up small.
    <>
      <span aria-hidden className="grid size-8 flex-none place-items-center rounded-[5px] bg-foreground/[0.08]">
        {mark}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 shrink-0 max-w-[60%]">{named}</span>
          {value != null && plain && <span className="min-w-0 text-right text-row font-medium leading-snug text-muted-foreground">{value}</span>}
        </span>
        {under}
      </span>
      {value != null && !plain && <span className="flex-none font-bold">{value}</span>}
      {ends}
    </>
  ) : (
    <>
      <span className="min-w-0 shrink">
        {named}
        {under}
      </span>
      <span className={`ml-auto flex items-center gap-1 text-right font-bold leading-snug ${plain ? "min-w-0 max-w-[62%]" : "flex-none"}`}>
        {value != null && (plain ? <span className="min-w-0">{value}</span> : value)}
        {ends}
      </span>
    </>
  );
  if (!onClick)
    return (
      <div data-setup-row={data} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-1.5">
        {inner}
      </div>
    );
  return (
    <div className="flex items-stretch">
      <button type="button" data-setup-row={data} data-gallery-row={data} aria-expanded={open} onClick={onClick} className={`nd-press flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3.5 py-1.5 text-left ${FOCUS}`}>
        {inner}
      </button>
      {changed && onUndo && (
        <button type="button" data-setup-undo={data} onClick={onUndo} className={`-ml-1 flex-none pr-3.5 text-detail font-semibold underline decoration-1 underline-offset-[3px] ${FOCUS}`}>
          Undo
        </button>
      )}
    </div>
  );
}

/** What a row opens in place: under it, in the same group, a short fade and slide (off under reduced motion). */
export function Opened({ children, data }: { children: ReactNode; data?: string }) {
  return (
    <div data-setup-opened={data} className="px-3.5 pb-3.5 pt-1 animate-in fade-in slide-in-from-top-1.5 duration-200 motion-reduce:animate-none">
      {children}
    </div>
  );
}

/** One of a few (mock .seg): the chosen one lifted with a bone edge, never a white block. */
export function Seg<T extends string | number>({ options, value, onPick, label, cols, data }: { options: [T, string][]; value: T | null | undefined; onPick: (v: T) => void; label: string; cols?: number; data: string }) {
  return (
    <div role="radiogroup" aria-label={label} data-setup-seg={data} className="grid gap-[3px] rounded-[11px] bg-background p-[3px]" style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, name]) => {
        const on = v === value;
        return (
          <button key={String(v)} type="button" role="radio" aria-checked={on} data-option={String(v)} onClick={() => onPick(v)} className={`min-h-11 rounded-[9px] px-1.5 py-1 text-center text-[14.5px] font-bold leading-tight ${FOCUS} ${on ? PICKED : "text-muted-foreground"}`}>
            {name}
          </button>
        );
      })}
    </div>
  );
}

/** A number with − and + (mock .step): its grain (1 for counts, 5 for minutes), held to its range. */
export function Stepper({ value, onSet, step = 1, min = 0.5, max = 9999.5, unit, label, data }: { value: number; onSet: (v: number) => void; step?: number; min?: number; max?: number; unit?: string | null; label: string; data: string }) {
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  return (
    <span data-setup-stepper={data} className="flex flex-none items-center gap-1">
      <button type="button" aria-label={`Lower: ${label}`} disabled={value - step < min} onClick={() => onSet(Math.max(min, value - step))} className={`grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-35 ${FOCUS}`}>
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="flex min-w-[64px] items-baseline justify-center gap-0.5">
        <b aria-live="polite" className="type-caption text-[34px] leading-none tabular-nums">
          {fmt(value)}
        </b>
        {unit && <span className="text-body-small font-bold text-muted-foreground">{unit}</span>}
      </span>
      <button type="button" aria-label={`Raise: ${label}`} disabled={value + step > max} onClick={() => onSet(Math.min(max, value + step))} className={`grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-35 ${FOCUS}`}>
        <Plus className="size-4" aria-hidden />
      </button>
    </span>
  );
}

/** A radio list in a group's opened row (mock .pick): the chosen row lifted, its ring filled. */
export function Pick({ items, value, onPick, label, data }: { items: { id: string; name: ReactNode; aside?: ReactNode }[]; value: string | null; onPick: (id: string) => void; label: string; data: string }) {
  return (
    <div role="radiogroup" aria-label={label} data-setup-pick={data} className="overflow-hidden rounded-[12px] bg-background [&>*+*]:border-t [&>*+*]:border-border/70">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="radio" aria-checked={on} data-option={it.id} onClick={() => onPick(it.id)} className={`flex min-h-[50px] w-full items-center gap-2.5 px-3 py-1.5 text-left ${FOCUS} ${on ? "bg-foreground/[0.1]" : ""}`}>
            <span aria-hidden className={`size-5 flex-none rounded-full ${on ? "shadow-[inset_0_0_0_6px_var(--color-foreground)]" : "shadow-[inset_0_0_0_2px_var(--color-edge)]"}`} />
            <b className="min-w-0 font-bold leading-snug">{it.name}</b>
            {it.aside && <small className="ml-auto max-w-[36%] flex-none pl-2 text-right text-detail leading-snug text-muted-foreground">{it.aside}</small>}
          </button>
        );
      })}
    </div>
  );
}

/** Your own words typed into a list (mock .typein): a + and a field; Enter or Use sets them. */
function TypeIn({ placeholder, initial, onUse, data, label }: { placeholder: string; initial?: string; onUse: (w: string) => void; data: string; label: string }) {
  const [w, setW] = useState(initial ?? "");
  const ok = w.trim().length >= 3;
  return (
    <form
      data-setup-typein={data}
      className="flex min-h-[50px] items-center gap-2 px-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onUse(w.trim());
      }}
    >
      <Plus className="size-[18px] flex-none text-muted-foreground" aria-hidden />
      <textarea
        value={w}
        rows={1}
        onChange={(e) => setW(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (ok) onUse(w.trim());
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        maxLength={120}
        enterKeyHint="done"
        className="min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[15.5px] leading-snug outline-none [field-sizing:content] placeholder:text-muted-foreground"
      />
      {ok && (
        <button type="submit" className={`nd-press h-9 flex-none rounded-[9px] px-3 text-body-small font-extrabold ${PICKED} ${FOCUS}`}>
          Use it
        </button>
      )}
    </form>
  );
}

// ---------- a question's kind and who settles it ----------

/** A question's kind, as the sheet names it with its icon (decision 18): the word comes first in its line so the icon is learned. */
export function kindOfQuestion(q: Q): { word: string; icon: ReactNode } {
  const st = (q.settle ?? {}) as { take?: string; by?: string };
  const glyph = (t: string) => <b className="type-caption text-row leading-none tracking-[0.02em]">{t}</b>;
  if (q.own && q.answer === "choice") return { word: "Your answers", icon: glyph("A/B") };
  if (q.answer === "person") return st.take === "most" ? { word: "Who does it most", icon: <Trophy className="size-5" aria-hidden /> } : { word: "Who", icon: <User className="size-5" aria-hidden /> };
  if (q.answer === "yesNo") return { word: "Yes or no", icon: glyph("Y/N") };
  if (q.answer === "overUnder") return { word: "Over/under", icon: <ArrowUpDown className="size-5" aria-hidden /> };
  if (q.answer === "number" || q.answer === "choice") return { word: "How many", icon: <Hash className="size-5" aria-hidden /> };
  if (q.answer === "order" || q.answer === "confidence") return { word: "An order", icon: <ListOrdered className="size-5" aria-hidden /> };
  if (q.answer === "chips") return { word: "Chips", icon: <Coins className="size-5" aria-hidden /> };
  if (q.answer === "group") return { word: "Which", icon: <Users className="size-5" aria-hidden /> };
  if (q.answer === "split") return { word: "The vote split", icon: <Hash className="size-5" aria-hidden /> };
  if (q.answer === "pairs") return { word: "Who outlasts whom", icon: <Users className="size-5" aria-hidden /> };
  if (q.answer === "side") return { word: "Who wins", icon: <Trophy className="size-5" aria-hidden /> };
  return { word: "A question", icon: glyph("?") };
}

/** Who settles a question, in one line before Start (decision 4): research, the box score, or the couch (decision 26's rule). */
export function settleOf(q: Q, input: Input, alone: boolean): { by: "research" | "box" | "couch"; lead: string; rest: string } {
  const st = (q.settle ?? {}) as { by?: string; take?: string };
  if (st.by === "couch")
    return alone
      ? { by: "couch", lead: "Your own word settles it:", rest: ` you run the game, so what you say happened stands.` }
      : { by: "couch", lead: "The couch settles it:", rest: ` whoever runs the game says what happened, or two of you agree.` };
  if (input.sport || st.by === "final" || st.by === "stat") return { by: "box", lead: "The box score settles it", rest: ` at the final whistle, then everyone's told.` };
  if (st.by === "results" && st.take === "votes") return { by: "research", lead: "Research checks it", rest: ` from each ${input.ep}'s vote, then everyone's told.` };
  return { by: "research", lead: "Research checks it", rest: ` from each ${input.ep}'s recap, then everyone's told.` };
}

/** The who-settles line (mock .settle): teal tick for research or the box score, the couch's own plate for the couch's word. */
export function SettleLine({ by, lead, rest, alt, onAlt, data }: { by: "research" | "box" | "couch"; lead: ReactNode; rest: ReactNode; alt?: string | null; onAlt?: () => void; data?: string }) {
  const couch = by === "couch";
  return (
    <div data-settle={by} data-setup-settle={data} className={`flex items-start gap-2.5 rounded-[12px] px-3.5 py-3 text-[14.5px] leading-[1.4] ${couch ? "bg-secondary" : "bg-good/10"}`}>
      <span aria-hidden className={`mt-px grid size-[22px] flex-none place-items-center rounded-full ${couch ? "bg-foreground/[0.12] text-foreground" : "bg-good text-good-foreground"}`}>
        {couch ? <Users className="size-3.5" strokeWidth={2.75} /> : <Check className="size-3.5" strokeWidth={3.5} />}
      </span>
      <div className="min-w-0">
        <b className="font-bold">{lead}</b>
        {rest}
        {alt && onAlt && (
          <button type="button" data-settle-alt onClick={onAlt} className={`mt-1.5 block min-h-8 text-left text-detail text-muted-foreground underline decoration-edge decoration-1 underline-offset-[3px] ${FOCUS}`}>
            {alt}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- the line's evidence: the last five you've seen ----------

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 10) / 10;
};

/**
 * A counted question's per-episode counts, read from the season's stats as far as you've seen them (the stats read stops at your
 * mark: nothing here can spoil): votes against the one voted out, everyone's added up, or one person's. Null when the stats don't
 * count it (each one still in, a count nobody records).
 */
export function countsOf(q: Q, stats: CastStats | null | undefined, cast: { id: string; name: string }[] = []): { ep: number; n: number }[] | null {
  if (!stats || !stats.through || !Array.isArray(stats.cast)) return null;
  const st = (q.settle ?? {}) as { by?: string; take?: string; moment?: string; who?: string; about?: string };
  if (q.own || (q as { each?: string }).each === "person") return null;
  // Votes against the first voted out (decision 24), from research's sure vote record: a night nobody's voted out isn't there.
  if (st.by === "results" && st.take === "votes") return st.about === "votedOut" && stats.votes?.length ? stats.votes.map(([ep, n]) => ({ ep, n })) : null;
  const key = st.moment;
  if (!key || !stats.stats.some((s) => s.key === key)) return null;
  const named = st.who ? cast.find((c) => c.id === st.who)?.name : null;
  const who = named ? stats.cast.find((c) => c.name === named) : null;
  if (st.who && !who) return null;
  const unitsIn = (c: CastStats["cast"][number], ep: number) => c.events.filter((e) => e[0] === ep && e[1] === key).reduce((n, e) => n + (e[3] || 1), 0);
  const out: { ep: number; n: number }[] = [];
  for (let ep = Math.max(1, stats.from); ep <= stats.through; ep++) out.push({ ep, n: who ? unitsIn(who, ep) : stats.cast.reduce((n, c) => n + unitsIn(c, ep), 0) });
  return out.length ? out : null;
}

/** The last five drawn against the line (decision 3): bars, the line dashed across them, "2 of 5 went over". */
export function LastFive({ counts, line, input, label }: { counts: { ep: number; n: number; tag?: string }[]; line: number; input: Input; label: string }) {
  const last = counts.slice(-5);
  const over = last.filter((c) => c.n > line).length;
  // Scaled from just under the lowest, so a bar a little over the line clears it visibly (PFD's check: 6 against 5.5 read as on it).
  const lo = Math.max(0, Math.floor(Math.min(...last.map((c) => c.n), line)) - 1);
  const hi = Math.max(...last.map((c) => c.n), line) + 0.75;
  const H = 76;
  const h = (v: number) => 20 + ((v - lo) / (hi - lo || 1)) * (H - 20);
  return (
    <div data-setup-lastfive className="pt-1">
      <PartLabel aside={`${over} of ${last.length} went over`}>{label}</PartLabel>
      <div role="img" aria-label={`${last.map((c) => `${c.tag ? `Against ${c.tag}` : epOf(input, c.ep)} ${c.n}`).join(", ")}; the line ${line}`} className="relative flex h-[100px] items-end gap-1.5 pr-11">
        {last.map((c) => (
          <div key={c.ep} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1">
            <i style={{ height: h(c.n) }} className={`relative z-[1] flex w-full justify-center rounded-t-[5px] pt-1 text-detail font-extrabold not-italic tabular-nums transition-[height] duration-300 ${c.n > line ? "bg-foreground/[0.42] text-foreground" : "bg-foreground/[0.08] text-muted-foreground"}`}>
              {c.n}
            </i>
            <small className="h-4 text-center text-[11.5px] font-bold text-muted-foreground">{c.tag ?? epOf(input, c.ep, "tag")}</small>
          </div>
        ))}
        <div aria-hidden className="absolute left-0 right-11 z-0 border-t-2 border-dashed border-foreground/70 transition-[bottom] duration-300" style={{ bottom: 20 + h(line) }}>
          <span className="absolute -right-11 -top-[10px] w-10 text-right text-detail font-extrabold leading-[18px] tabular-nums">{line}</span>
        </div>
      </div>
    </div>
  );
}

// ---------- a question as its sentence ----------

/** A changeable part of the sentence: a light lift with ▾, or the line, outlined in bone. */
export function Slot({ children, onClick, open, line = false, data }: { children: ReactNode; onClick: () => void; open: boolean; line?: boolean; data: string }) {
  return (
    <button
      type="button"
      data-setup-slot={data}
      aria-expanded={open}
      onClick={onClick}
      className={`mx-px inline-flex min-h-[34px] items-center gap-0.5 rounded-[8px] py-0.5 align-[2px] text-[18px] font-extrabold leading-[1.25] ${line ? "px-2 tabular-nums outline-[1.5px] -outline-offset-[1.5px] outline-foreground" : "pl-[9px] pr-1.5 bg-foreground/[0.08]"} ${open ? "bg-foreground/[0.16]" : ""} ${FOCUS}`}
    >
      {children}
      {!line && <ChevronDown className={`size-[15px] flex-none text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />}
    </button>
  );
}

const optName = (k: Control | undefined, v: unknown) => (k?.options ?? []).find((o) => String(o[0]) === String(v))?.[1] ?? null;
const lc = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

/** Your own words over a line: "Minutes the endurance challenge lasts: over or under 45?" → its words. */
export const ownWhat = (ask: string) => ask.replace(/:\s*over or under.*$/i, "").replace(/\?$/, "").trim();

/**
 * A question's sentence (decision 3): each changeable part a slot. A counted question: [what's counted] [about whom]: over or under
 * [the line]? A question in your own words: [your words]: over or under [the line]? Any other: its words, as the engine says them.
 */
export function Sentence({ q, controls, input, open, onSlot, from }: { q: Q; controls: Control[]; input: Input; open: string | null; onSlot: (id: string) => void; from?: string | null }) {
  const k = (id: string) => controls.find((c) => c.id === id);
  const moment = k("moment");
  const about = k("about");
  const ou = q.answer === "overUnder" && typeof q.line === "number";
  const line = ou ? (
    <Slot line data="line" open={open === "line"} onClick={() => onSlot("line")}>
      {q.line}
    </Slot>
  ) : null;
  let body: ReactNode;
  if (q.own && ou) {
    body = (
      <>
        <Slot data="what" open={open === "what"} onClick={() => onSlot("what")}>
          {ownWhat(String(q.ask ?? ""))}
        </Slot>
        : over or under {line}
        {q.unit ? ` ${q.unit}` : ""}?
      </>
    );
  } else if (moment) {
    const st = (q.settle ?? {}) as { take?: string };
    const what = optName(moment, moment.value) ?? "It";
    const whom = about ? optName(about, about.value) : null;
    const everyone = !about || about.value === "all";
    const votes = moment.value === "votes";
    const whatSlot = (
      <Slot data="what" open={open === "what"} onClick={() => onSlot("what")}>
        {what}
      </Slot>
    );
    const whomSlot = about ? (
      <Slot data="about" open={open === "about"} onClick={() => onSlot("about")}>
        {everyone ? "everyone, added up" : whom ? (about.value === "votedOut" || about.value === "each" ? lc(whom) : whom) : "everyone"}
      </Slot>
    ) : null;
    const by = votes ? null : everyone ? null : ", by";
    if (ou)
      body = (
        <>
          {whatSlot}
          {by}
          {whomSlot ? <> {whomSlot}</> : null}: over or under {line}
          {votes ? "" : " times"}?
        </>
      );
    else if (st.take === "happened")
      body = (
        <>
          Does it happen: {whatSlot}
          {by}
          {whomSlot ? <> {whomSlot}</> : null}?
        </>
      );
    else
      body = (
        <>
          How many times: {whatSlot}
          {by}
          {whomSlot ? <> {whomSlot}</> : null}?
        </>
      );
  } else body = <>{say(String(q.ask ?? ""), input.nouns, true)}</>;
  return (
    <div data-setup-sentence className="rounded-[16px] bg-secondary p-4 text-[21px] font-bold leading-[1.55]">
      {body}
      {from && <span className="mt-2 block text-detail font-medium leading-snug text-muted-foreground">From your words: &ldquo;{from}&rdquo;</span>}
    </div>
  );
}

// ---------- a question's setup ----------

/** "Usually 4": the median of what you've seen, said under the line and beside each counted moment. */
function usualWords(counts: { n: number }[] | null, input: Input, votes: boolean): string | null {
  const m = median((counts ?? []).map((c) => c.n));
  if (m == null) return null;
  if (m === 0) return votes ? "Usually none" : "Rarely";
  return votes ? `Usually ${m} against the one voted out` : `Usually ${m} ${input.ep === "episode" ? "an" : "a"} ${input.ep}`;
}
/** The same, short, beside a moment's name in the list ("Usually 6"). */
function usualShort(counts: { n: number }[] | null): string | null {
  const m = median((counts ?? []).map((c) => c.n));
  return m == null ? null : m === 0 ? "Rarely" : `Usually ${m}`;
}

export interface QuestionSetupProps {
  gm: GM;
  spec: Spec;
  index: number;
  input: Input;
  stats: CastStats | null | undefined;
  /** The episodes it can be asked in (the game's span), drawn under Asked; `more`: on to a finale whose number isn't known yet. */
  episodes: { list: number[]; more: boolean } | null;
  alone: boolean;
  from?: string | null;
  onSpec: (s: Spec) => void;
  /** Your own words for what's counted: the question becomes your own over/under, settled by the couch (decision 3's Something else). */
  onOwnWhat: (words: string) => void;
  /** The question's own words again, back from your own (a listed moment picked): the season's first counted moment. */
  onAsk?: (moment: string) => void;
}

/** A question's sentence and its rows (a-ou): one row open at a time, each value kept when it closes; who settles it under them. */
export function QuestionSetup(p: QuestionSetupProps) {
  const { gm, spec, index, input } = p;
  const pg = input.pg;
  const q = ((Array.isArray(spec.ask) ? spec.ask : [])[index] ?? {}) as Q;
  const controls = gm.questionControls(q, pg);
  const [open, setOpen] = useState<string | null>(null);
  const [allMoments, setAllMoments] = useState(false);
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id));
  /** A slot tapped: its row opens in place and comes into view under the sentence (the journey's Interaction). */
  const fromSlot = (id: string) => {
    const opening = open !== id;
    toggle(id);
    if (opening) requestAnimationFrame(() => document.querySelector(`[data-setup-row="${id}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  const k = (id: string) => controls.find((c) => c.id === id);
  const set = (id: string, v: unknown) => {
    let next = gm.setQuestion(spec, index, id, v, pg);
    // Your own words keep their words; the line in them follows the stepper.
    if (q.own && id === "line") {
      const list = (Array.isArray(next.ask) ? next.ask : []) as Q[];
      const nq = list[index];
      next = { ...next, ask: list.map((x, i) => (i === index ? { ...nq, ask: String(nq.ask ?? "").replace(/over or under [\d.]+/i, `over or under ${nq.line}`) } : x)) };
    }
    p.onSpec(next);
  };
  const moment = k("moment");
  const about = k("about");
  const lineK = k("line");
  const ways = k("ways");
  const ou = q.answer === "overUnder" && typeof q.line === "number";
  const votes = moment?.value === "votes";
  const counts = countsOf(q, p.stats, pg.cast);
  const usual = q.own ? null : usualWords(counts, input, !!votes && (q.settle as { about?: string } | undefined)?.about === "votedOut");
  // Each counted moment's usual, from what you've seen, beside its name in the list.
  const usualOf = (id: string) => {
    const probe: Q = { ...q, own: false, settle: id === "votes" ? { by: "results", take: "votes", about: (q.settle as { about?: string })?.about } : { by: "moment", moment: id, take: "count" } };
    return usualShort(countsOf(probe, p.stats, pg.cast));
  };
  // The show's counted moments, the votes first, then the ones that happen most in what you've seen (so the list leads with what
  // makes a good line), then the rest in the rulebook's order.
  const often = (id: string) => (id === "votes" ? Infinity : (countsOf({ ...q, own: false, settle: { by: "moment", moment: id, take: "count" } }, p.stats, pg.cast) ?? []).reduce((n, c) => n + c.n, 0));
  const momentItems = (moment?.options ?? []).map((o, i) => ({ id: String(o[0]), name: o[1], n: often(String(o[0])), i })).sort((a, b) => b.n - a.n || a.i - b.i);
  const shown = allMoments ? momentItems : momentItems.slice(0, 6);
  const asked = k("asked");
  const askedValue = String(asked?.value ?? q.asked ?? "once");
  const askedOpts: [string, string][] = [
    ["each", `Each ${input.ep}`],
    ["once", "Once"],
  ];
  const s = settleOf(q, input, p.alone);
  const aboutItems = (about?.options ?? []).filter((o) => !String(o[0]).startsWith("who:")).map((o) => ({ id: String(o[0]), name: o[1] }));
  const people = (about?.options ?? []).filter((o) => String(o[0]).startsWith("who:"));
  return (
    <div data-setup-question={index} className="flex flex-col">
      <Sentence q={q} controls={controls} input={input} open={open} onSlot={(id) => (id === "line" ? document.querySelector("[data-setup-stepper=line]")?.scrollIntoView({ block: "center", behavior: "smooth" }) : fromSlot(id))} from={p.from} />
      <Group data="question" className="mt-2.5">
        {(moment || q.own) && (
          <Row data="what" label="What's counted" value={q.own ? ownWhat(String(q.ask ?? "")) : optName(moment, moment?.value) ?? "Pick one"} open={open === "what"} onClick={() => toggle("what")} />
        )}
        {open === "what" && (
          <Opened data="what">
            <div className="overflow-hidden rounded-[12px] bg-background">
              {momentItems.length > 0 && (
                <Pick
                  data="what"
                  label="What's counted"
                  value={q.own ? null : String(moment?.value ?? "")}
                  items={shown.map((it) => ({ id: it.id, name: it.name, aside: usualOf(it.id) }))}
                  onPick={(id) => {
                    if (q.own) p.onAsk?.(id);
                    else set("moment", id);
                  }}
                />
              )}
              {momentItems.length > 6 && (
                <button type="button" data-setup-more-moments onClick={() => setAllMoments(!allMoments)} className={`flex min-h-11 w-full items-center gap-1 border-t border-border/70 px-3 text-body-small font-semibold text-muted-foreground ${FOCUS}`}>
                  {allMoments ? "Fewer" : `${momentItems.length - 6} more of ${input.show}'s moments`}
                  <ChevronDown className={`size-4 transition-transform ${allMoments ? "rotate-180" : ""}`} aria-hidden />
                </button>
              )}
              {/* Your own words for what's counted: the couch's word alone can settle those (no-screen.js). */}
              {couchSays && <div className="border-t border-border/70">
                <TypeIn data="own-what" label="Something else: say what's counted" placeholder="Something else: say what's counted" initial={q.own ? ownWhat(String(q.ask ?? "")) : ""} onUse={(w) => p.onOwnWhat(w)} />
              </div>}
            </div>
          </Opened>
        )}
        {about && !q.own && <Row data="about" label="About" value={optName(about, about.value) ?? "Everyone, added up"} open={open === "about"} onClick={() => toggle("about")} />}
        {open === "about" && about && (
          <Opened data="about">
            <Pick data="about" label="About" value={String(about.value ?? "all")} items={aboutItems} onPick={(id) => set("about", id)} />
            {people.length > 0 && (
              <>
                <p className="mb-2 mt-3 text-detail font-semibold text-muted-foreground">Or one of them</p>
                <div className="flex flex-wrap gap-1.5">
                  {people.map((o) => {
                    const on = String(o[0]) === String(about.value);
                    return (
                      <button key={String(o[0])} type="button" aria-pressed={on} data-option={String(o[0])} onClick={() => set("about", o[0])} className={`inline-flex min-h-10 items-center rounded-full px-3 text-body-small font-semibold ${FOCUS} ${on ? PICKED : "bg-background"}`}>
                        {o[1]}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </Opened>
        )}
        {ou && lineK && (
          <Row control data="line" label="The line" sub={usual ?? (q.own ? "A half, so nobody pushes" : null)} value={<Stepper data="line" label="The line" value={Number(q.line)} step={q.unit === "minutes" ? 5 : 1} unit={q.own ? q.unit ?? null : null} onSet={(v) => set("line", v)} />} />
        )}
        {ou && counts && (
          <Opened data="lastfive">
            <LastFive counts={counts} line={Number(q.line)} input={input} label={`Last ${Math.min(5, counts.length)} you've seen`} />
          </Opened>
        )}
        {/* docs/PLAN-at-risk.md: a guess at who goes home, on a show with two or more ways to leave. */}
        {ways && (
          <div data-setup-row="ways" className="px-3.5 py-2.5">
            <PartLabel>{ways.label}</PartLabel>
            <Seg data="ways" label={ways.label} options={(ways.options ?? []).map((o) => [String(o[0]), o[1]] as [string, string])} value={String(ways.value ?? "all")} onPick={(v) => set("ways", v)} />
          </div>
        )}
        {asked && (
          <Row control data="asked" label="Asked" value={<span className="block w-[228px]"><Seg data="asked" label="Asked" options={askedOpts} value={askedValue === "each" ? "each" : "once"} onPick={(v) => set("asked", v)} /></span>} />
        )}
        {asked && p.episodes && (p.episodes.list.length > 1 || p.episodes.more) && (
          <Opened data="asked">
            <AskedEpisodes episodes={p.episodes.list} more={p.episodes.more} each={askedValue === "each"} input={input} />
          </Opened>
        )}
      </Group>
      <div className="mt-2.5">
        <SettleLine data="question" by={s.by} lead={q.own && s.by === "couch" ? "Recaps don't count this." : s.lead} rest={q.own && s.by === "couch" ? ` ${s.lead}${s.rest}` : s.rest} />
      </div>
    </div>
  );
}

/** When it's asked, drawn: the episodes it runs, each one asked lit (Each episode), or only the first (Once). */
function AskedEpisodes({ episodes, more, each, input }: { episodes: number[]; more: boolean; each: boolean; input: Input }) {
  const shown = episodes.slice(0, 12);
  return (
    <div data-setup-asked-eps>
      <div className="flex flex-wrap gap-1">
        {shown.map((e, i) => {
          const lit = each || i === 0;
          return (
            <span key={e} className={`type-caption grid h-8 min-w-9 flex-1 place-items-center rounded-[7px] text-row tabular-nums ${lit ? "bg-foreground/[0.28] text-foreground" : "bg-foreground/[0.06] text-muted-foreground"}`}>
              {e}
            </span>
          );
        })}
        {more && <span className={`type-caption grid h-8 flex-[2] place-items-center rounded-[7px] px-2 text-row ${each ? "bg-foreground/[0.28] text-foreground" : "bg-foreground/[0.06] text-muted-foreground"}`}>Finale</span>}
      </div>
      <p className="mt-2 text-detail text-muted-foreground">{each ? (more ? `Asked before each ${input.ep}, ${epOf(input, episodes[0])} to the finale` : `Asked before each of ${episodes.length} ${input.eps}`) : `Asked once, before ${epOf(input, episodes[0])}; settled when it's known`}</p>
    </div>
  );
}

// ---------- a sheet of questions ----------

/** A sheet that mixes kinds (d-qtwists): each question its sentence, its kind's icon and word first, then when and its worth. */
export function QuestionList({ asks, input, onOpen, staked, skip }: { asks: Q[]; input: Input; onOpen: (i: number) => void; staked: boolean; skip?: (q: Q) => boolean }) {
  return (
    <Group data="questions">
      {asks.map((q, i) => {
        if (skip?.(q)) return null;
        const kk = kindOfQuestion(q);
        const couch = (q.settle as { by?: string } | undefined)?.by === "couch";
        return (
          <button key={String(q.id ?? i)} type="button" data-setup-q={i} onClick={() => onOpen(i)} className={`nd-press flex min-h-[58px] w-full items-center gap-3 px-3.5 py-2.5 text-left ${FOCUS}`}>
            <span aria-hidden className="grid size-11 flex-none place-items-center rounded-[10px] bg-foreground/[0.08]">
              {kk.icon}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-bold leading-snug">{say(String(q.ask ?? ""), input.nouns, true)}</b>
              <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
                <b className="font-bold text-foreground">{kk.word}</b> · {q.asked === "each" ? `each ${input.ep}` : "once"} · {staked && !Number(q.points) ? "staked" : `${Number(q.points ?? 0)} ${Number(q.points) === 1 ? "point" : "points"}`}
                {couch ? " · the couch settles it" : ""}
              </small>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        );
      })}
    </Group>
  );
}

/** The dashed + button under a game's questions (mock .addq). */
export function AddButton({ children, onClick, data, disabled }: { children: ReactNode; onClick: () => void; data: string; disabled?: string | null }) {
  return (
    <button type="button" data-setup-add={data} onClick={onClick} disabled={!!disabled} title={disabled ?? undefined} className={`nd-press mt-2.5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[12px] font-bold outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-40 ${FOCUS}`}>
      <Plus className="size-5" aria-hidden />
      {children}
    </button>
  );
}

// ---------- Add a question ----------

const LIFTED = "bg-foreground/[0.08]";
function Blocks({ words }: { words: string[] }) {
  return (
    <span className="flex gap-1.5" aria-hidden>
      {words.map((w) => (
        <b key={w} className={`type-caption grid h-[34px] place-items-center rounded-[8px] px-2.5 text-[18px] ${LIFTED}`}>
          {w}
        </b>
      ))}
    </span>
  );
}

/**
 * Add a question (a-add, decision 5): in your words first (Next opens Your own question with them), then four kinds drawn as their
 * answer, then the rest under More kinds. A tap adds with Undo and opens what it added; the same question twice opens the one there.
 */
export function AddQuestionBody({ gm, input, people, onOwn, onKind }: { gm: GM; input: Input; people: { name: string; photo: string | null }[]; onOwn: (words: string) => void; onKind: (id: string) => void }) {
  const [w, setW] = useState("");
  const [more, setMore] = useState(false);
  const kinds = gm.questionKindsFor(input.pg);
  const firstMoment = input.pg.moments.find((m) => m.label)?.label ?? null;
  const four = (["out", "happens", "ou", "count"] as const).map((id) => kinds.find((x) => x.id === id)).filter(Boolean) as typeof kinds;
  const rest = kinds.filter((x) => !four.includes(x));
  const draw = (id: string): { art: ReactNode; name: string; line: string | null } => {
    if (id === "out")
      return {
        art: (
          <span className="flex items-center gap-1.5">
            <span className="flex">
              {people.slice(0, 2).map((x, i) => (
                <span key={x.name} className={`relative size-[34px] overflow-hidden rounded-full ${LIFTED} shadow-[0_0_0_2px_var(--color-secondary)] ${i ? "-ml-1.5" : ""}`}>
                  <Face src={x.photo} name={x.name} loading="lazy" className="size-full object-cover object-[50%_18%] text-detail" />
                </span>
              ))}
            </span>
            <b className="type-caption text-[22px] text-muted-foreground">?</b>
          </span>
        ),
        name: "Who goes home",
        line: null,
      };
    if (id === "happens") return { art: <Blocks words={["YES", "NO"]} />, name: "Does it happen", line: firstMoment };
    if (id === "ou")
      return {
        art: (
          <span className={`type-caption inline-flex h-[52px] items-center gap-0.5 rounded-[8px] pl-3 pr-2 text-[30px] tabular-nums ${LIFTED}`}>
            1.5
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </span>
        ),
        name: "Over/under",
        line: "On anything counted",
      };
    return { art: <Blocks words={["0", "1", "2+"]} />, name: "How many", line: null };
  };
  const ok = w.trim().length >= 3;
  return (
    <div data-setup-addq className="flex flex-col">
      {canOwn(input) && (
      <>
      <PartLabel>In your words</PartLabel>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onOwn(w.trim());
        }}
        className={`flex h-[52px] items-center gap-2.5 rounded-[12px] pl-3.5 pr-2 outline-[1.5px] -outline-offset-[1.5px] ${w ? "outline-foreground" : "outline-edge/70 focus-within:outline-foreground"}`}
      >
        <Plus className="size-5 flex-none text-muted-foreground" aria-hidden />
        <input data-setup-own-q value={w} onChange={(e) => setW(e.target.value)} placeholder="Write your own question" aria-label="Write your own question" maxLength={199} enterKeyHint="next" className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
        {ok && (
          <button type="submit" data-setup-own-next className={`nd-press h-[38px] flex-none rounded-[9px] px-3.5 text-[14.5px] font-extrabold ${PICKED} ${FOCUS}`}>
            Next
          </button>
        )}
      </form>
      <p className="mt-2 text-[14.5px] leading-snug text-muted-foreground">{couchSays ? <>Yes or no, a number, a {input.nouns.person}: you choose how it&rsquo;s answered next.</> : <>Answered yes or no, or with a {input.nouns.person}. Next, you say which of the show&rsquo;s moments it&rsquo;s about.</>}</p>
      </>
      )}
      <div className={canOwn(input) ? "mt-[22px]" : ""}>
        {canOwn(input) && <PartLabel>Or start from one</PartLabel>}
        <div className="grid grid-cols-2 gap-2.5">
          {four.map((kd) => {
            const d = draw(kd.id);
            return (
              <button key={kd.id} type="button" data-setup-kind={kd.id} onClick={() => onKind(kd.id)} aria-label={d.line ? `${d.name}: ${d.line}` : d.name} className={`nd-press flex min-h-[164px] min-w-0 flex-col rounded-[16px] bg-secondary p-3.5 text-left transition-transform active:scale-[0.98] ${FOCUS}`}>
                <span className="flex h-[60px] items-center" aria-hidden>
                  {d.art}
                </span>
                <b className="mt-2.5 text-[17px] font-extrabold leading-[1.15]">{d.name}</b>
                {d.line && <span className="mt-[3px] line-clamp-2 text-detail leading-[1.3] text-muted-foreground">{d.line}</span>}
              </button>
            );
          })}
        </div>
        {rest.length > 0 && (
          <>
            <button type="button" data-setup-more-kinds aria-expanded={more} onClick={() => setMore(!more)} className={`nd-press mt-1.5 flex min-h-[52px] w-full items-center justify-center gap-1 px-2 text-center font-bold text-foreground/80 ${FOCUS}`}>
              <span>{more ? "Fewer kinds" : `More kinds: ${rest.slice(0, 3).map((x) => lc(x.name)).join(", ")}`}</span>
              <ChevronDown className={`size-4 flex-none transition-transform ${more ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {more && (
              <Group data="more-kinds" className="animate-in fade-in slide-in-from-top-1.5 duration-200 motion-reduce:animate-none">
                {rest.map((kd) => {
                  const kk = kindOfQuestion({ answer: kd.answer, settle: kd.settle });
                  return (
                    <button key={kd.id} type="button" data-setup-kind={kd.id} onClick={() => onKind(kd.id)} className={`nd-press flex min-h-[54px] w-full items-center gap-3 px-3.5 py-2 text-left ${FOCUS}`}>
                      <span aria-hidden className="grid size-10 flex-none place-items-center rounded-[10px] bg-foreground/[0.08]">
                        {kk.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block font-bold leading-snug">{kd.name}</b>
                        <small className="block text-detail text-muted-foreground">{kk.word} · {kd.asked === "each" ? `each ${input.ep}` : "once"}</small>
                      </span>
                      <Plus className="size-4 flex-none text-muted-foreground" aria-hidden />
                    </button>
                  );
                })}
              </Group>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Your own question ----------

export interface OwnDraft {
  words: string;
  answer: "yesNo" | "overUnder" | "person" | "choice";
  line: number;
  unit: "minutes" | "votes" | "times" | null;
  options: string[];
  by: "couch" | "research";
  moment: string | null;
  /** The moment is one they chose, so their words no longer change it. */
  picked?: boolean;
  asked: "each" | "once";
  points: number;
}
export const NEW_OWN: OwnDraft = { words: "", answer: "yesNo", line: 2.5, unit: null, options: ["", ""], by: "couch", moment: null, asked: "each", points: 1 };

/** The season's moments research answers, each a thing your own question can be about. */
const answered = (input: Input) => (input.sport ? [] : input.pg.moments.filter((m) => m.label && m.answeredBy !== "couch"));

/** Whether somebody can ask their own question here: something has to settle it, the couch's word or one of the show's moments. */
export const canOwn = (input: Input) => couchSays || answered(input).length > 0;

/** Your own question opened on these words: about the moment they sound like, where only research can settle it. */
export const ownDraftOf = (words: string, input: Input): OwnDraft => ({ ...NEW_OWN, words, ...(couchSays ? {} : { by: "research" as const, moment: matchMoment(words, answered(input)) }) });

/** The draft as the catalog's own question (ownQuestion's options). */
export function ownOptions(d: OwnDraft): OwnQuestion {
  return {
    answer: d.answer,
    ...(d.answer === "overUnder" ? { line: d.line, ...(d.unit ? { unit: d.unit } : {}) } : {}),
    ...(d.answer === "choice" ? { options: d.options.map((x) => x.trim()).filter(Boolean) } : {}),
    asked: d.asked,
    points: d.points,
    by: d.by,
    ...(d.by === "research" && d.moment ? { moment: d.moment } : {}),
  };
}

/** The season's moment that best matches your words (shared words, longest first), for "Ask research instead". */
function matchMoment(words: string, moments: { id: string; label?: string }[]): string | null {
  const ws = new Set(words.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.replace(/(ies|es|s|ed|ing)$/, "")));
  let best: { id: string; n: number } | null = null;
  for (const m of moments) {
    const n = String(m.label ?? "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && ws.has(w.replace(/(ies|es|s|ed|ing)$/, ""))).length;
    if (n && (!best || n > best.n)) best = { id: m.id, n };
  }
  return best?.id ?? null;
}

/**
 * Your own question (a-own; decisions 4, 25 to 27): the words, answered with (Yes or no, Over/under with its line and unit, a person,
 * your answers), who settles it said before Start (the couch's word by default; research through one of the show's moments, for an
 * answer research can give), asked and worth. `foot` is the level's: Start for a new game, Add it for a game being set up.
 */
export function OwnQuestionBody({ draft, setDraft, input, alone, why }: { draft: OwnDraft; setDraft: (d: OwnDraft) => void; input: Input; alone: boolean; why: string | null }) {
  const [picking, setPicking] = useState(false);
  const [allOf, setAllOf] = useState(false);
  const moments = answered(input);
  // Settled by research alone, the moment follows the words until they choose one.
  const set = (x: Partial<OwnDraft>) => setDraft({ ...draft, ...x, ...(!couchSays && x.words !== undefined && !draft.picked ? { moment: matchMoment(x.words, moments) } : {}) });
  const canResearch = !input.sport && moments.length > 0 && (draft.answer === "yesNo" || draft.answer === "person");
  const person = input.sport ? "A player" : `A ${input.nouns.person}`;
  const kinds: [OwnDraft["answer"], string][] = [
    ["yesNo", "Yes or no"],
    ...(couchSays ? [["overUnder", "Over/under"] as [OwnDraft["answer"], string]] : []),
    ["person", person],
    ...(couchSays ? [["choice", "Your answers"] as [OwnDraft["answer"], string]] : []),
  ];
  const listed = [...moments.filter((m) => m.id === draft.moment && !draft.picked), ...moments.filter((m) => m.id !== draft.moment || draft.picked)];
  const at = listed.findIndex((m) => m.id === draft.moment);
  const shown = allOf || couchSays || at >= 6 ? listed : listed.slice(0, 6);
  const research = draft.by === "research" && draft.moment ? moments.find((m) => m.id === draft.moment) : null;
  const couchRule = alone ? "Your own word settles it:" : "The couch settles it:";
  const couchRest = alone ? " you run the game, so what you say happened stands." : " whoever runs the game says what happened, or two of you agree.";
  const unitList: [string, string][] = [
    ["minutes", "minutes"],
    ["votes", "votes"],
    ["times", "times"],
    ["", "no unit"],
  ];
  return (
    <div data-setup-own className="flex flex-col">
      <PartLabel>The question</PartLabel>
      <label className={`flex h-[52px] items-center rounded-[12px] px-3.5 outline-[1.5px] -outline-offset-[1.5px] ${draft.words ? "outline-foreground" : "outline-edge/70 focus-within:outline-foreground"}`}>
        <input data-setup-own-text value={draft.words} onChange={(e) => set({ words: e.target.value })} placeholder={input.sport ? "Does a fan run onto the field?" : couchSays ? "Does someone cry?" : "Ask it your way"} aria-label="Your question" maxLength={199} className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
      </label>
      <div className="mt-[22px]">
        <PartLabel>Answered with</PartLabel>
        <Seg
          data="own-kind"
          label="Answered with"
          cols={2}
          options={kinds}
          value={draft.answer}
          onPick={(v) => set({ answer: v, points: v === "yesNo" ? 1 : 2, ...(v === "overUnder" || v === "choice" ? { by: "couch", moment: null } : {}) })}
        />
        {draft.answer === "overUnder" && (
          <Group data="own-line" className="mt-2.5">
            <Row control data="own-line" label="The line" sub="A half, so nobody pushes" value={<Stepper data="own-line" label="The line" value={draft.line} step={draft.unit === "minutes" ? 5 : 1} unit={draft.unit} onSet={(v) => set({ line: v })} />} />
            <Opened data="own-unit">
              <Seg data="own-unit" label="It counts in" options={unitList} value={draft.unit ?? ""} onPick={(v) => set({ unit: (v || null) as OwnDraft["unit"], line: v === "minutes" && draft.line < 5 ? 45.5 : draft.line })} />
            </Opened>
          </Group>
        )}
        {draft.answer === "choice" && (
          <Group data="own-answers" className="mt-2.5">
            {draft.options.map((o, i) => (
              <div key={i} className="flex min-h-[50px] items-center gap-2 px-3.5">
                <span className="type-caption w-5 flex-none text-row text-muted-foreground">{String.fromCharCode(65 + i)}</span>
                <input data-setup-own-option={i} value={o} onChange={(e) => set({ options: draft.options.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={i === 0 ? "Under 45 minutes" : i === 1 ? "Over 45 minutes" : "Another answer"} aria-label={`Answer ${i + 1}`} maxLength={60} className="h-11 min-w-0 flex-1 bg-transparent text-[15.5px] outline-none placeholder:text-muted-foreground" />
                {draft.options.length > 2 && (
                  <button type="button" aria-label={`Take off answer ${i + 1}`} onClick={() => set({ options: draft.options.filter((_, j) => j !== i) })} className={`grid size-9 flex-none place-items-center text-muted-foreground ${FOCUS}`}>
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            ))}
            {draft.options.length < 6 && (
              <button type="button" data-setup-own-add-option onClick={() => set({ options: [...draft.options, ""] })} className={`flex min-h-[50px] w-full items-center gap-2 px-3.5 text-left font-semibold text-muted-foreground ${FOCUS}`}>
                <Plus className="size-4" aria-hidden /> Another answer
              </button>
            )}
          </Group>
        )}
      </div>
      <div className="mt-[22px]">
        <PartLabel aside={couchSays && research ? "through the show's moment" : null}>{couchSays ? "Who settles it" : "What it's about"}</PartLabel>
        {!couchSays ? null : research ? (
          <SettleLine data="own" by="research" lead="Research checks it" rest={` after each ${input.ep}: your words, read as the show's "${research.label}". If one can't be settled, nobody scores it.`} alt="Let the couch settle it instead" onAlt={() => set({ by: "couch", moment: null })} />
        ) : (
          <SettleLine
            data="own"
            by="couch"
            lead={input.sport ? "ESPN doesn't record this," : couchRule}
            rest={input.sport ? ` so the couch settles it:${couchRest.replace(/^ /, " ")}` : couchRest}
            alt={canResearch ? "Ask research instead" : null}
            onAlt={() => {
              const m = matchMoment(draft.words, moments);
              if (m) set({ by: "research", moment: m });
              else setPicking(true);
            }}
          />
        )}
        {(!couchSays || ((picking || research) && canResearch)) && (
          <div className={couchSays ? "mt-2.5" : ""}>
            <p className="mb-2 text-detail leading-snug text-muted-foreground">{couchSays ? <>Research answers the show&rsquo;s own moments. Which one is your question?</> : <>We look for these after each {input.ep}. Which one answers your question?</>}</p>
            <Pick
              data="own-moment"
              label="Which of the show's moments"
              value={draft.moment}
              items={shown.map((m) => ({ id: m.id, name: String(m.label) }))}
              onPick={(id) => {
                set({ by: "research", moment: id, picked: true });
                setPicking(false);
              }}
            />
            {shown.length < listed.length && (
              <button type="button" data-setup-own-more-moments onClick={() => setAllOf(true)} className={`flex min-h-11 w-full items-center gap-1 px-3 text-body-small font-semibold text-muted-foreground ${FOCUS}`}>
                {listed.length - shown.length} more of {input.show}&rsquo;s moments
                <ChevronDown className="size-4" aria-hidden />
              </button>
            )}
            {!couchSays && research && <div className="mt-2.5"><SettleLine data="own" by="research" lead="Research checks it" rest={` after each ${input.ep}, by "${research.label}". If it can't be sure, nobody scores it.`} /></div>}
          </div>
        )}
      </div>
      <Group data="own-more" className="mt-[22px]">
        <Row control data="own-asked" label="Asked" value={<span className="block w-[228px]"><Seg data="own-asked" label="Asked" options={[["each", `Each ${input.ep}`], ["once", "Once"]]} value={draft.asked} onPick={(v) => set({ asked: v as OwnDraft["asked"] })} /></span>} />
        <Row control data="own-worth" label="Worth" value={<Stepper data="own-worth" label="Worth" value={draft.points} min={1} max={10} unit={draft.points === 1 ? "point" : "points"} onSet={(v) => set({ points: Math.round(v) })} />} />
      </Group>
      {why && draft.words.trim().length >= 3 && <p data-setup-own-why className="mt-2.5 text-detail text-muted-foreground">{why}</p>}
    </div>
  );
}
