"use client";

// The Episodes tab's drawn pieces (docs/design-round/episodes-round2.md §4 and §5), on Prime Time's own parts: the plate (the app's halves
// in their colour, drawn for people and tribes), the lower third, a face with its night on it, the vote as a board, and a number that
// rolls. One sign, one meaning: leaving is a grey photo and a red word, a tribe is a field with its name on it, white along the top is
// yours. What moves plays only on news: an episode arriving (`ctx.play`), a fix landing (landing.ts); otherwise everything is simply there.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronRight, Crown } from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "@/new/ui/motion";
import { wasA } from "@/lib/game/finished";
import { TOLD_LATER, TOLD_LATER_KEY } from "@/lib/game/told-later";
import type { FixesRead, FixView, ScoreIt } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { colourField } from "../../sports/team-field";
import { CaptainTag } from "../../ui/captain";
import { FitLine } from "../../ui/fit-line";
import { EASE, EASE_IN_OUT, T } from "../tonight/motion";
import { Tag, useShowField } from "../tonight/parts";
import { newsFor, newsOf } from "./fixes";
import { News, StateTag } from "./fixing";
import { broughtBy, cameBack, chipOf, ended, heldOf, leaving, paidOf, pointsFor, signed, sum, voteWords, wayOf, wayWords, whoOf, worthOf, type Call, type Moment, type RecordFact, type RecordNight, type ResultsRecord, type Unit } from "./moments";

/** What every part of an episode's page reads. */
export interface Ctx {
  seasonId: string;
  couchId: string | null;
  show: ShowData;
  rec: ResultsRecord;
  facts: RecordFact[];
  sc: ScoreIt;
  ep: number;
  /** Your game's night, or null: someone who plays none here, or an episode the game doesn't play. */
  night: RecordNight | null;
  call: Call;
  /** Whoever's with somebody and isn't playing for themselves (a dancer's pro), by name; none where nobody is. */
  mate?: (name: string) => string | null;
  /** What somebody was, on a show with secret roles, once they've left ("Traitor"). */
  was?: (name: string) => string | null;
  /** The episode is news: its parts arrive (motion). */
  play: boolean;
  /** Every fix on the season as far as you've seen; and what you may do about one (null until known, and in a read-only look). */
  fixes: FixView[];
  fix: FixesRead | null;
}

// ---------- numbers ----------

/** A number that rolls to its new value, the new over the old, once the wrong line has lifted out (a fix's second beat). Still at rest, and
 *  plain text again once it has settled. */
export function Num({ v, className = "" }: { v: number; className?: string }) {
  const calm = useReducedMotion();
  const [pair, setPair] = useState<[number, number]>([v, v]);
  if (pair[1] !== v) setPair([pair[1], v]);
  const [was, now] = pair;
  if (was === now) return <span className={className}>{signed(now)}</span>;
  const done = () => setPair((p) => [p[1], p[1]]);
  if (calm)
    return (
      <m.span key={`${was}>${now}`} className={className} initial={{ opacity: 0.2 }} animate={{ opacity: 1 }} transition={{ duration: T.quick }} onAnimationComplete={done}>
        {signed(now)}
      </m.span>
    );
  const go = { duration: T.slow, delay: 0.26, ease: EASE };
  return (
    <span data-rolling className={`relative inline-grid overflow-hidden ${className}`}>
      <span className="sr-only">{signed(now)}</span>
      <m.span key={`was${was}>${now}`} aria-hidden className="[grid-area:1/1]" initial={{ y: 0, opacity: 1 }} animate={{ y: "-105%", opacity: 0 }} transition={go}>
        {signed(was)}
      </m.span>
      <m.span key={`now${was}>${now}`} aria-hidden className="[grid-area:1/1]" initial={{ y: "105%" }} animate={{ y: 0 }} transition={go} onAnimationComplete={done}>
        {signed(now)}
      </m.span>
    </span>
  );
}
/** Whoever a result is, changed by a fix while you look: the new name and face rise into the old one's place (its first beat). */
function Swap({ of, className = "", children }: { of: string; className?: string; children: ReactNode }) {
  const calm = useReducedMotion();
  const [painted] = useState(of);
  return (
    <m.span key={of} className={className} initial={of === painted ? false : calm ? { opacity: 0 } : { y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: calm ? T.quick : T.standard, ease: EASE }}>
      {children}
    </m.span>
  );
}

