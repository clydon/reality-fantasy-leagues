"use client";

// The Episodes lab's drawn pieces (docs/design-round/episodes-round2.md, §4 and §5), on Prime Time's own parts: the plate (the app's two
// halves in their colour, drawn for people and tribes), the vote board, a face with its night on it, the season's rail, a number that rolls,
// and the checker's lower third. One sign, one meaning (R3): leaving is a grey photo and a red word, a tribe is a field with its name on it,
// white along the top is yours. Development only.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Crown, Plus, X } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "@/components/motion";
import { colourField } from "../../sports/team-field";
import { Tag, useShowField } from "../../show/tonight/parts";
import { EASE, EASE_IN_OUT, T } from "../../show/tonight/motion";
import type { Lab } from "../../show/tonight/data";
import type { Ctx } from "./fix";
import { newsFor, newsOf, useFixes, type Fixing } from "./store";
import { ended, finalist, paidOf, pointsFor, signed, sum, whoOf, worthOf, type Moment, type Unit } from "./moments";

// ---------- numbers ----------

/** A number that rolls to its new value, digit over digit, after the wrong chip has lifted out (the fix's second beat). Still at rest. */
export function Num({ v, className = "", plus = true }: { v: number; className?: string; plus?: boolean }) {
  const calm = useReducedMotion();
  const [pair, setPair] = useState<[number, number]>([v, v]);
  if (pair[1] !== v) setPair([pair[1], v]);
  const [was, now] = pair;
  const text = (n: number) => (plus ? signed(n) : signed(n).replace("+", ""));
  if (was === now || calm) return <span className={className}>{text(now)}</span>;
  const go = { duration: T.slow, delay: 0.34, ease: EASE };
  return (
    <span className={`relative inline-grid overflow-hidden ${className}`}>
      <span className="sr-only">{text(now)}</span>
      <m.span key={`was${was}>${now}`} aria-hidden className="[grid-area:1/1]" initial={{ y: 0, opacity: 1 }} animate={{ y: "-105%", opacity: 0 }} transition={go}>
        {text(was)}
      </m.span>
      <m.span key={`now${was}>${now}`} aria-hidden className="[grid-area:1/1]" initial={{ y: "105%" }} animate={{ y: 0 }} transition={go}>
        {text(now)}
      </m.span>
    </span>
  );
}

// ---------- faces ----------

/** Someone's photo, and nothing on it: no tribe edge (Dina's red read as "went home"). `gone`: they left that night, or before. */
export function Pic({ name, ctx, size, gone, className = "", style }: { name: string; ctx: Ctx; size?: number; gone?: boolean; className?: string; style?: CSSProperties }) {
  const src = ctx.record.photos[name];
  return (
    <span className={`relative block flex-none overflow-hidden rounded-[2px] bg-secondary ${className}`} style={{ ...(size ? { width: size, height: size } : {}), ...style }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
        <img src={src} alt="" className={`size-full object-cover object-top ${gone ? "opacity-70 grayscale" : ""}`} />
      ) : (
        <span className="type-caption grid size-full place-items-center text-muted-foreground">{ctx.call(name).slice(0, 1)}</span>
      )}
    </span>
  );
}

