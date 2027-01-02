"use client";

// One game on the phone, from ESPN or from the page's own kept one, running (docs/PLAN-guests.md, slice 1): what's asked for and when, the clock,
// looking away and back, and what's kept. The game itself is alone.ts.
import { useEffect, useRef, useState } from "react";
import { LiveGame } from "../lib/sports/live";
import { readsSeasons } from "../lib/sports/pace-breaks";
import { Alone, fresh } from "./alone";
import { averages, linesOf, liveFetch, seasonOf, summary, troubleOf } from "./espn";
import { factsNow, factsOf, sidesOf, type Facts } from "./facts";
import { kept, KEPT } from "./kept";
import { keyOf, merge, onKept, readGame, writeGame } from "./keep";
import { isFootball, NFL, sportOf } from "./sports";
import type { Side } from "../new/sports/live-strip";

/** How often the day's scores are asked for while a game's on. */
const EVERY_MS = 10_000;
const TICK_MS = 100;
/** A sport that asks by what somebody makes a game asks nothing till that's here, and not for longer than this: without it the questions are about the teams alone. */
const SEASONS_MS = 6_000;

export type Trouble = "signal" | "plays" | null;
export interface Playing {
  game: Alone | null;
  now: number;
  /** It can't be had: nothing came for it, or it hasn't begun. */
  /** `over`: it ended before they got here, and its sport isn't played back. */
  failed: "away" | "early" | "over" | null;
  /** On now, but nothing's coming in. */
  trouble: Trouble;
}

