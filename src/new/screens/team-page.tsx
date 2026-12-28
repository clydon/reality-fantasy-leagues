"use client";

// A team's page (docs/design-round/look-league-spec.md, "A team's page"; the history: docs/PLAN-sports-couch.md B2, team-page-spec.md, piece3-intent.md 3b),
// inside its league's Schedule tab at `?team=`. In the order a fan asks: who and how they're doing (the plate, Follow, who here follows them), the game on
// now or the next and the last in the one matchup form, where they stand, their best players, the games you play on them and ways to start one, then the
// season: a bar a game, and the whole schedule by month, each row the scorebug's one-side form; Against filters it, a daily sport groups its homestands
// and road trips, and has a Month view.
//
// Every result here (the record and place, a game's score, the bars, a row's result) goes through Hide sports scores one game at a time: the ones held from
// you are covered, the rest of the season shows, and the standings wait while anything in the league is held (league-standings.tsx).

import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronRight, Gamepad2, House, MessageCircle, Plane, Plus } from "lucide-react";
import { sportOf } from "@/lib/sports";
import { bestOf, seasonBar, type LookBy } from "@/lib/sports/leaders";
import type { TableRow } from "@/lib/stats/table";
import { sportsApi, useCouchGames, useCouchTeams, useCurrentCouch, useHome, useLeagueRosters, useLeaguesNow, useMySportsGames, useRoomCounts, useTeamPlayers, useTeamSchedule, type TeamSchedule } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import { toast } from "../ui/toast";
import { Avatar } from "../ui/bars";
import { ShowArt } from "../ui/show-bar";
import { openCouchSheet } from "../couch/couch-sheets";
import { joinable } from "../couch/join-game";
import { FollowFaces, FollowToggle, theLeague, useTeamFollow } from "../sports/follow";
import { OpenRow, SportsHead, TeamMark, TeamPlate, teamBg } from "../sports/parts";
import { useHeldFrom } from "../sports/held";
import { begun, clockOf, dayOf, isOn, useGameScore, useGameScores, useNow } from "../sports/scores";
import { openSports, startOn, useLeagueWeek } from "../sports/sheets";
import { asRow, versus, type StartWhen } from "../sports/team";
import { MatchupRows, PlayGameRow, teamGameMatchup, useWhoWins } from "../sports/matchup-row";
import { recordWords } from "../sports/team-field";
import { AthleteFace, playerOf } from "../face/face";
import { PlayerLine } from "../stats/player-line";
import { Finish, TeamStanding, useTeamPlace } from "./league-standings";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { byesOf, eastDay, eastMonth, focusMonth, recordOf, runsOf, seriesPlaces, streakOf, stripOf, stripWords, type Run, type StripItem } from "@/lib/sports/team-season";

