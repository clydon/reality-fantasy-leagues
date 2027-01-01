"use client";

// Tonight A 2.0's season strip (docs/design-round/tonight-a2/): the season zoomed in and swiped sideways (the user, 2026-12-21 11:50:
// "zoomed in and swipable ... showing the air date"; and "we can show a couple just for context of where other couch members are ...
// swipe to see who was voted out episode 1"). One box an episode, about three and a half on screen, opening with your episode second
// from the left: the one before it whole, the next peeking at the right. A box says who left in it (one face, two side by side, three
// or more as a count over their faces), or with nobody leaving, the episode's standout and their moment, else who its write-up is about
// in its own words, else its title on the show's colour: never a blank one. Past your mark it's an empty outline (a swipe forward finds
// no result). The couch's faces stand on the episode each has reached; anyone off screen is a
// hint at that edge ("Sam · Ep 6"), a tap away. A tap on an episode you've seen opens its card in the recap pager, and the two move
// together (EpisodeFocus).
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Crown } from "lucide-react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { m } from "@/new/ui/motion";
import { useWatchCard } from "../../data";
import { useStartSituation } from "../start-card";
import { Avatar } from "../../ui/bars";
import { FitName } from "../../ui/fit-line";
import { useMe } from "../../session";
import type { ShowData } from "../../screens/show-space";
import { first, type Lab } from "./data";
import { ColourShift, Draw, EASE, STEP, T, useLook } from "./motion";
import { mentionOrder as byMention, stripBox, titlePx, type BoxWords } from "./words";
import { facesShown } from "@/lib/game/people-named";
import { dayOnly, dayPoint } from "@/lib/game/day-only";
import { dayDiff, dayOf, hourOf } from "../../clock";
import { colourField } from "../../sports/team-field";
import { useShowColour } from "../../tune-in";
import { useSay } from "../say";

/** The show's own colour (sampled from its art) as a field white type holds on: under a box with no picture to fill it. */
const useField = (show: ShowData) => colourField(useShowColour(show.header?.seasonId ?? "", show.header?.show.backdropUrl || show.header?.show.artUrl || null), "rest");
/** What a seen episode's box has besides who left and its standout. */
const nightOf = (n: number, lab: Lab) => ({ about: lab.about[n] ?? null, title: lab.titles[n] ?? null, leaves: lab.leaves, story: lab.story });
/** The picture behind a box nobody left in: a picture from the episode where it's said by its name or is a story's, else whoever it's about. */
const behind = (n: number, lab: Lab, kind: "standout" | "about" | "title") => {
  const who = kind === "standout" ? lab.standouts[n]?.photo : kind === "about" ? lab.about[n]?.photo : lab.story ? (lab.about[n]?.photo ?? lab.standouts[n]?.photo) : null;
  return (lab.story || kind === "title" ? lab.stills[n] : null) ?? who ?? null;
};

/** A box's width and the gap after it: one step along the rail. */
const BOX = 96;
const GAP = 8;
const STEP_PX = BOX + GAP;
const PAD = 16;

// ---------- the episode both the strip and the pager are on ----------

interface Focus {
  /** The episode the pager shows (a seen one), or null before anything's seen. */
  at: number | null;
  /** Who moved it last: the other one follows. */
  by: "strip" | "pager" | null;
  set: (n: number, by: "strip" | "pager") => void;
}
const FocusContext = createContext<Focus>({ at: null, by: null, set: () => {} });
export const useEpisodeFocus = () => useContext(FocusContext);

