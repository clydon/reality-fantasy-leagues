"use client";

import { dayOnly } from "@/lib/game/day-only";
import { allOutWords, epName, epTitle } from "@/lib/game/show-words";
import { cap } from "@/lib/hub/words";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { ChevronRight } from "lucide-react";
import { airTime, calmWhen, comingTime, dayDiff, justAired, lockTime, ticks } from "../clock";
import { openCouchSheet } from "../couch/couch-sheets";
import { knownMark, marksOf, type Where } from "../couch/where";
import { couchPeople, episodesOf, openWhere, seasonOver, type ShowData } from "./use-show";
import { useMe } from "../session";
import { Avatar, useNow } from "../ui/bars";
import { isRequired } from "./moves";
import { useOpenReveal } from "./reveal";
import { upNextEpisode } from "./up-next";
import { WatchedSheet } from "./reveal-ask";
import { useCatchingUp } from "./behind-ask";
import { itsName } from "./next-watch";
import { useOpenWatch } from "./watch-open";
import { paceReveal, usePaceReveal } from "./pace-plate";
import { useStartWatch } from "./start-watch";
import { stripState } from "./strip";
import { useAfterWatching, useWatchCard, watching as watched } from "../data";
import { upNextCardFor, type StartSit } from "./start-card";
import { useArrival } from "./chapters";
import { usePeopleLook } from "./people-look";
import { StepGuard, StepLaterLine, StepLine } from "./step-through";
import { WaitBar } from "./wait-bar";
import { chipWidth, dayWord, keptRoom, placeChips } from "./ruler-chips";
import { WatchRow } from "./tonight/parts";
import { clock, markWords, until, when } from "./tonight/words";
import { OutAlready, SeenPair, WatchButton } from "./next-watch";
import { useGoing } from "./watch-return";
import { toast } from "../ui/toast";

// The progress control (the design round's step 3: docs/design-round/step3-tonight-spec.md, "Two parts every show tab shares";
// Phase 0's decision 3): the show's one statement of where you are. Your mark and what's next in one line, the couch on one
// episode scale (data round 3's shared axis, compact), and the one watching action there is now: Reveal Ep N (every game at
// once), I watched it, or Watch along. It replaces the bar's chip, the couch line's numbered faces, Up next's plate and the phase
// heading. The reveal is yellow only while nothing is due (the strip holds the yellow then).

export interface ProgressWords {
  /** "Watched Ep 4", "Watched Ep 3 · 2 to watch", "You haven't started", "Watched all 13" (a sport: "Through Ep 4", "You finished it"); null when
   *  your mark isn't yours to show. */
  mark: string | null;
  /** What's next, once: "Ep 5 · Sun 8 PM, in 2 days", "Ep 5 · on now", "Ep 5 results are in", "Up next: Ep 4" (a sport: "Ep 4 and 5 are out"); a season
   *  with nothing left to air, for somebody who hasn't said where they are, "All 13 episodes are out". */
  next: string | null;
  live: boolean;
}

/** The control's words, from the show as Tonight reads it. Pure but for the clock (`now`). A show's bar (Episodes, Games, the cast) says
 *  where you are and what's to come in Tonight's own words (tonight/words.ts: one fact, one phrase); a sport keeps its own. */
export function progressWords(show: ShowData, now: number): ProgressWords {
  const ep = show.words.ep;
  const seen = knownMark(show);
  const sport = show.header?.show.kind === "sport";
  // A show whose length isn't listed is over only when its season says so (Below Deck read "You finished it" with Ep 6 to come).
  const count = show.header?.episodeCount ?? null;
  const total = sport ? episodesOf(show) : (count ?? (show.header?.status === "completed" ? show.latestAired : 0));
  const aired = show.latestAired;
  const up = show.upNext;
  let mark: string | null = null;
  // An award show is one night: it's seen or it isn't, and before it's on there's nothing to say of you.
  const night = show.header?.show.kind === "awards" && count === 1;
  if (seen != null) {
    if (night) mark = seen > 0 ? "Seen it" : aired > 0 ? "Haven’t seen it" : null;
    else if (!sport) mark = markWords(seen, aired, total);
    else if (seen <= 0) mark = "Not started";
    else if (total > 0 && seen >= total && (show.ownPace || seen >= aired)) mark = "You finished it";
    else if (seen < aired) mark = `Through ${epName(show.words, seen, "short")} · ${aired - seen} behind`;
    else mark = `Through ${epName(show.words, seen, "short")}`;
  }
  const at = (t: number) => (sport ? `· ${calmWhen(t, now)}` : `· ${when(t, now)}, ${until(t, now)}`);
  const over = "Season over";
  let next: string | null = null;
  const t = up?.airAt ? Date.parse(up.airAt) : null;
  if (show.dropAt != null && show.dropAt > now) next = sport ? `Drops ${airTime(show.dropAt)}` : `Drops ${at(show.dropAt).slice(2)}`;
  else if (up?.live && !(seen != null && seen >= up.number)) next = night ? "On now" : `${epName(show.words, up.number, "tag")} · ${sport ? "on air now" : "on now"}`;
  else if (total > 0 && seen != null && seen >= total && seen >= aired) next = over;
  // (Results in are news once it's the newest one: further behind it's the next one to watch, below.)
  else if (show.plays && show.episodes?.reveal && (sport || seen == null || seen >= aired - 1)) next = night ? "The winners are in" : `${epName(show.words, show.episodes.reveal.episode, "short")} ${show.episodes.reveal.stage === "early" ? "early results are in" : "results are in"}`;
  // Only once they're up to it: somebody on Episode 6 is told what's next for them, never that 11 has aired.
  else if (show.plays && show.episodes?.waiting && (seen == null || seen >= show.episodes.waiting.episode - 1)) next = night ? "It’s been on" : `${epName(show.words, show.episodes.waiting.episode, "short")} ${justAired(show.episodes.waiting.airAt) ? "just aired" : "aired"} · results soon`;
  // Some out you haven't seen: the next one for you, never that they're out (the user, 2026-12-22, at their own pace: "I know"). A sport says its own.
  else if (seen != null && seen < aired) next = night ? null : !sport ? `Up next: ${epName(show.words, seen + 1, "short")}` : aired - seen === 1 ? `${epName(show.words, aired, "short")} is out` : aired - seen === 2 ? `${ep} ${seen + 1} and ${aired} are out` : `${ep} ${seen + 1} to ${aired} are out`;
  // (Watched while it's still on: nothing more to say about it.)
  else if (up && t != null && !(up.live && seen != null && seen >= up.number)) next = night ? at(t).slice(2) : `${epName(show.words, up.number, "tag")} ${at(t)}`;
  else if (show.ownPace && !up && total > 0 && (seen ?? 0) < total) next = sport ? over : cap(allOutWords(show.words.episode, total));
  else if (seasonOver(show)) next = over;
  if (night && next === over) next = null;
  return { mark, next, live: !!up?.live && !(seen != null && seen >= up.number) };
}