type Game = TeamSchedule["games"][number];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAILY = new Set(["basketball", "hockey", "baseball"]);
/** A month's name from "2026-11". */
const monthName = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1];
const shortDate = (iso: string) => {
  const d = eastDay(iso);
  return `${SHORT[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
};
const weekday = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", timeZone: "America/New_York" });
/** Its time, or "TBD": ESPN lists a game whose time isn't set yet at midnight in the East (real MLB's road games, an NFL flex game). */
// A time not set: ESPN's flag (tbd), else midnight Eastern, the time it gives one (an answer cached before the flag was kept has none).
const timeOf = (iso: string, tbd?: boolean) => (tbd || new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) === "12:00 AM" ? "TBD" : clockOf(iso));
const RIVALS = 3;

/**
 * One team's page, inside the league's Schedule tab (docs/design-round/look-league-spec.md; the history: docs/PLAN-sport-show.md slice 3b, piece3-intent.md):
 * who they are, their game on now or their next and their last in the one matchup form, where they stand, their best players, the games you play on them,
 * then their season and its schedule. Follow is the plate's (one a screen: the league's leaves the bar while a team is open, league-page.tsx).
 */
export function TeamSchedulePane({ league, team, against, onAll }: { league: string; team: string; against: string | null; onAll: () => void }) {
  const sched = useTeamSchedule(league, team);
  const s = sched.data;
  return (
    <div data-team-schedule={team}>
      <button type="button" data-schedule-all onClick={onAll} className="nd-press -ml-1 mt-1.5 flex h-11 items-center gap-0.5 rounded-[3px] px-1 text-body-small font-semibold focus-visible:outline-2 focus-visible:outline-foreground">
        <ChevronLeft className="size-4" aria-hidden />
        Every team
      </button>
      {sched.isLoading ? <TeamLoading plate /> : !s ? <p className="type-body mt-6 text-muted-foreground">{sched.error ? "Their season didn’t load." : "No such team here."}</p> : <TeamPageBody league={league} team={team} s={s} against={against} />}
    </div>
  );
}

/** The page's shape, wordless, until its season (`plate`) and what the couch has on it are in. */
function TeamLoading({ plate = false }: { plate?: boolean }) {
  return (
    <div aria-busy data-team-page-loading className="animate-pulse motion-reduce:animate-none">
      {plate && (
        <>
          <div className="mt-1.5 h-16 rounded-[3px] bg-card" />
          <div className="mt-2 h-8 w-44 rounded-[3px] bg-card" />
        </>
      )}
      {[140, 56, 194].map((h) => (
        <div key={h}>
          <div className="mb-2.5 mt-6 h-6 w-32 rounded-[3px] bg-secondary" />
          <div className="rounded-[3px] bg-card" style={{ height: h }} />
        </div>
      ))}
    </div>
  );
}

function TeamPageBody({ league, team, s, against: firstAgainst }: { league: string; team: string; s: TeamSchedule; against: string | null }) {
  const now = useNow();
  const f = useTeamFollow(league, team, s && { short: s.team.short, leagueName: s.leagueName });
  const qc = useQueryClient();
  const sport = league.split("/")[0];
  const daily = DAILY.has(sport);
  const lnow = useLeaguesNow([league])[0]?.data ?? null;
  const [against, setAgainst] = useState<string | null>(firstAgainst);

  // A game held from you (scores hidden, watched as if live, or you're behind on your own clock) is here as one begun with nothing to tell: its
  // result was in the record, the graph and "their last game" for somebody at the 2nd quarter of it (2026-12-23). Only that one: the season round it
  // shows, as it does on every other page (the graph said "Results are hidden" over a list that had them all).
  const scores = useGameScores();
  const heldIds = s.games
    .filter((g) => {
      const x = scores(asRow(g, league));
      return x.started && !x.open;
    })
    .map((g) => g.id)
    .join();
  const held = useMemo(() => new Set(heldIds ? heldIds.split(",") : []), [heldIds]);
  const games = useMemo(() => s.games.filter((g) => g.stage !== "pre").map((g): Game => (held.has(g.id) ? { ...g, state: "in", final: false, result: null, score: null } : g)), [s.games, held]);
  // On now: by its own state, or, held, by the clock (giving its place up as it ended said it had).
  const live = games.find((g) => !g.calledOff && (held.has(g.id) ? isOn(g, true, now) : g.state === "in")) ?? null;
  const next = games.find((g) => !g.calledOff && !begun(g, now)) ?? null;
  const last = [...games].reverse().find((g) => !g.calledOff && g.id !== live?.id && begun(g, now)) ?? null;
  const left = games.filter((g) => !g.calledOff && !begun(g, now)).length;
  const byes = useMemo(() => (lnow?.weeks?.length ? byesOf(games, lnow.weeks) : []), [games, lnow]);
  const strip = useMemo(() => stripOf(games, byes), [games, byes]);
  // The place is the standings' now: before this season's first final it's last season's, so it's left out of the plate.
  const playedAny = games.some((g) => g.final && !!g.result);
  const stands = useTeamPlace(league, lnow, team);
  // Their record from the games you may see; the league's own words for it where its table shows (hockey's third number is overtime losses).
  const own = recordOf(games)?.replace(/–/g, "-") ?? null;
  const record = playedAny ? (stands?.record ?? (sport === "hockey" ? null : own)) : null;
  const sub = [record ? recordWords(record, league) : null, playedAny ? stands?.place : null].filter(Boolean).join(" · ") || null;
  const others = f.followers.filter((x) => x.id !== f.me);
  const here = (f.mine.data?.teams ?? []).filter((t) => t.league === league);
  const choice = f.on && here.length > 1 && here.some((t) => t.id === team);
  const isMine = choice && !!here.find((t) => t.id === team)?.myTeam;
  const yourTeamWords = f.short.length <= 6 ? `Your ${f.short} team` : `Your team in ${theLeague(f.short)}`;
  const theirs = here.find((t) => t.myTeam);
  const followLine = isMine
    ? others.length
      ? `${yourTeamWords} · ${others.length === 1 ? `${others[0].name} follows them too` : `${others.length} others follow them too`}`
      : yourTeamWords
    : choice && theirs
      ? `${yourTeamWords}: the ${theirs.short}`
      : f.on
        ? others.length
          ? `You and ${others.length === 1 ? others[0].name : `${others.length} others`} follow them`
          : null
        : others.length
          ? `${others.slice(0, 2).map((x) => x.name).join(" and ")}${others.length > 2 ? ` and ${others.length - 2} more` : ""} ${others.length === 1 ? "follows" : "follow"} them`
          : f.couch
            ? "Nobody on your couch follows them yet"
            : "Follow them: their games lead your guide";
  const makeMine = async () => {
    try {
      qc.setQueryData(["new-design", "your-teams"], await sportsApi.myTeam(league, team));
      await qc.invalidateQueries({ queryKey: ["new-design", "couch-teams"] });
      toast(`The ${s.team.short} are your ${f.short.length <= 6 ? `${f.short} team` : "team there"}`);
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  const lite = { id: s.team.id, short: s.team.short, abbreviation: s.team.abbreviation ?? null, color: s.team.color ?? null, alt: s.team.alt ?? null };
  const onStart = (when: StartWhen) => openSports(startOn(league, team, s.team.short, when));

  return (
    <div data-team-page={`${league}/${team}`}>
      <div data-team-head className="pt-1.5">
        <TeamPlate
          league={league}
          id={team}
          name={s.team.short}
          abbr={s.team.abbreviation}
          color={s.team.color}
          sub={sub}
          action={
            // On the team's own dark field.
            <span className="dark flex-none text-foreground">
              <FollowToggle on={f.on} disabled={!f.ready} onClick={() => void f.toggle()} label={`the ${s.team.short}`} data="team" />
            </span>
          }
        />
        {/* Who else follows them (the couch's read: nothing's said till it's in). Only you: the plate's Following has said it. */}
        {f.ready && (others.length > 0 || !f.on || choice) && (
          <div className="mt-1.5 flex min-h-8 items-center gap-2" data-team-follow data-my-team={isMine || undefined}>
            <FollowFaces who={f.followers} />
            <span className="min-w-0 flex-1 text-detail leading-snug text-muted-foreground">
              {followLine && (
                <span data-team-follow-line className={isMine ? "font-semibold text-foreground" : undefined}>
                  {followLine}
                </span>
              )}
              {choice && !isMine && (
                <button
                  type="button"
                  data-make-my-team
                  onClick={() => void makeMine()}
                  className="nd-press -my-1 flex min-h-11 items-center text-detail font-bold text-foreground underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  Make the {s.team.short} your team
                </button>
              )}
            </span>
          </div>
        )}
      </div>

      <TeamPlay league={league} s={s} held={held} live={live} next={next} last={last} left={left} now={now} onStart={onStart}>
        <TeamStanding league={league} lnow={lnow} team={team} />
        {f.on && lnow?.on && playedAny && <Finish league={league} team={lite} told={!held.size} />}
        <TeamBest league={league} team={team} />
      </TeamPlay>

      {games.length > 0 && (
        <Schedule
          league={league}
          team={team}
          s={s}
          games={games}
          byes={byes.map((b) => ({ label: b.label, from: b.from }))}
          weeks={daily ? [] : (lnow?.weeks ?? [])}
          daily={daily}
          now={now}
          nextId={(live ?? next)?.id ?? null}
          against={against}
          onAgainst={setAgainst}
          onGame={(g) => openSports({ kind: "game", league, team, game: g.id })}
          onStart={onStart}
          canStart={!!f.couch}
          // The season, graphed: a bar a game by margin, one held from you covered, one to come a tick; before it starts, how long it is and from when.
          season={
            playedAny || held.size ? (
              <SeasonStrip items={strip} streak={held.size ? null : streakOf(games)} daily={daily} liveId={live && !held.has(live.id) ? live.id : null} held={held} />
            ) : (
              <p data-season-ahead className="type-body mb-3 text-muted-foreground">
                {(() => {
                  const first = games.find((g) => !g.calledOff && g.at);
                  const n = games.filter((g) => !g.calledOff && g.stage !== "post").length;
                  return first?.at ? `${n} games, from ${weekday(first.at)}, ${shortDate(first.at)}` : "Nothing played yet";
                })()}
              </p>
            )
          }
        />
      )}
      <p className="type-small mt-6 text-muted-foreground">From ESPN</p>
    </div>
  );
}

/**
 * Their game on now, their next and their last, each as the app draws a matchup (sports/matchup-row.tsx: the couch's faces under the side each took),
 * opening it; then `children` (where they stand, their best); then the games over several of theirs that you play or could join, and the ways to start one
 * on them. Until the couch's reads are in, the page's shape (never "No picks yet" as a guess).
 */
function TeamPlay({ league, s, held, live, next, last, left, now, onStart, children }: { league: string; s: TeamSchedule; held: Set<string>; live: Game | null; next: Game | null; last: Game | null; left: number; now: number; onStart: (w: StartWhen) => void; children: ReactNode }) {
  const nav = useNav();
  const homeQ = useHome();
  const couch = useCurrentCouch(homeQ.data);
  const nextWho = useWhoWins(next ? league : null, next?.id ?? null);
  const liveWho = useWhoWins(live ? league : null, live?.id ?? null);
  const lastWho = useWhoWins(last ? league : null, last?.id ?? null);
  // Who shows the next one, where the listing says.
  const nextDay = next?.at ? eastDay(next.at) : null;
  const channel = useLeagueWeek(league, nextDay, nextDay, !!nextDay).games.find((g) => g.id === next?.id)?.network ?? null;
  // The longer games' art: the couch's games read (Play's own; one read, kept a minute).
  const cg = useCouchGames(couch?.id ?? null, !!couch && !!next);
  if (!homeQ.data || !nextWho.ready || !liveWho.ready || !lastWho.ready || (!!couch && !!next && cg.isLoading)) return <TeamLoading />;
  const team = { id: s.team.id, short: s.team.short };
  // Who picked whom as the Schedule's card says it: your week's sheet where it asks about the game, else its own Who wins. Yours still to say: any of
  // yours on it that asks who wins.
  const toSay = (x: (typeof nextWho.games)[number]) => x.kind !== "other" && x.you.playing && x.you.open && !x.you.pick;
  const row = (data: string, g: Game, who: typeof nextWho, o: { started?: boolean; held?: boolean; result?: string | null } = {}) =>
    g.opponent ? (
      <MatchupRows
        data={data}
        items={[teamGameMatchup(league, team, g, who.games.find((x) => x.kind === "week" && x.you.playing)?.picks ?? who.picks, { ...o, todo: !o.started && who.games.some(toSay) })]}
        onOpen={(m) => nav.push(paths.matchup(m.league, m.event))}
      />
    ) : (
      // A game whose opponent isn't set yet (a playoff to be decided): its day, and nothing to open.
      <p className="type-body text-muted-foreground">Opponent to be decided</p>
    );
  const where = (g: Game) => (g.home === null ? null : g.home ? "At home" : "Away");
  // The couch's games over several real games that hold the next one: those that take you first, then yours; closed ones aren't offered.
  const longer = (next ? nextWho.games : []).filter((x) => x.games > 1 && !x.join.ended);
  const rows = [...longer.filter((x) => joinable(x.join) && !x.join.lockedDown), ...longer.filter((x) => x.you.playing)];
  const art = new Map((cg.data?.seasons ?? []).map((x) => [x.seasonId, x.artUrl]));
  const shortOf = (id: string) => (id === s.team.id ? s.team.short : next?.opponent?.id === id ? next.opponent.short : null);
  return (
    <>
      <section data-team-play>
        {live && (
          <div data-team-on-now>
            <SportsHead className="!mt-5" aside={where(live)}>
              {held.has(live.id) ? "Started" : "On now"}
            </SportsHead>
            {row("team-now", live, liveWho, { started: true, held: held.has(live.id) })}
          </div>
        )}
        {next && (
          <div data-team-play-next>
            <SportsHead className={live ? "" : "!mt-5"} aside={[where(next), channel].filter(Boolean).join(" · ")}>
              Next game
            </SportsHead>
            {row("team-next", next, nextWho)}
          </div>
        )}
        {last && (
          <div data-team-play-last>
            {/* (The next one's row says its day.) */}
            <SportsHead className={live || next ? "" : "!mt-5"} aside={[last.at ? dayOf(last.at, now) : null, where(last)].filter(Boolean).join(" · ")}>
              Last game
            </SportsHead>
            {row("team-last", last, lastWho, { started: true, held: held.has(last.id), result: last.result === "W" ? s.team.id : last.result === "L" ? (last.opponent?.id ?? null) : last.result === "T" ? "void" : null })}
          </div>
        )}
        {!live && !next && !last && (
          <p data-team-over className="type-body mt-6 text-muted-foreground">
            {`The ${s.team.short}’s games show here once they’re set.`}
          </p>
        )}
      </section>
      {children}
      {next && (
        <section data-team-games>
          <SportsHead>Play with friends</SportsHead>
          <div className="overflow-hidden rounded-[4px] bg-card px-3">
            {rows.length > 0 && (
              <div data-team-longer>
                {rows.map((x) => (
                  <PlayGameRow
                    key={x.leagueId}
                    g={x.join}
                    onClick={() => nav.push(paths.gamePage(x.seasonId, x.leagueId))}
                    start={<ShowArt seasonId={`team-play-${x.leagueId}`} artUrl={art.get(x.seasonId) ?? null} name={x.join.on?.what ?? x.join.name} bare className="size-11 flex-none rounded-[3px]" />}
                    under={
                      x.you.playing && x.you.pick && shortOf(x.you.pick) ? (
                        <span className="mt-0.5 flex items-center gap-1.5 text-detail font-semibold">
                          <TeamMark abbr={shortOf(x.you.pick)!.slice(0, 3)} color={x.you.pick === s.team.id ? s.team.color : next?.opponent?.color} size="xs" team={teamKeyOf(league, x.you.pick)} />
                          <span className="type-kicker">Your pick</span>
                          <span className="truncate">{shortOf(x.you.pick)}</span>
                        </span>
                      ) : toSay(x) ? (
                        <span data-team-to-say className="mt-0.5 block text-detail font-bold text-chyron-line">Pick who wins</span>
                      ) : undefined
                    }
                  />
                ))}
              </div>
            )}
            <div data-team-start className={rows.length ? "border-t border-border" : ""}>
              <StartRow data="team-next" title="On their next game" onClick={() => onStart({ kind: "games", games: [next.id] })} />
              {left > 1 && <StartRow data="team-left" title={`On all ${left} they have left`} onClick={() => onStart({ kind: "season" })} />}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/** A way to start a game on them: a plus where the other rows have their game's picture. */
const StartRow = ({ data, title, onClick }: { data: string; title: string; onClick: () => void }) => (
  <button type="button" data-open-row={data} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
    <span aria-hidden className="grid size-11 flex-none place-items-center rounded-[3px] bg-secondary">
      <Plus className="size-5" />
    </span>
    <span className="type-row min-w-0 flex-1">{title}</span>
    <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
  </button>
);

const unitOf = (b: LookBy | undefined) => b && (b.whole ?? b.say);

/** Their best three, each at what he leads them in, whose he is here and whether he's hurt; then all of theirs (the Players tab on this team). */
function TeamBest({ league, team }: { league: string; team: string }) {
  const leaders = sportOf(league)?.leaders ?? null;
  const from = useHeldFrom(league);
  const q = useTeamPlayers(league, team, from.from, from.known && !!leaders);
  const book = useLeagueRosters(league, !!leaders).data ?? null;
  const [open, setOpen] = useState<TableRow | null>(null);
  const [sheet, setSheet] = useState(false);
  // (Never what was read when nothing was held, before it's known that nothing is.)
  const t = from.known ? (q.data ?? null) : null;
  const best = useMemo(() => (t && leaders ? bestOf(leaders.by, seasonBar(t.chips, t.rows), t.rows) : []), [t, leaders]);
  if (!leaders || q.isError || (t && !best.length)) return null;
  return (
    <section data-team-best={best.length}>
      <SportsHead
        aside={
          <NavLink href={`${paths.league(league, "players")}?team=${encodeURIComponent(team)}`} data-team-players className="nd-press -my-3 inline-flex h-11 items-center gap-0.5 text-body-small font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-foreground">
            All of them <ChevronRight className="size-4" aria-hidden />
          </NavLink>
        }
      >
        {t?.lastSeason ? `Their best in ${t.lastSeason}` : "Their best"}
      </SportsHead>
      {!t ? (
        <div aria-busy className="h-[180px] animate-pulse rounded-[4px] bg-card motion-reduce:animate-none" />
      ) : (
        <div className="overflow-hidden rounded-[4px] bg-card">
          {best.map((x) => (
            <PlayerLine key={x.row.id} row={x.row} col={x.col} value={x.value} unit={unitOf(leaders.by.find((b) => b.chip === x.chip.key)) ?? x.col.label.toLowerCase()} tag={false} book={book} onOpen={() => (setOpen(x.row), setSheet(true))} />
          ))}
        </div>
      )}
      {open && <AthleteFace key={open.id} league={league} who={playerOf(open)} open={sheet} onOpenChange={setSheet} />}
    </section>
  );
}

/** The season as a bar a game: up for a win, down for a loss, its height the margin; a tie a tick; to come a faint tick; one held from you covered;
 *  the bye a gap; the playoffs' start a rule. Read, not tapped (the schedule is the way into a game). */
function SeasonStrip({ items, streak, daily, liveId, held }: { items: StripItem[]; streak: string | null; daily: boolean; liveId: string | null; held: Set<string> }) {
  const W = 358;
  const mid = 40;
  const half = 34;
  const n = Math.max(items.length, 1);
  const slot = W / n;
  const bar = daily ? Math.max(1, slot - (slot > 3 ? 1 : 0.4)) : Math.min(22, slot * 0.72);
  const maxMargin = Math.max(1, ...items.map((i) => (i.kind === "game" ? i.margin : 0)));
  const months: { x: number; label: string }[] = [];
  let lastMonth = "";
  items.forEach((it, k) => {
    if (it.month !== lastMonth) {
      lastMonth = it.month;
      const x = k * slot + slot / 2;
      const label = SHORT[Number(it.month.slice(5, 7)) - 1];
      // Too close to the last label (a month of two games at the season's edge): this month's takes its place.
      if (months.length && x - months[months.length - 1].x <= 30) months[months.length - 1] = { x, label };
      else months.push({ x, label });
    }
  });
  // Words are HTML over the bars, placed by percentage, so they never stretch with the chart (the critique: the SVG's
  // preserveAspectRatio none stretched its text on a wider screen).
  const pct = (x: number) => `${(x / W) * 100}%`;
  const liveAt = liveId ? items.findIndex((i) => i.kind === "game" && i.id === liveId) : -1;
  return (
    <div data-season-strip role="img" aria-label={stripWords(items, streak)} className="relative mb-3 h-24">
    <svg viewBox={`0 0 ${W} 80`} className="block h-20 w-full" aria-hidden preserveAspectRatio="none">
      <line x1="0" x2={W} y1={mid} y2={mid} className="stroke-border" strokeWidth="1" />
      {items.map((it, k) => {
        const cx = k * slot + slot / 2;
        if (it.kind === "bye") return null;
        const x = cx - bar / 2;
        const rule = it.playoffStart ? <line key={`po-${k}`} x1={k * slot} x2={k * slot} y1={2} y2={mid + half} className="stroke-muted-foreground" strokeWidth="1" /> : null;
        if (!it.result) return [rule, <rect key={it.id} x={x} y={mid - 3} width={bar} height={6} rx={1} className="fill-muted-foreground" opacity={0.28} />];
        if (it.result === "T") return [rule, <rect key={it.id} x={x} y={mid - 1.5} width={bar} height={3} className="fill-foreground" opacity={0.7} />];
        const h = Math.max(3, (it.margin / maxMargin) * half);
        return [
          rule,
          <rect
            key={it.id}
            x={x}
            y={it.result === "W" ? mid - h : mid}
            width={bar}
            height={h}
            rx={daily ? 0 : 1.5}
            className={it.result === "W" ? "fill-(--nd-good)" : "fill-muted-foreground"}
            opacity={it.result === "W" ? 0.85 : 0.7}
          />,
        ];
      })}
    </svg>
      {items.map((it, k) => (it.kind === "game" && held.has(it.id) ? <i key={`held-${it.id}`} aria-hidden data-strip-held className="held-hatch absolute top-1.5 h-[68px] -translate-x-1/2 rounded-[2px]" style={{ left: pct(k * slot + slot / 2), width: `max(${pct(bar)}, 6px)` }} /> : null))}
      {/* The game on now: a live dot over its slot (no score: its card says what may be told). */}
      {liveAt >= 0 && <i aria-hidden className="absolute top-[30px] size-2 -translate-x-1/2 rounded-full bg-live" style={{ left: pct(liveAt * slot + slot / 2) }} />}
      {items.map((it, k) =>
        it.kind === "bye" ? (
          <span key={`bye-${k}`} aria-hidden className="absolute top-[44px] -translate-x-1/2 type-kicker text-muted-foreground" style={{ left: pct(k * slot + slot / 2) }}>
            BYE
          </span>
        ) : null,
      )}
      {months.map((m) => (
        <span key={m.label + m.x} aria-hidden className="absolute bottom-0 -translate-x-1/2 text-badge font-semibold text-muted-foreground" style={{ left: pct(Math.min(Math.max(m.x, 12), W - 12)) }}>
          {m.label}
        </span>
      ))}
    </div>
  );
}

type Item = { kind: "game"; g: Game } | { kind: "bye"; label: string; from: string };

/** The schedule: Against, List · Month (a daily sport), then the season by month. */
function Schedule(props: {
  league: string;
  team: string;
  s: TeamSchedule;
  games: Game[];
  byes: { label: string; from: string }[];
  /** A weekly league's weeks (football's), so each game says its week ("Wk 13"), as a team's site lists its season. */
  weeks: { label: string; from: string; to: string }[];
  daily: boolean;
  now: number;
  nextId: string | null;
  against: string | null;
  onAgainst: (id: string | null) => void;
  onGame: (g: Game) => void;
  onStart: (w: StartWhen) => void;
  canStart: boolean;
  /** The season's graph (or how long it is, before it starts), under the head. */
  season?: ReactNode;
}) {
  const { league, s, games, byes, daily, now, against, onAgainst, onGame, onStart, canStart } = props;
  // A daily sport opens on its month (the calendar, the month's list under it: casual-r1-spec.md "Schedule"); football on its list.
  const [view, setView] = useState<"list" | "month">(daily ? "month" : "list");
  const [earlier, setEarlier] = useState(false);
  const [openMonths, setOpenMonths] = useState<Set<string>>(new Set());
  const [allOpps, setAllOpps] = useState(false);
  const home = useHome().data;
  const couchTeams = useCouchTeams(useCurrentCouch(home)?.id ?? null).data?.teams;
  const fansOf = useMemo(() => new Map((couchTeams ?? []).filter((t) => t.league === league).map((t) => [t.id, t.followers])), [couchTeams, league]);
  // Each row's couch: the opponent's fans (not you), a game of yours on it and whether its pick is due, the room's talk about it.
  const meId = home?.user.id ?? "";
  const mine = useMySportsGames(true).data?.games;
  const playedBy = new Map((mine ?? []).filter((m) => m.league === league).map((m) => [m.event, m]));
  const dueOf = (id: string) => {
    const p = playedBy.get(id);
    return !!p && !!home?.moves.some((m) => m.leagueId === p.leagueId && (m.episode == null || m.episode === p.episode));
  };
  const talk = useRoomCounts(league, useCurrentCouch(home)?.id ?? null).data?.counts ?? {};
  const rivalsOf = (g: Game) => (g.opponent ? (fansOf.get(g.opponent.id) ?? []).filter((f) => f.id !== meId).map((f) => ({ id: f.id, name: f.name })) : []);

  // The opponents: the couch's teams first, then by when they next meet (else last met).
  const opps = useMemo(() => {
    const m = new Map<string, { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null; n: number; left: number; next: string }>();
    for (const g of games) {
      if (!g.opponent || g.calledOff) continue;
      const o = m.get(g.opponent.id) ?? { id: g.opponent.id, short: g.opponent.short, abbreviation: g.opponent.abbreviation, color: g.opponent.color, alt: g.opponent.alt, n: 0, left: 0, next: "~" };
      o.n++;
      if (!begun(g, now)) {
        o.left++;
        if (g.at && g.at < o.next) o.next = g.at;
      }
      m.set(g.opponent.id, o);
    }
    return [...m.values()].sort((a, b) => +fansOf.has(b.id) - +fansOf.has(a.id) || a.next.localeCompare(b.next) || a.short.localeCompare(b.short));
  }, [games, now, fansOf]);
  const couchOpps = opps.filter((o) => fansOf.has(o.id)).slice(0, RIVALS);
  const chips = allOpps ? opps : couchOpps.length ? couchOpps : opps.slice(0, RIVALS);
  const chosen = against ? opps.find((o) => o.id === against) ?? null : null;

  const shownGames = against ? games.filter((g) => g.opponent?.id === against) : games;
  const at = (it: Item) => (it.kind === "game" ? (it.g.at ?? "~") : `${it.from}T12:00:00Z`);
  const items: Item[] = [...shownGames.map((g): Item => ({ kind: "game", g })), ...(against ? [] : byes.map((b): Item => ({ kind: "bye", ...b })))].sort((a, b) => at(a).localeCompare(at(b)));
  const monthOf = (it: Item) => (it.kind === "game" ? (it.g.at ? eastMonth(it.g.at) : "~") : it.from.slice(0, 7));
  const months = new Map<string, Item[]>();
  for (const it of items) months.set(monthOf(it), [...(months.get(monthOf(it)) ?? []), it]);
  const focus = focusMonth(games, now) ?? [...months.keys()][0] ?? "";
  const keys = [...months.keys()];
  const before = against ? [] : keys.filter((k) => k < focus);
  const after = against ? keys : keys.filter((k) => k >= focus);
  const series = useMemo(() => seriesPlaces(games), [games]);
  // Football's week of a game, from the league's calendar ("Week 13" as "Wk 13"; a playoff round by its own name).
  const weekOf = (g: Game) => {
    if (!g.at || !props.weeks.length) return null;
    const d = eastDay(g.at);
    const w = props.weeks.find((x) => d >= x.from.slice(0, 10) && d <= x.to.slice(0, 10));
    return w ? w.label.replace(/^Week /, "Wk ") : null;
  };
  const runs = useMemo(() => (daily ? runsOf(games) : []), [daily, games]);
  const runAt = new Map<string, Run>(runs.map((r) => [r.games[0], r]));
  const earlierCount = before.reduce((n, k) => n + months.get(k)!.filter((x) => x.kind === "game").length, 0);
  const span = before.length ? `${SHORT[Number(before[0].slice(5, 7)) - 1]}${before.length > 1 ? `–${SHORT[Number(before.at(-1)!.slice(5, 7)) - 1]}` : ""}` : "";

  const monthBlock = (k: string, foldable: boolean) => {
    const rows = months.get(k)!;
    const n = rows.filter((x) => x.kind === "game").length;
    const open = !foldable || openMonths.has(k);
    return (
      <div key={k} data-sched-month={k}>
        {foldable ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpenMonths((o) => new Set(o.has(k) ? [...o].filter((x) => x !== k) : [...o, k]))}
            className="nd-press flex min-h-[52px] w-full items-center gap-3 border-b border-border text-left"
          >
            <span className="type-caption flex-1 text-row tracking-[0.04em]">
              {monthName(k)} <span className="font-normal text-muted-foreground">· {n}</span>
            </span>
            <ChevronDown className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        ) : (
          <h3 className="type-label mb-1 mt-5 flex items-baseline justify-between text-muted-foreground">
            {k === "~" ? "To be set" : monthName(k)}
            <span className="font-sans text-[12px] font-semibold normal-case tracking-normal">{n} {n === 1 ? "game" : "games"}</span>
          </h3>
        )}
        {open &&
          rows.map((it) =>
            it.kind === "bye" ? (
              <div key={`bye-${it.label}`} data-sched-bye className="flex h-11 items-center gap-3 border-b border-border">
                <span className="w-14 flex-none text-[12px] font-semibold text-muted-foreground">{it.label}</span>
                <span className="text-body-small text-muted-foreground">Bye</span>
              </div>
            ) : (
              <div key={it.g.id}>
                {runAt.get(it.g.id) && !against && <RunLine run={runAt.get(it.g.id)!} now={now} games={games} canStart={canStart} onStart={(ids) => onStart({ kind: "games", games: ids })} />}
                {(() => {
                  // A series starting here (two games or more against one opponent): a row into its sheet (slice 4).
                  const run = s.series.find((x) => x.games.length >= 2 && x.games[0] === it.g.id && x.state !== "past");
                  if (!run || against) return null;
                  return (
                    <button
                      type="button"
                      data-series-row={run.games.join(",")}
                      onClick={() => openSports({ kind: "series", league, team: props.team, games: run.games })}
                      className="nd-press flex min-h-11 w-full items-center gap-2 text-left text-detail font-semibold text-muted-foreground"
                    >
                      <i aria-hidden className="h-[4px] w-6 flex-none rounded-full" style={{ background: teamBg(it.g.opponent?.color) }} />
                      <span className="min-w-0 flex-1 truncate">
                        Series · {it.g.opponent?.short ?? "?"} · {run.games.length} games
                      </span>
                      <ChevronRight className="size-4 flex-none" aria-hidden />
                    </button>
                  );
                })()}
                <SchedRow
                  g={it.g}
                  week={weekOf(it.g)}
                  league={league}
                  next={it.g.id === props.nextId}
                  place={against ? null : (series.get(it.g.id) ?? null)}
                  rivals={rivalsOf(it.g)}
                  played={playedBy.has(it.g.id)}
                  due={dueOf(it.g.id)}
                  talk={talk[it.g.id] ?? 0}
                  onOpen={() => onGame(it.g)}
                />
              </div>
            ),
          )}
      </div>
    );
  };

  return (
    <section data-team-schedule>
      <SportsHead
        aside={
          daily ? (
            <span role="group" aria-label="Schedule view" className="-my-3 inline-grid h-[50px] grid-flow-col rounded-[3px] bg-card p-[3px]">
              {(["list", "month"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  data-sched-view={v}
                  onClick={() => setView(v)}
                  className={`nd-press rounded-[2px] px-3.5 text-detail font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${view === v ? "chosen" : "text-muted-foreground"}`}
                >
                  {v === "list" ? "List" : "Month"}
                </button>
              ))}
            </span>
          ) : null
        }
      >
        The season
      </SportsHead>
      {!against && props.season}
      {/* Against: the old rival chips, now a filter of this list (the spec: a filter isn't a start). */}
      {opps.length > 1 && (
        <div data-against className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <Chip on={!against} onClick={() => onAgainst(null)} data="all">
            All games
          </Chip>
          {chips.map((o) => (
            <Chip key={o.id} on={against === o.id} onClick={() => onAgainst(against === o.id ? null : o.id)} data={o.id}>
              <TeamMark abbr={o.abbreviation ?? o.short.slice(0, 3)} color={o.color} alt={o.alt} size="xs" team={teamKeyOf(league, o.id)} />
              {o.short}
              {fansOf.get(o.id)?.[0] && <span className="font-normal text-muted-foreground">· {fansOf.get(o.id)![0].name}</span>}
            </Chip>
          ))}
          {opps.length > chips.length && (
            <Chip on={false} onClick={() => setAllOpps(true)} data="more">
              All opponents · {opps.length}
            </Chip>
          )}
        </div>
      )}
      {chosen && canStart && chosen.left > 0 && (
        <div className="mt-2">
          <OpenRow data="scope-rival" title={`Every ${chosen.short} game`} line={`${chosen.left} left · ${chosen.short} and ${s.team.short} players`} onClick={() => onStart({ kind: "meetings", against: chosen.id })} />
        </div>
      )}
      {view === "month" && daily ? (
        <MonthView games={shownGames} series={props.s.series} league={league} focus={focus} now={now} onGame={onGame} under={(m) => (months.has(m) ? monthBlock(m, false) : null)} />
      ) : (
        <>
          {before.length > 0 && (
            <>
              <button type="button" data-sched-earlier aria-expanded={earlier} onClick={() => setEarlier(!earlier)} className="nd-press mt-2 flex min-h-[52px] w-full items-center gap-3 border-b border-border text-left">
                <span className="flex-1 text-row font-semibold">
                  Earlier <span className="font-normal text-muted-foreground">· {span} · {earlierCount} {earlierCount === 1 ? "game" : "games"}</span>
                </span>
                <ChevronDown className={`size-4 text-muted-foreground transition-transform ${earlier ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {earlier && before.map((k) => monthBlock(k, false))}
            </>
          )}
          {after.map((k, i) => monthBlock(k, daily && !against && i >= 2 && months.get(k)!.length > 0))}
          {!items.length && against && <p className="mt-3 text-detail text-muted-foreground">No games against them this season.</p>}
        </>
      )}
    </section>
  );
}