export function EpisodeFocus({ start, children }: { start: number | null; children: ReactNode }) {
  const [state, setState] = useState<{ at: number | null; by: Focus["by"]; start: number | null }>({ at: null, by: null, start });
  // A new last episode (your mark moved): both open on it, wherever they'd been.
  if (state.start !== start) setState({ at: null, by: null, start });
  const set = useCallback((n: number, by: "strip" | "pager") => setState((s) => (s.at === n && s.by === by ? s : { ...s, at: n, by })), []);
  // Until the strip or the pager moves it, your last episode (the real Tonight's frame mounts before it's known).
  const value = useMemo(() => ({ at: state.at ?? start, by: state.by, set }), [state, start, set]);
  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

// ---------- the strip ----------

type Person = { id: string; name: string; at: number | null; you: boolean; /** Watching it along this minute. */ live?: boolean };

/** Who on the couch is watching an episode along right now (user id to episode): read once there's an episode out to watch, as the old
 *  timeline did (progress.tsx); the strip stands them on it, ringed live, and the couch's words say so. */
export function useWatchingNow(show: ShowData): Map<string, number> {
  const sit = useStartSituation(show);
  const on = !!sit && sit.kind !== "early" && !show.solo && !show.readOnly;
  const card = useWatchCard(show.header?.seasonId ?? null, show.couch?.id ?? null, on);
  return useMemo(() => new Map(on ? (card.data?.now ?? []).map((w) => [w.userId, w.episode] as const) : []), [on, card.data]);
}

const shortDate = (at: string | null | undefined) => (at ? new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).replace(",", "") : null);
/** The next to air, in its box: "Tonight / 8 PM", "Sun / 9 PM"; a week off or more, how many days ("9 / days to go": a bare "Sun" read as the coming one),
 *  since its date stands under it. Nobody's said its hour: how far off it is instead. */
const nextWhen = (at: number | null, now: number) => {
  if (at == null) return { big: "Soon", small: "Date to come" };
  const days = dayDiff(at, now);
  if (days >= 7) return { big: String(days), small: "days to go" };
  const day = days <= 0 ? (new Date(dayPoint(at)).getHours() >= 17 ? "Tonight" : "Today") : dayOf(at);
  return { big: day, small: dayOnly(at) ? (days <= 0 ? "Any time" : days === 1 ? "Tomorrow" : `In ${days} days`) : hourOf(at) };
};

/**
 * The season, a box an episode. On Tonight, wide: who left, the couch's faces on the episode each has reached, the dates. `slim`: the
 * Episodes tab's, where it has one job, which episode the page is on (docs/design-round/episodes-round2.md): the same boxes, small,
 * with their number in them. One component, so the two tabs never tell an episode two ways.
 */
export function SeasonStrip({ show, lab, now, slim }: { show: ShowData; lab: Lab; now: number; slim?: Slim }) {
  // An award show is one night: nothing to pick between, so no strip with one box in it.
  if (slim && show.header?.show.kind === "awards") return null;
  return slim ? <SlimStrip show={show} lab={lab} slim={slim} /> : <WideStrip show={show} lab={lab} now={now} />;
}

export interface Slim {
  /** The episode the page is on. */
  at: number;
  onOpen: (n: number) => void;
}
const SLIM = 48;
const SLIM_STEP = SLIM + 6;

function SlimStrip({ show, lab, slim }: { show: ShowData; lab: Lab; slim: Slim }) {
  const total = Math.max(lab.show.total, lab.next?.n ?? 0, lab.mark);
  const seen = useMemo(() => new Map(lab.seen.map((e) => [e.number, e])), [lab.seen]);
  const rows = useMemo(() => new Map((show.episodes?.episodes ?? []).map((e) => [e.number, e])), [show.episodes]);
  const field = useField(show);
  // The page's episode in the middle: before the first paint, then gliding as it changes.
  const rail = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    const calm = !placed.current || matchMedia("(prefers-reduced-motion: reduce)").matches;
    placed.current = true;
    el.scrollTo({ left: Math.max(0, PAD + (slim.at - 1) * SLIM_STEP - (el.clientWidth - SLIM) / 2), behavior: calm ? "auto" : "smooth" });
  }, [slim.at]);
  return (
    <div ref={rail} data-season-strip="slim" role="group" aria-label="Which episode" className="flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        // Out and not seen, or the next to air: a box to open (its page says when, or how to reveal it), and nothing of it on it.
        const open = seen.has(n) || rows.has(n) || n === lab.next?.n || (show.airedKnown && n <= show.latestAired);
        return <SlimBox key={n} n={n} e={seen.get(n) ?? null} lab={lab} field={field} on={n === slim.at} waits={rows.get(n)?.status === "hidden"} onOpen={open ? () => slim.onOpen(n) : undefined} />;
      })}
    </div>
  );
}

