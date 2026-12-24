"use client";

// The league Games tab's lab (docs/design-round/league-games-spec.md): the tab three ways beside today's, on a made-up couch at a dozen moments, and working:
// pick what's due, open a friend's week, start a game, show the scores, go back. Local development only (its route refuses anything else); nothing here
// reads or writes anything, and no production screen links here. Bundled as a page to tap through by scripts/dev-test/league-games-static.js.
//
//   ?way=table|sheet|rooms|today   &at=<a moment, couch.ts WORLDS>|casey|places
//   &go=week:15 · pair:riley:15 · season · picks · start · start:squares · ask   open on that
//   &room=play|did|season   &step=sent|opens|in|wins|after   &place=league|home|games&n=before|on|over   &bar=0 (no switcher, for a picture)

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast, ToastHost } from "../../ui/toast";
import { WORLDS, type Season } from "./couch";
import { AskSheet, StartSheet, type Kind } from "./start";
import { begun, gamesOf, type Night, type Playing, type World } from "./model";
import { Joiner, STEPS, type Step } from "./joiner";
import { GamesPageLike, HomeLike, type Pics, type Place } from "./places";
import { LeagueTop, TabBar, type Doing, type Go } from "./parts";
import { PairPage, PicksPage, SeasonPage, WeekPage } from "./pages";
import { PairInRooms, PairOnSheet, RoomsTab, SheetTab, TableTab, type Room } from "./ways";

export type Way = "today" | "sheet" | "rooms" | "table";
export const WAYS: { key: Way; name: string; says: string }[] = [
  { key: "today", name: "Today", says: "" },
  { key: "table", name: "Us", says: "How we’re all doing, and what’s on." },
  { key: "sheet", name: "One sheet", says: "Everybody’s picks on one sheet." },
  { key: "rooms", name: "Three rooms", says: "Play, how we did, the season." },
];
type Q = Record<string, string | undefined>;
const goOf = (s: string | undefined): Go | null => {
  const [to, a, b] = (s ?? "").split(":");
  if (to === "week") return { to, round: a };
  if (to === "pair") return { to, who: a, round: b ?? null };
  if (to === "season" || to === "picks" || to === "start") return { to };
  if (to === "ask") return { to, night: a ?? "" };
  return null;
};

/** What you've done here since it opened, over the world as it came. */
interface Mine {
  picks: Record<string, string | null>;
  playing: Playing[];
  in: Record<string, boolean>;
  joined: string[];
  shown: string[];
}
const NONE: Mine = { picks: {}, playing: [], in: {}, joined: [], shown: [] };
function withMine(w: World, m: Mine): World {
  const changed = Object.keys(m.picks);
  const held = w.held.filter((id) => !m.shown.includes(id));
  return {
    ...w,
    picks: [...w.picks.filter((p) => p.who !== w.you || !changed.includes(p.game)), ...changed.flatMap((game) => (m.picks[game] ? [{ who: w.you, game, side: m.picks[game]! }] : []))],
    nights: w.nights.map((n): Night => (m.in[n.id] === undefined ? n : { ...n, in: m.in[n.id] ? [...n.in.filter((x) => x !== w.you), w.you] : n.in.filter((x) => x !== w.you) })),
    playing: [...m.playing, ...w.playing.map((x) => (m.joined.includes(x.id) ? { ...x, join: undefined, who: [...x.who, w.you], says: x.icon === "s-squares" ? "You’re in. Take your squares" : "You’re in" } : x))],
    held,
  };
}

