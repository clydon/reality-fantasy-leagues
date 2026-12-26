"use client";

import { useRef, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { ArrowUpDown, Check, ChevronDown, Info, Plus, Sparkles, User, X } from "lucide-react";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";
import type { Base, Spec } from "@/lib/game/start-gallery/index.js";
import { Face } from "../../show/parts";
import { Pictogram } from "./icons";
import { FOCUS, PICKED } from "./parts";
import { epOf, say, type Input } from "./model";

// Start a game's first screen, the sheet (docs/PLAN-create-a-game.md step B1; mock frames a-menu, a-menu-typed, b-menu, a-every,
// a-every-open, a-every-find). One order on every door: the header (the Sheet's), say it (our AI) as the first line with examples
// from this season, chips, squares drawn as their answer with Your own always last, then Every kind of game, the whole catalog as
// tiles. Which games each chip holds is the catalog's (start-gallery/menu.js); what a square draws is its game's own spec, so a
// square shows the game a tap opens.

type GM = typeof GalleryModule;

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
