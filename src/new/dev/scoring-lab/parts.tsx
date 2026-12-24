"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { Face } from "../../show/parts";
import { SETS, WAYS, effectOf, nth, pts, total, valueOf, wayValue, type Edits, type Moment, type Way, type World } from "./model";

// The Scoring round's shared pieces: the head, what one moment says, what a change would do, the ready-made ways, adding your own.
// The three ways to draw the page (board.tsx, episode.tsx, worth.tsx) put them together differently.

export type As = "runner" | "player" | "start";
export interface Page {
  w: World;
  as: As;
  moments: Moment[];
  way: Way;
  /** The way it's scored now: another is a change to save, as a number is. */
  was: Way;
  edits: Edits;
  exact: boolean;
  open: string | null;
  sheet: "ways" | "add" | "name" | null;
  /** What a saved set never heard of, on this season. */
  fresh: string[];
  /** A name already typed (a picture of the sheet). */
  typed?: string;
  why: boolean;
  setWay: (w: Way) => void;
  edit: (id: string, n: number) => void;
  drop: () => void;
  setExact: (x: boolean) => void;
  setOpen: (id: string | null) => void;
  setSheet: (s: Page["sheet"]) => void;
  setWhy: (x: boolean) => void;
  add: (m: { label: string; counted: "once" | "each"; points: number }) => void;
  better: (id: string) => void;
  keep: (name: string) => void;
  takeOut: (id: string) => void;
  /** Save, for this game. */
  commit: () => void;
}
export const band = (v: number) => (v < 0 ? "cost" : v >= 3 ? "great" : v >= 1 ? "good" : v > 0 ? "small" : "nil");
export const canChange = (p: Page) => p.as !== "player";
export const now = (p: Page) => (m: Moment) => valueOf(m, p.way, p.edits);
export const saved = (p: Page) => (m: Moment) => wayValue(p.was, m);
export const isChanged = (p: Page, m: Moment) => p.edits[m.id] !== undefined && p.edits[m.id] !== wayValue(p.way, m);
export const changed = (p: Page) => p.moments.filter((m) => isChanged(p, m));
/** "was +1", where it's been changed from something (counted again after Clear all, it's been changed from nothing). */
export const wasWords = (p: Page, m: Moment) => (isChanged(p, m) && p.way !== "clear" ? `was ${pts(wayValue(p.way, m))}` : null);
/** Something to save: a number, or another way altogether. */
export const dirty = (p: Page) => p.way !== p.was || changed(p).length > 0;
export const wayName = (w: World, way: Way) => (w.kind === "stats" && way === "show" ? "The usual points" : way === "clear" ? "Starting from nothing" : (SETS.get(way)?.name ?? WAYS.find((x) => x.id === way)!.name));
/** What one of it is worth: a yard's own in the exact table. */
export const worthOf = (p: Page) => (m: Moment) => (p.exact && (m.per ?? 1) > 1 ? Math.round((now(p)(m) / m.per!) * 1000) / 1000 : now(p)(m));
export const castOf = (w: World, id: string) => w.cast.find((c) => c.id === id);
export const labelWords = (m: Moment, exact: boolean) => (exact && (m.per ?? 1) > 1 ? `${m.one![0].toUpperCase()}${m.one!.slice(1)}` : m.label);
/** What the page lists as scoring, what it folds away. */
export const parted = (p: Page) => {
  const v = now(p);
  const shown = p.moments.filter((m) => !m.end && !m.own && (v(m) !== 0 || isChanged(p, m)));
  return { shown, own: p.moments.filter((m) => m.own), end: p.moments.filter((m) => m.end && v(m) !== 0), nil: p.moments.filter((m) => v(m) === 0 && !m.own && !isChanged(p, m)) };
};

/** A face from the cast; `yours`: ringed in white, as yours is everywhere. */
export function Who({ w, id, size = 32, round, yours }: { w: World; id: string; size?: number; round?: boolean; yours?: boolean }) {
  const c = castOf(w, id);
  return (
    <span className={`block flex-none overflow-hidden ${round ? "rounded-full" : "rounded-[2px]"} ${yours ? "outline-2 outline-foreground" : ""}`} style={{ width: size, height: size }}>
      <Face src={c?.photo ?? null} name={c?.call} className="size-full text-row" />
    </span>
  );
}
export function Seat({ face, size = 28, you }: { face: string; size?: number; you?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- our own drawn face
    <img src={`/art/faces/animals-v1/${face}.svg`} alt="" width={size} height={size} className={`flex-none rounded-[3px] bg-secondary ${you ? "outline-2 outline-foreground" : ""}`} />
  );
}

