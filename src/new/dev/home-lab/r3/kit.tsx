"use client";

// The hub, round 3 (docs/design-round/hub-r3-*.md): what the three stagings share. A "thing" is one of what I watch, a show or my team's
// next game, with what's up on it for me and who else is there; the order is the user's (what's up, the shows, alive, a number). The
// pieces: a show's own title, the track a friend's face moves along, the ask with its first words written, the one yellow act. Dev only.
import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUp, Check, Lock, Play as PlayIcon, Plus } from "lucide-react";
import { m } from "@/components/motion";
import { Avatar } from "../../../ui/bars";
import { NavLink } from "../../../nav";
import { paths } from "../../../routes";
import { airTime, dayDiff, dayOf, hourOf } from "../../../clock";
import { moveHref } from "../../../hub/sections";
import { moveCard } from "../../../show/moves";
import type { HubModel, HubShow, Mark } from "../data";

// ---------- what round 3 draws that today's reads don't send (scripts/dev-test/hub-round-world.js `drawn`) ----------

export interface TeamSide {
  id: string;
  abbr: string;
  name: string;
  city: string;
  color: string;
  alt: string;
  logo: string;
  record: string;
}
export interface Play {
  at: number;
  q: number;
  clock: string;
  away: number;
  home: number;
  down: string | null;
  spot: string | null;
  ball: string | null;
  text: string;
  scored: boolean;
}
export interface TeamGame {
  league: string;
  event: string;
  away: TeamSide;
  home: TeamSide;
  mine: string;
  at: string;
  network: string;
  line: string;
  with: string[];
  live: Play[] | null;
}
export interface Overlay {
  art: Record<string, { key: string; poster: string | null; back: string | null; logo: string | null }>;
  moved: { who: string; season: string; from: number; to: number; at: number }[];
  hadSeen: Record<string, { latest: number }>;
  moves: { who?: string; season?: string; team?: true; title: string; by: string; game: string }[];
  /** Whose team it is (nobody else sees the game, the league or a score). */
  fans?: string[];
  /** Of them, who is watching it now. */
  watching?: string[];
  team: TeamGame | null;
  league: { name: string; week: string; on: number; next?: string; scores?: { name: string; teams: { abbr: string; color: string }[] }[] } | null;
}

export interface Due {
  title: string;
  by: number | null;
  to: string;
  /** Something to go and do (watch it), not a move that can be done here. */
  go?: true;
}
export interface ShowThing {
  kind: "show";
  id: string;
  show: HubShow;
  /** Mine, or only the couch's. */
  mine: boolean;
  title: string;
  art: { poster: string | null; back: string | null; logo: string | null };
  due: Due | null;
  moved: { who: Mark; from: number; to: number; at: number } | null;
  here: { id: string; name: string }[];
  /** The last thing a friend said on an episode I've seen. */
  said: { who: { id: string; name: string }; text: string } | null;
  /** A new episode since this phone last showed the page. */
  fresh: boolean;
  /** When it next matters to me. */
  at: number | null;
}
export interface TeamThing {
  kind: "team";
  id: string;
  game: TeamGame;
  due: Due | null;
  here: { id: string; name: string }[];
  at: number;
}
export type Thing = ShowThing | TeamThing;

export interface R3 {
  now: number;
  lead: Thing | null;
  /** What else is due or tonight, after the lead. */
  also: Thing[];
  /** The rest of mine, the freshest first. */
  mine: Thing[];
  theirs: ShowThing[];
  league: Overlay["league"];
  /** Someone at a game I don't follow: a person, and nothing of the game. */
  away: { id: string; name: string; what: string }[];
  /** Nothing said yet: the first question. */
  fresh: boolean;
  model: HubModel;
}