export const tribeField = (ctx: Ctx, name: string, state: "lit" | "rest" = "lit") => {
  const c = ctx.sc.groups.find((g) => g.name === name)?.color;
  return c ? colourField(c, state) : "var(--secondary)";
};
/** A tribe's plate: its deep field, lit in a band along the top (a whole panel of Dina's red sat beside the red word for leaving). */
export const tribePlate = (ctx: Ctx, name: string) => `linear-gradient(180deg, ${tribeField(ctx, name)} 0 6px, ${tribeField(ctx, name, "rest")} 6px)`;
/** A tribe as its field with its name in it; a person as their photo. */
export function UnitPic({ u, ctx, size = 44, gone }: { u: Unit; ctx: Ctx; size?: number; gone?: boolean }) {
  if (!u.group) return <Pic name={u.name} ctx={ctx} size={size} gone={gone} />;
  return (
    <span className={`type-caption grid flex-none place-items-center overflow-hidden rounded-[2px] text-white ${gone ? "opacity-50 grayscale" : ""}`} style={{ width: size, height: size, fontSize: Math.round(size * (u.name.length > 5 ? 0.24 : 0.33)), background: tribeField(ctx, u.name) }}>
      {u.name}
    </span>
  );
}
/** A few faces overlapped, then how many more. */
export function FaceRow({ names, ctx, size = 28, max = 5, on = "var(--card)", gone }: { names: string[]; ctx: Ctx; size?: number; max?: number; on?: string; gone?: boolean }) {
  return (
    <span className="flex flex-none items-center" aria-hidden>
      {names.slice(0, max).map((n, i) => (
        <span key={n} className="rounded-[2px]" style={{ marginLeft: i ? -size * 0.26 : 0, boxShadow: `0 0 0 2px ${on}`, zIndex: max - i }}>
          <Pic name={n} ctx={ctx} size={size} gone={gone} />
        </span>
      ))}
    </span>
  );
}

// ---------- what a moment says ----------

/** How someone left, as the red word on them: the show's own where it's short ("Banished", "Murdered", "Quit"), else Out. */
export function wayOf(mo: Moment): string {
  if (mo.label.length <= 9 && !/^other$/i.test(mo.label)) return mo.label;
  // "Banished at the Round Table": the way itself.
  return /^\w{5,8}ed\s/.exec(mo.label)?.[0].trim() ?? "Out";
}
const leftWords = (mo: Moment) => (/^other$/i.test(mo.label) ? "Went home" : mo.label);
/** What it was worth, the same sum everywhere; and when it paid you, how much, in words, under it. */
export function Worth({ mo, ctx, className = "" }: { mo: Moment; ctx: Ctx; className?: string }) {
  const paid = paidOf(mo, ctx.game, ctx.facts);
  const each = worthOf(mo, ctx.game, ctx.facts);
  if (each == null || mo.kind === "group") return null;
  const many = sum(mo.units.map((u) => u.people.length)) > 1;
  return (
    <span data-worth className={`flex-none whitespace-nowrap text-right ${className}`}>
      <span className="block leading-none">
        <Num v={each} className="type-num text-num" />
        {many && <span className="type-small opacity-70"> each</span>}
      </span>
      {!!paid && <b className="type-small mt-0.5 block font-bold leading-none">{signed(paid)} to you</b>}
    </span>
  );
}
/** The app's band of light, for something under way. */
const Band = () => <span aria-hidden className="nd-busy-band motion-reduce:hidden" />;
/** Where a fix stands, as one word that means one thing. */
export function StateTag({ state }: { state: Fixing["state"] }) {
  return (
    <Tag tone={state === "fixed" ? "good" : "quiet"} className="relative overflow-hidden">
      {{ checking: "Being checked", fixed: "Fixed", kept: "No change" }[state]}
      {state === "checking" && <Band />}
    </Tag>
  );
}
/** A moment's news under its words, on a line or a plate. */
export function News({ f, className = "" }: { f: Fixing | undefined; className?: string }) {
  if (!f) return null;
  return (
    <span data-news={f.state} className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <StateTag state={f.state} />
      <span className="type-small">
        {f.state !== "kept" && `${f.by}: `}
        {f.says}
        {f.struck && <s className="ml-1 text-muted-foreground decoration-1">{f.label}</s>}
      </span>
    </span>
  );
}

// ---------- the plate (bolder: the round's one loud part) ----------

const fadeIn = (side: "left" | "right", hold = 58): CSSProperties => {
  const mask = `linear-gradient(${side === "left" ? "90deg" : "270deg"}, #000 ${hold}%, rgba(0,0,0,.4) ${hold + 20}%, transparent 100%)`;
  return { maskImage: mask, WebkitMaskImage: mask };
};
const SEAM: CSSProperties = { maskImage: "linear-gradient(90deg, transparent, #000 44px)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 44px)", marginLeft: -44, paddingLeft: 52 };

