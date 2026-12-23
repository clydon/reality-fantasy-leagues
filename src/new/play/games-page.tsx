"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Shuffle } from "lucide-react";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { wayName } from "@/lib/game/start-gallery/menu.js";
import { epName } from "@/lib/game/show-words";
import { FEELS } from "@/lib/game/wall-kinds";
import { openStartGame } from "../couch/start-game";
import { byEpisode, LONG_KINDS, whyWords } from "../couch/ready/ready";
import { useCouchHub, useCurrentCouch, useHome, useWhatIf, useWhatIfs, type Home, type HomeShow } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { useShow } from "../screens/show-space";
import { LookProvider, usePeopleLook } from "../show/people-look";
import { PageHeader } from "../ui/bars";
import { Btn } from "../ui/parts";
import { PlaceChip } from "../ui/place-chip";
import { ShowArt } from "../ui/show-bar";
import { isDanger } from "../hub/plate-rows";
import type { Run } from "./run-card";
import { WhatIf } from "./what-if";

// Games (docs/PLAN-play.md slice 3; docs/design-round/first-card-shape.md): a place to find something to play. Your games in one row, where
// you are in each; then the wall, one kind of game at a time, already played by the engine on a show you watch with your couch in it, never
// past your own mark; Surprise me deals another, and the rows deal by how a game feels. Home keeps what's due: nothing anyone must do is
// only here. Playing one for real is Start a game's own card, with everything set.

type Kind = { id: string; name: string; line: string };
const BASES = new Map(Gallery.BASES.map((b) => [b.id, b]));
const kindOf = (id: string): Kind | null => {
  const b = BASES.get(id);
  // One name end to end: what Start a game calls it, and what the game will be called.
  return b ? { id, name: wayName(id) ?? b.name, line: b.line ?? b.plain } : null;
};
/** How many episodes you've left on it, where its season's length is known. */
const leftOf = (s: HomeShow) => (s.episodeCount ? s.episodeCount - seen(s) : null);
/** How far you've seen, and the shows there's something to look back on: two episodes, on a show that's a game. */
const seen = (s: HomeShow) => Math.min(s.seenThrough ?? s.latestAired, s.latestAired);
const wallShows = (home: Home | undefined) =>
  (home?.shows ?? [])
    .filter((s) => s.show.kind !== "sport" && s.ready !== false && (s.following || s.games.length > 0) && seen(s) >= 2)
    // One with a few episodes to go before one that's nearly over: a game wants room to be played.
    .filter((s) => leftOf(s) !== 0)
    .sort((a, b) => Number((leftOf(a) ?? 9) <= 2) - Number((leftOf(b) ?? 9) <= 2) || Number(b.status === "airing") - Number(a.status === "airing") || seen(b) - seen(a));
const labelOf = (s: HomeShow) => `${s.show.name.replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${s.seasonNumber ? ` ${s.seasonNumber}` : ""}`;

export function GamesPage() {
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const hubRead = useCouchHub(couch?.id ?? null);
  const hub = hubRead.data;
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const shows = useMemo(() => wallShows(home), [home]);
  const [on, setOn] = useState(0);
  const show = shows[on % Math.max(1, shows.length)] ?? null;
  const start = () => openStartGame({ couchId: couch?.id ?? null, door: "games" });
  return (
    <div className="pb-24" data-games-page>
      <PageHeader title="Games" back={{ label: "Home", parent: paths.home }} />
      <YourRow home={home} hub={hub} />
      <LookProvider look={look}>
        {show && couch ? (
          <Wall key={show.seasonId} show={show} couchId={couch.id} couch={couch.members.length} mine={hub?.games ?? (hubRead.isError ? [] : null)} onShow={shows.length > 1 ? () => setOn((n) => (n + 1) % shows.length) : null} />
        ) : home ? (
          <section className="px-4 pt-6">
            <h2 className="type-section">Something to play</h2>
            <p className="mt-2 text-body text-muted-foreground">Watch two episodes of a show and every kind of game plays itself out on it here, with your couch in it.</p>
            <Btn tone="must" wide className="mt-4" onClick={start}>
              Start a game
            </Btn>
          </section>
        ) : (
          <div aria-busy className="mx-4 mt-6 h-[420px] animate-pulse rounded-[4px] bg-card" />
        )}
      </LookProvider>
      {/* Everything else there is, one tap down: what the couch is playing that takes you, tonight's sports, every show and team. */}
      <button type="button" data-games-more onClick={start} className="nd-press mx-4 mt-8 flex min-h-14 w-[calc(100%-32px)] items-center gap-3 rounded-[4px] bg-card px-3.5 text-left">
        <span className="min-w-0 flex-1">
          <b className="block text-row font-bold">Play on a sport</b>
          <span className="block text-detail text-muted-foreground">What&rsquo;s on next, and anything your couch has open</span>
        </span>
        <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
      </button>
    </div>
  );
}

