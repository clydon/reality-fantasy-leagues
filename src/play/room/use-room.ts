"use client";

// One room on this phone (docs/PLAN-guests.md, "A room"): the line to it (link.ts), its game read from ESPN as playing alone reads one, the two
// put together once it starts (together.ts), and what's kept so a reload, a call or a locked phone is back in the same seat.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { LiveGame } from "../../lib/sports/live";
import { usualBehind } from "../../new/watch/kept";
import type { ProjectedPlayer } from "../../lib/sports/projections";
import type { Side } from "../../new/sports/live-strip";
import { averages, linesOf, liveFetch, seasonOf, summary, teamPages, troubleOf } from "../espn";
import { factsNow, factsOf, sidesOf, type Facts } from "../facts";
import { kept, KEPT } from "../kept";
import { readRoom, writeRoom, type Me } from "../keep";
import { dealtFace } from "../../lib/faces";
import { calledOf } from "../me";
import { isFootball, NFL, sportOf } from "../sports";
import type { Trouble } from "../use-game";
import { RoomLink } from "./link";
import { listOf, pacedOf } from "./questions";
import { Together } from "./together";
import { menOf, type Man } from "./along";
import { dealt, poolOf, written, type Pool } from "./trivia";

const EVERY_MS = 10_000;
const TICK_MS = 100;
/** What its players make a game is worth this wait before it starts; the questions are about the teams alone without. */
const AVERAGES_MS = 6_000;
/** The curtain parts on the game this long after it starts. */
const PART_MS = 700;

export type BoxTeam = { team?: { id?: string | number }; statistics?: { name?: string; displayValue?: string }[] };
export interface InRoom {
  link: RoomLink;
  game: Together | null;
  now: number;
  trouble: Trouble;
  /** The game's read, so it can be started. */
  ready: boolean;
  /** It can't be had: ESPN isn't answering. */
  away: boolean;
  /** What ESPN says of tonight's game, once it's been asked: when it starts and who's in it; and whether it's begun. */
  facts: Facts | null;
  begun: boolean;
  /** ESPN's own count of each side's game as of its newest answer: exact, and not for a phone whose television's behind. */
  box: () => BoxTeam[] | null;
  /** This season's numbers for tonight's players, for the lobby's trivia; null till ESPN's said. */
  pool: Pool | null;
  /** Who there is to pick tonight, off the same pages; none till they're here. */
  men: Man[];
  start: () => void;
  /** Another name, after one that wouldn't do. */
  rename: (me: Me) => void;
}
/** Which season a day's in: one's named for the year it began. */
const seasonOfDay = (ms: number | null) => (ms ? ((d) => d.getUTCFullYear() - (d.getUTCMonth() < 6 ? 1 : 0))(new Date(ms)) : null);
export const joiningOf = (me: Me | null, key: string) => ({ key, name: calledOf(me), face: me?.face ?? dealtFace(key), colour: me?.colour ?? "#5089c9", auto: !me?.name.trim() });

