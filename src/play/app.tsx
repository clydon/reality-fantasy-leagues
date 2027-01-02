"use client";

// gameyourshow.com/play (docs/PLAN-guests.md, slice 1): the door, a game, how you did. One page, no server of ours: what's on comes from ESPN, what's
// yours stays on the phone. Which game you're in is in the address (#401873137), so Back leaves it, a reload comes back to it and a link opens it.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { ShirtsContext, shirtsOf } from "../new/sports/midgame/parts";
import { startWord } from "../lib/sports/make-game";
import { gameDay, gameOf, hourOf, nextOn, onNow, playable, playedBack, soonOf, together, tonightOf, weeksOf, type Board, type Card } from "./board";
import { useCode } from "./code";
import type { Offer } from "./door";
import { DoorPage } from "./landing/landing";
import { useLobbies } from "./open-door";
import { End } from "./end";
import { dayOf, scoreboard } from "./espn";
import { Game, Landing } from "./game";
import { KEPT, kept, keptCard } from "./kept";
import { lastGame, lastRoom, lobbyFor, lobbyWith, newKey, wasInTonight, wasIn, played, readGame, readMe, writeMe, writeNamed, writeRoom, type Me } from "./keep";
import { anyone } from "./me";
import { BASE } from "./base";
import "./came-from";
import { isOver, readNight, sendWaiting } from "../lib/party";
import type { Back } from "../lib/rejoin";
import type { GameOn } from "../../rooms/src/protocol";
import { useBacks } from "../new/ui/rejoin";
import { useHere, useLastNight } from "./here";
import { nobodyYet, WhoGoes, type Into } from "./who";
import { Bar } from "./parts";
import { MeContext } from "./pet";
import { LeagueContext } from "./league";
import { LEAGUES, NFL } from "./sports";
import { askAlong } from "./room/asked";
import { faceOf, openRoom, tidy, type FoundOpen, type Lobbies } from "./room/link";
import { useGame } from "./use-game";

/** A room's own screens: fetched when there's one to be in. One that isn't there any more is a page from before a release: it's opened again, once. */
const own = <T,>(get: () => Promise<T>) =>
  get().catch((e) => {
    try {
      if (sessionStorage.getItem("gys-play:again")) throw e;
      sessionStorage.setItem("gys-play:again", "1");
    } catch {
      throw e;
    }
    location.reload();
    return new Promise<T>(() => {});
  });
const RoomPage = lazy(() => own(() => import("./room/room")).then((m) => ({ default: m.RoomPage })));
const JoinIn = lazy(() => own(() => import("./room/join-in")).then((m) => ({ default: m.JoinIn })));
const StartThis = lazy(() => own(() => import("./room/start-this")).then((m) => ({ default: m.StartThis })));
const StartRoom = lazy(() => own(() => import("./room/start")).then((m) => ({ default: m.StartRoom })));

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
  /** With nothing on, the one about to start. */
  soon: Card | null;
  /** ESPN hasn't answered yet, for all of them or for one sport: that a game isn't here says nothing about it. */
  yet?: true;
}

/** The door's own address, wherever this was opened. */
const DOOR = BASE.replace(/\/$/, "");

/** Enough finished games to choose from, and how many weeks back to look for them. */
const ENOUGH = 3;
const WEEKS_BACK = 3;

/** Another sport's list has this long once it's asked for: football's own doesn't wait for it past that, and the next read has it. */
const OTHERS_MS = 4_000;
/** A night's games are that night's till here, in the East: the last of them end after one in the morning. */
const NIGHT_MS = 5 * 3_600_000;