// ---------- faces ----------

/** Someone's photo, and nothing on it: no tribe edge (a red tribe's read as "went home"). `gone`: they left that night. */
export function Pic({ name, ctx, size, gone, className = "", style }: { name: string; ctx: Ctx; size?: number; gone?: boolean; className?: string; style?: CSSProperties }) {
  const src = ctx.rec.photos[name];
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

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const tribeField = (ctx: Ctx, name: string, state: "lit" | "rest" = "lit") => {
  const c = ctx.sc.groups.find((g) => g.name === name)?.color;
  return c ? colourField(c, state) : "var(--secondary)";
};
/** A tribe's plate: its deep field, lit in a band along the top (a whole panel of a red tribe sat beside the red word for leaving). */
const tribePlate = (ctx: Ctx, name: string) => `linear-gradient(180deg, ${tribeField(ctx, name)} 0 6px, ${tribeField(ctx, name, "rest")} 6px)`;
/** How big a tribe's name is in a square of its colour: a third of it, or as its longest word fits, and never under ten pixels. */
const nameIn = (name: string, size: number) => Math.max(10, Math.min(size / 3, (size - 6) / (0.48 * Math.max(...name.split(/\s+/).map((w) => w.length)))));
/** A tribe as its field with its name in it; a person as their photo. */
export function UnitPic({ u, ctx, size = 44, gone }: { u: Unit; ctx: Ctx; size?: number; gone?: boolean }) {
  if (!u.group) return <Pic name={u.name} ctx={ctx} size={size} gone={gone} />;
  return (
    <span className="type-caption grid flex-none place-items-center overflow-hidden rounded-[2px] text-center text-white" style={{ width: size, height: size, fontSize: nameIn(u.name, size), background: tribeField(ctx, u.name) }}>
      {u.name}
    </span>
  );
}
/** A few faces overlapped. `fit`: only as many as there's room for, each of them whole. */
export function FaceRow({ names, ctx, size = 28, max = 5, on = "var(--card)", fit }: { names: string[]; ctx: Ctx; size?: number; max?: number; on?: string; fit?: boolean }) {
  return (
    <span className={fit ? "flex min-w-0 flex-1 flex-wrap gap-y-1 overflow-hidden" : "flex flex-none items-center"} style={fit ? { height: size } : undefined} aria-hidden>
      {names.slice(0, max).map((n, i) => (
        <span key={n} className="rounded-[2px]" style={{ marginLeft: i ? -size * 0.26 : 0, boxShadow: `0 0 0 2px ${on}`, zIndex: max - i }}>
          <Pic name={n} ctx={ctx} size={size} />
        </span>
      ))}
    </span>
  );
}

// ---------- what a moment was worth ----------

/** What it was worth, the same sum everywhere; and when it paid you, how much, under it (`flat`: after it, on a plate's own line). */
export function Worth({ mo, ctx, flat, className = "" }: { mo: Moment; ctx: Ctx; flat?: boolean; className?: string }) {
  const each = worthOf(mo, ctx.night, ctx.facts);
  if (each == null) return null;
  const paid = paidOf(mo, ctx.night, ctx.facts);
  const many = sum(mo.units.map((u) => u.people.length)) > 1;
  // One person, once: the number is what it paid you, said once ("−3 to you").
  const same = !many && paid === each;
  return (
    <span data-worth className={`flex-none whitespace-nowrap ${flat ? "flex items-baseline gap-1.5" : "text-right"} ${className}`}>
      <span className={flat ? "" : "block leading-none"}>
        <Num v={each} className="type-num text-num" />
        {/* On a plate, the one number up there says what it counts; under it, they all do. */}
        {(many || flat) && <span className="type-small opacity-85">{`${flat ? ` ${Math.abs(each) === 1 ? "point" : "points"}` : ""}${many ? " each" : ""}`}</span>}
      </span>
      {!!paid && same && <b className={`type-small font-bold ${flat ? "" : "mt-0.5 block leading-none"}`}>to you</b>}
      {!!paid && !same && <b className={`type-small font-bold ${flat ? "" : "mt-0.5 block leading-none"}`}>{signed(paid)} to you</b>}
    </span>
  );
}

/** The same, for whoever hears the page: ", −3 each, −3 to you". */
export function worthWords(mo: Moment, ctx: Ctx): string {
  const each = worthOf(mo, ctx.night, ctx.facts);
  if (each == null) return "";
  const paid = paidOf(mo, ctx.night, ctx.facts);
  return `, ${signed(each)}${sum(mo.units.map((u) => u.people.length)) > 1 ? " each" : ""}${paid ? `, ${signed(paid)} to you` : ""}`;
}

// ---------- the plate ----------

const fadeIn = (side: "left" | "right", hold = 58): CSSProperties => {
  const mask = `linear-gradient(${side === "left" ? "90deg" : "270deg"}, #000 ${hold}%, rgba(0,0,0,.4) ${hold + 20}%, transparent 100%)`;
  return { maskImage: mask, WebkitMaskImage: mask };
};
const SEAM: CSSProperties = { maskImage: "linear-gradient(90deg, transparent, #000 44px)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 44px)", marginLeft: -44, paddingLeft: 52 };
/** Who left: a drained ground, never a colour. */
const GONE = "#171c28";

/** A plate's names, by how big it is and how many are on it: each wraps at its spaces, and only a word too long for its place steps down. */
const NAME_AT = { "text-headline": [40, 36, 32, 28, 24], "text-headline-card": [30, 27, 24, 21, 18], "text-num": [22, 20, 18, 16, 14, 12] };
/** A name rising out of its baseline as the plate comes into view (once). */
function PlateName({ children, size, right, calm }: { children: string; size: keyof typeof NAME_AT; right?: boolean; calm: boolean }) {
  return (
    // The mask is what's watched: the name itself starts outside it, so on its own it would never count as in view.
    <m.span className={`block overflow-hidden pb-[.08em] ${right ? "text-right" : ""}`} initial={calm ? false : "off"} whileInView="on" viewport={{ once: true }}>
      <m.span className={`type-caption block leading-[.94] text-white [text-shadow:0_1px_10px_rgba(0,0,0,.55)] ${size}`} variants={{ off: { y: "104%" }, on: { y: 0 } }} transition={{ duration: T.slow, delay: 0.1, ease: EASE }}>
        <FitLine two="first" leading={0.94} className="name-gap" sizes={NAME_AT[size]}>
          {children}
        </FitLine>
      </m.span>
    </m.span>
  );
}

/**
 * A big moment as the app draws a matchup: each side's picture at its outer edge, fading into its colour, the names over the foot. One
 * person: their photo at the right, their name at the left. Two: a half each. Three or four: a strip each. A tribe: its own colour, its
 * name as the picture, its people along the foot. Who left: the same, drained to grey, with the red word, and what it was worth beside it
 * (said once: no line under it repeats the word).
 */
export function Plate({ mo, ctx, h, onOpen, big, still, foot = true }: { mo: Moment; ctx: Ctx; h: number; onOpen?: () => void; big?: boolean; still?: boolean; /** What it was, under it (a sheet's title already says). */ foot?: boolean }) {
  const field = useShowField(ctx.show);
  const calm = !!useReducedMotion() || !!still || !ctx.play;
  const won = ended(mo);
  const out = leaving(mo);
  const back = cameBack(mo);
  const tagged = out || won || back;
  const news = foot ? newsOf(ctx.fixes, mo) : undefined;
  const units = mo.units;
  const tribes = units.every((u) => u.group);
  const ns = units.flatMap((u) => u.people);
  const ground = out ? GONE : won || back ? "color-mix(in oklab, var(--good) 34%, #0b0e15)" : field.lit;
  const seen = { viewport: { once: true, amount: 0.35 }, transition: { duration: T.slow, ease: EASE } };
  const longest = Math.max(...ns.map((n) => ctx.call(n).length));
  const size = ns.length > 2 && !tribes ? "text-num" : big && longest < (ns.length > 1 ? 9 : 14) ? "text-headline" : "text-headline-card";
  const photo = (name: string, side: "left" | "right" | null, x: number) => {
    const src = ctx.rec.photos[name];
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
    <span className={`absolute inset-0 flex flex-col justify-between p-3.5 ${tagged ? "pt-12" : ""}`}>
      <PlateName size={size} calm={calm}>{`${ns.length} ${ctx.show.words.people.toLowerCase()}`}</PlateName>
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
            {/* What they were, which is the news of it on a show with secret roles. */}
            {mo.kind === "elimination" && wasA(ctx.was?.(n), out ? wayWords(mo) : mo.label) && (
              <span data-was={ctx.was!(n)!} className={`type-row mt-0.5 block text-white [text-shadow:0_1px_8px_rgba(0,0,0,.8)] ${ns.length === 2 && i === 1 ? "text-right" : ""}`}>{upper(wasA(ctx.was!(n), out ? wayWords(mo) : mo.label)!)}</span>
            )}
          </span>
        ))}
      </span>
    </>
  );
  const inside = (
    <>
      <span className="relative block overflow-hidden" style={{ height: h, background: ground }}>
        {body}
        {tagged && (
          <>
            {/* Shade under the word and the number: they sit on a face where two left. */}
            <span aria-hidden className="absolute inset-x-0 top-0 h-20 bg-[linear-gradient(180deg,rgba(8,10,16,.6),transparent)]" />
            <m.span className="absolute left-0 top-3 flex items-center gap-2.5" initial={calm ? false : { x: -40, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true }} transition={{ duration: T.standard, delay: 0.5, ease: EASE }}>
              <Tag tone={out ? "live" : "good"} className="!py-1.5 !pl-3.5 !pr-5">
                {won && <Crown className="mr-1.5 size-3.5" aria-hidden />}
                {out ? wayWords(mo) : back ? "Back in" : mo.label}
              </Tag>
              <Worth mo={mo} ctx={ctx} flat className="[text-shadow:0_1px_8px_rgba(0,0,0,.8)]" />
            </m.span>
          </>
        )}
        {onOpen && tagged && <ChevronRight className="absolute right-3 top-[18px] size-4 text-white/80" aria-hidden />}
      </span>
      {!tagged && foot && (
        <span className="flex min-h-12 items-center gap-2 bg-card px-4 py-2 text-foreground">
          <span className="min-w-0 flex-1">
            <span className="type-row block">{mo.label}</span>
            <News f={news} ctx={ctx} className="mt-1" />
          </span>
          <Worth mo={mo} ctx={ctx} />
          {onOpen && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
        </span>
      )}
      {tagged && news && (
        <span className="flex min-h-11 items-center bg-card px-4 py-2 text-foreground">
          <News f={news} ctx={ctx} />
        </span>
      )}
    </>
  );
  const cls = "relative isolate block w-full overflow-hidden text-left text-white";
  if (!onOpen) return <div className={cls}>{inside}</div>;
  return (
    <button type="button" data-moment={mo.key} onClick={onOpen} aria-label={`${whoOf(units, ctx.call, 4)}: ${tagged ? (out ? wayWords(mo) : mo.label) : mo.label}${worthWords(mo, ctx)}. Open it`} className={`nd-press ${cls}`}>
      {inside}
    </button>
  );
}

