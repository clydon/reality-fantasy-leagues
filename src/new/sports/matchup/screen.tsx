"use client";

import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useNav } from "../../nav";
import { paths } from "../../routes";
import { NOBODY } from "../../ui/just-me";
import { Btn } from "../../ui/parts";
import { SipDoor } from "../../sip/door";
import { gameDay, gameList } from "../../sip/when";
import { useHideSports } from "../scores";
import { openCouchSheet } from "../../couch/couch-sheets";
import { MorePicks } from "./asks";
import { MatchupGames, StartRow } from "./games";
import { joinable } from "../../couch/join-game";
import { MatchupHero, pickPlan } from "./hero";
import { LastPlay, MatchupStats } from "./insight";
import { useMatchupModel } from "./model";
import { HelpMeChoose } from "../matchup-panel";
import { OtherWays, QuietRow, usePlaysAnd, useWayIn, WatchPlate } from "./ways";
import { scoreSaid, startWord } from "@/lib/sports/make-game";

// One sports game, its matchup screen (docs/design-round/matchup-spec.md; first view: matchup-first-view.md; the general redesign's
// piece 1): every door to a game lands here. The hero (the two teams, the moment, your pick and the couch's), then by the moment (the
// stats panel's order, stats-panel-intent.md): before kickoff the game's numbers (the chance, projected, the season a game), More picks and
// the games it's part of; while it's on Watch along, the last play, the numbers and the leaders, then the locked picks; once it's over how
// the picks went, the numbers, the leaders. Held (the spoiler shield, a final you haven't
// seen, behind on your own clock), nothing that is a result draws, and the hold's one control leads.

function TopBar({ league, week, onBack }: { league: string; week: string | null; onBack: () => void }) {
  return (
    <div className="grid h-14 grid-cols-[44px_1fr_44px] items-center px-2">
      <button type="button" onClick={onBack} aria-label="Back" data-matchup-back className="nd-press grid size-11 place-items-center rounded-[3px]">
        <ChevronLeft className="size-6" aria-hidden />
      </button>
      {/* The league, then its week once the game's day is read: two pieces, so the league never changes under the eye (the slow
          filmstrip's rule). */}
      <b className="type-caption min-w-0 truncate text-center text-[22px] leading-[1.05]">
        <span>{league}</span>
        {week && <span> · {week}</span>}
      </b>
      <span />
    </div>
  );
}

