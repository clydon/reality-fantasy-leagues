"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, EyeOff, MessageCircle, Plus, Tv, Users } from "lucide-react";
import { gifGoes } from "@/lib/game/told-night";
import { airTime, calm, dayDiff, justAired, ticks } from "../clock";
import { openEpisodeAsk } from "./episode-ask";
import { NoRecap } from "./episodes";
import { AskAiSheet, checkFull } from "../backstage/ask-ai";
import { backstage, useAfterResults, useSeasonPolls, type GameView, type PasteResult } from "../data";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { episodesOf, openWhere, type ShowData } from "./use-show";
import { useMe } from "../session";
import { namesOf } from "../hub/sections";
import { PlayIt } from "./games";
import { Avatar, useNow } from "../ui/bars";
import { useFinalWhen } from "../final-words";
import { epName, type ShowWords } from "@/lib/game/show-words";
import { Btn } from "../ui/parts";
import { toast } from "../ui/toast";
import { Block, Face, IconBox } from "./parts";
import { SwapWindowRows, WaiversRanPlate } from "./waivers";
import { useGameDrill, type Door } from "./game-sheets";
import { CatchUpSheet, CatchUpStrips } from "../couch/join-game";
import { OwnPacePlates } from "./pace-plate";
import { openPlan, PlanPlates } from "../couch/watch-plans";
import { useOpenMorning } from "./reveal";
import { StatOfTheWeek, StatsCard } from "./stats";
import { EpisodeGifStrip, showLabel } from "./react";
import { CallResultRow, CallRow } from "./calls";
import { CallsAfter } from "./show-calls";
import { SheetResultRow, SheetRow } from "./questions";
import { PollRow } from "./polls";
import { bingoEpisode as toBingo, BingoRow, openBingo, type BingoTarget } from "./bingo";
import { RemindRow } from "./remind";
import { SeenItCard } from "./seen-it";
import { useOpenWatch } from "./watch-open";
import { TonightNights } from "./whats-on";
import { CouchGames, EpisodeExtras, JoinRows, latestSeen, YourNight } from "./night";
import { PastChapter } from "./chapters";
import { upNextCardFor, useStartSituation, type StartSit } from "./start-card";
import { headlineAgrees, keepCounts, namesAnyone } from "@/lib/game/recap-text";
import { openStartGame } from "../couch/start-game";
import { Pictogram } from "../couch/gallery-bold/icons";
import { startWord } from "@/lib/sports/make-game";
import { ExitTag } from "./exit-tag";
import { useTonightLab } from "./tonight/header";
import { comingNow, ComingPage } from "./tonight/coming";
import { TonightBody, useBodyReads } from "./tonight/body";
import { useEpisodesAhead } from "./record/ahead";
import { FixedLine } from "./tonight/fixed-line";
import { useLook } from "./tonight/motion";
import { seasonTail } from "@/lib/game/season-name.js";

// Tonight (the design round's step 3: docs/design-round/step3-tonight-spec.md, its first view step3-tonight-first-view.md, its
// look step3-tonight-shape.md). Where you are, the couch and the one watching action are the show bar's progress control
// (progress.tsx); what's yours to set is the strip under it (strip.tsx), on every tab. The page under them: Last time (the last
// episode you've watched: who left, the couch's GIFs, its talk and recap), or the wait for an episode's results in its place; then
// Your games (one mini per game, an excerpt of its page's This week card, its lineup's points one tap open: data round 3's
// ledger); then the next episode's plans (watch along, together, your bingo card); then the show's stats. Since 2026-11-21 Your
// games is Your night (night.tsx: docs/design-round/tonight-night-spec.md): each game's last episode for you and everyone in it, the
// night's quick games, the couch's bingo and trivia; the next episode's block gains its quick games and the couch's to join. Kept as they were this
// round, above Last time: the own-pace plates and catch-up strips, the waivers-ran plate, the reminder ask, Fill it in, Seen it?,
// a streaming season's drop, and a show you don't follow's Add to my shows.

export function Tonight({ seasonId, show }: { seasonId: string; show: ShowData }) {
  // A sport's Tonight keeps its own design (docs/PLAN-tonight-a2.md: unchanged); a show's is A 2.0's.
  return show.header?.show.kind === "sport" ? <SportTonight seasonId={seasonId} show={show} /> : <ShowTonight seasonId={seasonId} show={show} />;
}

/**
 * A show's Tonight under A 2.0's first view (docs/PLAN-tonight-a2.md part 2; the order: docs/design-round/tonight-a2/body-shape.md).
 * First what's yours to act on this week, today's plates as they were: a streaming drop, Add to my shows, waivers, swap windows,
 * catching up, the reminder, the live bingo row, the next episode's plans, the final stretch. Then the body (show/tonight/body.tsx):
 * the final order once it's over, Last time with the wait for results at its head and Fill it in and the couch's calls under it, the
 * couch's talk, trivia, the roster and Gone, Best on the night, the stats; then Play it for a watcher. The game boards (Your night, the
 * couch's games, the own-pace plates, the next episode's quick games) are the Games tab's now.
 */