/** `league`: null while nobody here knows whose game it is yet. */
export function useGame(event: string, wants: "live" | "back", league: string | null = NFL): Playing {
  const [game, setGame] = useState<Alone | null>(null);
  const [failed, setFailed] = useState<Playing["failed"]>(null);
  const [trouble, setTrouble] = useState<Trouble>(null);
  const [now, setNow] = useState(() => Date.now());
  const ref = useRef<Alone | null>(null);

  useEffect(() => {
    if (!league) return;
    let on = true;
    const keep = () => ref.current && writeGame(ref.current.save(Date.now()));
    let poller: LiveGame | null = null;
    const begin = (g: Alone) => {
      if (!on) return;
      ref.current = g;
      g.tapped = () => {
        keep();
        setNow(Date.now());
      };
      if (document.visibilityState !== "visible") g.hide(Date.now());
      setGame(g);
      setNow(Date.now());
    };
    const learn = (g: Alone, sides: Side[], year: number | null, less: Facts | null): void =>
      void averages(sides, year, less && linesOf(less), league).then(({ players, whole }) => {
        if (!on) return;
        g.learn(players);
        if (!whole) window.setTimeout(() => on && learn(g, sides, year, less), 20_000);
      });

    /** One that's over, from its first play; yours, as you left it. */
    const back = (facts: Facts, year: number | null) => {
      const g = new Alone({ facts, saved: readGame(event, "back") ?? fresh(event, "back", Date.now(), league), now: Date.now() });
      begin(g);
      learn(g, facts.sides, year, facts);
    };

    const run = async () => {
      if (event === KEPT && wants === "back") {
        const k = await kept();
        const g = new Alone({ facts: k.facts, averages: k.averages, saved: readGame(event, "back") ?? fresh(event, "back", Date.now()), now: Date.now() });
        return begin(g);
      }
      if (wants === "back") {
        const s = await summary(event, undefined, league);
        const facts = factsOf(event, s, league);
        if (!facts) throw new Error("no plays");
        return back(facts, seasonOf(s));
      }
      let sides: Side[] = [];
      let year: number | null = null;
      const saved = readGame(event, "live");
      /** Which answer the game has: an ask that failed brings none, and the one before isn't news (it would have had you caught up, and asked something, on the game as you left it). */
      let had: number | null = null;
      /** What everybody makes, in a sport that can't ask without it. */
      let seasons: "wait" | "asked" | "here" = readsSeasons(league) ? "wait" : "here";
      await new Promise<void>((done, fail) => {
        const g = (poller = new LiveGame({
          sport: sportOf(league)!,
          league,
          event,
          every: EVERY_MS,
          visible: () => document.visibilityState === "visible",
          ...liveFetch(event, (s) => {
            if (sides.length !== 2) sides = sidesOf(s);
            year ??= seasonOf(s);
          }, (c) => ref.current?.hear(c), league),
          onChange: (x) => {
            if (!on) return;
            const at = Date.now();
            setTrouble((was) => troubleOf(x, was));
            const news = x.asOf !== had;
            had = x.asOf;
            if (ref.current) return !news ? undefined : ref.current.take(factsNow(x, sides, league), { over: x.final, off: x.status === "post" && !x.final, now: at });
            if (x.asOf == null) return x.failures ? fail(new Error(x.lastError ?? "")) : undefined;
            if (x.status === "pre") return done(setFailed("early"));
            // Over before you ever came in: it's one to play back, in a sport that is.
            if (x.status === "post" && !saved) {
              x.stop();
              if (!isFootball(league)) return done(setFailed("over"));
              void summary(event, undefined, league).then((s) => { const f = factsOf(event, s, league); if (f) back(f, year); else fail(new Error("no plays")); }, fail);
              return done();
            }
            const go = (now: number) => {
              const g = new Alone({ facts: factsNow(x, sides, league), saved: saved ?? fresh(event, "live", now, league), now });
              g.take(factsNow(x, sides, league), { over: x.final, off: x.status === "post" && !x.final, now });
              return g;
            };
            if (seasons === "here") {
              const g = go(at);
              begin(g);
              learn(g, sides, year, null);
              return done();
            }
            if (seasons === "asked") return;
            seasons = "asked";
            const ask = averages(sides, year, null, league);
            void Promise.race([ask, new Promise<null>((r) => setTimeout(r, SEASONS_MS, null))]).then((got) => {
              if (!on || ref.current) return;
              seasons = "here";
              const g = go(Date.now());
              if (got) g.learn(got.players);
              begin(g);
              if (!got?.whole) learn(g, sides, year, null);
              done();
            });
          },
        }));
        g.start();
      });
    };
    run().catch(() => on && setFailed("away"));

    // ---- the clock, and what's kept ----
    let version = -1;
    let second = 0;
    const timer = window.setInterval(() => {
      const g = ref.current;
      if (!g) return;
      const at = Date.now();
      g.tick(at);
      const s = Math.floor(at / 1000);
      if (g.version === version && (g.mode === "back" || s === second)) return;
      if (g.version !== version) keep();
      [version, second] = [g.version, s];
      setNow(at);
    }, TICK_MS);
    const seen = () => {
      const g = ref.current;
      const visible = document.visibilityState === "visible";
      if (g && visible) {
        // Another tab may have gone on with it.
        merge(g.saved, readGame(event, g.mode));
        g.show(Date.now());
        // Drawn at once, by how old it is now.
        setNow(Date.now());
      } else if (g) {
        g.hide(Date.now());
        keep();
      }
      poller?.visibilityChanged();
    };
    const signal = () => {
      if (navigator.onLine === false) setTrouble("signal");
      else poller?.again();
    };
    document.addEventListener("visibilitychange", seen);
    addEventListener("pagehide", keep);
    addEventListener("online", signal);
    addEventListener("offline", signal);
    const other = (["live", "back"] as const).map((mode) =>
      onKept(keyOf(event, mode), () => {
        const g = ref.current;
        if (g?.mode === mode && merge(g.saved, readGame(event, mode))) g.changed(Date.now());
      })
    );
    return () => {
      on = false;
      keep();
      ref.current = null;
      poller?.stop();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", seen);
      removeEventListener("pagehide", keep);
      removeEventListener("online", signal);
      removeEventListener("offline", signal);
      other.forEach((f) => f());
    };
  }, [event, wants, league]);

  return { game, now, failed, trouble };
}
