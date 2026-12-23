"use client";

// One room on this phone (docs/PLAN-guests.md, "A room"): the line to it (link.ts), its game read from ESPN as playing alone reads one, the two
// put together once it starts (together.ts), and what's kept so a reload, a call or a locked phone is back in the same seat.
import { useCallback, useEffect, useRef, useState } from "react";
import { LiveGame } from "../../lib/sports/live";
import type { ProjectedPlayer } from "../../lib/sports/projections";
import type { Side } from "../../new/sports/live-strip";
import { averages, linesOf, liveFetch, seasonOf, summary } from "../espn";
import { factsNow, factsOf, sidesOf, type Facts } from "../facts";
import { kept, KEPT } from "../kept";
import { readRoom, writeRoom, type Me } from "../keep";
import { quick } from "../me";
import { football, LEAGUE } from "../sports";
import type { Trouble } from "../use-game";
import { RoomLink } from "./link";
import { listOf } from "./questions";
import { Together } from "./together";

const EVERY_MS = 10_000;
const TICK_MS = 100;
/** What its players make a game is worth this wait before it starts; the questions are about the teams alone without. */
const AVERAGES_MS = 6_000;
/** The curtain parts on the game this long after it starts. */
const PART_MS = 700;

export interface InRoom {
  link: RoomLink;
  game: Together | null;
  now: number;
  trouble: Trouble;
  /** The game's read, so it can be started. */
  ready: boolean;
  /** It can't be had: ESPN isn't answering. */
  away: boolean;
  start: () => void;
  /** Another name, after one that wouldn't do. */
  rename: (me: Me) => void;
}
export const joiningOf = (me: Me | null, key: string) => ({ key, name: me?.name.trim() || quick(me?.animal ?? "owl"), animal: me?.animal ?? "owl", colour: me?.colour ?? "#5089c9", auto: !me?.name.trim() });

export function useRoom(base: string, code: string, me: Me | null): InRoom {
  const [link] = useState(() => {
    // Its key's kept before it's ever used, so a reload in the middle of getting in is the same phone.
    writeRoom(code, {});
    return new RoomLink(base, code, joiningOf(me, readRoom(code).key));
  });
  const [game, setGame] = useState<Together | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [ready, setReady] = useState(false);
  const [away, setAway] = useState(false);
  const ref = useRef<Together | null>(null);
  const read = useRef<{ facts: Facts | null; averages: ProjectedPlayer[] }>({ facts: null, averages: [] });

  // The line, and the clock everything's drawn by.
  useEffect(() => {
    link.onChange = () => setNow(Date.now());
    link.start();
    let [version, second] = [-1, 0];
    const timer = window.setInterval(() => {
      const at = Date.now();
      const g = ref.current;
      g?.tick(at);
      const s = Math.floor(at / 1000);
      if ((g?.version ?? 0) === version && s === second) return;
      [version, second] = [g?.version ?? 0, s];
      setNow(at);
    }, TICK_MS);
    const seen = () => {
      const g = ref.current;
      const visible = document.visibilityState === "visible";
      if (g) g[visible ? "show" : "hide"](Date.now());
      else {
        if (visible) link.now();
        link.send({ k: "away", on: !visible });
      }
    };
    const signal = () => setTrouble((t) => (navigator.onLine === false ? "signal" : t === "signal" ? null : t));
    document.addEventListener("visibilitychange", seen);
    addEventListener("online", signal);
    addEventListener("offline", signal);
    return () => {
      link.onChange = null;
      link.stop();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", seen);
      removeEventListener("online", signal);
      removeEventListener("offline", signal);
    };
  }, [link]);

  const on = link.s.meta?.game;
  const [event, mode] = [on?.event ?? null, on?.mode ?? null];
  const started = link.s.meta?.started ?? null;
  const begin = useCallback(() => {
    const { facts, averages: a } = read.current;
    if (ref.current || !facts || !mode) return;
    const k = readRoom(code);
    const g = new Together({ facts, averages: a, link, mine: k.mine, mode, now: Date.now() });
    g.kept = () => writeRoom(code, { mine: g.mine });
    g.tapped = () => setNow(Date.now());
    if (document.visibilityState !== "visible") g.hide(Date.now());
    ref.current = g;
    setGame(g);
  }, [code, link, mode]);

  // The game: read as you come in, so it can start on the instant.
  useEffect(() => {
    if (!event || !mode) return;
    let live = true;
    let poller: LiveGame | null = null;
    const learn = (sides: Side[], year: number | null, less: Facts | null) =>
      averages(sides, year, less && linesOf(less)).then((a) => {
        if (!live) return;
        read.current.averages = a;
        ref.current?.learn(a);
        // Without them the questions are about the teams alone: asked for again.
        if (!a.length) window.setTimeout(() => live && void learn(sides, year, less), 20_000);
      });
    const patient = (p: Promise<unknown>) => Promise.race([p, new Promise((r) => setTimeout(r, AVERAGES_MS))]);
    const run = async () => {
      if (mode === "back") {
        if (event === KEPT) {
          const k = await kept();
          read.current = { facts: k.facts, averages: k.averages };
        } else {
          const s = await summary(event);
          const facts = factsOf(event, s);
          if (!facts) throw new Error("no plays");
          read.current.facts = facts;
          await patient(learn(facts.sides, seasonOf(s), facts));
        }
        if (live) setReady(true);
        return;
      }
      let sides: Side[] = [];
      let year: number | null = null;
      let asked = false;
      poller = new LiveGame({
        sport: football,
        league: LEAGUE,
        event,
        every: EVERY_MS,
        visible: () => document.visibilityState === "visible",
        fetch: liveFetch(event, (s) => {
          if (sides.length !== 2) sides = sidesOf(s);
          year ??= seasonOf(s);
        }),
        onChange: (x) => {
          if (!live) return;
          setTrouble(x.failures < 2 ? null : navigator.onLine === false ? "signal" : "plays");
          if (x.asOf == null) return void (x.failures > 2 && setAway(true));
          setAway(false);
          const facts = factsNow(x, sides);
          read.current.facts = facts;
          if (!asked && sides.length === 2) {
            asked = true;
            void patient(learn(sides, year, null)).then(() => live && setReady(true));
          }
          ref.current?.take(facts, { over: x.final, off: x.status === "post" && !x.final, now: Date.now() });
        },
      });
      poller.start();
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
  }, [event, mode]);

  // It begins on every phone at the room's own instant, under the count.
  useEffect(() => {
    if (started == null || !ready) return;
    const id = window.setTimeout(begin, Math.max(0, started - PART_MS - link.time()));
    return () => window.clearTimeout(id);
  }, [started, ready, begin, link]);

  const start = useCallback(() => {
    const { facts, averages: a } = read.current;
    if (!facts || !mode) return;
    link.send({ k: "start", ...(mode === "back" && listOf(facts, a)) });
  }, [link, mode]);
  const rename = useCallback((m: Me) => link.rename(joiningOf(m, readRoom(code).key)), [link, code]);
  return { link, game, now, trouble, ready, away, start, rename };
}