/** One episode, slim: who left (greyed), who won it all, its standout or who its write-up is about, under its number. */
function SlimBox({ n, e, lab, field, on, waits, onOpen }: { n: number; e: EpisodeRow | null; lab: Lab; field: string; on: boolean; /** Results in, not revealed. */ waits: boolean; onOpen?: () => void }) {
  const say = useSay();
  const name = (who: string) => lab.short[who] ?? first(who);
  const base = `relative h-[58px] w-12 flex-none overflow-hidden rounded-[2px] ${on ? "shadow-[0_0_0_2px_#fff]" : ""}`;
  if (!e)
    return onOpen ? (
      <button type="button" data-strip-ep={n} aria-current={on ? "true" : undefined} aria-label={`${say.Ep(n)}, ${waits ? "results in, not revealed" : "not seen yet"}`} onClick={onOpen} className={`nd-press type-num grid place-items-center text-num-row outline-1 -outline-offset-1 ${base} bg-[rgba(11,14,21,.6)] ${on ? "text-white" : "text-white/85"} ${waits ? "outline-white/60" : "outline-white/30"}`}>
        {n}
      </button>
    ) : (
      <span role="img" aria-label={`${say.Ep(n)}, not aired yet`} className={`type-num grid place-items-center bg-[rgba(11,14,21,.6)] text-num-row text-white/70 outline-1 -outline-offset-1 outline-white/20 ${base}`}>
        {n}
      </span>
    );
  const box = stripBox(n, e.out ?? null, epWords(e), lab.standouts[n] ?? null, name, nightOf(n, lab));
  const outs = box.kind === "out" ? (box.outs as NonNullable<EpisodeRow["out"]>) : [];
  const won = box.kind === "winner" ? (box.winners as NonNullable<EpisodeRow["out"]>) : [];
  const photos = won.length ? won.slice(0, 2).map((o) => o.photo) : outs.length ? outs.slice(0, 2).map((o) => o.photo) : [box.kind === "standout" || box.kind === "about" || box.kind === "title" ? behind(n, lab, box.kind) : null];
  return (
    <button type="button" data-strip-ep={n} data-box={box.kind} aria-current={on ? "true" : undefined} aria-label={box.label} onClick={onOpen} className={`nd-press bg-secondary ${base}`} style={photos[0] ? undefined : { background: field }}>
      <span className="absolute inset-0 flex">
        {photos.map((src, k) =>
          src ? (
            // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
            <img key={k} src={src} alt="" className={`h-full min-w-0 flex-1 object-cover object-top ${outs.length ? "opacity-70 grayscale" : ""}`} />
          ) : null
        )}
      </span>
      <span aria-hidden className={`absolute inset-0 ${on ? "bg-[linear-gradient(180deg,transparent_45%,rgba(8,10,16,.85))]" : "bg-[linear-gradient(180deg,rgba(8,10,16,.25),rgba(8,10,16,.85))]"}`} />
      <b className="type-num absolute inset-x-0 bottom-1 text-center text-num-row text-white">{n}</b>
    </button>
  );
}

