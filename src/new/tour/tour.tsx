"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { openStartGame } from "../couch/start-game";
import { useCatalog, useCurrentCouch, useTourSeen, type Couch, type CouchHub, type Home } from "../data";
import { useMe } from "../session";
import { usePhone } from "../settings/notify";
import { TourReveal, type TourRevealPlay } from "../show/reveal";
import { ADD_TO_HOME_ART, markAsked, turnOn } from "../show/remind";
import { useShown } from "../ui/loaded";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { openWatching } from "../watching/sheets";
import { useReducedMotion } from "../welcome/hooks";
import type { AddDemo } from "../watching/sheets";
import { demoOf, MADE_UP_REVEAL, MADE_UP_SHOW, practiceShowOf, replayOf, type PracticeShow, type ReplayOf } from "./plan";
import { practiceShow, setPracticeReveal, setPracticeShows } from "./practice-shows";
import { numbered, tourSteps, type TourReminders, type TourStep } from "./steps";
import { askTour, clearTourAsk, setTourVisit, takeTourVisit, useTourAsked, useTourVisit } from "./store";
import { Welcome } from "./welcome";

// The first-time tour (docs/PLAN-first-time-tour.md version 3, the user's own outline, 2026-11-01): a welcome card (what the app is,
// its three ideas), then the real Home a step at a time, each lighting the thing it's about with a lower third at the phone's foot (a
// Skip tour pill and the caption plate: the count on a quiet tag, the title, the line, Next). First down Home, a section a beat
// (steps.ts `part`), then hands on. A step with an `act` is done by the person on the real thing that's lit (the user: the plate
// mustn't do it for them): the plate says Tap it where Next is on the others, and it (or a tap off what's lit) only shakes the
// thing to tap; the skip pill up by Skip tour moves on without it. The top line goes to your moves for real, the tour waiting on
// that page with a Back to the tour pill (back.tsx, store.ts); a show's corner flips it over to your games and back; Add a show and
// Start a game open their real sheets as practice that saves nothing (watching/sheets.tsx, couch/start-game.tsx), and the reveal
// plays your last one again or a made-up one (show/reveal.tsx TourReveal). The guide's filters take taps through the tour (`play`).
// While a practice is up the tour steps aside; when it's done the step ticks (its count turns green) and the next comes on. The
// plate is bone ink, never yellow: the tour teaches that yellow is your move.
//
// Moving between steps looks the way a person moves (the user, 2026-10-31): the light goes off, the whole Home shows while the
// page scrolls (eased in and out, slower for further; a shelf scrolls sideways to its card), and the spotlight comes on once
// the target has arrived; a target on the same screen gets a glide instead. Back to the top at the end.
//
// It never starts by itself: what somebody new needs is said where they need it (docs/PLAN-front-door.md part 2). It plays when it's asked for, from Help
// under your picture (store.ts) or /home?tour=1, never over a sheet or a pushed page; and that it's been seen is kept (data.ts
// useTourSeen). While it's up (and not stepped aside), Home underneath is inert and doesn't scroll by hand.

const FIRST_BEAT = 500;
const LIGHT_OFF = 260;
const LIGHT_ON = 120;
const GLIDE = 420;
const TICK = 1000;
/** A show turned over to your games, long enough to see them, before it's turned back. */
const FLIPPED = 2600;
const PAD = 6;
/** Skip tour's and the skip-this-step pill. */
const PILL = "grid h-[30px] place-items-center rounded-full bg-background px-3.5 text-detail font-bold shadow-plate outline-1 -outline-offset-1 outline-edge";

type Rect = { x: number; y: number; w: number; h: number };
type Ending = "skip" | "done" | "on";
/** A tour's run: its steps and what its practices use; `from`, the step it carries on from: after a step's own page (ticked, then
 *  on), or `again`, at that step itself (Undo after a skip). */
type Run = { steps: TourStep[]; reminders: TourReminders; practice: PracticeShow | null; replay: ReplayOf | null; demo: AddDemo[]; from?: number; again?: boolean };