export function useRoom(base: string, code: string, me: Me | null): InRoom {
  const [link] = useState(() => {
    // Its key's kept before it's ever used, so a reload in the middle of getting in is the same phone.
    writeRoom(code, {});
    return new RoomLink(base, code, joiningOf(me, readRoom(code).key));
  });
  const [game, setGame] = useState<Together | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // (What's drawn is read straight off the line. Two messages in one millisecond are one `now`, and React lets a draw go that has nothing new in it, with whatever should have come of it: the game never began.)
  const [, anew] = useReducer((n: number) => n + 1, 0);
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [ready, setReady] = useState(false);
  const [away, setAway] = useState(false);
  const [pool, setPool] = useState<Pool | null>(null);
  const [facts, setFacts] = useState<Facts | null>(null);
  const boxed = useRef<BoxTeam[] | null>(null);
  const box = useCallback(() => boxed.current, []);
  const [pages, setPages] = useState<Parameters<typeof menOf>[0]>([]);
  /** Its plays have begun, by this phone's own look at them. */
  const [begun, setBegun] = useState(false);
  const ref = useRef<Together | null>(null);
  const again = useRef<(() => void) | null>(null);
  const read = useRef<{ facts: Facts | null; averages: ProjectedPlayer[]; pool: Pool | null }>({ facts: null, averages: [], pool: null });

  // The line, and the clock everything's drawn by.
  useEffect(() => {
    link.start(() => (setNow(Date.now()), anew()));
    let [version, second] = [-1, 0];
    const timer = window.setInterval(() => {
      const at = Date.now();
      const g = ref.current;
      g?.tick(at);
      const s = Math.floor(at / 1000);
      if ((g?.version ?? 0) === version && s === second) return;
      [version, second] = [g?.version ?? 0, s];
      setNow(at);
      anew();
    }, TICK_MS);
    const seen = () => {
      const g = ref.current;
      const visible = document.visibilityState === "visible";
      if (g) {
        g[visible ? "show" : "hide"](Date.now());
        // Drawn at once, by how old it is now.
        if (visible) setNow(Date.now());
      } else {
        if (visible) link.now();
        link.send({ k: "away", on: !visible });
      }
    };
    const signal = () => setTrouble((t) => (navigator.onLine === false ? "signal" : t === "signal" ? null : t));
    document.addEventListener("visibilitychange", seen);
    addEventListener("online", signal);
    addEventListener("offline", signal);
    return () => {
      // The page has gone on to something else, by Back as by Leave, and that's leaving: only closed it, Back had them standing in the lobby for the rest ten minutes more. (A page that's
      // closed or loaded again never gets here, and is the same seat when it's back.)
      link.stop(true);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", seen);
      removeEventListener("online", signal);
      removeEventListener("offline", signal);
    };
  }, [link]);

  const on = link.s.meta?.game;
  const [event, mode, league] = [on?.event ?? null, on?.mode ?? null, on?.league ?? NFL];
  const started = link.s.meta?.started ?? null;
  const begin = useCallback(() => {
    const { facts, averages: a, pool } = read.current;
    if (ref.current || !facts || !mode) return;
    const k = readRoom(code);
    const g = new Together({ facts, averages: a, pool, link, mine: k.mine, mode, now: Date.now() });
    g.kept = () => writeRoom(code, { mine: g.mine });
    g.tapped = () => setNow(Date.now());
    // Somebody's television runs as far behind live as it did the last time (new/watch/kept.ts): what they put it to then, on any page here.
    if (g.placed && !k.mine.last && !k.mine.behind && usualBehind("game")) g.setBehind(usualBehind("game") / 1_000, Date.now());
    if (document.visibilityState !== "visible") g.hide(Date.now());
    ref.current = g;
    setGame(g);
  }, [code, link, mode]);

  // The game: read as you come in, so it can start on the instant.
  useEffect(() => {
    if (!event || !mode) return;
    let live = true;
    let poller: LiveGame | null = null;
    // Either page not here, and there's nobody from one side to ask about: asked for again, for the lobby's sake and half-time's.
    // (It's football's players it's about, and what's played beside the calls is football's too: room.tsx.)
    const trivia = (sides: Side[], year: number | null, tries = 0): void =>
      isFootball(league) ? void teamPages(sides, year, league).then((p) => {
        if (!live) return;
        setPages(p);
        if (p.every((x) => x)) {
          const x = poolOf(p);
          read.current.pool = x.length ? x : null;
          if (ref.current) ref.current.pool = read.current.pool;
          setPool(read.current.pool);
        } else if (tries < 6) window.setTimeout(() => live && trivia(sides, year, tries + 1), 15_000);
      }) : undefined;
    const learn = (sides: Side[], year: number | null, less: Facts | null) =>
      averages(sides, year, less && linesOf(less), league).then(({ players, whole }) => {
        if (!live) return;
        read.current.averages = players;
        ref.current?.learn(players);
        // One team's page not here, and nothing's asked about anybody on it: asked for again.
        if (!whole) window.setTimeout(() => live && void learn(sides, year, less), 20_000);
      });
    const patient = (p: Promise<unknown>) => Promise.race([p, new Promise((r) => setTimeout(r, AVERAGES_MS))]);
    const run = async () => {
      if (mode === "back") {
        if (event === KEPT) {
          const k = await kept();
          read.current = { ...read.current, facts: k.facts, averages: k.averages };
          setFacts(k.facts);
          trivia(k.facts.sides, seasonOfDay(k.facts.starts));
        } else {
          const s = await summary(event, undefined, league);
          const facts = factsOf(event, s, league);
          if (!facts) throw new Error("no plays");
          read.current.facts = facts;
          setFacts(facts);
          trivia(facts.sides, seasonOf(s));
          await patient(learn(facts.sides, seasonOf(s), facts));
        }
        if (live) setReady(true);
        return;
      }
      let sides: Side[] = [];
      let year: number | null = null;
      let asked = false;
      let had: number | null = null;
      poller = new LiveGame({
        sport: sportOf(league)!,
        league,
        event,
        every: EVERY_MS,
        visible: () => document.visibilityState === "visible",
        ...liveFetch(event, (s) => {
          if (sides.length !== 2) sides = sidesOf(s);
          year ??= seasonOf(s);
          boxed.current = (s.boxscore as { teams?: BoxTeam[] } | undefined)?.teams ?? null;
        }, (c) => ref.current?.hear(c), league),
        onChange: (x) => {
          if (!live) return;
          // ESPN or the whole line? The room's the one to ask: no answer from it either, and it's no signal.
          if (x.failures) link.now();
          setTrouble((was) => troubleOf(x, was));
          if (x.asOf == null) return void (x.failures > 2 && setAway(true));
          setAway(false);
          // An ask that failed brings nothing, and the answer before it isn't news.
          if (x.asOf === had) return;
          had = x.asOf;
          const facts = factsNow(x, sides, league);
          read.current.facts = facts;
          setFacts((had) => (had?.starts === facts.starts && had?.sides.length === facts.sides.length && had?.total === facts.total && had?.injuries.length === facts.injuries.length ? had : facts));
          setBegun(x.status !== "pre");
          if (!asked && sides.length === 2) {
            asked = true;
            trivia(sides, year);
            void patient(learn(sides, year, null)).then(() => live && setReady(true));
          }
          ref.current?.take(facts, { over: x.final, off: x.status === "post" && !x.final, now: Date.now() });
        },
      });
      poller.start();
      const p = poller;
      again.current = () => p.again();
    };
    const go = () =>
      run().catch(() => {
        if (!live) return;
        setAway(true);
        window.setTimeout(() => live && void go(), 15_000);
      });
    void go();
    const seen = () => poller?.visibilityChanged();
    document.addEventListener("visibilitychange", seen);
    return () => {
      live = false;
      poller?.stop();
      document.removeEventListener("visibilitychange", seen);
    };
  }, [event, mode, league, link]);

  // The line's back: so are the plays, at once and not when the next look at them was due.
  const lost = link.way === "lost";
  const dark = useRef(false);
  useEffect(() => {
    if (lost) dark.current = true;
    else if (dark.current) {
      dark.current = false;
      again.current?.();
    }
  }, [lost]);

  // The host's phone deals the lobby's trivia, by what each is about: every phone writes it out from its own numbers.
  const [quizless, joined] = [!!link.s.meta && !link.s.quiz && link.s.meta.started == null, link.way === "in"];
  // In a public lobby anybody's does, and a phone that can't make sense of what's been dealt says what it would ask (room.ts `deal`).
  const dealtIds = link.s.quiz?.ids.join() ?? "";
  const nonsense = useMemo(() => link.open && started == null && !!pool && !!dealtIds && ((ids) => ids.filter((id) => !written(id, pool)).length * 2 > ids.length)(dealtIds.split(",")), [link.open, started, pool, dealtIds]);
  useEffect(() => {
    if (!pool || !(quizless || nonsense) || !joined || !(link.host || link.open)) return;
    const ids = dealt(pool, code);
    if (ids.length >= 3) link.send({ k: "quiz", ids });
  }, [pool, quizless, nonsense, joined, link, code]);

  // And it starts itself: each phone says so as its plays do, in its own time, till enough of them have (room.ts `begun`).
  const open = link.open;
  useEffect(() => {
    if (!open || !begun || started != null || !joined) return;
    const id = window.setTimeout(() => link.send({ k: "start" }), Math.random() * (link.s.who.length > 1 ? 4_000 : 0));
    return () => window.clearTimeout(id);
  }, [open, begun, started, joined, link]);

  // It begins on every phone at the room's own instant, under the count.
  useEffect(() => {
    if (started == null || !ready) return;
    const id = window.setTimeout(begin, Math.max(0, started - PART_MS - link.time()));
    return () => window.clearTimeout(id);
  }, [started, ready, begin, link]);

  const start = useCallback(() => {
    const { facts, averages: a } = read.current;
    if (!facts || !mode) return;
    link.send({ k: "start", ...(mode === "back" && listOf(facts, a, pacedOf(link, link.time()))) });
  }, [link, mode]);
  const rename = useCallback((m: Me) => link.rename(joiningOf(m, readRoom(code).key)), [link, code]);
  const hurt = facts?.injuries;
  const men = useMemo(() => menOf(pages, new Set((hurt ?? []).filter((x) => /^(out|injured reserve|ir|doubtful|suspended|pup)/i.test(x.status)).map((x) => x.id))), [pages, hurt]);
  return { link, game, now, trouble, ready, away, facts, begun, box, pool, men, start, rename };
}
