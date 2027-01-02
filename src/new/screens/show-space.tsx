"use client";

import { MovesListSheet } from "../show/moves-list";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronRight, Ellipsis, Tv } from "lucide-react";
import { calm, justAired, ticks } from "../clock";
import { chatCouch, fill, useFill, useChatBadge, useAiredEpisodes, useMomentVotes } from "../data";
import { leaveToDesk, ReadOnlyPanel } from "../read-only";
import { READ_ONLY_SAYS } from "@/lib/read-only";
import { useNav } from "../nav";
import { isShowTab, paths, SHOW_TABS, type ShowTab } from "../routes";
import { startTuneBack, tunedIn, useTuningIn } from "../tune-in";
import { Cast } from "../show/cast";
import { OneChatPage } from "../show/one-chat";
import { MovesSheet } from "../show/dock";
import { ProgressControl } from "../show/progress";
import { nightNow, UsNightOn } from "../show/us/night";
import { showLabel } from "../show/react";
import { MovesStrip, RunnerJobs, stripState } from "../show/strip";
import { StartCard, UpNextCard, useStartSituation } from "../show/start-card";
import { SeenItCard } from "../show/seen-it";
import { RemindSheet } from "../show/remind";
import { useMe } from "../session";
import { Episodes } from "../show/episodes";
import { Roster } from "../show/roster";
import { Games } from "../show/games";
import { HowItWorksPage } from "../show/how-it-works";
import { LeftRevealRow, MorningSheet, RevealScreen } from "../show/reveal";
import { PaceRevealAgain } from "../show/pace-plate";
import { ShowStatsPage } from "../show/stats";
import { Tonight } from "../show/tonight";
import { WaiverOverlays } from "../show/waivers";
import { Avatar, useNow } from "../ui/bars";
import { Loaded, useShown } from "../ui/loaded";
import { toast } from "../ui/toast";
import { EmptyState, GuardChip } from "../ui/parts";
import { ShowBar, TabBar } from "../ui/show-bar";
import { openCouchSheet } from "../couch/couch-sheets";
import { ChatAlone } from "../couch/chat-alone";
import { atEnd, caughtUpLine, knownMark, marksOf, type Mark, type Pace, type Where } from "../couch/where";
import { PoolPage } from "../show/solo";
import { MakeGamePage } from "../show/make-game";
import { GettingReadySheet, ReadyChip, ReadyLine, useFillSync } from "../show/getting-ready";
import { WatchAlongPage } from "../show/watch-open";
import { EpisodeAskHost } from "../show/episode-ask";
import { FaceHost } from "../face/face-host";
import { ShowNotifySheet } from "../show/notify-sheet";
import { openShowOptions, ShowOptionsButton } from "../settings/show-options";
import { epTitle, isOneNight } from "@/lib/game/show-words";
import { MovesRun } from "../show/moves-run";
import { PickHost } from "../show/replace/host";
import { CastPage, HeldTab } from "../show/every/page";
import { TonightHeader, useTonightLab } from "../show/tonight/header";
import { EpisodesHeader } from "../show/record/header";
import { CastHeader } from "../show/cast-header";
import { Held as EpisodeHeld, ShowEpisodes } from "../show/record/page";
import { LookProvider } from "../show/tonight/motion";
import { EpisodeFocus } from "../show/tonight/strip";
import { useShow, openWhere, seasonOver, allOut, couchPeople, type ShowData } from "../show/use-show";
import { TonightAction } from "../show/tonight/action";
import { StoryAsks } from "../show/story/asks";
import { StoryGet } from "../show/story/get-row";
import { comingNow, ComingHeader } from "../show/tonight/coming";

export type { ShowData };

// A show space (/show/[seasonId]/[tab]): the show bar (the show's art, where the next episode is, the ⋯ menu), the
// five tabs (Tonight · Episodes · Games · Cast · Chat; solo drops Chat; each in src/new/show/), the moves dock above
// the tab bar, and what opens over them: Your moves, How it works. Ported from the mock in 0d (show.js, dock.js,
// refine.js tabTonight, gamestab.js, explorer.js, rulebook.js howPage); on real leagues since step 1 (your moves, the
// tables, How it works), the cast and its stats since step 3, the couch's chat since step 4, the rest on fixtures behind
// Preview.