function WideStrip({ show, lab, now }: { show: ShowData; lab: Lab; now: number }) {
  const me = useMe();
  const total = Math.max(lab.show.total, lab.next?.n ?? 0, lab.mark);
  const mine = lab.mark;
  const eps = useMemo(() => new Map((show.episodes?.episodes ?? []).map((e) => [e.number, e])), [show.episodes]);
  const seen = useMemo(() => new Map(lab.seen.map((e) => [e.number, e])), [lab.seen]);
  const watching = useWatchingNow(show);
  const field = useField(show);
  const people: Person[] = (show.people ?? []).map((p) => {
    const you = p.userId === me.id;
    // Someone watching the one after their mark stands on it; an episode of theirs they've put on again leaves them where they are.
    const now = !you && watching.get(p.userId) === (p.seen ?? 0) + 1;
    return { id: p.userId, name: you ? "You" : first(p.name), at: you ? mine : now ? (p.seen ?? 0) + 1 : (p.seen ?? null), you, live: now };
  });
  const on = new Map<number, Person[]>();
  for (const p of people) if (p.at != null && p.at > 0) on.set(p.at, [...(on.get(p.at) ?? []), p].sort((a, b) => Number(b.you) - Number(a.you)));
  const { look, ride, hold, reduced, priorMark, priorPeople } = useLook();
  const focus = useEpisodeFocus();
  const rail = useRef<HTMLDivElement>(null);
  // Which episodes are on screen whole (the edge hints are for anyone outside them).
  const [view, setView] = useState<[number, number]>([1, 3]);
  // Open with your episode second from the left (the one before it whole), before the first paint; nothing seen yet, on the first (never on
  // the next to air, thirteen past the "Ep 1 is out" over it).
  const home = Math.max(0, mine - 2);
  useLayoutEffect(() => {
    const el = rail.current;
    if (!el) return;
    el.scrollLeft = home * STEP_PX;
    const read = () => setView([Math.floor((el.scrollLeft + 4) / STEP_PX) + 1, Math.floor((el.scrollLeft + el.clientWidth - PAD - BOX + 4) / STEP_PX) + 1]);
    read();
    const onScroll = () => read();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [home]);
  const scrollTo = useCallback((n: number, behavior: ScrollBehavior = "smooth") => {
    const el = rail.current;
    if (el) el.scrollTo({ left: Math.max(0, (n - 2) * STEP_PX), behavior: reduced ? "auto" : behavior });
  }, [reduced]);
  // The pager moved: bring its episode into view when it isn't (the strip follows; it never fights a finger on itself).
  useEffect(() => {
    if (focus.by !== "pager" || focus.at == null) return;
    if (focus.at < view[0] || focus.at > view[1]) scrollTo(focus.at);
  }, [focus.at, focus.by]); // eslint-disable-line react-hooks/exhaustive-deps
  // What a tap on a seen episode's box does: its card in the pager below, whose last row ("Ep 8 in full") opens the Episodes tab on it.
  const openEpisode = (n: number) => focus.set(n, "strip");
  // The wave across the boxes on a news look: only the ones on screen (the 1/3 rule: a few in motion, never thirteen).
  const waveFrom = home + 1;
  const boxDelay = (n: number) => 0.18 + Math.max(0, n - waveFrom) * STEP.standard;
  const newsAt = boxDelay(mine) + T.standard;
  // Anyone on the couch whose episode is off screen: a hint at that edge, a tap to go there (nobody's place is hidden by a swipe).
  const off = people.filter((p) => p.at != null && p.at > 0);
  const left = off.filter((p) => p.at! < view[0]);
  const right = off.filter((p) => p.at! > view[1]);
  // A pill lies over the row the faces stand in, so it's drawn only over a box nobody stands on (lane 7 part 20, T10: at twelve it lay over
  // three of them): the first at the box at that edge, the second at the one beside it. Whoever has none is in the words under the strip.
  const standing = (n: number) => on.get(n)?.length ?? 0;
  const clear = (side: "left" | "right") => {
    const eps = pillEpisodes(side === "left" ? left : right, side);
    const over = (i: number) => (side === "left" ? standing(view[0] + i) : standing(view[1] - i));
    const at = eps.findIndex((_, i) => over(i) > (side === "right" && i === 0 ? 3 : 0));
    return at < 0 ? eps : eps.slice(0, at);
  };
  const pills = { left: clear("left"), right: clear("right") };
  // The episodes a pill stands for: where one peeks in, the pill lies over its own faces, so those wait until it's on screen whole
  // (the same four faces drawn twice, one row over the other).
  const pilled = new Set([...pills.left, ...pills.right]);
  return (
    <div className="relative mt-5" data-season-strip>
      <div
        ref={rail}
        role="list"
        aria-label={`The season, ${total} episodes`}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto overflow-y-hidden px-4 pb-1 [scroll-padding-left:16px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const e = seen.get(n) ?? null;
          const row = eps.get(n);
          const here = on.get(n) ?? [];
          const standers = facesShown(here);
          const isNext = lab.next?.n === n && lab.stage !== "complete";
          const kind = e ? "seen" : isNext ? "next" : "ahead";
          // Every one says its day, the ones still to come too, as soon as anybody has said it.
          const date = shortDate(row?.airAt ?? e?.airAt ?? show.episodes?.dates?.[n] ?? (isNext && lab.next?.at != null ? new Date(lab.next.at).toISOString() : null));
          const focused = focus.at === n;
          const plays = look === "news" && Math.abs(n - waveFrom) <= 3;
          return (
            <div key={n} role="listitem" className="w-[96px] flex-none snap-start" data-ep={n}>
              {/* The couch on this episode: faces standing on top of its box, yours first and ringed white. */}
              <div className={`flex h-7 items-end gap-0 pb-1 transition-opacity duration-150 motion-reduce:transition-none ${pilled.has(n) ? "opacity-0" : ""}`} aria-hidden>
                {standers.faces.map((p, k) => {
                  const from = p.you ? priorMark : (priorPeople[p.id] ?? null);
                  // One box at most (104 px, under a third of the screen: the 1/3 rule); a face that hasn't moved just arrives.
                  const back = from == null ? 0 : Math.max(-1, Math.min(1, from - n));
                  const moves = look === "news" || (ride && back !== 0);
                  return (
                    <m.span
                      key={p.id}
                      className={`rounded-[3px] ${k ? "-ml-1.5" : ""} ${p.live ? "shadow-[0_0_0_2px_var(--live)]" : p.you ? "shadow-[0_0_0_2px_#fff]" : "shadow-[0_0_0_2px_rgba(11,14,21,.9)]"}`}
                      data-watching={p.live ? p.id : undefined}
                      style={{ zIndex: 10 - k }}
                      initial={moves ? { x: back * STEP_PX, opacity: back ? 1 : 0, y: back ? 0 : 6 } : look === "reduced" ? { opacity: 0 } : false}
                      animate={hold && (moves || look === "reduced") ? undefined : { x: 0, y: 0, opacity: 1 }}
                      transition={moves ? { duration: back ? T.slow : T.standard, delay: newsAt - 0.1 + (p.you ? 0.12 : 0) + k * STEP.micro, ease: EASE } : { duration: T.quick }}
                    >
                      <Avatar id={p.id} name={p.name} size={22} />
                    </m.span>
                  );
                })}
                {standers.more > 0 && <span data-standing-more={standers.more} className="type-num ml-1.5 text-num-row leading-[22px] text-white [text-shadow:0_1px_4px_rgba(0,0,0,.9)]">+{standers.more}</span>}
              </div>
              <m.div
                initial={plays ? { y: 10, opacity: 0.35 } : false}
                animate={hold && plays ? undefined : { y: 0, opacity: 1 }}
                transition={{ duration: T.standard, delay: boxDelay(n), ease: EASE }}
              >
                <Box n={n} kind={kind} e={e} lab={lab} field={field} focused={focused} news={look === "news" && n === mine && lab.stage !== "complete"} newsAt={newsAt} next={isNext ? (lab.next!.live ? { big: "On now", small: null } : nextWhen(lab.next!.at, now)) : null} onOpen={e ? () => openEpisode(n) : undefined} />
              </m.div>
              <b className={`mt-1.5 block type-num text-num-row leading-none ${kind === "ahead" ? "text-white/70" : "text-white"}`}>EP {n}</b>
              {date && <small className={`mt-0.5 block whitespace-nowrap text-badge ${kind === "ahead" ? "text-white/70" : "text-white/85"}`}>{date}</small>}
            </div>
          );
        })}
        <span aria-hidden className="w-[calc(100vw-140px)] flex-none" />
      </div>
      {/* The edges: who's off screen that way, or (before the first swipe, with nobody there) that the season goes on. */}
      {/* No "Earlier" cue: it sat over the first box's faces, and the box peeking at the left edge already says the season goes on. */}
      <EdgeHints side="left" people={left} eps={pills.left} go={(n) => scrollTo(n)} cue={null} />
      <EdgeHints side="right" people={right} eps={pills.right} go={(n) => scrollTo(n)} cue={null} />
    </div>
  );
}