/** The one watching action there is now, or null: the reveal on a show you play, I watched it on one you watch, the next
 *  episode of your games at your own pace (pace-plate.tsx paceReveal: the plate folded in, the user's call 2026-11-15), or Watch
 *  along while it's on. `primary`: it holds the view's one yellow: a reveal while nothing is due, or while everything due waits on it
 *  (the strip is quiet then: "After you reveal Ep 4"). */
export function watchAction(show: ShowData): { kind: "reveal" | "watched" | "pace" | "live"; n: number; primary: boolean } | null {
  if (show.readOnly) return null;
  const up = upNextEpisode(show);
  // A sport's week isn't an episode to watch: what shows its results is never the yellow one (partway-spec.md; a show's says Watch instead).
  const sport = show.header?.show.kind === "sport";
  const waits = (m: ShowData["moves"][number]) => !m.late && (show.play?.find((g) => g.leagueId === m.leagueId)?.revealFirst ?? null) != null;
  if (up) return { kind: up.play ? "reveal" : "watched", n: up.n, primary: !sport && up.play && show.moves.filter(isRequired).every(waits) };
  // At your own pace: yellow once your move for it is in and nothing else is due.
  const pace = paceReveal(show);
  if (pace) return { kind: "pace", n: pace.n, primary: !sport && pace.moved && stripState(show)?.tone !== "due" };
  // Watch along while it's on, unless you've watched it already (E3: after the finale it still offered Watch along).
  const seen = knownMark(show);
  if (show.upNext?.live && (show.following || show.plays) && !(seen != null && seen >= show.upNext.number)) return { kind: "live", n: show.upNext.number, primary: false };
  return null;
}

/** Where each mark sits on the ruler, as a share of its width: 0 is "not started", `of` the last episode. */
const at = (seen: number, of: number) => (of <= 0 ? 0 : Math.min(1, Math.max(0, seen / of)));

/** Tonight's control, at the foot of the tall show bar over the art; `compact`, every other tab's line under the bar (step 3's
 *  spec, "On the other tabs it is the compact bar's line"; built in step 4): your mark and the one watching action, no ruler, no
 *  question (Tonight asks it). It replaces the spoiler line ("Spoiler-safe · you're up to Ep 3 · Change") and the bar's chip. */