export function MatchupScreen({ league, event }: { league: string; event: string }) {
  const m = useMatchupModel(league, event);
  const nav = useNav();
  const qc = useQueryClient();
  const way = useWayIn(league, event, m.moment === "live");
  const playsAnd = usePlaysAnd();
  const hide = useHideSports(league);
  const [records, setRecords] = useState(false);
  const [upFront, setUpFront] = useState<boolean | null>(null);
  const back = () => nav.back(paths.league(league, "games"));
  const refresh = () => void qc.invalidateQueries({ queryKey: ["new-design", "matchup-couch", m.couchId, league, event] });
  const g = m.game;
  // The bar names the league and its week; the hero names the teams (said once: PFD's C1).

  if (!g)
    return (
      <div data-matchup-screen={event} aria-busy={!m.missing && !m.failed}>
        <TopBar league={m.leagueName} week={m.week} onBack={back} />
        {m.missing ? (
          <p className="px-4 pt-10 text-center text-detail text-muted-foreground">That game isn&rsquo;t on the schedule.</p>
        ) : m.failed ? (
          <div data-matchup-failed className="flex flex-col items-center gap-4 px-4 pt-10 text-center">
            <p className="text-row">This game isn&rsquo;t loading right now.</p>
            <Btn action={m.again} busyLabel="Trying">Try again</Btn>
          </div>
        ) : (
          // A wordless hold of the hero's place until the game is read (a first view never guesses: grandma-clear-actions).
          <div className="mx-4 mt-3 h-[196px] animate-pulse rounded-[4px] bg-secondary" />
        )}
      </div>
    );

  const begun = m.moment === "live" || m.moment === "final";
  // The side you picked (the panel's door carries your mark), unless your games here differ.
  const plan = pickPlan(m.games, m.couchId);
  // Records and form are results: before kickoff they're held as the shield holds them, in the head as in Going in, and one Show
  // brings both back (the check's P0: the head showed them while the row said they were held).
  const recordsHeld = m.moment === "pre" && hide && !records;
  // Take a sip (src/new/sip): under Watch along while it's on, and held as it's held (its going at the final would say so); by it before the start.
  const sip = <SipDoor target={{ place: { league, event, couchId: way.just ? null : m.couchId }, name: `${g.sides[0].name} at ${g.sides[1].name}`, when: gameDay(g.at), on: { league } }} list={gameList(g.at)} />;
  const more = <MorePicks g={g} league={league} leagueName={m.leagueName} event={event} moment={m.moment} held={m.held} asks={m.asks} couchId={m.couchId} meId={m.meId} proj={m.projection} players={m.players} onChanged={refresh} />;
  const games = <MatchupGames g={g} league={league} event={event} moment={m.moment} held={m.held} games={m.games} couchId={m.couchId} week={m.week} onChanged={refresh} />;
  // Live or over and in no game on it, with a longer game still taking you: On this game comes up, under Watch along and above the locked
  // picks (piece 3, PFD R9: the feed's "is watching" lands where there's something to do). Decided once, as the page arrives (nothing
  // moves under the reader).
  if (m.ready && upFront === null) setUpFront(m.moment !== "pre" && !!m.couchId && !m.games.some((x) => x.you.playing) && m.games.some((x) => !x.you.playing && joinable(x.join) && x.games > 1));
  return (
    <div data-matchup-screen={event} data-matchup-moment={m.moment} data-matchup-held={m.held ? "1" : undefined} className="pb-16">
      <TopBar league={m.leagueName} week={m.week} onBack={back} />
      {!m.ready ? (
        <div aria-busy className="mx-4 mt-3 h-[196px] animate-pulse rounded-[4px] bg-secondary" />
      ) : (
        <>
          <MatchupHero g={g} league={league} event={event} moment={m.moment} held={m.held} recordsHeld={recordsHeld} games={m.games} meId={m.meId} couchId={m.couchId} week={m.week} onChanged={refresh} />
          {!m.couchId && m.moment === "pre" && (
            <div className="mt-3">
              <QuietRow data="couch" title="Pick with friends" line="Start a couch to pick a side" onClick={() => openCouchSheet({ kind: "new" })} />
            </div>
          )}
          {/* While it's on, the one yellow. Held, live or over, the same one state (PFD's C2: nothing tells live from final): Watch
              along at your own moment, and Show the score quiet beside it. Held, nobody's face: they'd all go at the final. */}
          {(m.moment === "live" || (m.moment === "final" && m.held)) && (
            <>
              <WatchPlate watching={m.held ? [] : m.watching} way={way} held={m.held} behind={m.behind} />
              <OtherWays way={way} held={m.held} league={league} event={event} />
              <div className="mt-3 px-4">{sip}</div>
            </>
          )}
          {/* At the final, how the picks went leads (the result, then each one's outcome), the box after. While it's on, the game's own
              stats lead (the user, 2026-12-19: "Don't forget ... current game stats"; the picks are locked then, and the stats are what
              changes): the last play, the line score, team stats and leaders, then the locked picks and how each is going. */}
          {upFront && games}
          {/* Over, or held: how the picks went (or stand) before the numbers. */}
          {begun && (m.moment === "final" || m.held) && more}
          {m.moment === "live" && !m.held && <LastPlay g={g} />}
          <MatchupStats g={g} m={m.matchup} p={m.projection} league={league} moment={m.moment} held={m.held} recordsHeld={recordsHeld} onShowRecords={() => setRecords(true)} yours={plan.differ ? null : plan.mine} />
          {/* Where those numbers come from, and what else helps somebody choose (BACKLOG 703, the matchup before kickoff). */}
          {m.moment === "pre" && m.projection && m.matchup?.line && (
            <p data-matchup-source className="mt-3 px-4 text-center text-detail text-muted-foreground">
              {`Worked out from the odds: ${[m.matchup.line.even ? "even" : m.matchup.line.favorite && m.matchup.line.by !== null ? `${g.sides.find((s) => s.id === m.matchup!.line!.favorite)?.name} by ${m.matchup.line.by}` : null, m.matchup.line.total !== null ? `${scoreSaid(m.matchup.line.total, league)} in all` : null].filter(Boolean).join(", ")}`}
            </p>
          )}
          {m.moment === "pre" && (
            <div className="mx-4 mt-4">
              <HelpMeChoose league={league} couchId={m.couchId} g={{ id: event, sides: g.sides.map((s) => ({ id: s.id, short: s.name, abbreviation: s.abbreviation, color: s.color, alt: s.alt })) }} />
            </div>
          )}
          {m.moment === "live" && !m.held && more}
          {m.moment === "pre" && more}
          {m.moment === "pre" && games}
          {m.moment !== "pre" && !upFront && games}
          {/* Held, none of these once it's begun: Start a game on this one going at the final said it was over (the live test of 12-22). */}
          {!(m.held && begun) && (
            <div className="mt-8">
              {m.moment === "pre" && <div className="px-4 pb-4">{sip}</div>}
              <div className="border-t border-border" />
              {/* Before the start it's in More picks' fold (More ways to play), when that draws. */}
              {!(m.moment === "pre" && m.couchId && m.asks.length) && <StartRow league={league} leagueName={m.leagueName} event={event} moment={m.moment} />}
              {m.moment === "pre" && <QuietRow data="watch-pre" title="Watch along" line={way.just ? NOBODY : `${playsAnd}, from ${startWord(league)}`} onClick={way.watch} />}
              {m.moment === "final" && !m.held && <QuietRow data="watch-final" title="Every play" line={way.just ? NOBODY : playsAnd} onClick={way.watch} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}