/** One episode's box. */
function Box({ n, kind, e, lab, field, focused, news, newsAt, next, onOpen }: { n: number; kind: "seen" | "next" | "ahead"; e: EpisodeRow | null; lab: Lab; /** The show's colour, where there's no picture. */ field: string; focused: boolean; news: boolean; newsAt: number; next: { big: string; small: string | null } | null; onOpen?: () => void }) {
  const say = useSay();
  const ring = focused ? "shadow-[0_0_0_2px_#fff]" : "";
  // A short phone (390x667: fix 1) keeps the strip, the couch, Due and the one action in its first view: the boxes shorten.
  const base = `relative block h-[120px] w-full overflow-hidden rounded-[2px] [@media(max-height:700px)]:h-[96px] ${ring}`;
  if (kind === "ahead") return <span aria-label={`${say.Ep(n)}, not seen yet`} role="img" className={`${base} bg-white/[.04] outline-1 -outline-offset-1 outline-white/15`} />;
  if (kind === "next")
    return (
      <span role="img" aria-label={`${say.Ep(n)}, ${next?.small ? `next: ${next.big} ${next.small}` : "on now"}`} className={`${base} grid place-content-center bg-[linear-gradient(rgba(255,255,255,.12),rgba(255,255,255,.12)),linear-gradient(rgba(11,14,21,.55),rgba(11,14,21,.55))] text-center`}>
        {/* On now: the live red on its edge and its dot, never yesterday's "Tonight 8 PM". */}
        <Draw className={`absolute inset-x-0 top-0 h-[2px] ${next?.small ? "bg-white" : "bg-live"}`} delay={newsAt} />
        {!next?.small && <i aria-hidden className="mx-auto mb-1.5 size-2 rounded-full bg-live motion-safe:animate-pulse" />}
        <b className="type-caption text-num leading-none">{next?.big}</b>
        {next?.small && <small className="mt-1 type-num text-num-row text-white/85">{next.small}</small>}
      </span>
    );
  const name = (c: { name: string }) => lab.short[c.name] ?? first(c.name);
  const box = stripBox(n, e?.out ?? null, epWords(e), lab.standouts[n] ?? null, (who) => name({ name: who }), nightOf(n, lab));
  const outs = box.kind === "out" ? (box.outs as NonNullable<EpisodeRow["out"]>) : [];
  const label = box.label;
  let body: ReactNode;
  if (box.kind === "winner") {
    // The finale: who won, by name. The crowning (the portrait) is the final order's, just below (one winner's portrait a view: the blind
    // review); "Winner crowned below" was a pointer where the season's one answer belongs (the check).
    body = (
      <span className="absolute inset-0 grid grid-cols-[minmax(0,1fr)] place-content-center bg-[color-mix(in_oklab,var(--good)_16%,transparent)] px-2 text-center">
        <Crown className="mx-auto size-6 text-good" aria-hidden />
        <b className="mt-1 type-caption block leading-tight">
          {/* Two can share it: a line each, both named (three or more: the first two, and how many). */}
          {wonLines(box.winners.map(name)).map((l, _, all) => (
            <FitName key={l} px={Math.max(...all.map((x) => x.length)) > 10 ? 13 : all.length > 1 || l.length > 6 ? 15 : 22}>{l}</FitName>
          ))}
        </b>
        <small className="text-detail text-white/85">won</small>
        <Foot tone="win" />
      </span>
    );
  } else if (box.kind === "out") {
    body = outs.length <= 2 ? (
      <>
        <span className={`absolute inset-0 grid ${outs.length === 2 ? "grid-cols-2 gap-px" : ""}`}>
          {outs.map((o, k) => (
            <span key={o.id} className="relative min-w-0">
              {o.photo ? <ColourShift src={o.photo} mode="drain" to={0} delay={newsAt + k * 0.08} play={news} className="absolute inset-0" imgClassName="object-top" greyClassName="opacity-60" /> : <span className="absolute inset-0 bg-secondary" />}
            </span>
          ))}
        </span>
        <Draw className="absolute inset-x-0 bottom-0 h-[3px] bg-live" delay={newsAt + 0.3} play={news} />
        <Plate lines={box.plate ?? []} />
      </>
    ) : (
      // Three or more on one night (a Traitors finale's banishments): the count leads, over their faces, which stay faces.
      <>
        <span className="absolute inset-0 grid grid-cols-2 gap-px opacity-70">
          {outs.slice(0, 4).map((o) => (o.photo ? <ColourShift key={o.id} src={o.photo} mode="drain" to={0} delay={newsAt} play={news} className="relative min-h-0" imgClassName="object-top" greyClassName="opacity-50" /> : <span key={o.id} className="bg-secondary" />))}
        </span>
        <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,14,21,.2),rgba(11,14,21,.75))]" />
        <span className="absolute inset-x-0 top-3 text-center">
          <b className="type-score block text-headline leading-none">{outs.length}</b>
          <small className="type-kicker text-white/85">out</small>
        </span>
        <Draw className="absolute inset-x-0 bottom-0 h-[3px] bg-live" delay={newsAt + 0.3} play={news} />
      </>
    );
  } else {
    // Nobody left (Below Deck, a quiet week): the episode's standout, in colour, with their moment in short (the user: never a blank
    // box; fix 3: two lines at most, the name and the moment's short form), else who its write-up is about, in its own words, else its
    // title, large on the show's colour, or over a picture from it. A story's is always its title and a picture from it.
    const photo = behind(n, lab, box.kind);
    body = (
      <>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- the cast's own photos
          <img src={photo} alt="" className="absolute inset-0 size-full object-cover object-top" />
        )}
        <Foot tone="quiet" />
        {box.kind === "standout" ? (
          <Plate lines={[box.name]} sub={box.moment} />
        ) : box.kind === "about" ? (
          <Plate words={box.words} />
        ) : (
          <b className={`type-caption absolute inset-x-0 bottom-0 px-1.5 pb-2.5 text-white [overflow-wrap:anywhere] ${photo ? "bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.9)_46%)] pt-9" : ""}`} style={{ fontSize: titlePx(box.title, 84, photo ? 56 : 78) }}>
            {box.title}
          </b>
        )}
        {box.quiet && <small className={`absolute inset-x-0 px-1.5 pt-1.5 ${lab.began[n] ? "top-[18px]" : "top-0"} text-badge leading-tight text-white/90 ${photo ? "bg-[linear-gradient(rgba(8,10,16,.8),transparent)] pb-3" : ""}`}>Nobody left</small>}
      </>
    );
  }
  // The episode a stage of the season began with says which ("Pairs"), over whatever the night was.
  const began = lab.began[n]?.name;
  return (
    <button type="button" data-box={box.kind} onClick={onOpen} aria-label={`${label}${began ? `. The start of ${began}` : ""}. Show its recap below`} aria-current={focused ? "true" : undefined} className={`nd-press ${base} bg-secondary text-left`} style={outs.length || box.kind === "winner" ? undefined : { background: field }}>
      {body}
      {began && (
        <span data-stage-began={began} className="type-kicker absolute left-0 top-0 max-w-full bg-quiet-tag py-[3px] pl-1.5 pr-3 text-quiet-tag-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
          <FitName px={11}>{began}</FitName>
        </span>
      )}
    </button>
  );
}