// ---------- your games ----------

type Hub = NonNullable<ReturnType<typeof useCouchHub>["data"]>;

/** Your games in one row: what each is on, its name, where you are. One that needs you is first and says what it needs, with the app's yellow
 *  dot; the move itself is Home's. (Filling in a result is whoever runs it's, and Home's alone.) */
function YourRow({ home, hub }: { home: Home | undefined; hub: Hub | undefined }) {
  const due = new Map((home?.moves ?? []).filter((m) => m.kind !== "results").reverse().map((m) => [m.leagueId, dueWords(m.text)]));
  // A sport's one-game games come and go by the dozen and live on their matchups: here only while one needs you.
  const sport = new Set((home?.shows ?? []).filter((s) => s.show.kind === "sport").map((s) => s.seasonId));
  const games = (hub?.games ?? []).filter((g) => g.life !== "archived" && g.life !== "end" && !g.archived && (due.has(g.leagueId) || (!sport.has(g.seasonId) && !g.when)));
  const list = [...games].sort((a, b) => Number(due.has(b.leagueId)) - Number(due.has(a.leagueId)));
  if (!home || !hub) return <div aria-busy className="ml-4 mt-2 flex h-[84px] gap-2 overflow-hidden">{[0, 1].map((i) => <span key={i} className="h-full w-[210px] flex-none animate-pulse rounded-[4px] bg-card" />)}</div>;
  if (!list.length) return null;
  return (
    <section aria-label="Your games" data-games-yours={list.length} className="relative z-10 mt-2">
      <div className="flex gap-2 overflow-x-auto px-4 pb-1 [scroll-padding-inline:16px] [scrollbar-width:none]">
        {list.map((g) => (
          <NavLink key={g.leagueId} href={paths.gamePage(g.seasonId, g.leagueId)} data-games-one={g.leagueId} className={`nd-press relative flex h-[84px] flex-none flex-col justify-between overflow-hidden rounded-[4px] bg-card p-3 ${list.length === 1 ? "w-full" : "w-[238px]"}`}>
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <b className="block truncate text-row font-bold leading-tight">{g.name}</b>
                <span className="block truncate text-detail text-muted-foreground">{g.label}</span>
              </span>
            </span>
            <span className="flex items-baseline justify-between gap-2">
              {due.has(g.leagueId) ? (
                <b data-games-due className="flex min-w-0 items-center gap-2 text-body-small font-bold">
                  <i aria-hidden className="size-2.5 flex-none rounded-full bg-chyron-line" />
                  <span className="truncate">{due.get(g.leagueId)}</span>
                </b>
              ) : (
                <span className="min-w-0 truncate text-detail text-muted-foreground">{g.fact ? shortFact(g.fact, !!g.chip) : ""}</span>
              )}
              {g.chip && <PlaceChip form={g.chip} tone={g.won ? "good" : g.out ? "muted" : isDanger(g.chip) ? "danger" : "ink"} />}
            </span>
          </NavLink>
        ))}
      </div>
    </section>
  );
}

// ---------- the wall ----------

/** Why this one, one line at 390: how it feels to play, then that it's new to you all where there's room to say it. A game whose own line has
 *  said how often already ("once an episode") doesn't say it again. */
const whyLine = (feel: string, fresh: string | null, line: string) => {
  if (/ an? \S+$/.test(feel) && line.includes(feel.match(/ an? \S+$/)![0])) return fresh ? `${fresh}.` : "";
  const one = /[?!.]$/.test(feel) ? feel : `${feel}.`;
  return fresh && one.length + fresh.length < 52 ? `${one} ${fresh}.` : one;
};
/** A game's line under its name, whole in the room it has, never cut: beside where you are in it, the fact that says why you're there
 *  ("669 ahead of Rex", without who past 20 letters); alone, both while they fit. */
const shortFact = (fact: string, chip: boolean) => {
  const all = fact.split(" · ");
  let f = fact;
  if (chip && f.length > 20) f = all.at(-1)!;
  if (chip && f.length > 20) f = f.replace(/( ahead) of \S.*$|( behind) \S.*$/, "$1$2");
  if (!chip && f.length > 30) f = all[0];
  return f.charAt(0).toUpperCase() + f.slice(1);
};
/** What a game needs, short: "Set your episode 8 lineup (1 empty slot)" is "Set your lineup" here. */
const dueWords = (text: string) => text.replace(/\s*\(.*\)$/, "").replace(/ your episode \d+ /, " your ");

