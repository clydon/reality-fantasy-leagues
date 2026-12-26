"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Check, ChevronRight, Lock, RotateCcw, Shield as SafeIcon, Star, User } from "lucide-react";
import { colourOf, initialOf, inkOn } from "@/lib/people";
import { Face } from "../../show/parts";

// The pictures of Start a game's setup, B3 of docs/PLAN-create-a-game.md (round 24c: docs/design-round/create-a-game-pictures.md, the
// mock's pic* functions). One picture at the head of a part, drawn from its values on every change; the rules it keeps:
//   1. one picture per part, at its head, with one line under it;
//   2. held height: a picture's box is the same height at its lowest and highest value; what can't be drawn becomes a number (+4);
//   3. one moment of motion: only what's new since the last value pops in (scale and fade, 320 ms), never the whole picture; none
//      under reduced motion (globals.css .pic-pop);
//   4. no yellow: bone, grey and the cast's and couch's own colours; Live Red only for hearts and for who goes out.
// Every picture reads real data where the season has it (the couch, the cast still in as far as you've seen, the game's episodes, the
// show's groups), from PicCtx, never past the viewer's mark.

export interface PicCtx {
  /** The couch, as many as play (computer players after you). */
  couch: { id: string; name: string; you?: boolean; bot?: boolean; colour?: string }[];
  /** The cast still in as far as you've seen, faces first. */
  faces: { name: string; photo: string | null }[];
  /** The game's episodes, in order; `more`: on to a finale whose number isn't known yet. */
  eps: number[];
  more: boolean;
  /** The episode the next stage starts (the merge), when it's known. */
  stageAt: number | null;
  stageName: string | null;
  /** The show's groups (tribes) with their colours, as far as you've seen. */
  groups: { name: string; colour: string }[];
  /** A team's usual points an episode at the show's points so far (per one who counts), or null before any results. */
  perOne: number | null;
  ep: string;
  person: string;
  people: string;
  group: string;
  /** The bets' short names, for a parlay's legs. */
  bets: string[];
}

