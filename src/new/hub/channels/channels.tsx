"use client";

// Channels, the hub (docs/PLAN-hub.md; its rules: docs/design-round/hub-channels.md): one thing I watch fills the phone, and the row of
// posters under it changes the channel, by a tap; a swipe across the page goes to the one beside it. The page is always the same five lines, and what's true of
// the show fills them: its name, what it says, where everyone is on it, one thing to do, the newest thing anyone did; then the row. What
// they say is lib/hub/channels.ts's; this draws it. With nothing at all to put up, it's the first page (first-page.tsx).
//
// A swipe across the page and a tap on a poster make one journey (turn.ts), with nothing drawn on the way: the channel either
// side is drawn already, words and all. What's drawn is kept as it was unless what it says did (memo), and the page under the row isn't touched at all.
//
// It paints from the home read alone (kept on the phone: kept-reads.tsx). The couch's read brings who's in something now and my place in a
// game into room already held for them (`Held`), so nothing moves when it lands.
import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Check, ChevronDown, ChevronRight, Mail, MessageCircle } from "lucide-react";
import { START_EARLY_MS } from "@/lib/game/watch-along";
import { EpIn, epIn, eps, fullOf, hubOf, isShow, lineOf, nameOf, nightOf, nowOf, awardNight, rejoinAct, steady, stopsOf, type Act, type Chan, type Channel, type Hub, type Note, type Person, type Watch } from "@/lib/hub/channels";
import type { Match, Sports } from "@/lib/hub/sports";
import { cutAt, when } from "@/lib/hub/words";
import type { Couch, CouchHub, Home, WatchPlan } from "../../data";
import { plansApi, useEpisodeNotes, useSetPlans, useSetWatching, useStepMark } from "../../data";
import { openCouchSheet } from "../../couch/couch-sheets";
import { useJustMe } from "../../just-me";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { loadingHome, useMe } from "../../session";
import { useOpenTogether } from "../../show/watch-open";
import { useGoing } from "../../show/watch-return";
import { useOpenSportLive } from "../../sports/live-open";
import { useBack, useRejoin } from "../../sports/rejoin";
import { KEPT_PLACE } from "@/lib/rejoin";
import { startTuneIn } from "../../tune-in";
import { useNow, Wordmark } from "../../ui/bars";
import { BusyBits, failWords, useAction } from "../../ui/busy";
import { NOBODY } from "../../ui/just-me";
import { toast } from "../../ui/toast";
import { hourOf } from "../../clock";
import { NotesBell } from "../notes";
import "./channels.css";
import { EASE, Face, Faces, Fit, OnScreen, sized, SinceProvider, Steps, useOnScreen, useSince } from "./parts";
import { NightSheet, useNight, type Night } from "./night";
import { Envelope, LeaveSheet, ReadSheet, type Leaving } from "./notes";
import { Row } from "./row";
import { Enter, hrefOf } from "./enter";
import { FirstPage } from "./first-page";
import { LeagueLines } from "./league-line";
import { oneSportGame, useOneGame, type One } from "./one-game";
import { ShelfSheet, WhoSheet } from "./sheets";
import { OnBand, useLobbyDoor, useOnNow, type On } from "../../sports/lobbies";
import { useSports } from "./sports";
import { inTwo } from "./shares";
import { Door, isShort, Lights, Pictures, useNamesAhead } from "./stage";
import { epTitle } from "@/lib/game/show-words";
import { AskPill, LockedFace, placeOf, SmallGif, useAsking, type Asking } from "./talk";
import { SportSays } from "./team";
import { BandLinks, SportPoster } from "./team-picture";
import { useTurn } from "./turn";
import { Under } from "./under";

/** Where I was in the row, while the app's open: back from a show lands on the channel I left by, its posters where they were. Gone after
 *  twenty minutes away: opened afresh, it opens on what can't wait. */
let left: { id: string | null; order: string[] | null } = { id: null, order: null };
const AFRESH_MS = 20 * 60_000;

/** How long the page waits for my sport where neither the phone nor the home read had it, before it goes up without: it can hold what it opens on. */
const SPORT_MS = 1500;

/** What it's all of, worked out apart from the page that shows it: another channel draws that page again, and none of this. */
export function Channels({ home, couch, hub }: { home: Home; couch: Couch | null; hub: CouchHub | undefined }) {
  const now = useNow(false);
  const { sports, ready, sure } = useSports(home, couch, now);
  const h = useMemo(() => hubOf(home, couch, hub, now, sports), [home, couch, hub, now, sports]);
  const band = useBand(sports, hub, now, home.user.id);
  const [up, setUp] = useState(ready);
  if (ready && !up) setUp(true);
  useEffect(() => {
    if (up) return;
    const t = setTimeout(() => setUp(true), SPORT_MS);
    return () => clearTimeout(t);
  }, [up]);
  // Nothing to put on: nobody here has said what they watch, or it's all out of season or over. (Known once their sport's reads are in, and not before: a slow
  // line isn't nothing on.) Somebody here for one game has that, whatever its league is doing (with a move due on it the league's in the row, with no games of its own).
  const one = useMemo(() => oneSportGame(home), [home]);
  if (ready && one && h.row.every((c) => c.kind === "league" && c.league === one.league && !c.games.length)) return <OneGame one={one} h={h} home={home} hub={hub} />;
  if (ready && !h.row.length) return <FirstPage h={h} home={home} couch={couch} hub={hub} />;
  // (Made only once it goes up, so the first channel it draws is the one it opens on.)
  return up ? <Page h={h} home={home} couch={couch} hub={hub} sure={sure} waiting={!ready} band={band} /> : <ChannelsLoading />;
}

/** That game, as the page it is in season; where it can't be made one, a line of the first page's. */
function OneGame({ one, h, home, hub }: { one: One; h: Hub; home: Home; hub: CouchHub | undefined }) {
  const { c, none } = useOneGame(one, home, h);
  const its = useMemo(() => (c ? { ...h, row: [c] } : h), [h, c]);
  // (No game to be found behind it: what there'd be for anybody else.)
  if (none) return h.row.length ? <Page h={h} home={home} couch={null} hub={hub} sure waiting={false} /> : <FirstPage h={h} home={home} couch={null} hub={hub} />;
  return c ? <Page h={its} home={home} couch={null} hub={hub} sure waiting={false} /> : <ChannelsLoading />;
}

/** The game that's on with company in it (sports/lobbies.tsx, lib/sports/lobbies.ts bandOf): your couch's, your team's, else the fullest. `room`: its place is kept till that's known. */
type Band = { x: On | null; room: boolean; closed: boolean };
const NO_BAND: Band = { x: null, room: false, closed: false };
const NOBODY_IN: CouchHub["watching"] = [];
const NO_MATCHES: Match[] = [];
function useBand(sports: Sports | null, hub: CouchHub | undefined, now: number, me: string): Band {
  const mine = useMemo(() => new Set((sports?.teams ?? []).map((t) => `${t.league}|${t.id}`)), [sports]);
  const { band, closed } = useOnNow(sports?.matches ?? NO_MATCHES, now, hub?.watching ?? NOBODY_IN, mine, me);
  const { x, room } = band;
  return useMemo(() => ({ x, room, closed }), [x, room, closed]);
}

