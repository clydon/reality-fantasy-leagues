"use client";

import { useState } from "react";
import { Radio } from "lucide-react";
import { useAfterWatching, useAiredEpisodes, useSeasonWaivers, watching } from "../data";
import { lockTime } from "../clock";
import { knownMark } from "../couch/where";
import { type ShowData } from "../screens/show-space";
import { epName } from "@/lib/game/show-words";
import { useWakeLock } from "../ui/keep-awake";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { paceReveal } from "./pace-plate";
import { lacksResults } from "./episode-ask";
import { useOpenReveal } from "./reveal";
import { BusyYes } from "./reveal-ask";
import { prefetchReveal } from "./reveal-prefetch";
import { airedOn, StepGuard } from "./step-through";
import { seenStakes } from "./card-words";
import { stripState } from "./strip";
import { watchingIt } from "./next-watch";
import { playsWaivers } from "./waivers";

// Live's question on Tonight (keep-up.ts, db/migrations/0141): on a show you keep up with live, when a new episode has ended past
// where you are, "Episode 4 just aired. Seen it?". Seen it moves where you are to it and everything about it opens; Not yet keeps
// it hidden and doesn't ask again until a newer one ends. Nothing moves until you say, so watching one late spoils nothing.
// Behind by more than one: "Episodes 3 and 4 have aired", answered one episode at a time (step-through.tsx, 2026-11-17): Seen Ep 3
// opens the guard (Yes, Ep 3, or Up to… for the rest, each with its air date), so "just 3" is never a lie.
//
// The same question for a seat in a game played together (the user, 2026-12-08, BACKLOG 451: strict gets a weekly recap behind
// "Seen it?"): once an episode has ended and its results are in past where you are, "Ep 7's results are in. Seen it?", above the
// Start card (show-space.tsx). Seen it, show me plays the full-screen reveal own pace gets (it moves where you are); Not yet keeps
// it from asking again until a newer episode's results are in. Never shown unasked: playing together means moves lock at airtime,
// not that everyone watched live. At your own pace the progress control's Reveal is the way (pace-plate.tsx), so it never asks there.

/** A seat in a game played together: the episodes whose results it can reveal now ({ from } to { n }), or null. Only once each has
 *  ended (asked during the airing, Not yet would hide it for good) and while Not yet hasn't put the latest off. */
export function resultsAsk(show: ShowData): { from: number; n: number } | null {
  if (!show.plays || show.readOnly || !show.header || show.header.show.kind === "sport") return null;
  if (show.ownPace || show.dropAt != null || paceReveal(show)) return null;
  const games = (show.play ?? []).filter((g) => !g.archived);
  if (!games.length || games.every((g) => g.ownPace)) return null;
  const r = show.episodes?.reveal;
  if (!r || games.some((g) => g.catchUp?.week === r.episode)) return null;
  const seen = knownMark(show);
  if (seen == null || r.episode <= seen) return null;
  // Ended: before the one on now, if one is.
  const on = show.upNext?.live ? show.upNext.number : Infinity;
  const ready = (show.episodes?.episodes ?? []).filter((e) => e.status === "hidden" && e.number > seen && e.number < on).map((e) => e.number);
  if (r.episode >= on) return null;
  const n = Math.max(r.episode, ...ready);
  if (show.notYet != null && show.notYet >= n) return null;
  // Further behind than last night, it isn't news that they're in (the user, 2026-12-22: "I know that episode 8 is out"): Tonight's way in
  // says the next one to watch, with I've seen it and I've seen up to… under it (start-card.tsx), and nothing asks over it.
  if (n > seen + 1) return null;
  return { from: seen + 1, n };
}

/** The replacements due before long that wait on a reveal, in one line (card-words.ts seenStakes): the card's here, and the Games tab's
 *  over your cards, so the two never disagree about someone behind's one real deadline. Null: none. */
