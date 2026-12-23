"use client";

import { useMemo, useRef, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { ArrowUpDown, Check, ChevronDown, ChevronRight, Info, Plus, Shuffle, Sparkles, User, X } from "lucide-react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import * as Menu from "@/lib/game/start-gallery/menu.js";
import * as Explain from "@/lib/game/start-gallery/explain.js";
import type { CastStat } from "@/lib/game/cast-stats";
import { useRoster, useSeasonStats, type WizardOptions } from "../../data";
import { Face } from "../../show/parts";
import { TeamMark } from "../../sports/parts";
import { Pictogram } from "./icons";
import { FOCUS, PICKED } from "./parts";
import { epOf, howLongOf, lockWords, say, stretchLine, tileRun, withSpan, type Community, type HowLong, type Input, type Span } from "./model";
import { canOwn, Seg } from "./setup";
import type { HowItem } from "./how-it-plays";
import { nextGame, sidesOf, sportIcon, type Mark, type SportView } from "./sport";
import type { SavedRow } from "./saved";
import { DraftLead, MatchupRow, TeamSeasonSquares, ThisGameSquares, type MatchGame } from "./matchup";
import { scoreWord } from "@/lib/sports/make-game";
import type { Draft } from "../../sports/make-model";

// Start a game's first screen, the sheet (docs/PLAN-create-a-game.md step B1; mock frames a-menu, a-menu-typed, b-menu, a-every,
// a-every-open, a-every-find). One order on every door: the header (the Sheet's), say it (our AI) as the first line with examples
// from this season, chips, squares drawn as their answer with Your own always last, then Every kind of game, the whole catalog as
// tiles. Which games each chip holds is the catalog's (start-gallery/menu.js); what a square draws is its game's own spec, so a
// square shows the game a tap opens.

type GM = typeof GalleryModule;

/** A tile held off by the couch's size says its way in where computer players make up the count (round e3o: Outlast alone read
 *  "Needs 2 of you" as a dead end, while "Play it with a computer player" was one tap in). */
const smallWhy = (v: { need?: number; bots?: number } | undefined) =>
  v?.bots ? `With ${v.bots === 1 ? "a computer player" : `${v.bots} computer players`}` : `Needs ${v?.need ?? 2} of you`;

const playWith = (bots: number) => `Play it with ${bots === 1 ? "a computer player" : `${bots} computer players`}`;

// ---------- say it ----------

/** Say it: the AI's field, first on the sheet; a tap on an example fills it (nothing is sent until Make it). */
export function SayIt({ value, onChange, onGo, tries, placeholder, label, fieldRef }: { value: string; onChange: (v: string) => void; onGo: () => void; tries: string[]; placeholder: string; label: string; fieldRef: RefObject<HTMLInputElement | null> }) {
  const on = !!value.trim();
  return (
    <div data-gallery-say-it>
      <label className={`flex h-[52px] items-center gap-2.5 rounded-[12px] pl-3.5 pr-2 outline-[1.5px] -outline-offset-[1.5px] transition-[outline-color] ${on ? "outline-foreground" : "outline-edge/70 focus-within:outline-foreground"}`}>
        <Sparkles className="size-5 flex-none text-muted-foreground" aria-hidden />
        <input
          ref={fieldRef}
          data-gallery-say
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && on) {
              e.preventDefault();
              onGo();
            }
          }}
          enterKeyHint="go"
          placeholder={placeholder}
          aria-label={label}
          className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
        />
        {on && (
          <>
            <button type="button" onClick={() => onChange("")} aria-label="Clear" className="grid size-9 flex-none place-items-center text-muted-foreground">
              <X className="size-4" aria-hidden />
            </button>
            <button type="button" data-gallery-say-go onClick={onGo} className={`nd-press h-[38px] flex-none rounded-[9px] px-3.5 text-[14.5px] font-extrabold ${PICKED} ${FOCUS}`}>
              Make it
            </button>
          </>
        )}
      </label>
      {!on && tries.length > 0 && (
        <div className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" data-gallery-tries>
          <span className="flex-none self-center pr-0.5 text-detail text-muted-foreground">Try</span>
          {tries.map((t) => (
            <button key={t} type="button" data-gallery-try onClick={() => onChange(t)} className={`nd-press flex h-[34px] flex-none items-center whitespace-nowrap rounded-full bg-secondary px-3 text-body-small font-semibold text-foreground/85 ${FOCUS}`}>
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Two or three things to say, from this season: an over/under on what it counts, a draft at its usual size, and a moment of the
 *  couch's own (a suggested one when the desk has rated them, else the winner). A sport's from its next game. */
export function examplesOf(gm: GM, input: Input, o: WizardOptions, sport: SportView | null, marks: Map<string, Mark>, chosen: { line?: number; sides: { id: string; name: string; home?: true }[] } | null = null): string[] {
  const out: string[] = [];
  if (sport) {
    // The matchup the sheet is on (B5: a game's door names its own), else the next to play.
    const g = (chosen as ReturnType<typeof nextGame>) ?? nextGame(sport.pack);
    const short = (name: string, id?: string) => (id && marks.get(id)?.short) || name.trim().split(/\s+/).pop() || name;
    const team = (o.wizard as { scope?: { team?: { name?: string } | null } } | undefined)?.scope?.team?.name;
    // In the sport's own words (the NHL live test: "Over/under 6.5 points" and "A fan runs on the field" on a hockey game).
    if (g && typeof g.line === "number") out.push(`Over/under ${g.line} ${scoreWord(sport.league)} in ${sidesOf(g, short)}`);
    if (team) out.push(`Pick'em on every ${short(team)} game`);
    else if (g) out.push(`Pick'em on ${sidesOf(g, short)}`);
    if (g && g.sides.length === 2) out.push((OWN_EXAMPLE[sport.family ?? ""] ?? "A fan runs on the field?").replace(/\?$/, ""));
    return out;
  }
  const pg = input.pg;
  const ou = gm.questionKindsFor(pg).find((k) => k.answer === "overUnder" && k.id !== "ou");
  const counted = pg.moments.find((m) => m.label && m.answeredBy === "research");
  if (ou) out.push(`Over/under on ${ou.name[0].toLowerCase()}${ou.name.slice(1)}`);
  else if (counted?.label) out.push(`Over/under on "${counted.label.toLowerCase()}" this season`);
  const fantasy = gm.BASES.find((b) => b.id === "fantasy");
  const fs = fantasy ? (gm.baseSpec(fantasy, { from: input.from, to: null }, pg) as { get?: { each?: number }; count?: { start?: number } } | null) : null;
  if (fs?.get?.each && fs.count?.start) out.push(`${fs.get.each} ${input.nouns.people} each, ${fs.count.start} play`);
  const suggested = (o.wizard as { suggested?: { label: string }[] } | undefined)?.suggested ?? [];
  if (suggested[0]) out.push(`${suggested[0].label}, a point each ${input.ep}`);
  else if (pg.winner) out.push("Call the winner before the finale");
  return out;
}

// ---------- chips ----------

export function MenuChips({ chips, value, onPick }: { chips: { id: string; name: string; n: number | null }[]; value: string; onPick: (id: string) => void }) {
  return (
    <div role="tablist" aria-label="Kinds of game" className="-mx-4 mt-[18px] flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
      {chips.map((c) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={on}
            data-gallery-chip={c.id}
            onClick={() => onPick(c.id)}
            className={`nd-press flex h-[42px] flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-row font-bold ${FOCUS} ${on ? PICKED : "outline-[1.5px] -outline-offset-[1.5px] outline-edge/70"}`}
          >
            {c.name}
            {c.n != null && <small className="text-[13.5px] font-semibold text-muted-foreground">{c.n}</small>}
          </button>
        );
      })}
    </div>
  );
}

// ---------- squares ----------

/** A value a tap can change, drawn on the square (the whole square opens the game, where it changes). */
export const Slot = ({ children, big = false }: { children: ReactNode; big?: boolean }) => (
  <span className={`inline-flex flex-none items-center gap-0.5 whitespace-nowrap rounded-[8px] bg-foreground/[0.08] font-extrabold ${big ? "h-[52px] pl-3 pr-2 text-[30px] tabular-nums [font-stretch:62%]" : "h-[30px] pl-[9px] pr-1.5 text-body-small"}`}>
    {children}
    <ChevronDown className={`${big ? "size-4" : "size-[15px]"} text-muted-foreground`} aria-hidden />
  </span>
);

const Faces = ({ people }: { people: { name: string; photo: string | null }[] }) => (
  <span className="flex" aria-hidden>
    {people.map((p, i) => (
      <span key={p.name} className={`relative size-[34px] flex-none overflow-hidden rounded-full bg-foreground/[0.08] shadow-[0_0_0_2px_var(--color-secondary)] ${i ? "-ml-1.5" : ""}`}>
        <Face src={p.photo} name={p.name} loading="lazy" className="size-full object-cover object-[50%_18%] text-detail" />
      </span>
    ))}
  </span>
);

const Card9 = () => (
  <span className="grid grid-cols-[repeat(3,18px)] gap-1" aria-hidden>
    {[1, 0, 0, 0, 1, 0, 0, 0, 1].map((t, i) => (
      <i key={i} className={`size-[18px] rounded-[4px] ${t ? "bg-foreground" : "bg-foreground/[0.08]"}`} />
    ))}
  </span>
);

const MiniSquares = () => (
  <span className="grid grid-cols-[repeat(6,9px)] gap-0.5" aria-hidden>
    {Array.from({ length: 18 }, (_, i) => (
      <i key={i} className={`size-[9px] rounded-[2px] ${[4, 9, 13].includes(i) ? "bg-foreground" : "bg-foreground/[0.08]"}`} />
    ))}
  </span>
);

const Blocks = ({ words }: { words: string[] }) => (
  <span className="flex gap-1.5" aria-hidden>
    {words.map((w) => (
      <b key={w} className="grid h-[34px] place-items-center rounded-[8px] bg-foreground/[0.08] px-2.5 text-[18px] font-extrabold [font-stretch:62%]">
        {w}
      </b>
    ))}
  </span>
);

// A sheet of questions drawn, not quoted: a question cut to "Who goes …" reads as broken (the step's check, note 4), so each row is
// its "?" and a rule, and the questions themselves wait in the tile's own screen.
const QLines = ({ asks }: { asks: string[] }) => (
  <span className="flex min-w-0 flex-col gap-0.5" aria-hidden>
    {asks.slice(0, 3).map((_, i) => (
      <span key={i} className="flex h-[22px] min-w-0 items-center gap-[7px]">
        <b className="grid size-[22px] flex-none place-items-center rounded-[6px] bg-foreground/[0.08] text-detail text-foreground">?</b>
        <i className={`h-1.5 rounded-full bg-foreground/[0.12] ${["w-16", "w-12", "w-14"][i]}`} />
      </span>
    ))}
  </span>
);

const Silhouette = () => (
  <span className="relative grid size-[52px] place-items-center rounded-full bg-foreground/[0.08] text-muted-foreground" aria-hidden>
    <User className="size-6" strokeWidth={2} />
    <span className="absolute -bottom-0.5 -right-1 grid size-6 place-items-center rounded-full bg-good text-good-foreground shadow-[0_0_0_3px_var(--color-secondary)]">
      <Check className="size-3.5" strokeWidth={3.5} />
    </span>
  </span>
);

interface Ask {
  ask?: string;
  answer?: string;
  line?: number;
  asked?: string;
}
type Loose = { get?: { by?: string; each?: number }; count?: { start?: number }; score?: { bank?: { start?: number } }; ask?: Ask[] };

export interface Drawn {
  art: ReactNode;
  line: string | null;
  slots: ReactNode[];
}

/** A question's words without its line ("Votes against the next one voted out: over or under 5.5?" → its subject). */
const subject = (ask: string) => ask.replace(/:\s*over or under.*$/i, "").replace(/\?$/, "");

/** What a game's square draws, from its own spec: the faces a draft picks from and its size, a pick's one a week, an over/under's
 *  line, a sheet's questions, a card. A game with nothing of the season to draw keeps its pictogram. */
export function drawn(gm: GM, base: Base, spec: Spec | null, input: Input, people: { name: string; photo: string | null }[], icon?: string): Drawn {
  const s = (spec ?? {}) as Loose;
  const kind = spec ? gm.kindOf(spec) : null;
  const plain = say(base.plain, input.nouns, true);
  const ep = input.ep;
  const pic = <Pictogram id={icon ?? base.id} className="size-10 flex-none" />;
  if (kind === "draft") {
    const slots = [s.get?.each ? <Slot key="e">{s.get.each} each</Slot> : null, s.count?.start ? <Slot key="p">{s.count.start} play</Slot> : null].filter(Boolean) as ReactNode[];
    return { art: people.length ? <Faces people={people.slice(0, 3)} /> : pic, line: slots.length ? null : plain, slots };
  }
  if (kind === "pick") return { art: <Silhouette />, line: plain, slots: s.get?.each ? [<Slot key="w">{s.get.each} each {ep}</Slot>] : [] };
  if (kind === "card") return { art: <Card9 />, line: plain, slots: [<Slot key="ep">{epOf(input, input.from, "tag")}</Slot>] };
  if (kind === "squares") return { art: <MiniSquares />, line: plain, slots: [] };
  if (kind === "questions" && Array.isArray(s.ask) && s.ask.length) {
    const bank = s.score?.bank?.start;
    const bet = bank ? [<Slot key="b">{bank} to bet</Slot>] : [];
    if (s.ask.length === 1) {
      const q = s.ask[0];
      // A question that only says the game's own name again ("Boot order: The boot order") reads as the game's plain line instead.
      const asked = say(String(q.ask ?? ""), input.nouns, true);
      const same = (x: string) => x.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z]/g, "");
      const words = same(asked) === same(base.name) || same(asked).length < 4 ? plain : asked;
      const when = q.asked === "each" ? [<Slot key="w">Each {ep}</Slot>] : [];
      if (q.answer === "overUnder" && typeof q.line === "number")
        return {
          art: (
            <span className="flex items-center gap-2.5">
              <Slot big>{q.line}</Slot>
              <ArrowUpDown className="size-6 text-muted-foreground" aria-hidden />
            </span>
          ),
          line: subject(words),
          slots: [...when, ...bet],
        };
      if (q.answer === "yesNo") return { art: <Blocks words={["YES", "NO"]} />, line: words, slots: [...when, ...bet] };
      if (q.answer === "number") return { art: <Blocks words={["0", "1", "2+"]} />, line: words, slots: [...when, ...bet] };
      if (q.answer === "person" && people.length) return { art: <Faces people={people.slice(0, 3)} />, line: words, slots: [...when, ...bet] };
      return { art: pic, line: words, slots: [...when, ...bet] };
    }
    return { art: <QLines asks={s.ask.map((q) => say(String(q.ask ?? ""), input.nouns, true))} />, line: null, slots: [<Slot key="n">{s.ask.length} questions</Slot>, ...bet] };
  }
  return { art: pic, line: plain, slots: [] };
}

/** B5b: a press held on a square peeks at How it plays (an accelerator beside the mark; decision 46). The tap after a hold
 *  doesn't open the game, and a finger that moves is a scroll, not a hold. */
function useHold(onHold: (() => void) | undefined) {
  const t = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);
  if (!onHold) return {};
  const stop = () => {
    if (t.current) window.clearTimeout(t.current.timer);
    t.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      held.current = false;
      stop();
      t.current = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => ((held.current = true), (t.current = null), onHold()), 450) };
    },
    onPointerMove: (e: PointerEvent) => {
      if (t.current && Math.hypot(e.clientX - t.current.x, e.clientY - t.current.y) > 8) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClickCapture: (e: MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

/** How it plays' mark (decision 46): drawn 22 px in every square's top-right corner, its tap area 44 px; a near-miss opens the
 *  explainer, the safe side (PFD R5). */
export const HowMark = ({ name, onHow, className = "" }: { name: string; onHow: () => void; className?: string }) => (
  <button type="button" data-how-mark onClick={onHow} aria-label={`How ${name} plays`} className={`absolute right-1 top-1 grid size-11 place-items-center rounded-full text-muted-foreground ${FOCUS} ${className}`}>
    <Info className="size-[22px]" strokeWidth={1.75} aria-hidden />
  </button>
);

/** A tile's name, upright or wide (one size for every tile, Your own too). */
const TILE_NAME = "text-[17px] font-extrabold leading-[1.15]";

/** `wide`: a group's last tile alone in its row spans it, drawn sideways (the step's check, note 5: no orphan). */
export function MenuSquare({ id, name, d, onOpen, onHow, lead = false, off = null, wide = false }: { id: string; name: string; d: Drawn; onOpen: () => void; onHow?: () => void; lead?: boolean; off?: string | null; wide?: boolean }) {
  const hold = useHold(onHow);
  if (wide)
    return (
      <div className="relative col-span-2 min-w-0">
        <button
          type="button"
          data-gallery-base={id}
          data-wide
          onClick={onOpen}
          {...hold}
          {...(off ? { "data-off": off } : {})}
          aria-label={off ? `${name}: ${off}` : d.line ? `${name}: ${d.line}` : name}
          className={`nd-press flex min-h-[96px] w-full min-w-0 items-center gap-3.5 rounded-[16px] p-3.5 pr-12 text-left transition-transform [-webkit-touch-callout:none] active:scale-[0.98] ${FOCUS} ${off ? "outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge/70" : "bg-secondary"}`}
        >
          <span className={`flex h-[60px] flex-none items-center ${off ? "opacity-50" : ""}`} aria-hidden>
            {d.art}
          </span>
          <span className="min-w-0">
            <b className={`block ${TILE_NAME}`}>{name}</b>
            {(off ?? d.line) && <span className="mt-[3px] block text-detail leading-[1.3] text-muted-foreground">{off ?? d.line}</span>}
          </span>
        </button>
        {onHow && <HowMark name={name} onHow={onHow} />}
      </div>
    );
  return (
    <div className="relative h-full min-w-0">
      <button
        type="button"
        data-gallery-base={id}
        {...(lead ? { "data-gallery-lead": id } : {})}
        onClick={onOpen}
        {...hold}
        {...(off ? { "data-off": off } : {})}
        aria-label={off ? `${name}: ${off}` : d.line ? `${name}: ${d.line}` : name}
        className={`nd-press flex h-full min-h-[164px] w-full min-w-0 flex-col rounded-[16px] p-3.5 text-left transition-transform [-webkit-touch-callout:none] active:scale-[0.98] ${FOCUS} ${off ? "outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge/70" : "bg-secondary"}`}
      >
        {/* The drawing leaves the mark its corner (PFD's caveat: one fixed place on every square). */}
        <span className={`flex h-[60px] min-w-0 items-center gap-1.5 ${onHow ? "pr-9" : ""} ${off ? "opacity-50" : ""}`} aria-hidden>
          {d.art}
        </span>
        <b className={`mt-2.5 ${TILE_NAME}`}>{name}</b>
        {/* The gallery pass (G2): a tile that can't run on the chosen length says why, dashed, and opens on its own length. */}
        {(off ?? d.line) && <span className="mt-[3px] line-clamp-2 text-detail leading-[1.3] text-muted-foreground">{off ?? d.line}</span>}
        {!off && d.slots.length > 0 && <span className="mt-auto flex flex-wrap gap-[5px] pt-2.5">{d.slots}</span>}
      </button>
      {onHow && <HowMark name={name} onHow={onHow} />}
    </div>
  );
}

// ---------- How it plays (B5b) ----------

type Kin = { id: string; name: string; state: string; short: GalleryModule.Verdict["short"]; spec: Spec | null };

/** The page's playable games with their engine titles, for "Like X, plus Y" (explain.js likeOf). */
export function kinOf(gm: GM, input: Input, bases: Base[], verdicts: Map<string, { state: string; why: string | null }>, sport: SportView | null): Kin[] {
  return bases.flatMap((b) => {
    if (verdicts.get(b.id)?.state !== "plays") return [];
    const spec = sport ? (sport.specs.get(b.id) ?? null) : gm.baseSpec(b, b.len === "1 episode" ? { from: input.from, to: input.from } : { from: input.from, to: null }, input.pg);
    const v = spec ? gm.check(spec, input.pg) : null;
    return v?.short ? [{ id: b.id, name: say(b.name, input.nouns, true), state: "plays", short: v.short, spec }] : [];
  });
}

/** A league's input turned to one game (a matchup's game made for a team's games): its words say the game, never the league's week
 *  ("Before the game", "until the game starts"), its stretch the one game. */
export function gameInput(input: Input): Input {
  const part = { singular: "game", plural: "games" };
  return { ...input, ep: "game", eps: "games", names: null, total: 1, from: 1, pg: { ...input.pg, from: 1, left: 1, ctx: { ...input.pg.ctx, part, total: 1 } } };
}

/** A catalog game's How it plays: the glance and the read from the spec its square opens (else the base's), on the page's words. */
export function howOf(gm: GM, input: Input, b: Base, spec: Spec | null, v: { state: string; why: string | null } | undefined, kin: Kin[], sport: SportView | null, setUp: { label: string; go: () => void } | null): HowItem {
  const state = v?.state ?? "coming";
  const plays = state === "plays";
  // A kind the couch is too small for (round e2r) reads as the game it is; its button is the way in (setUp's, the caller's).
  const small = state === "small";
  const s = plays || small ? (spec ?? (sport ? (sport.specs.get(b.id) ?? null) : gm.baseSpec(b, { from: input.from, to: null }, input.pg))) : null;
  const verdict = s ? gm.check(s, input.pg) : null;
  const name = say(b.name, input.nouns, true);
  const like = verdict?.short ? Explain.likeOf({ id: b.id, name, state, short: verdict.short, spec: s }, kin) : null;
  const span = (s?.span ?? null) as Span | null;
  const one = !!span && typeof span.from === "number" && span.to === span.from;
  return {
    key: b.id,
    name,
    icon: sport ? sportIcon(b.id) : b.id,
    line: like ? `Like ${like.like}, plus ${like.plus}` : say(b.plain, input.nouns, true),
    state,
    why: v?.why ?? null,
    about: say(b.about, input.nouns, true),
    glance: verdict ? Explain.glanceOf(s, input.ep, { one }) : null,
    read: verdict ? Explain.readOf(verdict) : null,
    table: (verdict as { table?: HowItem["table"] } | null | undefined)?.table ?? null,
    span: span ? stretchLine(span, input) : null,
    setUp: plays || small ? setUp : null,
  };
}

/** The last square of every list (decision 2): your own, in your words. The watch along's Over/under names it "Your own number"
 *  and draws its line (`name`, `art`; c-ou). */
export function OwnSquare({ line, onOpen, name = "Your own", art }: { line: string; onOpen: () => void; name?: string; art?: ReactNode }) {
  return (
    <button
      type="button"
      data-gallery-own
      onClick={onOpen}
      aria-label={`${name}: ${line}`}
      className={`nd-press flex h-full min-h-[164px] min-w-0 flex-col rounded-[16px] p-3.5 text-left outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge/70 transition-transform active:scale-[0.98] ${FOCUS}`}
    >
      <span className="flex h-[60px] items-center gap-2" aria-hidden>
        {art ?? (
          <span className="grid size-12 place-items-center rounded-[12px] bg-secondary">
            <Plus className="size-6" aria-hidden />
          </span>
        )}
      </span>
      <b className={`mt-2.5 ${TILE_NAME}`}>{name}</b>
      <span className="mt-[3px] text-detail leading-[1.3] text-muted-foreground">{line}</span>
    </button>
  );
}

// ---------- the menu ----------

export interface MenuProps {
  gm: GM;
  input: Input;
  o: WizardOptions;
  sport: SportView | null;
  marks: Map<string, Mark>;
  bases: Base[];
  verdicts: Map<string, { state: string; why: string | null; bots?: number }>;
  story: boolean;
  chip: string;
  setChip: (c: string) => void;
  typed: string;
  setTyped: (t: string) => void;
  onSay: () => void;
  ownMode: boolean;
  onOwn: () => void;
  fieldRef: RefObject<HTMLInputElement | null>;
  saved: SavedRow[];
  community: Community[];
  onSaved: (r: SavedRow) => void;
  onCommunity: (i: number) => void;
  /** A game opened: its base and the spec its square drew. */
  onGame: (b: Base, spec: Spec | null) => void;
  onEvery: () => void;
  resume: ReactNode;
  /** B5 (decision 16): a sport's matchup, This game's: the games to come, the one chosen, and what its squares open. */
  thisGame?: ThisGame | null;
  /** B5b: How it plays, opened from a square's mark or a held press: the list it steps through, where, and the faces it draws. */
  onHow?: (h: HowOpen) => void;
  /** The gallery pass (G2): a show's How long, kept by the sheet while you go a level down and come Back. */
  howLong?: HowLong["id"] | null;
  setHowLong?: (id: HowLong["id"]) => void;
}

export interface HowOpen {
  items: HowItem[];
  i: number;
  /** What the list is ("For now", "Pools", "This game"): "2 of 6 · Pools". */
  group: string;
  people: { name: string; photo: string | null }[];
}

/** The faces still in as far as you've seen (the Cast tab's own read), photos first; a sport's from its roster. */
function usePeople(input: Input, sport: SportView | null) {
  const stats = useSeasonStats(input.seasonId, input.couch.id, null, !sport);
  const roster = useRoster(sport ? input.seasonId : null, !!sport);
  return useMemo(() => {
    if (sport) return (roster.data?.groups ?? []).flatMap((x) => x.people).filter((x) => x.photoUrl).map((x) => ({ name: x.name, photo: x.photoUrl ?? null }));
    return ((stats.data?.cast ?? []) as CastStat[]).filter((c) => c.out == null || c.finish).sort((x, y) => Number(!!y.photo) - Number(!!x.photo)).map((c) => ({ name: c.first, photo: c.photo }));
  }, [sport, roster.data, stats.data]);
}

/** Nobody's been announced yet (docs/design-round/coming-season.md): a team waits to be drafted, and the menu says so. */
function useNobody(input: Input, sport: SportView | null): boolean {
  const stats = useSeasonStats(input.seasonId, input.couch.id, null, !sport);
  return !sport && !input.aired && !!stats.data && !stats.data.cast.length;
}

export interface ThisGame {
  league: string;
  games: MatchGame[];
  chosen: MatchGame;
  onPick: (id: string) => void;
  /** One of Make a game's squares: its setup. */
  onMake: (d: Draft, title: string) => void;
  /** A catalog game made for a team's games (Squares, a game-night draft), opened on the matchup's team. */
  onTeamGame: (baseId: string, pickFrom?: string | null) => void;
  /** Your own, about this one game. */
  onOwn: () => void;
  /** The matchup team's Every game (pick'em on each), on its games. */
  onTeamSeason: (team: { id: string; short: string }) => void;
  /** Whose games Squares and a game-night draft open on (the matchup's home side): Set it up says so (B5b). */
  homeShort?: string;
}

/** The catalog's one-game games This game shows beside Make a game's: five and Your own, as b-menu draws it (the rest are a tap away in
 *  Every kind of game). */
const THIS_GAME_CATALOG = ["sp-squares", "sp-pick-a-few"];

/** Your own's example on This game, in the sport's world (the NBA live test: "A fan runs on the field?" on a basketball game). */
const OWN_EXAMPLE: Record<string, string> = { football: "A fan runs on the field?", basketball: "A half-court shot goes in?", hockey: "A fight breaks out?", baseball: "A fan catches a foul ball?", soccer: "A fan runs on the pitch?" };

/** The spec a square draws and a tap opens: the base's, on its usual length; a sport's ready one, on the next game for This game;
 *  the over/under on the season's own per-episode line (the first over/under kind the season counts beyond the plain one). */
function squareSpec(gm: GM, b: Base, input: Input, sport: SportView | null, chip: string, chosen: { episode: number } | null = null, run: Span | null = null): Spec | null {
  if (sport) {
    const ready = sport.specs.get(b.id) ?? null;
    const g = chip === "game" ? (chosen ?? nextGame(sport.pack)) : null;
    if (ready && g) {
      const one = withSpan(ready, { from: g.episode, to: g.episode });
      if (gm.check(one, input.pg).ok) return one;
    }
    // This week's pick'em (B5, e-week): the week it opens on, not the season (the catalog lists it as a season's game).
    if (ready && chip === "week" && b.len !== "This week" && typeof input.from === "number") {
      const week = withSpan(ready, { from: input.from, to: input.from });
      if (gm.check(week, input.pg).ok) return week;
    }
    return ready;
  }
  const span: Span = run ?? (b.len === "1 episode" ? { from: input.from, to: input.from } : { from: input.from, to: null });
  const s = gm.baseSpec(b, span, input.pg);
  if (!s || b.id !== "overunder") return s;
  const kind = gm.questionKindsFor(input.pg).find((k) => k.answer === "overUnder" && k.id !== "ou");
  if (!kind) return s;
  const r = gm.addQuestion(s, kind.id, input.pg);
  if (!r.added || !Array.isArray(r.spec.ask)) return s;
  const one = { ...r.spec, ask: [r.spec.ask[r.index]] } as Spec;
  if (!gm.check(one, input.pg).ok) return s;
  // Asked each episode, it runs the rest of the season (a-ou: "Ep 6 to the finale"), where the season allows it.
  const season = withSpan(one, { from: input.from, to: null });
  return gm.check(season, input.pg).ok ? season : one;
}

export function MenuBody(p: MenuProps) {
  const { gm, input, sport } = p;
  const state = (id: string) => p.verdicts.get(id)?.state as Menu.GameState | undefined;
  const opts = { bases: p.bases, cats: sport ? sport.cats : gm.CATS, state, story: p.story, sport: !!sport };
  const tg = sport ? (p.thisGame ?? null) : null;
  const chips0 = Menu.chipsFor(opts).map((c) => (c.id === "saved" ? { ...c, n: p.saved.length + p.community.length || null } : c));
  // A matchup always has This game, first: Make a game's squares play on any game (B5), whatever the catalog plays on this page.
  // Its count was the catalog's one-game games (10) over the squares it shows (round e3y): none, the squares say it.
  const chips = tg ? [{ id: "game", name: "This game", n: null }, ...chips0.filter((c) => c.id !== "game")] : chips0;
  const chip = chips.some((c) => c.id === p.chip) ? p.chip : chips[0]?.id ?? "now";
  const list = chip === "saved" ? [] : Menu.chipBases(chip, opts);
  const people = usePeople(input, sport);
  const nobody = useNobody(input, sport);
  // B5b: How it plays for a list of squares, built when a mark or a hold opens it (each game checked then, not on every render).
  const group = chips.find((c) => c.id === chip)?.name ?? "";
  const howFor = (bs: Base[], i: number) => {
    if (!p.onHow) return;
    const kin = kinOf(gm, input, p.bases, p.verdicts, sport);
    const items = bs.map((b) => {
      const spec = squareSpec(gm, b, input, sport, chip);
      return howOf(gm, input, b, spec, p.verdicts.get(b.id), kin, sport, { label: "Set it up", go: () => p.onGame(b, spec) });
    });
    p.onHow({ items, i, group, people });
  };
  const chosenGame = p.thisGame?.chosen ?? null;
  const tries = useMemo(() => examplesOf(gm, input, p.o, sport, p.marks, chosenGame), [gm, input, p.o, sport, p.marks, chosenGame]);
  const g = sport && chip === "game" && !tg ? nextGame(sport.pack) : null;
  const short = (name: string, id?: string) => (id && p.marks.get(id)?.short) || name.trim().split(/\s+/).pop() || name;
  const every = Menu.everyCount({ bases: p.bases, state });
  // Your own question, where something can settle it (setup.tsx canOwn).
  const own = canOwn(input);
  const ownLine = sport ? (chip === "game" ? (OWN_EXAMPLE[sport.family ?? ""] ?? "Your question, on this game") : "Your question, on any game") : "Your question, in your words";
  // Round e3y: the Game-night draft first on This game, wide, its Draft from up front (DraftLead).
  const draftV = tg && chip === "game" ? p.verdicts.get("sp-game-draft") : undefined;
  const draftLead =
    tg && draftV && ["plays", "needs", "small"].includes(draftV.state) && p.bases.some((b) => b.id === "sp-game-draft") ? (
      <DraftLead key={`draft-${tg.chosen.id}`} league={tg.league} sides={tg.chosen.sides} marks={p.marks} small={draftV.state === "small"} onOpen={(team) => tg.onTeamGame("sp-game-draft", team)} />
    ) : null;

  // The gallery pass (gallery-pass-shape.md G1, G2): a show's first view is How long, then fourteen tiles in three groups, no chips.
  if (!sport) {
    const hl = howLongOf(input);
    const runId = hl.options.some((x) => x.id === p.howLong) ? p.howLong! : hl.preset;
    const run = hl.options.find((x) => x.id === runId)!;
    const groups = Menu.tileGroups({ bases: p.bases, state });
    const saved = p.saved.length + p.community.length;
    // A tile on the chosen run, else (dashed, with why) on its own length.
    const tileOf = (b: Base) => {
      const v = p.verdicts.get(b.id);
      if (v?.state !== "plays") return { spec: null, off: v?.state === "small" ? smallWhy(v as never) : "Needs setting up" };
      const spec = squareSpec(gm, b, input, null, "now", null, tileRun(b.spec as unknown as Spec, run.span, input));
      const verdict = spec ? gm.check(spec, input.pg) : null;
      if (spec && verdict?.ok) return { spec, off: null };
      // Its own length plays (its verdict says so), so what the run broke is its length: said plainly, the engine's words in How it plays.
      return { spec: squareSpec(gm, b, input, null, "now"), off: `Needs more ${input.eps}` };
    };
    const howGroup = (bs: Base[], i: number, name: string) => {
      if (!p.onHow) return;
      const kin = kinOf(gm, input, p.bases, p.verdicts, null);
      const items = bs.map((b) => {
        const t = tileOf(b);
        const v = p.verdicts.get(b.id);
        // Too small a couch: computer players make up the count where they play it, else no setup (as Find a game by name has it).
        const way = v?.state === "small" ? (v.bots ? { label: playWith(v.bots), go: () => p.onGame(b, null) } : null) : { label: "Set it up", go: () => p.onGame(b, t.spec) };
        return howOf(gm, input, b, t.spec, v, kin, null, way);
      });
      p.onHow({ items, i, group: name, people });
    };
    return (
      <div data-gallery-menu="tiles" className="flex flex-col">
        <SayIt value={p.typed} onChange={p.setTyped} onGo={p.onSay} tries={tries} fieldRef={p.fieldRef} placeholder={p.ownMode ? "Your question, in your words" : "Say the game you want"} label={p.ownMode ? "Your own question, in your words: our AI sets it up" : "Say the game you want, and our AI sets it up"} />
        {p.resume}
        <section data-gallery-howlong={runId} aria-labelledby="gallery-howlong" className="mt-[18px]">
          <h3 id="gallery-howlong" className="mb-2 type-kicker text-muted-foreground">
            How long
          </h3>
          {hl.options.length > 1 && <Seg data="howlong" label="How long" options={hl.options.map((x) => [x.id, x.label] as [HowLong["id"], string])} value={runId} onPick={(id) => p.setHowLong?.(id)} />}
          <p data-gallery-howlong-line className="mt-1.5 text-detail text-muted-foreground">
            {run.line}
          </p>
        </section>
        {groups.map((g, gi) => (
          <section key={g.id} data-gallery-group={g.id} aria-labelledby={`gallery-group-${g.id}`} className="mt-6">
            <h3 id={`gallery-group-${g.id}`} className="mb-2.5 type-kicker text-muted-foreground">
              {g.name}
            </h3>
            {g.id === "team" && nobody && (
              <p data-gallery-later className="-mt-1.5 mb-2.5 text-detail text-muted-foreground">
                Start it now, draft once they&rsquo;re announced
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {g.bases.map((b, i) => {
                const t = tileOf(b);
                // An option standing in for a tile that can't play here goes by its own name and line (Menu.tileGroups).
                const name = say(Menu.wayName(b.id) ?? b.name, input.nouns, true);
                // The first view tells the games apart (the step's check, notes 2 and 3): the drawing, the name, one plain whole line;
                // the counts ("5 each", "3 play") and the questions wait in the tile's own screen.
                const d = drawn(gm, b, t.spec, input, people);
                const line = say(Menu.TILE_LINES[b.id] ?? b.plain, input.nouns, true);
                const count = g.bases.length + (own && gi === groups.length - 1 ? 1 : 0);
                const wide = count % 2 === 1 && i === g.bases.length - 1 && !(own && gi === groups.length - 1);
                return <MenuSquare key={b.id} id={b.id} lead={gi === 0} wide={wide} name={name} off={t.off} d={{ ...d, line, slots: [] }} onOpen={() => p.onGame(b, t.spec)} onHow={p.onHow ? () => howGroup(g.bases, i, g.name) : undefined} />;
              })}
              {own && gi === groups.length - 1 && <OwnSquare line={ownLine} onOpen={p.onOwn} />}
            </div>
          </section>
        ))}
        {saved > 0 && (
          <section data-gallery-group="saved" aria-labelledby="gallery-group-saved" className="mt-6">
            <h3 id="gallery-group-saved" className="mb-2.5 type-kicker text-muted-foreground">
              Saved
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {p.saved.map((r) => (
                <MenuSquare key={r.s.key} id={r.base?.id ?? r.s.key} name={r.s.name} d={{ art: <Pictogram id={r.base?.id ?? "sheet"} className="size-10" />, line: r.why ?? r.line, slots: [] }} onOpen={() => p.onSaved(r)} />
              ))}
              {p.community.map((c) => (
                <MenuSquare key={`c${c.i}`} id={c.base?.id ?? `c${c.i}`} name={c.name} d={{ art: <Pictogram id={c.base?.id ?? "sheet"} className="size-10" />, line: c.hook || `Made for ${input.label}`, slots: [] }} onOpen={() => p.onCommunity(c.i)} />
              ))}
            </div>
          </section>
        )}
        <button type="button" data-gallery-every onClick={p.onEvery} className={`nd-press mt-3 flex min-h-[52px] w-full items-center justify-center gap-1 font-bold text-muted-foreground ${FOCUS}`}>
          Find a game by name
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div data-gallery-menu={chip} className="flex flex-col">
      <SayIt
        value={p.typed}
        onChange={p.setTyped}
        onGo={p.onSay}
        tries={tries}
        fieldRef={p.fieldRef}
        placeholder={p.ownMode ? "Your question, in your words" : "Say the game you want"}
        label={p.ownMode ? "Your own question, in your words: our AI sets it up" : "Say the game you want, and our AI sets it up"}
      />
      {p.resume}
      <MenuChips chips={chips} value={chip} onPick={p.setChip} />
      {tg && chip === "game" && <MatchupRow games={tg.games} chosen={tg.chosen} marks={p.marks} onPick={tg.onPick} />}
      {g && (
        <div data-gallery-ongame className="mt-3.5 flex min-h-11 items-center gap-2 font-bold">
          {[...g.sides].sort((x, y) => Number(!!x.home) - Number(!!y.home)).map((sd) => {
            const m = p.marks.get(sd.id);
            return <TeamMark key={sd.id} abbr={m?.abbr ?? sd.name.split(" ").pop()!.slice(0, 3).toUpperCase()} color={m?.color ?? null} size="sm" />;
          })}
          <span className="min-w-0 truncate">{sidesOf(g, short)}</span>
          {g.at && <span className="flex-none font-medium text-muted-foreground">· {lockWords(g.at)}</span>}
        </div>
      )}
      <div role="tabpanel" className={`grid min-h-[540px] grid-cols-2 content-start gap-2.5 ${g || (tg && chip === "game") ? "mt-2" : "mt-3.5"}`}>
        {tg && chip === "game" ? (
          <>
          {draftLead}
          <ThisGameSquares
            key={tg.chosen.id}
            league={tg.league}
            event={tg.chosen.id!}
            own={own ? <OwnSquare line={ownLine} onOpen={tg.onOwn} /> : null}
            onMake={tg.onMake}
            span={tg ? sidesOf(tg.chosen, short) + (tg.chosen.at ? ` · ${lockWords(tg.chosen.at)}` : "") : null}
            onHow={p.onHow ? (items, i) => p.onHow!({ items, i, group: "This game", people }) : undefined}
            catalog={THIS_GAME_CATALOG.flatMap((id) => {
              const b = p.bases.find((x) => x.id === id);
              const v = p.verdicts.get(id);
              if (!b || !v || (v.state !== "plays" && v.state !== "needs")) return [];
              const spec = v.state === "plays" ? squareSpec(gm, b, input, sport, chip, tg.chosen) : (sport?.specs.get(id) ?? sport?.away.get(id) ?? null);
              const name = say(b.name, input.nouns, true);
              const d = drawn(gm, b, spec, input, people, sportIcon(b.id));
              const onOpen = () => (v.state === "plays" ? p.onGame(b, spec) : tg.onTeamGame(id));
              // A game that plays on the team's games says where Set it up goes (the page spec's "Set it up on Patriots games"); every
              // one of This game's is the one game, said so (lane 6 part 36: never "Just Week 1", "Before the week").
              const how = () => ({ ...howOf(gm, gameInput(input), b, spec ?? sport?.specs.get(id) ?? sport?.away.get(id) ?? null, { state: "plays", why: null }, [], sport, { label: v.state === "plays" || !tg.homeShort ? "Set it up" : `Set it up on ${tg.homeShort} games`, go: onOpen }), span: "Just this game" });
              return [{ id, name, d: id === "sp-squares" ? { ...d, art: <MiniSquares />, line: "A grid on the score" } : d, onOpen, how }];
            })}
          />
          </>
        ) : chip === "saved" ? (
          <>
            {!p.saved.length && (
              <p data-gallery-saved-hint className="col-span-2 pb-1 text-detail leading-snug text-muted-foreground">
                Tap the heart beside Start on any game to keep it here.{p.community.length ? ` Below, games made for ${input.label}.` : ""}
              </p>
            )}
            {p.saved.map((r) => (
              <MenuSquare key={r.s.key} id={r.base?.id ?? r.s.key} name={r.s.name} d={{ art: <Pictogram id={sport && r.base ? sportIcon(r.base.id) : r.base?.id ?? "sheet"} className="size-10" />, line: r.why ?? r.line, slots: [] }} onOpen={() => p.onSaved(r)} />
            ))}
            {p.community.map((c) => (
              <MenuSquare key={`c${c.i}`} id={c.base?.id ?? `c${c.i}`} name={c.name} d={{ art: <Pictogram id={c.base?.id ?? "sheet"} className="size-10" />, line: c.hook || `Made for ${input.label}`, slots: c.badge ? [<span key="b" className="inline-flex h-[30px] items-center rounded-[8px] bg-foreground/[0.08] px-[9px] text-body-small font-extrabold">{c.badge}</span>] : [] }} onOpen={() => p.onCommunity(c.i)} />
            ))}
          </>
        ) : (
          <>
          {/* The matchup team's season first (decision 42): Every Eagles game and their wins. */}
          {tg && chip === "season" && <TeamSeasonSquares league={tg.league} chosen={tg.chosen} marks={p.marks} onEvery={tg.onTeamSeason} />}
          {list.map((b) => {
            const spec = squareSpec(gm, b, input, sport, chip);
            const name = say(b.name, input.nouns, true);
            return <MenuSquare key={b.id} id={b.id} lead={chip === "now"} name={name} d={drawn(gm, b, spec, input, people, sport ? sportIcon(b.id) : undefined)} onOpen={() => p.onGame(b, spec)} onHow={p.onHow ? () => howFor(list, list.indexOf(b)) : undefined} />;
          })}
          </>
        )}
        {own && !(tg && chip === "game") && <OwnSquare line={ownLine} onOpen={p.onOwn} />}
      </div>
      <button type="button" data-gallery-every onClick={p.onEvery} className={`nd-press mt-1.5 flex min-h-[52px] w-full items-center justify-center gap-1 font-bold text-muted-foreground ${FOCUS}`}>
        Every kind of game{every ? ` · ${every}` : ""}
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

// ---------- every kind of game ----------

export interface EveryProps {
  gm: GM;
  input: Input;
  sport: SportView | null;
  bases: Base[];
  verdicts: Map<string, { state: string; why: string | null; need?: number; bots?: number }>;
  story: boolean;
  q: string;
  setQ: (q: string) => void;
  opened: string[];
  setOpened: (ids: string[]) => void;
  onBase: (b: Base, o?: { bots?: number }) => void;
  /** On a matchup: a game made for a team's games (Squares, Pick a few) set up on its home team's games, this one first (release
   *  1.1: "Made for a team's games" was a dead end on the game's own sheet). */
  teamGame?: { short: string; open: (baseId: string) => void } | null;
  onSay: (words: string) => void;
  onSurprise: () => void;
  /** B5b (decision 46, way E): a tile's tap explains its game; its Set it up is onBase. A dashed tile explains why, in place of a toast. */
  onHow?: (h: HowOpen) => void;
}

const PER = 6;

/** Every kind of game (decision 17, the user's "for consistency"): the catalog by category as tiles, three across with the app's
 *  pictograms, six each with All N opening in place, search on top; a coming game dashed, saying why when tapped (the sheet's
 *  onBase); two games of one name told apart by their line. */
export function EveryBody(p: EveryProps) {
  const { gm, input, sport } = p;
  // On a matchup a game made for a team's games plays (on the home team's games: teamGame), so its tile isn't dashed.
  const state = (id: string) => (p.teamGame && sport?.away.has(id) ? "plays" : (p.verdicts.get(id)?.state as Menu.GameState | undefined));
  // The gallery pass (G4): a show's list is its fourteen tiles by group; a search finds them and the 35 options, each option saying
  // its tile ("Knockouts · in Fantasy league") and opening as itself, its tile's Ways to play it showing it chosen.
  const cats = sport ? Menu.everyKind({ bases: p.bases, cats: sport.cats, state, story: p.story }) : Menu.tileGroups({ bases: p.bases, state });
  const findable = sport ? cats.flatMap((c) => c.bases) : p.bases.filter((b) => Menu.tileOf(b.id) && ["plays", "small", "needs"].includes(state(b.id) ?? ""));
  const all = new Map(findable.map((b) => [b.id, b]));
  const found = p.q.trim() ? new Set(gm.searchKnown(p.q, [...all.values()]).map((r) => r.base.id)) : null;
  const shownCats = found
    ? sport
      ? cats.map((c) => ({ ...c, bases: c.bases.filter((b) => found.has(b.id)) })).filter((c) => c.bases.length)
      : [{ id: "found", name: "Found", bases: findable.filter((b) => found.has(b.id)) }].filter((c) => c.bases.length)
    : cats;
  // Null where the option's tile can't play here: "In Prediction sheet" would name a game that isn't shown.
  const tileName = (id: string) => {
    const tile = Menu.tileBase(Menu.tileOf(id) ?? "", { bases: p.bases, state });
    return tile && say(tile.name, input.nouns, true);
  };
  // Same-named games: each shows its line, so two Pick'ems read apart.
  const names = new Map<string, number>();
  for (const b of all.values()) names.set(b.name, (names.get(b.name) ?? 0) + 1);
  const people = usePeople(input, sport);
  const howFor = (bs: Base[], b: Base, group: string) => {
    if (!p.onHow) return p.onBase(b);
    const kin = kinOf(gm, input, p.bases, p.verdicts, sport);
    const items = bs.map((x) => {
      const v = p.verdicts.get(x.id);
      // Made for a team's games, on a matchup: it plays there, on the home team's games (as This game's square opens it).
      const team = p.teamGame && sport?.away.has(x.id) ? p.teamGame : null;
      // In the game's words, not the league's week (lane 6 part 36: "Just Week 1", "Before the week" on a matchup's Pick a few).
      if (team) return { ...howOf(gm, gameInput(input), x, sport!.away.get(x.id) ?? null, { state: "plays", why: null }, kin, sport, { label: `Set it up on ${team.short} games`, go: () => team.open(x.id) }), span: "Just this game" };
      // Too small a couch: computer players make up the count where they play it, else the setup isn't offered (its why says it).
      const way = v?.state === "small" ? (v.bots ? { label: playWith(v.bots), go: () => p.onBase(x, { bots: v.bots }) } : null) : { label: "Set it up", go: () => p.onBase(x) };
      return howOf(gm, input, x, sport ? (sport.specs.get(x.id) ?? null) : null, v, kin, sport, way);
    });
    p.onHow({ items, i: bs.indexOf(b), group, people });
  };
  return (
    <div data-gallery-every-list className="flex flex-col">
      <label className="flex h-[52px] items-center gap-2.5 rounded-[12px] px-3.5 outline-[1.5px] -outline-offset-[1.5px] outline-edge/70 focus-within:outline-foreground">
        <Sparkles className="size-5 flex-none text-muted-foreground" aria-hidden />
        <input data-gallery-find value={p.q} onChange={(e) => p.setQ(e.target.value)} placeholder={sport ? "Find a game: pick'em, draft, props…" : "Find a game: lives, draft, bets…"} aria-label="Find a kind of game" className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground" />
        {p.q && (
          <button type="button" onClick={() => p.setQ("")} aria-label="Clear" className="grid size-9 flex-none place-items-center text-muted-foreground">
            <X className="size-4" aria-hidden />
          </button>
        )}
      </label>
      {found && !shownCats.length && (
        <div data-gallery-every-none className="mt-5 flex flex-col gap-2">
          <p className="text-row text-muted-foreground">No kind of game by that name.</p>
          <button type="button" data-gallery-every-say onClick={() => p.onSay(p.q)} className={`nd-press flex min-h-[56px] items-center gap-3 rounded-[12px] bg-secondary px-3.5 text-left ${FOCUS}`}>
            <Sparkles className="size-5 flex-none" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-bold">Say it instead</b>
              <small className="block truncate text-detail text-muted-foreground">&ldquo;{p.q.trim()}&rdquo;: our AI sets it up</small>
            </span>
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
          </button>
        </div>
      )}
      {shownCats.map((c) => {
        const open = !!found || p.opened.includes(c.id);
        const shown = open ? c.bases : c.bases.slice(0, PER);
        return (
          <section key={c.id} aria-labelledby={`every-${c.id}`} data-gallery-every-cat={c.id} className="mt-6">
            <h3 id={`every-${c.id}`} className="mb-2.5 flex items-baseline justify-between text-detail font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
              {c.name}
              <span className="tabular-nums tracking-normal">{c.bases.length}</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {shown.map((b) => {
                const st = state(b.id) ?? "coming";
                const dashed = st !== "plays";
                const twin = (names.get(b.name) ?? 0) > 1;
                return (
                  <button
                    key={b.id}
                    type="button"
                    data-gallery-tile={b.id}
                    data-state={st}
                    onClick={() => howFor(c.bases, b, c.name)}
                    aria-label={`${b.name}${dashed ? `: ${st === "coming" ? "coming" : p.verdicts.get(b.id)?.why ?? "needs setting up"}` : `: ${b.plain}`}`}
                    className={`nd-press flex min-h-[104px] min-w-0 flex-col rounded-[12px] p-2.5 text-left transition-transform active:scale-[0.97] ${FOCUS} ${dashed ? "outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge/70" : "bg-secondary"}`}
                  >
                    <Pictogram id={sport ? sportIcon(b.id) : b.id} className={`size-9 flex-none ${dashed ? "opacity-50" : ""}`} />
                    <b className={`mt-2 text-[14.5px] font-extrabold leading-[1.15] ${dashed ? "text-muted-foreground" : ""}`}>{say((!sport && Menu.wayName(b.id)) || b.name, input.nouns, true)}</b>
                    {/* One name end to end: an option is found by its recipe's name too, and shows (and makes) the game by its own. */}
                    {!sport && Menu.FOLDS[b.id] && tileName(b.id) ? (
                      <span data-tile-in className="mt-0.5 line-clamp-2 text-detail leading-[1.25] text-muted-foreground">
                        In {tileName(b.id)}
                      </span>
                    ) : (
                      twin && <span className="mt-0.5 line-clamp-2 text-[12px] leading-[1.25] text-muted-foreground">{say(b.plain, input.nouns, true)}</span>
                    )}
                    {dashed && <span data-tile-why className="mt-auto pt-1 text-[12px] font-semibold text-muted-foreground">{st === "coming" ? "Coming" : st === "small" ? smallWhy(p.verdicts.get(b.id)) : "Needs setting up"}</span>}
                  </button>
                );
              })}
            </div>
            {!open && c.bases.length > PER && (
              <button type="button" data-gallery-every-all={c.id} onClick={() => p.setOpened([...p.opened, c.id])} className={`nd-press mt-1 flex min-h-11 items-center gap-1 text-[14.5px] font-bold text-muted-foreground ${FOCUS}`}>
                All {c.bases.length}
                <ChevronRight className="size-4" aria-hidden />
              </button>
            )}
          </section>
        );
      })}
      {!found && (
        <button type="button" data-gallery-surprise onClick={p.onSurprise} className={`nd-press mt-8 flex min-h-[56px] items-center gap-3 border-t border-border pt-1 text-left ${FOCUS}`}>
          <span className="grid size-10 flex-none place-items-center rounded-[10px] bg-secondary">
            <Shuffle className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-row font-bold">Surprise me</b>
            <small className="block text-detail text-muted-foreground">A game picked at random; change anything after</small>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}