const Page = memo(function Page({ h, home, couch, hub, sure, waiting, band = NO_BAND }: { band?: Band; h: Hub; home: Home; couch: Couch | null; hub: CouchHub | undefined; /** Nothing's still to come that could move a channel. */ sure: boolean; /** My leagues are still on their way. */ waiting: boolean; }) {
  // Null: untouched, on what can't wait, wherever that is once the server has answered. Touched, it stays: so does the row's order. And on a first
  // visit, whose last few reads can still say otherwise, it stays as it went up.
  const [sel, setSel] = useState<{ id: string | null; dir: number; order: string[] | null }>(() => ({ id: left.id, order: left.order ?? (sure ? null : h.row.map((x) => x.id)), dir: 0 }));
  const row = useMemo(() => steady(h.row, sel.order), [h.row, sel.order]);
  const i = Math.max(0, row.findIndex((c) => c.id === sel.id));
  const c = row[i];
  const [opened] = useState(c?.id);
  // The row says which it is at once; the page itself, and what's beside it, are drawn as fast as the phone can.
  const later = useDeferredValue(c?.id);
  const shown = Math.max(0, row.findIndex((x) => x.id === later));
  const on = row[shown];
  const moved = sel.dir !== 0 || on?.id !== opened;
  // Drawn: the one on screen, either side of it, either side of the one a slide is on its way to, and the one it came from (a poster tapped further
  // along is a journey too).
  const [ahead, setAhead] = useState<string | null>(null);
  const [came, setCame] = useState<{ now?: string; from?: string }>({ now: later });
  if (came.now !== later) setCame({ now: later, from: came.now });
  const drawn = useMemo(() => {
    const k = row.findIndex((x) => x.id === ahead);
    return row.filter((x, n) => Math.abs(n - shown) <= 1 || (k >= 0 && Math.abs(n - k) <= 1) || x.id === came.from);
  }, [row, shown, ahead, came.from]);
  const rowRef = useRef(row);
  const into = useRef(c?.id);
  const intoChan = useRef(c);
  useEffect(() => {
    rowRef.current = row;
    into.current = c?.id;
    intoChan.current = c;
    left = { id: sel.id, order: sel.order };
  });
  /** The page stays where it is, whatever what's tapped changes: a score shown can make it no longer what can't wait. */
  const hold = useCallback(() => setSel((s) => (s.order ? s : { id: into.current ?? null, dir: 0, order: rowRef.current.map((x) => x.id) })), []);
  const go = useCallback((id: string) => {
    const order = rowRef.current.map((x) => x.id);
    setSel((s) => {
      const from = order.indexOf(s.id ?? order[0]);
      const to = order.indexOf(id);
      return to < 0 || from === to ? s : { id, dir: to > from ? 1 : -1, order };
    });
  }, []);
  useAfresh(() => setSel({ id: null, dir: 1, order: null }));
  const nav = useNav();
  const stage = useRef<HTMLElement>(null);
  const ids = useMemo(() => row.map((x) => x.id), [row]);
  const turned = useCallback((id: string) => (go(id), setAhead(null)), [go]);
  const turner = useTurn({ stage, ids, id: c?.id, onTurn: turned, onHeading: setAhead, still: lessMotion });
  useArrows(ids, into, go);
  useLean(turner.lean, ids.length > 1);
  /** Into the show: the app's own tune in, from this picture (tune-in.tsx); where it can't run, the plain way. */
  const enter = useCallback(() => {
    const at = intoChan.current;
    if (at && !isShow(at)) return nav.push(hrefOf(at));
    const id = into.current;
    const picture = stage.current?.querySelector<HTMLElement>('[data-picture="on"]');
    if (id && !(picture && startTuneIn(paths.show(id), picture))) nav.push(paths.show(id), { channel: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nav is made anew each time it's drawn, and always goes the same way
  }, []);
  useNamesAhead(row, stage);
  const [who, setWho] = useState<string | null>(null);
  const [shelf, setShelf] = useState(false);
  const onWhoClose = useCallback(() => setWho(null), []);
  const onShelf = useCallback(() => setShelf(true), []);
  const couchId = couch?.id ?? null;
  const { asking, sheet: askSheet } = useAsking(couchId);
  const [night, setNight] = useState<Night | null>(null);
  const onNightClose = useCallback(() => setNight(null), []);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const onLeft = useCallback(() => setLeaving(null), []);
  const [reading, setReading] = useState<Note | null>(null);
  const onRead = useCallback(() => setReading(null), []);
  const { seen, stepped, still, says } = useSeenIt();
  // A game that's on is whole on the first screen, so the picture's that much shorter; settled once my sport's here, so nothing moves under a thumb.
  const [short, setShort] = useState<boolean | null>(null);
  if (short === null && !waiting) setShort(band.room);
  // Games is a page of its own (docs/PLAN-play.md): what the couch is playing, and something new to play.
  // One function for good: the top is drawn once and this page is always Home, so where it moves from never changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onStart = useCallback(() => nav.push(paths.games), []);
  const here = useMemo(() => {
    const by = new Map<string, Person[]>();
    for (const x of h.here) if (x.w) by.set(x.w.id, [...(by.get(x.w.id) ?? []), x.p]);
    return by;
  }, [h.here]);

  if (!c || !on) return <ChannelsLoading />;
  return (
    <SinceProvider h={h}>
      <div data-channels={nameOf(on)}>
        {/* Swept sideways anywhere above the row, it's on to the next show. */}
        <section ref={stage} data-stage {...turner.on} aria-label={fullOf(on)} aria-roledescription={row.length > 1 ? "show, swipe or use the arrow keys for the next" : undefined} className={`dark relative isolate flex touch-pan-y touch-pinch-zoom flex-col text-white ${short && !band.closed ? "min-h-[max(600px,calc(100svh-130px))]" : "min-h-[max(600px,calc(100svh-46px))]"}`}>
          <Lights chans={drawn} />
          <Pictures chans={drawn} on={on.id} />
          <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,transparent_30%,rgba(6,8,12,.5)_52%,rgba(6,8,12,.7)_70%,rgba(6,8,12,.46)_100%)]" />
          <Top you={h.you} couch={couch} many={home.couches.length > 1} due={h.dueCount} said={!!hub?.chatUnread} yellow={!!on.act?.due} onStart={onStart} />
          {on.kind === "league" && on.games.length ? <BandLinks c={on} /> : <Enter c={on} enter={enter} className="absolute inset-x-0 top-[88px] h-[42%]" />}
          <h1 className="sr-only">{fullOf(on)}</h1>
          {/* Heard when the channel changes, never as Home opens. */}
          <p role="status" className="sr-only">
            {moved ? [fullOf(on), on.kind === "team" && on.match?.moment === "pre" && !on.match.tbd && hourOf(on.match.at), on.head, on.act?.title].filter(Boolean).join(". ") : ""}
          </p>
          {/* Each one's button at the top, under its name, and its words at the foot. All in one place, as tall as the stage has over the row: taller only where the two
              don't fit it (text at twice its size), so nothing's ever over the button. */}
          <div className="pointer-events-none relative grid flex-1 overflow-x-clip">
            {drawn.map((x) => (
              <div key={x.id} className="flex min-w-0 flex-col justify-between [grid-area:1/1]">
                <Door c={x} on={x.id === on.id} enter={enter} />
                <Panel c={x} on={x.id === on.id} opening={!moved && x.id === opened} h={h} says={says} stepped={stepped?.id === x.id ? stepped : null} still={still && x.id === on.id} open={setWho} hold={hold} seen={seen} couchId={couchId} leave={setLeaving} go={go} asking={asking} onNight={setNight} read={setReading} />
              </div>
            ))}
          </div>
          <Row row={row} here={here} finished={h.finished} i={i} heading={ahead} go={go} enter={enter} onShelf={onShelf} />
        </section>
        {/* The page under the picture: the light still falls on it. */}
        <div data-under className="relative">
          {band.room && <OnNowBand x={band.x} />}
          <LeagueLines lines={h.leagues} waiting={waiting} />
          <Under home={home} couch={couch} hub={hub} h={h} asking={asking} />
        </div>
      </div>
      <WhoSheet h={h} hub={hub} couch={couch} id={who} onClose={onWhoClose} asking={asking} leave={setLeaving} read={setReading} />
      <LeaveSheet x={leaving} couchId={couchId} onClose={onLeft} />
      <ReadSheet x={reading} now={h.now} onClose={onRead} />
      {askSheet}
      <NightSheet x={night} onClose={onNightClose} />
      <ShelfSheet watches={h.finished} now={h.now} open={shelf} onOpenChange={setShelf} />
    </SinceProvider>
  );
});