/** The show's picture, the page's one name, and whose points these are. */
export function Top({ p, game }: { p: Page; game?: string }) {
  const { w } = p;
  return (
    <header className="sc-top">
      <span className="sc-art" aria-hidden>
        {w.art ? (
          // eslint-disable-next-line @next/next/no-img-element -- the show's own picture
          <img src={w.art} alt="" data-art={w.key} />
        ) : (
          <span className="sc-sides">
            {w.sides?.map((s) => (
              <b key={s.k} style={{ ["--side" as string]: s.c }}>
                {s.k}
              </b>
            ))}
          </span>
        )}
      </span>
      <button type="button" className="sc-back nd-press">
        <ChevronLeft className="size-5" aria-hidden />
        {p.as === "start" ? "Your game" : "Back"}
      </button>
      <h1 className="type-title">Scoring</h1>
      <p className="sc-of">
        {game ?? w.game} · {w.short}
        {w.season ? ` ${w.season}` : ""}
      </p>
    </header>
  );
}

/** Who may change it: said before anything's tapped. */
export function whoLine(p: Page) {
  if (p.as === "player") return `Only ${p.w.runner} can change these`;
  if (p.as === "start") return "For this game only. Tap anything to change it";
  return "You run this game. Tap anything to change it";
}
/** − and +, a half at a time, a whole for a stat. */
export function Steps({ p, m, big }: { p: Page; m: Moment; big?: boolean }) {
  const v = now(p)(m);
  const step = m.per ? 1 : 0.5;
  const s = big ? "size-14" : "size-11";
  return (
    <span className={`flex flex-none items-center ${big ? "w-full justify-between" : "gap-1.5"}`}>
      <button type="button" aria-label={`Worth less: ${m.label}`} onClick={() => p.edit(m.id, v - step)} className={`sc-step nd-press ${s}`}>
        <Minus className="size-5" aria-hidden />
      </button>
      {big && <b className={`type-score sc-steps-n ${v < 0 ? "text-(--sc-cost-ink)" : ""}`}>{pts(v)}</b>}
      <button type="button" aria-label={`Worth more: ${m.label}`} onClick={() => p.edit(m.id, v + step)} className={`sc-step nd-press ${s}`}>
        <Plus className="size-5" aria-hidden />
      </button>
    </span>
  );
}