// ---------- the lower third: what was won ----------

/** Who won it: one or two at the size a win has, a third or a longer name smaller. */
const [WON, WON_SMALL] = [[22, 20, 18, 16, 15], [15, 14, 13, 12]];
/** One result as a lower third: what it was on the slanted tag, the faces, the names, what it was worth. */
export function Third({ mo, ctx, word, onOpen, i }: { mo: Moment; ctx: Ctx; word: string; onOpen: () => void; i: number }) {
  const calm = !!useReducedMotion() || !ctx.play;
  const news = newsOf(ctx.fixes, mo);
  // The pictures give way to the words, never the words to them ("7 PEO PLE", three pictures wide): as many as there's room for, each whole.
  const crowd = mo.units.length > 3;
  const shown = mo.units.slice(0, crowd ? 2 : 3);
  const names = mo.units.map((u) => (u.group ? u.name : ctx.call(u.name)));
  // One name takes the size it fits; two or three are all one size.
  const sizes = names.length > 1 && Math.max(...names.map((n) => n.length)) > 7 ? WON_SMALL : WON;
  return (
    <m.button type="button" data-moment={mo.key} onClick={onOpen} aria-label={`${word}: ${whoOf(mo.units, ctx.call, 4)}${worthWords(mo, ctx)}. Open it`} initial={calm ? false : { x: -32, opacity: 0.3 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: T.standard, delay: 0.08 + i * 0.07, ease: EASE }} className="nd-press flex min-h-[68px] w-full items-stretch overflow-hidden bg-plate text-left text-plate-foreground">
      <span className={`type-caption relative z-[1] -mr-3 flex flex-none items-center bg-quiet-tag pl-4 pr-5 leading-[1.05] text-quiet-tag-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)] ${word.length > 10 ? "w-[132px] text-detail" : "w-[104px] text-body"}`}>{word}</span>
      {mo.units.every((u) => u.group) ? (
        // A tribe: its colour with its name on it, its people beside it.
        <span className="flex min-w-0 flex-1 flex-col">
          {mo.units.map((u) => (
            <span key={u.name} className="flex min-h-[34px] flex-1 items-center gap-2.5 pl-6 pr-2 text-white" style={{ background: `linear-gradient(90deg, ${tribeField(ctx, u.name)} 40%, transparent)` }}>
              <b className={`type-caption min-w-[52px] flex-initial leading-none ${u.name.length > 9 ? "text-row" : "text-num"}`}>{u.name}</b>
              <FaceRow names={u.people} ctx={ctx} size={26} max={5} on="var(--plate)" fit />
            </span>
          ))}
          <News f={news} ctx={ctx} className={news ? "py-1.5 pl-6 pr-2" : ""} />
        </span>
      ) : (
        <>
          <span className="relative block min-w-11" style={{ flex: `0 99999 ${sum(shown.map((u) => (u.group ? 76 : 56)))}px` }}>
            <Swap of={mo.units.map((u) => u.name).join("|")} className="absolute inset-0 flex flex-wrap overflow-hidden">
              {shown.map((u, at) => (
                // A tribe among people is a picture of its name: wider than a face, and clear of the tag's slant.
                <span key={u.name} className={`relative block h-full overflow-hidden ${u.group ? "min-w-14 flex-[1.4]" : "min-w-11 flex-1"}`}>
                  {u.group ? <span className={`absolute inset-0 grid place-items-center text-center text-white ${at ? "px-1" : "pl-3 pr-1"}`} style={{ background: tribeField(ctx, u.name) }}><b className="type-caption leading-none" style={{ fontSize: Math.min(13, nameIn(u.name, 64)) }}>{u.name}</b></span> : <Pic name={u.name} ctx={ctx} className="!absolute inset-0 !rounded-none" />}
                </span>
              ))}
            </Swap>
          </span>
          {/* As wide as its words, three names and a fix's own line apart: those run on, so they're given a width to wrap in. */}
          <span className="flex min-w-0 flex-col justify-center gap-1 py-2 pl-3" style={{ flex: `1 1 ${news ? "132px" : mo.units.length === 3 ? "104px" : "auto"}` }}>
            <Swap of={mo.units.map((u) => u.name).join("|")} className="block">
              <b className={`type-caption block leading-[.98] ${crowd || sizes === WON_SMALL ? "text-row" : "text-num"}`}>
                {crowd ? (
                  <span className="whitespace-nowrap">{new Set(mo.units.flatMap((u) => u.people)).size} people</span>
                ) : names.length > 2 ? (
                  <FitLine two="first" leading={0.98} className="name-gap" sizes={sizes}>{whoOf(mo.units, ctx.call, 2)}</FitLine>
                ) : (
                  names.map((n, k) => (
                    <span key={k} className="block">
                      <FitLine two leading={0.98} className="name-gap" sizes={sizes}>{n}</FitLine>
                    </span>
                  ))
                )}
              </b>
            </Swap>
            <News f={news} ctx={ctx} />
          </span>
        </>
      )}
      <span className="flex flex-none items-center pl-2.5 pr-3">
        <Worth mo={mo} ctx={ctx} />
      </span>
    </m.button>
  );
}