/** The page's things in the user's order. */
export function useR3(model: HubModel | null, o: Overlay, now: number, bare = false): R3 | null {
  return useMemo(() => {
    if (!model) return null;
    const people = new Map(model.people.map((p) => [p.id, p.name]));
    const thing = (s: HubShow, mine: boolean): ShowThing => {
      const real = s.moves[0];
      const drawn = o.moves.find((x) => x.season === s.seasonId && (!x.who || x.who === model.me.id));
      const due: Due | null = !mine
        ? null
        : drawn
          ? { title: drawn.title, by: Date.parse(drawn.by), to: paths.show(s.seasonId) }
          : real
            ? { title: moveCard(real, s.seasonId, false).title, by: real.deadline ? Date.parse(real.deadline) : null, to: moveHref(real, s.seasonId) }
            : null;
      const mv = o.moved.find((x) => x.season === s.seasonId && x.who !== model.me.id);
      const who = mv && s.marks.find((x) => x.id === mv.who);
      const a = o.art[s.seasonId];
      return {
        kind: "show",
        id: s.seasonId,
        show: s,
        mine,
        title: s.name,
        art: a && bare ? { poster: a.poster, back: a.back, logo: a.logo } : { poster: a?.poster ?? s.art, back: a?.back ?? s.backdrop ?? s.art, logo: a?.logo ?? null },
        due,
        moved: mv && who ? { who, from: mv.from, to: mv.to, at: mv.at } : null,
        here: model.watching.filter((w) => w.seasonId === s.seasonId).map((w) => ({ id: w.userId, name: w.name })),
        said: ((l) => (l ? { who: { id: l.who.id, name: l.who.name }, text: l.text } : null))([...(s.story?.talk ?? [])].reverse().find((l) => !l.who.you)),
        fresh: !!o.hadSeen[s.seasonId] && o.hadSeen[s.seasonId].latest < s.latest,
        at: due?.by ?? s.next?.at ?? null,
      };
    };
    const shows = model.shows.map((s) => thing(s, true));
    const fan = !o.fans || o.fans.includes(model.me.id);
    const t = fan ? o.team : null;
    const pick = o.moves.find((x) => x.team && (!x.who || x.who === model.me.id));
    const team: TeamThing | null = t ? { kind: "team", id: t.event, game: t, due: pick ? { title: pick.title, by: Date.parse(pick.by), to: paths.matchup(t.league, t.event) } : null, here: t.with.filter((id) => id !== model.me.id).map((id) => ({ id, name: people.get(id) ?? "" })), at: Date.parse(t.at) } : null;
    const all: Thing[] = [...shows, ...(team ? [team] : [])];
    const soon = (x: Thing) => x.at != null && x.at > now && x.at - now < 14 * 3600_000;
    // What's up, most pressing first: my team on now; a move due (the soonest); tonight; an episode that's out; then what's next.
    const press = (x: Thing): number => {
      if (x.kind === "team") return x.game.live ? 0 : x.due ? 1 : soon(x) ? 3 : 9;
      if (x.due && x.due.by && x.due.by - now < 14 * 3600_000) return 1;
      // A move is the thing people forget: it comes before anything there is to watch.
      if (x.due) return 2;
      if (soon(x)) return 3;
      if (x.show.ready) return 4;
      return x.show.over ? 9 : 7;
    };
    const order = [...all].sort((a, b) => press(a) - press(b) || (a.at ?? 9e15) - (b.at ?? 9e15));
    const theirs = model.theirs.map((s) => thing(s, false)).sort((a, b) => +!!b.moved - +!!a.moved);
    // Nothing of mine on: a new season of a show I've watched, else what a friend has just moved on, else the season just over.
    const mineNames = new Set(shows.map((x) => x.title));
    const back = order.length && press(order[0]) >= 9 ? (theirs.find((x) => mineNames.has(x.title) && x.show.latest === 0) ?? theirs.find((x) => x.moved)) : undefined;
    const lead = back ?? order[0] ?? null;
    const also = order.filter((x) => x !== lead).filter((x) => press(x) <= 1 || (x.due && press(x) <= 5));
    // The shows: the freshest first (someone moved, a new episode, someone there), then by when they're next on.
    const life = (x: Thing) => (x.kind === "team" ? (x.game.live ? 0 : x.at - now < 36 * 3600_000 ? 2 : 5) : x.moved ? 0 : x.here.length ? 0 : x.show.ready ? 1 : x.show.over ? 8 : 4);
    // With nothing of mine on, what a friend has just moved on stands among mine: it's the page's life.
    const quiet = !shows.some((x) => !x.show.over);
    const alive = quiet ? theirs.filter((x) => x.moved && x !== lead) : [];
    const mine = [...order, ...alive].filter((x) => x !== lead).sort((a, b) => life(a) - life(b) || (a.at ?? 9e15) - (b.at ?? 9e15));
    const away = fan || !o.team ? [] : (o.watching ?? []).map((id) => ({ id, name: people.get(id) ?? "", what: `the ${(o.team!.away.id === o.team!.mine ? o.team!.away : o.team!.home).name}` }));
    return { now, lead, also, mine, theirs: theirs.filter((x) => x !== lead && !alive.includes(x)), league: fan ? o.league : null, away, fresh: model.fresh, model };
  }, [model, o, now, bare]);
}