/** Under the posters whichever show you're on: a game that's on, and a tap asks who with. */
const OnNowBand = memo(function OnNowBand({ x }: { x: On | null }) {
  const { tap, sheet } = useLobbyDoor();
  return (
    <div className="px-4 pb-4">
      <OnBand x={x} onClick={tap} />
      {sheet}
    </div>
  );
});

/** What one channel says, standing on the row. Those beside the one on screen are drawn too, out of sight and out of reach, so a thumb finds them there. */
const Panel = memo(function Panel({ c, on, opening, h, says, stepped, still, open, hold, seen, couchId, leave, go, asking, onNight, read }: { c: Chan; on: boolean; /** The one the page opened on: whatever's new is still on its way to it. */ opening: boolean; h: Hub; says: RefObject<HTMLDivElement | null>; stepped: Stepped | null; still: boolean; open: (id: string) => void; hold: () => void; seen: (w: Watch, n: number) => void; couchId: string | null; leave: (x: Leaving) => void; go: (id: string) => void; asking: Asking; onNight: (x: Night) => void; read: (x: Note) => void }) {
  return (
    <OnScreen.Provider value={on}>
      <div data-part="words" data-of={c.id} {...(on ? { "data-channel": c.id } : { "data-beside": c.id, inert: true, "aria-hidden": true })} className={`relative will-change-[transform,opacity] ${on ? "[&_a]:pointer-events-auto [&_button]:pointer-events-auto" : ""}`}>
        <span aria-hidden className="ch-shade absolute inset-x-0 -top-14 bottom-0 -z-10 bg-[linear-gradient(180deg,transparent,rgba(6,8,12,.52)_34%)]" />
        <div className="px-4">
          {isShow(c) ? (
            <div ref={on ? says : undefined}>
              <Says c={c} />
              <Where h={h} c={c} open={open} stepped={stepped} />
            </div>
          ) : (
            <SportSays c={c} hold={hold} />
          )}
          <Do c={c} seen={seen} couchId={couchId} leave={leave} />
        </div>
        <Living h={h} c={c} go={go} asking={asking} opening={opening} onNight={onNight} read={read} couchId={couchId} />
        {/* The next one's own I've seen it comes up under the thumb: a second tap of a double one isn't for it. */}
        {still && <span data-still className="pointer-events-auto absolute inset-0 z-10" />}
      </div>
    </OnScreen.Provider>
  );
});

const lessMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The arrow keys, on a computer: the show before and the next, wherever the focus is but in something of its own. */
function useArrows(ids: string[], at: RefObject<string | undefined>, go: (id: string) => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!by || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable], [role=slider], [role=radiogroup], [role=dialog]") || document.querySelector("[role=dialog][data-open]")) return;
      const next = ids[ids.indexOf(at.current ?? "") + by];
      if (!next) return;
      e.preventDefault();
      go(next);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [ids, at, go]);
}

const LEANT = "gys.hub-lean";
/** Once a phone, a moment after the page has settled: the next show leans in and goes back, so somebody knows there's one that way. Never under
 *  anything that's open. (A check's browser is a phone that has seen it: scripts/dev-test/browser.js.) */
function useLean(lean: () => void, may: boolean) {
  useEffect(() => {
    if (!may || lessMotion() || !matchMedia("(pointer: coarse)").matches) return;
    try {
      if (localStorage.getItem(LEANT)) return;
    } catch {
      return;
    }
    const t = setTimeout(() => {
      if (document.visibilityState !== "visible" || window.scrollY > 40 || document.querySelector("[role=dialog][data-open]")) return;
      try {
        localStorage.setItem(LEANT, "1");
      } catch {
        // storage off: never twice in a visit, at least
      }
      lean();
    }, 1800);
    return () => clearTimeout(t);
  }, [lean, may]);
}

/** My mark, moved from here. `from`: where my face steps from. */
interface Stepped {
  id: string;
  from: number;
}
/**
 * I've seen it, on a show I only watch: my mark moves on the spot, my face along the line, and Undo takes it back. The words over the bar
 * settle to where they are now rather than jump there. `still`: for the moment a double tap takes, the page takes no other.
 */
function useSeenIt() {
  const mark = useStepMark();
  const [stepped, setStepped] = useState<Stepped | null>(null);
  const [still, setStill] = useState(false);
  const says = useRef<HTMLDivElement>(null);
  /** Where the words stood as it was tapped, and when: the page draws the change a moment after. */
  const top = useRef<{ y: number; at: number } | null>(null);
  const held = useRef(false);
  const seen = useCallback(
    (w: Watch, n: number) => {
      if (held.current) return;
      held.current = true;
      setStill(true);
      setTimeout(() => {
        held.current = false;
        setStill(false);
      }, 600);
      const stands = () => (top.current = says.current && { y: says.current.getBoundingClientRect().top, at: performance.now() });
      const wrong = (e: unknown) => {
        setStepped(null);
        toast.quiet(failWords(e));
      };
      stands();
      setStepped({ id: w.id, from: w.mine ?? 0 });
      setTimeout(() => setStepped(null), 1500);
      const { saved, back } = mark(w.id, n);
      toast(`You’ve seen ${epIn(w, n)}`, {
        undo: () => {
          stands();
          setStepped(null);
          void back().catch(wrong);
        },
      });
      void saved.catch(wrong);
    },
    [mark]
  );
  useLayoutEffect(() => {
    const [el, was] = [says.current, top.current];
    if (!el || !was) return;
    if (performance.now() - was.at > 500) return void (top.current = null);
    const by = was.y - el.getBoundingClientRect().top;
    if (!by) return;
    top.current = null;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 420, easing: EASE });
  });
  return { seen, stepped, still, says };
}

