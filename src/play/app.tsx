"use client";

// gameyourshow.com/play (docs/PLAN-guests.md, slice 1): the door, a game, how you did. One page, no server of ours: what's on comes from ESPN, what's
// yours stays on the phone. Which game you're in is in the address (#401873137), so Back leaves it, a reload comes back to it and a link opens it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { startWord } from "../lib/sports/make-game";
import { gameDay, nextOn, onNow, playedBack, weeksOf, type Board, type Card } from "./board";
import { Door, type Offer } from "./door";
import { End } from "./end";
import { scoreboard } from "./espn";
import { Game, Landing } from "./game";
import { KEPT, kept, keptCard } from "./kept";
import { lastGame, played, readGame, readMe, writeMe, type Me } from "./keep";
import { anyone } from "./me";
import { Bar } from "./parts";
import { MeContext } from "./pet";
import { LEAGUE } from "./sports";
import { useGame } from "./use-game";

/** ESPN has this long before the door offers the game that came with the page; a list that comes later still goes on it, under that. */
const PATIENCE_MS = 2_500;
const AGAIN_MS = 60_000;
/** The curtain's up at least this long, so it's seen; and says it's working after this. */
const LAND_MS = 1_150;
const LATE_MS = 3_000;

export interface List {
  live: Card[];
  back: Card[];
  next: Card[];
}

/** Enough finished games to choose from, and how many weeks back to look for them. */
const ENOUGH = 3;
const WEEKS_BACK = 3;

/** What there is to play, and what's coming: this week's, and where that hasn't enough, the weeks before it a week at a time, and the one after. */
async function readList(now: number): Promise<List> {
  const b = await scoreboard<Board>();
  const list = { live: onNow(b), back: playedBack(b, now), next: nextOn(b, now) };
  const { back, next } = weeksOf(b, now);
  const more = (q: string) => scoreboard<Board>(q).catch(() => null);
  const before = async () => {
    for (const q of back.slice(0, WEEKS_BACK)) {
      if (list.back.length >= ENOUGH) return;
      const w = await more(q);
      const had = new Set(list.back.map((c) => c.event));
      if (w) list.back.push(...playedBack(w, now).filter((c) => !had.has(c.event)));
    }
  };
  const after = async () => {
    const w = next && !list.next.length ? await more(next) : null;
    if (w) list.next = nextOn(w, now);
  };
  await Promise.all([before(), after()]);
  list.back.sort((x, y) => y.starts - x.starts);
  return list;
}

function useList(on: boolean): List | null {
  const [list, setList] = useState<List | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const read = () => document.visibilityState === "visible" && void readList(Date.now()).then((l) => live && setList(l), () => {});
    const slow = window.setTimeout(() => live && setList((l) => l ?? { live: [], back: [], next: [] }), PATIENCE_MS);
    read();
    const again = window.setInterval(read, AGAIN_MS);
    document.addEventListener("visibilitychange", read);
    // The page's own game, while there's nothing better to do with the connection.
    const ahead = window.setTimeout(() => void kept().catch(() => {}), PATIENCE_MS);
    return () => {
      live = false;
      window.clearTimeout(slow);
      window.clearTimeout(ahead);
      window.clearInterval(again);
      document.removeEventListener("visibilitychange", read);
    };
  }, [on]);
  return list;
}

/** Two across: never one alone at the end. */
const even = (xs: Card[]) => (xs.length > 1 ? xs.slice(0, xs.length - (xs.length % 2)) : xs);
const ours = () => keptCard((starts) => gameDay(starts, Date.now()));
/** Finished games you haven't had, then the page's own. */
function toPlay(list: List | null): Card[] {
  const had = played();
  const all = [...(list?.back ?? []).filter((c) => c.event !== KEPT), ours()];
  const left = all.filter((c) => !had.has(c.event));
  return left.length ? left : all;
}