// ---------- motion ----------

/** How the page opens: "news", playing what changed once; "still", as it ends (reduced motion, nothing new, or ?still). */
export const Play = createContext<"news" | "still">("still");
export const useNews = () => useContext(Play) === "news";
export const EASE = [0.16, 1, 0.3, 1] as const;

// ---------- words, never a sentence ----------

/** "Tonight 8 PM", "Tomorrow 8 PM", "Wed 8 PM", "Jan 14": never an hour for a night weeks off. */
export function whenWords(t: number, now: number): string {
  const min = Math.round((t - now) / 60_000);
  if (min > 0 && min < 60) return `In ${min} minutes`;
  const d = dayDiff(t, now);
  if (d === 0) return `${new Date(t).getHours() >= 17 ? "Tonight" : "Today"} ${hourOf(t)}`;
  if (d === 1) return `Tomorrow ${hourOf(t)}`;
  if (d > 6) return new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric" });
  // A drop at breakfast is a day, not an hour.
  return new Date(t).getHours() < 12 ? dayOf(t, true) : airTime(t);
}
export const byWords = (t: number, now: number) => (dayDiff(t, now) === 0 ? `by ${hourOf(t)}` : `by ${dayOf(t)}`);
/** What the lead asks of me: the move that's due; else the episode that's out, tonight's, or a season to come. */
export function actOf(t: Thing, now: number, fresh = false): Due | null {
  if (t.due && !fresh) return t.due;
  if (t.kind === "team") return null;
  const s = t.show;
  if (fresh) return { title: "Start Episode 1", by: null, to: paths.watch(s.seasonId, 1), go: true };
  if (!t.mine) return { title: s.latest ? "Watch it too" : "Count me in", by: null, to: paths.show(s.seasonId), go: true };
  if (s.next?.at && s.next.at - now < 14 * 3600_000 && !s.ready) return { title: "Watch along", by: null, to: paths.watch(s.seasonId), go: true };
  if (s.ready) return { title: `Watch Episode ${s.ready.n}`, by: null, to: paths.watch(s.seasonId, s.ready.n), go: true };
  return null;
}
/** "just watched 13", "watched 4 last night". */
export function movedWords(at: number, ep: number, now: number): string {
  const min = (now - at) / 60_000;
  const what = `Episode ${ep}`;
  return min < 90 ? `just watched ${what}` : dayDiff(at, now) === 0 ? `watched ${what}` : dayDiff(at, now) === -1 ? `watched ${what} last night` : `watched ${what}`;
}

// ---------- a show's own title ----------

/** The show's own title over its art (the database has it: shows.logo_url), else its name in the broadcast italic. */
export function Title({ t, width, size = 44, className = "", style }: { t: ShowThing; width: number; size?: number; className?: string; style?: CSSProperties }) {
  return t.art.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- the show's own title treatment
    <img src={t.art.logo} alt={t.title} className={`block h-auto object-contain object-left [filter:drop-shadow(0_2px_10px_rgba(0,0,0,.55))] ${className}`} style={{ width, maxHeight: width * 0.46, ...style }} />
  ) : (
    <b className={`type-title block [text-shadow:0_2px_14px_rgba(0,0,0,.5)] ${className}`} style={{ fontSize: size, ...style }}>
      {t.title.replace(/^The /, "")}
    </b>
  );
}