const ease = (t: number) => 1 - Math.pow(1 - t, 4);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** A scroll of d px: slow enough to follow, longer the further it goes. */
const scrollMs = (d: number) => (d < 3 ? 0 : Math.min(2000, 900 + d * 0.9));
const lerp = (a: Rect, b: Rect, k: number): Rect => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function tween(ms: number, frame: (k: number) => void, curve = ease) {
  return new Promise<void>((done) => {
    if (ms <= 0) {
      frame(1);
      return done();
    }
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      frame(curve(t));
      if (t < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  });
}

/** What's on screen: Channels draws the show either side too, out of sight (hub/channels/channels.tsx). */
const SEEN = ":not([data-beside] *)";
/** A target on Home with a box (one that's `display: contents` has none: its first child, then). */
function boxed(hub: Element, sel: string): HTMLElement | null {
  let el = hub.querySelector<HTMLElement>(`${sel}${SEEN}`);
  if (el && !el.getClientRects().length && el.firstElementChild) el = el.firstElementChild as HTMLElement;
  return el && el.getBoundingClientRect().width > 0 ? el : null;
}

/** What a step lights on Home: the first of its targets there, or with `union` every one of them. */
function findTargets(step: TourStep): HTMLElement[] {
  const hub = document.querySelector("[data-hub]");
  if (!hub) return [];
  const found = step.targets.map((sel) => boxed(hub, sel)).filter((el): el is HTMLElement => !!el);
  return step.union ? found : found.slice(0, 1);
}

/** The steps as this Home has them: a section it hasn't got left out, a part's beats in the order they're on the page (solo:
 *  the guide's above your shows). */
function onHome(steps: TourStep[]): TourStep[] {
  const hub = document.querySelector("[data-hub]");
  const kept = steps.filter((s) => !s.optional || (!!hub && s.targets.some((sel) => boxed(hub, sel))));
  const first = kept.findIndex((s) => s.part);
  if (first < 0 || !hub) return kept;
  let end = first;
  while (kept[end + 1]?.part === kept[first].part) end++;
  const top = (s: TourStep) => boxed(hub, s.targets[0])?.getBoundingClientRect().top ?? 0;
  return [...kept.slice(0, first), ...kept.slice(first, end + 1).sort((a, b) => top(a) - top(b)), ...kept.slice(end + 1)];
}

/** Their box together, as the page has it now. */
function unionOf(els: HTMLElement[]) {
  const rs = els.map((el) => el.getBoundingClientRect());
  const left = Math.min(...rs.map((r) => r.left));
  const top = Math.min(...rs.map((r) => r.top));
  const right = Math.max(...rs.map((r) => r.right));
  const bottom = Math.max(...rs.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/** Where the page scrolls to for a box: the top when it's in the clear above the lower third there, else it centred in that space
 *  (its top a little under the phone's when it's too tall for it). `keep`, what's to tap in it (the guide's filters, at its foot),
 *  is kept clear of the lower third however tall it is (a night with many shows, all of TV). */
function scrollPlan(r: { top: number; height: number }, freeY: number, keep?: { bottom: number } | null) {
  const top = r.top + window.scrollY;
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (top + r.height + PAD <= freeY - 8) return 0;
  let y = r.height + 2 * PAD + 32 > freeY ? top - 16 : top - (freeY - r.height) / 2;
  if (keep) y = Math.max(y, keep.bottom + window.scrollY - (freeY - 8));
  return Math.round(Math.min(max, Math.max(0, y)));
}

/** What a step has to tap in what it lights (`play`: the guide's filters), on Home. */
const playOf = (step: TourStep) => (step.play ? (document.querySelector("[data-hub]")?.querySelector<HTMLElement>(step.play) ?? null) : null);

/** A row that scrolls sideways around `el` (Your shows' shelf), if there's one with somewhere to go. */
function shelfOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && !p.hasAttribute("data-hub"); p = p.parentElement) {
    const x = getComputedStyle(p).overflowX;
    if ((x === "auto" || x === "scroll") && p.scrollWidth > p.clientWidth + 1) return p;
  }
  return null;
}

/** Where the shelf scrolls to so `el` is in view (where it is, when it's in view already): its end, for one that stands at the shelf's edge till then (Channels' Add). */
function shelfPlan(el: HTMLElement, shelf: HTMLElement) {
  if (getComputedStyle(el).position === "sticky") return shelf.scrollWidth - shelf.clientWidth;
  const r = el.getBoundingClientRect();
  const s = shelf.getBoundingClientRect();
  if (r.left >= s.left + 8 && r.right <= s.right - 8) return shelf.scrollLeft;
  return Math.round(Math.max(0, Math.min(shelf.scrollLeft + (r.left - s.left) - 16, shelf.scrollWidth - shelf.clientWidth)));
}

/** A shelf's sideways scroll, done: at `left`, or still for a few frames once it's had time to start (snapping stops it short of
 *  `left`), or 1.6 s on. */
function settled(el: HTMLElement, left: number, max = 1600) {
  return new Promise<void>((done) => {
    const t0 = performance.now();
    let last = el.scrollLeft;
    let still = 0;
    const frame = () => {
      const x = el.scrollLeft;
      const t = performance.now() - t0;
      still = Math.abs(x - last) < 0.5 ? still + 1 : 0;
      last = x;
      if (Math.abs(x - left) < 2 || (still >= 4 && t > 300) || t > max) return done();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

/** How much of `el` shows across its shelf, 0 to 1. */
function across(el: HTMLElement, shelf: HTMLElement) {
  const r = el.getBoundingClientRect();
  const s = shelf.getBoundingClientRect();
  return Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left)) / Math.max(1, r.width);
}

/** The spotlight around a box, in the tour's own box (the phone's column). */
function holeOf(r: { left: number; top: number; right: number; height: number }, box: DOMRect): Rect {
  const x = Math.max(4, r.left - box.left - PAD);
  const x2 = Math.min(box.width - 4, r.right - box.left + PAD);
  return { x, y: r.top - box.top - PAD, w: Math.max(0, x2 - x), h: r.height + 2 * PAD };
}

/** A sheet or a pushed page that's open (they're dialogs; a closed one is hidden or gone): never the tour's own. */
function anyOpenDialog() {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].some(
    (d) =>
      !d.hasAttribute("data-tour") &&
      !d.hasAttribute("data-tour-welcome") &&
      d.getAttribute("aria-hidden") !== "true" &&
      d.getClientRects().length > 0 &&
      getComputedStyle(d).visibility !== "hidden"
  );
}

/** On TV's row held at its start (today) while the tour lights it, or let go. */
function holdGuide(on: boolean, reduce: boolean) {
  const reel = document.querySelector<HTMLElement>("[data-guide-reel]");
  if (!reel) return;
  reel.dispatchEvent(new CustomEvent("nd-guide-hold", { detail: on ? 10 * 60_000 : 0 }));
  if (on) reel.scrollTo({ left: 0, behavior: reduce ? "auto" : "smooth" });
}

/** The arrow on Next; on Tap it, up at what's lit. */
function NextArrow({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={up ? "M12 19V5m-6 6 6-6 6 6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

/** A click on Home's real thing (inert under the tour, so it's let go for the click). */
function press(el: HTMLElement | null | undefined) {
  if (!el) return;
  const col = document.querySelector(".nd");
  const was = col?.hasAttribute("inert");
  col?.removeAttribute("inert");
  el.click();
  if (was) col?.setAttribute("inert", "");
}

/** Mounted with the hub (screens/home.tsx): plays the tour when it's due, or asked for. */
export function Tour({ home, hub, solo }: { home: Home | undefined; hub: CouchHub | undefined; solo: boolean }) {
  const params = useSearchParams();
  const [phone] = usePhone();
  const seen = useTourSeen();
  const couch = useCurrentCouch(home);
  const asked = useTourAsked();
  // Back from a page a step went to (your moves): the tour carries on.
  const visiting = useTourVisit();
  const [run, setRun] = useState<Run | null>(null);
  const [tries, setTries] = useState(0);
  const [waited, setWaited] = useState(false);
  const linked = params.get("tour") === "1";
  const page = params.get("page");
  useEffect(() => {
    // The couch's own read and the catalog get a moment; past it, the tour goes on without them.
    const t = setTimeout(() => setWaited(true), 2500);
    return () => clearTimeout(t);
  }, []);
  // Only when it's asked for (your picture, or a link): what a new person needs is said where they need it (docs/PLAN-front-door.md part 2).
  const want = asked || linked || !!visiting;
  // The practice's show comes from the catalog, read only when the tour's due.
  const catalog = useCatalog(want).data?.seasons;
  // Home on screen (ui/loaded.tsx shows it all at once, its reads in), and nothing opened over it.
  const shown = useShown();
  const ready = shown && !!home && phone !== "loading" && (solo || hub !== undefined || waited) && (catalog !== undefined || waited) && !page;
  useEffect(() => {
    if (!want || !ready || run || !home) return;
    // Home's in, then the tour comes on; never over a sheet opened meanwhile (it looks again shortly).
    const t = setTimeout(
      () => {
        if (anyOpenDialog()) return setTries((n) => n + 1);
        const back = takeTourVisit();
        if (back) return setRun({ ...(back.run as Run), from: back.at });
        const reminders: TourReminders = phone === "off" || phone === "install" ? phone : null;
        const practice = catalog ? practiceShowOf(catalog, home) : null;
        const replay = replayOf(home);
        // What this Home has: a top line that goes somewhere, a show that turns over to your games.
        const hub = document.querySelector("[data-hub]");
        // Only a move's plate: a reveal's opens real results (the reveal step replays one instead), never from the tour.
        const moves = !!hub?.querySelector(`a[data-status="moves"]${SEEN}`);
        const flip = !!hub?.querySelector("[data-flip]");
        // Real results waiting on the replay's show, past the episode it replays: the reveal step says they stay sealed.
        const waiting = replay ? home.shows.find((s) => s.seasonId === replay.seasonId)?.results?.reveal?.episode : null;
        const sealed = replay && waiting && waiting !== replay.n ? { now: waiting, replays: replay.n } : null;
        const steps = onHome(tourSteps({ solo, reminders, show: practice?.name ?? null, replay: !!replay, sealed, moves, flip, channels: hub?.getAttribute("data-hub") === "channels" }));
        setRun({ steps, reminders, practice, replay, demo: demoOf(home) });
        // Asked for (your picture's menu, Settings): heard, so the next Home doesn't play it again.
        clearTourAsk();
        if (linked) {
          const url = new URL(window.location.href);
          url.searchParams.delete("tour");
          window.history.replaceState(window.history.state, "", url);
        }
      },
      tries ? 1000 : 700
    );
    return () => clearTimeout(t);
  }, [want, ready, run, tries, phone, solo, linked, home, catalog]);
  const done = useCallback(
    (reached: number, how: Ending, at: number) => {
      const was = run;
      setRun(null);
      clearTourAsk();
      void seen(reached);
      // Skipped by a thumb a little high: Undo takes it up again at that step (the critique, 2026-11-01).
      if (how === "skip" && was)
        toast("Tour skipped. It’s in Help, under your picture, when you want it.", {
          undo: () => (at > 0 ? setTourVisit({ at, count: "", run: { ...was, again: true } }) : askTour()),
        });
      // Turn on says its own (remind.tsx turnOn: on, or why not).
      else if (how !== "on") toast("The tour’s in Help, under your picture, when you want it again.");
    },
    [seen, run]
  );
  const left = useCallback((reached: number) => void seen(reached), [seen]);
  if (!run || !home) return null;
  return createPortal(<Running run={run} home={home} couch={couch} onDone={done} onLeft={left} />, document.body);
}

function Running({
  run,
  home,
  couch,
  onDone,
  onLeft,
}: {
  run: Run;
  home: Home;
  couch: Couch | null;
  onDone: (reached: number, how: Ending, at: number) => void;
  onLeft: (reached: number) => void;
}) {
  const { steps, reminders, practice, replay, demo, from, again } = run;
  const me = useMe();
  const reduce = useReducedMotion();
  const { nums, of } = useMemo(() => numbered(steps), [steps]);
  const [i, setI] = useState(from ?? 0);
  const [card, setCard] = useState(false);
  const [lit, setLit] = useState(false);
  const [hasHole, setHasHole] = useState(false);
  const [shown, setShown] = useState(from != null);
  const [away, setAway] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [revealing, setRevealing] = useState<TourRevealPlay | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const lower = useRef<HTMLDivElement>(null);
  const holeRect = useRef<SVGRectElement>(null);
  const ringRect = useRef<SVGRectElement>(null);
  const pulseRect = useRef<SVGRectElement>(null);
  const hole = useRef<Rect | null>(null);
  const token = useRef(0);
  const moving = useRef(false);
  const leaving = useRef(false);
  const stepped = useRef(false);
  /** Back from a practice run, its tick showing: no tap moves on (the next step's coming) or tries it again. */
  const ticking = useRef(false);
  /** Gone to a step's own page (your moves): leaving Home isn't a skip, the tour's waiting (store.ts). */
  const visiting = useRef(false);
  const at = useRef(from ?? 0);
  /** Home's foot while the tour's up (room to scroll its last rows clear of the lower third), and what it was. */
  const room = useRef<{ el: HTMLElement; was: string } | null>(null);
  const giveRoomBack = () => {
    if (room.current) room.current.el.style.paddingBottom = room.current.was;
    room.current = null;
  };
  const step = steps[i];
  const last = i === steps.length - 1;
  // Down Home's beats: a dot each under the number they share.
  const beats = step.part ? steps.filter((s) => s.part === step.part) : [];

  const draw = useCallback((r: Rect | null) => {
    for (const el of [holeRect.current, ringRect.current, pulseRect.current]) {
      el?.setAttribute("x", String(r?.x ?? 0));
      el?.setAttribute("y", String(r?.y ?? 0));
      el?.setAttribute("width", String(r?.w ?? 0));
      el?.setAttribute("height", String(r?.h ?? 0));
    }
    // The pulse breathes the same ~10 px out of the ring whatever its size.
    if (r && pulseRect.current) {
      pulseRect.current.style.setProperty("--sx", String((r.w + 20) / Math.max(1, r.w)));
      pulseRect.current.style.setProperty("--sy", String((r.h + 20) / Math.max(1, r.h)));
    }
  }, []);

  /** To step k: off with the light, the page there, on with it; or a glide when it's on this screen already. */
  const move = useCallback(
    async (k: number, first: boolean) => {
      const t = ++token.current;
      const alive = () => t === token.current && !leaving.current;
      const pause = (ms: number) => wait(reduce ? 0 : ms);
      moving.current = true;
      const box = root.current?.getBoundingClientRect();
      if (!box) return;
      // The guide holds still on today while it's the step (it rolls through the week on its own), and goes on rolling after.
      holdGuide(steps[k].id === "guide" || steps[k].id === "week", reduce);
      const els = findTargets(steps[k]);
      if (!els.length) {
        // Nothing of it on this Home: the page stays put and the screen dims around the lower third.
        setLit(false);
        await pause(first ? FIRST_BEAT : LIGHT_OFF);
        if (!alive()) return;
        hole.current = null;
        setHasHole(false);
        draw(null);
        setLit(true);
        moving.current = false;
        return;
      }
      const freeY = (lower.current?.getBoundingClientRect().top ?? window.innerHeight) - 10;
      const y = scrollPlan(unionOf(els), freeY, playOf(steps[k])?.getBoundingClientRect());
      const shelf = els.length === 1 ? shelfOf(els[0]) : null;
      const left = shelf ? shelfPlan(els[0], shelf) : null;
      const dy = Math.abs(y - window.scrollY);
      const dx = shelf && left != null ? Math.abs(left - shelf.scrollLeft) : 0;
      if (!first && hole.current && dy < 3 && dx < 3) {
        const from = hole.current;
        const to = holeOf(unionOf(els), box);
        setHasHole(true);
        setLit(true);
        await tween(reduce ? 0 : GLIDE, (p) => alive() && draw(lerp(from, to, p)));
        if (!alive()) return;
        hole.current = to;
        moving.current = false;
        return;
      }
      setLit(false);
      await pause(first ? FIRST_BEAT : LIGHT_OFF);
      if (!alive()) return;
      if (shelf && left != null && dx >= 3) shelf.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
      const y0 = window.scrollY;
      await tween(reduce ? 0 : scrollMs(dy), (p) => alive() && window.scrollTo(0, y0 + (y - y0) * p), easeInOut);
      // A long shelf's smooth scroll outlasts any fixed wait on a phone: the light waits for it to stop (measured mid-scroll, the
      // target was still off screen and the hole came out empty: the user, 2026-11-01, "this step is impossible to complete"). One
      // cut short (a phone's own snapping) leaves it out of sight: then straight there.
      if (shelf && dx >= 3) {
        await settled(shelf, left!);
        if (across(els[0], shelf) < 0.6) shelf.scrollTo({ left: shelfPlan(els[0], shelf), behavior: "auto" });
      }
      if (!alive() || !root.current) return;
      const to = holeOf(unionOf(els), root.current.getBoundingClientRect());
      hole.current = to;
      setHasHole(true);
      draw(to);
      await pause(LIGHT_ON);
      if (!alive()) return;
      setLit(true);
      moving.current = false;
    },
    [steps, reduce, draw]
  );

  const next = useCallback(() => {
    if (leaving.current || at.current >= steps.length - 1) return;
    // Past the guide, the demo's shows go from Home again; past the reveal, its results waiting.
    if (steps[at.current].id === "guide") setPracticeShows([]);
    if (steps[at.current].id === "reveal") setPracticeReveal(null);
    const k = at.current + 1;
    at.current = k;
    setI(k);
    // The reveal: Home as it is with results waiting on the show the replay plays (the user, 2026-11-01), Up next's Reveal drawn
    // before the light looks for it.
    if (steps[k].id === "reveal" && replay) {
      setPracticeReveal({ seasonId: replay.seasonId, episode: replay.n });
      requestAnimationFrame(() => requestAnimationFrame(() => void move(k, false)));
    } else void move(k, false);
  }, [move, steps, replay]);

  /** The step's tick (its count turns green: a state, not a movement, so under reduced motion too), then the next one, once what
   *  the step left landing on Home has (`after`: the practice's shows, a listing read away; 4 s at most). No tap moves on or tries
   *  it again meanwhile. */
  const tick = useCallback(
    (after?: Promise<unknown>) => {
      ticking.current = true;
      setTicked(true);
      void Promise.all([wait(TICK), after && Promise.race([after, wait(4000)])]).then(() => {
        ticking.current = false;
        setTicked(false);
        next();
      });
    },
    [next]
  );

  const finish = (how: Ending) => {
    if (leaving.current) return;
    leaving.current = true;
    token.current++;
    setPracticeShows([]);
    setPracticeReveal(null);
    holdGuide(false, reduce);
    setLit(false);
    setShown(false);
    setCard(false);
    // Back to the top of Home as the tour goes, briskly, its (now clear) layer still taking taps so nothing's tapped on a moving
    // page; then Home's foot as it was, and Home back.
    const y0 = window.scrollY;
    // (And the row it slid along, to Add, to its start.)
    document.querySelector("[data-your-shows]")?.scrollTo({ left: 0, behavior: reduce ? "auto" : "smooth" });
    void Promise.all([tween(reduce ? 0 : Math.min(900, scrollMs(y0)), (p) => window.scrollTo(0, y0 * (1 - p)), easeInOut), wait(reduce ? 0 : 340)]).then(() => {
      giveRoomBack();
      // The step it got to as the count said it (down Home's beats are one).
      onDone(nums[at.current], how, at.current);
    });
  };

  /** Off the welcome card and onto Home. */
  const around = () => {
    if (at.current !== 0 || leaving.current) return;
    setCard(false);
    at.current = 1;
    setI(1);
    setShown(true);
    void move(1, true);
  };

  // What Add a show's practice added, yours (the user, 2026-11-01: "make sure the practice shows we add show up in the guide") and
  // the demo's, read from their listings: on Home for a moment, in Your shows and the guide, for the steps that show where shows
  // you add go (practice-shows.ts).
  const demoed = useRef<number[]>([]);
  const addedOwn = useRef(false);
  const showDemo = useCallback(async () => {
    const own = addedOwn.current && practice?.tvmazeId != null ? practice.tvmazeId : null;
    const ids = [...(own != null ? [own] : []), ...demoed.current.filter((id) => id !== own)];
    demoed.current = [];
    addedOwn.current = false;
    if (!ids.length) return;
    const shows = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await fetch(`/api/listings/${id}`);
          return r.ok ? practiceShow(id, await r.json(), Date.now(), id === own) : null;
        } catch {
          return null;
        }
      })
    );
    if (!leaving.current) setPracticeShows(shows.filter((s) => s !== null));
  }, [practice]);
  // Back from a practice run: the step ticks, then the next one, once the practice's shows are on Home (in the shelf, they can
  // push the next step's show along it: the user, 2026-11-01, "this step is impossible to complete").
  const back = useCallback(() => {
    if (!stepped.current) return;
    stepped.current = false;
    const landing = showDemo();
    setRevealing(null);
    setAway(false);
    if (leaving.current) return;
    document.querySelector(".nd")?.setAttribute("inert", "");
    tick(landing);
  }, [tick, showDemo]);

  /** What to tap, shaken: the step's own real thing (Tap it, a tap off it), never done for them (the user, 2026-11-01). The ring
   *  blinks too; under reduced motion that's all (a blink, not a movement). */
  const nudge = () => {
    if (stepped.current || ticking.current || moving.current) return;
    const tap = step.tap;
    const lit = findTargets(step);
    if (!reduce)
      for (const el of tap ? lit.map((t) => t.querySelector<HTMLElement>(tap) ?? t) : lit)
        el.animate([{ transform: "none" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-4px)" }, { transform: "none" }], { duration: 450, easing: "ease-in-out" });
    ringRect.current?.animate([{ opacity: 0.9 }, { opacity: 0.15 }, { opacity: 0.9 }, { opacity: 0.15 }, { opacity: 0.9 }], { duration: 600 });
  };

  /** Your moves, for real: the top line's own link, the tour waiting for Home with a Back to the tour pill on that page (back.tsx). */
  const visit = () => {
    const link = document.querySelector<HTMLAnchorElement>(`[data-hub] a[data-status]${SEEN}`);
    if (!link) return next();
    visiting.current = true;
    setTourVisit({ at: at.current, count: `${nums[at.current]}/${of}`, run: { ...run, again: false } });
    press(link);
  };

  /** Flip a show, for real: its corner turns it over to your games; a moment to see them, back over, ticked, and on. */
  const flip = () => {
    const card = findTargets(steps[at.current])[0];
    const corner = card?.querySelector<HTMLElement>("[data-flip]");
    if (!card || !corner) return next();
    ticking.current = true;
    press(corner);
    setTimeout(() => {
      if (leaving.current) return;
      press(card.querySelector<HTMLElement>("[data-unflip]"));
      tick();
    }, FLIPPED);
  };

  // A step's real thing: your moves' page, a show flipped, or a practice run (the tour steps aside, Home in reach again, and the
  // real sheet opens; its close brings the tour back).
  const act = () => {
    const a = steps[at.current].act;
    if (!a || leaving.current || moving.current || stepped.current || ticking.current) return;
    if (a.kind === "moves") return visit();
    if (a.kind === "flip") return flip();
    stepped.current = true;
    setAway(true);
    document.querySelector(".nd")?.removeAttribute("inert");
    if (a.kind === "add")
      openWatching({
        kind: "add",
        practice: {
          name: practice?.name ?? null,
          seasonId: practice?.seasonId ?? null,
          demo,
          onDemo: (ids) => (demoed.current = ids),
          onAdded: () => (addedOwn.current = true),
          onClose: back,
        },
      });
    else if (a.kind === "start")
      openStartGame({ couchId: couch?.id ?? null, practice: { seasonId: practice?.seasonId ?? null, label: practice?.label ?? null, artUrl: practice?.artUrl ?? null, onClose: back } });
    else setRevealing(replay ? { seasonId: replay.seasonId, couchId: null, n: replay.n, name: replay.name, season: replay.season } : { made: MADE_UP_REVEAL, ...MADE_UP_SHOW });
  };

  // On it comes: the welcome card first.
  useEffect(() => {
    if (from != null) return;
    const raf = requestAnimationFrame(() => setCard(true));
    return () => cancelAnimationFrame(raf);
  }, [from]);
  // Back from a step's own page (your moves): that step again, ticked, then on; after Undo on a skip, the step itself.
  const resumed = useRef(false);
  useEffect(() => {
    if (from == null || resumed.current) return;
    resumed.current = true;
    void move(from, true).then(again ? undefined : () => tick());
  }, [from, again, move, tick]);

  // The guide step: the reel goes to the nights of the shows the practice added, yours first, then the demo's, a while on each, so
  // they're seen (the user, 2026-11-01: "make sure the practice shows we add show up in the guide"); it's held still all the step.
  const nights = useRef(-1);
  /** When a finger last moved the guide's week (the swipe below; performance.now's clock, an event's timeStamp's): the tour's own
   *  glide gives way to it. */
  const reelHand = useRef(0);
  useEffect(() => {
    if (steps[i].id !== "guide" || !lit || nights.current === i) return;
    nights.current = i;
    const reel = document.querySelector<HTMLElement>("[data-guide-reel]");
    if (!reel) return;
    const since = performance.now();
    const own = practice?.tvmazeId != null ? `tour-${practice.tvmazeId}:` : null;
    const days: HTMLElement[] = [];
    for (const card of reel.querySelectorAll<HTMLElement>('[data-guide-card^="tour-"]')) {
      const day = card.closest<HTMLElement>("[data-guide-day]");
      if (!day || days.includes(day)) continue;
      if (own && card.dataset.guideCard?.startsWith(own)) days.unshift(day);
      else days.push(day);
    }
    const timers = days.map((day, n) =>
      window.setTimeout(() => {
        if (reelHand.current > since) return;
        const left = reel.scrollLeft + day.getBoundingClientRect().left - reel.getBoundingClientRect().left - 8;
        reel.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
      }, 500 + n * 2600)
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [i, lit, steps, practice, reduce]);

  // Home underneath: out of reach (inert) and still (no scrolling it by hand) while the tour's up, with room at its foot so
  // its last rows (Start a game, a solo player's Start a couch) can scroll up clear of the lower third.
  useEffect(() => {
    const col = document.querySelector<HTMLElement>(".nd");
    col?.setAttribute("inert", "");
    const hub = document.querySelector<HTMLElement>("[data-hub]");
    if (hub) {
      room.current = { el: hub, was: hub.style.paddingBottom };
      hub.style.paddingBottom = "340px";
    }
    const el = root.current;
    const still = (e: Event) => e.preventDefault();
    el?.addEventListener("wheel", still, { passive: false });
    el?.addEventListener("touchmove", still, { passive: false });
    return () => {
      col?.removeAttribute("inert");
      setPracticeShows([]);
      setPracticeReveal(null);
      holdGuide(false, true);
      // Leaving gives it back once it's scrolled to the top (finish); otherwise now.
      if (!leaving.current) giveRoomBack();
      el?.removeEventListener("wheel", still);
      el?.removeEventListener("touchmove", still);
    };
  }, []);

  // Leaving Home mid-tour (the phone's back, a notification opened) counts as a skip: it was seen this far; not a step's own page
  // (your moves: the tour's waiting). A tick later, so a remount straight after (React's own, in development) doesn't count.
  useEffect(
    () => () => {
      if (leaving.current || visiting.current) return;
      const reached = nums[at.current];
      setTimeout(() => {
        if (!document.querySelector('[role="dialog"][data-tour]')) onLeft(reached);
      }, 0);
    },
    [onLeft, nums]
  );

  // If Home's layout changes under a lit step (a read coming back, shows added to a shelf, all of TV in the guide), the spotlight
  // follows its target. One pushed along its shelf out of sight, or what's to tap in it pushed under the lower third, is brought
  // back (a few times a step at most; not during its tick, the next step's on its way): the step must never light nothing.
  const brought = useRef({ k: -1, n: 0 });
  useEffect(() => {
    let raf = 0;
    const redo = () => {
      if (moving.current || leaving.current || stepped.current || !hole.current || !root.current) return;
      const k = at.current;
      const els = findTargets(steps[k]);
      if (!els.length) return;
      const shelf = els.length === 1 ? shelfOf(els[0]) : null;
      const play = playOf(steps[k])?.getBoundingClientRect();
      const freeY = (lower.current?.getBoundingClientRect().top ?? window.innerHeight) - 10;
      const lost = (shelf && across(els[0], shelf) < 0.6) || (play && (play.bottom > freeY || play.top < 0));
      if (brought.current.k !== k) brought.current = { k, n: 0 };
      if (lost && !ticking.current && brought.current.n < 3) {
        brought.current.n++;
        void move(k, false);
        return;
      }
      hole.current = holeOf(unionOf(els), root.current.getBoundingClientRect());
      draw(hole.current);
    };
    const soon = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(redo);
    };
    const ro = new ResizeObserver(soon);
    const hub = document.querySelector("[data-hub]");
    if (hub) ro.observe(hub);
    const mo = new MutationObserver(soon);
    if (hub) mo.observe(hub, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    // And when anything scrolls under it (a shelf still easing sideways, the guide's week): the light stays on its target.
    document.addEventListener("scroll", redo, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", soon);
      document.removeEventListener("scroll", redo, { capture: true });
    };
  }, [steps, draw, move]);

  // A step lighting the guide: a swipe across its week scrolls it, as on Home itself (the user, 2026-11-01: "allow me to scroll in
  // the tv guide"). Home stays inert under the tour, so the tour moves the reel with the finger; a swipe isn't a tap.
  useEffect(() => {
    if (steps[i].id !== "guide" && steps[i].id !== "week") return;
    const el = root.current;
    const reel = document.querySelector<HTMLElement>("[data-guide-reel]");
    if (!el || !reel) return;
    let drag: { x: number; y: number; left: number; on: boolean } | null = null;
    const over = (x: number, y: number) => {
      const r = reel.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    const down = (e: PointerEvent) => {
      if (!stepped.current && over(e.clientX, e.clientY)) drag = { x: e.clientX, y: e.clientY, left: reel.scrollLeft, on: false };
    };
    const along = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) drag.on = true;
      if (!drag.on) return;
      reelHand.current = performance.now();
      reel.scrollLeft = drag.left - dx;
    };
    const up = () => {
      if (drag?.on) reelHand.current = performance.now();
      drag = null;
    };
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !over(e.clientX, e.clientY)) return;
      reelHand.current = performance.now();
      reel.scrollLeft += e.deltaX;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", along);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", along);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [i, steps]);

  // Keys: Escape skips; the right arrow goes on; Enter and Space on the tour itself do what its plate does (Tap it, or Next); the
  // keys that would scroll Home don't. Not while a practice run's up: it has its own.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stepped.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        finish("skip");
      } else if (e.key === "ArrowRight" || ((e.key === "Enter" || e.key === " ") && e.target === root.current)) {
        e.preventDefault();
        if (at.current === 0) around();
        else if (e.key !== "ArrowRight" && step.act) act();
        else if (!last && !ticking.current) next();
      } else if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"].includes(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Focus on the tour itself, once: Tab reaches its buttons, and no button wears a ring it wasn't tabbed to.
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, []);

  /** A tap on what's lit taps its real thing: on a step with one, that (`act`); on one with things of its own to tap (`play`, the
   *  guide's filters), the one under the finger, through the tour. Off what's lit: on a step with something to do, a shake of what
   *  to tap (a stray tap mustn't skip it); else on to the next. */
  const onTap = (e: MouseEvent) => {
    if (at.current === 0 || stepped.current || (e.target as HTMLElement).closest("button, a")) return;
    // The end of a swipe across the guide's week, not a tap.
    if (e.timeStamp - reelHand.current < 450) return;
    const h = hole.current;
    const box = root.current?.getBoundingClientRect();
    const onLit = !!h && !!box && hasHole && e.clientX - box.left >= h.x && e.clientX - box.left <= h.x + h.w && e.clientY - box.top >= h.y && e.clientY - box.top <= h.y + h.h;
    if (onLit && step.act) return act();
    if (onLit && step.play) return playThrough(e);
    if (step.act) return nudge();
    if (!last && !ticking.current) next();
  };

  /** A tap through the tour onto the real thing under the finger, when it's one the step lets you play with. */
  const playThrough = (e: MouseEvent) => {
    const tour = root.current;
    const col = document.querySelector(".nd");
    if (!tour || !step.play) return;
    // Under the tour, Home's inert and the tour takes every tap: both let go for a moment to find what's there.
    col?.removeAttribute("inert");
    tour.style.pointerEvents = "none";
    const under = document.elementFromPoint(e.clientX, e.clientY);
    tour.style.pointerEvents = "";
    col?.setAttribute("inert", "");
    if (under?.closest(step.play)) press(under.closest<HTMLElement>("button, a"));
  };

  const asks = last && reminders === "off";
  // A step with a real thing to tap: the plate's Tap it shakes it.
  const tries = step.act && !last ? step.act : null;
  return (
    <div
      ref={root}
      data-tour={step.id}
      data-tour-lit={lit && hasHole ? "on" : lit ? "dim" : "off"}
      data-tour-away={away || undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={i === 0 ? "nd-tour-welcome" : "nd-tour-title"}
      aria-describedby={i === 0 ? undefined : "nd-tour-line"}
      tabIndex={-1}
      onClick={onTap}
      className={`nd-fixed-x fixed inset-y-0 z-[85] cursor-pointer touch-none select-none outline-none ${away ? "invisible" : ""}`}
    >
      <Welcome home={home} couch={couch} count={`1/${of}`} shown={card} onGo={around} onSkip={() => finish("skip")} />

      <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        <defs>
          <mask id="nd-tour-mask">
            <rect width="100%" height="100%" fill="#fff" />
            <rect ref={holeRect} rx={4} fill="#000" />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          mask="url(#nd-tour-mask)"
          style={{ fill: "var(--scrim)" }}
          className={`transition-opacity duration-300 motion-reduce:transition-none ${shown && lit ? "opacity-100" : "opacity-0"}`}
        />
        <rect
          ref={ringRect}
          rx={4}
          fill="none"
          strokeWidth={2}
          style={{ stroke: "var(--foreground)" }}
          className={`transition-opacity duration-300 motion-reduce:transition-none ${shown && lit && hasHole ? "opacity-90" : "opacity-0"}`}
        />
        <rect
          ref={pulseRect}
          rx={4}
          fill="none"
          strokeWidth={2}
          style={{ stroke: "var(--foreground)", transformBox: "fill-box", transformOrigin: "center" } as CSSProperties}
          className={`motion-reduce:hidden ${shown && lit && hasHole && step.act && !ticked ? "nd-tour-pulse" : "opacity-0"}`}
        />
      </svg>

      {/* Skip tour where the welcome card has it, top right, far from the thumb's Next (a tap a little high ended the tour: the
          critique, 2026-11-01); not on the last step, which ends it anyway. */}
      {i > 0 && !last && (
        <button
          type="button"
          data-tour-skip
          onClick={() => finish("skip")}
          className={`absolute right-[10px] top-[calc(5px+env(safe-area-inset-top,0px))] grid h-11 cursor-default place-items-center px-1.5 transition-opacity duration-300 ${shown ? "opacity-100 delay-300" : "pointer-events-none opacity-0"}`}
        >
          <span className={PILL}>Skip tour</span>
        </button>
      )}

      <div ref={lower} data-tour-lower className="absolute inset-x-4 bottom-[calc(14px+env(safe-area-inset-bottom,0px))] grid cursor-default gap-2">
        {/* The row above the plate keeps its height on every step, so the plate (and the thumb's spot) never moves. */}
        <div className={`-mb-2 flex h-11 items-center transition-opacity duration-300 ${shown ? "opacity-100 delay-300" : "opacity-0"}`}>
          {tries && (
            // Moving on without doing it: up here, away from where a thumb taps Next from habit.
            <button type="button" data-tour-next data-tour-skip-step onClick={() => !ticking.current && next()} className="-ml-1.5 grid h-11 place-items-center px-1.5">
              <span className={PILL}>{tries.skip}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          data-tour-next={tries ? undefined : true}
          data-tour-act={tries?.kind}
          disabled={last}
          onClick={() => (tries ? nudge() : !last && !ticking.current && next())}
          className={`flex min-h-[68px] w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate transition-[opacity,transform] duration-500 ease-[cubic-bezier(.16,1,.3,1)] disabled:cursor-default ${
            shown ? "translate-y-0 opacity-100" : "translate-y-[18px] opacity-0"
          }`}
        >
          <span
            data-tour-count={ticked ? "done" : `${nums[i]}/${of}`}
            className={`tag-cut type-num grid place-items-center pl-[11px] pr-5 text-num-row [--tag-slant:12px] transition-colors duration-200 ${ticked ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}
          >
            {ticked ? (
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-label="Done">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            ) : (
              <span className="flex flex-col items-center gap-[5px]">
                {`${nums[i]}/${of}`}
                {beats.length > 1 && (
                  <span data-tour-beats className="flex gap-[3px]" aria-hidden>
                    {beats.map((b) => (
                      <i key={b.id} className={`size-[5px] rounded-full bg-current ${b === step ? "" : "opacity-35"}`} />
                    ))}
                  </span>
                )}
              </span>
            )}
          </span>
          <span key={i} className={`flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pl-1 pr-2 ${shown ? "nd-tour-rise" : "opacity-0"}`}>
            <b id="nd-tour-title" className="type-caption text-[22px] [text-wrap:balance]">
              {step.title}
            </b>
            <span id="nd-tour-line" className="text-detail leading-snug text-plate-muted [text-wrap:pretty]">
              {step.line}
            </span>
          </span>
          {!last && (
            <span className="flex items-center gap-0.5 border-l border-plate-muted/25 pl-3 pr-3 text-row font-bold">
              {tries ? tries.label : "Next"}
              <NextArrow up={!!tries} />
            </span>
          )}
        </button>

        {/* The wrap: reminders first, as the app's own ask has them (remind.tsx RemindSheet: Turn on solid, the rest quiet); on an
            iPhone outside the installed app, its Add to Home Screen pictures. Explore marks nothing asked, so the ask after a first
            save still comes (the critique, 2026-11-01). */}
        {last && (
          <div className="grid gap-1">
            {reminders === "install" && (
              <div data-tour-install className="mb-1 rounded-[4px] bg-card p-2 text-foreground shadow-plate">
                {/* eslint-disable-next-line @next/next/no-img-element -- a static picture from public/, at its own size */}
                <img
                  src={ADD_TO_HOME_ART}
                  alt="1: in Safari, tap Share, the square with an arrow pointing up. 2: tap Add to Home Screen. 3: open Game Your Show from your Home Screen."
                  className="block aspect-[372/120] w-full rounded-[3px]"
                />
                <ol className="mt-2 grid grid-cols-3 gap-2" aria-hidden>
                  {["Tap Share", "Add to Home Screen", "Open it from there"].map((s, n) => (
                    <li key={s} className="flex items-start gap-1.5 text-detail font-bold leading-tight">
                      <i className="grid size-5 flex-none place-items-center rounded-full bg-foreground text-badge not-italic text-background">{n + 1}</i>
                      {s}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {asks ? (
              <Btn
                tone="ink"
                wide
                data-tour-on
                onClick={() => {
                  markAsked(me.id, "off");
                  // In the tap itself: the phone's permission prompt needs one.
                  void turnOn(() => {});
                  finish("on");
                }}
              >
                Turn on reminders
              </Btn>
            ) : reminders === "install" ? (
              <Btn
                tone="ink"
                wide
                data-tour-got
                onClick={() => {
                  // The pictures were shown, as the reminder sheet shows them: it asks again once the app's on the Home Screen.
                  markAsked(me.id, "install");
                  finish("done");
                }}
              >
                Got it
              </Btn>
            ) : null}
            {asks ? (
              <button type="button" data-tour-explore onClick={() => finish("done")} className="mx-auto grid h-11 place-items-center px-1.5">
                <span className={PILL}>Not now · Explore</span>
              </button>
            ) : reminders === "install" ? null : (
              <Btn tone="ink" wide data-tour-explore onClick={() => finish("done")}>
                Explore
              </Btn>
            )}
          </div>
        )}
      </div>

      {revealing && (
        <TourReveal
          key={"made" in revealing ? "made" : "replay"}
          play={revealing}
          onFail={() => setRevealing({ made: MADE_UP_REVEAL, ...MADE_UP_SHOW })}
          onClose={back}
        />
      )}

      <p className="sr-only" aria-live="polite">
        {i === 0 ? "" : `Step ${nums[i]} of ${of}. ${step.title}. ${step.line}`}
      </p>
    </div>
  );
}