function ShowTonight({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const playing = show.games.some((g) => g.yourRole);
  const [catchUp, setCatchUp] = useState<GameView | null>(null);
  const drill = useGameDrill(show);
  const sit = useStartSituation(show);
  const lab = useTonightLab(show);
  const { play } = useLook();
  const seen = latestSeen(show);
  useBodyReads(show, lab ? (lab.last?.number ?? null) : seen);
  useEpisodesAhead(show);
  const open = (name: string) => drill.open({ kind: "cast", name });
  const calls = seen != null && <CallsAfter seasonId={seasonId} couchId={show.couch?.id ?? null} n={seen} title={epName(show.words, seen, "short")} />;
  const now = useNow(false);
  // Not started (tonight/coming.tsx): a page of its own until its first night, when this is it again.
  if (!sit && comingNow(show, now))
    return (
      <>
        <ComingPage show={show} lab={lab} open={open} />
        {drill.sheets}
      </>
    );
  return (
    <>
      <BingoLink show={show} />
      <DropPlate show={show} />
      {!playing && <Following show={show} />}
      {playing && <WaiversRanPlate seasonId={seasonId} show={show} />}
      {playing && <FixedLine seasonId={seasonId} show={show} />}
      {playing && <SwapWindowRows seasonId={seasonId} show={show} />}
      {playing && <CatchUpStrips show={show} onOpen={setCatchUp} />}
      <CatchUpSheet show={show} game={catchUp} onOpenChange={(o) => !o && setCatchUp(null)} />
      {playing && <RemindRow seasonId={seasonId} show={show} />}
      <OnTonight show={show} />
      <NextEpisode seasonId={seasonId} show={show} sit={sit} games={false} />
      <FinalStretch show={show} />
      {lab ? (
        <TonightBody
          // News played (a reveal closing back onto Tonight with your mark moved): the body opens on the new episode.
          key={play}
          show={show}
          lab={lab}
          open={open}
          before={<AfterEpisode show={show} />}
          under={
            <>
              {playing && <FillItIn seasonId={seasonId} show={show} />}
              {calls}
            </>
          }
          ask={(n) => <NoRecap n={n} inCard />}
          recap={(n) => `${paths.show(seasonId, "episodes")}?page=ep${n}`}
          bingo
        />
      ) : (
        <>
          <AfterEpisode show={show} />
          {playing && <FillItIn seasonId={seasonId} show={show} />}
        </>
      )}
      {!playing && (!show.solo || !show.ready) && <PlayIt show={show} />}
      {drill.sheets}
    </>
  );
}

/** A sport's Tonight, as it was before A 2.0 (step 3's; its own design: memory, sports aren't shows to users). */
function SportTonight({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const playing = show.games.some((g) => g.yourRole);
  const [catchUp, setCatchUp] = useState<GameView | null>(null);
  // A castaway on Tonight opens their sheet over it (the drill pass, 2026-11-17), through the one drill.
  const drill = useGameDrill(show);
  const sit = useStartSituation(show);
  // Marked chapters (docs/PLAN-tonight-e.md): the episode up next and what you can do, then You last watched (a darker chapter that
  // only looks back), then the season so far. The same order every night. The Start card (or the caught-up card) and Before you
  // watch open the first part from the show space (show-space.tsx); it carries on here.
  const seen = latestSeen(show);
  const after = afterEpisodeOf(show);
  const afterIsPast = after != null && after === seen;
  return (
    <>
      <BingoLink show={show} />
      <DropPlate show={show} />
      {/* A show's Seen it? is the frame's one action (A 2.0, show/tonight/action.tsx); a sport's stays here. */}
      {!playing && show.header?.show.kind === "sport" && <SeenItCard show={show} />}
      {!playing && <Following show={show} />}
      {playing && <WaiversRanPlate seasonId={seasonId} show={show} />}
      {playing && <SwapWindowRows seasonId={seasonId} show={show} />}
      {playing && <OwnPacePlates show={show} />}
      {playing && <CatchUpStrips show={show} onOpen={setCatchUp} />}
      <CatchUpSheet show={show} game={catchUp} onOpenChange={(o) => !o && setCatchUp(null)} />
      {playing && <RemindRow seasonId={seasonId} show={show} />}
      {!afterIsPast && <AfterEpisode show={show} />}
      <OnTonight show={show} />
      <NextEpisode seasonId={seasonId} show={show} sit={sit} />
      <FinalStretch show={show} />
      {seen != null && show.header ? (
        <PastChapter show={show} n={seen}>
          {afterIsPast && <AfterEpisode show={show} />}
          {playing && <FillItIn seasonId={seasonId} show={show} />}
          <LastTime seasonId={seasonId} show={show} open={drill.open} />
          <YourNight show={show} open={drill.open} inChapter />
          <CouchGames show={show} open={drill.open} />
          {show.header.show.kind !== "sport" && <CallsAfter seasonId={seasonId} couchId={show.couch?.id ?? null} n={seen} title={epName(show.words, seen, "short")} />}
        </PastChapter>
      ) : (
        playing && <FillItIn seasonId={seasonId} show={show} />
      )}
      <StatsCard seasonId={seasonId} show={show} />
      {!playing && (!show.solo || !show.ready) && <PlayIt show={show} />}
      {drill.sheets}
    </>
  );
}

/** The final stretch's nudge shows with this many episodes left, the next among them (the user, 2026-12-20: "It could come up as
 *  the show is about to end"). */
const STRETCH = { most: 4, least: 2 };
const stretchKey = (seasonId: string) => `gys.stretch.${seasonId}`;

/**
 * The late-season nudge (the gallery pass, short games; gallery-pass-shape.md): about three episodes from the end, "3 episodes left.
 * A game for the final stretch?" with three one-tap starters, each Start a game opened on its game and the run that's left: Call the
 * finale early, a Survival pool on the last episodes, the next episode's Prediction sheet. Anyone who joins one starts even, so a
 * newcomer late in the season has a game to play. Quiet (one yellow stays the strip's); "Not now" puts it away for the season, on
 * this device. A competition's only: a series or a talk show has nobody to win it, and a sport's weeks aren't a season's end.
 */
function FinalStretch({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId ?? null;
  const total = show.header?.episodeCount ?? null;
  const next = show.upNext?.number ?? null;
  const [away, setAway] = useState(() => {
    try {
      return !!seasonId && localStorage.getItem(stretchKey(seasonId)) === "1";
    } catch {
      return false;
    }
  });
  if (!seasonId || !total || !next || away || show.readOnly || show.header?.show.kind !== "competition") return null;
  const left = total - next + 1;
  if (left > STRETCH.most || left < STRETCH.least) return null;
  const w = show.words;
  const couchId = show.couch?.id ?? null;
  const locks = Math.max(next, total - 2);
  const starters = [
    { base: "callearly", name: "Call the finale early", line: `Who wins? Locks as ${epName(w, locks, "short")} starts`, length: null },
    { base: "pool", name: "Survival pool", line: `The last ${left} · pick one who stays each ${w.episode.toLowerCase()}`, length: null },
    { base: "sheet", name: "Prediction sheet", line: `Just ${epName(w, next, "short")} · three guesses`, length: "next" as const },
  ];
  const putAway = () => {
    try {
      localStorage.setItem(stretchKey(seasonId), "1");
    } catch {
      // Private mode: put away for this visit only.
    }
    setAway(true);
  };
  return (
    <section data-final-stretch={left} aria-labelledby="final-stretch" className="mt-6 px-4">
      <p className="type-kicker mb-1 text-muted-foreground">Short games</p>
      <h3 id="final-stretch" className="text-row font-bold">
        {left} {(left === 1 ? w.episode : w.episodes).toLowerCase()} left. A game for the final stretch?
      </h3>
      <p className="mt-0.5 text-detail text-muted-foreground">Anyone who joins starts even.</p>
      <div className="mt-2.5 overflow-hidden rounded-[4px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border/70">
        {starters.map((s) => (
          <button
            key={s.base}
            type="button"
            data-final-stretch-start={s.base}
            onClick={() => openStartGame({ seasonId, couchId, base: s.base, length: s.length })}
            className="nd-press flex min-h-14 w-full items-center gap-3 px-3.5 py-1.5 text-left"
          >
            <Pictogram id={s.base} className="size-8 flex-none" />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-bold leading-snug">{s.name}</b>
              <small className="mt-px block truncate text-detail text-muted-foreground">{s.line}</small>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
      <button type="button" data-final-stretch-away onClick={putAway} className="nd-press mt-1 flex min-h-11 items-center text-body-small font-semibold text-muted-foreground">
        Not now
      </button>
    </section>
  );
}

/** The episode AfterEpisode is about (its results on their way, early ones in, or the morning update), if it shows. */
function afterEpisodeOf(show: ShowData): number | null {
  const eps = show.episodes;
  if (!eps || !show.plays || show.upNext?.live) return null;
  if (eps.reveal) return eps.reveal.stage === "early" ? eps.reveal.episode : null;
  return eps.waiting?.episode ?? eps.final?.episode ?? null;
}

/** Before a streaming season drops (step 14; the mock's b-dropbox): every episode at once, when, the countdown (calm days, then
 *  the clock inside the last day), the service, and who on the couch is waiting for it (who follows it openly: nothing more). */
function DropPlate({ show }: { show: ShowData }) {
  const me = useMe();
  const at = show.dropAt;
  const now = useNow(at != null && ticks(at));
  if (at == null || at <= now || !show.header) return null;
  const n = episodesOf(show);
  const who = (show.people ?? []).filter((p) => p.userId !== me.id && p.watching).map((p) => p.name);
  const line = [show.header.show.network, show.solo ? null : who.length ? `${namesOf(who)} ${who.length === 1 ? "is" : "are"} waiting for it` : "Be the first on the couch"];
  // A show's Tonight has said when, how long until and that it's all at once (the header's answer): what's left is who's waiting, a line.
  if (show.header.show.kind !== "sport")
    return (
      <p data-drop-plate className="mt-4 px-4 type-small text-muted-foreground">
        {line.filter(Boolean).join(" · ")}
      </p>
    );
  return (
    <section className="mt-[18px] px-4">
      <div data-drop-plate className="flex flex-col gap-1 rounded-[4px] bg-plate p-3.5 text-plate-foreground shadow-plate">
        <span className="type-kicker self-start bg-plate-foreground py-1 pl-[7px] pr-3.5 text-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
          {n ? `All ${n} episodes at once` : "Every episode at once"}
        </span>
        <b className="type-caption mt-1 text-[30px] leading-none">Drops {airTime(at)}</b>
        <span data-drop-countdown className="type-num text-[34px] leading-none">
          {calm(at, now)}
        </span>
        <small className="text-detail leading-snug text-plate-muted">{line.filter(Boolean).join(" · ")}</small>
      </div>
    </section>
  );
}

// ---------- a show you don't play (step 10) ----------

/** Not on your shows: who on the couch watches it, and Add to my shows. On them, watching privately: a line saying so (where you
 *  are is the progress control's). */
function Following({ show }: { show: ShowData }) {
  const me = useMe();
  if (!show.following) {
    const who = (show.people ?? []).filter((p) => p.userId !== me.id && (p.watching || p.playing.length)).map((p) => p.name);
    return (
      <section className="mt-[18px] px-4">
        <div data-follow-card className="flex flex-col gap-2 rounded-[4px] bg-card p-4 outline-1 -outline-offset-1 outline-border">
          {who.length > 0 && (
            <span className="flex">
              {(show.people ?? [])
                .filter((p) => p.userId !== me.id && (p.watching || p.playing.length))
                .slice(0, 6)
                .map((p, i) => (
                  <span key={p.userId} className={`rounded-[3px] shadow-[0_0_0_2px_var(--card)] ${i ? "-ml-1.5" : ""}`}>
                    <Avatar id={p.userId} name={p.name} size={30} />
                  </span>
                ))}
            </span>
          )}
          <b className="text-[17px] leading-tight">
            {who.length ? `${namesOf(who)} ${show.streaming ? (who.length === 1 ? "is streaming" : "are streaming") : who.length === 1 ? "watches" : "watch"} this` : "Not on your shows"}
          </b>
          <small className="text-detail leading-snug text-muted-foreground">
            {/* A streaming season has an Up next only before its drop (schedule.ts upNext). */}
            {show.streaming && show.dropAt != null && show.upNext
              ? `All ${episodesOf(show) || "its"} episodes drop ${airTime(show.dropAt)}. Add it and it's on your list, ready; nothing past your episode ever shows.`
              : show.streaming && who.length
                ? `All ${episodesOf(show) || "its"} episodes are out. Add it to watch along with their reactions, at your own pace.`
                : "Add it and the couch sees you watch it (or watch privately). Nothing past your episode ever shows."}
          </small>
          <Btn wide className="mt-1" data-follow-add onClick={() => openWhere(show)}>
            <Plus className="size-5" aria-hidden />
            Add to my shows
          </Btn>
        </div>
      </section>
    );
  }
  if (!show.watchingPrivately) return null;
  return (
    <p data-private-line className="mx-4 mt-3 flex items-center gap-1.5 text-detail text-muted-foreground">
      <EyeOff className="size-4 flex-none" aria-hidden />
      Watching privately: the couch doesn&rsquo;t see this on your list
    </p>
  );
}

// ---------- after an episode, before you've seen its results ----------

/** The three stages of an episode's results, for the wait and early results. */
function StageBar({ episode, stage, airAt, finalAt, words }: { episode: number; stage: "waiting" | "early" | "final"; airAt: string | null; finalAt: string | null; words: ShowWords }) {
  // When the final results come (final-words.ts: 12:00 noon the day after it airs, in your own time).
  const finalWhen = useFinalWhen(stage === "final" ? null : finalAt);
  const steps: [typeof stage, string, string][] = [
    ["waiting", "Aired", airAt ? (justAired(airAt) ? "Just now" : airTime(Date.parse(airAt))) : "It's out"],
    ["early", "Early results", "Who went home"],
    ["final", "Final results", finalWhen ?? "Every point"],
  ];
  const at = steps.findIndex((s) => s[0] === stage);
  return (
    <div data-stage-bar={stage} className="mt-3 rounded-[4px] p-3.5 outline-1 -outline-offset-1 outline-border">
      <span className="type-caption block text-detail tracking-[0.04em] text-muted-foreground">{epName({ ...words, ep: words.episode }, episode, "tag")} results</span>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {steps.map(([k, title, line], i) => (
          <div key={k} aria-current={i === at ? "step" : undefined}>
            <i className={`block h-1 rounded-[2px] ${i < at ? "bg-foreground/70" : i === at ? "bg-foreground" : "bg-secondary"}`} />
            <b className={`mt-2 block text-row ${i <= at ? "" : "text-muted-foreground"}`}>{title}</b>
            <small className="block text-xs leading-snug text-muted-foreground">{line}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/** An episode's results on their way, in Last time's place: waiting for them, early ones in (still to reveal), or the morning
 *  update's final scores after an early reveal. The reveal itself is the progress control's. */
function AfterEpisode({ show }: { show: ShowData }) {
  const openMorning = useOpenMorning();
  const eps = show.episodes;
  if (!eps || !show.plays || show.upNext?.live) return null;
  if (eps.reveal?.stage === "early") {
    const r = eps.reveal;
    return (
      <Block title={epName(show.words, r.episode, "tag")} aside="Early results">
        <StageBar episode={r.episode} stage="early" airAt={eps.episodes.find((e) => e.number === r.episode)?.airAt ?? null} finalAt={r.finalAt} words={show.words} />
      </Block>
    );
  }
  if (eps.reveal) return null;
  // Partway through a season (one of the commonest people here), results on their way for an episode they're not up to yet are nobody's
  // news: it reads once it's the next one they'd watch, or they've seen it.
  if (eps.waiting && (eps.seenThrough ?? eps.waiting.episode) >= eps.waiting.episode - 1) {
    return (
      <Block title={epName(show.words, eps.waiting.episode, "tag")} aside={justAired(eps.waiting.airAt) ? "Just aired" : "Aired"}>
        <div data-waiting={eps.waiting.episode} className="flex items-start gap-3 rounded-[4px] bg-card p-4">
          <span className="mt-1 grid size-6 flex-none place-items-center rounded-full bg-foreground/10">
            <i className="size-2.5 animate-pulse rounded-full bg-foreground/70" />
          </span>
          <span>
            <b className="type-caption block text-[24px] leading-none">Waiting for results</b>
            <small className="mt-1.5 block text-sm leading-snug text-muted-foreground">They usually land by themselves a little after the episode. Anyone here can get them sooner.</small>
          </span>
        </div>
        <Btn wide data-waiting-get={eps.waiting.episode} onClick={() => openEpisodeAsk(eps.waiting!.episode)} className="mt-2.5">
          Get the results
        </Btn>
        <StageBar episode={eps.waiting.episode} stage="waiting" airAt={eps.waiting.airAt} finalAt={eps.waiting.finalAt ?? null} words={show.words} />
      </Block>
    );
  }
  if (eps.final) {
    const n = eps.final.episode;
    return (
      <section className="mt-[26px] px-4">
        <button
          type="button"
          data-morning={n}
          onClick={() => openMorning(n)}
          className="nd-press flex min-h-14 w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate"
        >
          <span className="type-caption -mr-[13px] flex items-center whitespace-nowrap bg-plate-foreground py-0 pl-[11px] pr-[22px] text-sm tracking-[0.04em] text-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
            Morning update
          </span>
          <span className="flex flex-1 flex-col justify-center gap-[3px] py-[7px] pl-5 pr-2.5">
            <span className="text-[17px] font-bold">Final results are in</span>
            <span className="text-detail text-plate-muted">{epName({ ...show.words, ep: show.words.episode }, n, "tag")} · every point counted</span>
          </span>
          <span className="grid place-items-center px-3">
            <ChevronRight className="size-5" aria-hidden />
          </span>
        </button>
      </section>
    );
  }
  return null;
}

/** A player's quiet ask (step 6b): Episode N's full scores need one paste, and anyone on the couch can do it. */
function FillItIn({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const [open, setOpen] = useState(false);
  const refresh = useAfterResults();
  const n = show.episodes?.fill?.episode ?? null;
  const couchId = show.couch?.id ?? null;
  if (!n || !couchId) return null;
  // Pasted, or fetched by One tap: the same thanks.
  const thanks = async (r: PasteResult) => {
    setOpen(false);
    await refresh();
    if (r.kind !== "full") return;
    toast(r.applied ? "Thanks! Every game on the couch is scored" : `Thanks! ${r.waiting} ${r.waiting === 1 ? "result waits" : "results wait"} for whoever runs the games`);
  };
  return (
    <section className="mt-[26px] px-4">
      <button type="button" data-fill-it={n} onClick={() => setOpen(true)} className="nd-press flex min-h-[64px] w-full items-center gap-3 rounded-[4px] bg-card p-3.5 text-left outline-1 -outline-offset-1 outline-input">
        <span className="min-w-0 flex-1">
          <b className="block text-body">Full scores need one paste</b>
          <small className="block text-detail text-muted-foreground">{epName({ ...show.words, ep: show.words.episode }, n, "tag")} · anyone on the couch can do it · about 2 minutes</small>
        </span>
        <span className="text-row font-bold">Fill it in</span>
      </button>
      <AskAiSheet
        open={open}
        onOpenChange={setOpen}
        title={`Fill in ${epName(show.words, n, "long")}`}
        what={`An AI searches the web for everything that happened in ${epName(show.words, n, "long")}, then answers in a format we can read: every game on the couch scores.`}
        seasonId={seasonId}
        couchId={couchId}
        episode={n}
        kind="full"
        check={checkFull}
        onUse={async (answer, opts) => thanks(await backstage.paste(seasonId, couchId, { episode: n, kind: "full", answer, ...opts }))}
        onTapped={thanks}
        seasonName={show.header ? `${show.header.show.name}${seasonTail(show.header)}` : "this season"}
      />
    </section>
  );
}

// ---------- Last time ----------

/**
 * Last time · Ep N: the last episode you've watched, once it has aired. Who left (the show's own Out plate), the couch's GIFs
 * (yours first, or a dashed tile to add one), then its two doors: the talk about it, and its recap on Episodes. Each game's
 * result for it is that game's mini, under Your games.
 */
function LastTime({ seasonId, show, open }: { seasonId: string; show: ShowData; open: (d: Door) => void }) {
  const n = latestSeen(show);
  const couchId = show.couch?.id ?? null;
  if (!n || !show.header) return null;
  const e = show.episodes?.episodes.find((x) => x.number === n);
  const ep = show.words.ep;
  const target = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, goes: gifGoes(show), name: show.words.names?.[n]?.short };
  const outs = (e?.out ?? []).map((c) => c.name);
  return (
    // Inside You last watched (chapters.tsx), whose heading names the episode.
    <section className="mt-4 px-4">
      {e?.stage === "early" && <p className="mb-2 text-[12px] font-bold uppercase tracking-[.08em] text-muted-foreground">Early results</p>}
      <div data-last-time={n} className="flex flex-col gap-3">
        {(e?.out ?? []).map((c) => (
          <button key={c.id} type="button" data-last-out={c.name} data-door-cast={c.name} onClick={() => open({ kind: "cast", name: c.name })} className="nd-press flex min-h-[64px] w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left text-plate-foreground shadow-plate">
            <Face src={c.photo} name={c.name} out={c.knocked} className="w-16 flex-none text-2xl" />
            {/* Reaching the end isn't going home (lib/game/exits.ts): the winner Won, a finalist their place, Out (red) only for a boot. */}
            <ExitTag c={c} />
            <span className="flex flex-1 flex-col justify-center py-2 pl-5 pr-1">
              <b className="type-caption name-gap text-[19px]">{c.name}</b>
              <small className="block text-detail text-plate-muted">{[c.method, c.place ? `finished ${ordinal(c.place)}` : null].filter(Boolean).join(" · ")}</small>
            </span>
            <ChevronRight className="mr-3 size-4 flex-none self-center text-plate-muted" aria-hidden />
          </button>
        ))}
        {/* What happened in it, the episode's own words: under who left (the outcome first, then how), or first with nobody out
            (docs/design-round/tonight-writeup-spec.md). Only ever an episode you've watched: the server sends no other's. Only one
            that names someone who left, so another episode's write-up never sits under them; its headline only when that agrees
            too (names someone who left, and its count is the write-up's). */}
        {e?.summary && namesAnyone(e.summary, outs) && (
          <WriteUp
            text={e.summary}
            headline={e.headline && headlineAgrees(e.headline, e.summary, outs) ? e.headline : null}
            label={epName(show.words, n, "tag")}
            word={show.words.episode.toLowerCase()}
          />
        )}
        {/* No write-up: the way to get one, where it would stand. */}
        {e && !e.summary && !show.readOnly && show.header.show.kind !== "sport" && <NoRecap n={n} />}
        {show.ready && show.header.show.kind !== "sport" && e && e.out?.length === 0 && <p className="text-row text-muted-foreground">Nobody left in {epName(show.words, n, "short")}.</p>}
        {/* The stat of the week: picked from this episode, so it's part of what happened (stats.tsx; the rest of Stats stays below). */}
        <StatOfTheWeek seasonId={seasonId} show={show} />
        {/* The couch's GIFs for it, your slot first (react.tsx: the same strip ends each recap). */}
        {!show.readOnly && <EpisodeGifStrip target={target} ep={ep} />}
        <div className="grid grid-cols-2 gap-2">
          {!show.solo && couchId && !show.readOnly && (
            <NavLink href={paths.show(seasonId, "chat")} data-last-discuss className="nd-press flex h-12 items-center justify-center gap-2 rounded-[4px] font-bold outline-1 -outline-offset-1 outline-edge">
              <MessageCircle className="size-[18px]" aria-hidden />
              Discuss {epName(show.words, n, "tag")}
            </NavLink>
          )}
          <NavLink
            href={`${paths.show(seasonId, "episodes")}?page=ep${n}`}
            data-last-recap
            className={`nd-press flex h-12 items-center justify-center gap-1 rounded-[4px] font-bold outline-1 -outline-offset-1 outline-edge ${show.solo || !couchId || show.readOnly ? "col-span-2" : ""}`}
          >
            {epName(show.words, n, "tag")} recap
            <ChevronRight className="size-4" aria-hidden />
          </NavLink>
        </div>
        {/* Bingo and trivia come with every episode for everyone who follows it: one quiet row, opened in place (night.tsx). */}
        <EpisodeExtras show={show} n={n} />
      </div>
    </section>
  );
}

/** How many lines a write-up shows in Last time before "more": three alone, two under a headline. */
const WRITEUP_LINES = 3;
const WRITEUP_LINES_UNDER = 2;
/** Words cut short end on a word, never on its punctuation ("together.…"). */
const trimEnd = (s: string) => s.replace(/[\s.,;:!?–—-]+$/, "");
const capital = (w: string | undefined) => !!w && /^["“'‘(]?\p{Lu}/u.test(w);
/** Small words a cut never ends on, since they need the next one ("a minor cut on his… more"). */
const LEANS = new Set(["a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "at", "by", "for", "with", "from", "into", "as", "his", "her", "their", "its", "my", "your", "our", "after", "before", "than", "that", "who", "while"]);

/**
 * An episode's write-up in Last time: "In this episode" (docs/design-round/tonight-writeup-bolder.md, the user's pick B,
 * 2026-11-23). The stat plate's sibling, built the same way: a raised panel (the raised fill, so it
 * stays apart from the plates), the system's angled caption tag in the show's own word ("In this game"), the
 * headline in the caption caps at the stat title's size, never more than two lines (HEADLINE_MAX, 45 characters, is one on an
 * ordinary phone), then the write-up. Under a headline it's quiet and two lines; alone, or once opened, the foreground. A vote
 * count never breaks at its dash. The lines end on "… more", which opens the rest in place, ending in "less". The cut is measured
 * on a hidden copy at the same width and type (the most words that fit with "… more" after them), again when the width changes or
 * the font arrives, and until then CSS clamps it, so nothing jumps. It ends on a sentence when one ends in the second half of what
 * fits, never inside a name, never on a small word that needs the next. One that fits shows whole. Tapping the panel opens it;
 * only "less" closes it, and a tap that ends a text selection does nothing. A screen reader hears the whole write-up either way.
 */
function WriteUp({ text, headline, label, word }: { text: string; headline: string | null; label: string; word: string }) {
  const lines = headline ? WRITEUP_LINES_UNDER : WRITEUP_LINES;
  const shown = keepCounts(text);
  const box = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  // undefined: not measured yet; null: it fits whole; a string: the words that fit before "… more".
  const [cut, setCut] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const b = box.current;
    const p = probe.current;
    if (!b || !p) return;
    const more = document.createElement("b");
    more.className = "font-semibold";
    more.textContent = "more";
    const fits = (words: string | null) => {
      if (words == null) p.replaceChildren(shown);
      else p.replaceChildren(`${words}… `, more);
      return Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)) <= lines;
    };
    const fit = () => {
      if (fits(null)) return setCut(null);
      const words = shown.split(" ");
      let lo = 1;
      let hi = words.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (fits(trimEnd(words.slice(0, mid).join(" ")))) lo = mid;
        else hi = mid - 1;
      }
      let k = lo;
      for (let i = lo; i >= Math.ceil(lo / 2); i--)
        if (/[.!?]["”’)]?$/.test(words[i - 1])) {
          k = i;
          break;
        }
      if (k === lo) {
        while (k > 1 && capital(words[k - 1]) && capital(words[k])) k--;
        while (k > 1 && LEANS.has(trimEnd(words[k - 1]).toLowerCase())) k--;
      }
      setCut(trimEnd(words.slice(0, k).join(" ")));
    };
    fit();
    let width = b.clientWidth;
    const watch = new ResizeObserver(() => {
      if (b.clientWidth === width) return;
      width = b.clientWidth;
      fit();
    });
    watch.observe(b);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => watch.disconnect();
  }, [shown, lines]);
  const show = (to: boolean) => (e: MouseEvent) => {
    e.stopPropagation();
    if (!to && window.getSelection()?.toString()) return;
    setOpen(to);
  };
  const tapText = () => {
    if (window.getSelection()?.toString()) return;
    setOpen(true);
  };
  const id = `writeup-${label.replace(/\W+/g, "-")}`;
  const closed = !!cut && !open;
  const type = "text-row leading-relaxed";
  return (
    <div
      data-last-writeup={open ? "open" : cut ? "cut" : cut === null ? "whole" : "measuring"}
      data-writeup-headline={headline ? "yes" : "no"}
      onClick={closed ? tapText : undefined}
      className={`rounded-[4px] bg-secondary p-3.5 pt-3 ${closed ? "nd-press cursor-pointer" : ""}`}
    >
      <span className="type-kicker inline-block bg-foreground py-[3px] pl-1.5 pr-3 text-background [clip-path:polygon(0_0,100%_0,calc(100%_-_7px)_100%,0_100%)]">
        In this {word}
      </span>
      {headline && <b className="type-caption mt-1.5 line-clamp-2 text-[18px] leading-tight [text-wrap:pretty]">{keepCounts(headline)}</b>}
      <div ref={box} className={`relative ${headline ? "mt-1" : "mt-2"}`}>
        <p id={id} className={`${type} ${headline && !open ? "text-muted-foreground" : "text-foreground/90"} ${cut === undefined ? (lines === 2 ? "line-clamp-2" : "line-clamp-3") : ""}`}>
          {closed ? (
            <>
              <span aria-hidden>{`${cut}… `}</span>
              <span className="sr-only">{text} </span>
            </>
          ) : (
            shown
          )}
          {cut && (
            <>
              {open && " "}
              <button
                type="button"
                aria-expanded={open}
                aria-controls={id}
                onClick={show(!open)}
                className="relative font-semibold text-foreground underline decoration-foreground/35 underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-['']"
              >
                <span className="sr-only">Show </span>
                {open ? "less" : "more"}
                <span className="sr-only"> of what happened in {label}</span>
              </button>
            </>
          )}
        </p>
        {/* The hidden copy the cut is measured on: the same width and type, no height of its own. */}
        <div aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden">
          <p ref={probe} className={type} />
        </div>
      </div>
    </div>
  );
}

// ---------- Your night (night.tsx) ----------

export { countedYet, placeOf, yourLine } from "./night";

// ---------- the next episode ----------

/** At your own pace, your next episode (your mark plus one) while there is one out; else null. */
export const paceNext = (show: ShowData): number | null => {
  if (!show.ownPace) return null;
  const n = (show.seenThrough ?? 0) + 1;
  return n <= show.latestAired ? n : null;
};

/** A Prediction Sheet of yours here asks about episode `n` this week (its questions for it, as the Games read says). */
export const sheetAsks = (show: ShowData, n: number) => (show.play ?? []).some((g) => g.gameType === "questions" && !g.archived && g.sheet?.episode === n);

/** Your game here still asks for episode `n` (a game over a span asks for nothing past its last: step 6 of PLAN-sports-data.md). */
const asksFor = (g: ShowData["games"][number], n: number) => !g.span || n <= g.span.to;

/** The episode Call it asks about: the next to air (step 12 part 2), on a show that's a game you follow or play, unless your Weekly
 *  Calls game here already asks for it as a move. */
function toCall(show: ShowData): number | null {
  const up = show.upNext;
  const playing = show.games.some((g) => g.yourRole);
  if (!show.header || !show.ready || (!show.following && !playing)) return null;
  // At your own pace (every episode out: docs/PLAN-own-pace-games.md part 2), your next episode's calls, open until you've seen it.
  const next = paceNext(show);
  if (next !== null) return sheetAsks(show, next) ? null : next;
  if (!up || up.live) return null;
  if (show.games.some((g) => g.yourRole && g.gameType === "weekly-calls" && asksFor(g, up.number))) return null;
  // A Prediction Sheet here asks about it already (step A4 part 2): the couch answers its sheet, not Call it as well.
  if (sheetAsks(show, up.number)) return null;
  return up.number;
}

/**
 * The next episode, while it's still to come: only what plans it. Watch along (it opens at airtime), watching it together with the
 * couch (planned nights), and your bingo card. Once it's out or on air, Watch along is the progress control's. The other extras'
 * rows (predictions, Call it, finales, polls, how your calls went) stay off until a session on extras brings them back (the user,
 * 2026-11-09).
 */
/** `games`: its quick games and the couch's to join, drawn here on a sport's Tonight; a show's are the Games tab's (A 2.0). */
function NextEpisode({ seasonId, show, sit, games = true }: { seasonId: string; show: ShowData; sit: StartSit | null; games?: boolean }) {
  const me = useMe();
  const up = show.upNext;
  const openWatch = useOpenWatch();
  const t = up?.airAt ? Date.parse(up.airAt) : null;
  const now = useNow(t != null && ticks(t));
  const couchId = show.couch?.id ?? null;
  const seen = latestSeen(show);
  const call = toCall(show);
  const finales = (show.play ?? []).filter((g) => g.sheet?.finale && !g.revealFirst);
  const sheets = seen && show.header ? show.games.filter((g) => g.yourRole && g.gameType === "questions" && !g.archived) : [];
  const more = false;
  // Read only when its rows are drawn (`more`: off): a read for nothing on every Tonight (PLAN-settle-once step 2b).
  const polls = useSeasonPolls(show.header?.seasonId ?? null, couchId, more && !show.solo && !!couchId);
  const bingo = show.games.some((g) => g.yourRole && g.gameType === "weekly-bingo" && asksFor(g, up?.number ?? show.latestAired)) ? null : toBingo(show);
  if (!show.header || show.readOnly || !up || up.live || (show.dropAt != null && show.dropAt > now)) return null;
  // Behind on a show you only watch: what's out comes first (the control's I watched it); planning the next airing waits.
  if (!show.plays && show.seenThrough != null && show.seenThrough < show.latestAired) return null;
  const plans = (show.home?.plans ?? []).filter((p) => p.couchId === couchId && p.seasonId === seasonId);
  const together = !show.solo && couchId && !plans.some((p) => p.episode === up.number);
  // In the part about the episode up next (docs/PLAN-tonight-e.md), so no heading: its card above (the Start card an hour before
  // airtime, else the caught-up card) names it and holds Watch along. Catching up, the card is an earlier episode's: a small label
  // says this is the next airing's.
  // A show's Tonight (A 2.0): the header's answer names the next airing and the one action holds Watch along, so only the plans stay.
  const covered = show.header.show.kind !== "sport" || (sit ? sit.n === up.number : !!upNextCardFor(show, null, now));
  return (
    <section data-next-episode={up.number} className="mt-3.5 px-4">
      {!covered && (
        <p className="mb-1 text-[12px] font-bold uppercase tracking-[.08em] text-muted-foreground">
          {epName({ ...show.words, ep: show.words.episode }, up.number, "tag")} {t != null ? `airs ${airDay(t, now)}` : "is next"}
        </p>
      )}
      <div className="flex flex-col">
        {!covered && (
          <button type="button" data-next-watch onClick={() => openWatch(up.number)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
            <Tv className="size-5 flex-none text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Watch along</b>
              <small className="block text-detail text-muted-foreground">
                {show.header.show.kind === "sport" ? `Opens at ${startWord(show.header.sportsLeague)} · the plays, your games and the couch’s room` : "Opens at airtime · a clock beside your TV, the couch’s reactions in step"}
              </small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
        {couchId && <PlanPlates plans={plans} me={me.id} />}
        {together && (
          <button type="button" data-next-together onClick={() => openPlan({ kind: "new", seasonId, couchId: couchId!, episode: up.number })} className={`nd-press flex min-h-[60px] w-full items-center gap-3 border-border py-2 text-left ${games ? "border-t" : "border-t first:border-t-0"}`}>
            {/* A show's rows wear the Watch along row's sign, so the three read as one list. */}
            {games ? <Users className="size-5 flex-none text-muted-foreground" aria-hidden /> : <IconBox icon={Users} />}
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">{games ? "Watch it together" : "Plan it with the couch"}</b>
              <small className="block text-detail text-muted-foreground">{show.ownPace || show.streaming ? "Pick a time, start at the same moment, anyone can pause" : games ? "Ask the couch for the live airing, or pick a time" : `Ask who's in for ${epName(show.words, up.number, "short")} live, or pick a time`}</small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
        {bingo && <BingoRow target={bingoTarget(show, bingo)} icon={!games} title={bingo === up.number ? "Your bingo card" : undefined} />}
        {/* Its quick games (tonight-night-spec.md block 5): yours with your move's state, then the couch's you could join. */}
        {games && <TonightNights show={show} part="next" />}
        {games && <JoinRows show={show} ep={up.number} />}
        {more && call && <CallRow target={{ seasonId, couchId, episode: call, label: showLabel(show), solo: show.solo }} />}
        {more && finales.map((g) => <SheetRow key={g.leagueId} move={g.sheet!} target={{ seasonId, leagueId: g.leagueId, episode: null, game: g.name, finale: true }} />)}
        {more && couchId && (polls.data?.polls ?? []).filter((p) => p.open).map((p) => <PollRow key={p.id} p={p} couchId={couchId} />)}
        {more && seen && <CallResultRow target={{ seasonId, couchId, episode: seen, label: showLabel(show), solo: show.solo }} need="mine" />}
        {more && seen && sheets.map((g) => <SheetResultRow key={g.leagueId} target={{ seasonId, leagueId: g.leagueId, episode: seen, game: g.name }} />)}
      </div>
    </section>
  );
}

/** "Sat", or "tonight" / "tomorrow" when it's that close. */
function airDay(t: number, now: number): string {
  const d = dayDiff(t, now);
  if (d === 0) return "tonight";
  if (d === 1) return "tomorrow";
  return new Date(t).toLocaleString("en-US", { weekday: "short" });
}

const bingoTarget = (show: ShowData, episode: number): BingoTarget => ({
  seasonId: show.header!.seasonId,
  couchId: show.couch?.id ?? null,
  episode,
  label: showLabel(show),
  solo: show.solo,
});

/**
 * The BINGO notice's link ("riley called BINGO · Look at their card", docs/PLAN-bingo-bank.md step 3): `?bingo=<episode>&of=<user>`
 * opens their card once the show's here, then leaves the URL (the server decides what of it you may see yet).
 */
function BingoLink({ show }: { show: ShowData }) {
  const params = useSearchParams();
  const n = Number(params.get("bingo")) || null;
  const of = params.get("of");
  const done = useRef<string | null>(null);
  useEffect(() => {
    const asked = `${n}:${of}`;
    if (!n || !show.header || done.current === asked) return;
    done.current = asked;
    openBingo({ ...bingoTarget(show, n), of: of ? { userId: of } : null });
    const url = new URL(window.location.href);
    url.searchParams.delete("bingo");
    url.searchParams.delete("of");
    window.history.replaceState(null, "", url);
  }, [n, of, show]);
  return null;
}

/** While the episode's on (the mock's during phase): your bingo card, tick it as it happens. Under the episode's card, in the part
 *  that's about it, so no heading of its own (it used to say "Ep N · On air" over nothing else). */
function OnTonight({ show }: { show: ShowData }) {
  const up = show.upNext;
  if (!up?.live || toBingo(show) !== up.number || !show.header) return null;
  return (
    <section data-on-tonight={up.number} className="mt-3.5 px-4">
      <BingoRow target={bingoTarget(show, up.number)} />
    </section>
  );
}