/** Put away for twenty minutes and opened again: afresh. */
function useAfresh(again: () => void) {
  const run = useRef(again);
  useEffect(() => {
    run.current = again;
  });
  useEffect(() => {
    let away: number | null = null;
    const look = () => {
      if (document.visibilityState === "hidden") away = Date.now();
      else if (away != null && Date.now() - away > AFRESH_MS) run.current();
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
}

// ---------- the top, over the picture ----------

const Top = memo(function Top({ you, couch, many, due, yellow, said, onStart }: { you: Person; couch: Couch | null; /** Somebody's said something since I last looked at the couch's Chat. */ said: boolean; /** They're on more than one, so its name opens the switcher; else the couch itself. */ many: boolean; due: number; /** The bar has the screen's yellow; else the count of what's due wears it, on every channel. */ yellow: boolean; onStart: () => void }) {
  const chat = !!couch && couch.members.length > 1;
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-[linear-gradient(180deg,rgba(6,8,12,.78),rgba(6,8,12,.62)_58%,transparent)] px-4 pb-6 pt-[calc(12px+env(safe-area-inset-top,0px))] text-white">
      <span className="mr-2 min-w-0">
        {/* Smaller on a phone, so Games, Chat, the bell and you have their room; on the narrowest, a couch's name stands without it. */}
        <span className={`block origin-left scale-[0.8] max-[419px]:scale-[0.64] max-[383px]:scale-[0.52] ${chat ? "max-[339px]:hidden" : ""}`}>
          <Wordmark />
        </span>
        {couch && (
          <button type="button" data-hub-couch={couch.name} aria-label={many ? `${couch.name}: your couches` : `${couch.name}: your couch`} onClick={() => openCouchSheet(many ? { kind: "switch" } : { kind: "details", couchId: couch.id })} className="relative -mb-1 flex h-6 max-w-[min(190px,100%)] items-center gap-0.5 text-detail font-semibold text-white/90 before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-['']">
            <span className="truncate">{couch.name}</span>
            <ChevronDown className="size-4 flex-none max-[339px]:hidden" aria-hidden />
          </button>
        )}
      </span>
      <span className="flex flex-none items-center gap-0.5 max-[374px]:gap-0">
        <button type="button" data-top-start data-foot-start onClick={onStart} aria-label={due ? `Games, ${due} due` : "Games"} className="nd-press flex h-11 items-center px-1 max-[339px]:px-0">
          <span className="flex h-9 items-center gap-1.5 rounded-[3px] bg-white/[.17] px-3 text-row font-bold max-[339px]:gap-1 max-[339px]:px-2">
            Games
            {due > 0 && <span data-due className={`type-num grid h-[19px] min-w-[19px] place-items-center rounded-full px-1 text-detail text-[#0b0e15] ${yellow ? "bg-white" : "bg-chyron"}`}>{due}</span>}
          </span>
        </button>
        {chat && (
          <NavLink href={paths.chat()} data-door-chat aria-label={said ? "Chat, something new" : "Chat"} className="nd-press relative grid size-11 place-items-center max-[374px]:w-9">
            <MessageCircle className="size-5" aria-hidden />
            {said && <i data-dot aria-hidden className="absolute right-[7px] top-[7px] size-3 rounded-full border-2 border-background bg-foreground" />}
          </NavLink>
        )}
        <NotesBell />
        {/* The one door to everything about you, as the first page has it (ui/bars.tsx YouDoor; docs/design-round/settings-one-door.md). */}
        <NavLink href={paths.settings} aria-label="You: your settings and your record" data-you-door className="nd-press grid size-11 place-items-center">
          <span data-me-face className="block">
            <Face p={you} size={34} ring="none" />
          </span>
        </NavLink>
      </span>
    </header>
  );
});

/** Home while nothing is known yet: the same page, its picture and its words still to come, and it says so. */
export function ChannelsLoading() {
  const me = useMe();
  return (
    <section aria-busy className="dark relative isolate flex h-[calc(100svh-46px)] min-h-[600px] flex-col justify-end bg-[#06080c] text-white">
      <header className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pb-6 pt-[calc(12px+env(safe-area-inset-top,0px))]">
        <span>
          <span className="block origin-left scale-[0.8] max-[419px]:scale-[0.64] max-[383px]:scale-[0.52] max-[339px]:hidden">
            <Wordmark />
          </span>
          {/* The couch's name comes under it. */}
          <span className="-mb-1 block h-6" />
        </span>
        <span className="grid size-11 place-items-center">
          <Face p={{ id: me.id, name: me.name, you: true }} size={34} ring="none" />
        </span>
      </header>
      <p role="status" data-home-loading className="flex h-11 items-center gap-2.5 px-4 text-row font-semibold text-white/85">
        <span className="size-4 flex-none animate-spin rounded-full border-2 border-white/25 border-t-white motion-reduce:animate-none" aria-hidden />
        {loadingHome(me)}
      </p>
      <div className="animate-pulse px-4 motion-reduce:animate-none">
        <div className="h-[60px]" />
        <div className="mt-3 h-[70px] bg-white/10 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
        <div className="mt-[78px] flex gap-2 pb-9">
          {[0, 1, 2, 3, 4].map((k) => (
            <div key={k} className="h-[98px] w-[70px] flex-none rounded-[4px] bg-white/10" />
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- what the show says, who's where on it, the one thing to do ----------

/** Whether my game's place was still to come when this channel was put up: its room stays held, so its landing moves nothing. */
const useHeld = (c: Chan) => useState(c.waits)[0];

const Says = memo(function Says({ c }: { c: Channel }) {
  const held = useHeld(c) && !!c.act;
  // A season won is no ordinary day: it's said as a title.
  const won = c.act?.kind === "end" && c.won;
  return (
    <>
      <span className={`-mb-2.5 -mt-2 flex min-h-11 items-center gap-1.5 ${won ? "py-1.5" : "py-2.5"}`}>
        {c.live && (
          <span className="type-caption mr-1 flex items-center gap-1.5 bg-live py-1.5 pl-2 pr-4 text-body-small text-live-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
            <i aria-hidden className="ch-blink size-1.5 rounded-full bg-current" />
            On now
          </span>
        )}
        <b data-says className={won ? "mb-1.5 block min-w-0 flex-1" : "ch-says"}>
          {/* Whole at any length: a long game's name takes a second line before it's small (a short phone has no room for one). */}
          {won
            ? inTwo(c.head, isShort() ? 99 : 21).map((l) => (
                <span key={l} className="type-title mr-3 block">
                  <Fit max={36}>{l}</Fit>
                </span>
              ))
            : c.head}
        </b>
      </span>
      {(c.under || held) && <span className="relative mt-0.5 block min-h-[1.5em] text-row text-white/85">{c.under}</span>}
    </>
  );
});

/** A channel's faces step once, the first time it's seen: not while it's only drawn beside another, nor again each time it's passed. */
const stepped = new Set<string>();
function useFirst(id: string) {
  const on = useOnScreen();
  const [first] = useState(() => !stepped.has(id));
  const [met, setMet] = useState(on);
  if (on && !met) setMet(true);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => stepped.add(id), 1200);
    return () => clearTimeout(t);
  }, [id, on]);
  return first && met;
}

/** Where everyone is on it, with no tap: each stop on the line, or, alone on it, the season itself. A tap has everyone, and what's behind it: my games there, the
 *  season in numbers, the story so far. */
const Where = memo(function Where({ h, c, open, stepped }: { h: Hub; c: Channel; open: (id: string) => void; stepped: Stepped | null }) {
  const w = c.w;
  const { from } = useSince();
  const first = useFirst(w.id);
  const stops = stopsOf(w, h.here, h.now);
  if (!stops.length)
    return w.yours && w.out > 0 ? (
      <button
        type="button"
        data-where="solo"
        onClick={() => open(c.id)}
        aria-label={awardNight(w) ? `${w.name}: ${w.mine ? "you’ve seen it" : "not seen yet"}. The story so far, and more` : `How far you are in ${w.name}: ${w.mine} of ${eps(w, w.total)}. The story so far, and more`}
        className="nd-press relative mt-3 flex w-full items-center gap-3 text-left before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-['']"
      >
        <span className="min-w-0 flex-1">
          {/* One night has no way through it to draw. */}
          {!awardNight(w) && <Meter w={w} />}
          <span className="mt-1.5 flex justify-between text-detail">
            <span className="font-semibold">
              {awardNight(w) ? (w.mine ? "You’ve seen it" : "Not seen yet") : `${w.mine} of ${w.total}`}
            </span>
            {c.pace && <span className="text-white/85">{c.pace}</span>}
          </span>
        </span>
        <ChevronRight className="size-5 flex-none text-white/80" aria-hidden />
      </button>
    ) : null;
  const live = (p: Person) => h.here.some((x) => x.p.id === p.id && x.w?.id === w.id);
  // A note of theirs waits for me further on.
  const sealed = (p: Person) => h.ahead.some((x) => x.note && x.p.id === p.id && x.w.id === w.id);
  const alone = stops.length === 1;
  const n = (p: Person) => w.who.find((x) => x.p.id === p.id)?.n ?? 0;
  const away = (p: Person) => !!w.who.find((x) => x.p.id === p.id)?.away;
  return (
    <button
      type="button"
      data-where={w.who.length}
      onClick={() => open(c.id)}
      aria-label={`Where everyone is on ${w.name}: ${w.who.map((x) => `${x.p.you ? "you" : x.p.name} ${awardNight(w) ? (x.n ? "seen it" : "not seen it") : x.n ? `on ${epIn(w, x.n)}` : "not started"}${x.away ? ", not on since the last one came out" : ""}${sealed(x.p) ? ", with a note waiting for you" : ""}`).join(", ")}`}
      className="nd-press relative mt-3 flex min-h-[60px] w-full items-start justify-between focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      {(!alone || w.over) && <span aria-hidden className="absolute inset-x-4 top-[18px] h-[2px] bg-white/40" />}
      {/* All of us at the end of a season: we stand at the end of its line. */}
      {alone && w.over && <span />}
      {stops.map((s, k) => (
        <span key={s.key} className={`relative flex min-w-0 flex-col ${k === 0 && !(alone && w.over) ? "items-start" : "items-center last:items-end"}`}>
          <span className="flex h-[38px] items-center">
            {s.dot ? (
              <span className={`type-num ch-ep grid size-9 place-items-center rounded-full ${s.dot.solid ? "bg-white text-[#0b0e15]" : "bg-[rgba(6,8,12,.5)] shadow-[inset_0_0_0_2px_rgba(255,255,255,.6)]"}`}>{s.dot.n}</span>
            ) : (
              <span className="flex items-center">
                {s.who.slice(0, s.who.length > 4 ? 3 : 4).map((p, j) => {
                  const was = p.you && stepped ? stepped.from : first ? from(p.id, w.id) : null;
                  const steps = was != null && was < n(p);
                  return (
                    <span key={p.id} className={`relative ${j ? "-ml-2.5" : ""}`} style={{ zIndex: steps ? 5 : p.you ? 3 : 2 - j }}>
                      <Steps dx={steps ? (k > 0 || w.over ? -110 : -46) : 0}>
                        {/* Not on since the last one came out: they may have seen it. */}
                        <Face p={p} size={36} live={live(p)} className={away(p) ? "brightness-[.55] saturate-50" : ""} />
                        {sealed(p) && <Envelope className="absolute -right-1.5 -top-1.5" />}
                      </Steps>
                    </span>
                  );
                })}
                {s.who.length > 4 && <span className="type-num ml-1.5 text-num-row">+{s.who.length - 3}</span>}
              </span>
            )}
          </span>
          <span className="mt-1 flex items-baseline gap-1 whitespace-nowrap text-detail leading-none">
            <span className="font-semibold text-white/90">{s.label}</span>
            {/* The number's height, where there's none: every label stands on one line. */}
            {s.ep == null ? (
              <span className="type-num ch-ep w-0">&#8203;</span>
            ) : (
              <span className="text-white/80">
                {awardNight(w) ? <span className="type-num ch-ep w-0">&#8203;</span> : <>{w.ep} <span className="type-num ch-ep text-white">{s.ep}</span></>}
              </span>
            )}
          </span>
        </span>
      ))}
    </button>
  );
});

/** A season as its episodes: seen, out, and still to come. */
function Meter({ w }: { w: Watch }) {
  return (
    <span className="flex gap-[3px]">
      {Array.from({ length: w.total }, (_, k) => (
        <span key={k} className={`h-[7px] flex-1 rounded-full ${k < w.mine! ? "bg-white" : k < w.out ? "bg-white/35" : "bg-white/15"}`} />
      ))}
    </span>
  );
}

const SLANT = "[clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]";

/** The one thing to do here: due, it's the screen's yellow; something to watch, join or start is glass. With neither, how my game stands. */
const Do = memo(function Do({ c, seen: onSeen, couchId, leave }: { c: Chan; seen: (w: Watch, n: number) => void; couchId: string | null; leave: (x: Leaving) => void }) {
  const { done, step } = useSince();
  const held = useHeld(c);
  const [coming] = useState(c.kind === "team" && !c.match);
  const first = useFirst(`do:${c.id}`);
  const made = first ? done(c.id) : null;
  const [left, setLeft] = useState(false);
  const gone = left ? null : made;
  // The lobby or room I was just in for this game (sports/rejoin.ts) is what its button is, straight back in.
  const back = useBack(c.kind === "team" && c.act?.kind === "join" ? c.match?.id : undefined);
  const rejoin = useRejoin();
  // So is a show's, while its watch along is going.
  const going = useGoing(c.id, isShow(c) ? nowOf(c.w) : null);
  const a: Act | null = going && isShow(c) ? rejoinAct(c, nowOf(c.w)!, going.word).act : back && c.act?.kind === "join" ? { ...c.act, due: true, title: back.title, line: KEPT_PLACE, faces: [] } : c.act;
  // A sport's own standing is on the fifth line: the bar here is its game's.
  if (!a)
    return c.standing && isShow(c) ? (
      <NavLink href={c.standing.href} data-standing className="nd-press mt-2.5 flex min-h-11 items-center gap-2.5 text-row">
        {c.standing.place && <span className="type-num text-num">{c.standing.place}</span>}
        <span className="line-clamp-2 min-w-0 flex-1 leading-snug">
          <b className="font-bold">{c.standing.name}</b>
          {c.standing.fact && <span className="text-white/85">, {c.standing.fact}</span>}
        </span>
        <ChevronRight className="size-4 flex-none text-white/80" aria-hidden />
      </NavLink>
    ) : (
      <span className={`block ${coming ? "mt-3 h-[70px]" : held ? "mt-2.5 h-11" : "h-1.5"}`} />
    );
  const seen = a.kind === "watch";
  const bar = `nd-press absolute inset-y-0 left-0 isolate flex items-center gap-3 px-4 ${seen ? "right-[116px]" : "right-0"} ${a.due ? "text-chyron-foreground" : GOOD.has(a.kind) ? "text-good-foreground" : "text-white"} ${made ? (step ? "ch-rise" : "opacity-0") : ""}`;
  return (
    <span className="relative mt-3 block h-[70px]">
      {gone && (
        <span data-done role="status" onAnimationEnd={() => setLeft(true)} className={`absolute inset-0 flex items-center gap-3 rounded-[3px] bg-[rgba(18,24,36,.92)] px-4 text-body font-bold ${step ? "ch-leave" : ""}`}>
          <span className="grid size-8 flex-none place-items-center rounded-full bg-good text-good-foreground">
            <Check className="size-5" strokeWidth={3} aria-hidden />
          </span>
          {doneWords(gone)}
        </span>
      )}
      {going ? (
        <button type="button" data-act={a.kind} data-watch-rejoin={isShow(c) ? nowOf(c.w)! : undefined} aria-label={`${a.title}. ${a.line}`} onClick={going.rejoin} className={bar}>
          <Bar a={a} seen={seen} />
        </button>
      ) : a.kind === "note" && isShow(c) ? (
        <button type="button" data-act="note" aria-label={`${a.title}. ${a.line}`} onClick={() => leave({ p: a.to, w: c.w, n: c.w.who.find((x) => x.p.id === a.to.id)?.n ?? 0 })} className={bar}>
          <Bar a={a} seen={false} />
        </button>
      ) : c.kind === "team" && c.match && a.kind === "join" ? <WatchGame m={c.match} live={c.live} a={a} couchId={couchId} className={bar} onBack={back && (() => rejoin(back))} /> : (
      <NavLink
        href={a.href}
        data-act={a.kind}
        className={bar}
        aria-label={`${a.title}. ${a.line}`}
      >
        <Bar a={a} seen={seen} />
      </NavLink>
      )}
      {/* Watched it already, on the TV, last night: on a show I play, its reveal, which asks first; on one I only watch, I step on here. */}
      {a.kind === "watch" && isShow(c) &&
        (a.seen ? (
          <NavLink href={a.seen} data-seen="reveal" className={SEEN}>
            <Seen />
          </NavLink>
        ) : (
          <button type="button" data-seen="here" aria-label={`I’ve seen ${epIn(c.w, a.n)}`} onClick={() => onSeen(c.w, a.n)} className={SEEN}>
            <Seen />
          </button>
        ))}
    </span>
  );
});

/** A team's game, watched along from here: its live view opens over Home, and the couch can see I'm in it (only while it's on). */
function WatchGame({ m, live, a, couchId, className, onBack }: { m: Match; live: boolean; a: Act; couchId: string | null; className: string; /** Back into the one they were in; null: there's none. */ onBack: (() => void) | null }) {
  const open = useOpenSportLive();
  const setWatching = useSetWatching(couchId, m.league);
  const watch = () => {
    if (couchId && live) void setWatching(m.id, true).catch(() => {});
    open(m.league, m.id);
  };
  // Chosen for it already (just-me.ts), it's how you'd go in: never who's there, as if they'd see you.
  const just = useJustMe(m.id);
  const way: Act = a.kind !== "join" || onBack || !just ? a : { ...a, faces: [], line: NOBODY };
  return (
    <button
      type="button"
      data-act="join"
      aria-label={`${way.title}. ${way.line}`}
      data-rejoin={onBack ? m.id : undefined}
      onClick={onBack ?? watch}
      className={className}
    >
      <Bar a={way} seen={false} />
    </button>
  );
}

// Cut only where it meets the bar beside it: its other edge is the line's end, straight, with room round the words.
const SEEN = "nd-press absolute inset-y-0 right-0 isolate flex w-[124px] items-center justify-center pl-2 text-row font-bold leading-tight";
const Seen = () => (
  <>
    <span aria-hidden className="absolute inset-0 -z-10 bg-white/[.13] [clip-path:polygon(15px_0,100%_0,100%_100%,0_100%)]" />
    I&rsquo;ve seen it
  </>
);

/** Good news wears the app's colour for it. */
const GOOD = new Set<Act["kind"]>(["final", "end"]);

function Bar({ a, seen }: { a: Act; /** It shares the line with I've seen it. */ seen: boolean }) {
  const faces = (a.kind === "watch" || a.kind === "join") && a.faces.length > 0;
  // As large as it fits, whole, on any phone, and never smaller than the line under it: it's the one thing to do. Worked out from its
  // letters (the condensed caps are under .45 of their height across) and the phone's own width, never measured: that lays the page out, as
  // the show changes. Under 360 the words have the face's room too: the line on where everyone is says who's seen it.
  const beside = 64 + (a.kind === "note" ? 36 : 0) + (seen ? 116 : 52);
  const face = !faces ? "" : `${a.kind === "join" && a.faces.length > 1 ? "[--face:72px]" : "[--face:46px]"} max-[359px]:[--face:0px]`;
  // (Two long names to replace are two lines: one cut a name in half.)
  const two = a.title.length > 28;
  const size = two ? "17px" : `clamp(14px, calc((min(100vw, var(--nd-col)) - ${beside}px - var(--face, 0px)) / ${(a.title.length * 0.45).toFixed(2)}), 26px)`;
  return (
    <>
      <span aria-hidden className={`absolute inset-0 -z-10 ${SLANT} ${a.due ? "bg-chyron" : GOOD.has(a.kind) ? "bg-good" : "bg-white/[.24]"}`} />
      {/* Who's seen it, or who's in it: nothing plays here, so nothing looks as if it does. */}
      {a.kind === "note" && <Mail className="size-6 flex-none" strokeWidth={2.25} aria-hidden />}
      {faces && (
        <span className="flex-none max-[359px]:hidden">
          <Faces who={a.faces} size={34} max={a.kind === "join" ? 2 : 1} count={false} live={a.kind === "join"} />
        </span>
      )}
      <span className={`min-w-0 flex-1 text-left ${face}`}>
        <b className={`type-caption block ${two ? "text-balance leading-[1.05]" : "truncate"}`} style={{ fontSize: size }}>
          {a.title}
        </b>
        <span className={`mt-1 flex items-center gap-1.5 text-body-small font-semibold ${a.due || GOOD.has(a.kind) ? "opacity-80" : "text-white/85"}`}>
          {a.kind === "move" && a.soon && <i aria-hidden className="ch-blink size-2 flex-none rounded-full bg-current" />}
          <span className="truncate tabular-nums">{a.line}</span>
        </span>
      </span>
      {!seen && <ChevronRight className="mr-3 size-7 flex-none" strokeWidth={2.75} aria-hidden />}
    </>
  );
}

const doneWords = (move: string) => (/lineup/i.test(move) ? "Your lineup is set" : /^(pick|make your pick)/i.test(move) ? "Your pick is in" : "Done");

// ---------- the one living line ----------

/** About how many letters one line of it holds beside a face and an arrow. */
const ONE_LINE = 36;
const PILL = "nd-press relative z-10 flex h-11 flex-none items-center gap-1.5 rounded-full bg-white/[.18] px-4 text-row font-bold";

/** The newest thing anyone did, always in the same place, with one way to answer it (lib/hub/channels.ts lineOf says which). */
const Living = memo(function Living({ h, c, go, asking, opening, onNight, read, couchId }: { h: Hub; c: Chan; go: (id: string) => void; asking: Asking; /** The channel the page opened on: whatever's new is still on its way to it. */ opening: boolean; onNight: (x: Night) => void; read: (x: Note) => void; couchId: string | null }) {
  // (What the bar would have asked, while it's the way back into a watch along.)
  const going = useGoing(c.id, isShow(c) ? nowOf(c.w) : null);
  const aside = going && isShow(c) ? rejoinAct(c, nowOf(c.w)!, going.word).aside : null;
  const line0 = lineOf(h, c);
  const x = aside && isShow(c) ? { kind: "due" as const, w: c.w, title: aside.title, under: aside.line, href: aside.href } : going && line0?.kind === "watch" ? null : line0;
  const ep = nightOf(h, c);
  const night = useNight(isShow(c) ? c.id : null, ep, useOnScreen());
  // Its room is what it was as the channel was put up: held while something may still come to it, closed on one with nothing to say. A line
  // that comes to a closed one waits till the channel's next on: nothing in the first view moves when a read lands.
  const [room] = useState(() => !!x || ((opening || !h.read) && h.friends.length > 0) || (ep != null && (night === true || (opening && night == null))));
  if (room && !x && ep != null && night && isShow(c))
    return (
      <button type="button" data-living="night" onClick={() => onNight({ w: c.w, n: ep })} className="nd-press mt-1.5 flex min-h-[60px] w-full items-center gap-3 px-4 text-left">
        <span aria-hidden className="type-num ch-ep grid size-10 flex-none place-items-center rounded-full bg-white/15">{ep}</span>
        <span className="min-w-0 flex-1">
          <Words title="What Reddit said that night" under={`${EpIn(c.w, ep)}, no further than you’ve seen`} />
        </span>
        <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />
      </button>
    );
  if (!x || !room) return <span data-quiet={room ? "held" : "closed"} className={`block ${room ? "h-[66px]" : "h-2"}`} />;
  const line = (face: ReactNode, end: ReactNode, onClick?: () => void) => (
    <div data-living={x.kind} className="mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
      {face}
      {onClick ? (
        <button type="button" onClick={onClick} className="nd-press min-h-11 min-w-0 flex-1 text-left">
          <Words title={x.title} under={x.under} />
        </button>
      ) : (
        <span className="min-w-0 flex-1">
          <Words title={x.title} under={x.under} />
        </span>
      )}
      {end}
    </div>
  );
  switch (x.kind) {
    case "note":
      return <Found key={x.note.id} x={x.note} other={x.other} under={x.under} read={read} couchId={couchId} />;
    case "watch":
      // What the bar would have said, without its colour: the episode, who's seen it, and I've seen it beside it.
      return (
        <div data-living="watch" className="mt-1.5 flex min-h-[60px] items-center gap-2 px-4">
          <NavLink href={x.act.href} data-watch-too className="nd-press flex min-h-[60px] min-w-0 flex-1 items-center gap-3">
            <span aria-hidden className="type-num ch-ep grid size-10 flex-none place-items-center rounded-full bg-white/15">{x.act.n}</span>
            <span className="min-w-0 flex-1">
              <b className="flex items-center gap-0.5 text-row font-bold leading-tight">
                {x.title}
                <ChevronRight className="size-4 flex-none text-white/75" strokeWidth={2.5} aria-hidden />
              </b>
              <span className="block text-body-small text-white/85">{x.under}</span>
            </span>
          </NavLink>
          {/* (Something else is asked only on a show I play, where having seen it is its reveal's to ask.) */}
          {x.act.seen && (
            <NavLink href={x.act.seen} data-seen="reveal" className={PILL}>
              I&rsquo;ve seen it
            </NavLink>
          )}
        </div>
      );
    case "due":
      return line(
        <SmallPoster w={x.w}>
          <i aria-hidden className="absolute -top-1 right-0.5 size-3.5 rounded-full border-[2.5px] border-[#0a0d13] bg-chyron-line" />
        </SmallPoster>,
        <NavLink href={x.href} data-also className={PILL}>
          Do it
        </NavLink>,
        () => go(x.w.id)
      );
    case "sport":
      return line(
        x.chan ? (
          <span aria-hidden className="relative mr-2.5 h-[52px] w-[35px] flex-none">
            <span className="absolute inset-0 overflow-hidden rounded-[3px] shadow-[0_3px_10px_rgba(0,0,0,.5)]">
              <span className="absolute left-0 top-0 block h-[104px] w-[70px] origin-top-left scale-50">
                <SportPoster c={x.chan} dim={0} />
              </span>
            </span>
            <i className="absolute -right-1.5 -top-1 size-3.5 rounded-full border-[2.5px] border-[#0a0d13] bg-chyron-line" />
          </span>
        ) : (
          <span className="grid size-10 flex-none place-items-center">
            <i aria-hidden className="size-3.5 rounded-full bg-chyron-line" />
          </span>
        ),
        <NavLink href={x.href} data-also className={PILL}>
          Do it
        </NavLink>,
        x.chan ? () => go(x.chan!.id) : undefined
      );
    case "game":
      return (
        <NavLink href={x.href} data-living="game" className="nd-press mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
          <span className="min-w-0 flex-1">
            <Words title={x.title} under={x.under} />
          </span>
          <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />
        </NavLink>
      );
    case "fans":
      return x.href ? (
        <NavLink href={x.href} data-living="picked" className="nd-press mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
          <Faces who={x.who} size={40} max={3} />
          <span className="min-w-0 flex-1">
            <Words title={x.title} under={x.under} />
          </span>
          <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />
        </NavLink>
      ) : (
        line(<Faces who={x.who} size={40} max={3} />, null)
      );
    case "now":
      return line(
        <Faces who={x.who} size={38} max={3} live />,
        x.plan ? (
          <JoinNight plan={x.plan} word={x.w!.word} join />
        ) : x.w ? (
          <NavLink href={paths.watch(x.w.id, x.n)} data-join className={PILL}>
            Join
          </NavLink>
        ) : (
          <span className="flex items-center gap-1.5 text-detail font-bold text-live">
            <i aria-hidden className="ch-blink size-2 rounded-full bg-live" />
            Now
          </span>
        ),
        x.w && x.w.id !== c.id ? () => go(x.w!.id) : undefined
      );
    case "plan":
      return line(<Faces who={x.plan.people.filter((p) => p.answer === "in").map((p) => ({ id: p.userId, name: p.name, you: p.userId === h.you.id }))} size={34} max={2} count={false} />, <JoinNight plan={x.plan} word={isShow(c) ? c.w.word : "Episode"} />);
    case "news":
      // Another show's news wears that show: its poster behind their face, and a tap goes there.
      return line(
        x.other ? (
          <SmallPoster w={x.news.w}>
            <Face p={x.news.p} size={32} className="!absolute -right-2.5 bottom-0" />
          </SmallPoster>
        ) : (
          <Face p={x.news.p} size={40} ring="none" />
        ),
        // Past where I am there's nothing to ask: their answer would be what I haven't seen.
        x.news.open ? <AskPill a={x.news} asking={asking} className={PILL} /> : null,
        x.other ? () => go(x.news.w.id) : undefined
      );
    case "said": {
      // Two lines in all, whatever was said: a short word over its episode; a longer one with its episode at its end, cut at a word (it's
      // whole in the chat).
      const long = !!x.said.text && x.said.p.name.length + x.said.text.length > ONE_LINE;
      return (
        <NavLink href={placeOf(x.said)} data-living="said" className="nd-press mt-1.5 flex min-h-[60px] items-center gap-3 px-4">
          <Face p={x.said.p} size={40} ring="none" />
          <span className="min-w-0 flex-1">
            <span data-word={long ? "long" : "short"} className="line-clamp-2 text-row leading-tight text-pretty [overflow-wrap:anywhere]">
              {x.said.text ? (
                <>
                  <b className="font-bold">{x.said.p.name}:</b> {cutAt(x.said.text, 2 * ONE_LINE - 6 - x.said.p.name.length - x.under.length)}
                  {long && <span className="whitespace-nowrap text-body-small text-white/85"> {x.under}</span>}
                </>
              ) : (
                <b className="font-bold">{x.title}</b>
              )}
            </span>
            {!long && <span className="block text-body-small text-white/85">{x.under}</span>}
          </span>
          {x.said.gif ? <SmallGif x={x.said} /> : <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />}
        </NavLink>
      );
    }
    case "ahead":
      return line(
        x.ahead.note ? (
          <span className="relative flex-none">
            <Face p={x.ahead.p} size={40} ring="none" />
            <Envelope size={22} className="absolute -bottom-1 -right-1.5" />
          </span>
        ) : (
          <LockedFace p={x.ahead.p} />
        ),
        null
      );
  }
});

/** A note I've just got to: the envelope that waited there opens into what they wrote. It's been read once it's stood here a moment. */
function Found({ x, other, under, read, couchId }: { x: Note; other: boolean; under: string; read: (x: Note) => void; couchId: string | null }) {
  const notes = useEpisodeNotes(couchId);
  const on = useOnScreen();
  const [fresh] = useState(!x.opened);
  // Two lines in all, as anything said here is; it's whole on a tap.
  const long = x.p.name.length + x.text.length > ONE_LINE;
  useEffect(() => {
    if (x.opened || !on) return;
    const t = setTimeout(() => notes.open(x.id), 1600);
    return () => clearTimeout(t);
  }, [x.opened, x.id, notes, on]);
  return (
    <button type="button" data-living="note" data-note={x.id} onClick={() => read(x)} className="nd-press mt-1.5 flex min-h-[60px] w-full items-center gap-3 px-4 text-left">
      {other ? (
        <SmallPoster w={x.w}>
          <Face p={x.p} size={32} className="!absolute -right-2.5 bottom-0" />
        </SmallPoster>
      ) : (
        <Face p={x.p} size={40} ring="none" />
      )}
      <span className="relative min-w-0 flex-1">
        {fresh && (
          <span aria-hidden className="ch-seal absolute inset-0 flex items-center gap-2.5">
            <Envelope size={30} />
            <b className="text-row font-bold">A note from {x.p.name}</b>
          </span>
        )}
        <span className={`block ${fresh ? "ch-unseal" : ""}`}>
          <span className="line-clamp-2 text-row leading-tight text-pretty [overflow-wrap:anywhere]">
            <b className="font-bold">{x.p.name}:</b> {cutAt(x.text, 2 * ONE_LINE - 6 - x.p.name.length - under.length)}
            {long && <span className="whitespace-nowrap text-body-small text-white/85"> {under}</span>}
          </span>
          {!long && <span className="block text-body-small text-white/85">{under}</span>}
        </span>
      </span>
      <ChevronRight className="size-5 flex-none text-white/75" aria-hidden />
    </button>
  );
}

const Words = ({ title, under }: { title: string; under: string }) => (
  <>
    <b className="block text-row font-bold leading-tight">{title}</b>
    <span className="block text-body-small text-white/85">{under}</span>
  </>
);

const SmallPoster = ({ w, children }: { w: Watch; children: ReactNode }) => (
  <span aria-hidden className="relative mr-2.5 h-[52px] w-[35px] flex-none">
    {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster, small */}
    {w.poster && <img src={sized(w.poster, 154)} alt="" className="size-full rounded-[3px] object-cover shadow-[0_3px_10px_rgba(0,0,0,.5)]" />}
    {children}
  </span>
);

/** A planned night: in with one tap (and, once it's due, into its watch along); in already, open it. `join`: they're in it now. */
function JoinNight({ plan, word, join: on = false }: { plan: WatchPlan; word: string; join?: boolean }) {
  const setPlans = useSetPlans();
  const openTogether = useOpenTogether();
  const { state, run, id } = useAction();
  const inIt = plan.you === "host" || plan.you === "in";
  const join = () => {
    if (inIt) return openTogether(plan);
    void run(async () => {
      setPlans((await plansApi.answer(plan.id, "in")).plans);
      const at = Date.parse(plan.startsAt);
      if (at - (plan.how === "live" ? 0 : START_EARLY_MS) <= Date.now()) openTogether(plan);
      else toast(`You’re in. ${epTitle({ episode: word }, plan.episode)}, ${when(at, Date.now())}`);
    });
  };
  return (
    <button type="button" data-plan={plan.id} data-busy={state === "busy" || undefined} onClick={join} className={`${PILL} overflow-hidden`}>
      {on ? "Join" : inIt ? "Open" : "I’m in"}
      <BusyBits state={state} id={id} />
    </button>
  );
}