export function ProgressControl({
  show,
  compact,
  startCard = null,
  upCard = false,
  pageKnown,
  actionsOnly = false,
  watchBelow = false,
}: {
  show: ShowData;
  compact?: boolean;
  /** Tonight A 2.0 (docs/PLAN-tonight-a2.md part 1): the control's watching action alone, on the page's ground under Due (the header
   *  says your mark and the season), with Watch along as A 2.0's quiet row. */
  actionsOnly?: boolean;
  /** The episode that's on has a card of its own right under this line (a show's Games tab), with Watch along on it. */
  watchBelow?: boolean;
  startCard?: StartSit | null;
  upCard?: boolean;
  /** The page's own "known" (show-space.tsx): on Tonight it waits for the page to be whole too, so the buttons come with it. */
  pageKnown?: boolean;
}) {
  const me = useMe();
  // Each face in the colour the games give that person (round e3r §2; E3: the ruler's Forgetter wore the Drive-by's orange): the
  // same look the game page and Tonight's board draw, from everyone playing here.
  const look = usePeopleLook((show.play ?? []).flatMap((g) => g.table.map((r) => ({ id: r.userId ?? r.playerId, name: r.name }))));
  // A move due before you reveal (a seat behind, its lineup still to set): the strip's move comes first, so Reveal steps back from the
  // white plate (round e3r check: Reveal above the move that revealing would lock).
  const moveFirst = stripState(show)?.tone === "due";
  const up = show.upNext;
  const t = up?.airAt ? Date.parse(up.airAt) : null;
  const now = useNow((t != null && ticks(t)) || (show.dropAt != null && ticks(show.dropAt)));
  // Until your games and the episodes are in, nothing that's chosen from them: what's next (results in, or out) and the action wait,
  // the placeholder holding the action's place (the user, 2026-12-18). Your mark and the timeline are the show's own and stay.
  const ready = pageKnown ?? show.known;
  const wordsAll = progressWords(show, now);
  const words0 = ready ? wordsAll : { ...wordsAll, next: null, live: false };
  // Under it, Tonight's Start card (start-card.tsx) says what's on and holds the action: the control keeps your mark and the timeline
  // (the user's pick, 2026-11-28: "Header, card under it"), and what's next is the card's (each fact once). The same with the
  // caught-up card (`upCard`: Tonight may show it; docs/PLAN-tonight-e.md).
  // Not before the page is whole (show-space.tsx: the card mounts hidden as your games come in, so its reads go with the page's).
  const covered = ready && (!!startCard || (upCard && !!upNextCardFor(show, null, now)));
  const words = covered ? { ...words0, next: null, live: false } : words0;
  // Arriving on Tonight with a card (chapters.tsx): the run draws and the marks settle and rise, once.
  const arriving = useArrival(show.header?.seasonId ?? null, !compact && covered);
  const action = startCard || !ready ? null : watchAction(show);
  const openReveal = useOpenReveal();
  const openWatch = useOpenWatch();
  // Watch along is watching: it says first that starting locks your moves, while they're open (start-watch.tsx).
  const { start: startWatch, node: watchLock } = useStartWatch(show);
  const [confirm, setConfirm] = useState(false);
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.readOnly ? null : (show.couch?.id ?? null);
  const seen = knownMark(show);
  // The couch's faces come with the rest of the page, never before it (the user's review, 2026-12-18: the page appears once); yours
  // stands from the start. Their place is held from the first frame (BACKLOG 532: they grew the ruler as the page came whole, the
  // track dropping 44 px), laid out from the couch as it's known then (couchPeople: Home's read until the show's is in).
  const people = couchPeople(show, me.id);
  const layout = marksOf(people, { id: me.id, name: me.name, seen });
  const { known, quiet } = marksOf(ready ? people : null, { id: me.id, name: me.name, seen });
  // Who's watching now (the user's pick: on the timeline): each face stands halfway into the episode they're watching, ringed live.
  const watchCard = useWatchCard(show.header?.seasonId ?? null, show.readOnly ? null : (show.couch?.id ?? null), !!startCard && startCard.kind !== "early" && !show.solo);
  const watching = new Map((startCard && startCard.kind !== "early" ? (watchCard.data?.now ?? []) : []).map((w) => [w.userId, w.episode] as const));
  // The ruler: every episode the season has (or what's aired, and the next one), the aired run solid.
  const total = Math.max(episodesOf(show), show.latestAired + (up ? 1 : 0), seen ?? 0, 1);
  // What's out isn't known (neither Home's nor the show's read in): the line stops at your face, no dots from a guess.
  const aired = show.airedKnown ? Math.min(show.latestAired, total) : Math.min(seen ?? 0, total);
  const others = known.filter((w) => !w.you).length;
  const onRuler = !show.solo && (others > 0 || quiet.length > 0);
  // The Who's seen what line's place: held while the couch's people aren't known yet (BACKLOG 532: the page never shifts as they
  // come), let go once it's settled that nobody shares a mark (the review of the three asks, finding 6: an empty 20 px row under the
  // ruler on every couch show); once it has shown its words, it stays (harden: a line never goes after you've read it).
  const [spoke, setSpoke] = useState(false);
  if (onRuler && !spoke) setSpoke(true);
  const couchRoom = !show.solo && (!ready || onRuler || spoke);
  const ruler = layout.known.length > 0 && show.latestAired + (up ? 1 : 0) > 0;
  // The tallest column of faces the couch will stand in (by marks alone: someone watching along only ever splits a column).
  const room = Math.min(4, Math.max(1, ...layout.known.map((w) => layout.known.filter((o) => o.seen === w.seen).length)));
  const openWhereAll = () => (couchId && seasonId ? openCouchSheet({ kind: "where", couchId, seasonId }) : openWhere(show, openReveal));
  // Behind on an airing show, the control's line asks about the next episode (step-through.tsx: one at a time, the user's pick A).
  const latest = show.latestAired;
  // At your own pace being behind is the point: nothing to ask.
  const behind = !!action && action.kind !== "live" && action.kind !== "pace" && seen != null && seen < latest;
  // The run that's out and not watched is drawn dotted in every mode (the user, 2026-12-18: it showed only with the start card, and a
  // loaded own-pace show drew unwatched episodes solid), from the data alone.
  const mineOut = show.airedKnown && seen != null && seen < latest ? seen : null;
  const pace = paceReveal(show);
  const paced = usePaceReveal(show, pace);
  const [later, setLater] = useCatchingUp(seasonId, latest, show.notYet);
  const asking = behind && !later;
  // The guard (Yes, or after Not yet the line's Seen Ep N): the next episode named, and past it for more.
  const [guard, setGuard] = useState<boolean | "pick">(false);
  // One you're up to whose day it is, with no hour anybody has said, and nothing here for it yet.
  const early = !action && ready && !show.readOnly && show.header?.show.kind !== "sport" && (show.following || show.plays) && show.begun != null && seen === show.begun - 1 ? show.begun : null;
  const afterWatching = useAfterWatching();
  const sayOut = async (n: number) => {
    await watched.out(seasonId, n, true);
    await afterWatching();
    toast(`${epName(show.words, n)} is out`, {
      undo: async () => {
        await watched.out(seasonId, n, false);
        await afterWatching();
      },
    });
  };
  // Somebody with an episode to watch, on a show: Watch Episode 8 is the way on, everywhere this control stands (partway-spec.md: the yellow
  // is never the one that gives it away), and I've seen it opens the same asks Reveal did. A sport's week isn't watched whole: its own words.
  const sport = show.header?.show.kind === "sport";
  const revealWord = sport ? "Show" : "Reveal";
  const toWatch = !sport && action && action.kind !== "live" && seen != null && action.n <= Math.max(latest, seen + 1) ? (action.kind === "pace" ? action.n : seen + 1) : null;
  // (One going, paused or left part way goes straight back in wherever this would have started it.)
  const going = useGoing(seasonId, toWatch ?? action?.n ?? up?.number ?? null);
  const watchYellow = !moveFirst || !!going;
  if (compact) {
    // One action, the same one the tall control has (the behind question's Yes is the reveal's own ask here).
    const act = !ready ? (
      <WaitBar compact stuck={show.stuck} onRetry={show.retry} />
    ) : toWatch != null ? (
        <span className="flex flex-none gap-1.5">
          <SmallButton primary={watchYellow} data-progress-next-watch={toWatch} className="px-3" onClick={() => (going ? going.rejoin() : openWatch(toWatch))}>
            Watch {itsName(show, toWatch, "short")}
          </SmallButton>
          {/* Both answers on every tab (the cold readers: finished on the TV, the Games tab had no way to say so). */}
          <SmallButton data-progress-seen={toWatch} aria-label={`I've seen ${itsName(show, toWatch)}`} className="px-3" disabled={paced.busy} onClick={() => (action!.kind === "pace" ? paced.start() : behind ? setGuard(true) : setConfirm(true))}>
            Seen it
          </SmallButton>
        </span>
    ) : action?.kind === "pace" && pace ? (
        <SmallButton primary={action.primary} data-progress-pace={action.n} disabled={paced.busy} onClick={paced.start}>
          {paced.busy ? (sport ? "Showing…" : "Revealing…") : `${revealWord} ${epName(show.words, action.n, "short")}`}
        </SmallButton>
      ) : action?.kind === "reveal" ? (
        <SmallButton primary={action.primary} data-progress-reveal={action.n} onClick={() => setConfirm(true)}>
          {revealWord} {epTitle(show.words, action.n, "short")}
        </SmallButton>
      ) : action?.kind === "watched" ? (
        <SmallButton data-progress-watched={action.n} onClick={() => setConfirm(true)}>
          I watched {itsName(show, action.n, "short")}
        </SmallButton>
      ) : action?.kind === "live" && !watchBelow ? (
        <SmallButton primary={!!going} data-progress-watch={action.n} onClick={() => (going ? going.rejoin() : startWatch(action.n))}>
          {going ? `Watch ${epName(show.words, action.n, "short")}` : "Watch along"}
        </SmallButton>
      ) : null;
    return (
      <div data-progress data-progress-compact className="dark flex items-center gap-3 border-b border-border bg-background px-4 py-2 text-foreground">
        <button
          type="button"
          data-progress-mark
          onClick={() => openWhere(show, openReveal)}
          aria-label={words.mark ? `${words.mark}: change where you are` : "Where you are"}
          className="nd-press -mx-1 flex min-h-11 min-w-0 flex-1 items-center gap-1 px-1 text-left"
        >
          {/* A show's, in one line while it fits (A 2.0's approved Games frame): your mark, its chevron, then what's next; under it when
              the action or a long word needs the room. */}
          {show.header?.show.kind !== "sport" && words.mark ? (
            <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <b className="flex items-center gap-1 text-row font-bold leading-tight">
                {toWatch != null ? words.mark.split(" · ")[0] : words.mark}
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </b>
              {toWatch != null && words.mark.includes(" · ") && <span className="text-body-small leading-tight text-muted-foreground">{words.mark.split(" · ")[1]}</span>}
              {/* (Which one is next is the button's.) */}
              {words.next && toWatch == null && (
                <span data-progress-next className="flex items-center gap-1.5 text-body-small leading-tight text-muted-foreground">
                  {words.live && <i className="size-2 flex-none animate-pulse rounded-full bg-live" aria-hidden />}
                  {words.next}
                </span>
              )}
            </span>
          ) : (
          <>
          <span className="min-w-0">
            {/* No mark (results show as they come: a sport by default): what's next is the line. */}
            <b className="block truncate text-row font-bold leading-tight">{words.mark ?? words.next ?? "Where you are"}</b>
            {words.mark && words.next && (
              <span data-progress-next className="mt-0.5 flex items-center gap-1.5 truncate text-detail leading-tight text-muted-foreground">
                {words.live && <i className="size-2 flex-none animate-pulse rounded-full bg-live" aria-hidden />}
                {words.next}
              </span>
            )}
          </span>
          <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </>
          )}
        </button>
        {act}
        {paced.node}
        {watchLock}
        {toWatch != null && behind && seasonId && (
          <StepGuard open={!!guard} onOpenChange={(o) => !o && setGuard(false)} show={show} seasonId={seasonId} seen={seen!} latest={latest} play={action!.kind === "reveal"} onReveal={(n, through) => openReveal(n, { through })} />
        )}
        {action && (action.kind === "reveal" || action.kind === "watched") && seasonId && (
          <WatchedSheet open={confirm} onOpenChange={setConfirm} show={show} seasonId={seasonId} n={action.n} play={action.kind === "reveal"} onReveal={() => openReveal(action.n)} />
        )}
      </div>
    );
  }
  if (actionsOnly) {
    // Watch along goes with the action as on the tall control; with none, for the next airing still to come (the old up-next card's
    // and NextEpisode's row), never before a drop or read-only.
    const dropping = show.dropAt != null && show.dropAt > now;
    const watchN = action ? action.n : up && !up.live && !dropping && !show.readOnly ? up.number : null;
    // The day too, unless it's today ("Opens at 8 PM" under an episode six days off read as tonight).
    const opens = action?.kind === "live" ? "On now" : up && !up.live && up.number === watchN && t != null ? (dayOnly(t) ? `Out ${comingTime(t, now)}` : dayDiff(t, now) === 0 ? `Opens at ${clock(t)}` : `Opens ${lockTime(t, now)}`) : "Opens when you start";
    const sub = `${opens}${show.solo ? "" : ", with the couch"}`;
    const reveal =
      action && !behind && action.kind !== "live" ? (
        action.kind === "pace" && pace ? (
          <GroundButton primary={action.primary} data-progress-pace={action.n} disabled={paced.busy} onClick={paced.start}>
            {paced.busy ? (sport ? "Showing…" : "Revealing…") : `${revealWord} ${epName(show.words, action.n, "short")}`}
            {!paced.busy && (pace.ahead || pace.games.length > 1) && (
              <small data-progress-ahead className="text-detail font-semibold opacity-75">
                {pace.ahead ?? `${pace.games.length} games`}
              </small>
            )}
          </GroundButton>
        ) : action.kind === "reveal" ? (
          <GroundButton primary={action.primary} data-progress-reveal={action.n} onClick={() => setConfirm(true)}>
            {revealWord} {epTitle(show.words, action.n, "short")}
            <small className="font-semibold opacity-75">every game</small>
          </GroundButton>
        ) : action.kind === "watched" ? (
          <GroundButton data-progress-watched={action.n} onClick={() => setConfirm(true)}>
            I watched {itsName(show, action.n, "short")}
          </GroundButton>
        ) : null
      ) : null;
    if (toWatch != null && action) {
      const several = behind && latest > toWatch;
      return (
        <div data-progress data-progress-ground className="px-4 pt-3">
          <WatchButton show={show} n={toWatch} yellow={watchYellow} side={pace?.ahead ? <span data-progress-ahead>{pace.ahead}</span> : null} onClick={() => startWatch(toWatch)} />
          <SeenPair
            show={show}
            n={toWatch}
            busy={paced.busy}
            one={
              action.kind === "pace"
                ? { run: paced.start, data: { "data-progress-pace": toWatch } }
                : behind
                  ? { run: () => setGuard(true), data: { "data-start-seen": toWatch } }
                  : { run: () => setConfirm(true), data: { [action.kind === "reveal" ? "data-progress-reveal" : "data-progress-watched"]: toWatch } }
            }
            upTo={several ? { run: () => setGuard("pick"), data: { "data-start-upto": latest } } : null}
          />
          {behind && seasonId && (
            <StepGuard open={!!guard} onOpenChange={(o) => !o && setGuard(false)} show={show} seasonId={seasonId} seen={seen!} latest={latest} play={action.kind === "reveal"} onReveal={(n, through) => openReveal(n, { through })} picker={guard === "pick"} />
          )}
          {paced.node}
          {watchLock}
          {!behind && (action.kind === "reveal" || action.kind === "watched") && seasonId && (
            <WatchedSheet open={confirm} onOpenChange={setConfirm} show={show} seasonId={seasonId} n={action.n} play={action.kind === "reveal"} onReveal={() => openReveal(action.n)} />
          )}
        </div>
      );
    }
    return (
      <div data-progress data-progress-ground className="px-4 pt-3">
        {/* Behind, the question about the next one (its styles are the art's, so on the ground it sits on the night's plate). */}
        {(asking || (behind && later)) && (
          <div className="dark rounded-[4px] bg-card px-3.5 py-3 text-foreground outline-1 -outline-offset-1 outline-border">
            {asking ? (
              <StepLine show={show} seen={seen!} latest={latest} primary={action!.primary} onYes={() => setGuard(true)} onLater={setLater} ground />
            ) : (
              <StepLaterLine ground show={show} seen={seen!} play={action!.kind === "reveal"} primary={action!.primary} onYes={() => setGuard(true)} onWatch={() => openWatch(seen! + 1)} />
            )}
          </div>
        )}
        {reveal}
        {watchN != null && !behind && ready && (going ? <div className="pt-2"><WatchButton show={show} n={watchN} yellow onClick={going.rejoin} /></div> : <WatchRow n={watchN} sub={sub} onClick={() => startWatch(watchN)} />)}
        {early != null && watchN === early && (
          <>
            {/* Its day, and nobody has said its hour (lib/game/day-only.js): nothing says it's out, and whoever's found it there can. Watching only, that's having
                seen it; with a game on it, it's out, and the way to watch it and to say so come as for any other. */}
            <OutAlready n={early} {...(show.plays ? { action: () => sayOut(early) } : { onClick: () => setConfirm(true) })}>
              {show.plays ? "It’s out already" : "I’ve seen it"}
            </OutAlready>
            {!show.plays && <WatchedSheet open={confirm} onOpenChange={setConfirm} show={show} seasonId={seasonId} n={early} play={false} onReveal={() => openReveal(early)} />}
          </>
        )}
        {behind && seasonId && (
          <StepGuard open={!!guard} onOpenChange={setGuard} show={show} seasonId={seasonId} seen={seen!} latest={latest} play={action!.kind === "reveal"} onReveal={(n, through) => openReveal(n, { through })} />
        )}
        {paced.node}
        {watchLock}
        {action && !behind && (action.kind === "reveal" || action.kind === "watched") && seasonId && (
          <WatchedSheet open={confirm} onOpenChange={setConfirm} show={show} seasonId={seasonId} n={action.n} play={action.kind === "reveal"} onReveal={() => openReveal(action.n)} />
        )}
      </div>
    );
  }
  return (
    <div data-progress className="relative mx-2 mt-auto px-2 pt-3">
      {asking ? (
        <StepLine show={show} seen={seen!} latest={latest} primary={action!.primary} onYes={() => setGuard(true)} onLater={setLater} />
      ) : behind && later ? (
        <StepLaterLine show={show} seen={seen!} play={action!.kind === "reveal"} primary={action!.primary} onYes={() => setGuard(true)} onWatch={() => openWatch(seen! + 1)} />
      ) : (
      <div className="flex items-baseline justify-between gap-3">
        {/* Your mark is one door (to Where you are, where it's changed): the line itself, with its chevron. */}
        <button
          type="button"
          data-progress-mark
          onClick={() => openWhere(show, openReveal)}
          aria-label={words.mark ? `${words.mark}: change where you are` : undefined}
          disabled={!words.mark}
          className="nd-press -mx-1 flex min-h-11 min-w-0 items-center gap-1.5 px-1 text-left"
        >
          <span className="min-w-0">
            {words.mark && <b className="block text-row font-bold leading-tight">{words.mark}</b>}
            {words.next ? (
              <span data-progress-next className="mt-0.5 flex items-center gap-1.5 text-body-small leading-tight text-white/85">
                {words.live && <i className="size-2 flex-none animate-pulse rounded-full bg-live" aria-hidden />}
                {words.next}
              </span>
            ) : (
              // What's next comes under your mark once the page is whole, or never (the card says it): its line is held either way, so
              // your mark stands still (BACKLOG 532: it rose 10 px as the line came).
              words.mark && <span aria-hidden className="mt-0.5 block text-body-small leading-tight">&nbsp;</span>
            )}
          </span>
          {words.mark && <ChevronRight className="size-[18px] flex-none self-start text-white/85" aria-hidden />}
        </button>
      </div>
      )}
      {ruler && (
        <Ruler
          known={known}
          quietCount={quiet.length}
          total={total}
          aired={aired}
          next={show.airedKnown && up && !up.live && up.number <= total ? up.number : null}
          nextDay={up && !up.live && up.airAt ? dayWord(Date.parse(up.airAt), now) : null}
          live={up?.live ? up.number : null}
          words={show.words}
          couch={onRuler}
          room={room}
          couchRoom={couchRoom}
          onOpen={openWhereAll}
          mine={mineOut}
          yourEp={seen != null && seen >= 1 ? seen : null}
          upEp={ready ? (startCard?.n ?? (covered && up ? up.number : null)) : null}
          arriving={arriving}
          chapters={!compact}
          watching={watching}
          colour={look.colour}
        />
      )}
      {!ready && !show.readOnly && <WaitBar stuck={show.stuck} onRetry={show.retry} />}
      {action && !behind && (
        <div className="mt-3 flex gap-2">
          {action.kind === "reveal" ? (
            <PlateButton primary={action.primary} fill={!moveFirst} data-progress-reveal={action.n} onClick={() => setConfirm(true)}>
              {revealWord} {epTitle(show.words, action.n, "short")}
              <small className="font-semibold opacity-75">every game</small>
            </PlateButton>
          ) : action.kind === "pace" && pace ? (
            <PlateButton primary={action.primary} fill={!moveFirst} data-progress-pace={action.n} disabled={paced.busy} onClick={paced.start} className="h-auto min-h-12 py-1.5">
              <span className="flex flex-col items-center leading-tight">
                <span className="whitespace-nowrap">{paced.busy ? (sport ? "Showing…" : "Revealing…") : `${revealWord} ${epName(show.words, action.n, "short")}`}</span>
                {!paced.busy && (pace.ahead || pace.games.length > 1) && (
                  <small data-progress-ahead className="text-detail font-semibold opacity-75">
                    {pace.ahead ?? `${pace.games.length} games`}
                  </small>
                )}
              </span>
            </PlateButton>
          ) : action.kind === "watched" ? (
            <PlateButton fill data-progress-watched={action.n} onClick={() => setConfirm(true)}>
              I watched {itsName(show, action.n, "short")}
            </PlateButton>
          ) : null}
          <PlateButton primary={!!going} fill={action.kind === "live"} data-progress-watch={action.n} onClick={() => (going ? going.rejoin() : startWatch(action.n))}>
            {going ? `Watch ${epName(show.words, action.n, "short")}` : "Watch along"}
          </PlateButton>
        </div>
      )}
      {behind && seasonId && (
        <StepGuard open={!!guard} onOpenChange={setGuard} show={show} seasonId={seasonId} seen={seen!} latest={latest} play={action!.kind === "reveal"} onReveal={(n, through) => openReveal(n, { through })} />
      )}
      {paced.node}
      {watchLock}
      {action && !behind && (action.kind === "reveal" || action.kind === "watched") && seasonId && (
        <WatchedSheet open={confirm} onOpenChange={setConfirm} show={show} seasonId={seasonId} n={action.n} play={action.kind === "reveal"} onReveal={() => openReveal(action.n)} />
      )}
    </div>
  );
}

