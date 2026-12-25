"use client";

// A league's Games: how we're doing, and what's on (docs/design-round/league-games-spec.md; the user picked it, 2026-12-24: "Us"). In the order they
// stand: the one thing due, with the page's one yellow; a line a person, how many winners each of you picked right; then what we play, each game one line
// under how long it lasts, with the one Start a game beside it. The parts are any Games tab's (src/new/couch/us/), the rules lib/sports/us.ts's, and
// what's a league's own is in src/new/sports/us/. On no couch it's your own games, your record and the same Start a game.

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { useCouchPicks, useCurrentCouch, useHome, useMySportsGames, useYourTeams, type Couch, type JoinGame } from "../data";
import { openCouchSheet } from "../couch/couch-sheets";
import { JoinButton, JoinGameSheet } from "../couch/join-game";
import { DuePlate } from "../couch/us/due-plate";
import { HowWereDoing } from "../couch/us/how-were-doing";
import { Seat } from "../couch/us/seat";
import { WhatsOn, type OnLine } from "../couch/us/whats-on";
import { useNav } from "../nav";
import { paths } from "../routes";
import { gameName, showGames, useHeldGames } from "../sports/held";
import { PICKS_KEYS, PicksLine, YourPicksPage } from "../sports/results";
import { isOver, useGameScores, useNow } from "../sports/scores";
import { useLeagueGames, useLeagueWeek } from "../sports/sheets";
import { ShowAllSheet } from "../sports/shield";
import { BigDaySection } from "../sports/us/big-day";
import { useOurGames, type OurLine } from "../sports/us/our-games";
import { PAIR_KEYS, PairPage } from "../sports/us/pair";
import { useNights } from "../sports/us/nights";
import { usePicksDoor } from "../sports/us/picks-door";
import { SeasonPage } from "../sports/us/season";
import { StartHere, type StartAt } from "../sports/us/start-here";
import { WEEK_KEYS, WeekPage } from "../sports/us/week";
import { usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { CouchLine } from "./team-page";
import { useUpcomingGames } from "./league-page";
import { bigDayOf } from "@/lib/sports/big-days";
import type { CouchTable } from "@/lib/sports/couch-picks";
import { eastDay } from "@/lib/sports/hold";
import { weekAt, type LeagueNow } from "@/lib/sports/league-now";
import { duePlate, gamesWords, nothingDue, onNow, ownDue, saidTable, orderSaid } from "@/lib/sports/us";
import { monthDay } from "@/lib/sports/us-start";

const NONE: ReadonlySet<string> = new Set();

export function LeagueGames({ league, name, lnow }: { league: string; name: string; lnow: LeagueNow | null }) {
  const couch = useCurrentCouch(useHome().data);
  const { ready } = useLeagueGames(league);
  // Until your couches and games are read, nothing is said of them (the no-couch page stood for 6 to 9 seconds on production, 2026-12-03).
  if (!ready)
    return (
      <div data-league-games-tab data-loading aria-busy>
        <PlateWaits />
        <TableWaits />
      </div>
    );
  return <Games key={couch?.id ?? "alone"} league={league} name={name} lnow={lnow} couch={couch} />;
}

function Games({ league, name, lnow, couch }: { league: string; name: string; lnow: LeagueNow | null; couch: Couch | null }) {
  const now = useNow();
  const nav = useNav();
  const q = useCouchPicks(couch?.id ?? null, league);
  const t = q.data ?? null;
  const { moves } = useLeagueGames(league);
  const { games, past: before } = useOurGames(league, lnow, t ? new Set(t.justPicks) : NONE);
  const follows = !!useYourTeams().data?.leagues.includes(league);
  const picked = useMySportsGames(true).data?.games;
  const week = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null).games;
  const upcoming = useUpcomingGames(league, lnow);
  const next = upcoming[0] ?? null;
  const scores = useGameScores();
  const [toJoin, setToJoin] = useState<JoinGame | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [at, setAt] = useState<StartAt>({ long: "night", game: null });
  const past = usePushedPage("picks", PICKS_KEYS);
  const pair = usePushedPage("pair", PAIR_KEYS);
  const sheet = usePushedPage("week", WEEK_KEYS);
  const season = usePushedPage("season");
  /** You and somebody, in a round of theirs; `from`: the page it's opened from, for its way back. */
  const toPair = (who: string, round: string | null, from?: string) => pair.showWith({ who, ...(round ? { round } : {}), ...(from ? { from } : {}) });

  // Its season hasn't begun (its own games can be drafted for by then: BACKLOG 469 f), or is over.
  const off = !!lnow && !lnow.on && !lnow.pre;
  const me = t?.people.find((p) => p.you);
  // Somebody who neither follows the league nor plays here is asked for nothing.
  const plays = follows || !!me?.cols.at(-1)?.picked || games.some((g) => g.mine);
  // (Where nobody's ever made the league's own list of games, the read can't say what a week has in it: the phone's list can.)
  const due = !t || !plays ? null : (t.due ?? (t.unit === "week" && lnow?.week && lnow.from ? ownDue(week, (id) => !!picked?.some((p) => p.event === id && p.pick), { key: lnow.from, label: lnow.week }, now) : null));
  const toPicks = usePicksDoor(league, couch?.id ?? null, due, next?.id ?? null, (round) => sheet.showWith({ round }));
  // A day everybody knows (Christmas), its games to pick right here, whoever's looking.
  const listed = [...new Map([...week, ...upcoming].filter((g) => g.sides.length === 2).map((g) => [g.id, g])).values()];
  const big = off || lnow?.pre ? null : bigDayOf(league, listed, { now, over: (g) => isOver(g, ((x) => x.started && !x.open)(scores(g)), now) });
  const bigDay = big && <BigDaySection key={big.day} league={league} big={big} couchId={couch?.id ?? null} round={!t ? undefined : !t.cols.length ? null : t.unit === "week" ? (lnow?.from ?? undefined) : big.day} />;
  // On its day it comes right after what's due; the day before, in a league by the week, after how we're doing.
  const bigFirst = !lnow?.weeks.length || big?.day === eastDay(now);
  const said = new Set([...(t?.justPicks ?? []), ...(due?.sheet?.mine ? [due.sheet.leagueId] : [])]);
  const nameOf = (id: string) => games.find((g) => g.id === id)?.name;
  const plate = duePlate({ picks: due, unit: t?.unit ?? "week", sheets: said, moves: moves.map((m) => ({ leagueId: m.leagueId, kind: m.kind, text: m.text, leagueName: nameOf(m.leagueId) ?? m.leagueName, deadline: m.deadline })), next: null, now });
  const nights = useNights(league, couch, me?.id ?? "", listed, !q.isLoading && (!plate || !!plate.done));
  const quiet = off ? (lnow?.back ? `The season starts ${monthDay(lnow.back)}.` : null) : t?.unit === "week" && plays && next?.at ? nothingDue({ next: { label: (lnow && weekAt(lnow.weeks, eastDay(Date.parse(next.at)))?.label) || "The next game", at: next.at }, now }) : null;

  const line = (g: OurLine): OnLine => ({
    id: g.id,
    icon: g.icon,
    name: g.name,
    says: g.says ?? <span aria-busy className="my-1 block h-3 w-32 animate-pulse rounded-[2px] bg-secondary motion-reduce:animate-none" />,
    due: g.due && !said.has(g.id),
    href: g.href,
    end: g.join && couch ? <JoinButton couchId={couch.id} g={g.join} onJoin={setToJoin} /> : undefined,
  });
  return (
    <div data-league-games-tab data-couch={couch ? "yes" : "no"} className="pb-2">
      {couch && q.isLoading ? (
        <PlateWaits />
      ) : plate ? (
        <DuePlate
          data={plate.kind}
          tag={plate.tag}
          head={plate.head}
          line={plate.line}
          done={plate.done}
          then={plate.then}
          go={plate.kind === "picks" ? { label: plate.go, action: toPicks } : { label: plate.go, onGo: () => ((m) => m && nav.push(m.href))(moves.find((m) => m.leagueId === plate.leagueId)) }}
        />
      ) : (
        quiet && (
          <p data-nothing-due className="pt-5 text-pretty text-row text-muted-foreground">
            {quiet}
          </p>
        )
      )}
      {nights.on && <div className="flex flex-col gap-3 pt-4">{nights.on}</div>}
      {bigFirst && bigDay}
      {!couch ? (
        <PicksLine league={league} lnow={lnow} onOpen={() => past.show()} />
      ) : q.isLoading ? (
        <TableWaits />
      ) : t ? (
        <Doing t={t} league={league} couch={couch} meId={me?.id ?? ""} plays={plays} off={off} before={before} big={!!big} onPerson={toPair} onWeek={(round) => sheet.showWith({ round })} onSeason={season.show} />
      ) : (
        <section className="pt-8" data-doing-failed>
          <h2 className="type-section">How we’re doing</h2>
          <div className="mt-4 flex items-center gap-3 rounded-[4px] bg-card py-2.5 pl-3.5 pr-2.5">
            <span className="min-w-0 flex-1 text-row">This didn’t load.</span>
            <Btn className="h-11 flex-none px-4" lock={false} action={() => q.refetch()}>
              Try again
            </Btn>
          </div>
        </section>
      )}
      {!bigFirst && bigDay}
      <WhatsOn lead={nights.next} groups={onNow(games, { week: lnow?.week ?? null, now }).map((x) => ({ key: x.key, label: x.label, lines: x.games.map(line) }))} empty={off || nights.waiting || nights.on ? undefined : "Nothing yet."} onStart={off ? undefined : () => setStartOpen(true)} />
      {!couch && <CouchLine />}
      <YourPicksPage league={league} lnow={lnow} open={past.open} onClose={past.close} />
      {couch && <WeekPage league={league} couchId={couch.id} lnow={lnow} open={sheet.open} onClose={sheet.close} onPerson={toPair} />}
      {couch && <SeasonPage league={league} couchId={couch.id} t={t} open={season.open} onClose={season.close} onPerson={toPair} onWeek={(round, from) => sheet.showWith({ round, from })} onMine={(from) => past.showWith({ from })} />}
      {couch && <PairPage league={league} couchId={couch.id} t={t} open={pair.open} onClose={pair.close} />}
      {!off && <StartHere league={league} name={name} lnow={lnow} at={at} onAt={setAt} open={startOpen} onOpenChange={setStartOpen} onPicks={couch && t?.unit === "week" ? () => void toPicks() : null} />}
      {couch && <JoinGameSheet couchId={couch.id} game={toJoin} onOpenChange={(o) => !o && setToJoin(null)} />}
    </div>
  );
}