function Chip({ on, onClick, data, children }: { on: boolean; onClick: () => void; data: string; children: ReactNode }) {
  return (
    // A 36 px chip in a 44 px target.
    <button type="button" aria-pressed={on} data-against-chip={data} onClick={onClick} className="nd-press flex h-11 flex-none items-center focus-visible:outline-none [&:focus-visible>span]:shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--foreground)]">
      <span className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-body-small font-semibold ${on ? "chosen" : "outline-1 -outline-offset-1 outline-edge"}`}>{children}</span>
    </button>
  );
}

/** A homestand's or road trip's line, inside its month: what it is, and Start a game on it while any of it is to come. */
function RunLine({ run, now, games, canStart, onStart }: { run: Run; now: number; games: Game[]; canStart: boolean; onStart: (ids: string[]) => void }) {
  const left = run.games.filter((id) => {
    const g = games.find((x) => x.id === id);
    return g && !begun(g, now);
  });
  const Icon = run.home ? House : Plane;
  return (
    <div data-sched-run={run.home ? "home" : "away"} className="mt-2 flex min-h-10 items-center gap-2 text-detail font-semibold text-muted-foreground">
      <Icon className="size-[15px] flex-none" aria-hidden />
      <span className="min-w-0 flex-1 py-1 leading-snug">
        {run.home ? "Homestand" : "Road trip"} · {run.games.length} games · {shortDate(run.from)}–{eastMonth(run.from) === eastMonth(run.to) ? Number(eastDay(run.to).slice(8, 10)) : shortDate(run.to)}
      </span>
      {canStart && left.length >= 2 && (
        <button type="button" data-run-start onClick={() => onStart(left.slice(0, 30))} className="nd-press flex h-11 flex-none items-center gap-0.5 font-semibold text-foreground">
          Start a game on it
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** A schedule row: the scorebug's one-side form (the date, the opponent, the bug's status column), the next game's on a raised panel. */
function SchedRow({
  g,
  week = null,
  league,
  next,
  place,
  rivals,
  played,
  due,
  talk,
  onOpen,
}: {
  g: Game;
  /** Football's week ("Wk 13"): said first, its day and date under it. */
  week?: string | null;
  league: string;
  next: boolean;
  place: { i: number; n: number } | null;
  rivals: { id: string; name: string }[];
  played: boolean;
  due: boolean;
  talk: number;
  onOpen: () => void;
}) {
  const sc = useGameScore(asRow(g, league));
  const live = g.state === "in" && !g.calledOff;
  const open = sc.open;
  const status = g.calledOff ? (
    <span className="text-detail font-semibold text-muted-foreground">Postponed</span>
  ) : !sc.started ? (
    <span className="type-num text-num-row font-bold">{g.at ? timeOf(g.at, g.tbd) : "TBD"}</span>
  ) : !open ? (
    <span className="text-detail font-semibold text-muted-foreground">Started</span>
  ) : live ? (
    <>
      <span className="flex items-center gap-1 text-[12px] font-extrabold text-live">
        <i aria-hidden className="size-1.5 rounded-full bg-live" />
        Live
      </span>
      {g.score && <span className="type-num text-num-row font-bold">{g.score[0]}–{g.score[1]}</span>}
    </>
  ) : (
    <>
      <span className={`text-detail font-extrabold ${g.result === "W" ? "text-(--nd-good)" : "text-muted-foreground"}`}>{g.result ?? "Final"}</span>
      {g.score && <span className="type-num text-num-row font-bold">{g.score[0]}–{g.score[1]}</span>}
    </>
  );
  const later = place && place.i > 1;
  // The line under the opponent: the couch member whose team it is (a face and the name: many have no photo, so the name carries
  // it; the user, 2026-11-22), then ESPN's note or the series's place.
  const rivalWords = rivals.length === 1 ? `${rivals[0].name}'s team` : rivals.length === 2 ? `${rivals[0].name} and ${rivals[1].name}'s team` : rivals.length ? `${rivals[0].name} and ${rivals.length - 1} others' team` : null;
  const extra = [later ? null : rivalWords, g.note ?? (place && place.i === 1 ? `Game 1 of ${place.n}` : null)].filter(Boolean).join(" · ");
  return (
    <div data-sched-item={g.id} className={next ? "" : "border-b border-border"}>
      <button
        type="button"
        data-sched-row={g.id}
        data-next={next || undefined}
        data-rival={rivals.length ? rivals.map((r) => r.id).join(",") : undefined}
        onClick={onOpen}
        className={`nd-press relative flex min-h-[60px] items-stretch gap-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${next ? "-mx-2 w-[calc(100%+16px)] rounded-[4px] bg-secondary px-2" : "w-full"}`}
      >
        {week ? (
          <span data-sched-week={week} className="flex w-[64px] flex-none flex-col justify-center gap-0.5">
            <span className="type-caption text-body-small tracking-[0.03em]">{week}</span>
            <span className={`text-[12px] ${g.at && dayOf(g.at) === "Today" ? "font-bold text-foreground" : "text-muted-foreground"}`}>{g.at ? (dayOf(g.at) === "Today" ? "Today" : `${weekday(g.at)} ${shortDate(g.at)}`) : "TBD"}</span>
          </span>
        ) : (
          <span className="flex w-[50px] flex-none flex-col justify-center gap-0.5">
            <span className={`text-detail font-bold ${g.at && dayOf(g.at) === "Today" ? "text-foreground" : ""}`}>{g.at ? (dayOf(g.at) === "Today" ? "Today" : weekday(g.at)) : "TBD"}</span>
            <span className="text-[12px] text-muted-foreground">{g.at ? shortDate(g.at) : ""}</span>
          </span>
        )}
        <span className="relative flex w-[30px] flex-none items-center">
          {later ? <i aria-hidden className="absolute -top-px bottom-1/2 left-[14px] w-px bg-muted-foreground/50" /> : <TeamMark abbr={g.opponent?.abbreviation ?? g.opponent?.short.slice(0, 3)} color={g.opponent?.color} alt={g.opponent?.alt} size="sm" team={g.opponent && teamKeyOf(league, g.opponent.id)} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center py-1.5">
          <span className={`truncate text-row font-semibold ${later ? "text-muted-foreground" : ""}`}>{later ? `Game ${place.i} of ${place.n}` : versus(g)}</span>
          {extra && (
            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-detail text-muted-foreground">
              {!later && rivals.length > 0 && (
                <span className="flex flex-none -space-x-1">
                  {rivals.slice(0, 2).map((r) => (
                    <Avatar key={r.id} id={r.id} name={r.name} size={18} />
                  ))}
                </span>
              )}
              <span className="truncate">{extra}</span>
            </span>
          )}
        </span>
        {/* The bug's status column, and its controller mark on a game you play (the chyron dot while a pick is due). */}
        <span className={`flex w-[78px] flex-none flex-col items-end justify-center gap-0.5 border-l border-border pl-2 ${played ? "pt-3" : ""}`}>{status}</span>
        {played && (
          <span data-row-game={due ? "due" : "on"} aria-label={due ? "You play this game: a pick is due" : "You play this game"} className={`absolute top-[5px] text-muted-foreground ${next ? "right-[10px]" : "right-[2px]"}`}>
            <Gamepad2 className="size-[13px]" strokeWidth={2.4} aria-hidden />
            {due && <i aria-hidden className="absolute -right-[3px] -top-[3px] size-[7px] rounded-full bg-chyron-line shadow-[0_0_0_1.5px_var(--background)]" />}
          </span>
        )}
      </button>
      {/* The couch's talk about it, into its thread in the league's room (Scores' link: a count, never a word). */}
      {talk > 0 && (
        <NavLink
          href={`${paths.league(league, "chat")}?thread=${encodeURIComponent(g.id)}`}
          data-row-thread={g.id}
          className="nd-press -mt-2 ml-[60px] inline-flex h-11 items-center gap-1.5 px-1 text-detail font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground"
        >
          <MessageCircle className="size-4" aria-hidden />
          {talk} {talk === 1 ? "message" : "messages"}
          <ChevronRight className="size-3.5" aria-hidden />
        </NavLink>
      )}
    </div>
  );
}

/**
 * Month view (a daily sport): the month's calendar, Sunday to Saturday (MLB.com's; docs/design-round/casual-r1-spec.md "Schedule"), a
 * game day a cell with the opponent's mark, home filled, away outlined, and each series drawn as one band across its days in the
 * opponent's colour (MLB.com shows a series only by colour; the list under the calendar names it).
 */
function MonthView({ games, series, league, focus, now, onGame, under }: { games: Game[]; series: TeamSchedule["series"]; league: string; focus: string; now: number; onGame: (g: Game) => void; under?: (month: string) => ReactNode }) {
  const months = [...new Set(games.filter((g) => g.at).map((g) => eastMonth(g.at!)))].sort();
  const [m, setM] = useState(months.includes(focus) ? focus : (months[0] ?? focus));
  const i = months.indexOf(m);
  const [y, mo] = [Number(m.slice(0, 4)), Number(m.slice(5, 7))];
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const lead = first.getUTCDay();
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const byDay = new Map<number, Game>();
  for (const g of games) if (g.at && eastMonth(g.at) === m) byDay.set(Number(eastDay(g.at).slice(8, 10)), g);
  const today = eastDay(new Date(now).toISOString());
  // From the week of the month's first game (a season's first month opened on three empty weeks: the critique).
  const firstDay = Math.min(...[...byDay.keys(), days]);
  const skip = Math.floor((lead + firstDay - 1) / 7) * 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, k) => k + 1)].slice(skip);
  return (
    <div data-sched-monthview className="mt-2">
      <div className="flex items-center justify-between" data-month-head>
        <button type="button" aria-label="The month before" disabled={i <= 0} onClick={() => setM(months[i - 1])} className="nd-press grid size-11 place-items-center rounded-[3px] disabled:opacity-30">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="text-center">
          <span className="type-caption block text-body tracking-[0.04em]">
            {monthName(m)} {y}
          </span>
          <span className="block text-[12px] text-muted-foreground">Filled: home · Outlined: away</span>
        </span>
        <button type="button" aria-label="The month after" disabled={i >= months.length - 1} onClick={() => setM(months[i + 1])} className="nd-press grid size-11 place-items-center rounded-[3px] disabled:opacity-30">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1 text-center text-badge font-semibold text-muted-foreground">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, k) => (
          <span key={k}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, k) => {
          if (d == null) return <span key={`e${k}`} />;
          const g = byDay.get(d);
          const iso = `${m}-${String(d).padStart(2, "0")}`;
          const isToday = iso === today;
          if (!g)
            return (
              <span key={d} className={`relative aspect-[4/5] rounded-[4px] ${isToday ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : ""}`}>
                <span className="absolute left-1.5 top-0.5 text-badge leading-3 text-muted-foreground/70">{d}</span>
              </span>
            );
          // A series (two games or more against one opponent in a row) as a band: its ends rounded, the gap between days bridged.
          const run = series.find((x) => x.games.length >= 2 && x.games.includes(g.id));
          const band = run ? { first: run.games[0] === g.id, last: run.games[run.games.length - 1] === g.id, color: g.opponent?.color ?? null, alt: g.opponent?.alt ?? null } : null;
          return <MonthCell key={d} g={g} d={d} league={league} today={isToday} band={band} onOpen={() => onGame(g)} />;
        })}
      </div>
      {under?.(m)}
    </div>
  );
}