/** A small moment as a quiet line: the faces, who and what, what it was worth. */
export function Line({ mo, ctx, onOpen, first }: { mo: Moment; ctx: Ctx; onOpen: () => void; first?: boolean }) {
  return (
    <button type="button" data-moment={mo.key} onClick={onOpen} className={`nd-press flex min-h-[56px] w-full items-center gap-3 py-2 text-left ${first ? "" : "border-t border-border"}`}>
      <span className="flex flex-none">
        {mo.units.slice(0, 3).map((u, i) => (
          <span key={u.name} className="rounded-[2px]" style={{ marginLeft: i ? (u.group ? 4 : -14) : 0, boxShadow: i && !u.group ? "0 0 0 2px var(--background)" : undefined }}>
            <UnitPic u={u} ctx={ctx} size={40} gone={leaving(mo)} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <b className="type-row block">{whoOf(mo.units, ctx.call)}</b>
        <span className="type-small block text-muted-foreground">{mo.label}</span>
        <News f={newsOf(ctx.fixes, mo)} ctx={ctx} className="mt-1" />
      </span>
      <Worth mo={mo} ctx={ctx} />
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

// ---------- the vote, as a board ----------

/** How the vote went, then who was voted for: a line for each way, its people by name and face. */
export function VoteBoard({ moments, ctx, onOpen }: { moments: Moment[]; ctx: Ctx; onOpen: (m: Moment) => void }) {
  if (!moments.length) return null;
  // The rulebook lists its counts the other way round.
  const votes = (x: Moment) => (/^voted/i.test(x.label) ? 0 : 1);
  const rows = moments.slice().sort((a, b) => votes(a) - votes(b) || Number(/against/i.test(a.label)) - Number(/against/i.test(b.label)));
  const parts = [
    { head: "How they voted", rows: rows.filter((x) => !votes(x)) },
    { head: "Who got votes", rows: rows.filter(votes) },
  ].filter((p) => p.rows.length);
  return (
    <div data-votes className="rounded-[4px] bg-card px-3.5">
      {parts.map((p, at) => (
        <section key={p.head} className={at ? "border-t border-border" : ""}>
          {/* "Who got votes" over a line that says who didn't: said only when somebody named did. */}
          {!p.rows.every((x) => /\b(no|zero) votes/i.test(voteWords(x))) && <h3 className="type-label pt-3 text-muted-foreground">{p.head}</h3>}
          {p.rows.map((mo, i) => {
        const names = mo.units.flatMap((u) => u.people);
        const each = worthOf(mo, ctx.night, ctx.facts);
        return (
          <button key={mo.key} type="button" data-moment={mo.key} onClick={() => onOpen(mo)} className={`nd-press flex min-h-[60px] w-full items-center gap-3 py-2 text-left ${i ? "border-t border-border" : ""}`}>
            <b className="type-num w-6 flex-none text-num">{names.length}</b>
            <span className="min-w-0 flex-1">
              <span className="type-row block leading-tight">{voteWords(mo)}</span>
              <span className="type-small block text-muted-foreground">{names.map(ctx.call).join(", ")}</span>
              <News f={newsOf(ctx.fixes, mo)} ctx={ctx} className="mt-1" />
            </span>
            <FaceRow names={names} ctx={ctx} size={28} max={4} />
            {each != null && <Num v={each} className="type-num min-w-[42px] flex-none text-right text-num" />}
          </button>
        );
          })}
        </section>
      ))}
    </div>
  );
}

// ---------- a person's night on their face ----------

/** What of someone's night their card says: what leaving cost (the way out itself is the red word on their photo), what only a few did, and every
 *  line that scored, so its lines always add up to its number. With no game, how the vote went for them where nothing else did. */
export function linesOn(night: Moment[], ctx: Ctx, name: string): { mo: Moment; points: number }[] {
  const all = night.map((mo) => ({ mo, points: pointsFor(mo, ctx.night, name, ctx.facts) })).filter((x) => !leaving(x.mo) || x.points);
  // (Where they came, or what they scored, is theirs to say whatever it was worth.)
  // First, last, and a second or a third said by hand, are where they came already ("1st in the Pit Stop" over "First in the Pit Stop").
  const placed = new Set(all.filter((x) => !x.mo.board && /^(first|second|third|last) in\b/i.test(x.mo.label)).map((x) => x.mo.part));
  const theirs = (x: { mo: Moment }) => !!x.mo.board && !(x.mo.board.kind === "order" && placed.has(x.mo.part));
  const said = [...all.filter((x) => leaving(x.mo)), ...all.filter(theirs), ...all.filter((x) => !x.mo.minor && !leaving(x.mo)), ...all.filter((x) => x.mo.minor && x.points && !theirs(x))];
  return said.length || night.some(leaving) ? said : all.slice(0, ctx.night ? 1 : 2);
}
/** The lines a card has room for: past six, five and what the rest come to (their night has them all). */
const LINES = 6;

/** Someone's whole night on their face: the photo, what they brought, and what they did. Two lines that can't both be true sit together. */
export function FaceCard({ name, night, ctx, onOpen, i = 0 }: { name: string; night: Moment[]; ctx: Ctx; onOpen: () => void; i?: number }) {
  const still = !!useReducedMotion();
  const calm = still || !ctx.play;
  const gone = night.find(leaving);
  const every = linesOn(night, ctx, name);
  const came = ctx.night ? broughtBy(ctx.night, name) : null;
  const called = ctx.call(name);
  const news = newsFor(ctx.fixes, ctx.ep, name);
  // Points that would tell a secret role: a line of their own, or the others wouldn't come to the number.
  const held = heldOf(ctx.night, name);
  const room = held ? LINES - 1 : LINES;
  // A card with a fix on it keeps every line: the one it's about may be any of them.
  const lines = every.length > room && !news ? every.slice(0, room - 1) : every;
  const rest = every.slice(lines.length);
  const over = sum(rest.map((x) => x.points));
  // The card keeps its height while a fix lands, so the page under it never moves.
  const hold = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (news?.state === "checking" && hold.current && !hold.current.style.minHeight) hold.current.style.minHeight = `${hold.current.offsetHeight}px`;
  }, [news?.state]);
  return (
    <m.button
      type="button"
      data-person={name}
      onClick={onOpen}
      aria-label={`${name}${gone ? `, ${wayWords(gone)}` : ""}${came ? `, ${signed(came.points)}${came.yours ? " for you" : ""}` : ""}: ${[...every.map((x) => `${chipOf(x.mo, ctx.sc, name)}${x.points ? ` ${signed(x.points)}` : ""}`), ...(held ? [`${TOLD_LATER} ${signed(held)}`] : [])].join(", ") || "a quiet night"}. Open their night`}
      className="nd-press relative flex min-w-0 flex-col overflow-hidden rounded-[3px] bg-card text-left"
      initial={calm ? false : { y: 8, opacity: 0.4 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: T.standard, delay: (i % 3) * 0.03, ease: EASE }}
    >
      <span className="relative block aspect-square w-full overflow-hidden">
        <Pic name={name} ctx={ctx} gone={!!gone} className="!absolute inset-0 !rounded-none" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.88))]" />
        {came?.yours && <i data-yours aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white shadow-[0_2px_4px_rgba(0,0,0,.6)]" />}
        {gone && <Tag tone="live" className="absolute left-0 top-2">{wayOf(gone)}</Tag>}
        {came?.captain && <span className={`absolute left-0 ${gone ? "top-9" : "top-[3px]"}`}><CaptainTag times={came.times} /></span>}
        <span className="absolute inset-x-1.5 bottom-1.5 flex items-end justify-between gap-1 text-white">
          <b className="type-caption min-w-0 flex-1 text-body leading-none">
            <FitLine two="first" leading={1} className="name-gap" sizes={[16, 15, 14, 13, 12, 11]}>{called}</FitLine>
          </b>
          {came && <Num v={came.points} className="type-num flex-none text-num leading-none" />}
        </span>
      </span>
      <span ref={hold} className="flex flex-1 flex-col gap-1.5 px-1.5 pb-2.5 pt-2">
        {gone && wasA(ctx.was?.(name), wayWords(gone)) && <span data-was={ctx.was!(name)!} className="text-detail font-semibold leading-[1.2]">{upper(wasA(ctx.was!(name), wayWords(gone))!)}</span>}
        {/* A fix's first beat: the wrong line lifts out, and the ones under it close up. */}
        <AnimatePresence initial={false}>
          {lines.map(({ mo, points }) => (
            <m.span
              key={mo.key}
              data-chip={mo.type}
              layout={!still && !!news ? "position" : false}
              className="flex items-baseline justify-between gap-1 text-detail font-medium leading-[1.2]"
              initial={still ? { opacity: 0 } : { y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={still ? { opacity: 0, transition: { duration: T.quick } } : { y: -14, opacity: 0 }}
              transition={{ duration: T.standard, ease: EASE }}
            >
              <span className="min-w-0">{chipOf(mo, ctx.sc, name)}</span>
              {points !== 0 && <b className="type-num flex-none text-detail">{signed(points)}</b>}
            </m.span>
          ))}
        </AnimatePresence>
        {held !== 0 && (
          <span data-chip={TOLD_LATER_KEY} className="flex items-baseline justify-between gap-1 text-detail font-medium leading-[1.2] text-muted-foreground">
            <span className="min-w-0">{TOLD_LATER}</span>
            <b className="type-num flex-none text-detail">{signed(held)}</b>
          </span>
        )}
        {rest.length > 0 && (
          <span data-more={rest.length} className="flex items-baseline justify-between gap-1 text-detail font-medium leading-[1.2] text-muted-foreground">
            <span className="min-w-0">{rest.length} more</span>
            {over !== 0 && <b className="type-num flex-none text-detail">{signed(over)}</b>}
          </span>
        )}
        {/* A captain, or a night that counts double: the number is theirs times this. */}
        {came && came.times !== 1 && (
          <span className="flex items-baseline justify-between gap-1 text-detail font-medium leading-[1.2]">
            <span className="min-w-0">{came.captain ? "Your captain" : "Counted for you"}</span>
            <b className="type-num flex-none text-detail">×{came.times}</b>
          </span>
        )}
        {!lines.length && !gone && !held && <span className="text-detail text-muted-foreground">Quiet night</span>}
        {news && (
          <span className="mt-auto pt-1">
            <StateTag f={news} />
          </span>
        )}
      </span>
    </m.button>
  );
}