/** The one line: an episode of yours it moves, or that it moves none. */
export const effectLine = (w: World, e: NonNullable<ReturnType<typeof effectOf>>) => (e.was === e.now ? "Your points wouldn’t have changed" : `${onWhich(w, e.ep)} you’d have had ${total(e.now, w)}, not ${total(e.was, w)}`);
const onWhich = (w: World, ep: number) => (w.kind === "stats" ? "In this game" : `In ${w.unit} ${ep}`);
/** What it'd do, in points somebody had: your last episode, then everyone's season. */
export function EffectBox({ p }: { p: Page }) {
  const e = effectOf(p.w, p.moments, saved(p), now(p));
  if (!e || !dirty(p)) return null;
  return (
    <div className="sc-effect" aria-live="polite">
      <p className="type-head">{effectLine(p.w, e)}</p>
      <p className="type-label mt-3 text-muted-foreground">{p.w.kind === "stats" ? "Everyone in this game" : "Everyone’s season so far"}</p>
      <ul className="mt-0.5">
        {e.rows.map((r) => (
          <li key={r.key} className="sc-seat">
            <b className="type-num w-7 text-num-row text-muted-foreground">{nth(r.place)}</b>
            <Seat face={r.face} size={26} you={r.key === "you"} />
            <span className="type-row flex-1">{r.name}</span>
            <small className="type-small text-muted-foreground">{r.was !== r.total || r.place !== r.from ? `was ${nth(r.from)}, ${total(r.was, p.w)}` : ""}</small>
            <b className="type-num w-14 text-right text-num">{total(r.total, p.w)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What else is worth that, and what's next above it: something to judge a number by. */
export function Near({ p, worth, not }: { p: Page; worth: number; not: string }) {
  const v = now(p);
  const rest = p.moments.filter((m) => m.id !== not && !m.end && v(m) !== 0);
  const same = rest.find((m) => v(m) === worth);
  const up = rest.filter((m) => v(m) > worth).sort((a, b) => v(a) - v(b))[0];
  if (!same && !up) return null;
  return <p className="type-small text-muted-foreground">{same ? `As much as “${same.label}”` : `Next up is “${up.label}”, ${pts(v(up))}`}</p>;
}
/** How often yours have done it: how much a change is worth to you. */
export function whoseLine(p: Page, m: Moment) {
  const { w } = p;
  if (!w.through || w.kind === "stats") return undefined;
  const n = m.did.filter((d) => w.lineups.you?.[d.ep]?.includes(d.who)).reduce((t, d) => t + d.n, 0);
  return n ? `Yours have done it ${n === 1 ? "once" : `${n} times`} so far` : "None of yours have done it yet";
}

/** Who's done it, as far as you've watched, the newest episode first; yours by name. A row goes to that episode, where Fix it is. */
export function WhoDidIt({ p, m }: { p: Page; m: Moment }) {
  const [all, setAll] = useState(false);
  const { w } = p;
  const v = now(p)(m);
  if (!w.through) return <p className="type-small py-1 text-muted-foreground">Nobody yet. It starts {w.starts}.</p>;
  if (!m.did.length) return <p className="type-small py-1 text-muted-foreground">{w.kind === "stats" ? "Nobody did in this game." : `Nobody yet, up to ${w.unit} ${w.through}.`}</p>;
  const mine = (ep: number, id: string) => !!w.lineups.you?.[ep]?.includes(id);
  if (w.kind === "stats")
    return (
      <ul>
        {[...m.did]
          .sort((a, b) => Number(mine(1, b.who)) - Number(mine(1, a.who)) || b.n - a.n)
          .slice(0, 5)
          .map((d) => (
            <li key={d.who} className="sc-did">
              <Who w={w} id={d.who} size={36} round yours={mine(1, d.who)} />
              <span className="type-row flex-1">
                {castOf(w, d.who)?.call}
                {mine(1, d.who) && <em className="sc-yours">Yours</em>}
              </span>
              <span className="type-small text-muted-foreground">
                {d.n} {(m.per ?? 1) > 1 ? "yards" : d.n === 1 ? "time" : "times"}
              </span>
              <b className="type-num w-14 text-right text-num">{pts(Math.round(((d.n * v) / (m.per ?? 1)) * 100) / 100)}</b>
            </li>
          ))}
      </ul>
    );
  const eps = [...new Set(m.did.map((d) => d.ep))].sort((a, b) => b - a);
  const rest = all ? 0 : eps.length - 3;
  return (
    <ul>
      {(all ? eps : eps.slice(0, 3)).map((ep) => {
        const who = m.did.filter((d) => d.ep === ep).sort((a, b) => Number(mine(ep, b.who)) - Number(mine(ep, a.who)));
        const yours = who.filter((d) => mine(ep, d.who));
        const named = who.slice(0, who.length > 3 ? 2 : 3).map((d) => castOf(w, d.who)?.call);
        const more = who.length - named.length;
        return (
          <li key={ep}>
            <button type="button" className="sc-did nd-press">
              <span className="w-11 flex-none text-left">
                <small className="type-small block text-muted-foreground">{w.unit.slice(0, 2)}</small>
                <b className="type-num text-num">{ep}</b>
              </span>
              <span className="flex flex-none gap-1.5">
                {who.slice(0, 3).map((d) => (
                  <Who key={d.who} w={w} id={d.who} size={32} yours={mine(ep, d.who)} />
                ))}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="type-row block">
                  {named.join(", ")}
                  {more > 0 ? ` and ${more} more` : ""}
                </span>
                {yours.length > 0 && <small className="type-small block text-muted-foreground">{yours.length === who.length ? (yours.length > 1 ? "All yours" : "Yours") : yours.length === 1 ? `${castOf(w, yours[0].who)?.call} is yours` : `${yours.length} of them are yours`}</small>}
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          </li>
        );
      })}
      {rest > 0 && (
        <li>
          <button type="button" onClick={() => setAll(true)} className="sc-more nd-press mx-0! mt-0!">
            {`${rest} earlier ${rest === 1 ? w.unit.toLowerCase() : w.units}`}
          </button>
        </li>
      )}
    </ul>
  );
}

/** What our AI says of one of your own, where it's listed: checked in about a minute, while you're on the page. */
export function OwnLine({ p, m }: { p: Page; m: Moment }) {
  if (!m.own) return null;
  const { ai, better, counted } = m.own;
  return (
    <span className="block">
      <small className="type-small block text-muted-foreground">
        {counted === "each" ? "Your own, every time it happens. " : "Your own, once an episode. "}
        {ai === "checking" ? "Checking that recaps mention it…" : ai === "looks" ? "Our AI looks for it each episode" : "Recaps rarely mention this, so our AI will miss it. You can say who did it on each episode’s page"}
      </small>
      {ai === "rare" && better && canChange(p) && (
        <button type="button" onClick={() => p.better(m.id)} className="sc-small mt-2 nd-press">
          Use “{better}” instead
        </button>
      )}
    </span>
  );
}

// ---------- adding your own ----------

export function useAdd() {
  const [label, setLabel] = useState("");
  const [counted, setCounted] = useState<"once" | "each">("once");
  const [points, setPoints] = useState(1);
  const [all, setAll] = useState(false);
  return { label, setLabel, counted, setCounted, points, setPoints, all, setAll };
}
export type AddState = ReturnType<typeof useAdd>;
export function HowOften({ s }: { s: AddState }) {
  return (
    <div className="sc-seg" role="radiogroup" aria-label="How often it scores">
      {(
        [
          ["once", "Once an episode"],
          ["each", "Every time it happens"],
        ] as const
      ).map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={s.counted === k} onClick={() => s.setCounted(k)} className={`nd-press ${s.counted === k ? "chosen" : ""}`}>
          {l}
        </button>
      ))}
    </div>
  );
}
/** Where it counts: said, since today's two doors differ and neither says. */
export function Where({ p, s }: { p: Page; s: AddState }) {
  return (
    <button type="button" role="switch" aria-checked={s.all} onClick={() => s.setAll(!s.all)} className="sc-where">
      <span className="min-w-0 flex-1 text-left">
        <b className="type-row block">In our other {p.w.short} games too</b>
        <small className="type-small block text-muted-foreground">{s.all ? "It scores in every one of them" : "Off, so it only scores in this game"}</small>
      </span>
      <span className="sc-switch" data-on={s.all ? "" : undefined} aria-hidden />
    </button>
  );
}
export function Ideas({ s }: { s: AddState }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {["Cries on camera", "Falls in the water", "Thanks their family"].map((x) => (
        <button key={x} type="button" onClick={() => s.setLabel(x)} className="sc-small nd-press">
          {x}
        </button>
      ))}
    </div>
  );
}
export const AI_LINE = "After each episode our AI reads the recaps and says who did it. If it’s wrong, or can’t tell, you say so on the episode’s page.";

/** Who does the scoring, said once, at the foot. */
export function Foot({ p }: { p: Page }) {
  return (
    <p className="type-small px-4 pb-10 pt-6 text-muted-foreground">
      {p.w.kind === "stats"
        ? "Counted from the official box score, as the game’s played."
        : p.w.through
          ? "Our AI reads the recaps after each episode and finds who did what. If it’s got something wrong, say so on the episode’s page."
          : "After each episode our AI reads the recaps and finds who did what. Nobody has to keep score."}
    </p>
  );
}
/** Plain, or the exact number a data lover checks: a sport's one switch. */
export function ExactSwitch({ p }: { p: Page }) {
  if (p.w.kind !== "stats") return null;
  return (
    <div className="sc-seg mx-4 mt-3" role="radiogroup" aria-label="How yards are said">
      {(
        [
          [false, "In plain words"],
          [true, "Exact"],
        ] as const
      ).map(([k, l]) => (
        <button key={l} type="button" role="radio" aria-checked={p.exact === k} onClick={() => p.setExact(k)} className={`nd-press ${p.exact === k ? "chosen" : ""}`}>
          {l}
        </button>
      ))}
    </div>
  );
}