export function Img({ src, position = "50% 30%", className = "", style }: { src: string | null; position?: string; className?: string; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element -- the season's own art, from the art the catalog keeps
  return src ? <img src={src} alt="" draggable={false} className={`object-cover ${className}`} style={{ objectPosition: position, ...style }} /> : <span className={`block bg-card ${className}`} style={style} />;
}

/** A season with no poster: its name is the picture. Its own colour (its name's, kept), the name as large as the frame takes, lit from above. */
const HUES = ["#d9632f", "#7a4fc4", "#2f7fd0", "#0f9a86", "#c93f73", "#b98a1e"];
const hueOf = (name: string) => HUES[[...name].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
/** The season's art, or where there's none its name as the art. `name`: the size its name is set at (0: the frame says the name itself). */
export function Art({ t, kind, position, className = "", style, name = 0 }: { t: ShowThing; kind: "poster" | "back"; position?: string; className?: string; style?: CSSProperties; name?: number }) {
  const src = t.art[kind] ?? t.art[kind === "poster" ? "back" : "poster"];
  if (src) return <Img src={src} position={position} className={className} style={style} />;
  const hue = hueOf(t.title);
  return (
    <span className={`block overflow-hidden ${className}`} style={{ background: `radial-gradient(120% 70% at 50% 0%, color-mix(in oklab, ${hue} 92%, white) 0%, ${hue} 34%, color-mix(in oklab, ${hue} 38%, #06080c) 100%)`, ...style }}>
      {name > 0 && (
        <b className="type-title grid size-full place-items-center px-4 text-center text-white [text-shadow:0_8px_40px_rgba(0,0,0,.35)]" style={{ fontSize: name, lineHeight: 0.84 }}>
          {t.title}
        </b>
      )}
    </span>
  );
}

// ---------- the one act ----------

/** The yellow act: its name, and by when on its trailing edge. Done, it says so and leaves. */
export function Act({ due, now, className = "", onDone }: { due: Due; now: number; className?: string; onDone?: () => void }) {
  const [done, setDone] = useState(false);
  const last = due.by != null && due.by - now < 3600_000 && due.by > now;
  if (due.go)
    return (
      <NavLink href={due.to} data-r3-go className={`nd-press relative flex h-[54px] w-full items-center justify-between rounded-[4px] bg-chyron pl-5 pr-4 text-chyron-foreground ${className}`}>
        <span className="type-tab" style={{ fontSize: 21 }}>
          {due.title}
        </span>
        {due.title.startsWith("Count") ? <Plus className="size-6" strokeWidth={3} aria-hidden /> : <PlayIcon className="size-5 fill-current" aria-hidden />}
      </NavLink>
    );
  return (
    <button
      type="button"
      data-r3-act
      onClick={() => {
        setDone(true);
        if (onDone) setTimeout(onDone, 620);
      }}
      className={`nd-press relative flex h-[54px] w-full items-center justify-between overflow-hidden rounded-[4px] pl-5 pr-4 text-left transition-colors duration-200 ${done ? "bg-good text-good-foreground" : "bg-chyron text-chyron-foreground"} ${className}`}
    >
      {/* Its last hour: the button breathes (a band of light, once every four seconds). */}
      {last && !done && <span aria-hidden className="r3-breathe absolute inset-0" />}
      <span className="relative type-tab" style={{ fontSize: 21 }}>
        {done ? "Done" : due.title}
      </span>
      {done ? <Check className="relative size-6" strokeWidth={3} aria-hidden /> : due.by && <span className="relative type-row font-bold">{byWords(due.by, now)}</span>}
    </button>
  );
}

// ---------- people ----------

export function FaceDot({ id, name, size = 26, ring = false, className = "" }: { id: string; name: string; size?: number; ring?: boolean; className?: string }) {
  return (
    <span className={`inline-block flex-none overflow-hidden rounded-full ${ring ? "shadow-[0_0_0_2px_#fff]" : "shadow-[0_0_0_2px_rgba(11,14,21,.55)]"} ${className}`} style={{ width: size, height: size }}>
      <Avatar id={id} name={name} size={size} />
    </span>
  );
}

/**
 * The season as one line of light: what's out is lit, everyone stands at the episode they've seen, and whoever moved since I was last
 * here walks to where they are now as the page opens. Its reading is in its label; the page never explains it.
 */
export function Track({ t, className = "", size = 26, delay = 0.45, line = "rgba(255,255,255,.95)" }: { t: ShowThing; className?: string; size?: number; delay?: number; line?: string }) {
  const s = t.show;
  const news = useNews();
  const [w, setW] = useState(0);
  const total = Math.max(s.total, 1);
  const pct = (n: number) => Math.min(1, Math.max(0, n / total));
  const at = [...new Set(s.marks.map((x) => x.seen))].sort((a, b) => a - b);
  /** Two numbers too near to read lean away from each other. */
  const lean = (i: number) => (w ? 6 * (+(i > 0 && (pct(at[i]) - pct(at[i - 1])) * w < 22) - +(i < at.length - 1 && (pct(at[i + 1]) - pct(at[i])) * w < 22)) : 0);
  return (
    <span
      ref={(el) => {
        if (el && !w) setW(el.clientWidth - size);
      }}
      role="img"
      aria-label={`${s.latest} of ${s.total} episodes out. ${s.marks.map((x) => `${x.name} on ${x.seen}`).join(", ")}`}
      className={`relative block ${className}`}
      style={{ height: size + 18 }}
    >
      <i aria-hidden className="absolute inset-x-0 h-[2px] rounded-full bg-white/25" style={{ top: size / 2 - 1 }} />
      <i aria-hidden className="absolute left-0 h-[2px] rounded-full" style={{ top: size / 2 - 1, width: `${pct(s.latest) * 100}%`, background: line, boxShadow: `0 0 10px ${line}` }} />
      {at.map((n, k) => {
        const all = s.marks.filter((x) => x.seen === n);
        // Three at a stop, me and whoever moved always among them; the rest are a count.
        const first = [...all].sort((a, b) => +(b.you || t.moved?.who.id === b.id) - +(a.you || t.moved?.who.id === a.id)).slice(0, 3);
        const here = first.sort((a, b) => +a.you - +b.you);
        return (
          <span key={n} className="absolute top-0 flex flex-col items-center" style={{ left: `${pct(n) * 100}%`, transform: `translateX(${-pct(n) * 100}%)` }}>
            <span className="flex">
              {here.map((x, i) => {
                const moved = t.moved && t.moved.who.id === x.id ? t.moved : null;
                const dx = moved && w ? (pct(moved.from) - pct(moved.to)) * w : 0;
                return (
                  <m.span key={x.id} className={i ? "-ml-2" : ""} style={{ zIndex: moved ? 5 : i }} initial={news && dx ? { x: dx, scale: 1 } : false} animate={{ x: 0, scale: moved && news ? [1, 1.18, 1] : 1 }} transition={{ x: { duration: 0.9, delay, ease: EASE }, scale: { duration: 0.5, delay: delay + 0.75 } }}>
                    <FaceDot id={x.id} name={x.name} size={size} ring={x.you} />
                  </m.span>
                );
              })}
              {all.length > 3 && <b className="ml-1 self-center type-num text-badge text-white/85">+{all.length - 3}</b>}
            </span>
            <b className="type-num mt-[3px] text-body-small text-white [text-shadow:0_1px_4px_rgba(0,0,0,.8)]" style={{ transform: `translateX(${lean(k)}px)` }}>
              {n}
            </b>
          </span>
        );
      })}
    </span>
  );
}

/** A friend's move, and one tap from asking: "Jordan just watched 13 · Ask". The tap opens the words already written; the next sends them. */
export function Life({ t, now, className = "", glass = true }: { t: ShowThing; now: number; className?: string; glass?: boolean }) {
  const news = useNews();
  const [step, setStep] = useState<"said" | "ask" | "sent">("said");
  const mv = t.moved;
  if (!mv) return null;
  // Nobody asks about an episode they haven't seen: the words wait.
  const can = (t.show.seen ?? 0) >= mv.to;
  const live = now - mv.at < 90 * 60_000;
  return (
    <m.span
      data-r3-life={mv.who.name}
      initial={news ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, delay: 1.15, ease: EASE }}
      className={`relative z-[3] inline-flex h-11 max-w-full items-center gap-2 rounded-full pl-1.5 pr-1.5 text-white ${glass ? "bg-[rgba(11,14,21,.62)] backdrop-blur-md" : ""} ${className}`}
    >
      <span className="relative">
        <FaceDot id={mv.who.id} name={mv.who.name} size={32} />
        {live && step === "said" && <i aria-hidden className="r3-ping absolute inset-0 rounded-full" />}
      </span>
      {step === "said" ? (
        <>
          <span className={`truncate type-row ${can ? "" : "pr-2.5"}`}>
            {mv.who.name} <span className="font-normal text-white/85">{movedWords(mv.at, mv.to, now)}</span>
          </span>
          {can && (
            <button type="button" data-r3-ask onClick={() => setStep("ask")} className="nd-press -my-1 grid h-11 flex-none place-items-center pl-1">
              <span className="grid h-8 place-items-center rounded-full bg-white/18 px-3.5 text-body-small font-bold">Ask</span>
            </button>
          )}
        </>
      ) : step === "ask" ? (
        <m.span initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.26, ease: EASE }} className="flex items-center gap-2">
          <span className="type-row font-normal">What did you think of {mv.to}?</span>
          <button type="button" data-r3-send aria-label={`Ask ${mv.who.name}`} onClick={() => setStep("sent")} className="nd-press -my-1 grid size-11 flex-none place-items-center">
            <span className="grid size-8 place-items-center rounded-full bg-white text-[#0b0e15]">
              <ArrowUp className="size-[18px]" strokeWidth={3} aria-hidden />
            </span>
          </button>
        </m.span>
      ) : (
        <m.span initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.24, ease: EASE }} className="flex items-center gap-1.5 pr-2.5 type-row">
          Asked {mv.who.name}
          <Check className="size-4 text-good" strokeWidth={3} aria-hidden />
        </m.span>
      )}
    </m.span>
  );
}