/** The kinds this phone has seen played on a show, oldest first: a visit opens on another one. A convenience of this browser's; with none
 *  kept, the wall's own order. */
const seenKey = (seasonId: string) => `gys_wall:${seasonId}`;
const readSeen = (seasonId: string): string[] => {
  try {
    const was: unknown = JSON.parse(window.localStorage.getItem(seenKey(seasonId)) ?? "[]");
    return Array.isArray(was) ? was.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const keepSeen = (seasonId: string, id: string) => {
  try {
    window.localStorage.setItem(seenKey(seasonId), JSON.stringify([...readSeen(seasonId).filter((x) => x !== id), id]));
  } catch {
    // Storage off: the wall's own order each time.
  }
};

/** What to deal next: a kind nobody on the couch has played first, of the feel asked for, never the one just seen, the ones already
 *  dealt last. Which of the equals is chance: it's a surprise. */
function dealFrom(ids: string[], o: { last: string | null; dealt: string[]; played: Set<string>; feel: string[] | null }): string | null {
  const pool = ids.filter((id) => id !== o.last && (!o.feel || o.feel.includes(id)));
  if (!pool.length) return ids.find((id) => id !== o.last) ?? ids[0] ?? null;
  const rank = (id: string) => (o.dealt.includes(id) ? 2 + o.dealt.lastIndexOf(id) / 100 : 0) + (o.played.has(id) ? 1 : 0);
  const best = Math.min(...pool.map(rank));
  const top = pool.filter((id) => rank(id) === best);
  return top[Math.floor(Math.random() * top.length)];
}

function Wall({ show, couchId, couch, mine, onShow }: { show: HomeShow; couchId: string; couch: number; mine: Hub["games"] | null; onShow: (() => void) | null }) {
  const seasonId = show.seasonId;
  const list = useWhatIfs(seasonId, couchId).data;
  const data = useShow(seasonId);
  const left = leftOf(show);
  // With two episodes to go or fewer, only what's a game in one or two.
  const ids = useMemo(() => (list?.kinds ?? []).map((k) => k.id).filter((id) => left === null || left > 2 || !LONG_KINDS.has(id)), [list, left]);
  // Kinds the couch has played on this phone's read of its games: by name, as a game carries its kind's.
  const played = useMemo(() => new Set(Gallery.BASES.filter((b) => (mine ?? []).some((g) => g.name.toLowerCase().startsWith(b.name.toLowerCase()))).map((b) => b.id)), [mine]);
  // What earlier visits saw, and what this one's been dealt.
  const [was] = useState(() => readSeen(seasonId));
  const [dealt, setDealt] = useState<string[]>([]);
  const at = dealt[dealt.length - 1] ?? null;
  // The first card: one nobody here has played and this phone hasn't seen, in the wall's own order; once they've all been seen, the one seen
  // longest ago. Never the last visit's.
  // (Your games are read first: what you play already decides it, so nothing's dealt and then swapped.)
  const first = useMemo(() => (mine ? [...ids] : []).sort((a, b) => was.indexOf(a) - was.indexOf(b) || Number(played.has(a)) - Number(played.has(b)))[0] ?? null, [ids, was, played, mine]);
  const id = at ?? first;
  const { data: run } = useWhatIf(seasonId, couchId, id);
  // The one after, read while this one plays, so a deal is there at once.
  const [ahead, setAhead] = useState<string | null>(null);
  // It's this visit's from when it's up: a kind that comes in after it never takes its place.
  useEffect(() => {
    if (!run || !id) return;
    keepSeen(seasonId, id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- held once it's on the screen
    if (!dealt.length) setDealt([id]);
  }, [run, id, seasonId, dealt.length]);
  const next = ahead && ids.includes(ahead) && ahead !== id ? ahead : null;
  useWhatIf(seasonId, couchId, next);
  const pick = useCallback((feel: string[] | null, last: string | null, was: string[]) => dealFrom(ids, { last, dealt: was, played, feel }), [ids, played]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chance: dealt after the card's up, never while drawing
    if (id && ids.length > 1) setAhead(pick(null, id, [...was, ...(dealt.length ? dealt : [id])]));
  }, [id, ids, dealt, pick, was]);
  const top = useRef<HTMLDivElement>(null);
  const deal = (feel: string[] | null) => {
    const to = feel ? pick(feel, id, [...was, ...dealt]) : (next ?? pick(null, id, [...was, ...dealt]));
    if (!to || !id) return;
    setDealt((d) => [...(d.length ? d : [id]), to]);
    if (feel) top.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  const kind = id ? kindOf(id) : null;
  const from = epName(data.words, (list?.through ?? seen(show)) + 1, "short");
  const play = () => openStartGame({ seasonId, couchId, ready: id, door: "games" });
  const art = (
    <>
      <ShowArt seasonId={`wall-b-${seasonId}`} artUrl={show.show.backdropUrl || show.show.artUrl} name={show.show.name} bare className="absolute inset-0 size-full opacity-60 blur-2xl" />
      <ShowArt seasonId={`wall-${seasonId}`} artUrl={show.show.backdropUrl || show.show.artUrl} name={show.show.name} bare className="absolute inset-x-0 top-0 h-[300px] w-full object-cover [mask-image:linear-gradient(180deg,transparent,#000_14%,#000_62%,transparent)]" />
    </>
  );
  return (
    <section ref={top} data-games-wall={id ?? "none"} data-dealt={dealt.length} className="relative mt-4 scroll-mt-14">
      <div className="relative z-10 flex items-center justify-between gap-2 px-4">
        {onShow ? (
          <button type="button" data-wall-show={seasonId} onClick={onShow} className="nd-press flex h-11 min-w-0 items-center gap-1 rounded-[3px] text-row font-bold">
            <span className="truncate"><span className="max-[359px]:hidden">On </span>{labelOf(show)}</span>
            <ChevronRight className="size-4 flex-none" aria-hidden />
          </button>
        ) : (
          <b className="truncate text-row">On {labelOf(show)}</b>
        )}
        <Btn data-surprise disabled={ids.length < 2} onClick={() => deal(null)} className="h-11 flex-none bg-[rgba(11,14,21,.6)] px-3.5">
          <Shuffle className="size-[18px]" aria-hidden />
          Surprise me
        </Btn>
      </div>
      {kind && run && data.header && data.space ? (
        <div key={id} className={dealt.length > 1 ? "nd-dealt" : ""}>
          <WhatIf run={{ ...(run as Run), name: kind.name, line: byEpisode(kind.line, data.words.episode.toLowerCase()) }} show={data} art={art} from={from} on under yellow why={whyLine(whyWords(kind.id, couch, data.words.episode.toLowerCase()), played.has(kind.id) || couch < 2 ? null : "Nobody here has played it", byEpisode(kind.line, data.words.episode.toLowerCase()))} onPlay={play} />
        </div>
      ) : list && !list.kinds.length ? (
        // Nothing made for this show yet: the game itself, which needs nothing made.
        <FirstMove seasonId={seasonId} couchId={couchId} making={list.making} />
      ) : (
        <div aria-busy className="mx-4 mt-3 h-[430px] animate-pulse rounded-[4px] bg-card" />
      )}
      {ids.length > 3 && (
        <div className="mt-8 px-4" data-games-feels>
          <h2 className="type-section">What are you in the mood for?</h2>
          <div className="mt-3 overflow-hidden rounded-[4px] bg-card">
            {FEELS.map((f) => {
              const here = f.kinds.filter((k) => ids.includes(k));
              if (!here.length) return null;
              return (
                <button key={f.id} type="button" data-feel={f.id} onClick={() => deal(here)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border px-3.5 py-2 text-left first:border-t-0">
                  <span className="min-w-0 flex-1">
                    <b className="block text-row font-bold">{f.name}</b>
                    <span className="block truncate text-detail text-muted-foreground">{here.map((k) => kindOf(k)?.name).join(", ")}</span>
                  </span>
                  <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/** A show with no replays in yet: the way straight into its first game. */
function FirstMove({ seasonId, couchId, making }: { seasonId: string; couchId: string; making: boolean }) {
  return (
    <div data-wall-first className="mx-4 mt-3 rounded-[4px] bg-card p-4">
      <h2 className="text-num-lead font-extrabold leading-[1.1]">One tap an episode: who&rsquo;s still in?</h2>
      <p className="mt-2 text-body text-muted-foreground">{making ? "The games on this show are playing themselves out now, and they’ll be here in a minute. You can start one already." : "Start one and send it to somebody."}</p>
      <Btn tone="must" wide className="mt-4" onClick={() => openStartGame({ seasonId, couchId, door: "games" })}>
        Start a game
      </Btn>
    </div>
  );
}