export function useRevealStakes(show: ShowData, on: boolean) {
  const seasonId = show.header?.seasonId ?? "";
  const wv = useSeasonWaivers(seasonId, show.couch?.id ?? null, on && !!seasonId && playsWaivers(show));
  const games = on ? (wv.data?.games ?? []).filter((g) => g.revealFirst !== null && g.closes) : [];
  const said = seenStakes(games.map((g) => ({ name: g.name, closes: g.closes!, soFar: g.soFar, swaps: g.window?.swaps ?? 0 })));
  return said && { ...said, games: games.length };
}

/** `flush`: under Tonight's Watch button, in its column (start-card.tsx). */
export function SeenItCard({ show, play = false, flush = false }: { show: ShowData; play?: boolean; flush?: boolean }) {
  const ask = play ? resultsAsk(show) : null;
  const n = play ? (ask?.n ?? null) : show.seenIt;
  const seasonId = show.header?.seasonId ?? null;
  const after = useAfterWatching();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guard, setGuard] = useState(false);
  const openReveal = useOpenReveal();
  // Its reveal's wait (l1-release-shape.md, part 2): the screen stays on while the write is under way.
  useWakeLock(busy && play);
  // A sport's titles are the matchups ("Game 4: Brewers at Rays"); anything else's stays hidden until it's seen.
  const aired = useAiredEpisodes(n != null && (show.following || play) ? seasonId : null);
  // Round e3m: a waiver week open behind an episode you haven't said you've seen has a time everyone may know (the schedule's) and,
  // from what you've seen, maybe a spot of yours to fill: said here, where the reveal is asked, so the stake rides on the gate.
  const due = useRevealStakes(show, play && n != null);
  // Round e3o (the user's call): playing together on the finale's eve, a seat still to see the episode before the finale can't make the
  // finale call (it opens once you've seen it, and locks as the finale airs): said here, where catching up is asked.
  const E = show.header?.episodeCount ?? show.latestAired;
  const callStakes = (show.play ?? [])
    .filter((g) => !g.over && !g.done && !g.ownPace && show.upNext?.number === E && g.through < E - 1 && !g.cast.some((c) => c.won) && !(g.sheet && g.sheet.of > 0))
    .map((g) => ({ g, q: g.page.questions.find((x) => x.lock === "finale" && x.section === "once") }))
    .filter((x) => !!x.q);
  if (n == null || !seasonId) return null;
  if (!play && (!show.following || show.plays)) return null;
  const from = play ? ask!.from : (show.seenThrough ?? 0) + 1;
  const title = aired.data?.episodes.find((e) => e.number === n)?.title ?? null;
  // When the first one out aired, to know it by (the user: a watcher doesn't always count episodes).
  const firstAired = airedOn(aired.data?.episodes.find((e) => e.number === from)?.airAt);
  const many = n > from;
  // Several out on a show you only watch: the way in under this asks (above, resultsAsk). (A sport's Tonight has no such way in.)
  if (many && show.header?.show.kind !== "sport") return null;
  const w = show.words;
  // The yellow is never the one that gives the episode away (partway-spec.md): both answers are plain, Watch under them holds it. Said
  // to be watching it already (Lock in, the watch along), having seen it is the next thing they'll say: then it's this one's, a move due aside.
  const yellow = play && watchingIt(show, n) && stripState(show)?.tone !== "due";
  const answer = async (seen: boolean) => {
    if (busy) return;
    // Playing: Seen it plays the reveal, which moves where you are. Written here first, the button moving and the page held under a
    // layer (the user, 2026-12-19: "there should be animation and probably blocking other buttons"), so the reveal opens on its first
    // card, never a loading frame (reveal-prefetch.ts); a failure is said on the card, everything free again.
    if (seen && play) {
      setBusy(true);
      setError(null);
      try {
        await prefetchReveal(seasonId, show.couch?.id ?? null, n);
      } catch (e) {
        if (!lacksResults(e)) {
          setBusy(false);
          setError(`Didn't reveal: ${(e as Error).message}`);
          return;
        }
      }
      openReveal(n);
      setTimeout(() => setBusy(false), 400);
      return;
    }
    setBusy(true);
    try {
      await watching.follow(seasonId, seen ? { seenThrough: n } : { notYet: n });
      await after();
      if (seen) toast(`Caught up through ${epName(w, n, "long")}`);
      else if (play) toast(`${epName(w, from, "short")}'s results stay hidden until you say`);
      else toast("It stays hidden until you say you've seen it");
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const several = w.names ? `${epName(w, from, "short")}${n - from > 1 ? " to " : " and "}${epName(w, n, "short")}` : `${w.episodes} ${from}${n - from > 1 ? `–${n}` : ` and ${n}`}`;
  const heading = play
    ? many
      ? `Results are in for ${several}`
      : `${epName(w, n, "short")}'s results are in`
    : many
      ? `${several} have aired`
      : `${epName(w, n, "long")} just aired`;
  return (
    <section className={`${flush ? "mt-2" : "mt-[18px] px-4"} ${busy && play ? "relative z-[71]" : ""}`} data-seen-it={n} data-seen-it-kind={play ? "results" : "live"}>
      {/* The page held while the reveal is written: a layer over it takes every tap, the card above it. */}
      {busy && play && <div data-reveal-block aria-hidden className="fixed inset-0 -z-[1] bg-[var(--scrim)] opacity-60" />}
      <div className="flex flex-col gap-2 rounded-[4px] bg-card p-4 outline-1 -outline-offset-1 outline-border">
        {!play && (
          <span className="type-label flex items-center gap-1.5 text-muted-foreground">
            <Radio className="size-4" aria-hidden />
            Live
          </span>
        )}
        <h2 className="text-[17px] font-bold leading-tight">{heading}</h2>
        {title && !play && <small className="text-[13.5px] font-semibold leading-snug">{title}</small>}
        <small className="text-detail leading-snug text-muted-foreground">
          {/* Several out: the one it asks about, by the night it aired (a watcher doesn't always count episodes). */}
          {many ? (firstAired ? `${epName(w, from, "short")} aired ${firstAired}. Seen it?` : `Seen ${epName(w, from, "short")}?`) : "Seen it?"}{" "}
          {play ? (many ? "Its results play when you say." : "They play when you say, not before.") : <>Its results, stats and the couch&rsquo;s chat open when you say, not before.</>}
        </small>
        {due && (
          <small data-seen-it-waivers={due.games} className="text-detail leading-snug text-muted-foreground">
            {due.lead}
            <b className="font-bold text-foreground">{lockTime(Date.parse(due.at))}</b>
            {due.rest}
          </small>
        )}
        {play &&
          callStakes.map(({ g, q }) => (
            <small key={`call-${g.leagueId}`} data-seen-it-call={g.leagueId} className="text-detail leading-snug text-muted-foreground">
              {g.name} · <b className="font-bold text-foreground">{q!.ask} +{q!.points ?? 0}</b> opens once you&rsquo;ve seen {epName(w, E - 1, "short")}
              {show.upNext?.airAt ? <>, before the finale airs <b className="font-bold text-foreground">{lockTime(Date.parse(show.upNext.airAt))}</b></> : ", before the finale airs"}
            </small>
          ))}
        {error && !busy && (
          <p data-reveal-error role="alert" className="text-body-small font-semibold leading-snug text-live">
            {error}
          </p>
        )}
        <div className="mt-1 flex gap-2">
          {play && !many ? (
            <BusyYes tone={yellow ? "must" : "ink"} className="flex-1" data={{ "data-seen-it-yes": true, "data-reveal-yes": true }} busy={busy} label={busy ? "Revealing…" : error ? "Try again" : "Seen it, show me"} onClick={() => void answer(true)} />
          ) : (
            <Btn tone={yellow ? "must" : "ink"} className="flex-1" data-seen-it-yes disabled={busy} onClick={() => (many ? setGuard(true) : answer(true))}>
              {many ? `Seen ${epName(w, from, "tag")}` : "Seen it, show me"}
            </Btn>
          )}
          <Btn className="flex-1" data-seen-it-not-yet disabled={busy} onClick={() => answer(false)}>
            Not yet
          </Btn>
        </div>
      </div>
      {many && <StepGuard open={guard} onOpenChange={setGuard} show={show} seasonId={seasonId} seen={from - 1} latest={n} play={play} onReveal={(at, through) => openReveal(at, { through })} />}
    </section>
  );
}