/** Someone there right now: a face with a live ring. */
export function Here({ here, className = "", word = "is in" }: { here: { id: string; name: string }[]; className?: string; word?: string }) {
  if (!here.length) return null;
  return (
    <span data-r3-here={here.length} className={`inline-flex h-9 items-center gap-2 text-white ${className}`}>
      <span className="flex">
        {here.slice(0, 3).map((x, i) => (
          <span key={x.id} className={`relative ${i ? "-ml-2" : ""}`}>
            <FaceDot id={x.id} name={x.name} size={28} />
            {!i && <i aria-hidden className="r3-ping absolute inset-0 rounded-full" />}
          </span>
        ))}
      </span>
      <span className="type-row [text-shadow:0_1px_6px_rgba(0,0,0,.6)]">
        {here.length === 1 ? here[0].name : here.length === 2 ? `${here[0].name} and ${here[1].name}` : `${here[0].name} and ${here.length - 1} more`} <span className="font-normal text-white/85">{here.length > 1 ? word.replace(/^is /, "are ") : word}</span>
      </span>
    </span>
  );
}

/** What a friend said on it, small on the art; and how much more waits past where I am, never what. */
export function Said({ t, className = "" }: { t: ShowThing; className?: string }) {
  if (!t.said) return null;
  return (
    <NavLink href={paths.show(t.show.seasonId, "chat")} data-r3-said={t.said.who.name} className={`nd-press inline-flex min-h-11 max-w-[300px] items-center gap-2.5 rounded-[22px] bg-[rgba(11,14,21,.58)] py-1.5 pl-1.5 pr-4 text-white backdrop-blur-md ${className}`}>
      <FaceDot id={t.said.who.id} name={t.said.who.name} size={32} />
      <span className="type-small leading-snug">{t.said.text}</span>
    </NavLink>
  );
}
/** A show the others watch and I don't: who's on it, and one touch to join them. */
export function Invite({ t, className = "" }: { t: ShowThing; className?: string }) {
  const on = t.show.marks.filter((x) => !x.you);
  if (t.mine || !on.length) return null;
  return (
    <span data-r3-invite={on.length} className={`inline-flex h-11 max-w-full items-center gap-2 rounded-full bg-[rgba(11,14,21,.62)] pl-1.5 pr-1.5 text-white backdrop-blur-md ${className}`}>
      <span className="flex">
        {on.slice(0, 3).map((x, i) => (
          <FaceDot key={x.id} id={x.id} name={x.name} size={28} className={i ? "-ml-2" : ""} />
        ))}
      </span>
      <span className="truncate type-row">{on.length === 1 ? on[0].name : on.length === 2 ? `${on[0].name} and ${on[1].name}` : `${on[0].name} and ${on.length - 1} more`}</span>
      <NavLink href={paths.show(t.show.seasonId)} className="nd-press -my-1 grid h-11 flex-none place-items-center pl-1">
        <span className="grid h-8 place-items-center rounded-full bg-white/18 px-3.5 text-body-small font-bold">Join</span>
      </NavLink>
    </span>
  );
}
export function Waits({ t }: { t: ShowThing }) {
  return t.show.waits > 0 && t.show.ready ? (
    <span className="flex items-center gap-1 type-row text-white/85" aria-label={`${t.show.waits} messages wait past where you are`}>
      <Lock className="size-3.5" aria-hidden />
      {t.show.waits}
    </span>
  ) : null;
}