/** A name rising out of its baseline as the plate comes into view (once). */
function PlateName({ children, size, right, calm }: { children: ReactNode; size: string; right?: boolean; calm: boolean }) {
  return (
    // The mask is what's watched: the name itself starts outside it, so on its own it would never count as in view.
    <m.span className={`block overflow-hidden pb-[.08em] ${right ? "text-right" : ""}`} initial={calm ? false : "off"} whileInView="on" viewport={{ once: true }}>
      <m.span className={`type-caption block leading-[.94] text-white [text-shadow:0_1px_10px_rgba(0,0,0,.55)] ${size}`} variants={{ off: { y: "104%" }, on: { y: 0 } }} transition={{ duration: T.slow, delay: 0.1, ease: EASE }}>
        {children}
      </m.span>
    </m.span>
  );
}

/**
 * A big moment as the app draws a matchup: each side's picture at its outer edge, fading into its colour, the names over the foot. One
 * person: their photo at the right, their name at the left. Two: a half each. Three or four: a strip each. A tribe: its own colour, its
 * name as the picture, its people along the foot. Who left: the same, drained to grey, with the red word.
 */
export function Plate({ mo, ctx, h, onOpen, big, half, still, foot = true }: { mo: Moment; ctx: Ctx; h: number; onOpen?: () => void; big?: boolean; /** Half the screen's width. */ half?: boolean; still?: boolean; /** Its words and worth on a line under it. */ foot?: boolean }) {
  const field = useShowField(ctx.show);
  const calm = !!useReducedMotion() || !!still;
  const won = ended(mo);
  const out = mo.kind === "elimination" && !won && !finalist(mo);
  const units = mo.units;
  const tribes = units.every((u) => u.group);
  const ns = units.flatMap((u) => u.people);
  const ground = out ? "#171c28" : won ? "color-mix(in oklab, var(--good) 34%, #0b0e15)" : field.lit;
  const seen = { viewport: { once: true, amount: 0.35 }, transition: { duration: T.slow, ease: EASE } };
  const size = half && ns.length > 2 && !tribes ? "text-row" : half && ns.length > 1 && !tribes ? "text-num" : big && ns.length < 3 ? "text-headline" : ns.length < 3 || tribes ? "text-headline-card" : "text-num";
  const photo = (name: string, side: "left" | "right" | null, x: number) => {
    const src = ctx.record.photos[name];
    if (!src) return null;
    const cls = "absolute inset-0 size-full object-cover object-[50%_18%]";
    return (
      <m.span className="absolute inset-0" style={side ? fadeIn(side) : undefined} initial={calm ? false : { x, opacity: 0.5 }} whileInView={{ x: 0, opacity: 1 }} {...seen}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the cast's own photos */}
        <img src={src} alt="" className={`${cls} ${out ? "opacity-75 grayscale" : ""}`} />
        {/* The colour draining out of whoever left (their weight: slow, and once). */}
        {out && !calm && <m.img src={src} alt="" className={cls} initial={{ opacity: 1 }} whileInView={{ opacity: 0 }} viewport={{ once: true, amount: 0.35 }} transition={{ duration: T.news, delay: 0.25, ease: EASE_IN_OUT }} />}
      </m.span>
    );
  };
  const body = tribes ? (
    <span className="absolute inset-0 flex">
      {units.map((u, i) => (
        <m.span key={u.name} className="relative flex min-w-0 flex-1 flex-col justify-between overflow-hidden p-3.5" style={{ background: tribePlate(ctx, u.name), ...(i ? SEAM : {}) }} initial={calm ? false : { x: units.length > 1 && !i ? -24 : 24 }} whileInView={{ x: 0 }} {...seen}>
          <PlateName size={big ? "text-headline" : "text-headline-card"} calm={calm}>{u.name}</PlateName>
          <FaceRow names={u.people} ctx={ctx} size={units.length > 1 ? 36 : Math.min(60, Math.floor(340 / (0.26 + 0.74 * u.people.length)))} max={units.length > 1 ? 6 : 10} on={tribeField(ctx, u.name, "rest")} />
        </m.span>
      ))}
    </span>
  ) : ns.length > 4 ? (
    <span className="absolute inset-0 flex flex-col justify-between p-3.5">
      <PlateName size={size} calm={calm}>{ns.length} people</PlateName>
      <FaceRow names={ns} ctx={ctx} size={40} max={9} on={ground} />
    </span>
  ) : (
    <>
      <span className="absolute inset-0 flex">
        {ns.length === 1 ? (
          <span className="relative ml-auto h-full" style={{ width: big ? "74%" : "58%" }}>{photo(ns[0], "right", 24)}</span>
        ) : (
          ns.map((n, i) => (
            <span key={n} className="relative h-full min-w-0 flex-1">
              {photo(n, ns.length === 2 ? (i ? "right" : "left") : null, i < ns.length / 2 ? -24 : 24)}
            </span>
          ))
        )}
      </span>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.82))]" />
      <span className="absolute inset-x-3.5 bottom-3 flex items-end gap-2">
        {ns.map((n, i) => (
          <span key={n} className="min-w-0 flex-1">
            <PlateName size={size} right={ns.length === 2 && i === 1} calm={calm}>{ctx.call(n)}</PlateName>
          </span>
        ))}
      </span>
    </>
  );
  const inside = (
    <>
      <span className="relative block overflow-hidden" style={{ height: h, background: ground }}>
        {body}
        {(out || won) && (
          <m.span className="absolute left-0 top-3" initial={calm ? false : { x: -40, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: T.standard, delay: 0.5, ease: EASE }}>
            <Tag tone={out ? "live" : "good"} className="!py-1.5 !pl-3.5 !pr-5">
              {won && <Crown className="mr-1.5 size-3.5" aria-hidden />}
              {out ? wayOf(mo) : mo.label}
            </Tag>
          </m.span>
        )}
      </span>
      {foot && <PlateFoot mo={mo} ctx={ctx} door={!!onOpen} />}
    </>
  );
  const cls = "relative isolate block w-full overflow-hidden text-left text-white";
  if (!onOpen) return <div className={cls}>{inside}</div>;
  return (
    <button type="button" data-moment={mo.key} onClick={onOpen} aria-label={`${whoOf(units, ctx.call, 4)}: ${mo.label}. Open it`} className={`nd-press ${cls}`}>
      {inside}
    </button>
  );
}