const Ctx = createContext<PicCtx | null>(null);
export const PicProvider = ({ value, children }: { value: PicCtx; children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const usePic = (): PicCtx =>
  useContext(Ctx) ?? { couch: [], faces: [], eps: [], more: false, stageAt: null, stageName: null, groups: [], perOne: null, ep: "episode", person: "castaway", people: "castaways", group: "tribe", bets: [] };

/** What's new since the last value: the index from which items pop in (only when the count grew), else nothing. */
export function useFresh(n: number) {
  // The last value, kept as state (React's "information from previous renders"): a change records what it was.
  const [st, setSt] = useState({ n, was: n });
  if (st.n !== n) setSt({ n, was: st.n });
  const was = st.n !== n ? st.n : st.was;
  return (i: number) => (n > was && i >= was ? "pic-pop" : "");
}

const plural = (n: number, one: string, many?: string) => `${n} ${n === 1 ? one : many ?? `${one}s`}`;
const RAISED = "bg-foreground/[0.08]";

/** A picture's box at its held height, its one line under it. */
export function Pic({ h, cap, data, children, className = "" }: { h: number; cap: ReactNode; data: string; children: ReactNode; className?: string }) {
  return (
    <div data-pic-wrap={data}>
      <div data-pic={data} aria-hidden className={`flex overflow-hidden ${className || "items-center"}`} style={{ height: h }}>
        {children}
      </div>
      <p data-piccap={data} className="mb-1 mt-1 min-h-[37px] text-pretty text-detail leading-snug text-muted-foreground">
        {cap}
      </p>
    </div>
  );
}

/** One of the couch as a letter in their own colour (the mock's .letter); struck through when they're out. */
/** The couch's seats' colours, one each by seat, well apart (no yellow: Start's alone; no red: who goes out's). */
export const SEAT_COLOURS = ["#b98ee6", "#6fb3f2", "#7fd1a0", "#f2a66f", "#e88fb4", "#7fd6d6"];
const seatColour = (p: { id: string; colour?: string }) => p.colour ?? colourOf(p.id);

export function Letter({ p, size = 26, cut = false, className = "" }: { p: { id: string; name: string; bot?: boolean; colour?: string } | null; size?: number; cut?: boolean; className?: string }) {
  if (!p) return <span className={`inline-block flex-none rounded-full ${RAISED} ${className}`} style={{ width: size, height: size }} />;
  return (
    <span
      className={`relative grid flex-none place-items-center rounded-full font-extrabold ${cut ? "opacity-35 after:absolute after:-inset-x-0.5 after:top-1/2 after:h-0.5 after:-rotate-[35deg] after:bg-foreground" : ""} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size / 2.2), background: p.bot ? "var(--color-edge)" : seatColour(p), color: p.bot ? "#121018" : inkOn(seatColour(p)) }}
    >
      {initialOf(p.name)}
    </span>
  );
}

/** A cast member's face (the mock's .face): the photo, round, cropped to the face. */
function CastFace({ f, size = 34, className = "", bench = false }: { f: { name: string; photo: string | null } | undefined; size?: number; className?: string; bench?: boolean }) {
  return (
    <span className={`relative block flex-none overflow-hidden rounded-full ${RAISED} shadow-[0_0_0_2px_var(--color-secondary)] transition-[opacity,filter] duration-200 ${bench ? "opacity-35 grayscale" : ""} ${className}`} style={{ width: size, height: size }}>
      <Face src={f?.photo ?? null} name={f?.name} loading="lazy" className="size-full object-cover object-[50%_18%] text-detail" />
    </span>
  );
}
const faceAt = (c: PicCtx, i: number) => (c.faces.length ? c.faces[i % c.faces.length] : undefined);
const seat = (c: PicCtx, i: number) => c.couch[i] ?? { id: `seat-${i}`, name: "?", colour: SEAT_COLOURS[i % SEAT_COLOURS.length] };
/** "an episode", "a week". */
const an = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);

function Heart({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-[30px] flex-none fill-live ${className}`}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
    </svg>
  );
}
function Shield({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-[30px] flex-none fill-none stroke-foreground ${className}`} strokeWidth={1.8} strokeLinejoin="round">
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

// ---------- a team ----------

/** A team: its slots as faces, the ones who play lit, the bench dimmed behind a rule; everyone lit when everyone counts. */
export function PicTeam({ each, plays, n, labels = null }: { each: number; plays: string; n: number; labels?: string[] | null }) {
  const c = usePic();
  const pop = useFresh(each);
  const k = Math.min(n, each);
  const sz = each > 9 ? 24 : each > 6 ? 30 : 38;
  const lit = (i: number) => plays === "all" || i < k;
  // Round e3x: positions set say themselves (QB, WR, WR, DEF), a badge a pick, never a row of blank faces.
  const cap =
    labels && labels.length === each
      ? `${plural(each, c.person, c.people)} each: ${labels.join(", ")}${plays === "all" ? "; everyone counts" : ""}`
      : plays === "all"
      ? `${plural(each, c.person, c.people)} each; everyone counts`
      : plays === "best"
        ? `${plural(each, c.person, c.people)} each; your best ${k} count`
        : `${plural(each, c.person, c.people)} each; ${k} play, ${each - k} on the bench`;
  return (
    <Pic h={sz + 18} cap={cap} data="team">
      <div className="relative flex items-center">
        {Array.from({ length: each }, (_, i) => (
          <span key={i} className={`${i ? (labels && labels.length === each ? "ml-1" : "-ml-1.5") : ""} ${pop(i)}`}>
            {labels && labels.length === each ? (
              <span data-team-position={labels[i]} className="type-caption grid place-items-center rounded-[8px] bg-background text-detail tracking-[0.02em]" style={{ width: sz + 6, height: sz }}>
                {labels[i]}
              </span>
            ) : (
              <CastFace f={faceAt(c, i)} size={sz} bench={!lit(i)} />
            )}
          </span>
        ))}
        {plays !== "all" && each - k > 0 && <span data-benchmark className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-edge" style={{ left: k * (sz - 6) + 3 }} />}
      </div>
    </Pic>
  );
}

// ---------- how you win ----------

/** Lives as hearts, forgiven picks as shields, buybacks as tokens with their cost; "no way back in" with none. */
export function PicLives({ lives, mulligans = 0, buyback = 0, cost = 0 }: { lives: number; mulligans?: number; buyback?: number; cost?: number }) {
  const ph = useFresh(lives);
  const ps = useFresh(mulligans);
  const pb = useFresh(buyback);
  const cap = `${plural(lives, "life", "lives")} each${mulligans ? `, ${plural(mulligans, "wrong pick")} forgiven` : ""}${buyback ? `, buy back in ${buyback === 1 ? "once" : `${buyback} times`}${cost ? ` for ${plural(cost, "point")}` : " free"}` : ", no way back in"}`;
  return (
    <Pic h={48} cap={cap} data="lives">
      <div className="flex items-center gap-1">
        {Array.from({ length: lives }, (_, i) => (
          <Heart key={`h${i}`} className={ph(i)} />
        ))}
        {mulligans > 0 && <span className="w-2.5" />}
        {Array.from({ length: mulligans }, (_, i) => (
          <Shield key={`s${i}`} className={ps(i)} />
        ))}
        {buyback > 0 && <span className="w-2.5" />}
        {Array.from({ length: buyback }, (_, i) => (
          <span key={`b${i}`} className={`grid size-[30px] flex-none place-items-center rounded-full shadow-[inset_0_0_0_1.8px_var(--color-foreground)] ${pb(i)}`}>
            <RotateCcw className="size-4" strokeWidth={2.2} />
          </span>
        ))}
        {buyback > 0 && <b className="type-caption ml-1 text-[17px] text-muted-foreground">{cost ? `${cost} ${cost === 1 ? "pt" : "pts"}` : "free"}</b>}
      </div>
    </Pic>
  );
}

/** Together: shared hearts over the couch's faces. */
export function PicCoop({ lives, saves }: { lives: number; saves: string }) {
  const c = usePic();
  const ph = useFresh(lives);
  const lost = ({ one: "nobody's right", most: "most of you are wrong", all: "anyone's wrong" } as Record<string, string>)[saves] ?? "nobody's right";
  return (
    <Pic h={84} cap={`${plural(lives, "life", "lives")} for all of you; a night is lost when ${lost}`} data="coop" className="flex-col items-start justify-center">
      <div className="flex items-center gap-1">
        {Array.from({ length: lives }, (_, i) => (
          <Heart key={i} className={ph(i)} />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-0.5 text-detail font-bold text-muted-foreground">
        {c.couch.slice(0, 6).map((p) => (
          <Letter key={p.id} p={p} size={26} />
        ))}
        <span className="ml-2">share them</span>
      </div>
    </Pic>
  );
}

/** A race: the track to the target, a tick a week at a usual team's pace, you on the start line; "past the finale" when it would be. */
export function PicRace({ to, counted }: { to: number; counted: number }) {
  const c = usePic();
  const per = c.perOne != null ? Math.max(1, Math.round(c.perOne * counted)) : null;
  const weeks = per ? Math.ceil(to / per) : null;
  const left = c.eps.length || null;
  const past = weeks != null && left != null && weeks > left;
  const shown = weeks ? Math.min(weeks, 20) : 0;
  const me = c.couch.find((p) => p.you) ?? c.couch[0] ?? null;
  const finale = c.eps.length ? c.eps[c.eps.length - 1] : null;
  const cap = per
    ? `First to ${to}: about ${plural(weeks!, c.ep)} at a usual team's ${per} ${an(c.ep)}${past ? (c.more ? `, past ${c.ep === "episode" ? "Ep" : c.ep} ${finale}, the last listed so far` : `, past the finale: the most points then wins`) : ""}`
    : `First to ${to} points wins; the game ends there`;
  return (
    <Pic h={56} cap={cap} data="race">
      <div className="flex flex-1 items-center gap-2.5">
        <div className={`relative h-3 flex-1 rounded-full ${RAISED}`}>
          {Array.from({ length: shown }, (_, i) => (
            <i key={i} className="absolute -bottom-1 -top-1 w-[1.5px] bg-edge" style={{ left: `${((i + 1) / shown) * 100}%` }} />
          ))}
          {me && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2">
              <Letter p={me} size={22} />
            </span>
          )}
        </div>
        <b className="type-caption text-[24px] leading-none tabular-nums">{to}</b>
      </div>
    </Pic>
  );
}

/** Knockouts: the couch down the season strip, who goes at each cut, one left; the episodes after the end faded. */
export function PicKnock({ at, every, out, oneLeft }: { at: string; every: number; out: string | number; oneLeft: string }) {
  const c = usePic();
  const eps = c.eps.slice(0, 10);
  const people = c.couch.length ? c.couch : [seat(c, 0), seat(c, 1), seat(c, 2), seat(c, 3)];
  const cols: { e: number; before: number; go: number; over: boolean }[] = [];
  let left = people.length;
  let ended: number | null = null;
  for (let i = 0; i < eps.length; i++) {
    const e = eps[i];
    const cut = at === "phase" ? c.stageAt != null && e === c.stageAt : at === "episode" ? i === 0 : (i + 1) % Math.max(1, every) === 0;
    const go = cut && left > 1 ? Math.min(left - 1, out === "half" ? Math.ceil(left / 2) : Number(out) || 1) : 0;
    cols.push({ e, before: left, go, over: ended !== null && oneLeft === "ends" });
    left -= go;
    if (left === 1 && ended === null) ended = e;
  }
  const how = out === "half" ? "Half" : String(out);
  const when = at === "phase" ? (c.stageName ? `when ${c.stageName.toLowerCase()} starts` : "when a stage starts") : at === "episode" ? `after ${c.ep === "episode" ? "Episode" : c.ep} ${eps[0] ?? ""}`.trim() : every === 1 ? `every ${c.ep}` : `every ${every} ${c.ep}s`;
  const cap = ended != null ? `${how} out ${when}; one of you left at ${c.ep === "episode" ? "Ep" : c.ep} ${ended}` : `${how} out ${when}; ${left} of you left at the end`;
  return (
    <Pic h={70} cap={cap} data="knock">
      <div className="flex flex-1 gap-1">
        {cols.map((col) => (
          <div key={col.e} data-cut={col.go ? "" : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[6px] pb-1 pt-1.5 ${col.go ? "bg-live/10" : ""} ${col.over ? "opacity-30" : ""}`}>
            <div className="grid h-[23px] grid-cols-[repeat(2,10px)] content-start gap-[3px]">
              {people.slice(0, col.before).map((p, j) => (
                <span key={p.id} className={`size-2.5 rounded-full ${j >= col.before - col.go ? "outline outline-2 -outline-offset-2 outline-live" : ""}`} style={{ background: j >= col.before - col.go ? "transparent" : seatColour(p) }} />
              ))}
            </div>
            <b className="type-caption text-detail leading-none text-muted-foreground tabular-nums">{col.e}</b>
          </div>
        ))}
      </div>
    </Pic>
  );
}

/** The bracket's end: the one who wins it. */
function Trophy() {
  return (
    <span className="ml-1 grid size-8 place-items-center rounded-full bg-foreground/[0.1] shadow-[inset_0_0_0_1.5px_var(--color-foreground)]">
      <Check className="size-4" strokeWidth={3} />
    </span>
  );
}
/** Head to head: the final drawn as its bracket (none, top 2, top 4). */
export function PicBracket({ playoffs }: { playoffs: number }) {
  const c = usePic();
  const a = seat(c, 0);
  const b = seat(c, Math.min(2, Math.max(1, c.couch.length - 1)));
  const inner =
    playoffs === 0 ? (
      <div className="flex items-center gap-1.5">
        <Letter p={a} size={26} />
        <span className="type-caption text-row text-muted-foreground">vs</span>
        <Letter p={b} size={26} />
        <span className="ml-2 text-detail text-muted-foreground">each week, no final</span>
      </div>
    ) : playoffs === 2 ? (
      <div className="flex items-center">
        <div className="flex flex-col justify-center gap-1">
          <Letter p={a} size={26} />
          <Letter p={b} size={26} />
        </div>
        <div className="h-[30px] w-7 border-[1.5px] border-l-0 border-edge" />
        <Trophy />
      </div>
    ) : (
      <div className="flex items-center">
        <div className="flex flex-col gap-2">
          {[0, 1].map((pair) => (
            <div key={pair} className="flex items-center">
              <div className="flex flex-col gap-1">
                <Letter p={seat(c, pair * 2)} size={22} />
                <Letter p={seat(c, pair * 2 + 1)} size={22} />
              </div>
              <div className="h-[26px] w-5 border-[1.5px] border-l-0 border-edge" />
              <span className="size-[22px] rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />
            </div>
          ))}
        </div>
        <div className="h-[56px] w-5 border-[1.5px] border-l-0 border-edge" />
        <Trophy />
      </div>
    );
  return (
    <Pic h={104} cap={playoffs ? `Weekly matchups, then the top ${playoffs} play ${playoffs === 4 ? "semifinals and a final" : "a final"}` : "Weekly matchups; the best record wins"} data="bracket">
      {inner}
    </Pic>
  );
}

// ---------- bets ----------

/** A stake: chips, how many one guess can take. */
export function PicStake({ most, odds }: { most: number; odds: string }) {
  const pop = useFresh(most);
  return (
    <Pic h={46} cap={`Up to ${most} on any one guess`} data="stake">
      <div className="flex items-center gap-1">
        {Array.from({ length: most }, (_, i) => (
          <i key={i} className={`size-[22px] flex-none rounded-full ${RAISED} shadow-[inset_0_0_0_3px_var(--color-edge)] ${pop(i)}`} />
        ))}
        <span className="ml-2 text-detail font-bold text-muted-foreground">{odds === "even" ? "a right bet pays double" : "pays the couch's odds"}</span>
      </div>
    </Pic>
  );
}

/** A parlay: its legs linked, the pay on the end. */
export function PicParlay({ times }: { times: number }) {
  const c = usePic();
  const legs = times === 2 ? 2 : times === 3 ? 3 : 4;
  const pop = useFresh(legs);
  const names = c.bets.length ? c.bets : ["A guess"];
  return (
    <Pic h={46} cap={`All ${legs} right together pays ×${times}`} data="parlay">
      <div className="flex min-w-0 items-center">
        {Array.from({ length: legs }, (_, i) => (
          <span key={i} className="flex min-w-0 items-center">
            {i > 0 && <i className="h-0.5 w-2 flex-none bg-edge" />}
            <span className={`line-clamp-2 min-w-0 max-w-[92px] rounded-[6px] px-2 py-1 text-[11.5px] font-bold leading-tight ${RAISED} ${pop(i)}`}>{names[i % names.length]}</span>
          </span>
        ))}
        <b className="type-caption ml-2.5 flex-none text-[22px] tabular-nums">×{times}</b>
      </div>
    </Pic>
  );
}

/** A ticket: the least guesses solid, up to the most dashed (the mock's dashed slips). */
export function PicTicket({ min, max }: { min: number; max: number }) {
  const mx = Math.max(min, max);
  const pop = useFresh(mx);
  return (
    <Pic h={40} cap={`${min === mx ? `${min} guesses` : `${min} to ${mx} guesses`} on one stake`} data="ticket">
      <div className="flex items-center gap-[5px]">
        {Array.from({ length: mx }, (_, i) => (
          <span key={i} className={`h-6 w-[34px] rounded-[4px] ${i < min ? RAISED : "outline-dashed outline-[1.5px] -outline-offset-[1.5px] outline-edge"} ${pop(i)}`} />
        ))}
      </div>
    </Pic>
  );
}

/** The bank: the big number, what everyone starts with. */
export function BankHero({ n, line }: { n: number; line: string }) {
  // It pops only once it's changed (not on first view): the first value, kept as state.
  const [first] = useState(n);
  const changed = n !== first;
  return (
    <div data-pic="bank" className="flex items-baseline gap-3 rounded-[16px] bg-secondary px-4 py-3.5">
      <span key={n} aria-live="polite" className={`type-caption text-[64px] leading-none tabular-nums ${changed ? "pic-pop" : ""}`}>
        {n >= 1000 ? n.toLocaleString("en-US") : n}
      </span>
      <span className="font-semibold text-muted-foreground">{line}</span>
    </div>
  );
}

// ---------- how you get them ----------

/** How the draft runs, drawn by its way: the snake of turns, cards face down, the hat, a bid. */
export function PicDraftWay({ order, budget }: { order: string; budget: number }) {
  const c = usePic();
  const people = (c.couch.length ? c.couch : [seat(c, 0), seat(c, 1), seat(c, 2), seat(c, 3)]).slice(0, 5);
  const arrow = <ChevronRight className="size-3.5 flex-none text-muted-foreground" strokeWidth={3} />;
  const me = c.couch.find((p) => p.you)?.name ?? "your";
  const inner =
    order === "blind" ? (
      <div className="flex gap-2">
        {people.map((p) => (
          <span key={p.id} className={`relative grid h-[52px] w-10 place-items-center rounded-[6px] ${RAISED}`}>
            <Letter p={p} size={22} />
            <i className="absolute bottom-[3px] text-[12px] font-extrabold not-italic text-muted-foreground">?</i>
          </span>
        ))}
      </div>
    ) : order === "draw" ? (
      <div className="flex items-center gap-1">
        <svg viewBox="0 0 48 40" className="mr-1.5 h-10 w-12 fill-foreground/[0.08] stroke-foreground" strokeWidth={1.8}>
          <path d="M10 30h28l-3-20H13z" />
          <path d="M4 32h40" />
        </svg>
        {[0, 1, 2].map((i) => (
          <CastFace key={i} f={faceAt(c, i)} size={34} />
        ))}
      </div>
    ) : order === "auction" ? (
      <div className="flex items-center gap-2.5">
        <CastFace f={faceAt(c, 0)} size={34} />
        <span className="type-caption text-[30px] leading-none tabular-nums">{Math.round(budget * 0.22)}</span>
        <span className="text-detail font-bold text-muted-foreground">of {budget}: {me === "your" ? "your" : `${me}'s`} bid</span>
      </div>
    ) : (
      <div className="grid gap-1.5">
        <div className="flex items-center gap-0.5">
          {people.map((p, i) => (
            <span key={p.id} className="flex items-center gap-0.5">
              {i > 0 && arrow}
              <Letter p={p} size={26} />
            </span>
          ))}
        </div>
        <div className="ml-[18px] flex items-center gap-0.5 opacity-70">
          {[...people].reverse().map((p, i) => (
            <span key={p.id} className="flex items-center gap-0.5">
              {i > 0 && arrow}
              <Letter p={p} size={26} />
            </span>
          ))}
        </div>
      </div>
    );
  const cap = ({ snake: "Turns snake back: last pick of one round, first of the next", blind: "Everyone picks at once; picks show when everyone's in", draw: "Names drawn for each of you; nobody chooses", auction: `${budget} points each; the highest bid wins each ${c.person}` } as Record<string, string>)[order] ?? "";
  return (
    <Pic h={64} cap={cap} data="draftway">
      {inner}
    </Pic>
  );
}

/** A sample team's prices, the mock's, held to the cap (the engine's prices follow form once the game runs). */
const SAMPLE = [18, 14, 11, 9, 6];
/** A cap: the cap as a bar, a sample team's prices filling it, what's to spare. */
export function PicCap({ cap, each }: { cap: number; each: number }) {
  const c = usePic();
  const prices = Array.from({ length: Math.max(1, Math.min(each, 8)) }, (_, i) => Math.round((SAMPLE[i % SAMPLE.length] * cap) / 100 / Math.max(1, each / 5)));
  const spent = prices.reduce((a, b) => a + b, 0);
  return (
    <Pic h={58} cap={`A team like this costs ${spent} of ${cap}; ${cap - spent} to spare`} data="cap">
      <div className="h-11 flex-1 overflow-hidden rounded-[10px] bg-background shadow-[inset_0_0_0_1.5px_var(--color-edge)]">
        <div className="flex h-full">
          {prices.map((p, i) => (
            <span key={i} className={`grid place-items-center overflow-hidden border-r-2 border-secondary ${RAISED}`} style={{ width: `${(p / cap) * 100}%` }}>
              <CastFace f={faceAt(c, i)} size={each > 6 ? 20 : 26} className="shadow-none" />
            </span>
          ))}
        </div>
      </div>
    </Pic>
  );
}

/** One from each: the team's slots ringed in each group's colour. */
export function PicSpread({ of, each }: { of: string; each: number }) {
  const c = usePic();
  const groups = of === "group" && c.groups.length >= 2 ? c.groups.slice(0, 3) : of === "group" ? [{ name: c.group, colour: "#9b6bd0" }] : [{ name: "Men", colour: "#6fb3f2" }, { name: "Women", colour: "#f2a66f" }];
  const pop = useFresh(each);
  return (
    <Pic h={48} cap={groups.length > 1 ? `${each} each, at least one from each of ${groups.map((g) => g.name).join(" and ")}` : `${each} each, at least one from each ${c.group}`} data="spread">
      <div className="flex gap-1.5">
        {Array.from({ length: each }, (_, i) => (
          <span key={i} className={`size-[30px] rounded-full ${RAISED} ${pop(i)}`} style={{ boxShadow: `inset 0 0 0 3px ${groups[i % groups.length].colour}` }} />
        ))}
      </div>
    </Pic>
  );
}

/** A slot for a pair: the team, then extra slots that each hold two. */
export function PicSlots({ slots, points }: { slots: number; points: string }) {
  const c = usePic();
  const pop = useFresh(slots);
  return (
    <Pic h={52} cap={`${plural(slots, "slot")} for a pair the show forms; ${points === "mean" ? "their average" : "both"} score`} data="slots">
      <div className="flex items-center">
        {[0, 1, 2].map((i) => (
          <span key={i} className={i ? "-ml-1.5" : ""}>
            <CastFace f={faceAt(c, i)} size={34} />
          </span>
        ))}
        {Array.from({ length: slots }, (_, i) => (
          <span key={`p${i}`} className={`ml-2.5 flex rounded-[20px] p-[3px] shadow-[inset_0_0_0_1.5px_var(--color-foreground)] ${pop(i)}`}>
            <CastFace f={faceAt(c, 3 + i * 2)} size={28} />
            <CastFace f={faceAt(c, 4 + i * 2)} size={28} className="-ml-2" />
          </span>
        ))}
      </div>
    </Pic>
  );
}

/** Keepers: last season's team kept, a lock on each. */
export function PicKeepers({ each, cost }: { each: number; cost: string }) {
  const c = usePic();
  const pop = useFresh(each);
  const costs = ({ place: "each takes a place on your team", round: "each costs an early pick", price: "each costs their price" } as Record<string, string>)[cost] ?? "";
  return (
    <Pic h={52} cap={`Keep ${each}; ${costs}`} data="keepers">
      <div className="flex items-center">
        {Array.from({ length: each }, (_, i) => (
          <span key={i} className={`relative mr-2 grid size-[34px] place-items-center rounded-full ${RAISED} ${pop(i)}`}>
            <User className="size-5 text-muted-foreground" />
            <i className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-foreground text-background">
              <Lock className="size-[10px]" strokeWidth={3} />
            </i>
          </span>
        ))}
        <span className="ml-2 text-detail font-bold text-muted-foreground">from last season{c.people ? `'s ${c.people}` : ""}</span>
      </div>
    </Pic>
  );
}

// ---------- scoring ----------

/** A captain: a face wearing its multiplier. */
export function PicCaptain({ times }: { times: number }) {
  const c = usePic();
  return (
    <Pic h={56} cap={`One of yours each week scores ×${times}`} data="captain">
      <div className="flex items-center">
        <span className="relative mr-2">
          <CastFace f={faceAt(c, 0)} size={44} className="shadow-[0_0_0_2px_var(--color-foreground)]" />
          <b key={times} className="pic-pop type-caption absolute -right-2.5 -top-1.5 rounded-[6px] bg-foreground px-[5px] py-0.5 text-body-small leading-none text-background">×{times}</b>
        </span>
        <CastFace f={faceAt(c, 1)} size={34} />
        <CastFace f={faceAt(c, 2)} size={34} className="-ml-1.5" />
      </div>
    </Pic>
  );
}

const xWord = (x: number) => (x === 0.5 ? "½" : String(x));
/** Points multiply: the season strip, the multiplied stretch lit with its ×. */
export function PicTimes({ when, x, at }: { when: string; x: number; at: number | null }) {
  const c = usePic();
  const eps = c.eps.slice(0, 12);
  const last = eps[eps.length - 1];
  const from = at ?? eps[0];
  const hot = (e: number) => (when === "finale" ? e === last && !c.more : when === "episode" ? e === from : when === "from" ? e >= from : c.stageAt != null && e >= c.stageAt);
  const E = c.ep === "episode" ? "Episode" : c.ep;
  const cap = `${when === "finale" ? "The finale" : when === "episode" ? `${E} ${from}` : when === "from" ? `From ${E} ${from} on` : c.stageName ? `From ${c.stageName.toLowerCase()} on` : "A stage"} counts ×${xWord(x)}`;
  return (
    <Pic h={54} cap={cap} data="times">
      <Strip eps={eps} more={c.more && when === "finale"} mark={(e) => (hot(e) ? `×${xWord(x)}` : null)} />
    </Pic>
  );
}

/** The season as a strip of episodes (the mock's .strip), each marked or not; the finale past its known episodes when `more`. */
function Strip({ eps, mark, more = false, slim = false }: { eps: number[]; mark: (e: number) => string | null; more?: boolean; slim?: boolean }) {
  return (
    <div className="flex flex-1 gap-[3px]">
      {eps.map((e) => {
        const m = mark(e);
        return (
          <i key={e} data-hot={m ? "" : undefined} className={`relative flex min-w-0 flex-1 items-end rounded-[6px] pb-[5px] pl-1.5 not-italic transition-colors duration-200 ${slim ? "h-7" : "h-[46px]"} ${m ? "bg-foreground/[0.42]" : RAISED}`}>
            <b className={`type-caption leading-none tabular-nums ${slim ? "text-detail" : "text-[17px]"}`}>{e}</b>
            {m && m !== "•" && <em className="type-caption absolute right-[5px] top-1 text-[12px] not-italic leading-none">{m}</em>}
          </i>
        );
      })}
      {more && (
        <i className={`relative flex flex-[1.6] items-end rounded-[6px] bg-foreground/[0.42] pb-[5px] pl-1.5 not-italic ${slim ? "h-7" : "h-[46px]"}`}>
          <b className="type-caption text-detail leading-none">Finale</b>
        </i>
      )}
    </div>
  );
}

// ---------- twists and who's playing ----------

/** Traitors: the couch with the Traitors masked, linked when they know each other, their name under them. */
export function PicTraitors({ count, name, mates }: { count: number; name: string; mates: boolean }) {
  const c = usePic();
  const pop = useFresh(count);
  const seats = Math.max(c.couch.length || 4, count + 1);
  const people = Array.from({ length: Math.min(seats, 6) }, (_, i) => seat(c, i));
  const nm = (name || "Traitor").trim();
  return (
    <Pic h={92} cap={`${count === 1 ? "One" : count} of you, drawn in secret`} data="traitors" className="items-start pt-2">
      <div className="relative flex items-center gap-2.5">
        {mates && count > 1 && <i className="absolute left-[22px] top-[22px] h-0 border-t-2 border-dashed border-foreground" style={{ width: (count - 1) * 54 }} />}
        {people.map((p, i) =>
          i < count ? (
            <span key={i} className={`relative z-[1] grid size-11 place-items-center rounded-full bg-background text-[18px] font-extrabold text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--color-foreground)] ${pop(i)}`}>
              ?
            </span>
          ) : (
            <Letter key={i} p={p} size={44} className="relative z-[1]" />
          ),
        )}
        <em className="absolute left-0 top-[50px] whitespace-nowrap text-[11.5px] font-extrabold uppercase not-italic tracking-[0.04em]">
          {count > 1 ? `${nm}s` : nm}
          {mates && count > 1 ? ", who know each other" : ""}
        </em>
      </div>
    </Pic>
  );
}

/** Teams: the couch split into its teams. */
export function PicTeams({ of, made, score }: { of: number; made: string; score: string }) {
  const c = usePic();
  const pop = useFresh(of);
  const people = c.couch.length ? c.couch : [seat(c, 0), seat(c, 1), seat(c, 2), seat(c, 3)];
  const teams = Array.from({ length: of }, (_, t) => people.filter((_, i) => i % of === t));
  const empty = teams.some((m) => !m.length);
  return (
    <Pic h={70} cap={`${of} teams${made === "draw" ? ", drawn at the start" : ", chosen"}; a team scores its members' points ${score === "mean" ? "average" : "added up"}${empty ? ": more teams than people, some stay empty" : ""}`} data="teams">
      <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${of}, minmax(0, 1fr))` }}>
        {teams.map((m, t) => (
          <span key={t} className={`flex min-w-0 flex-col gap-1 rounded-[9px] px-2 py-1.5 ${m.length ? "bg-background" : "outline-dashed outline-[1.5px] -outline-offset-[1.5px] outline-edge"} ${pop(t)}`}>
            <b className="truncate text-[12px] font-extrabold">Team {t + 1}</b>
            <span className="flex gap-0.5 text-[12px] text-muted-foreground">{m.length ? m.slice(0, 3).map((p) => <Letter key={p.id} p={p} size={22} />) : "nobody"}</span>
          </span>
        ))}
      </div>
    </Pic>
  );
}

/** Sharing a team: one team card with its people. */
export function PicShare({ people: n }: { people: number }) {
  const c = usePic();
  const pop = useFresh(n);
  return (
    <Pic h={52} cap={`${n} of you on each team`} data="share">
      <div className="flex items-center gap-1 rounded-[24px] bg-background py-1.5 pl-1.5 pr-3">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={pop(i)}>
            <Letter p={seat(c, i)} size={30} />
          </span>
        ))}
        <span className="ml-2 text-body-small font-bold text-muted-foreground">hold one team</span>
      </div>
    </Pic>
  );
}

/** A head start: a newcomer with their points a week. */
export function PicHandicap({ points, newTo }: { points: number; newTo: string }) {
  const c = usePic();
  const newcomer = c.couch[c.couch.length - 1] ?? seat(c, 3);
  return (
    <Pic h={46} cap={`Newcomers get ${points} points ${an(c.ep)}`} data="handicap">
      <div className="flex items-center">
        <Letter p={newcomer} size={34} />
        <b key={points} className="pic-pop type-caption mx-2.5 text-[24px] leading-none">+{points}</b>
        <span className="text-detail font-bold text-muted-foreground">{an(c.ep)} while new to {newTo === "show" ? "the show" : "the couch"}</span>
      </div>
    </Pic>
  );
}

/** A pick: silhouettes, ticked (stays) or starred (scores). */
export function PicPicks({ each, means, ways = null }: { each: number; means: string; ways?: string | null }) {
  const c = usePic();
  const pop = useFresh(each);
  const mean = ({ staysIn: ways ? `someone who isn't ${ways}` : "someone who stays", scores: "someone who scores", points: "for their points" } as Record<string, string>)[means] ?? "";
  return (
    <Pic h={62} cap={`${plural(each, "pick")} ${an(c.ep)}: ${mean}`} data="picks">
      <div className="flex gap-2">
        {Array.from({ length: Math.min(each, 6) }, (_, i) => (
          <span key={i} className={`relative grid size-11 place-items-center rounded-full ${RAISED} text-muted-foreground ${pop(i)}`}>
            <User className="size-6" />
            <span className={`absolute -bottom-0.5 -right-1 grid size-6 place-items-center rounded-full shadow-[0_0_0_3px_var(--color-secondary)] bg-foreground text-background`}>
              {/* Safe, never a tick: a tick is something done. */}
              {means === "staysIn" ? <SafeIcon className="size-3.5" strokeWidth={2.5} fill="currentColor" /> : <Star className="size-3.5" strokeWidth={2.5} fill="currentColor" />}
            </span>
          </span>
        ))}
        {each > 6 && <b className="type-caption self-center text-[20px]">+{each - 6}</b>}
      </div>
    </Pic>
  );
}

/** A rotating host: this week's host and their questions as lines; past 6, a number. */
export function PicHost({ each, closes }: { each: number; closes: number }) {
  const c = usePic();
  const host = c.couch.find((p) => !p.you && !p.bot) ?? seat(c, 1);
  const pop = useFresh(Math.min(each, 6));
  return (
    <Pic h={60} cap={`This week ${host.name} hosts: ${plural(each, "question")}, set ${closes} h before it airs`} data="host">
      <div className="flex items-center gap-3">
        <Letter p={host} size={34} />
        <div className="grid gap-1">
          {Array.from({ length: Math.min(each, 6) }, (_, i) => (
            <i key={i} className={`block h-1.5 w-[150px] rounded-full ${RAISED} ${pop(i)}`} />
          ))}
        </div>
        {each > 6 && <b className="type-caption text-[18px] tabular-nums">+{each - 6}</b>}
      </div>
    </Pic>
  );
}

/** A new card each episode: its lines; past 8, a number. */
export function PicCard({ each, from }: { each: number; from: string }) {
  const c = usePic();
  const pop = useFresh(Math.min(each, 8));
  return (
    <Pic h={82} cap={`${plural(each, "line")} ${an(c.ep)}, ${from === "moments" ? "drawn in turn from the show's moments" : "picked by our bot before each one"}`} data="card">
      <div className="grid flex-1 gap-1">
        {Array.from({ length: Math.min(each, 8) }, (_, i) => (
          <i key={i} className={`block h-1.5 w-full rounded-full ${RAISED} ${pop(i)}`} />
        ))}
      </div>
      {each > 8 && <b className="type-caption ml-3 text-[18px] tabular-nums">+{each - 8}</b>}
    </Pic>
  );
}

const SHAKE: Record<string, string> = { "teams-formed": "teams form", "pairs-formed": "pairs form", "split-into-individuals": "teams split up", merge: "the merge", swap: "a swap", "swap-all": "a swap", newcomer: "someone new arrives", "new-phase": "a new stage" };
/** A shake-up: the strip marked where a chosen change is known to come (the next stage), the rest named. */
export function PicShake({ kinds }: { kinds: string[] }) {
  const c = usePic();
  const eps = c.eps.slice(0, 12);
  const atStage = kinds.some((k) => k === "merge" || k === "new-phase");
  const names = [...new Set(kinds.map((k) => SHAKE[k] ?? k))];
  return (
    <Pic h={62} cap={kinds.length ? `A new draft after: ${names.join(", ")}` : "Pick at least one: nothing would start a new draft"} data="shake">
      <Strip eps={eps} mark={(e) => (atStage && c.stageAt === e ? (c.stageName ?? "stage").split(" ")[0].toLowerCase() : null)} />
    </Pic>
  );
}

/** Over the season: the strip shaded by each stretch's game, with their names. */
export function StageStrip({ split, names }: { split: number[]; names: string[] }) {
  const c = usePic();
  const eps = c.eps.slice(0, 12);
  const shades = ["bg-foreground/[0.14]", "bg-foreground/[0.28]", "bg-foreground/[0.44]"];
  const seg = (e: number) => Math.min(2, split.filter((x) => e >= x).length);
  return (
    <div data-pic="stages" aria-hidden className="mb-3">
      <div className="flex gap-[3px]">
        {eps.map((e) => (
          <i key={e} className={`flex h-[46px] min-w-0 flex-1 items-end rounded-[6px] pb-[5px] pl-1.5 not-italic transition-colors duration-200 ${shades[seg(e)]}`}>
            <b className="type-caption text-[17px] leading-none tabular-nums">{e}</b>
          </i>
        ))}
        {c.more && (
          <i className={`flex h-[46px] flex-[1.6] items-end rounded-[6px] pb-[5px] pl-1.5 not-italic ${shades[Math.min(2, split.length)]}`}>
            <b className="type-caption text-detail leading-none">Finale</b>
          </i>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13.5px] font-semibold text-muted-foreground">
        {names.map((n, i) => (
          <span key={n} className="flex items-center gap-1.5">
            <i className={`size-3 rounded-[3px] ${shades[Math.min(2, i)]}`} />
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------- a change's picture ----------

/** The picture at the head of a change's part, from its controls' values; null for a change that draws nothing (its values are said). */
/** The ways out a pool counts, lower-cased to read in a sentence ("banished"), or null: anyone who leaves. */
const waysIn = (spec: Record<string, unknown>): string | null => {
  const ways = (spec.score as { ways?: unknown } | undefined)?.ways;
  return Array.isArray(ways) && ways.length ? ways.map((x) => String(x).toLowerCase()).join(" or ") : null;
};
export function ChangePicture({ id, v, spec }: { id: string; v: (k: string) => unknown; spec: Record<string, unknown> }) {
  const n = (k: string, d = 0) => (typeof v(k) === "number" ? (v(k) as number) : Number(v(k)) || d);
  const s = (k: string, d = "") => (v(k) == null ? d : String(v(k)));
  const count = (spec.count ?? null) as { start?: number; best?: number } | null;
  const each = Number((spec.get as { each?: number } | undefined)?.each) || 3;
  const counted = count?.start ?? count?.best ?? each;
  switch (id) {
    case "size":
      return <PicTeam each={n("each", 3)} plays={s("plays", "all")} n={n("n", 3)} />;
    case "standing":
      return <PicLives lives={n("lives", 2)} mulligans={n("mulligans")} buyback={n("buyback")} cost={n("cost")} />;
    case "coop":
      return <PicCoop lives={n("lives", 3)} saves={s("saves", "one")} />;
    case "race":
      return <PicRace to={n("to", 50)} counted={counted} />;
    case "knockouts":
      return <PicKnock at={s("at", "every")} every={n("every", 1)} out={s("out", "1") === "half" ? "half" : n("out", 1)} oneLeft={s("oneLeft", "ends")} />;
    case "matchups":
      return <PicBracket playoffs={n("playoffs")} />;
    case "stake":
      return <PicStake most={n("most", 5)} odds={s("odds", "even")} />;
    case "parlay":
      return <PicParlay times={n("times", 3)} />;
    case "ticket":
      return <PicTicket min={n("min", 2)} max={n("max", 4)} />;
    case "draft":
      return <PicDraftWay order={s("order", "snake")} budget={n("budget", 100)} />;
    case "cap":
      return <PicCap cap={n("total", 100)} each={each} />;
    case "spread":
      return <PicSpread of={s("of", "group")} each={each} />;
    case "slots":
      return <PicSlots slots={n("slots", 1)} points={s("points", "mean")} />;
    case "keepers":
      return <PicKeepers each={n("each", 1)} cost={s("cost", "place")} />;
    case "captain":
      return <PicCaptain times={n("times", 2)} />;
    case "times": {
      const t = ((spec.score as { times?: { episode?: number; from?: number }[] } | undefined)?.times ?? [])[0];
      return <PicTimes when={s("when", "finale")} x={n("x", 2)} at={t?.episode ?? t?.from ?? null} />;
    }
    case "traitors":
      return <PicTraitors count={n("count", 1)} name={s("name", "Traitor")} mates={!!v("mates")} />;
    case "teams":
      return <PicTeams of={n("of", 2)} made={s("made", "draw")} score={s("score", "mean")} />;
    case "share":
      return <PicShare people={n("people", 2)} />;
    case "handicap":
      return <PicHandicap points={n("points", 2)} newTo={s("newTo", "couch")} />;
    case "pickmeans":
      // docs/PLAN-at-risk.md: which ways out count, in the exits' own words.
      return <PicPicks each={n("each", 1)} means={s("means", "staysIn")} ways={waysIn(spec)} />;
    case "host":
      return <PicHost each={n("each", 3)} closes={n("closes", 12)} />;
    case "card":
      return <PicCard each={n("each", 4)} from={s("from", "moments")} />;
    case "shakeup":
      return <PicShake kinds={Array.isArray(v("kinds")) ? (v("kinds") as string[]) : []} />;
    default:
      return null;
  }
}

// ---------- how you win's tiles ----------

/** Each way to win as a small picture of how it ends (d-win), the chosen one's values in it where it has them. */
export function WinArt({ id, v }: { id: string; v: (k: string) => unknown }) {
  const c = usePic();
  const a = seat(c, 0);
  const b = seat(c, Math.min(2, Math.max(1, c.couch.length - 1)));
  switch (id) {
    case "total":
      return (
        <div className="flex h-9 items-end gap-1">
          <i className={`h-3.5 w-3 rounded-t-[3px] ${RAISED}`} />
          <i className={`h-6 w-3 rounded-t-[3px] ${RAISED}`} />
          <i className="h-[34px] w-3 rounded-t-[3px] bg-foreground" />
        </div>
      );
    case "matchups":
      return (
        <span className="flex items-center gap-1.5">
          <Letter p={a} size={28} />
          <span className="type-caption text-row text-muted-foreground">vs</span>
          <Letter p={b} size={28} />
        </span>
      );
    case "race": {
      const to = Number(v("to")) || 50;
      return (
        <div className={`relative mt-3 h-2.5 w-[120px] rounded-full ${RAISED}`}>
          <i className="absolute inset-y-0 left-0 rounded-full bg-foreground" style={{ width: `${Math.max(12, Math.min(88, (18 / to) * 100 * 2.4))}%` }} />
          <b className="type-caption absolute -right-0.5 -top-[22px] text-row tabular-nums">{to}</b>
        </div>
      );
    }
    case "standing": {
      const lives = Math.max(1, Math.min(5, Number(v("lives")) || 2));
      return (
        <span className="flex gap-[3px]">
          {Array.from({ length: lives }, (_, i) => (
            <Heart key={i} className="size-6" />
          ))}
        </span>
      );
    }
    case "coop":
      return (
        <span className="flex items-center gap-1.5">
          <span className="flex">
            {[0, 1, 2].map((i) => (
              <Letter key={i} p={seat(c, i)} size={26} className={i ? "-ml-1" : ""} />
            ))}
          </span>
          <span className="type-caption text-detail text-muted-foreground">vs show</span>
        </span>
      );
    case "knockouts":
      return (
        <span className="flex items-center gap-1.5">
          <Letter p={seat(c, 0)} size={24} />
          <Letter p={seat(c, 2)} size={24} />
          <Letter p={seat(c, 3)} size={24} cut />
        </span>
      );
    case "weeks":
    case "streak":
      return (
        <span className="flex gap-1">
          {(id === "weeks" ? [1, 0, 1, 1, 0] : [0, 1, 1, 1, 0]).map((t, i) => (
            <i key={i} className={`h-[22px] w-3.5 rounded-[3px] ${t ? "bg-foreground" : RAISED}`} />
          ))}
        </span>
      );
    case "worth":
      return <span className={`type-caption grid h-[30px] place-items-center rounded-[8px] px-2 text-[18px] tabular-nums ${RAISED}`}>146</span>;
    default:
      return (
        <span className="grid grid-cols-3 gap-[3px]">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} className={`size-2.5 rounded-[2px] ${i % 4 === 0 ? "bg-foreground" : RAISED}`} />
          ))}
        </span>
      );
  }
}