function MonthCell({ g, d, league, today, band, onOpen }: { g: Game; d: number; league: string; today: boolean; band: { first: boolean; last: boolean; color: string | null } | null; onOpen: () => void }) {
  const sc = useGameScore(asRow(g, league));
  const open = sc.open && g.final && !!g.result;
  const away = g.home === false;
  return (
    <button
      type="button"
      data-month-cell={g.id}
      aria-label={`${weekday(g.at!)} ${shortDate(g.at!)}, ${versus(g)}${open ? `, ${g.result === "W" ? "won" : g.result === "L" ? "lost" : "tied"} ${g.score?.join("–")}` : ""}${g.calledOff ? ", postponed" : ""}`}
      onClick={onOpen}
      className={`nd-press relative flex aspect-[4/5] flex-col items-center justify-end gap-0.5 rounded-[4px] pb-1 ${away ? "outline-1 -outline-offset-1 outline-edge" : "bg-secondary"} ${today ? "shadow-[inset_0_0_0_2px_var(--foreground)]" : ""} ${g.calledOff ? "opacity-50" : ""}`}
    >
      <span className="absolute left-1.5 top-0.5 text-badge leading-3 text-muted-foreground">{d}</span>
      <TeamMark abbr={g.opponent?.abbreviation ?? g.opponent?.short.slice(0, 3)} color={g.opponent?.color} alt={g.opponent?.alt} size="xs" team={g.opponent && teamKeyOf(league, g.opponent.id)} />
      <span className={`h-3 text-badge font-extrabold leading-3 ${g.result === "W" ? "text-(--nd-good)" : "text-muted-foreground"}`}>{open ? g.result : ""}</span>
      {band && (
        <i
          aria-hidden
          data-month-band={band.first ? "first" : band.last ? "last" : "mid"}
          className={`absolute bottom-0 h-[4px] ${band.first ? "left-1 rounded-l-full" : "-left-[3px]"} ${band.last ? "right-1 rounded-r-full" : "-right-[3px]"}`}
          style={{ background: teamBg(band.color) }}
        />
      )}
    </button>
  );
}

/** C4: a solo fan's way to friends, last and quiet (the solo play is the page, not a consolation). */
export function CouchLine() {
  return (
    <p data-couch-line className="mt-3 text-detail leading-snug text-muted-foreground">
      Play with friends:{" "}
      <button type="button" onClick={() => openCouchSheet({ kind: "new" })} className="nd-press inline-flex h-11 items-center font-semibold text-foreground underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
        Start a couch
      </button>{" "}
      ·{" "}
      <button type="button" onClick={() => openCouchSheet({ kind: "join" })} className="nd-press inline-flex h-11 items-center font-semibold text-foreground underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
        Join one
      </button>
    </p>
  );
}
