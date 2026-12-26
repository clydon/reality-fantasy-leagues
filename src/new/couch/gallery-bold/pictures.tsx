"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Check, RotateCcw } from "lucide-react";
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
