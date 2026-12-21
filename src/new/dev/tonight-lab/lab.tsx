"use client";

// The Tonight lab (the Impeccable-only Tonight pass, 2026-12-21; notes in docs/design-round/tonight-impeccable/): four directions for
// Tonight on a show's real reads (useShow: the space, the episodes read, your games), and the Games tab holding the game cards that
// leave Tonight. Local development only (its route refuses anything else); nothing here is a production screen.
//   /show/<seasonId>/tonight-lab?d=A|B|C|D[&tab=games][&stage=pre|after|complete]
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { SHOW_TABS } from "../../routes";
import { useShow, type ShowData } from "../../screens/show-space";
import { TabBar, ShowBar } from "../../ui/show-bar";
import { MovesSheet } from "../../show/dock";
import { MovesListSheet } from "../../show/moves-list";
import { MovesRun } from "../../show/moves-run";
import { ProgressControl } from "../../show/progress";
import { MovesStrip } from "../../show/strip";
import { useGameDrill } from "../../show/game-sheets";
import { YourNight } from "../../show/night";
import { OwnPacePlates } from "../../show/pace-plate";
import { Games } from "../../show/games";
import { useNav } from "../../nav";
import { useNow } from "../../ui/bars";
import { useSeasonStats } from "../../data";
import { paths } from "../../routes";
import { labOf, type Lab, type Stage } from "../../show/tonight/data";
import { CouchDirection } from "./a-couch";
import { WallDirection } from "./b-wall";
import { CoverDirection } from "./c-cover";
import { RundownDirection } from "./d-rundown";
import { CouchDirection2, answerOf } from "./a2-couch";
import { MarkDoor } from "../../show/tonight/parts";
import { A2Games } from "./a2-games";
import { MotionConfig } from "motion/react";
import { LookProvider } from "../../show/tonight/motion";

const DIRECTIONS = { A: CouchDirection, B: WallDirection, C: CoverDirection, D: RundownDirection, A2: CouchDirection2 } as const;
type D = keyof typeof DIRECTIONS;

export function TonightLab({ seasonId, titles }: { seasonId: string; titles: Record<number, string> }) {
  const params = useSearchParams();
  const d = (Object.keys(DIRECTIONS).includes(params.get("d") ?? "") ? params.get("d") : "A") as D;
  const tab = params.get("tab") === "games" ? "games" : "tonight";
  const forced = (["pre", "after", "complete"] as const).find((s) => s === params.get("stage")) ?? null;
  const show = useShow(seasonId);
  const drill = useGameDrill(show);
  const now = useNow(false);
  // Someone who only watches has no game's cast: the season's, at their mark (the Cast tab's read).
  const watching = show.known && !(show.play ?? []).some((g) => g.cast?.length);
  // The season's stats at your mark: a watcher's cast, and every episode's moments for the recap cards.
  const stats = useSeasonStats(seasonId, show.couch?.id ?? null, null, show.known);
  const lab = useMemo(
    () => (show.header && show.known && (!watching || stats.data) ? labOf(show, now, forced as Stage | null, { stats: watching ? (stats.data?.cast ?? null) : null, book: stats.data ?? null, titles }) : null),
    [show, now, forced, watching, stats.data, titles]
  );
  // Where everyone on the couch was when you last looked (the motion's news: the couch's faces ride from there).
  const peopleKey = (show.people ?? []).map((p) => `${p.userId}:${p.seen ?? ""}`).join(",");
  const marks = useMemo(() => Object.fromEntries((show.people ?? []).map((p) => [p.userId, p.seen ?? null])), [peopleKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show.header || !lab) return <div aria-busy className="h-[352px] animate-pulse bg-card" />;
  const Direction = DIRECTIONS[d];
  const tabs = show.solo ? SHOW_TABS.filter((t) => t !== "chat") : SHOW_TABS;
  return (
    <div data-lab={d} data-stage={lab.stage} data-tab={tab}>
      <main style={{ paddingBottom: "calc(112px + env(safe-area-inset-bottom, 0px))" }}>
        {tab === "games" ? (
          <LabGames show={show} lab={lab} open={drill.open} a2={d === "A2"} />
        ) : (
          // Tonight in motion (docs/design-round/tonight-motion/): the look decides whether the first paint plays (news) or not.
          // Only the two directions the motion pass chose (A, C); B and D paint as the Impeccable-only pass left them.
          <MotionConfig reducedMotion="user">
            {d === "A" || d === "C" || d === "A2" ? (
              <LookProvider key={`${lab.mark}:${lab.stage}`} id={`${seasonId}:${d}`} mark={lab.mark} stage={lab.stage} people={marks}>
                <Direction show={show} lab={lab} open={(name) => drill.open({ kind: "cast", name })} />
              </LookProvider>
            ) : (
              <Direction show={show} lab={lab} open={(name) => drill.open({ kind: "cast", name })} />
            )}
          </MotionConfig>
        )}
      </main>
      <TabBar
        seasonId={seasonId}
        tabs={tabs}
        current={tab}
        badges={{ tonight: show.movesDue + (show.episodes?.reveal ? 1 : 0) }}
        labels={{ episodes: show.words.episodesTab, cast: show.words.peopleTab }}
      />
      <MovesSheet show={show} seasonId={seasonId} />
      <MovesListSheet show={show} />
      <MovesRun show={show} />
      {drill.sheets}
    </div>
  );
}

/** A 2.0's Games tab: where you are in Tonight's own words (the check: the app's progress row ran a bare "3:01:13" countdown). */
function A2Where({ show, lab }: { show: ShowData; lab: Lab }) {
  const now = useNow(true);
  const a = answerOf(lab, now);
  return (
    <div className="flex flex-wrap items-center gap-x-2 border-b border-border px-4 py-2">
      <MarkDoor show={show}>{a.door}</MarkDoor>
      <span className="type-small text-muted-foreground">· {a.big}{a.after ? `, ${a.after}` : ""}</span>
    </div>
  );
}

/**
 * The Games tab with the cards Tonight gives up (the user, 2026-12-21: "the game cards should live in one spot", and nothing of
 * them lost): the frame every other tab has (the compact bar, where you are, the strip), then the last episode's board for your
 * games as Tonight drew it (night.tsx YourNight: each game's night, its lineup's points one tap open; at the season's end, the
 * finished games' places), then the Games tab as it is.
 */
function LabGames({ show, lab, open, a2 }: { show: ShowData; lab: Lab; open: ReturnType<typeof useGameDrill>["open"]; a2?: boolean }) {
  const nav = useNav();
  const h = show.header!;
  return (
    <>
      <ShowBar
        show={{ seasonId: h.seasonId, name: h.show.name, seasonNumber: h.seasonNumber, artUrl: h.show.artUrl, backdropUrl: h.show.backdropUrl }}
        back={{ label: "Home", onClick: () => nav.back(paths.home) }}
      />
      {a2 ? <A2Where show={show} lab={lab} /> : <ProgressControl show={show} compact />}
      <MovesStrip show={show} tab="games" night />
      {/* A 2.0: one card a game (the blind review: each game was listed twice, the night's board then the season cards). */}
      {a2 ? (
        <A2Games show={show} lab={lab} />
      ) : (
        <>
      <div data-moved-cards={lab.stage}>
        {/* The finished games' places ("You won", "Jordan won", See the final): Tonight's own-pace plates (pace-plate.tsx). */}
        <OwnPacePlates show={show} />
        <YourNight show={show} open={open} />
      </div>
      <Games show={show} />
        </>
      )}
    </>
  );
}