/** What a plate was and what it was worth, on the line under it. */
export function PlateFoot({ mo, ctx, door }: { mo: Moment; ctx: Ctx; door?: boolean }) {
  const { fixes } = useFixes();
  return (
    <span className="flex h-full min-h-12 items-center gap-2 bg-card px-4 py-2 text-foreground">
      <span className="min-w-0 flex-1">
        <span className="type-row block">{ended(mo) ? "Won the season" : leavingWords(mo)}</span>
        <News f={newsOf(fixes, mo.ep, mo.type)} className="mt-1" />
      </span>
      <Worth mo={mo} ctx={ctx} />
      {door && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </span>
  );
}
const leavingWords = (mo: Moment) => (mo.kind === "elimination" ? leftWords(mo) : mo.label);

/** A small moment as a quiet line: the faces, who and what, what it was worth. */
export function Line({ mo, ctx, onOpen, first }: { mo: Moment; ctx: Ctx; onOpen: () => void; first?: boolean }) {
  const { fixes } = useFixes();
  const out = mo.kind === "elimination" && !ended(mo) && !finalist(mo);
  return (
    <button type="button" data-moment={mo.key} onClick={onOpen} className={`nd-press flex min-h-[56px] w-full items-center gap-3 py-2 text-left ${first ? "" : "border-t border-border"}`}>
      <span className="flex flex-none">
        {mo.units.slice(0, 3).map((u, i) => (
          <span key={u.name} className="rounded-[2px]" style={{ marginLeft: i ? (u.group ? 4 : -14) : 0, boxShadow: i && !u.group ? "0 0 0 2px var(--background)" : undefined }}>
            <UnitPic u={u} ctx={ctx} size={40} gone={out} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block">{whoOf(mo.units, ctx.call)}</b>
        <span className="type-small block text-muted-foreground">{mo.label}</span>
        <News f={newsOf(fixes, mo.ep, mo.type)} className="mt-1" />
      </span>
      <Worth mo={mo} ctx={ctx} />
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- the vote, as a board ----------

/** The rulebook's long line for a count, short enough to scan; anything else as the rulebook says it. */
const voteWords = (mo: Moment) => (/^received votes/i.test(mo.label) ? "Got votes and stayed" : /^zero votes/i.test(mo.label) ? "Got no votes" : mo.label);

/** How the vote went: a line for each way, its people by name and face (round 1 squeezed the four into one sentence). */
export function VoteBoard({ moments, ctx, onOpen, className = "" }: { moments: Moment[]; ctx: Ctx; onOpen: (m: Moment) => void; className?: string }) {
  const { fixes } = useFixes();
  if (!moments.length) return null;
  // How they voted, then who was voted for: the rulebook lists its counts the other way round.
  const votes = (x: Moment) => (/^voted/i.test(x.label) ? 0 : 1);
  const rows = moments.slice().sort((a, b) => votes(a) - votes(b) || Number(/against/i.test(a.label)) - Number(/against/i.test(b.label)));
  return (
    <div data-votes className={`rounded-[4px] bg-card px-3.5 ${className}`}>
      {rows.map((mo, i) => {
        const names = mo.units.flatMap((u) => u.people);
        return (
          <button key={mo.key} type="button" data-moment={mo.key} onClick={() => onOpen(mo)} className={`nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left ${i ? "border-t border-border" : ""}`}>
            <b className="type-num w-6 flex-none text-num">{names.length}</b>
            <span className="min-w-0 flex-1">
              <span className="type-row block leading-tight">{voteWords(mo)}</span>
              <span className="type-small block text-muted-foreground">{names.map(ctx.call).join(", ")}</span>
              <News f={newsOf(fixes, mo.ep, mo.type)} className="mt-1" />
            </span>
            <FaceRow names={names} ctx={ctx} size={28} max={4} />
            <Worth mo={mo} ctx={ctx} className="min-w-[42px] [&_.type-small]:hidden" />
          </button>
        );
      })}
    </div>
  );
}

// ---------- a person's night on their face ----------

/** A moment as a chip: the rulebook's own words without their alternatives ("Played an idol", not "an idol or advantage"), or its mark where those
 *  run long ("Cancelled votes"). */
export function chipOf(mo: Moment, ctx: Ctx): string {
  if (mo.kind === "elimination") return wayOf(mo);
  const { marks = {}, labels } = ctx.sc;
  const mark = marks[mo.type];
  const plain = voteWords(mo).replace(/ or \w+(?=$| (?:that|to|used|from|in|on|privately)\b)/g, "").replace(/ privately$/, "");
  const twin = Object.entries(marks).some(([k, v]) => v === mark && labels[k] !== labels[mo.type]);
  // The mark only where the words themselves run long: a mark cut to fit ("Played a Shot") says less than the words.
  return plain.length > 30 && mark && /\s/.test(mark) && !/\bthem$/.test(mark) && !twin ? mark : plain;
}

/**
 * Someone's whole night on their face: the photo, what they scored, and what they did as chips. Two chips that can't both be true sit one
 * over the other (R4). A fix lands here: the wrong chip lifts out, then the number rolls, then the tag turns.
 */
export function FaceCard({ name, night, points, ctx, ep, yours, onOpen, i = 0 }: { name: string; night: Moment[]; points: number | null; ctx: Ctx; ep: number; yours: boolean; onOpen: () => void; i?: number }) {
  const { fixes } = useFixes();
  const calm = useReducedMotion();
  const f = newsFor(fixes, ep, name);
  const gone = night.find((x) => x.kind === "elimination" && !ended(x) && !finalist(x));
  // What only a few did, and every line that scored: the lines on a card always add up to its number.
  const all = night.filter((x) => x.kind !== "elimination");
  const pays = (x: Moment) => (ctx.game ? sum(pointsFor(x, ctx.game, name, ctx.facts)) : 0);
  const chips = [...all.filter((x) => !x.minor), ...all.filter((x) => x.minor && pays(x))];
  if (!chips.length && !gone) chips.push(...all.slice(0, 1));
  // The card keeps its height while a fix lands, so the page under it never moves.
  const hold = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (f?.state === "checking" && !f.landed && hold.current) hold.current.style.minHeight = `${hold.current.offsetHeight}px`;
  }, [f?.state, f?.landed]);
  return (
    <m.button
      type="button"
      data-person={name}
      onClick={onOpen}
      aria-label={`${name}: ${night.map((x) => x.label).join(", ")}. Open their night`}
      className="nd-press relative flex min-w-0 flex-col overflow-hidden rounded-[3px] bg-card text-left"
      initial={calm ? false : { y: 8, opacity: 0.4 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: T.standard, delay: (i % 3) * 0.03, ease: EASE }}
    >
      <span className="relative block aspect-square w-full overflow-hidden">
        <Pic name={name} ctx={ctx} gone={!!gone} className="!absolute inset-0 !rounded-none" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.88))]" />
        {yours && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
        {gone && <Tag tone="live" className="absolute left-0 top-2">{wayOf(gone)}</Tag>}
        <span className="absolute inset-x-1.5 bottom-1.5 flex items-end justify-between gap-1 text-white">
          <b className={`type-caption min-w-0 leading-none ${ctx.call(name).length > 7 ? "text-detail" : "text-body"}`}>{ctx.call(name)}</b>
          {points != null && <Num v={points} className="type-num flex-none text-num leading-none" />}
        </span>
      </span>
      <span ref={hold} className="flex flex-1 flex-col gap-1.5 px-1.5 pb-2.5 pt-2">
        <AnimatePresence initial={false}>
          {chips.map((x) => (
            <m.span key={x.type} data-chip={x.type} className="flex items-baseline justify-between gap-1 text-detail font-medium leading-[1.2]" exit={calm ? { opacity: 0 } : { y: -14, opacity: 0, transition: { duration: T.standard, ease: EASE } }} layout={calm ? false : "position"} transition={{ duration: T.standard, delay: 0.3, ease: EASE }}>
              <span className="min-w-0">{chipOf(x, ctx)}</span>
              {pays(x) !== 0 && <b className="type-num flex-none text-detail">{signed(pays(x))}</b>}
            </m.span>
          ))}
        </AnimatePresence>
        {!chips.length && !gone && <span className="text-detail text-muted-foreground">Quiet night</span>}
        {f && (
          <span className="mt-auto pt-1">
            <StateTag state={f.state} />
          </span>
        )}
      </span>
    </m.button>
  );
}

// ---------- which episode ----------

/** The season as a slim rail: an episode a tile (who left it, its winner, or its standout), the one you're on ringed, the ones past your
 *  mark empty outlines. Tonight's strip carries the couch's faces and dates; here there's one job. */
export function Rail({ lab, ep, onPick }: { lab: Lab; ep: number; onPick: (n: number) => void }) {
  const seen = new Map(lab.seen.map((e) => [e.number, e]));
  const total = Math.max(lab.show.total, lab.mark);
  const place = (el: HTMLDivElement | null) => {
    if (!el || el.dataset.at === String(ep)) return;
    const glide = !!el.dataset.at && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: Math.max(0, (ep - 1) * 54 - el.clientWidth / 2 + 40), behavior: glide ? "smooth" : "auto" });
    el.dataset.at = String(ep);
  };
  return (
    <div ref={place} data-rail role="group" aria-label="Which episode" className="flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const e = seen.get(n);
        const outs = (e?.out ?? []).filter((o) => o.place !== 1);
        const winner = (e?.out ?? []).find((o) => o.place === 1);
        const photos = winner ? [winner.photo] : outs.length ? outs.slice(0, 2).map((o) => o.photo) : [lab.standouts[n]?.photo ?? null];
        const on = n === ep;
        if (!e)
          return (
            <span key={n} role="img" aria-label={`Episode ${n}, not seen yet`} className="type-num grid h-[58px] w-12 flex-none place-items-center rounded-[2px] text-num-row text-white/45 outline-1 -outline-offset-1 outline-white/20">
              {n}
            </span>
          );
        return (
          <button key={n} type="button" data-rail-ep={n} aria-current={on ? "true" : undefined} aria-label={`Episode ${n}`} onClick={() => onPick(n)} className={`nd-press relative h-[58px] w-12 flex-none overflow-hidden rounded-[2px] bg-secondary ${on ? "shadow-[0_0_0_2px_#fff]" : ""}`}>
            <span className="absolute inset-0 flex">
              {photos.map((p, k) =>
                p ? (
                  // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
                  <img key={k} src={p} alt="" className={`h-full min-w-0 flex-1 object-cover object-top ${outs.length && !winner ? "opacity-70 grayscale" : ""}`} />
                ) : null
              )}
            </span>
            <span aria-hidden className={`absolute inset-0 ${on ? "bg-[linear-gradient(180deg,transparent_45%,rgba(8,10,16,.85))]" : "bg-[linear-gradient(180deg,rgba(8,10,16,.25),rgba(8,10,16,.85))]"}`} />
            <b className="type-num absolute inset-x-0 bottom-1 text-center text-num-row text-white">{n}</b>
          </button>
        );
      })}
    </div>
  );
}