/** The one action on the page's ground (Tonight A 2.0): the one yellow (`primary`), else the foreground's plate. */
function GroundButton({ primary, className = "", children, ...props }: React.ComponentProps<"button"> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`nd-press flex min-h-12 w-full items-center justify-center gap-2 rounded-[4px] px-4 py-1.5 text-row font-bold disabled:opacity-60 ${primary ? "bg-chyron text-chyron-foreground" : "bg-foreground text-background"} ${className}`}
    >
      {children}
    </button>
  );
}

/** The compact line's one action: the one yellow (`primary`), else a white outline. */
function SmallButton({ primary, className = "", children, ...props }: React.ComponentProps<"button"> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`nd-press flex h-10 flex-none items-center whitespace-nowrap rounded-[3px] px-3.5 text-row font-bold ${
        primary ? "bg-chyron text-chyron-foreground" : "text-foreground outline-[1.5px] -outline-offset-[1.5px] outline-foreground/60"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/** A button on the art: the one yellow (`primary`), a white plate (`fill`), or an outline in white. */
function PlateButton({ primary, fill, className = "", children, ...props }: React.ComponentProps<"button"> & { primary?: boolean; fill?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`nd-press flex h-12 items-center justify-center gap-2 rounded-[4px] px-3 text-body font-bold ${
        primary ? "flex-[1.4] bg-chyron text-chyron-foreground" : fill ? "flex-[1.4] bg-plate text-plate-foreground" : "flex-1 bg-[rgba(16,14,21,.55)] text-white outline-[1.5px] -outline-offset-[1.5px] outline-white/70 backdrop-blur-sm"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/**
 * The season as a ruler, its marks one meaning each in every mode (the user, 2026-12-18), from the data alone: solid up to your face
 * (watched), dotted bright from it to the latest aired (out, yours to watch), faint and thin past that (not out yet); the next airing an
 * outlined chip with its day under it, live red. Each person's face stands on the last episode they've seen, you ringed. Who plays here without sharing their place is a count at the end. The whole ruler
 * opens who's seen what (each person's row opens their own sheet there). On entry the faces walk from the start to their marks.
 */
function Ruler({
  known,
  quietCount,
  total,
  aired,
  next,
  nextDay = null,
  live,
  words,
  couch,
  room = 1,
  couchRoom = false,
  onOpen,
  mine = null,
  yourEp = null,
  upEp = null,
  arriving = false,
  chapters = false,
  watching,
  colour,
}: {
  known: Where[];
  quietCount: number;
  total: number;
  aired: number;
  next: number | null;
  /** The next airing's day ("Mon"), under its chip. */
  nextDay?: string | null;
  live: number | null;
  words: ShowData["words"];
  couch: boolean;
  /** How tall a column of faces to hold room for from the first frame (the couch's, before its faces show: BACKLOG 532). */
  room?: number;
  /** Hold the Who's seen what line's place (a couch with others on it), its words or not. */
  couchRoom?: boolean;
  onOpen: () => void;
  /** Your mark while behind (step-through.tsx): the run from it to the latest aired is drawn dashed (out, unseen). */
  mine?: number | null;
  /** The episode you last watched: its number a filled chip, as Tonight's You last watched chapter is marked (docs/PLAN-tonight-e.md);
   *  the next or live one's an outlined chip, as the card's mark is. */
  yourEp?: number | null;
  /** The episode Tonight's card is about (the Start card's, or the one up next): an outlined chip, red while it's on. */
  upEp?: number | null;
  /** Arriving on Tonight (chapters.tsx useArrival): the run draws and the two marks settle and rise, once. */
  arriving?: boolean;
  /** On Tonight: the two marked chips open their parts of the page (goToChapter). */
  chapters?: boolean;
  /** Who's watching an episode along now (userId to episode): their face halfway into it, ringed live. */
  watching?: Map<string, number>;
  /** Each person's colour, the games' (people-look.tsx usePeopleLook). */
  colour?: (id: string) => string;
}) {
  // The ruler's width, read before it's painted, so its chips stand clear of each other from the first frame (ruler-chips.ts).
  const box = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  // Who has walked in this visit (FaceColumn).
  const came = useRef(new Set<string>());
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setWidth(el.offsetWidth);
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Faces at one mark stand in a column: you at the foot, at most three, then "+n".
  const byMark = new Map<number, Where[]>();
  const on = (w: Where) => (!w.you && watching?.get(w.userId) === w.seen + 1 ? w.seen + 1 : null);
  for (const w of known) {
    const k = on(w) != null ? w.seen + 0.5 : w.seen;
    byMark.set(k, [...(byMark.get(k) ?? []), w]);
  }
  const stacks = [...byMark.entries()].map(([seen, people]) => ({ seen, people: [...people.filter((p) => p.you), ...people.filter((p) => !p.you)] }));
  // The room held is never given back in a visit: a column that shrank, or a guess that ran tall, leaves the track where it stood.
  const want = Math.max(room, Math.min(4, Math.max(1, ...stacks.map((s) => s.people.length))));
  const [held, setHeld] = useState(want);
  if (want > held) setHeld(want);
  const tall = Math.max(held, want);
  // Which ticks carry a number: the live or next one first, then the first and every second or fifth (an even run), then the last
  // and the latest aired, each kept only with room beside the ones already chosen (a 31-episode season's 30 and 31 never touch).
  const every = total > 14 ? 5 : total > 8 ? 2 : 1;
  const gap = Math.max(1, Math.ceil(total / 9));
  const chosen: number[] = [];
  // Behind: the first out episode carries its number, before the rest are spaced around it.
  // The place kept beside yours for the card's chip (ruler-chips.ts keptRoom): chosen first, before the card is known, so the numbers
  // chosen around it are the same before and after it comes.
  const kept = keptRoom(yourEp ?? null, next, total);
  for (const n of [kept, yourEp, live, next, upEp, mine != null && mine < aired ? mine + 1 : null, 1, ...Array.from({ length: total }, (_, i) => i + 1).filter((k) => k % every === 0), total, aired]) {
    if (n == null || n < 1 || n > total || chosen.includes(n)) continue;
    // The marks (your episode, the card's, and the next airing with its day) always carry their numbers, side by side if need be: one
    // shown before Tonight's card arrives never goes when it does (the user, 2026-12-18).
    const mark = (k: number) => k === upEp || k === yourEp || k === next || k === kept;
    if (chosen.some((c) => Math.abs(c - n) < gap && !(mark(n) && mark(c)))) continue;
    chosen.push(n);
  }
  const labelled = (n: number) => chosen.includes(n);
  // The marked chips never overlap (a 30-episode season at 390 has its ticks 12 px apart): yours, the next airing's and the place kept
  // for the card's (the episode after yours) spread side by side around their ticks; the card's chip fills its kept place, or, on
  // another episode, a free place beside them, else it carries no number, never moving theirs. A kept place's plain number stands
  // there too, so it doesn't move when the card makes it a chip.
  const marked = [...new Set([yourEp, next, kept, upEp])].filter((n): n is number => n != null && labelled(n));
  const chips = placeChips(
    marked.map((n) => ({ n, x: at(n, total) * width, w: chipWidth(n), early: n === yourEp || n === next || n === kept })),
    width
  );
  const shift = (n: number) => (chips.at.get(n) ?? at(n, total) * width) - at(n, total) * width;
  const you = known.find((w) => w.you);
  const label = [
    you ? `You're through ${epName(words, you.seen, "short")}` : null,
    mine != null && mine < aired ? `${aired - mine} out to watch` : null,
    next != null ? `${epTitle(words, next, "short")} airs ${nextDay === "Today" ? "today" : (nextDay ?? "next")}` : null,
    ...known.filter((w) => !w.you).map((w) => (on(w) != null ? `${w.name} watching ${epName(words, on(w)!, "short")} now` : `${w.name} ${w.seen}`)),
    quietCount ? `${quietCount} not sharing` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const face = 28;
  // Faces at one mark overlap by 6 px, so each still reads as a person.
  const lift = (tall - 1) * 22;
  const top = face + lift + 4;
  // Room for the next airing's day under its chip.
  const dayRoom = next != null && nextDay && labelled(next) ? 12 : 0;
  const out = (n: number) => mine != null && n > mine && n <= aired;
  const body = (
    <span ref={box} className="relative block" style={{ height: face + lift + 26 + dayRoom }} aria-hidden>
      {/* The track: the aired run solid, the rest faint; the next airing dashed, or live red. Behind: solid only to your
          mark, the run out past it dashed bright: what's out and unseen, seen at a glance (the first-view requirements' R2). */}
      <span className="absolute inset-x-0 h-[3px] rounded-full bg-white/22" style={{ top }} />
      <span data-ruler-run className="absolute left-0 h-[3px] rounded-full bg-white/85" style={{ top, width: `${at(mine ?? aired, total) * 100}%` }} />
      {mine != null && mine < aired && (
        <span
          data-ruler-out
          className="absolute h-0 border-t-[3px] border-dashed border-white"
          style={{ top, left: `${at(mine, total) * 100}%`, width: `${(at(aired, total) - at(mine, total)) * 100}%` }}
        />
      )}
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
        const x = at(n, total) * 100;
        const isNext = n === next;
        const isLive = n === live;
        return (
          <span key={n} className="absolute -translate-x-1/2" style={{ left: `${x}%`, top: face + lift }}>
            <i
              data-ruler-tick={n}
              className={`mx-auto block w-px ${isLive ? "h-[11px] w-[3px] bg-live" : n <= aired ? "h-[11px] bg-white/85" : isNext ? "h-[11px] bg-white/60" : "h-[7px] mt-[2px] bg-white/35"}`}
            />
            {labelled(n) &&
              !chips.hidden.has(n) &&
              (n === yourEp || n === upEp || isNext ? (
                <small
                  data-ruler-chip={n === yourEp ? "you" : isLive ? "live" : isNext && n !== upEp ? "airs" : "next"}
                  style={{ transform: `translateX(${shift(n)}px)` }}
                  className={`type-num relative mt-0.5 block min-w-[19px] rounded-[3px] px-[3px] py-[2px] text-center text-badge font-extrabold leading-none ${
                    n === yourEp ? "bg-white text-[#121018]" : `outline-[1.5px] -outline-offset-[1.5px] ${isLive ? "outline-live" : "outline-white"} text-white`
                  }`}
                >
                  {n}
                  {isNext && nextDay && <span data-ruler-day className="absolute left-1/2 top-[calc(100%+3px)] -translate-x-1/2 whitespace-nowrap text-[10px] font-bold uppercase tracking-[.04em] text-white/85">{nextDay}</span>}
                </small>
              ) : (
                <small style={{ transform: `translateX(${shift(n)}px)` }} className={`type-num mt-0.5 block text-center text-badge leading-none ${isLive ? "font-bold text-live" : isNext ? "font-bold text-white" : out(n) ? "font-bold text-white" : n <= aired ? "text-white/80" : "text-white/55"}`}>
                  {n}
                </small>
              ))}
          </span>
        );
      })}
      {width > 0 && stacks.map(({ seen, people }) => {
        const shown = people.slice(0, 3);
        const more = people.length - shown.length;
        // Each column walks in from the start to its mark as it comes (yours with the ruler, the couch's with the page), by transform
        // alone, so nothing else moves; a mark that changes later slides there. Keyed by the person at its foot (you, where you're in it),
        // never by its mark (the branch review, 2026-12-18: a mark that moved was a new column, and walked in from the start again).
        const who = people.map((p) => (p.you ? "you" : p.userId)).join(",");
        return (
          <FaceColumn
            key={who.split(",")[0]}
            who={who}
            came={came}
            seen={seen}
            // Yours stands in front: on a long season the next mark's faces sit over it otherwise (the critique). Its foot on the tick
            // tops, above the room for the next airing's day (the final review, finding 1: it stood dayRoom lower, over the chips).
            style={{ left: `${at(seen, total) * 100}%`, bottom: 26 + dayRoom, zIndex: people.some((p) => p.you) ? 2 : 1, ["--walk" as string]: `${-at(seen, total) * width}px` }}
          >
            {shown.map((w, i) => (
              <span
                key={w.userId}
                data-ruler-face={w.you ? "you" : w.name}
                data-ruler-watching={on(w) ?? undefined}
                className={`rounded-[4px] shadow-[0_2px_6px_rgba(0,0,0,.45)] ${w.you ? "outline-2 outline-offset-1 outline-white" : on(w) != null ? "outline-2 outline-offset-1 outline-live" : ""} ${i ? "-mb-1.5" : ""}`}
                style={{ zIndex: 10 - i }}
              >
                <Avatar id={w.userId} name={w.name} size={face} colour={colour?.(w.userId)} />
              </span>
            ))}
            {more > 0 && (
              <span className="type-num -mb-1.5 grid size-7 place-items-center rounded-[4px] bg-[rgba(16,14,21,.85)] text-badge font-bold text-white">+{more}</span>
            )}
          </FaceColumn>
        );
      })}
    </span>
  );
  const everyone = couch && (
    <>
      {quietCount ? `${quietCount} not sharing · ` : ""}Where everyone is
      <ChevronRight className="size-4" aria-hidden />
    </>
  );
  // On Tonight the two marked chips are doors of their own (docs/PLAN-tonight-e.md, "A chip tapped"): yours to You last watched, the
  // card's to the card. Buttons can't nest, so the ruler is a wrapper: its door to who's seen what covers it, the chips' sit over
  // that as siblings. Each stands over its chip where placeChips put it, never on its tick (the chips move apart on a long season), as
  // wide as it can be up to 44 px without reaching another chip; a chip with no number has none (the second review, 2026-12-18: a
  // door on the card's hidden 6 took the taps on yours and the next airing's either side of it).
  const shown = [...chips.at].filter(([n]) => !chips.hidden.has(n)).map(([, x]) => x);
  const doorOf = (n: number, to: "you" | "next") => {
    const x = chips.at.get(n);
    if (!(width > 0) || x === undefined || chips.hidden.has(n)) return null;
    const room = (others: number[]) => Math.min(22, ...others.map((o) => Math.abs(o - x) / 2));
    const left = room(shown.filter((o) => o < x));
    return { n, to, left: x - left, width: left + room(shown.filter((o) => o > x)) };
  };
  const doors = chapters
    ? [yourEp != null ? doorOf(yourEp, "you") : null, upEp != null && upEp !== yourEp ? doorOf(upEp, "next") : null].filter((d) => d !== null)
    : [];
  return (
    <div data-ruler data-arrive={arriving || undefined} className="relative -mx-1 mt-2 w-[calc(100%+8px)] px-[18px] pb-1">
      <button type="button" data-ruler-open onClick={onOpen} aria-label={`Where everyone is: ${label}`} className="absolute inset-0 rounded-[4px]" />
      <span data-ruler-body className="pointer-events-none relative block">
        {body}
        {/* Its place held on a couch from the first frame; its words come with the couch's faces (BACKLOG 532). */}
        {(couch || couchRoom) && <span data-ruler-everyone={couch ? "" : "held"} className="mt-1 flex h-5 items-center justify-end gap-1 text-body-small font-semibold leading-5 text-white/85">{everyone}</span>}
      </span>
      {doors.length > 0 && (
        <span className="pointer-events-none absolute inset-x-[18px] top-0" style={{ height: face + lift + 26 }}>
          {doors.map((d) => (
            <button
              key={d.to}
              type="button"
              data-ruler-door={d.to}
              onClick={() => goToChapter(d.to, onOpen)}
              aria-label={`${epTitle(words, d.n, "tag")}, ${d.to === "you" ? "you last watched" : live === d.n ? "on now" : "up next"}: go to it`}
              className="pointer-events-auto absolute rounded-[4px]"
              style={{ left: d.left, top: face + lift - 8, height: 40, width: d.width }}
            />
          ))}
        </span>
      )}
    </div>
  );
}

