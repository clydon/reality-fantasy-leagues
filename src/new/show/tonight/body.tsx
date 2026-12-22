"use client";

// Tonight A 2.0's body from the final order down (docs/PLAN-tonight-a2.md part 2; its order: docs/design-round/tonight-a2/body-shape.md):
// the final order once the season's over, Last time (the recap pager, with what the real Tonight keeps beside it), Episode N on the
// couch, trivia, the roster and Gone, Best on the night, then the season's stats. The real Tonight (show/tonight.tsx) and the lab's A2
// both draw it, so the two can't drift; the real one adds the plates above it and the asks beside Last time.
import type { ReactNode } from "react";
import { useCouchChat, useEpisodeBingo, useEpisodeGifs, useSeasonStats, useTrivia } from "../../data";
import type { ShowData } from "../../screens/show-space";
import type { Lab } from "./data";
import { FinalsLine, Head } from "./parts";
import { A2Pager } from "./pager";
import { OnTheCouch } from "./couch";
import { BestOnTheNight, FinalOrder, Roster, StatsBoard, Trivia } from "./sections";

/**
 * The body's own reads, asked for as Tonight mounts (hidden, beside your games' and the episodes' reads: BACKLOG 522), from your mark as
 * Home knows it: the body draws only once those are in, and its reads after them were a second wait. By the same keys the sections ask
 * with (OnTheCouch, Trivia, EpisodeExtras), so nothing is read twice; the season's stats are useTonightLab's.
 */
export function useBodyReads(show: ShowData, n: number | null) {
  const seasonId = show.header?.seasonId ?? null;
  const couchId = show.couch?.id ?? null;
  const on = !show.readOnly;
  useCouchChat(seasonId ?? "", seasonId && n ? couchId : null, null, null, false);
  useEpisodeGifs(seasonId, couchId, n);
  useEpisodeBingo(seasonId, couchId, n, on);
  useTrivia(seasonId, show.solo ? null : couchId, on);
}

export function TonightBody({
  show,
  lab,
  open,
  before,
  under,
  ask,
  recap,
  bingo = false,
}: {
  show: ShowData;
  lab: Lab;
  /** A face anywhere opens the person's sheet. */
  open: (name: string) => void;
  /** At Last time's head: the wait for results (AfterEpisode), about the episode you're on or the next. */
  before?: ReactNode;
  /** Under the pager: Fill it in and the couch's calls on the episode. */
  under?: ReactNode;
  /** What stands where an episode's write-up would, when it has none (NoRecap's ask). */
  ask?: (n: number) => ReactNode;
  /** An episode's page, the card's last row. */
  recap?: (n: number) => string;
  /** The night's bingo with the couch's talk. */
  bingo?: boolean;
}) {
  const seasonId = show.header!.seasonId;
  const stats = useSeasonStats(seasonId, show.couch?.id ?? null);
  const complete = lab.stage === "complete";
  return (
    <>
      {complete && lab.winner && <FinalOrder lab={lab} open={open} seasonId={seasonId} word={show.words.people} />}
      {/* A season nobody wins (Below Deck): no order to give, only how your games came out; the roster stays below. */}
      {complete && !lab.winner && lab.finals.length > 0 && (
        <div className="mt-6 px-4">
          <FinalsLine lab={lab} seasonId={seasonId} />
        </div>
      )}
      {before}
      {lab.last && (
        <section className="mt-8" data-a2-last-time={lab.last.number}>
          <Head className="px-4" aside={lab.seen.length > 1 ? `${lab.seen.length} episodes · swipe back` : undefined}>
            Last time
          </Head>
          <A2Pager lab={lab} open={open} className="mt-3" ask={ask} recap={recap} />
        </section>
      )}
      {under}
      {lab.last && <OnTheCouch show={show} lab={lab} bingo={bingo} />}
      <Trivia show={show} lab={lab} />
      {!(complete && lab.winner) && <Roster show={show} lab={lab} open={open} />}
      {/* Players only: a watcher has no games' numbers (spec.md, A watcher). */}
      {lab.last && !lab.watcher && <BestOnTheNight lab={lab} open={open} />}
      <StatsBoard d={stats.data ?? null} lab={lab} open={open} complete={complete} show={show} />
    </>
  );
}