/** A line a person, and how many winners each of us picked right. A tap on a friend, or on a number of theirs, is the two of you in that week; on yours,
 *  that week's games. `before`: the last week one of our other games ended in, where nobody's picked a winner yet. */
function Doing({ t, league, couch, meId, plays, off, before, big, onPerson, onWeek, onSeason }: { t: CouchTable; league: string; couch: Couch; meId: string; plays: boolean; off: boolean; before: string | null; /** There are games to pick right over it. */ big: boolean; onPerson: (id: string, round: string | null) => void; onWeek: (round: string) => void; onSeason: () => void }) {
  const s = saidTable(t);
  const nav = useNav();
  const held = useHeldGames(league);
  const [asking, setAsking] = useState(false);
  if (!s.cols.length)
    return off ? null : (
      <section className="pt-8" data-nobody-yet>
        <h2 className="type-section">How we’re doing</h2>
        <div className="mt-4 rounded-[4px] bg-card">
          <div className="flex min-h-[66px] items-center gap-3 py-2.5 pl-3.5 pr-2.5">
            <Seat id={meId} name="You" you size={36} />
            <span className="min-w-0 flex-1 text-body font-semibold">Nobody’s picked yet</span>
            {couch.members.length < 2 && (
              <Btn className="h-11 flex-none px-3.5" data-ask-a-friend onClick={() => openCouchSheet({ kind: "invite", couchId: couch.id })}>
                Ask a friend
              </Btn>
            )}
          </div>
          {/* A league with a game most nights asks nobody for a night of it: where a pick is a tap, said once. */}
          {t.unit === "night" && !big && <Door id="schedule" words="Pick winners on Schedule" onOpen={() => nav.push(paths.league(league))} />}
          {before && <Door id="before" words="What we’ve played" onOpen={() => onWeek(before)} />}
        </div>
      </section>
    );
  // Somebody who only watches isn't in it.
  const people = s.people.filter((p) => !p.you || plays);
  return (
    <>
      <HowWereDoing
        what="Picked right"
        // (Held, it can't go by what you haven't been told.)
        order={s.held ? null : orderSaid(s.cols)}
        cols={s.cols.map((c) => ({ key: c.key, label: c.label, quiet: c.quiet }))}
        people={people.map((p) => ({
          id: p.id,
          name: p.name,
          you: p.you,
          line: p.line,
          cells: p.counts.map((c, i) => ({ ...c, onOpen: () => (p.you ? (s.cols[i].round ? onWeek(s.cols[i].round!) : onSeason()) : onPerson(p.id, s.cols[i].round)) })),
          onOpen: () => (p.you ? (s.latest ? onWeek(s.latest.round) : onSeason()) : onPerson(p.id, s.latest?.round ?? null)),
        }))}
        show={s.held && held.games.length > 0 ? { label: t.unit === "week" ? "Show this week’s scores" : "Show the scores", onShow: () => setAsking(true) } : null}
        doors={[...(s.latest ? [{ key: "week", label: gamesWords(s.latest.label), onOpen: () => onWeek(s.latest!.round) }] : []), { key: "season", label: "All season", onOpen: onSeason }]}
      />
      <ShowAllSheet open={asking} onOpenChange={setAsking} names={held.games.map(gameName)} onShow={() => showGames(held.games, league)} />
    </>
  );
}

const Door = ({ id, words, onOpen }: { id: string; words: string; onOpen: () => void }) => (
  <button type="button" data-doing-door={id} onClick={onOpen} className="nd-press flex min-h-12 w-full items-center justify-between gap-2 border-t border-border px-3.5 text-left text-row font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
    {words}
    <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
  </button>
);
const WAIT = "animate-pulse rounded-[4px] bg-card motion-reduce:animate-none";
const PlateWaits = () => <div aria-hidden className={`mt-3 h-[120px] ${WAIT}`} />;
const TableWaits = () => (
  <section className="pt-8" aria-busy>
    <h2 className="type-section">How we’re doing</h2>
    <div aria-hidden className={`mt-4 h-[212px] ${WAIT}`} />
  </section>
);