/** The recorded game, a play at a time, for the lab's film: every `every` ms the next play. */
export function useLive(game: TeamGame, every: number | null): Play | null {
  const [i, setI] = useState(0);
  const plays = game.live;
  useEffect(() => {
    if (!plays || !every) return;
    const id = setInterval(() => setI((x) => Math.min(plays.length - 1, x + 1)), every);
    return () => clearInterval(id);
  }, [plays, every]);
  return plays ? plays[i] : null;
}

/** A number that rolls when it changes. */
export function Roll({ n, className = "", style }: { n: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={`relative inline-block overflow-hidden ${className}`} style={style}>
      <m.span key={n} className="block" initial={{ y: "-70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.4, ease: EASE }}>
        {n}
      </m.span>
    </span>
  );
}

/** What moves on its own, and only while something's live. All of it stops for reduced motion, and off screen with its element. */
export const STYLES = `
@keyframes r3-ping { 0% { box-shadow: 0 0 0 0 rgba(255,255,255,.55); } 70%, 100% { box-shadow: 0 0 0 9px rgba(255,255,255,0); } }
.r3-ping { animation: r3-ping 2.2s cubic-bezier(.16,1,.3,1) infinite; }
@keyframes r3-breathe { 0%, 55% { transform: translateX(-110%) skewX(-18deg); } 100% { transform: translateX(260%) skewX(-18deg); } }
.r3-breathe::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 42%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent); animation: r3-breathe 4s ease-in-out infinite; }
@keyframes r3-glow { 0%, 100% { opacity: .35; } 50% { opacity: .7; } }
.r3-glow { opacity: .5; animation: r3-glow 3.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .r3-ping, .r3-breathe::before, .r3-glow { animation: none; } }
`;

export const showHref = (t: Thing) => (t.kind === "show" ? paths.show(t.show.seasonId) : paths.matchup(t.game.league, t.game.event));
export function Door({ t, className = "", children, style }: { t: Thing; className?: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <NavLink href={showHref(t)} channel={t.kind === "show"} className={`nd-press ${className}`} style={style}>
      {children}
    </NavLink>
  );
}