export function Lab({ season, q, today, pics, story }: { season: Season; q: Q; /** Today's tab, a picture of it on this same couch. */ today?: string; /** Home and the Games page, the same. */ pics?: Pics; /** Where the round's story is. */ story?: string }) {
  const [way, setWay] = useState<Way>((q.way as Way) ?? "table");
  const [at, setAt] = useState(q.at ?? "tonight");
  const [step, setStep] = useState<Step>((q.step as Step) ?? "sent");
  const [room, setRoom] = useState<Room>((q.room as Room) ?? "play");
  const [place, setPlace] = useState<Place>((q.place as Place) ?? "league");
  const [moment, setMoment] = useState(q.n ?? "before");
  const opened = goOf(q.go);
  const [pages, setPages] = useState<Go[]>(opened && !["start", "ask"].includes(opened.to) ? [opened] : []);
  const [sheet, setSheet] = useState<Go | null>(opened && ["start", "ask"].includes(opened.to) ? opened : null);
  const [mine, setMine] = useState<Mine>(NONE);
  const worldKey = at === "casey" ? "super" : at === "places" ? (moment === "on" ? "on" : moment === "over" ? "morning" : "tonight4") : at;
  const base = useMemo(() => {
    if (worldKey === "tonight4") {
      // The regulars on the Thursday, before it starts: what the card says in its three places.
      const w = WORLDS.find((x) => x.key === "on")!.make(season);
      return { ...w, nights: [{ ...w.nights[0], state: "before" as const, points: undefined, score: undefined }], now: "2026-12-24T17:30:00-05:00", due: { round: "16", by: "8:15 PM tonight" } };
    }
    return (WORLDS.find((x) => x.key === worldKey) ?? WORLDS[0]).make(season);
  }, [season, worldKey]);
  const w = useMemo(() => withMine(base, mine), [base, mine]);
  const page = pages[pages.length - 1] ?? null;
  const tops = useRef<number[]>([]);

  // The phone's own Back goes back a page here too.
  const back = useCallback(() => {
    if (window.history.state?.lg) window.history.back();
    else setPages((p) => p.slice(0, -1));
  }, []);
  useEffect(() => {
    const pop = () => setPages((p) => p.slice(0, -1));
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  // A page opens at its top; Back finds the tab where you left it.
  const depth = pages.length;
  const was = useRef(depth);
  useEffect(() => {
    if (was.current === depth) return;
    window.scrollTo(0, depth > was.current ? 0 : (tops.current[depth] ?? 0));
    was.current = depth;
  }, [depth]);

  const doing: Doing = {
    go: (g) => {
      if (g.to === "start" || g.to === "ask") return setSheet(g);
      if (g.to === "game") return toast.quiet("Opens the game’s own page, as today");
      if (g.to === "play") return toast.quiet("Opens that game’s own page, as today");
      tops.current[pages.length] = window.scrollY;
      try {
        window.history.pushState({ lg: true }, "");
      } catch {
        // A page that may not touch its history: the arrow still works.
      }
      setPages((p) => [...p, g]);
    },
    back,
    show: (ids) => {
      setMine((m) => ({ ...m, shown: [...m.shown, ...ids] }));
      toast(ids.length > 1 ? `${ids.length} scores shown` : "Score shown", { undo: () => setMine((m) => ({ ...m, shown: m.shown.filter((x) => !ids.includes(x)) })), label: "Hide again" });
    },
    join: (id) => {
      const on = !(w.nights.find((n) => n.id === id)?.in.includes(w.you) ?? false);
      setMine((m) => ({ ...m, in: { ...m.in, [id]: on } }));
      toast(on ? "You’re in" : "You’re out", { undo: () => setMine((m) => ({ ...m, in: { ...m.in, [id]: !on } })) });
    },
    joinGame: (id) => {
      setMine((m) => ({ ...m, joined: [...m.joined, id] }));
      toast("You’re in", { undo: () => setMine((m) => ({ ...m, joined: m.joined.filter((x) => x !== id) })) });
    },
  };
  const pick = (game: string, side: string | null) => setMine((m) => ({ ...m, picks: { ...m.picks, [game]: side } }));
  const favorites = () => {
    const round = w.due?.round;
    const open = round ? gamesOf(w, round).filter((g) => !begun(w, g) && !w.picks.some((p) => p.who === w.you && p.game === g.id)) : [];
    const took = Object.fromEntries(open.map((g) => [g.id, g.fav?.team ?? g.home]));
    setMine((m) => ({ ...m, picks: { ...m.picks, ...took } }));
    toast(`Picked the favorite in ${open.length} games`, { undo: () => setMine((m) => ({ ...m, picks: { ...m.picks, ...Object.fromEntries(open.map((g) => [g.id, null])) } })) });
  };
  const start = (k: Kind, game: string | null, alone: boolean) => {
    const id = `new-${k.id}`;
    const says = k.id === "squares" ? "Take your squares" : k.id === "fantasy" || k.id === "draft" || k.id === "three" || k.id === "best" || k.id === "blade" ? "Nobody’s drafted yet" : "Nobody’s picked yet";
    setMine((m) => ({ ...m, playing: [{ id, icon: k.icon, name: k.name, length: k.length, on: game ?? undefined, who: [w.you], says: alone ? "Just you" : says }, ...m.playing.filter((x) => x.id !== id)] }));
    setSheet(null);
    toast(`${k.name} is on`, { undo: () => setMine((m) => ({ ...m, playing: m.playing.filter((x) => x.id !== id) })) });
    if (way === "rooms") setRoom("play");
  };

  const reset = () => (setPages([]), setSheet(null), setMine(NONE), window.scrollTo(0, 0));
  const world = WORLDS.find((x) => x.key === at);
  const bar = q.bar !== "0";
  const shown = way === "today" ? "today" : at === "casey" ? "casey" : at === "places" ? "places" : "tab";
  const pairRound = page?.to === "pair" ? (page.round ?? w.cols.find((c) => c.rounds)?.rounds?.[0] ?? w.rounds[w.rounds.length - 1].key) : null;
  return (
    <div style={{ ["--lab-top" as string]: bar ? "52px" : "0px" }}>
      {bar && (
        <div className="nd-fixed-x fixed top-0 z-[60] flex h-[52px] gap-1.5 border-b border-border bg-panel-menu p-1.5" data-switcher>
          <select aria-label="Which way" value={way} onChange={(e) => (setWay(e.target.value as Way), reset())} className="h-10 min-w-0 flex-1 rounded-[3px] bg-secondary px-2 text-row font-bold">
            {WAYS.map((x) => (
              <option key={x.key} value={x.key}>
                {x.name}
              </option>
            ))}
          </select>
          <select aria-label="Which moment" value={at} disabled={way === "today"} onChange={(e) => (setAt(e.target.value), setStep("sent"), setRoom("play"), reset())} className="h-10 min-w-0 flex-[1.3] rounded-[3px] bg-secondary px-2 text-row font-bold disabled:opacity-40">
            {WORLDS.map((x) => (
              <option key={x.key} value={x.key}>
                {x.name}
              </option>
            ))}
            <option value="casey">Casey joins one game</option>
            <option value="places">The watch along’s card</option>
          </select>
          {story && (
            <a href={story} className="grid h-10 flex-none place-items-center rounded-[3px] px-2.5 text-row font-bold underline underline-offset-[3px]">
              Story
            </a>
          )}
        </div>
      )}
      <div style={{ paddingTop: bar ? 52 : 0 }} data-lab={`${way}-${at}`}>
        {shown === "today" &&
          (today ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture of what's live, on the same made-up couch
            <img src={today} alt="Today’s Games tab" className="block w-full" />
          ) : (
            <p className="p-6 text-row text-muted-foreground">No picture of today’s tab here.</p>
          ))}
        {shown === "casey" && (
          <>
            {bar && (
              <div className="flex gap-1 px-2 pt-2" role="group" aria-label="Casey’s Super Bowl">
                {STEPS.map((s, i) => (
                  <button key={s} type="button" aria-pressed={step === s} onClick={() => (setStep(s), window.scrollTo(0, 0))} className={`h-11 flex-1 rounded-[3px] text-detail font-bold ${step === s ? "chosen" : "text-muted-foreground"}`}>
                    {["Sent", "Opens", "In", "Wins", "After"][i]}
                  </button>
                ))}
              </div>
            )}
            <Joiner key={step === "in" ? "opens" : step} w={w} step={step} onStep={(s) => (setStep(s), window.scrollTo(0, 0))} />
          </>
        )}
        {shown === "places" && (
          <>
            {bar && (
              <div className="grid grid-cols-3 gap-1 px-2 pt-2">
                {(["league", "home", "games"] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={place === p} onClick={() => setPlace(p)} className={`h-11 rounded-[3px] text-detail font-bold ${place === p ? "chosen" : "text-muted-foreground"}`}>
                    {{ league: "The NFL", home: "Home", games: "Games page" }[p]}
                  </button>
                ))}
                {(["before", "on", "over"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={moment === m} onClick={() => setMoment(m)} className={`h-11 rounded-[3px] text-detail font-bold ${moment === m ? "chosen" : "text-muted-foreground"}`}>
                    {{ before: "Before", on: "While it’s on", over: "After" }[m]}
                  </button>
                ))}
              </div>
            )}
            {place === "home" ? <HomeLike w={w} doing={doing} pics={pics} /> : place === "games" ? <GamesPageLike w={w} doing={doing} pics={pics} /> : <><LeagueTop w={w} /><TableTab w={w} doing={doing} /></>}
          </>
        )}
        {shown === "tab" && (
          <div key={`${way}-${at}`}>
            <div className={page ? "hidden" : ""}>
              <LeagueTop w={w} />
              {way === "sheet" ? <SheetTab w={w} doing={doing} /> : way === "rooms" ? <RoomsTab w={w} doing={doing} room={room} onRoom={setRoom} /> : <TableTab w={w} doing={doing} />}
              <TabBar onTab={(name) => name !== "Games" && toast.quiet(`${name} stays as it is`)} />
            </div>
            {page?.to === "week" && <WeekPage key={page.round} w={w} round={page.round} doing={doing} />}
            {page?.to === "pair" &&
              (way === "sheet" ? <PairOnSheet w={w} who={page.who} round={pairRound!} doing={doing} /> : way === "rooms" ? <PairInRooms w={w} who={page.who} doing={doing} /> : <PairPage w={w} who={page.who} round={page.round} doing={doing} />)}
            {page?.to === "season" && <SeasonPage w={w} doing={doing} />}
            {page?.to === "picks" && w.due && <PicksPage w={w} round={w.due.round} onPick={pick} onFavorites={favorites} doing={doing} />}
          </div>
        )}
      </div>
      {bar && shown === "tab" && !page && world && <p className="px-4 pb-24 text-center text-detail text-muted-foreground">{world.says}</p>}
      <StartSheet key={sheet?.to === "start" ? "open" : "shut"} w={w} open={sheet?.to === "start"} doing={doing} onOpenChange={(o) => !o && setSheet(null)} onStart={start} inside={q.go?.startsWith("start:") ? q.go.slice(6) : sheet?.to === "start" ? sheet.length : null} />
      <AskSheet w={w} night={sheet?.to === "ask" ? (w.nights.find((n) => n.id === sheet.night) ?? w.nights[0] ?? null) : null} open={sheet?.to === "ask"} onOpenChange={(o) => !o && setSheet(null)} />
      <ToastHost />
    </div>
  );
}