const eventIn = () => /^#(\d{6,12})$/.exec(location.hash)?.[1] ?? null;

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [event, setEvent] = useState<string | null>(null);
  /** Asked for again, after it couldn't be had. */
  const [tries, setTries] = useState(0);
  const [card, setCard] = useState<Card | null>(null);
  const [ready, setReady] = useState(false);
  /* eslint-disable react-hooks/set-state-in-effect -- the phone's own: who you were, and the game in the address, known only once it's here */
  useEffect(() => {
    setMe(readMe() ?? anyone());
    const go = () => setEvent(eventIn());
    go();
    setReady(true);
    addEventListener("popstate", go);
    addEventListener("hashchange", go);
    return () => {
      removeEventListener("popstate", go);
      removeEventListener("hashchange", go);
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  const list = useList(ready && !event);
  const onMe = (m: Me) => {
    setMe(m);
    writeMe(m);
  };
  const play = useCallback(
    (c: Card, instead = false) => {
      if (me) writeMe(me);
      setCard(c);
      history[instead ? "replaceState" : "pushState"]({ play: true }, "", `#${c.event}`);
      setEvent(c.event);
      scrollTo(0, 0);
    },
    [me]
  );
  const leave = useCallback(() => {
    // Back to the door that's behind it; one opened by its address has none.
    if (history.state?.play) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search);
      setEvent(null);
    }
  }, []);

  /** The game that leads the door, till it can't be played or you come back to it: a list that comes later never changes what's under a thumb. */
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && setHeld(null);
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const offer = useMemo<Offer | null>(() => {
    if (!list || event) return null;
    const live = [...list.live];
    const back = toPlay(list);
    // One you're in the middle of leads, if it can still be played.
    const saved = lastGame();
    const going = saved && (saved.mode === "live" ? live.find((c) => c.event === saved.event) : [...list.back, ours()].find((c) => c.event === saved.event));
    const lead = going || [...live, ...back].find((c) => c.event === held) || live[0] || back[0];
    const rest = (xs: Card[]) => xs.filter((c) => c.event !== lead.event);
    return { lead, going: going && saved ? pointsOf(saved.event, saved.mode) : null, live: rest(live), back: even(rest(back).slice(0, live.length ? 2 : 4)), next: list.next.slice(0, live.length ? 2 : 3) };
  }, [list, event, held]);
  if (event ? held : offer?.lead && offer.lead.event !== held) setHeld(event ? null : offer!.lead!.event);

  return (
    <MeContext value={me}>
      <div className="dark relative mx-auto min-h-[100svh] w-full max-w-[430px] bg-[#06080c]">
        {event ? <Playing key={`${event}:${tries}`} event={event} card={card?.event === event ? card : null} me={me} onPlay={play} onLeave={leave} onRetry={() => setTries(tries + 1)} /> : <Door me={me} onMe={onMe} offer={offer} onPlay={play} />}
      </div>
    </MeContext>
  );
}

/** Your points in a game you left, from what's kept: its answers that you've been told of. Nothing of the game is read for it. */
function pointsOf(event: string, mode: "live" | "back"): number | null {
  const s = readGame(event, mode);
  return s?.bank ?? null;
}

function Playing({ event, card, me, onPlay, onLeave, onRetry }: { onRetry: () => void; event: string; card: Card | null; me: Me | null; onPlay: (c: Card, instead?: boolean) => void; onLeave: () => void }) {
  // Opened by its address: as you left it, else live if it's on (use-game.ts finds out).
  const [wants] = useState<"live" | "back">(() => (card ? (card.mode === "live" ? "live" : "back") : readGame(event, "live") ? "live" : readGame(event, "back") || event === KEPT ? "back" : "live"));
  const { game, now, failed, trouble } = useGame(event, wants);
  const [landed, setLanded] = useState(false);
  const [late, setLate] = useState(false);
  const [next, setNext] = useState<Card | null>(null);
  const done = !!game?.finished;
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = window.setTimeout(() => setLanded(true), LAND_MS);
    const b = window.setTimeout(() => setLate(true), LATE_MS);
    return () => (window.clearTimeout(a), window.clearTimeout(b));
  }, []);
  // What's next, found while the last answers settle.
  useEffect(() => {
    if (!done) return;
    let on = true;
    const best = (l: List | null) => l?.live.find((c) => c.event !== event) ?? toPlay(l).find((c) => c.event !== event) ?? null;
    void readList(Date.now()).then((l) => on && setNext(best(l)), () => on && setNext(best(null)));
    top.current?.querySelector<HTMLElement>("[data-end]")?.focus();
    return () => {
      on = false;
    };
  }, [done, event]);
  const teams = card?.teams ?? game?.facts.sides.map((s) => ({ name: s.short, color: s.color })) ?? [{ name: "", color: null }, { name: "", color: null }];
  if (failed) return <Missing early={failed === "early"} own={event === KEPT} onOwn={() => onPlay(ours(), true)} onRetry={onRetry} onLeave={onLeave} />;
  return (
    <div ref={top} data-playing={event} className="relative h-[100dvh] min-h-[520px] overflow-hidden">
      {game && !done && <Game game={game} now={now} me={me} trouble={trouble} day={gameDay(game.facts.starts ?? now, now)} onLeave={onLeave} />}
      {game && done && <End game={game} now={now} me={me} next={next} onAgain={(c) => onPlay(c, true)} onDoor={onLeave} />}
      <Landing card={{ teams }} gone={landed && !!game} late={late && !game} />
    </div>
  );
}

/** Nothing came for it: what there is instead. */
function Missing({ early, own, onOwn, onRetry, onLeave }: { onRetry: () => void; early: boolean; own: boolean; onOwn: () => void; onLeave: () => void }) {
  const c = ours();
  return (
    <main data-missing={early ? "early" : "away"} className="flex min-h-[100svh] flex-col justify-end px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] text-white">
      <h1 className="type-title gl-54">{early ? "It hasn’t started" : "That one isn’t coming through"}</h1>
      <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">{early ? `Come back at ${startWord(LEAGUE)}. There’s one to play till then.` : own ? "Try again once there’s a signal." : "Its plays come from ESPN, and ESPN isn’t answering. You can play this one instead."}</p>
      {!own && <Bar data="own" title="Play" line={`${c.teams.map((t) => t.name).join(" at ")}, from the start`} onClick={onOwn} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />}
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        {[["Try it again", onRetry] as const, ["Pick another game", onLeave] as const].map(([say, run]) => (
          <button key={say} type="button" onClick={run} className="nd-press h-12 rounded-[3px] bg-white/[.14] text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
            {say}
          </button>
        ))}
      </div>
    </main>
  );
}
