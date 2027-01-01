"use client";

import { KeyRound } from "lucide-react";
import { type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChangesPage } from "../backstage/changes";
import { FreezeRow } from "../backstage/freeze";
import { SettingsList } from "../backstage/game-settings";
import { ResultsPage } from "../backstage/results";
import { RulesPage } from "../backstage/rules";
import { PutAway, useAfter } from "../backstage/settings";
import { useBackstage, useGameSettings } from "../data";
import { useNav } from "../nav";
import { JobRow, RUNNER_JOBS } from "../manage/jobs";
import { GameSettingsPage, useGameSettingsPage } from "../manage/settings-page";
import { paths, type BackstagePage } from "../routes";
import { isOneNight } from "@/lib/game/show-words";
import { openStartGame } from "../couch/start-game";
import { Rows } from "../settings/rows";
import { Btn, EmptyState } from "../ui/parts";
import { ShowBar } from "../ui/show-bar";
import { PickHost } from "../show/replace/host";
import { isTabOf, useShow, type ShowData } from "../show/use-show";

// What was Backstage (settings Round 3a retired it: docs/design-round/settings-r3-spec.md, "Retiring Backstage"). Its address
// stays, so old links and pushes land somewhere true:
// - its home, Members & roles and Game settings are **Games you run**: the games you run on this show, a row each with what
//   needs you, each opening its settings (manage/settings-page.tsx), finished ones folded, and Bring a game back below;
// - Recent changes is the couch's to read, as before;
// - Results (a runner's fix, reached from an episode) and the rulebook (This season's rules) are pages a game's settings open,
//   titled for what they are, their Back to Games you run;
// - Waivers is Games you run too: who's replaced, and a sport's week and how its waivers work, live on a game's settings (the user's pick on 3a's
//   story, 2026-11-21), so an old /backstage/waivers link lands on the list of games.

const TITLES = { results: "Results", rules: "This season's rules" } as const;

export function BackstageScreen({ seasonId, page }: { seasonId: string; page?: BackstagePage }) {
  const show = useShow(seasonId);
  const nav = useNav();
  const name = show.header?.show.name ?? "Show";
  const runs = show.runs.length > 0;
  const bar = (title: string, back: { label: string; to: string; accepts?: (prev: string) => boolean }, status?: ReactNode) =>
    show.header ? (
      <ShowBar
        show={{ seasonId, name, seasonNumber: show.header.seasonNumber, seasonCalled: show.header.seasonCalled, artUrl: show.header.show.artUrl, backdropUrl: show.header.show.backdropUrl }}
        back={{ label: back.label, onClick: () => nav.back(back.to, back.accepts) }}
        status={status}
        title={title}
      />
    ) : (
      <div className="h-24 animate-pulse bg-card" aria-busy />
    );
  const toShow = { label: name.replace(/^The /, ""), to: paths.show(seasonId), accepts: isTabOf(seasonId) };
  const toGames = { label: "Games you run", to: paths.backstage(seasonId) };
  const fromGame = !!useSearchParams().get("game");

  if (page === "history") {
    return (
      <>
        {bar("Recent changes", toShow)}
        <ChangesPage seasonId={seasonId} show={show} />
      </>
    );
  }
  if (show.header && !runs) {
    return (
      <>
        {bar("Games you run", toShow)}
        <EmptyState
          icon={KeyRound}
          title="You don’t run a game here"
          line="Start one and it’s yours to run, or somebody who runs one can make you a helper."
          action={
            show.couch && show.ready && !show.watchingPrivately ? (
              <Btn wide onClick={() => openStartGame({ seasonId, couchId: show.couch!.id })}>
                Start a game
              </Btn>
            ) : undefined
          }
        />
        {/* Every game you ran here put away: still the way to bring one back (asked only then: a player's ask is refused). */}
        {show.couch && show.games.some((g) => g.archived && g.yourRole === "commissioner") && (
          <div className="px-4 pb-12">
            <PutAway seasonId={seasonId} couchId={show.couch.id} />
          </div>
        )}
      </>
    );
  }
  if (page === "results" || page === "rules") {
    const Page = { results: ResultsPage, rules: RulesPage }[page];
    // Opened from a game's settings (`?game=`): Back says so, and history takes it there.
    const back = fromGame ? { label: "Settings", to: paths.backstage(seasonId), accepts: () => true } : toGames;
    return (
      <>
        {bar(page === "rules" && isOneNight(show.words) ? "This show's rules" : TITLES[page], back)}
        <Page seasonId={seasonId} show={show} />
        <GameSettingsPage seasonId={seasonId} show={show} />
      </>
    );
  }
  return (
    <>
      {bar("Games you run", toShow)}
      <GamesYouRun seasonId={seasonId} show={show} />
    </>
  );
}

/** Games you run here: what needs you, then the games (running, a night's, finished), each opening its settings. */
function GamesYouRun({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const couchId = show.couch?.id ?? null;
  const bs = useBackstage(seasonId, couchId, null, { enabled: show.runs.length > 0 });
  const data = useGameSettings(seasonId, couchId);
  const one = useGameSettingsPage();
  const after = useAfter();
  const jobs = (bs.data?.needs ?? []).filter((n) => RUNNER_JOBS.has(n.id));
  if (!data.data || !couchId) return <div aria-busy className="mx-4 mt-5 h-64 animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />;
  const sport = !!show.header?.sportsLeague;
  const freezes = data.data.games.filter((g) => g.commissioner).length;
  return (
    <div data-games-you-run className="flex flex-col gap-3.5 px-4 pb-12 pt-5">
      {jobs.length > 0 && (
        <Rows data="needs">
          <div data-runner-jobs>
            {jobs.map((n, i) => (
              <JobRow key={`${n.id}-${n.leagueId ?? ""}-${n.request?.id ?? ""}`} seasonId={seasonId} couchId={couchId} need={n} must={i === 0} />
            ))}
          </div>
        </Rows>
      )}
      <SettingsList seasonId={seasonId} couchId={couchId} games={data.data.games} show={show} needs={new Set(jobs.flatMap((n) => n.leagueId ?? []))} onOpen={(id) => one.showWith({ game: id, from: "games" })} />
      {/* (A show's is with the season's rules: backstage/rules.tsx.) */}
      {sport && freezes > 0 && <FreezeRow seasonId={seasonId} couchId={couchId} n={freezes} frozen={data.data.games.some((g) => g.commissioner && g.frozen)} after={after} />}
      <PutAway seasonId={seasonId} couchId={couchId} />
      <GameSettingsPage seasonId={seasonId} show={show} />
      {!sport && <PickHost show={show} seasonId={seasonId} />}
    </div>
  );
}
