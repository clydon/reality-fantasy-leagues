"use client";

// How it plays (PLAN-create-a-game.md B5b, decisions 46 to 49; the page spec is docs/design-round/create-a-game-b5b-spec.md): a game
// learnt without opening it. A sheet over Start a game with two depths: the glance, one strip of up to four beats drawn from the
// spec's parts (Once · Before · During · To win, the bracket over what repeats every episode), then the read, the engine's own rules
// by when they happen (start-gallery/explain.js; describe.js tags each rule). Set it up is the one live thing (PFD R1): the drawings
// are still, outlined, with no ▾, and a tap on one scrolls to its part of the read (every tap answers). ‹ › and a sideways swipe
// step through the chip's or the category's games (the sheet's stepper, as a player's sheet steps through the table).
// Real faces only in moves (who you'd draft, start or pick), in the cast's alphabetical order, never beside a result: results are
// tokens (PFD R4). A dashed game (coming, or needing something) opens here too, and says why in plain words, never a code.

import { useRef, type ReactNode } from "react";
import { ArrowLeftRight, ArrowRight, ArrowUpDown, CalendarDays, Check, Flag, Info, Repeat, Table, TrendingUp, User } from "lucide-react";
import type { Beat, Glance, Read } from "@/lib/game/start-gallery/explain.js";
import { Sheet } from "../../ui/sheet";
import { Face } from "../../show/parts";
import { SEAT_COLOURS } from "./pictures";
import { FOCUS, StatTable } from "./parts";

export interface HowItem {
  /** The game: a base's id, or a matchup square's. */
  key: string;
  name: string;
  /** Its pictogram. */
  icon: string;
  /** "Like Survival pool, plus 2 lives · Buyback", else the catalog's plain line. */
  line: string;
  /** plays, or dashed: coming, needs, off. */
  state: string;
  /** A dashed game's reason, as the catalog says it ("Coming: C8", "Needs a game on this couch last season"). */
  why: string | null;
  /** A dashed game's words (it has no spec to draw). */
  about: string;
  glance: Glance | null;
  read: Read | null;
  /** A stat table too long for the rules' words (the engine's `table`), laid out after them. */
  table?: { stat: string; label: string; points: number | null; note: string | null }[] | null;
  /** How long it runs ("Episode 12 to the finale", "Thu 8:15 PM · Vikings at Patriots"). */
  span: string | null;
  /** Set it up, saying where it goes when that isn't here ("Set it up on Patriots games"). */
  setUp: { label: string; go: () => void } | null;
}

export type HowPeople = { name: string; photo: string | null }[];

const WHEN: Record<Beat["when"], string> = { start: "Once", each: "Before", watch: "During", win: "To win" };
const READ: { id: keyof Read; head: (part: string, one: boolean) => string; at: Beat["when"][] }[] = [
  { id: "start", head: () => "Before it starts", at: ["start"] },
  { id: "each", head: (part, one) => (one ? `The ${part}` : `Each ${part}`), at: ["each", "watch"] },
  { id: "win", head: () => "How you win", at: ["win"] },
  { id: "odd", head: () => "The odd cases", at: [] },
];

/** A dashed game's why, in plain words: no code names ("Coming: C8"). */
export function whyWords(state: string, why: string | null): { head: string; line: string } {
  if (state === "coming") return { head: "Not playable yet", line: "We're still building it." };
  const plain = (why ?? "").replace(/^Coming:.*$/i, "").replace(/:\s*[A-Z]\d+[a-z]?$/, "").trim();
  return { head: state === "needs" ? "Needs something first" : "Can't be played here yet", line: plain ? `${plain.replace(/^./, (c) => c.toUpperCase())}${/[.!?]$/.test(plain) ? "" : "."}` : "Not on this page." };
}