/** Who won, a line each on their box: "Keira", "and Lawson"; three or more, the first and how many. */
const wonLines = (names: string[]) => (names.length < 2 ? names : names.length === 2 ? [names[0], `and ${names[1]}`] : [names[0], `and ${names.length - 1} more`]);

/** Several who left on one night, in the order the episode's own words name them ("Kristin and Kilby"), so every screen and every
 *  viewer says them the same way (a shared vote's places can differ between reads); anyone unnamed after, by place. */
export function mentionOrder<T extends { name: string; place?: number | null }>(outs: T[], e: EpisodeRow | null): T[] {
  return byMention(outs, epWords(e));
}

/** An episode's own words: its headline and write-up. */
const epWords = (e: EpisodeRow | null) => `${e?.headline ?? ""} ${e?.summary ?? ""}`;

const Foot = ({ tone }: { tone: "win" | "quiet" }) => <i aria-hidden className={`absolute inset-x-0 bottom-0 h-[3px] ${tone === "win" ? "bg-good" : "bg-white/50"}`} />;

/** The words at a box's foot, on a scrim so they hold over any photo: a name, and a standout's moment under it; or a write-up's own words,
 *  whoever they're about standing out of them. */
function Plate({ lines = [], sub, words }: { lines?: string[]; sub?: string | null; words?: BoxWords }) {
  return (
    <span className="absolute inset-x-0 bottom-[3px] flex flex-col bg-[linear-gradient(180deg,transparent,rgba(8,10,16,.92)_38%)] px-1.5 pb-1.5 pt-5">
      {words && (
        <span className="text-badge leading-[1.2] text-white/90 [overflow-wrap:anywhere]">
          {words.before}
          <b className="font-semibold text-white">{words.said}</b>
          {words.after}
        </span>
      )}
      {lines.map((l) => (
        // A long name sits a step smaller; alone on the plate it takes two lines before it's ever cut (a full name, where two share one).
        <b key={l} className={`font-semibold leading-tight text-white ${lines.length > 1 ? "block truncate" : "line-clamp-2 [overflow-wrap:anywhere]"} ${l.length > 12 ? "text-badge" : "text-detail"}`}>
          {l}
        </b>
      ))}
      {/* The moment's short form, one line (fix 3: the rulebook's short name, two or three words, so it's whole, never clamped). */}
      {sub && <small className="mt-0.5 truncate text-badge leading-[1.15] text-white/85">{sub}</small>}
    </span>
  );
}

