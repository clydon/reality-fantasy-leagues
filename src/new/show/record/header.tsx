"use client";

// A show's Episodes header (docs/PLAN-episodes-tab.md): the show's art as on Tonight, the glass bar, the season as the slim strip
// (tonight/strip.tsx: Tonight's own), then the episode the page is on, by its title. An episode you haven't seen has no title here: one
// can give it away. Its frame paints from the first frame on the cached show; the strip and the title hold their places until known.
// As a swipe turns the page (ui/swipe-pages.tsx), the title goes with it, the next one's beside it, and the strip's lit box with them: moved
// here by hand, a frame at a time and by transforms alone, so nothing is drawn or laid out again under a thumb.
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { episodesOf, isTabOf, type ShowData } from "../use-show";
import { useFinalLine } from "../../final-words";
import { useCameFromAddress, useNav } from "../../nav";
import { paths } from "../../routes";
import { useNow } from "../../ui/bars";
import { useEvery } from "../every/page";
import { nameOf } from "../every/pieces";
import { aired, type Lab } from "../tonight/data";
import { GAP, standAt, type Over, type PagesHandle } from "../../ui/swipe-pages";
import { ArtField, GlassBar } from "../tonight/parts";
import { SeasonStrip } from "../tonight/strip";
import { latestSeen } from "../night";
import { overPages, turning, useSlides } from "./beside";
import { FixButton } from "./fixing";
import { usePickedEpisode } from "./pick";
import { seasonTail } from "@/lib/game/season-name.js";

/** The episode the tab is on, for the header and the page alike: your last one to begin with, or before you've seen any, the first out. Until the
 *  show's own reads are in (no `lab`), by your mark as Home has it: which episode to ask for beside them (ahead.ts). And the last with a page. */
export function useEpisodeOn(seasonId: string, show: ShowData, lab: Lab | null): [number, (n: number) => void, number] {
  const mark = lab?.mark ?? latestSeen(show) ?? 0;
  const last = Math.max(mark, show.latestAired, show.upNext?.number ?? 0, ...(show.episodes?.episodes ?? []).map((e) => e.number)) || episodesOf(show) || 1;
  return [...usePickedEpisode(seasonId, mark, mark || (show.latestAired ? 1 : (show.upNext?.number ?? 1)), last), last];
}

/** What stands beside an episode's number: its day, and that its results are only the early ones. */
export function useEpisodeLine(show: ShowData, n: number, titled: boolean): string {
  const row = show.episodes?.episodes.find((e) => e.number === n);
  const seen = row?.status === "seen" || !!row?.watched;
  const final = useFinalLine(row?.stage, row?.finalAt);
  const at = row?.airAt ?? (show.upNext?.number === n ? show.upNext.airAt : null);
  const early = seen && row?.stage === "early" ? (final && /^Final results by/.test(final) ? `Early results · final ${final.slice("Final results ".length)}` : "Early results") : null;
  return [titled ? `Episode ${n}` : null, aired(at)?.replace(",", ""), early].filter(Boolean).join(" · ");
}