/** What there is to play, and what's coming: football's week, and the other sports' day. */
async function readList(now: number): Promise<List> {
  const day = async (l: string) => {
    const b = await Promise.race([scoreboard<Board>(`?dates=${dayOf(now - NIGHT_MS)}`, OTHERS_MS, l), new Promise<never>((_, no) => setTimeout(no, OTHERS_MS, new Error("slow")))]);
    return { live: onNow(b, l), back: [] as Card[], next: nextOn(b, now, l) };
  };
  const got = await Promise.allSettled(LEAGUES.map((l) => (l === NFL ? readWeek(now) : day(l))));
  const came = got.flatMap((g) => (g.status === "fulfilled" ? [g.value] : []));
  if (!came.length) throw (got[0] as PromiseRejectedResult).reason;
  // (Whether football's came or not, its place is the first: `together` leads with it.)
  const all = together(got.map((g) => (g.status === "fulfilled" ? g.value : { live: [], next: [] })));
  return { ...all, back: came.flatMap((l) => l.back), soon: playable(all.live).length ? null : soonOf(all.next, now), ...(came.length < got.length && { yet: true as const }) };
}

/** Football's: this week's, and where that hasn't enough, the weeks before it a week at a time, and the one after. */
async function readWeek(now: number): Promise<Omit<List, "soon" | "yet">> {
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

function useList(on: boolean, /** Asked for again, by a tap. */ again: number): List | null {
  const [list, setList] = useState<List | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const read = () => document.visibilityState === "visible" && void readList(Date.now()).then((l) => live && setList(l), () => {});
    const slow = window.setTimeout(() => live && setList((l) => l ?? { live: [], back: [], next: [], soon: null, yet: true }), PATIENCE_MS);
    read();
    const every = window.setInterval(read, AGAIN_MS);
    document.addEventListener("visibilitychange", read);
    addEventListener("online", read);
    // The page's own game, while there's nothing better to do with the connection.
    const ahead = window.setTimeout(() => void kept().catch(() => {}), PATIENCE_MS);
    return () => {
      live = false;
      window.clearTimeout(slow);
      window.clearTimeout(ahead);
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", read);
      removeEventListener("online", read);
    };
  }, [on, again]);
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

/** A game's own address, and whose game it is where that isn't football's: #401873137, #nba-401809234. */
const addressOf = (c: Pick<Card, "event" | "league">) => `#${c.league && c.league !== NFL ? `${c.league.split("/")[1]}-` : ""}${c.event}`;
const eventIn = (): { event: string; league: string } | null => {
  const [, sport, event] = /^#(?:([a-z]{3})-)?(\d{6,12})$/.exec(location.hash) ?? [];
  const league = sport ? LEAGUES.find((l) => l.endsWith(`/${sport}`)) : NFL;
  return event && league ? { event, league } : null;
};
/** The letters in the address: gameyourshow.com/KQRM is the door with them in (scripts/server/Caddyfile). */
const lettersIn = () => /^\/([b-df-hj-np-rtwxz]{4})$/i.exec(location.pathname)?.[1].toUpperCase() ?? "";
/** Past the door, for a link that's said what it's for (the front page's two): #bots is straight into the best game there is, #start is Start a room.
 *  With the rooms shut there's nothing to start, and #start is the door. */
const wayIn = () => /^#(bots|start)$/.exec(location.hash)?.[1] ?? null;
/** Where somebody is with rooms: at the door, starting one, or in one. */
type Where = { at: "door"; /** The room just left. */ left?: string } | { at: "start" } | { at: "room"; code: string } | { at: "lobby"; event: string; /** By its letters: that very one, and what they found. */ letters?: string; found?: FoundOpen } | { /** A room of their own for one game. */ at: "this"; event: string };
const whereIn = (): Where => ((s) => (s?.room ? { at: "room", code: s.room } : s?.start ? { at: "start" } : s?.letters && s.event ? { at: "lobby", event: s.event, letters: s.letters } : lobbyIn() ? { at: "lobby", event: lobbyIn()! } : thisIn() ? { at: "this", event: thisIn()! } : { at: "door" }))(history.state as { room?: string; start?: boolean; letters?: string; event?: string } | null);
/** A game's public lobby, in the address: /play#join-401873137 is straight into it, and a reload's the same seat. With one of what's played beside the calls after it (#join-401873137-squares: the app's
 *  lobbies page), that one's open as they get in. */