/** The episodes the pills at one edge stand for: the two nearest it. */
const pillEpisodes = (people: Person[], side: "left" | "right") => [...new Set(people.map((p) => p.at!))].sort((a, b) => (side === "left" ? b - a : a - b)).slice(0, 2);

/** Who's off screen at one edge, grouped by the episode they're on (one pill an episode, faces overlapped: "Sam · 6"; you too, once
 *  you've swiped away from your own), each a tap to that episode; or a quiet cue that the season goes on that way. */
function EdgeHints({ side, people, eps, go, cue }: { side: "left" | "right"; people: Person[]; /** The episodes with room for a pill. */ eps: number[]; go: (n: number) => void; cue: string | null }) {
  const say = useSay();
  const { look, hold } = useLook();
  if (!eps.length && (people.length || !cue)) return null;
  const Chev = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <div className={`pointer-events-none absolute top-0 flex gap-1 ${side === "left" ? "left-0" : "right-0 flex-row-reverse"}`}>
      {eps.map((n) => {
        const here = people.filter((p) => p.at === n).sort((a, b) => Number(b.you) - Number(a.you));
        return (
          <m.button
            key={n}
            type="button"
            onClick={() => go(n)}
            initial={look === "news" ? { x: side === "left" ? -12 : 12, opacity: 0 } : false}
            animate={hold && look === "news" ? undefined : { x: 0, opacity: 1 }}
            transition={{ duration: T.standard, delay: 0.9, ease: EASE }}
            className={`nd-press pointer-events-auto relative flex h-7 items-center gap-1 bg-[rgba(8,10,16,.82)] px-1.5 text-white backdrop-blur-sm after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] ${side === "left" ? "rounded-r-[3px]" : "flex-row-reverse rounded-l-[3px]"}`}
            aria-label={`${here.map((p) => p.name).join(", ")} ${here.length === 1 && !here[0].you ? "is" : "are"} on ${say.ep(n)}: go there`}
          >
            <Chev className="size-3.5 flex-none text-white/70" aria-hidden />
            <span className="flex">
              {facesShown(here, 3).faces.map((p, k) => (
                <span key={p.id} className={`rounded-[3px] ${k ? "-ml-1.5" : ""} ${p.live ? "shadow-[0_0_0_1.5px_var(--live)]" : p.you ? "shadow-[0_0_0_1.5px_#fff]" : ""}`} style={{ zIndex: 10 - k }}>
                  <Avatar id={p.id} name={p.name} size={20} />
                </span>
              ))}
            </span>
            <span className="whitespace-nowrap type-num text-num-row">{here.length > 3 ? `+${here.length - 3} · ` : ""}{say.ep(n, "short")}</span>
          </m.button>
        );
      })}
      {!people.length && cue && (
        <span className="flex h-7 items-center gap-0.5 rounded-r-[3px] bg-[rgba(8,10,16,.6)] pl-1 pr-2 text-badge font-semibold text-white/80">
          <Chev className="size-3.5" aria-hidden />
          {cue}
        </span>
      )}
    </div>
  );
}