/** Where the show is, for the show bar: on air, results to reveal or waiting for them, then where the next episode is
 *  (calm days, a ticking clock inside the last day). A streaming season (step 14): when it drops, then all of it out. */
function useAirStatus(show: ShowData): ReactNode {
  const { upNext, latestAired, episodes } = show;
  // A team's game by its name ("KC @ BUF"), else "Ep 4".
  const ep = (n: number) => epTitle(show.words, n, "tag");
  const t = upNext?.airAt ? Date.parse(upNext.airAt) : null;
  const now = useNow(t != null && ticks(t));
  if (show.streaming && !episodes?.reveal) {
    if (show.dropAt != null && show.dropAt > now) return ticks(show.dropAt, now) ? `Drops in ${calm(show.dropAt, now)}` : `Drops ${calm(show.dropAt, now)}`;
    return allOut(show);
  }
  if (show.ownPace && !upNext && !episodes?.reveal && !episodes?.waiting) return allOut(show);
  if (upNext?.live) {
    return (
      <>
        <i className="size-2 animate-pulse rounded-full bg-live" aria-hidden />
        On air · {ep(upNext.number)}
      </>
    );
  }
  if (episodes?.reveal) return `${ep(episodes.reveal.episode)} ${episodes.reveal.stage === "early" ? "early results" : "results are in"}`;
  if (episodes?.waiting) return `${ep(episodes.waiting.episode)} ${justAired(episodes.waiting.airAt) ? "just aired" : "aired"}`;
  if (upNext && t != null) return `${ep(upNext.number)} · ${calm(t, now)}`;
  if (seasonOver(show)) return "Season over";
  if (latestAired) return `${ep(latestAired)} aired`;
  return null;
}