/**
 * One column of the timeline's faces (Ruler; `who`, its people, the one at its foot first). It walks in from the start the first time
 * its person comes in a visit (`came`: yours with the ruler, the couch's with the page) and never again: a column formed for someone shown
 * already (marks meeting or parting) stands at its mark, and one whose mark moves slides there.
 */
function FaceColumn({ who, came, seen, style, children }: { who: string; came: RefObject<Set<string>>; seen: number; style: CSSProperties; children: ReactNode }) {
  const [walks, setWalks] = useState(false);
  // At its first commit, before it's painted, so its first frame is where the walk starts; then everyone in it counts as come.
  useLayoutEffect(() => {
    const people = who.split(",");
    const fresh = !came.current.has(people[0]);
    for (const p of people) came.current.add(p);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, before the column's first paint
    if (fresh) setWalks(true);
  }, [came, who]);
  return (
    <span
      data-ruler-mark={seen}
      className={`${walks ? "nd-face-walk " : ""}absolute -ml-[14px] flex flex-col-reverse items-center transition-[left] duration-[320ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none`}
      style={style}
    >
      {children}
    </span>
  );
}

/**
 * A marked chip tapped: Tonight scrolls to its part (smoothly, unless motion's off) and its mark rings once as it arrives. Off
 * Tonight, or with that part not on the page, it's the ruler's own door.
 */