/** ‹ Episode 8 ›, for the directions that step instead of scroll. */
export function Stepper({ lab, ep, onPick, children }: { lab: Lab; ep: number; onPick: (n: number) => void; children: ReactNode }) {
  const btn = "nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-[rgba(16,14,21,.45)] text-white disabled:opacity-35";
  return (
    <div className="flex items-center gap-2 px-2">
      <button type="button" data-ep-back aria-label="The episode before" disabled={ep <= 1} onClick={() => onPick(ep - 1)} className={btn}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <span className="min-w-0 flex-1">{children}</span>
      <button type="button" data-ep-next aria-label="The next episode" disabled={ep >= lab.mark} onClick={() => onPick(ep + 1)} className={btn}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

// ---------- the checker's lower third (delight: the round's one flourish) ----------

const short = (n: string) => n.replace(/^ZT\s+/, "").split(" ")[0];
/** What a settled fix moved, in a line: "Sam −1 in Best Ball Bash · no places change". */
export function movedWords(f: Fixing): string {
  const w = f.moved;
  if (!w) return "";
  const lines = w.games.flatMap((g) => g.players.map((p) => ({ who: p.you ? "You" : short(p.name), you: p.you, d: p.delta, game: g.name })));
  const say = (l: (typeof lines)[number]) => `${l.who} ${signed(l.d)} in ${l.game}`;
  const lead = lines.find((l) => l.you) ?? lines[0];
  const others = new Set(lines.filter((l) => l.who !== lead?.who).map((l) => l.who)).size;
  const moved = !lead ? "No game changes" : `${say(lead)}${others ? `, and ${others} ${others === 1 ? "other changes" : "others change"}` : ""}`;
  return `${moved} · ${w.places.length ? `${w.places.length === 1 ? "a place changes" : `${w.places.length} places change`}` : "no places change"}`;
}

/** Over the tab bar while a fix is checked, then as it lands: a broadcast correcting itself. Several at once are one check. */
export function LowerThird({ ep, onAdd }: { ep: number; onAdd?: () => void }) {
  const { fixes, takeBack, fixing, setFixing } = useFixes();
  const calm = useReducedMotion();
  const [shut, setShut] = useState<number[]>([]);
  const live = fixes.filter((f) => f.ep === ep && f.state !== "kept" && f.id > 0 && !shut.includes(f.id));
  const checking = live.filter((f) => f.state === "checking");
  const f = checking.at(-1) ?? live.at(-1);
  const done = f?.state === "fixed";
  return (
    <div aria-live="polite" className="nd-fixed-x pointer-events-none fixed bottom-[calc(66px+env(safe-area-inset-bottom,0px))] z-20 overflow-hidden">
      <AnimatePresence>
        {fixing && onAdd && (
          <m.div key="ask" data-fixing initial={calm ? { opacity: 0 } : { y: "105%" }} animate={{ y: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { y: "105%" }} transition={{ duration: T.standard, ease: EASE }} className="pointer-events-auto flex min-h-[68px] items-center gap-3 bg-plate px-4 text-plate-foreground">
            <b className="type-row min-w-0 flex-1">Tap what’s wrong</b>
            <button type="button" data-fixing-add onClick={onAdd} className="nd-press type-row flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3 font-bold outline-1 -outline-offset-1 outline-edge">
              <Plus className="size-[18px]" aria-hidden />
              Something’s missing
            </button>
            <button type="button" aria-label="Stop fixing" onClick={() => setFixing(false)} className="nd-press -mr-2 grid size-11 flex-none place-items-center">
              <X className="size-5" aria-hidden />
            </button>
          </m.div>
        )}
        {f && !fixing && (
          <m.div key="third" data-lower-third={f.state} initial={calm ? { opacity: 0 } : { y: "105%" }} animate={{ y: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { y: "105%" }} transition={{ duration: T.standard, ease: EASE }} className="pointer-events-auto relative flex min-h-[68px] items-stretch overflow-hidden bg-plate text-plate-foreground">
            <span className={`type-caption relative flex w-[88px] flex-none items-center overflow-hidden py-2 pl-4 pr-4 text-body leading-[1.02] [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)] ${done ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>
              <AnimatePresence mode="popLayout" initial={false}>
                <m.span key={f.state} initial={calm ? { opacity: 0 } : { y: 40 }} animate={{ y: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { y: -40 }} transition={{ duration: T.standard, ease: EASE }}>
                  {done ? "Fixed" : "Being checked"}
                </m.span>
              </AnimatePresence>
              {!done && <Band />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center py-2 pl-2">
              <b className="type-row block leading-tight">{checking.length > 1 ? `${checking.length} fixes, one check` : f.says}</b>
              {checking.length < 2 && <span className={`type-small block ${f.struck ? "text-plate-muted line-through decoration-1" : ""}`}>{f.label}</span>}
              <span className="type-small block text-plate-muted">{done ? movedWords(f) : checking.length > 1 ? checking.map((x) => x.says).join(" · ") : f.asking}</span>
            </span>
            {done ? (
              <button type="button" data-third-close aria-label="Close" onClick={() => setShut((s) => [...s, ...live.map((x) => x.id)])} className="nd-press type-row min-h-11 flex-none px-4 font-bold">
                OK
              </button>
            ) : (
              <button type="button" data-take-back onClick={() => takeBack(f.id)} className="nd-press min-h-11 flex-none whitespace-nowrap pl-2 pr-4 text-detail font-bold underline decoration-1 underline-offset-4">
                Take it back
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