export function EpisodesHeader({ show, lab, back, menu, chip, line }: { show: ShowData; lab: Lab | null; back: { label: string; onClick: () => void }; menu?: ReactNode; chip?: ReactNode; line?: ReactNode }) {
  const h = show.header!;
  const now = useNow(false);
  const nav = useNav();
  const [n, pick, last] = useEpisodeOn(h.seasonId, show, lab);
  // Opened by a link on another of the show's tabs ("Ep 8 in full" on Tonight), or on a page of Castaways' ("All of Episode 8" on a stat's
  // night): Back goes there, by the name that page has everywhere (every/pieces.tsx nameOf; a stat's needs the season's stats, which it has read).
  const address = useCameFromAddress();
  const from = address?.split("?")[0] ?? null;
  const known = !show.readOnly && !!from && from !== paths.show(h.seasonId, "episodes") && isTabOf(h.seasonId)(from);
  const { ctx: stats } = useEvery(h.seasonId, show, known && from!.startsWith(`${paths.show(h.seasonId, "cast")}/`));
  // From a card or a row on the couch's Chat, back to it (a show's own Chat is a tab, and named as one).
  const to = !show.readOnly && from === paths.chat() ? { label: "Chat", onClick: () => nav.back(paths.chat()) } : known ? { label: from === paths.show(h.seasonId, "cast") ? show.words.peopleTab : nameOf(address, h.seasonId, show, stats?.book ?? null), onClick: () => nav.back(from!) } : back;
  const title = `${h.show.name.replace(/^ZT\s+/, "")}${seasonTail(h)}`;
  const slides = useSlides();
  const [strip, lit, head, titles] = [useRef<HTMLDivElement>(null), useRef<HTMLElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  useTurning(n, { strip, lit, head, titles });
  return (
    <ArtField show={show} wash="side" className={`nd-showbar pb-4 ${slides ? "will-change-transform" : ""}`}>
      <GlassBar title={title} back={to} under={chip} menu={menu} />
      {line && <div className="px-4 pt-2">{line}</div>}
      <div ref={strip} className="relative mt-3 min-h-[66px]">
        {lab ? <SeasonStrip show={show} lab={lab} now={now} slim={{ at: n, onOpen: (k) => (turning.current ? turning.current.go(k - 1) : pick(k)) }} /> : <HeldStrip />}
        {/* The box that's lit, on its way to the next. */}
        <i ref={lit} aria-hidden data-strip-lit className="pointer-events-none absolute left-0 top-0 hidden rounded-[2px] shadow-[0_0_0_2px_#fff]" />
      </div>
      {/* The title is part of the page: a swipe may begin on it. */}
      <div ref={head} data-episode-head={lab ? n : undefined} className="touch-pan-y touch-pinch-zoom" {...SWIPE}>
        {lab ? (
          <div ref={titles} className={`relative ${slides ? "will-change-transform" : ""}`}>
            {(slides ? [n - 1, n, n + 1] : [n]).filter((k) => k >= 1 && k <= last).map((k) => (
              <EpisodeTitle key={k} show={show} lab={lab} n={k} at={k - n} />
            ))}
          </div>
        ) : (
          <span aria-hidden className="block h-[102px] px-4 pt-6">
            <span className="block h-[26px] w-[70%] rounded-[3px] bg-white/10" />
          </span>
        )}
      </div>
    </ArtField>
  );
}

/** An episode's title, its day, and Fix: `at` 0 the one the page is on, else the one beside it, there for a swipe to bring in. */
function EpisodeTitle({ show, lab, n, at }: { show: ShowData; lab: Lab; n: number; at: number }) {
  // Past your mark it has no title here, so its number is said once.
  const name = (n <= lab.mark && lab.titles[n]) || null;
  const words = useEpisodeLine(show, n, !!name);
  // (An award show is its one night: it goes by its own name, never "Episode 1".)
  const own = show.header?.show.kind === "awards" && n === 1 && show.header.episodeCount === 1 ? show.header.show.name : null;
  const H = at ? "p" : "h1";
  return (
    <div data-title={n} aria-hidden={at !== 0 || undefined} inert={at !== 0} style={standAt(at)} className="px-4 pt-5">
      <H tabIndex={at ? undefined : -1} className="type-title text-headline-card outline-none [text-wrap:balance]">{name ?? own ?? `Episode ${n}`}</H>
      <div className="mt-1.5 flex min-h-11 items-center gap-3">
        <p className="type-row min-w-0 flex-1 font-medium text-white/85">{words}</p>
        {/* Results you've seen, on your own couch: anyone may say one's wrong. */}
        {!show.readOnly && show.episodes?.episodes.find((e) => e.number === n)?.status === "seen" && <FixButton />}
      </div>
    </div>
  );
}

const SWIPE = {
  onPointerDown: (e) => turning.current?.on.onPointerDown(e),
  onPointerMove: (e) => turning.current?.on.onPointerMove(e),
  onPointerUp: (e) => turning.current?.on.onPointerUp(e),
  onPointerCancel: (e) => turning.current?.on.onPointerCancel(e),
  onClickCapture: (e) => turning.current?.on.onClickCapture(e),
} satisfies PagesHandle["on"];

/** The header's parts as the page turns, for the pages to move (ui/swipe-pages.tsx Over): the titles, across with the page; and the lit box, along
 *  the strip as far as the page has gone, the strip scrolling to have it in the middle. */
function useTurning(n: number, { strip, lit, head, titles }: Record<"strip" | "lit" | "head" | "titles", RefObject<HTMLElement | null>>) {
  // What a turn starts from, measured as it does. `high`: the header; `box`: how far along the strip the lit box (`on`) is, the strip unscrolled;
  // `at`: which it's at now.
  const start = useRef<{ tall: (k: number) => number; high: number; wide: number; scroll: number; box: number; on?: HTMLElement; at: number; frame: number } | null>(null);
  useLayoutEffect(() => {
    const el = head.current?.closest<HTMLElement>(".nd-showbar");
    if (!el) return;
    const rail = () => strip.current?.querySelector<HTMLElement>("[data-season-strip]") ?? null;
    const boxOf = (k: number) => rail()?.children[k - 1] as HTMLElement | undefined;
    const tallOf = (k: number) => titles.current?.querySelector<HTMLElement>(`:scope > [data-title="${k}"]`)?.offsetHeight;
    const begin = () => {
      const [tall, r, on] = [new Map([n - 1, n, n + 1].map((k) => [k, tallOf(k) ?? tallOf(n) ?? 0])), rail(), boxOf(n)];
      const [box, within, ring] = [on?.getBoundingClientRect(), strip.current?.getBoundingClientRect(), lit.current];
      start.current = { tall: (k) => tall.get(k) ?? 0, high: el.offsetHeight, wide: titles.current?.offsetWidth ?? 0, scroll: r?.scrollLeft ?? 0, box: (box?.left ?? 0) - (within?.left ?? 0) + (r?.scrollLeft ?? 0), on, at: n, frame: 0 };
      return () => {
        // The light goes from the box to its own ring, which can move.
        if (!ring || !on || !box || !within) return;
        Object.assign(ring.style, { display: "block", width: `${box.width}px`, height: `${box.height}px`, top: `${box.top - within.top}px` });
        on.style.boxShadow = "none";
      };
    };
    /** The lit box at episode `at`. */
    const light = (at: number, ms: number) => {
      const [s, r, ring] = [start.current!, rail(), lit.current];
      const on = s.on;
      cancelAnimationFrame(s.frame);
      if (!r || !on || !ring) return;
      // The box it's between this one and; past the first or the last there's none, and it only leans.
      const side = Math.sign(at - n) || Math.sign(s.at - n);
      const next = boxOf(n + side);
      const step = next ? next.offsetLeft - on.offsetLeft : on.offsetWidth * side;
      const middle = next ? Math.max(0, Math.min(r.scrollWidth - r.clientWidth, s.box + step - (r.clientWidth - on.offsetWidth) / 2)) : s.scroll;
      const put = (k: number) => {
        const far = Math.min(1, Math.abs(k - n));
        s.at = k;
        r.scrollLeft = s.scroll + (middle - s.scroll) * far;
        ring.style.transform = `translateX(${s.box + step * far - r.scrollLeft}px)`;
      };
      if (!ms) return put(at);
      const [from, began] = [s.at, performance.now()];
      const go = (now: number) => {
        const p = Math.min(1, Math.max(0, now - began) / ms);
        put(from + (at - from) * ((1 - 2 ** (-10 * p)) / (1 - 2 ** -10)));
        if (p < 1) s.frame = requestAnimationFrame(go);
      };
      s.frame = requestAnimationFrame(go);
    };
    const mine: Over = {
      el,
      begin(i) {
        // (Down to the bar's own room at the top, which a phone's notch is in.)
        const title = Math.max(0, head.current!.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(el.querySelector("[data-back]")!.parentElement!).paddingTop));
        const show = begin();
        const grows = start.current!.tall(i + 1) - start.current!.tall(n);
        show();
        return { title, grows };
      },
      become(i) {
        const s = start.current;
        if (!s || !titles.current || !head.current) return;
        titles.current.style.transform = `translateX(${(n - i - 1) * (s.wide + GAP)}px)`;
        head.current.style.height = `${s.tall(i + 1)}px`;
        s.high += s.tall(i + 1) - s.tall(n);
        light(i + 1, 0);
      },
      focus: () => titles.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }),
      place(i, ms, easing) {
        const by = i + 1 - n;
        const [t, s] = [titles.current, start.current];
        if (!t || !s) return;
        // A longer one runs on past the header's foot, which is the page's own ground by there, as the pages under it make way.
        if (by && s.tall(by > 0 ? n + 1 : n - 1) > s.tall(n)) el.style.overflow = "clip visible";
        t.style.transition = ms ? `transform ${ms}ms ${easing}` : "none";
        t.style.transform = `translateX(${-by * (s.wide + GAP)}px)`;
        light(i + 1, ms);
      },
      rest(easing) {
        const [t, h, s] = [titles.current, head.current, start.current];
        if (!t || !h || !s) return;
        start.current = null;
        cancelAnimationFrame(s.frame);
        t.style.transition = t.style.transform = h.style.height = el.style.overflow = "";
        if (s.on) s.on.style.boxShadow = "";
        if (lit.current) lit.current.style.display = "";
        // The header's as tall as the new title makes it at once, the page being there already; the art behind it follows, rather than jump.
        const high = el.offsetHeight;
        if (high !== s.high) for (const art of [el.children[0], el.children[1]]) art.animate([{ height: `${s.high}px` }, { height: `${high}px` }], { duration: 300, easing });
      },
    };
    overPages.current = mine;
    return () => {
      if (overPages.current === mine) overPages.current = null;
    };
  });
}

function HeldStrip() {
  return (
    <div aria-hidden className="flex gap-1.5 overflow-hidden px-4 py-1">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span key={i} className="h-[58px] w-12 flex-none rounded-[2px] bg-white/[.04] outline-1 -outline-offset-1 outline-white/15" />
      ))}
    </div>
  );
}