/** The (tabs) layout: the show bar over the tab's content, the tab bar under it. */
export function SpaceFrame({ seasonId, children }: { seasonId: string; children: ReactNode }) {
  const pathname = usePathname();
  const seg = pathname.split("/")[3] ?? "tonight";
  const tab: ShowTab = isShowTab(seg) ? seg : "tonight";
  const show = useShow(seasonId);
  // Castaways of a show says where you are itself, beside Faces and Stats; its own pages (a stat, a person) have their own top
  // (docs/PLAN-every-stat.md). Nothing's due there: the moves are Tonight's and Games'.
  const cast = tab === "cast" && !!show.header && show.header.show.kind !== "sport";
  const inner = tab === "cast" && !!pathname.split("/")[4];
  const nav = useNav();
  const status = useAirStatus(show);
  const ro = show.readOnly;
  // The Chat tab's badge, every 30 s (the open chat polls its own instead, and reading it clears this). Read-only: the
  // couch's chat is theirs, so not even its count.
  const badge = useChatBadge(seasonId, ro ? null : chatCouch(show), show.episodes?.reveal?.episode ?? null, tab !== "chat");
  // The Tune in bumper holds until the page is whole, then folds into the header. Tonight says so itself, once its own sections are in
  // too (TabScreen's Whole); another tab once its own read, your games and the episodes are; a show that isn't there at once. A read
  // that failed is settled too (the final review, finding 5: it held to the 8 s cap): the page says so with its Try again (show.stuck;
  // the show's own read failing, show.error, as TabScreen's hold counts it), never more of a wait for something that isn't coming.
  const readsDone = !!show.header && (!!show.space || !!show.error);
  const settled = (readsDone && (show.stuck || (show.known && tab !== "tonight"))) || show.notFound;
  useEffect(() => {
    if (settled) tunedIn(seasonId);
  }, [settled, seasonId]);
  // Tonight on screen, whole, in this visit to it (its TabScreen's Whole says so as it shows, and takes it back as it goes): never the
  // bumper's word, which another tab or an earlier visit gives (the third review, finding 2: Games then Tonight showed the buttons, the
  // start card and the strip a wave before Tonight's own sections).
  const [whole, setWhole] = useState(false);
  // Getting it ready (show/getting-ready.tsx): while its rules, cast or episodes are being got, the header's chip and line say
  // so; a season you follow with nobody in its cast, or of a show that isn't a game yet, and nothing getting it, is started here, once a visit.
  const filling = ro ? null : (show.header?.filling ?? null);
  const fillRead = useFill(seasonId, !!filling);
  const f = fillRead.data;
  useFillSync(seasonId, f);
  const qc = useQueryClient();
  const started = useRef(false);
  const mine = show.following || show.plays;
  useEffect(() => {
    if (filling !== "missing" || started.current || !mine) return;
    started.current = true;
    fill
      .start(seasonId)
      .then((s) => qc.setQueryData(["new-design", "fill", seasonId], s))
      .catch(() => undefined);
  }, [filling, mine, seasonId, qc]);
  // (An answer that needs a person before it's a game is over: "Not a game yet" and its Make it a game say so, not a chip that says it stopped.)
  const fillOn = !!f && (f.status === "going" || (f.status === "stuck" && !f.needsLook));
  // Round 2k: on a night with an episode for you, Tonight's Start card (show/start-card.tsx) sits under the header (your mark and the
  // timeline) with Before you watch under it, in place of the control's buttons and the strip.
  const sitAny = useStartSituation(show);
  // Not before your games and the episodes are in: until then nothing is offered (the user, 2026-12-18), the control holds the place.
  // On Tonight, not before its sections are in too, so the buttons and the page under them appear once (the user's review, 2026-12-18).
  // What's under the control mounts from the first frame, hidden on Tonight until the page is whole, so its own reads (the watch
  // along's card, what's aired, the episode's calls) go with the page's, never a second wave: before your games are in it reads with
  // what Home's cache says (`sitAny`, a guess that only ever costs a read, never a frame), then with what they say.
  const dataKnown = show.known;
  const known = dataKnown && (tab !== "tonight" || whole);
  // An episode that's on has its card over everything on the Games tab, and Watch along is on it (us/night.tsx).
  const nightOn = tab === "games" && !ro && !!nightNow(show, 0)?.on;
  // (With a move still to make before you watch, that's first and the card's under it.)
  const moveFirst = nightOn && stripState(show)?.tone === "due";
  // Tonight A 2.0 (docs/PLAN-tonight-a2.md part 1): a show's Tonight draws its art header (the answer, the season strip, the couch) in
  // the tall bar's and the progress control's place, and the one action under Due. A sport's Tonight keeps today's frame.
  const a2 = tab === "tonight" && !!show.header && show.header.show.kind !== "sport";
  // (A show's episode to watch is there while the show's looked up, and after it's stopped: the page said "One to watch" with nothing to tap.)
  const sit = tab === "tonight" && !ro && (a2 || !fillOn) ? sitAny : null;
  // A show's Episodes is an episode at a time (docs/PLAN-episodes-tab.md): its header holds the season's strip, Tonight's own, and the
  // episode the page under it is on. A sport's keeps the bar.
  // A season that hasn't started: how long until it does, in the answer's place, and its own page under it (show/tonight/coming.tsx).
  const minute = useNow(false);
  const coming = a2 && !sitAny && comingNow(show, minute);
  const eps = tab === "episodes" && !!show.header && show.header.show.kind !== "sport";
  const lab = useTonightLab(show, a2 || eps || (cast && !inner));
  // Its motion (show/tonight/motion.tsx): news since your last look, once Tonight is whole and nothing covers it (the Tune in bumper; a
  // page pushed over it, the reveal's above all: it closes back onto the episode you've just seen, and that's the news). Read-only it's settled: a look-in isn't your last look.
  const me = useMe();
  const covered = !!useSearchParams().get("page");
  const tuning = useTuningIn(seasonId);
  const looking = { id: `${me.id}:${seasonId}`, ready: a2 && !ro && !!lab, shown: a2 && known && !!lab && !covered && !tuning, mark: lab?.mark ?? 0, stage: lab?.stage ?? "" };
  const seenKey = (show.people ?? []).map((p) => `${p.userId}:${p.seen ?? ""}`).join(",");
  const people = useMemo(() => Object.fromEntries((show.people ?? []).map((p) => [p.userId, p.seen ?? null])), [seenKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (show.notFound) {
    return <EmptyState icon={Tv} title="Show not found" line="It may have been removed." />;
  }
  // (An award show's nominees are nobody's cast: they get a place of their own, docs/PLAN-award-shows.md, section 8. Till then there's no empty one. And it's one night, so there's
  // no list of them either: how it went, its GIFs and your mark are on Tonight, a tap from its own page.)
  const tabs = SHOW_TABS.filter((t) => !(t === "chat" && show.solo) && !((t === "cast" || t === "episodes") && show.header?.show.kind === "awards"));
  // The Chat tab is the couch's one Chat, on this show (docs/PLAN-talk.md slice 4): it has its own top, the posters, and keeps its own room for its box.
  // Somebody on no couch has the show's bar over what it says to them (couch/chat-alone.tsx).
  const chat = tab === "chat" && !ro && !(show.home && !show.couch);
  // Room under the content for what sits over its foot: the tab bar. (The dock went in the design round's step 3:
  // the strip under the show bar says what's yours to set on every tab but Chat.)
  const foot = chat ? 0 : pathname.endsWith("/cast/table") ? 66 : 96;
  const back = ro
    ? { label: "Desk", onClick: () => leaveToDesk(nav, ro) }
    : // Home: the Tune in's reverse, the header dropping into the show's card (else the usual move). Back past the show's own pages you
      // jumped between, to the hub you came from, rather than a new hub on top of them.
      { label: "Home", onClick: () => nav.back(paths.home, undefined, startTuneBack(seasonId) ? "tune" : undefined, (p) => p.startsWith(`/show/${seasonId}/`)) };
  const menu = ro ? <ReadOnlyMenu /> : <ShowMenu seasonId={seasonId} show={show} />;
  return (
    <LookProvider {...looking} people={people}>
    {/* The strip and Last time's pager (part 2) on one episode (A 2.0: a tap on a box opens its card; the pager moves the ring). */}
    <EpisodeFocus start={a2 ? (lab?.last?.number ?? null) : null}>
      {coming ? (
        <ComingHeader show={show} back={back} menu={menu} chip={fillOn ? <ReadyChip f={f} /> : undefined} line={fillOn ? <ReadyLine f={f} /> : undefined} />
      ) : a2 ? (
        // The page appears once (the user, 2026-12-18): the answer and the strip with the rest of Tonight, their places held till then.
        <TonightHeader show={show} lab={known ? lab : null} back={back} menu={menu} chip={fillOn ? <ReadyChip f={f} /> : undefined} line={fillOn ? <ReadyLine f={f} /> : undefined} />
      ) : eps ? (
        <EpisodesHeader show={show} lab={lab} back={back} menu={menu} chip={fillOn ? <ReadyChip f={f} /> : undefined} line={fillOn ? <ReadyLine f={f} /> : undefined} />
      ) : cast && !inner ? (
        <CastHeader show={show} lab={lab} back={back} menu={menu} chip={fillOn ? <ReadyChip f={f} /> : undefined} line={fillOn ? <ReadyLine f={f} /> : undefined} />
      ) : inner || chat ? null : show.header ? (
        <ShowBar
          show={{ seasonId, name: show.header.show.name, seasonNumber: show.header.seasonNumber, seasonCalled: show.header.seasonCalled, artUrl: show.header.show.artUrl, backdropUrl: show.header.show.backdropUrl }}
          tall={tab === "tonight"}
          back={back}
          // On Tonight the progress control says where the show is (step 3); the chip is the other tabs' short form of it.
          // The progress control says where the show is: tall on Tonight, a line under the bar elsewhere (step 4). Read-only keeps the chip.
          status={fillOn ? <ReadyChip f={f} /> : tab === "tonight" || !ro ? undefined : status}
          progress={fillOn ? <ReadyLine f={f} /> : undefined}
          menu={menu}
          below={ro ? <CouchLine show={show} /> : <ProgressControl show={show} pageKnown={known} startCard={sit} upCard={tab === "tonight" && !sit && !fillOn && dataKnown} />}
        />
      ) : (
        <div className={`animate-pulse bg-card ${tab === "tonight" ? "min-h-[calc(100svh-300px)]" : "h-24"}`} aria-busy />
      )}
      <main style={{ paddingBottom: foot ? `calc(${foot}px + env(safe-area-inset-bottom, 0px))` : undefined }}>
        {!ro && tab !== "tonight" && !eps && !cast && !inner && !chat && show.header && <ProgressControl show={show} compact watchBelow={nightOn} />}
        <div data-under-control hidden={tab === "tonight" && !known}>
          {nightOn && !moveFirst && <UsNightOn show={show} />}
          {/* Somebody in a game of yours wants to know what you saw (story/asks.tsx): a tap, before anything of your own. */}
          {a2 && !ro && !coming && <StoryAsks show={show} />}
          {/* A 2.0: Due (the strip; under a Start card its Before you watch is the card's), then the one action. */}
          {a2 && !ro && !coming && <MovesStrip show={show} tab={tab} night={!sit} jobs={false} />}
          {a2 && !ro && !coming && <TonightAction show={show} sit={sit} />}
          {/* The last one's answers, where nobody's got them yet (story/get-row.tsx). */}
          {a2 && !ro && !coming && <StoryGet show={show} />}
          {a2 && !ro && <RunnerJobs show={show} />}
          {/* A reveal you left early comes before the episode up next: it's the one before (BACKLOG 291). */}
          {tab === "tonight" && !a2 && !ro && <LeftRevealRow show={show} />}
          {/* Playing together, an episode ended with its results in: "Seen it?" first (BACKLOG 451), the Start card under it. */}
          {tab === "tonight" && !a2 && !ro && <SeenItCard show={show} play />}
          {sit && !a2 && <StartCard show={show} sit={sit} />}
          {/* Caught up with nothing on yet: the next episode as a short card in the same place (docs/PLAN-tonight-e.md). */}
          {!sit && tab === "tonight" && !a2 && !ro && !fillOn && <UpNextCard show={show} />}
          {!ro && !a2 && !eps && !cast && !inner && tab !== "chat" && show.header && <MovesStrip show={show} tab={tab} night={!sit} />}
          {moveFirst && <UsNightOn show={show} />}
        </div>
        {/* A page of Castaways (a stat, a person) is read off the address, so one opens on the tap (nav.tsx `open`). */}
        <TonightShown.Provider value={setWhole}>{inner && !show.notFound ? <CastPage seasonId={seasonId} /> : children}</TonightShown.Provider>
      </main>
      <TabBar
        seasonId={seasonId}
        tabs={tabs}
        current={tab}
        badges={ro ? {} : { tonight: show.movesDue + (show.episodes?.reveal ? 1 : 0), chat: tab === "chat" ? 0 : (badge.data?.unread ?? 0) }}
        sport={show.header?.show.kind === "sport"}
        labels={show.header ? { episodes: show.words.episodesTab, cast: show.words.peopleTab } : null}
      />
      {/* Read-only (src/new/read-only.tsx): only what's for looking, How it works and the stats page. */}
      {!ro && (
        <>
          <MovesSheet show={show} seasonId={seasonId} />
          <MovesListSheet show={show} />
          <MovesRun show={show} />
          <PickHost show={show} seasonId={seasonId} />
          <RemindSheet show={show} />
          <RevealScreen show={show} seasonId={seasonId} />
          <PaceRevealAgain show={show} seasonId={seasonId} />
          <MorningSheet show={show} seasonId={seasonId} />
          <GettingReadySheet seasonId={seasonId} />
          <EpisodeAskHost show={show} seasonId={seasonId} />
        </>
      )}
      {/* Somebody's card (openFace), over any tab: read-only too. */}
      <FaceHost show={show} seasonId={seasonId} />
      {show.header && (
        <HowItWorksPage seasonId={seasonId} couchId={show.couch?.id ?? null} name={show.header.show.name} seasonNumber={show.header.seasonNumber} seasonCalled={show.header.seasonCalled} artUrl={show.header.show.artUrl} />
      )}
      {show.header?.show.kind === "sport" && <ShowStatsPage seasonId={seasonId} couchId={show.couch?.id ?? null} name={show.header.show.name} show={show} />}
      {!ro && (
        <>
          {/* The season's public pool (step 9 part 3), pushed from the Games tab or Home's Play on your own (?page=pool). */}
          <PoolPage show={show} />
          {/* Make it a game (step 10 part 2a), pushed from the Games tab, Tonight's plate or the ⋯ menu (?page=make). */}
          {show.header && <MakeGamePage show={show} />}
          {/* Watch along (step 13), over the show from Tonight's card, the hub or a link (?page=watch&ep=). */}
          <WatchAlongPage show={show} />
          <WaiverOverlays seasonId={seasonId} show={show} />
        </>
      )}
    </EpisodeFocus>
    </LookProvider>
  );
}

/** The ⋯ menu while read-only: everything in it would change something (the mock's DG_WRITE has #showMenu). */
function ReadOnlyMenu() {
  return (
    <button type="button" aria-label="Show menu: read-only" data-read-only-menu onClick={() => toast.quiet(READ_ONLY_SAYS)} className="grid size-11 place-items-center rounded-[3px] text-white">
      <Ellipsis className="size-5" aria-hidden />
    </button>
  );
}

/** Tonight's couch line: who's on this show with you, and how many games; on a show with no game here, who on the couch
 *  watches it (the mock's "2 on the couch watch"), "Streaming" on a season that drops at once (step 14), and "Not a game yet"
 *  on a show nobody's set up. */
function CouchLine({ show }: { show: ShowData }) {
  const me = useMe();
  const games = show.games.length;
  const watchers = games ? null : (show.people ?? []).filter((p) => p.watching || p.playing.length);
  const faces = watchers ?? show.people;
  // Who's seen what (the user's pick B, 2026-11-01): once anyone else here shares how far they are and something has aired,
  // the faces move into the numbered line under this one (WhereLine), from couchPeople, so the header doesn't grow under you.
  const seasonId = show.header?.seasonId ?? null;
  const { known, quiet } = marksOf(couchPeople(show, me.id), { id: me.id, name: me.name, seen: knownMark(show) });
  const where = !show.readOnly && !show.solo && !!show.couch && !!seasonId && show.latestAired > 0 && known.some((w) => !w.you);
  const pace: Pace = { aired: show.latestAired, total: show.header?.episodeCount ?? 0, ownPace: show.ownPace, word: show.words.episode };
  return (
    <>
      <CouchText show={show} faces={where ? null : faces} watchers={watchers} games={games} />
      {where && show.couch && seasonId && <WhereLine known={known} quiet={quiet} pace={pace} couchId={show.couch.id} seasonId={seasonId} />}
    </>
  );
}

/** The couch line's own words (and, without the numbered line under it, its faces). */
function CouchText({ show, faces, watchers, games }: { show: ShowData; faces: ShowData["people"]; watchers: ShowData["people"]; games: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2 pt-2.5 text-detail font-semibold" data-couch-line>
      {faces && faces.length > 0 && (
        <span className="flex">
          {faces.slice(0, 6).map((p, i) => (
            <span key={p.userId} className={`rounded-[3px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-1.5" : ""}`}>
              <Avatar id={p.userId} name={p.name} size={24} />
            </span>
          ))}
        </span>
      )}
      {show.readOnly
        ? `${show.readOnly.couch} · ${show.readOnly.name}`
        : show.solo
          ? "Watching solo"
          : watchers
            ? watchers.length
              ? `${watchers.length} on the couch ${watchers.length === 1 ? "watches" : "watch"}`
              : (show.couch?.name ?? "Your couch")
            : `${show.couch?.name ?? "Your couch"} · ${games} ${games === 1 ? "game" : "games"}`}
      {show.streaming && (
        <span data-streaming className="type-kicker rounded-[2px] px-[7px] py-[2px] outline-1 -outline-offset-1 outline-dashed outline-white/60">
          Streaming
        </span>
      )}
      {!show.ready && (
        <span data-not-a-game className="type-kicker rounded-[2px] px-[7px] py-[2px] outline-1 -outline-offset-1 outline-dashed outline-white/60">
          Not a game yet
        </span>
      )}
    </div>
  );
}

/**
 * The couch on this show, numbered (the user's pick B of the 2026-11-01 mocks): each face with the last episode they've seen
 * under it (yours ringed, the caught-up in bold, "–" not started), then whoever plays here without their place shown, dimmed and
 * unnumbered; then "3 caught up" over "2 catching up". It opens who's seen what (couch/where-sheet.tsx). On the show's art, so
 * its words are white on a dark glass, never muted grey (DESIGN.md Show Art).
 */
function WhereLine({ known, quiet, pace, couchId, seasonId }: { known: Where[]; quiet: Mark[]; pace: Pace; couchId: string; seasonId: string }) {
  const all = [...known, ...quiet.map((m) => ({ ...m, seen: null }))];
  const shown = all.slice(0, all.length > 6 ? 5 : 6);
  const { top, under } = caughtUpLine(known, pace);
  return (
    <button
      type="button"
      data-where-line
      onClick={() => openCouchSheet({ kind: "where", couchId, seasonId })}
      aria-label={`Where everyone is: ${top}${under ? `, ${under}` : ""}`}
      className="nd-press mx-2 mt-2.5 flex min-h-[60px] items-center gap-3 rounded-[4px] bg-[rgba(16,14,21,.6)] px-2.5 py-2 text-left backdrop-blur-sm"
    >
      <span className="flex flex-none gap-1.5" aria-hidden>
        {shown.map((w) => (
          <span
            key={w.userId}
            data-where-face={w.you ? "you" : w.name}
            data-where-seen={w.seen ?? undefined}
            data-where-quiet={w.seen == null || undefined}
            className="flex w-6 flex-col items-center gap-1"
          >
            <span className={`rounded-[3px] ${w.you ? "outline-2 outline-offset-1 outline-white" : ""} ${w.seen == null ? "opacity-45 grayscale" : ""}`}>
              <Avatar id={w.userId} name={w.name} size={24} />
            </span>
            <span className={`${isOneNight({ episode: pace.word ?? "" }) ? "hidden" : ""} type-num text-[12px] leading-none ${w.seen != null && atEnd(w.seen, pace) ? "font-bold text-white" : "text-white/85"}`}>
              {w.seen == null ? " " : w.seen > 0 ? w.seen : "–"}
            </span>
          </span>
        ))}
        {all.length > shown.length && (
          <span className="flex w-6 flex-col items-center gap-1">
            <span className="type-num grid size-6 place-items-center rounded-[3px] bg-white/15 text-badge">+{all.length - shown.length}</span>
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-body-small font-semibold">{top}</b>
        {under && <small className="block truncate text-[12.5px] text-white/85">{under}</small>}
      </span>
      <ChevronRight className="size-5 flex-none text-white/85" aria-hidden />
    </button>
  );
}

/** The show's ⋯, the one sign on its bar (docs/design-round/settings-one-door.md): its options (settings/show-options.tsx), which the
 *  signed-in layout hosts, so Your shows opens the same sheet. A link can open them (`?page=you`, `?menu=1`: Your settings' Your shows
 *  before the round) or this show's Notifications (`?notify=1`: a push's Notification settings button). Read once, then the URL drops
 *  them, so back and a reload don't open them again. */
function ShowMenu({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const params = useSearchParams();
  const [notify, setNotify] = useState(() => params.get("notify") === "1");
  const linked = useRef(false);
  useEffect(() => {
    const you = params.get("page") === "you" || params.get("menu") === "1";
    if (linked.current || (!you && !params.get("notify"))) return;
    linked.current = true;
    const url = new URL(window.location.href);
    for (const k of ["menu", "notify", ...(you ? ["page"] : [])]) url.searchParams.delete(k);
    window.history.replaceState(null, "", url);
    if (you) openShowOptions(seasonId);
  }, [params, seasonId]);
  const nextAt = show.upNext && !show.upNext.live ? (show.upNext.airAt ?? null) : null;
  return (
    <>
      <ShowOptionsButton seasonId={seasonId} show={show} />
      <ShowNotifySheet seasonId={seasonId} open={notify} onOpenChange={setNotify} nextAt={nextAt} finished={show.header?.status === "completed"} />
    </>
  );
}

/** One tab's content. Everything past Tonight is spoiler-guarded, so it carries the one spoiler chip. */
export function TabScreen({ seasonId, tab }: { seasonId: string; tab: ShowTab }) {
  const show = useShow(seasonId);
  // Tonight's wait is the show bar's own placeholder, nothing under it (no grey blocks that then go).
  if (!show.header) return show.error ? <TabError /> : tab === "tonight" ? null : <TabSkeleton />;
  // Tonight appears once, whole: its sections mount at once, hidden, so their reads run beside your games' and the episodes', not after
  // them (BACKLOG 522), and it shows only once those are in too; until then the control's placeholder holds the page, nothing under it.
  // The show's own read too (the couch on the timeline, the schedule), unless it failed: the page never appears and then changes.
  const hold = tab === "tonight" && (!show.known || (!show.space && !show.error));
  return (
    // The tab's sections, all at once once they're in (ui/loaded.tsx); a tab of its own each time.
    // Tonight shows nothing under the control's placeholder while it loads, never grey blocks: the placeholder is the page's one wait.
    // A show's episode, and its Castaways, hold their own parts' places, as they do while their reads are out.
    <Loaded key={tab} fallback={tab === "tonight" ? null : show.header.show.kind === "sport" ? <TabSkeleton /> : tab === "episodes" ? <EpisodeHeld /> : tab === "cast" ? <HeldTab /> : <TabSkeleton />} hold={hold}>
      {tab === "tonight" && <Whole seasonId={seasonId} show={show} />}
      <div data-tab={tab}>
        {/* The one spoiler chip, where there's no progress control: the desk's read-only view (step 4 put the compact control on
            every other tab in its place). */}
        {tab !== "tonight" && show.readOnly && tab !== "chat" && !(tab === "cast" && show.header.show.kind !== "sport") && (
          <div className="px-4 pt-4">
            <GuardChip seenThrough={show.seenThrough} ep={show.words.ep} names={show.words.names} onChange={() => openWhere(show)} />
          </div>
        )}
        {tab === "tonight" && (show.readOnly ? <ReadOnlyPanel game={show.readOnly} kind="tonight" /> : <Tonight seasonId={seasonId} show={show} />)}
        {tab === "episodes" && (show.header.show.kind === "sport" ? <Episodes seasonId={seasonId} show={show} /> : <ShowEpisodes seasonId={seasonId} show={show} />)}
        {tab === "games" && <Games show={show} />}
        {/* A sport nobody's made a game of has a roster, not a cast with stats (show/roster.tsx). */}
        {tab === "cast" && (show.header?.show.kind === "sport" && !show.ready ? <Roster seasonId={seasonId} show={show} /> : <Cast seasonId={seasonId} show={show} />)}
        {tab === "chat" &&
          (show.readOnly ? <ReadOnlyPanel game={show.readOnly} kind="chat" />
          : show.home && !show.couch ? <div className="px-4"><ChatAlone about={showLabel(show)} /></div>
          : show.couch && <OneChatPage couch={show.couch} show={show} />)}
      </div>
    </Loaded>
  );
}

/** Tonight's own sections are on screen in this visit to it (SpaceFrame's `whole`): Whole sets it as they show, and clears it as they go. */
const TonightShown = createContext<(whole: boolean) => void>(() => {});

/** Tonight is on screen, whole: the Tune in bumper may fold, and the show bar's buttons appear with it (before the paint, so never a
 *  frame of the one without the other). Reads whose askers wait on your games start here, with Tonight's, so the page waits for
 *  them too: the strip's open vote on a moment (manage/moments.tsx) and what's aired (Seen it?, the step-through). The chat's badge is
 *  the frame's own read (keyed on the episode whose results wait), which the page waits for already: a second, keyed on Home's guess,
 *  was a read nothing used whenever the two differed (the third review, finding 5). */
function Whole({ seasonId, show }: { seasonId: string; show: ShowData }) {
  useMomentVotes(seasonId, show.couch?.id ?? null, show.games.some((g) => g.yourRole) && !show.readOnly);
  // Seen it? and the step-through ask what's aired once an episode out is past your mark: Home's read already says whether one is.
  useAiredEpisodes(show.latestAired > (show.seenThrough ?? 0) && (show.following || show.plays) && !show.readOnly ? seasonId : null);
  const shown = useShown();
  const setWhole = useContext(TonightShown);
  useLayoutEffect(() => {
    if (!shown) return;
    tunedIn(seasonId);
    setWhole(true);
    return () => setWhole(false);
  }, [shown, seasonId, setWhole]);
  return null;
}

/** A show that didn't load says so, with Try again (BACKLOG 85: the skeleton used to stay up for good). */
function TabError() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <div role="alert" data-tab-error className="px-4 pt-8">
      <b className="type-caption block text-[24px]">Couldn&rsquo;t load this show</b>
      <p className="mt-2 type-body text-muted-foreground">Check your connection, then try again.</p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await qc.refetchQueries({ queryKey: ["new-design"] }).catch(() => undefined);
          setBusy(false);
        }}
        className="nd-press mt-4 flex h-12 w-full items-center justify-center rounded-[4px] font-bold outline-1 -outline-offset-1 outline-edge"
      >
        {busy ? "Trying…" : "Try again"}
      </button>
    </div>
  );
}

function TabSkeleton() {
  return (
    <div aria-busy className="animate-pulse px-4 pt-5">
      <div className="h-7 w-40 rounded-[3px] bg-card" />
      <div className="mt-4 h-48 rounded-[4px] bg-card" />
      <div className="mt-6 h-24 rounded-[4px] bg-card" />
    </div>
  );
}