const lobbyIn = () => ((x) => (x?.[2] && askAlong(x[2]), x?.[1] ?? null))(/^#join-(\d{6,12})(?:-(\w+))?$/.exec(location.hash));
/** Whether this phone has a place in the one they're on their way to. */
const placeIn = (to: { event: string; letters?: string }) => !!(to.letters ? lobbyWith(to.letters, Date.now()) : lobbyFor(to.event, Date.now()));
/** A private room for one game, in the address: /play#start-401873137 is back in the one this phone has open for it, or a new one (room/start-this.tsx). */
const thisIn = () => /^#start-(\d{6,12})$/.exec(location.hash)?.[1] ?? null;
/** Straight back into a room this phone's been in, in the address: /play#back-KQRM is the app's Rejoin (lib/rejoin.ts). Anybody else's phone is at the door. */
const backIn = () => ((code) => (code && wasIn(code) ? code : null))(/^#back-([A-Z]{4})$/.exec(location.hash)?.[1]);

export function App({ rooms }: { /** Where the rooms are, once they're open: scripts/play/build.js. */ rooms: string | null }) {
  const [me, setMe] = useState<Me | null>(null);
  const [event, setEvent] = useState<string | null>(null);
  /** Whose game that is. */
  const [league, setLeague] = useState(NFL);
  /** Asked for again, after it couldn't be had. */
  const [tries, setTries] = useState(0);
  const [card, setCard] = useState<Card | null>(null);
  const [ready, setReady] = useState(false);
  const [where, setWhere] = useState<Where>({ at: "door" });
  /** On their way into a public room or a room of their own, and nobody's said what they're called: asked first (who.tsx). */
  const [asking, setAsking] = useState(false);
  /** Sent straight to the bots: into whatever would lead the door, once that's known. */
  const [bots, setBots] = useState(false);
  /* eslint-disable react-hooks/set-state-in-effect -- the phone's own: who you were, and the game in the address, known only once it's here */
  useEffect(() => {
    setMe(readMe() ?? anyone());
    const way = wayIn();
    if (way) history.replaceState(way === "start" && rooms ? { start: true } : null, "", location.pathname + location.search);
    if (way === "bots") setBots(true);
    const go = () => {
      const at = eventIn();
      setEvent(at?.event ?? null);
      setLeague(at?.league ?? NFL);
      if (!rooms) return;
      const back = backIn();
      if (back) history.replaceState({ room: back }, "", `/${back}`);
      const to = whereIn();
      setAsking(((to.at === "lobby" && !placeIn(to)) || to.at === "start") && nobodyYet());
      // Back, out of a room: its letters are still in the door, so one tap is back in.
      setWhere((from) => (from.at === "room" && to.at === "door" ? { at: "door", left: from.code } : to));
    };
    go();
    setReady(true);
    addEventListener("popstate", go);
    addEventListener("hashchange", go);
    return () => {
      removeEventListener("popstate", go);
      removeEventListener("hashchange", go);
    };
  }, [rooms]);
  /* eslint-enable react-hooks/set-state-in-effect */
  // Signed in, out, or as somebody else, in the app or another tab: the door has whoever it is now. In a room you're who you came in as.
  const here = useHere();
  const [as, setAs] = useState<string | null>(null);
  if (ready && where.at !== "room" && as !== (here ? JSON.stringify(here) : "")) {
    if (as !== null) setMe(readMe() ?? anyone());
    setAs(here ? JSON.stringify(here) : "");
  }
  // Nights of theirs that ended with no signal, or were left for good.
  const mine = here?.id;
  useEffect(() => {
    if (mine) void sendWaiting(mine);
  }, [mine]);
  const [asks, setAsks] = useState(0);
  const askAgain = useCallback(() => setAsks((n) => n + 1), []);
  const list = useList(ready && !event && where.at !== "room" && !(where.at === "lobby" && card?.event === where.event), asks);
  const lobbies = useLobbies(rooms, ready && !event && (where.at === "door" || (where.at === "lobby" && asking)));
  const onMe = (m: Me) => {
    setMe(m);
    writeMe(m);
  };
  const play = useCallback(
    (c: Card, instead = false) => {
      if (me) writeMe(me);
      setCard(c);
      history[instead ? "replaceState" : "pushState"]({ play: true }, "", addressOf(c));
      setEvent(c.event);
      setLeague(c.league ?? NFL);
      setWhere({ at: "door" });
      scrollTo(0, 0);
    },
    [me]
  );
  /** Into a room: its own address, so a reload or a tab opened again comes back to the same seat. */
  const enter = useCallback((code: string, instead = false) => {
    history[instead ? "replaceState" : "pushState"]({ room: code }, "", `/${code}`);
    setWhere({ at: "room", code });
    scrollTo(0, 0);
  }, []);
  const join = useCallback(
    (c: Card) => {
      if (me) writeMe(me);
      setCard(c);
      setAsking(!lobbyFor(c.event, Date.now()) && nobodyYet());
      history.pushState({ lobby: true }, "", `${DOOR}#join-${c.event}`);
      setWhere({ at: "lobby", event: c.event });
      scrollTo(0, 0);
    },
    [me]
  );
  /** Back into the one they were in, by its own address: the same seat, with nothing asked. */
  const rejoin = useCallback(
    (b: Back) => {
      if (!b.open) return enter(b.id);
      history.pushState({ lobby: true }, "", `${DOOR}#join-${b.event}`);
      setAsking(false);
      setWhere({ at: "lobby", event: b.event });
      scrollTo(0, 0);
    },
    [enter]
  );
  /** The same by its letters: gameyourshow.com/KQRM is its address, as a private room's is. `instead`: it was opened there, so there's no door behind it. */
  const joinOpen = useCallback(
    (found: FoundOpen, instead = false) => {
      if (me) writeMe(me);
      const to = { event: found.game.event, letters: found.code };
      setAsking(!found.over && !placeIn(to) && nobodyYet());
      history[instead ? "replaceState" : "pushState"]({ ...(!instead && { lobby: true }), ...to }, "", `/${found.code}`);
      setWhere({ at: "lobby", ...to, found });
      scrollTo(0, 0);
    },
    [me]
  );
  const toStart = useCallback((instead = false) => {
    setAsking(nobodyYet());
    history[instead ? "replaceState" : "pushState"]({ start: true }, "", DOOR);
    setWhere({ at: "start" });
  }, []);
  const toDoor = useCallback((left?: string) => {
    history.replaceState(null, "", DOOR);
    setWhere({ at: "door", left });
    setEvent(null);
  }, []);
  /** On their own, out of a room that couldn't be had or was left. */
  const alone = (g: Pick<GameOn, "event" | "league">, mode: "live" | "back" = "live") => {
    toDoor();
    play({ event: g.event, ...(g.league && g.league !== NFL && { league: g.league }), mode, teams: [], starts: 0, when: "" });
  };
  const leave = useCallback(() => {
    // Back to the door that's behind it; one opened by its address has none.
    if (history.state?.play) history.back();
    else {
      history.replaceState(null, "", lettersIn() ? DOOR : location.pathname + location.search);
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
    if (!list || event || where.at !== "door" || (rooms && !lobbies)) return null;
    const live = playable(list.live);
    const back = toPlay(list);
    // One you're in the middle of leads, if it can still be played.
    const saved = lastGame();
    const going = saved && (saved.mode === "live" ? live.find((c) => c.event === saved.event) : [...list.back, ours()].find((c) => c.event === saved.event));
    const soon = list.soon ? [list.soon] : [];
    const lead = going || [...live, ...soon, ...back].find((c) => c.event === held) || live[0] || soon[0] || back[0];
    const rest = (xs: Card[]) => xs.filter((c) => c.event !== lead.event);
    return { lead, going: going && saved ? pointsOf(saved.event, saved.mode) : null, live: rest(live), back: even(rest(back).slice(0, live.length ? 2 : 4)), next: rest(list.next).slice(0, live.length ? 2 : 3) };
  }, [list, event, held, where.at, rooms, lobbies]);
  if (event ? held : offer?.lead && offer.lead.event !== held) setHeld(event ? null : offer!.lead!.event);

  /* eslint-disable react-hooks/set-state-in-effect -- the one tap the link has already been */
  useEffect(() => {
    if (!bots || !offer?.lead) return;
    setBots(false);
    play(offer.lead);
  }, [bots, offer, play]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <MeContext value={me}>
      <div className="dark relative mx-auto min-h-[100svh] w-full max-w-[430px] bg-[#06080c]">
        {event ? (
          <Playing key={`${event}:${tries}`} event={event} league={league} card={card?.event === event ? card : null} me={me} onPlay={play} onLeave={leave} onRetry={() => setTries(tries + 1)} />
        ) : bots ? (
          <div data-door="bots" className="relative h-[100dvh] min-h-[520px] overflow-hidden">
            <Landing card={{ teams: [{ name: "", color: null }, { name: "", color: null }] }} gone={false} late />
          </div>
        ) : !rooms ? (
          <Shut me={me} here={!!here} onMe={onMe} list={list} offer={offer} onPlay={play} />
        ) : asking && (where.at === "lobby" || where.at === "start") ? (
          <WhoGoes
            me={me}
            onMe={onMe}
            title={where.at === "lobby" ? "Join" : "Start a private room"}
            into={where.at === "lobby" ? intoLobby(where, card, list, lobbies) : null}
            line={where.at === "lobby" && where.found?.full ? "That one’s full: another for the same game" : undefined}
            onGo={() => {
              // Full by its letters: into whichever the page puts them in, and not to a page that says it's full first.
              if (where.at === "lobby" && where.found?.full) {
                history.replaceState({ lobby: true }, "", `${DOOR}#join-${where.event}`);
                setWhere({ at: "lobby", event: where.event, found: where.found });
              }
              setAsking(false);
            }}
            onOver={() => toDoor()}
            onBack={() => (history.state?.lobby || history.state?.start ? history.back() : toDoor())}
          />
        ) : (
          <Suspense fallback={<div className="min-h-[100svh]" />}>
            {where.at === "room" ? (
              <RoomPage key={where.code} base={rooms} code={where.code} me={me} onMe={onMe} onDoor={toDoor} onAlone={alone} />
            ) : where.at === "lobby" ? (
              <JoinIn key={where.letters ?? where.event} letters={where.letters} found={where.found} base={rooms} event={where.event} game={cardGame(card, list, where.event)} none={!!list && !list.yet && !cardGame(card, list, where.event)} me={me} onMe={onMe} onDoor={toDoor} onParty={() => toStart(true)} onAlone={alone} />
            ) : where.at === "this" ? (
              <StartThis key={where.event} base={rooms} event={where.event} game={cardGame(card, list, where.event)} none={!!list && !list.yet && !cardGame(card, list, where.event)} me={me} here={!!here} onMe={onMe} onAgain={askAgain} onRoom={(code) => enter(code, true)} onDoor={toDoor} onAnother={() => toStart(true)} onAlone={alone} />
            ) : where.at === "start" ? (
              <Starting base={rooms} me={me} list={list} onBack={() => history.back()} onRoom={(code) => enter(code, true)} />
            ) : (
              <Coded
                base={rooms}
                ready={ready}
                here={here?.id ?? null}
                left={where.left}
                me={me}
                onMe={onMe}
                list={list}
                offer={offer}
                lobbies={lobbies}
                tonight={list && tonightOf(list, held)}
                onLobby={join}
                onPlay={play}
                onJoin={enter}
                onBack={rejoin}
                onOpen={joinOpen}
                onStart={() => {
                  if (me) writeMe(me);
                  toStart();
                }}
              />
            )}
          </Suspense>
        )}
      </div>
    </MeContext>
  );
}

/** What somebody new's told of the public room they're on their way into: ESPN's word on the game, and the rooms' on who's there. */
function intoLobby(to: { event: string; found?: FoundOpen }, card: Card | null, list: List | null, lobbies: Lobbies | null): Into {
  const c = cardOf(card, list, to.event);
  const over = !!list && !list.yet && !c;
  const is = lobbies?.on ? (lobbies.games[to.event] ?? { n: 0, faces: [] }) : null;
  return { card: c ?? (over ? (list.back.find((x) => x.event === to.event) ?? null) : null), game: to.found?.game, here: to.found?.here ?? is?.n, faces: to.found?.faces ?? is?.faces, over };
}
/** The game somebody's joining, from the card they tapped or, opened by its address, ESPN's list. */
function cardGame(card: Card | null, list: List | null, event: string) {
  const c = cardOf(card, list, event);
  return c ? gameOf(c) : null;
}
const cardOf = (card: Card | null, list: List | null, event: string) => (card?.event === event ? card : ([...(list?.live ?? []), ...(list?.next ?? [])].find((x) => x.event === event) ?? null));

const never = () => {};
/** The door with the rooms shut: playing alone, and not a word about a friend. */
function Shut(p: { me: Me | null; here: boolean; onMe: (m: Me) => void; list: List | null; offer: Offer | null; onPlay: (c: Card) => void }) {
  return <DoorPage {...p} rooms={false} lobbies={null} tonight={null} onLobby={never} code="" onCode={never} look={null} onJoin={never} onStart={never} />;
}

/** The door with the code first. */
function Coded({ base, ready, here, left, me, onMe, list, offer, lobbies, tonight, onLobby, onPlay, onJoin, onOpen, onBack, onStart }: { onBack: (b: Back) => void; /** The same for a public lobby, by its letters. */ onOpen: (found: FoundOpen, instead?: boolean) => void; /** Null while they're being asked about. */ lobbies: Lobbies | null; /** The games there's a lobby to be had for. */ tonight: Card[] | null; onLobby: (c: Card) => void; base: string; /** It's the door they're at: it's drawn first wherever they're going. */ ready: boolean; /** Whoever's signed in. */ here: string | null; /** The room they've just come out of. */ left?: string; me: Me | null; onMe: (m: Me) => void; list: List | null; offer: Offer | null; onPlay: (c: Card) => void; /** `instead`: in the door's own place, so Back isn't the door again. */ onJoin: (code: string, instead?: boolean) => void; onStart: () => void }) {
  const { code, setCode, back, look } = useCode(base);
  const backs = useBacks();
  useEffect(() => {
    // (On its way past the door to a room or a lobby, the last room's letters were asked about too; closed since, that's a wrong guess each time, and five shut a home out of all of them for a minute.)
    if (!ready) return;
    const at = left ?? lettersIn();
    // Over, as far as this phone saw: its letters aren't asked about, which counts as a wrong guess, and by its own address it's straight to its last page.
    const over = (c: string) => wasInTonight(c, Date.now()) && ((x) => !!x && isOver(x.night))(readNight(c));
    if (at && over(at)) return left ? undefined : onJoin(at, true);
    const was = at ? "" : lastRoom(Date.now());
    // One that's first on the page already (`backs`) needs no letters, nor asking about.
    if (was && backs.some((b) => b.id === was)) return;
    if (!was) setCode(at);
    else if (!over(was)) back(was);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the address's own letters, once: after that they're whoever's typing
  }, [ready]);
  // Its letters find nobody once it's over, and whoever was in it still has its last page. (Not as they come back out of it: they'd never be out.)
  useEffect(() => {
    if (!left && look && "why" in look && look.why === "none" && wasInTonight(tidy(code), Date.now())) onJoin(tidy(code), !!lettersIn());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it's known
  }, [look]);
  // A public lobby's letters in the address are a friend's link to where they are: straight in. Typed, there's what they are, and a tap.
  const open = look && "open" in look ? look.open : null;
  useEffect(() => {
    if (!left && open && open.code === lettersIn()) onOpen(open, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it's known
  }, [open]);
  const last = useLastNight(here);
  // A friends' room opened by its own address: whose it is, which game and what there is to do, before anything else (who.tsx). Whoever's been in it has the door, with a tap back to their place; and
  // letters that find nobody are the door's to say.
  const [linked, setLinked] = useState(true);
  const theirs = look && "found" in look ? look.found : null;
  const join = () => {
    writeNamed();
    if (me) writeMe(me);
    if (open) return onOpen(open);
    // Which game it's on, for whoever finds it full.
    if (theirs) writeRoom(code, { game: theirs.game, host: theirs.host.name });
    onJoin(tidy(code), linked && !!lettersIn());
  };
  if (ready && linked && !left && lettersIn() && !wasIn(lettersIn()) && (!look || theirs || open)) {
    const shut = theirs?.door === "no";
    return (
      <WhoGoes
        me={me}
        onMe={onMe}
        title={shut ? "Not just now" : "Join"}
        finding={!theirs}
        letters={theirs?.code}
        off={shut}
        line={!theirs ? undefined : shut ? "They aren’t letting new people in. Give them a shout" : theirs.full ? "It’s full, so on your own: the same questions" : theirs.door === "ask" ? `Asks ${theirs.host.name} first` : undefined}
        into={{ card: theirs && list ? cardOf(null, list, theirs.game.event) : null, game: theirs?.game, here: theirs?.here, ...(theirs && { host: { name: theirs.host.name, face: faceOf(theirs.host), colour: theirs.host.colour } }) }}
        onGo={join}
        onBack={() => {
          history.replaceState(null, "", DOOR);
          setLinked(false);
          setCode("");
        }}
      />
    );
  }
  return (
    <DoorPage
      rooms
      me={me}
      here={!!here}
      backs={backs.filter((b) => b.id !== tidy(code))}
      onBack={onBack}
      last={last && !backs.some((b) => b.id === last.letters) ? { teams: last.teams.map((t) => t[0]).join(" at "), open: () => onJoin(last.letters) } : null}
      onMe={onMe}
      list={list}
      offer={offer}
      onPlay={(c) => (lobbies?.on && c.mode !== "back" && lobbyFor(c.event, Date.now()) ? onLobby(c) : onPlay(c))}
      lobbies={lobbies}
      tonight={tonight ?? []}
      onLobby={onLobby}
      full={lobbies?.full && tonight?.length ? hourOf(new Date().setUTCHours(24, 0, 0, 0)) : undefined}
      code={code}
      onCode={setCode}
      look={look}
      onStart={onStart}
      onJoin={join}
    />
  );
}

const WHY = { lots: "That’s as many as can start from one place in a day. Somebody somewhere else can start this one.", "full-day": "We’re full for today. You can still play on your own.", signal: "No signal. Try again once it’s back." };
function Starting({ base, me, list, onBack, onRoom }: { base: string; me: Me | null; list: List | null; onBack: () => void; onRoom: (code: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const start = async (c: Card) => {
    if (busy) return;
    setBusy(c.event);
    setWhy(null);
    if (me) writeMe(me);
    const [{ gameOf }, key] = [await import("./room/start"), newKey()];
    const r = await openRoom(base, gameOf(c), key);
    if ("code" in r) {
      writeRoom(r.code, { key, game: gameOf(c), own: true });
      return onRoom(r.code);
    }
    setBusy(null);
    setWhy(WHY[r.why]);
    scrollTo(0, 0);
  };
  return <StartRoom list={list && { ...list, back: [...list.back.filter((c) => c.event !== KEPT), ours()] }} busy={busy} why={why} onBack={onBack} onPick={(c) => void start(c)} />;
}

/** Your points in a game you left, from what's kept: its answers that you've been told of. Nothing of the game is read for it. */
function pointsOf(event: string, mode: "live" | "back"): number | null {
  const s = readGame(event, mode);
  return s?.bank ?? null;
}

function Playing({ event, league, card, me, onPlay, onLeave, onRetry }: { onRetry: () => void; event: string; league: string; card: Card | null; me: Me | null; onPlay: (c: Card, instead?: boolean) => void; onLeave: () => void }) {
  // Opened by its address: as you left it, else live if it's on (use-game.ts finds out).
  const [wants] = useState<"live" | "back">(() => (card ? (card.mode === "back" ? "back" : "live") : readGame(event, "live") ? "live" : readGame(event, "back") || event === KEPT ? "back" : "live"));
  const { game, now, failed, trouble } = useGame(event, wants, league);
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
    const best = (l: List | null) => l?.live.find((c) => c.event !== event) ?? l?.soon ?? toPlay(l).find((c) => c.event !== event) ?? null;
    void readList(Date.now()).then((l) => on && setNext(best(l)), () => on && setNext(best(null)));
    top.current?.querySelector<HTMLElement>("[data-end]")?.focus();
    return () => {
      on = false;
    };
  }, [done, event]);
  const teams = card?.teams ?? game?.facts.sides.map((s) => ({ name: s.short, color: s.color, alt: s.alt })) ?? [{ name: "", color: null }, { name: "", color: null }];
  if (failed) return <Missing why={failed} league={league} event={event} starts={card?.starts || null} own={event === KEPT} onOwn={() => onPlay(ours(), true)} onRetry={onRetry} onLeave={onLeave} />;
  return (
    <LeagueContext value={league}>
    <div ref={top} data-playing={event} className="relative h-[100dvh] min-h-[520px] overflow-hidden">
      {game && !done && (
        <ShirtsContext value={shirtsOf(game.facts.sides, game.facts.people)}>
          <Game game={game} now={now} me={me} trouble={trouble} day={gameDay(game.facts.starts ?? now, now)} onLeave={onLeave} />
        </ShirtsContext>
      )}
      {game && done && <End game={game} now={now} me={me} next={next} onAgain={(c) => onPlay(c, true)} onDoor={onLeave} />}
      <Landing card={{ teams }} gone={landed && !!game} late={late && !game} />
    </div>
    </LeagueContext>
  );
}

/** Nothing came for it, or it hasn't begun: what there is instead. One that's about to begin opens by itself, so whoever's kept the page up is there for
 *  its first question. */
function Missing({ why, league, event, starts, own, onOwn, onRetry, onLeave }: { onRetry: () => void; /** `over`: it ended before they got here, and it's not a sport that's played back. */ why: "early" | "away" | "over"; league: string; event: string; starts: number | null; own: boolean; onOwn: () => void; onLeave: () => void }) {
  const c = ours();
  const early = why === "early";
  const again = useRef(onRetry);
  useEffect(() => {
    again.current = onRetry;
  });
  useEffect(() => {
    if (!early) return;
    let on = true;
    const look = () => document.visibilityState === "visible" && void readList(Date.now()).then((l) => on && l.live.some((x) => x.event === event) && again.current(), () => {});
    const id = window.setInterval(look, 15_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      on = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", look);
    };
  }, [early, event]);
  return (
    <main data-missing={why} className="flex min-h-[100svh] flex-col justify-end px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] text-white">
      <h1 className="type-title gl-54 text-balance">{early ? (starts ? `It starts at ${hourOf(starts).replace(" ", "\u00a0")}` : "It hasn’t started") : why === "over" ? "That one’s over" : "That one isn’t coming through"}</h1>
      <p className="gl-20 mb-6 mt-3 font-semibold leading-snug">{early ? `Keep this open and it begins by itself, at ${startWord(league)}. Or play this one till then.` : why === "over" ? "You can play this one instead." : own ? "Try again once there’s a signal." : "Its plays come from ESPN, and ESPN isn’t answering. You can play this one instead."}</p>
      {!own && <Bar data="own" title="Play" line={`${c.teams.map((t) => t.name).join(" at ")}, from the start`} onClick={onOwn} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />}
      <div className={`mt-1.5 grid gap-1.5 ${why === "away" ? "grid-cols-2" : ""}`}>
        {[...(why === "away" ? [["Try it again", onRetry] as const] : []), ["Pick another game", onLeave] as const].map(([say, run]) => (
          <button key={say} type="button" onClick={run} className="nd-press h-12 rounded-[3px] bg-white/[.14] text-row font-bold focus-visible:outline-2 focus-visible:outline-white">
            {say}
          </button>
        ))}
      </div>
    </main>
  );
}