export function HowItPlays({ items, index, onIndex, onClose, people, group }: { items: HowItem[]; index: number; onIndex: (i: number) => void; onClose: () => void; people: HowPeople; group: string }) {
  const item = items[index] ?? null;
  const sections = useRef<Partial<Record<keyof Read, HTMLElement | null>>>({});
  if (!item) return null;
  const faces = [...people].sort((a, b) => a.name.localeCompare(b.name));
  const dashed = item.state !== "plays";
  const why = dashed ? whyWords(item.state, item.why) : null;
  const go = (w: Beat["when"]) => {
    const id = READ.find((r) => r.at.includes(w))?.id;
    const el = id ? sections.current[id] : null;
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <Sheet
      open
      low
      onOpenChange={(o) => !o && onClose()}
      title={item.name}
      subtitle={item.line}
      stepper={
        items.length > 1
          ? {
              prev: index > 0 ? items[index - 1].name : null,
              next: index < items.length - 1 ? items[index + 1].name : null,
              onStep: (d) => onIndex(Math.min(items.length - 1, Math.max(0, index + d))),
            }
          : undefined
      }
      foot={
        <div data-how-foot>
          <p className="mb-2 text-center text-[13px] font-semibold text-muted-foreground" data-how-pos>
            {items.length > 1 ? `${index + 1} of ${items.length} · ${group}` : group}
          </p>
          {item.state === "small" && item.setUp ? (
            // Too small a couch, with computer players to make up the count (round e2r, R5): the need, then the way in.
            <div data-how-way-in>
              <p data-how-why className="mb-2 text-center text-[14.5px] leading-snug text-muted-foreground">{why?.line}</p>
              <button type="button" data-how-setup onClick={item.setUp.go} className="nd-press type-caption flex h-[52px] w-full items-center justify-center gap-1 rounded-[12px] bg-chyron px-4 text-[20px] text-chyron-foreground hover:brightness-110">
                <span className="truncate">{item.setUp.label}</span>
                <ArrowRight className="size-5 flex-none" aria-hidden />
              </button>
            </div>
          ) : dashed || !item.setUp ? (
            <p data-how-why className="flex min-h-[52px] flex-col items-center justify-center text-center text-[14.5px] leading-snug text-muted-foreground">
              <b className="text-[15.5px] text-foreground">{why?.head ?? "Not playable here"}</b>
              {why?.line}
            </p>
          ) : (
            <button type="button" data-how-setup onClick={item.setUp.go} className="nd-press type-caption flex h-[52px] w-full items-center justify-center gap-1 rounded-[12px] bg-chyron px-4 text-[20px] text-chyron-foreground hover:brightness-110">
              <span className="truncate">{item.setUp.label}</span>
              <ArrowRight className="size-5 flex-none" aria-hidden />
            </button>
          )}
        </div>
      }
    >
      <div data-how={item.key} data-how-state={item.state} className="pb-2">
        {dashed || !item.glance ? (
          <p data-how-about className="mt-1 rounded-[14px] p-3.5 text-[15px] leading-snug outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge/70">
            {item.about}
          </p>
        ) : (
          <>
            <Strip glance={item.glance} faces={faces} onBeat={go} />
            {item.span && (
              <p data-how-span className="mt-3 flex items-center gap-2 px-0.5 text-[14.5px] text-muted-foreground">
                <CalendarDays className="size-[17px] flex-none" aria-hidden />
                {item.span}
              </p>
            )}
            {item.read && (
              <div data-how-read className="mt-6 flex flex-col gap-6">
                {READ.map((r) => {
                  const rules = item.read![r.id];
                  if (!rules.length) return null;
                  const beat = item.glance!.beats.find((b) => r.at.includes(b.when)) ?? null;
                  return (
                    <section key={r.id} ref={(el) => void (sections.current[r.id] = el)} data-how-section={r.id} className="scroll-mt-3">
                      <div className="mb-2 flex min-h-10 items-center gap-2.5">
                        {beat && (
                          <span aria-hidden className="-mr-3 flex h-10 min-w-[60px] flex-none origin-left scale-[0.8] items-center gap-[3px] pl-1">
                            <Draw b={beat} faces={faces} />
                          </span>
                        )}
                        <h3 className="type-caption text-[17px] tracking-[0.05em] text-muted-foreground">{r.head(item.glance!.part, item.glance!.one)}</h3>
                      </div>
                      <div className={`flex flex-col gap-2 ${r.id === "odd" ? "text-[14.5px] text-muted-foreground" : "text-[15px]"} leading-[1.45]`}>
                        {rules.map((x, i) => (
                          <p key={i}>{x}</p>
                        ))}
                      </div>
                    </section>
                  );
                })}
                {item.table && item.table.length > 0 && <StatTable rows={item.table} />}
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** The glance: the beats left to right, Example over them, the bracket over what repeats, every caption on one line. */
function Strip({ glance, faces, onBeat }: { glance: Glance; faces: HowPeople; onBeat: (w: Beat["when"]) => void }) {
  const { beats, repeats, just, part } = glance;
  const cols = { gridTemplateColumns: `repeat(${beats.length}, minmax(0, 1fr))` };
  return (
    <section data-how-glance aria-label="How it plays, an example" className="rounded-[16px] bg-secondary px-2.5 pb-3 pt-3">
      <p className="mx-1 mb-2.5 flex items-center gap-1.5 text-[12.5px] font-bold text-foreground/80">
        <Info className="size-[15px]" aria-hidden />
        Example · made-up numbers
      </p>
      {repeats && (
        <div className="grid" style={cols} aria-hidden>
          <div className="mx-2.5 mb-1.5 text-center text-[11.5px] font-bold text-muted-foreground" style={{ gridColumn: `${repeats[0] + 1} / ${repeats[1] + 2}` }} data-how-every>
            <Repeat className="mr-1 inline size-[13px] align-[-2px]" />
            every {part}
            <i className="mt-[3px] block h-2 rounded-t-[4px] border-[1.5px] border-b-0 border-muted-foreground/60" />
          </div>
        </div>
      )}
      <div className="grid gap-x-1" style={cols}>
        {beats.map((b, i) => (
          <button key={i} type="button" data-how-beat={b.when} onClick={() => onBeat(b.when)} aria-label={`${b.words}, ${WHEN[b.when]}: read about it`} className={`flex min-w-0 flex-col items-center rounded-[10px] px-0.5 text-center ${FOCUS}`}>
            <span aria-hidden className="flex h-[58px] items-center justify-center gap-[3px] text-foreground">
              <Draw b={b} faces={faces} />
            </span>
            <b className="mt-1.5 flex min-h-[2.3em] items-start justify-center text-[14.5px] font-extrabold leading-[1.15] [text-wrap:balance]">{b.words}</b>
            <span className="mt-0.5 text-[12px] font-semibold text-muted-foreground">{b.when === "watch" && just ? "Just watch" : WHEN[b.when]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ---------- the drawings: still, outlined; a mark (a bar, a pip, a tick) may be filled ----------

const Tok = ({ children, on = false, className = "" }: { children: ReactNode; on?: boolean; className?: string }) => (
  <span className={`inline-grid h-6 min-w-[30px] place-items-center rounded-[7px] px-1.5 text-[13px] font-extrabold tabular-nums ${on ? "text-foreground shadow-[inset_0_0_0_1.5px_currentColor]" : "text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--color-edge)]"} ${className}`}>{children}</span>
);

function Person({ i, faces, size, ring }: { i: number; faces: HowPeople; size: number; ring?: string }) {
  const p = faces.length ? faces[i % faces.length] : null;
  const style = { width: size, height: size, boxShadow: `0 0 0 2px var(--color-secondary)${ring ? `, 0 0 0 4px ${ring}` : ""}` };
  return p ? (
    <Face src={p.photo} name={p.name} loading="lazy" className="flex-none rounded-full object-cover object-[50%_18%] text-[11px]" style={style} />
  ) : (
    <span className="grid flex-none place-items-center rounded-full bg-foreground/[0.08] text-muted-foreground" style={style}>
      <User className="size-3/5" aria-hidden />
    </span>
  );
}

const Heart = () => (
  <svg viewBox="0 0 24 24" className="size-5 flex-none fill-live" aria-hidden>
    <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
  </svg>
);

const Bars = ({ hs, lit, cut }: { hs: number[]; lit: number[]; cut?: number }) => (
  <span className="flex h-10 items-end gap-[3px]">
    {hs.map((h, i) =>
      h === 0 ? (
        <span key={i} className="w-2" />
      ) : (
        <i key={i} className={`relative w-[11px] rounded-t-[3px] ${lit.includes(i) ? "bg-foreground" : "bg-foreground/[0.14]"}`} style={{ height: h }}>
          {cut === i && <span className="absolute -inset-x-[3px] top-1/2 h-0.5 -rotate-[35deg] bg-live" />}
        </i>
      ),
    )}
  </span>
);

const TickDot = ({ big = false }: { big?: boolean }) => (
  <i className={`grid place-items-center rounded-full bg-good text-good-foreground ${big ? "size-[26px]" : "size-[18px]"}`}>
    <Check className={big ? "size-4" : "size-3"} strokeWidth={3.5} />
  </i>
);

export function Draw({ b, faces }: { b: Beat; faces: HowPeople }) {
  const n = typeof b.n === "number" ? b.n : null;
  switch (b.pic) {
    case "draft": {
      // At most four faces, so a strip's column holds them (a bigger team says its number in the words).
      const show = n && n > 5 ? 3 : Math.min(n ?? 3, 4);
      return (
        <>
          <span className="flex [&>*+*]:-ml-[7px]">{Array.from({ length: show }, (_, i) => <Person key={i} i={i} faces={faces} size={20} />)}</span>
          {n && n > 5 ? <Tok className="ml-1">+{n - 3}</Tok> : null}
        </>
      );
    }
    case "snake":
      return <span className="flex gap-1.5">{[0, 1, 2].map((i) => <Person key={i} i={i} faces={faces} size={17} ring={SEAT_COLOURS[i]} />)}</span>;
    case "dealt":
      return <span className="grid h-10 w-[30px] place-items-center rounded-[6px] font-extrabold text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--color-edge)]">?</span>;
    case "bid":
    case "buy":
      return (
        <span className="flex items-end">
          <Person i={3} faces={faces} size={34} />
          <Tok className="-ml-2 h-5 bg-secondary text-[12px]">{b.pic === "bid" ? 40 : 25}</Tok>
        </span>
      );
    case "grid":
      return (
        <span className="grid grid-cols-[repeat(5,8px)] gap-0.5">
          {Array.from({ length: 20 }, (_, i) => <i key={i} className={`size-2 rounded-[2px] ${[6, 13].includes(i) ? "bg-foreground" : "bg-foreground/[0.14]"}`} />)}
        </span>
      );
    case "ask":
      if (b.answer === "overUnder" && typeof b.line === "number")
        return (
          <>
            <span className="type-caption grid h-10 place-items-center rounded-[8px] px-2 text-[24px] tabular-nums shadow-[inset_0_0_0_1.5px_var(--color-edge)]">{b.line}</span>
            <ArrowUpDown className="size-[22px] text-muted-foreground" aria-hidden />
          </>
        );
      if (b.answer === "yesNo")
        return (
          <span className="flex gap-[3px]">
            <Tok>YES</Tok>
            <Tok>NO</Tok>
          </span>
        );
      if (b.answer === "person")
        return (
          <>
            <Person i={5} faces={faces} size={34} />
            <Tok>?</Tok>
          </>
        );
      return (
        <span className="flex flex-col gap-1">
          {Array.from({ length: Math.min(n ?? 2, 3) }, (_, i) => (
            <span key={i} className="flex items-center gap-1">
              <b className="grid size-[15px] place-items-center rounded-[4px] text-[10px] shadow-[inset_0_0_0_1.5px_var(--color-edge)]">?</b>
              <i className="h-[5px] w-[30px] rounded-full bg-foreground/[0.14]" />
            </span>
          ))}
        </span>
      );
    case "stages":
      return (
        <>
          <Tok>1</Tok>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
          <Tok>2</Tok>
        </>
      );
    case "trade":
      return <ArrowLeftRight className="size-[30px]" aria-hidden />;
    case "lineup": {
      const lit = Math.min(n ?? 3, 3);
      const bench = Math.min(Math.max((b.of ?? lit + 2) - (n ?? lit), 0), 2);
      return (
        <>
          <span className="flex [&>*+*]:-ml-1">{Array.from({ length: lit }, (_, i) => <Person key={i} i={i} faces={faces} size={20} ring="var(--color-foreground)" />)}</span>
          <span className="ml-1 flex gap-0.5">{Array.from({ length: bench }, (_, i) => <i key={i} className="size-2.5 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />)}</span>
        </>
      );
    }
    case "pick":
      return <Person i={4} faces={faces} size={36} ring="var(--color-foreground)" />;
    case "rank":
      return (
        <span className="flex flex-col gap-0.5 text-[11px] font-extrabold text-muted-foreground">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex items-center gap-1">
              {i + 1} <Person i={i + 6} faces={faces} size={15} />
            </span>
          ))}
        </span>
      );
    case "card":
    case "tick":
      return (
        <span className="grid grid-cols-[repeat(3,12px)] gap-[3px]">
          {[1, 0, 0, 0, 1, 0, 0, 0, b.pic === "tick" ? 1 : 0].map((t, i) => <i key={i} className={`size-3 rounded-[3px] ${t ? "bg-foreground" : "bg-foreground/[0.14]"}`} />)}
        </span>
      );
    case "moments":
    case "place":
      return (
        <span className="flex flex-col gap-[3px]">
          <Tok>{b.pic === "moments" ? "+3" : "+1"}</Tok>
          <Tok className="ml-3">+1</Tok>
        </span>
      );
    case "stats":
      return <Table className="size-[30px]" aria-hidden />;
    case "lives":
      return <span className="flex">{Array.from({ length: Math.min(n ?? 2, 4) }, (_, i) => <Heart key={i} />)}</span>;
    case "streak":
      return (
        <span className="flex gap-[3px]">
          <TickDot />
          <TickDot />
          <TickDot />
        </span>
      );
    case "right":
      return <TickDot big />;
    case "quarters":
      return (
        <span className="grid grid-cols-2 gap-[3px]">
          {["Q1", "Q2", "Q3", "F"].map((q) => (
            <Tok key={q} on={q === "Q2"} className="h-5 min-w-0 text-[11px]">
              {q}
            </Tok>
          ))}
        </span>
      );
    case "most":
      return <Bars hs={[22, 38, 15]} lit={[1]} />;
    case "h2h":
      return <Bars hs={[32, 22, 0, 18, 28]} lit={[0, 4]} />;
    case "cut":
      return <Bars hs={[30, 24, 34, 12]} lit={[]} cut={3} />;
    case "standing":
      return (
        <span className="flex items-center gap-[5px]">
          {[0, 1, 2].map((i) => <i key={i} className="size-3 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />)}
          <i className="size-4 rounded-full bg-foreground" />
        </span>
      );
    case "race":
      return (
        <>
          <Flag className="size-[26px]" aria-hidden />
          <Tok>{n ?? 50}</Tok>
        </>
      );
    case "coop":
      return (
        <span className="flex">
          <Heart />
          <Heart />
          <Heart />
        </span>
      );
    case "worth":
      return <TrendingUp className="size-8" aria-hidden />;
    default:
      return null;
  }
}