function goToChapter(to: "you" | "next", fallback: () => void) {
  const part = to === "you" ? document.getElementById("tonight-past") : document.querySelector<HTMLElement>("[data-start-card], [data-up-next-card]");
  const mark = part?.querySelector<HTMLElement>(`[data-mark="${to}"]`);
  if (!part || !mark) return fallback();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || (window as { __ndMotion?: string }).__ndMotion === "off";
  const navTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nd-top")) || 0;
  const y = Math.max(0, part.getBoundingClientRect().top + window.scrollY - navTop - (to === "you" ? -2 : 12));
  window.scrollTo({ top: y, behavior: still ? "auto" : "smooth" });
  if (still) return;
  // One ring once the scroll has settled (scrollend where there is one; a short wait otherwise).
  let rung = false;
  const ring = () => {
    if (rung) return;
    rung = true;
    window.removeEventListener("scrollend", ring);
    mark.classList.remove("nd-ep-ping");
    void mark.offsetWidth;
    mark.classList.add("nd-ep-ping");
    mark.addEventListener("animationend", () => mark.classList.remove("nd-ep-ping"), { once: true });
  };
  if (Math.abs(window.scrollY - y) < 2) return ring();
  window.addEventListener("scrollend", ring, { once: true });
  window.setTimeout(ring, 700);
}
