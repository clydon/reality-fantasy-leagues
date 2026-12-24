"use client";

// A league's Games (docs/PLAN-sports-couch.md B1, session 3; redrawn 2026-11-29, the user: "Consider what it should look like to
// not confuse the user and still be exciting": every game to start as its picture): your games here (grouped Live now, Coming up and
// Finished, as the front page's: sports/your-games.tsx), the couch's games here to join (those only their maker plays folded into
// Playing alone: docs/design-round/couch-quiet-journey.md), then the games to start as tiles by how long they run (your team's next game, this week,
// the season: game-tile.tsx), then rivals (the couch's rivalry games still to come, each a Start, a pair's every meeting a quiet
// line), and Every kind of game (the whole gallery). No yellow: that's a due move's. Your results are here (the user, 2026-12-06:
// "even tho I see the games I don't know the results"; sports/results.tsx): Your picks first, each finished game how it went; the
// league's own results are Schedule's. Nothing is offered that can't be done: a sports start needs a couch today, so a solo player
// sees his games and says so once (the spec's flaw, raised for the user).

import { useMemo, useState } from "react";
import { plural } from "@/lib/game/glance";
import { GameTile, GameTiles } from "../sports/game-tile";
import { JoinByMatchup, MatchupList, useCouchToJoin } from "../sports/your-games";
import { SeasonCallSheet } from "../sports/season-call";
import { useStartSport } from "../sports/start";
import { useOwnCalls } from "../data";
import { useNextGame, useUpcomingGames } from "./league-page";
import { Sheet } from "../ui/sheet";
import type { WeekGame } from "../data";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { useCouchGames, useCurrentCouch, useHome, useLeagueTeams, type JoinGame } from "../data";
import { JoinButton, JoinGameSheet } from "../couch/join-game";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { LaunchRow, People } from "../show/whats-on";
import { CouchLine } from "./team-page";
import { SportsLabel, TeamMark } from "../sports/parts";
import { begun, clockOf, dayOf, isOn, useGameScores, useHideSports, useNow } from "../sports/scores";
import { openSports, startOn, useLeagueGames, useLeagueWeek } from "../sports/sheets";
import { shortDay, useTableTeams, type Team } from "./league-page";
import { rivalriesOf, type Fan, type Rivalry } from "@/lib/sports/couch-table";
import type { LeagueNow } from "@/lib/sports/league-now";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { sportsGameName } from "@/lib/sports/play-name";
import { openMakeGame } from "../sports/make-open";

const RIVALS_SHOWN = 3;
const JOIN_SHOWN = 4;

export function LeagueGames({ league, name, lnow }: { league: string; name: string; lnow: LeagueNow | null }) {
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const { yours, ready } = useLeagueGames(league);
  const { teams, meId } = useTableTeams(league);
  const [joining, setJoining] = useState<JoinGame | null>(null);
  // The preseason (BACKLOG 469 f, the user 2026-12-12): off, but the season's own games can be started for the season to come.
  const pre = !!lnow?.pre;
  const off = !!lnow && !lnow.on && !pre;
  const rows = yours;

  // Until your couches and games are read, nothing is said about them: the no-couch view ("You don't play a game in NFL yet") showed
  // for the 6 to 9 seconds home took on production (the user, 2026-12-03, after a reload: "I got this error").
  if (!ready)
    return (
      <div data-league-games-tab data-loading aria-busy className="pb-2">
        <div className="mb-3 mt-5 h-3.5 w-24 animate-pulse rounded-[3px] bg-secondary" />
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="min-h-[132px] animate-pulse rounded-[8px] bg-card" />
          ))}
        </div>
      </div>
    );

  return (
    <div data-league-games-tab className="pb-2">
      <MatchupList league={league} lnow={lnow} />
      {!couch ? (
        // Solo (C4): your own games are above; Your team starts one on no couch (computer players are offered there); the couch line
        // last and quiet.
        <>
          {off || pre ? (
            <p data-games-off className="mt-6 text-detail text-muted-foreground">
              Nothing to start until the season does.
            </p>
          ) : (
            <YourTeam league={league} teams={teams.filter((t) => t.followers.some((f) => f.id === meId))} meId={meId} />
          )}
          <div data-games-solo className="mt-4">
            {!rows.length && <p className="text-detail leading-snug text-muted-foreground">You don’t play a game in {name} yet.</p>}
            <CouchLine />
          </div>
        </>
      ) : off ? (
        <p data-games-off className="mt-6 text-detail text-muted-foreground">
          Nothing to start until the season does.
        </p>
      ) : (
        <>
          <WithTheCouch league={league} lnow={lnow} couchId={couch.id} onJoin={setJoining} />
          <StartTiles league={league} name={name} lnow={lnow} teams={teams} meId={meId} pre={pre} />
          {!pre && <Rivals league={league} teams={teams} meId={meId} />}
          {/* The sheet itself (B5, BACKLOG 436): its own Every kind of game is then the one, a tap in. */}
          <button type="button" data-games-every onClick={() => openSports({ kind: "start", target: { kind: "slate", league, leagueName: name } })} className="nd-press mt-3 flex h-11 items-center gap-1 text-body-small font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground">
            Start a game <ChevronRight className="size-4" aria-hidden />
          </button>
          <JoinGameSheet couchId={couch.id} game={joining} onOpenChange={(o) => !o && setJoining(null)} />
        </>
      )}
    </div>
  );
}

/** The couch's games here to join (nothing to join: nothing here). */
/**
 * The couch's games here to join: those with two or more in them first (four, then the rest a tap on), then the ones only their maker
 * plays folded into one line, Playing alone (the user, 2026-12-06: games "started only intended to be solo ... muddies up the views").
 * Nothing says a game was meant for one, so it's folded, never hidden: open, each row joins as any other.
 */
function WithTheCouch({ league, lnow, couchId, onJoin }: { league: string; lnow: LeagueNow | null; couchId: string; onJoin: (g: JoinGame) => void }) {
  const [all, setAll] = useState(false);
  const [alone, setAlone] = useState(false);
  const { shared, alone: solo, all: toJoin } = useCouchToJoin(league);
  if (!toJoin.length) return null;
  // With nothing to join above it, the line says whose they are (it stood alone under "With the couch": "Playing alone · 1").
  const loners = [...new Set(solo.flatMap((g) => g.faces.slice(0, 1).map((f) => f.name)))];
  const shown = all || shared.length <= JOIN_SHOWN + 1 ? shared : shared.slice(0, JOIN_SHOWN);
  // By matchup (round 22c): under each game's head, its games by their kind; a game over several matchups by its whole name.
  const row = (g: JoinGame, name = sportsGameName({ name: g.name, on: g.on, event: g.event ?? null }), kind = false) => (
    <LaunchRow
      key={g.leagueId}
      data={{ "data-join-row": g.leagueId }}
      name={name}
      kind={kind}
      second={
        <>
          <People faces={g.faces.map((f) => ({ id: f.userId, name: f.name }))} />
          <small className="min-w-0 truncate text-detail text-muted-foreground">{g.faces.length === 1 ? `${g.faces[0].name} alone` : `${g.faces.length} playing${g.underway ? " · under way" : ""}`}</small>
        </>
      }
      right={<JoinButton couchId={couchId} g={g} onJoin={onJoin} />}
    />
  );
  return (
    <section data-games-couch>
      {shared.length > 0 && <SportsLabel aside={<span className="text-detail text-muted-foreground">{`${shared.length} to join`}</span>}>With the couch</SportsLabel>}
      <div data-games-join className="flex flex-col">
        <JoinByMatchup league={league} lnow={lnow} games={shown} row={row} />
        {shown.length < shared.length && (
          <button type="button" data-games-join-fold onClick={() => setAll(true)} className="nd-press flex min-h-12 items-center gap-1.5 border-t border-border text-left text-body-small font-semibold focus-visible:outline-2 focus-visible:outline-foreground">
            {`${shared.length - shown.length} more to join`} <ChevronDown className="size-4" aria-hidden />
          </button>
        )}
        {solo.length > 0 && (
          <>
            <button
              type="button"
              data-games-alone={solo.length}
              aria-expanded={alone}
              onClick={() => setAlone((a) => !a)}
              className={`nd-press flex min-h-12 items-center gap-1.5 text-left text-body-small font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground ${shown.length ? "border-t border-border" : ""}`}
            >
              {shared.length > 0 ? `Playing alone · ${solo.length}` : `${loners.length === 1 ? loners[0] : `${loners.length} people`} playing alone · ${plural(solo.length, "game")}`}
              <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${alone ? "rotate-180" : ""}`} aria-hidden />
            </button>
            {alone && <JoinByMatchup league={league} lnow={lnow} games={solo} row={row} />}
          </>
        )}
      </div>
    </section>
  );
}

/**
 * The games to start, each as its picture, by how long it runs: your team's next game (Pick'em on it, Squares, a game-night draft;
 * Live calls shown, coming soon), this week's games (Pick'em, a confidence pool, a one-week draft), and the season (your call on
 * your team's season, a season league, every game of your team's). A tile opens Start a game on that game and that span (this
 * week's Pick'em starts at once, as before, with Undo).
 */
function StartTiles({ league, name, lnow, teams, meId, pre = false }: { league: string; name: string; lnow: LeagueNow | null; teams: Team[]; meId: string; pre?: boolean }) {
  const now = useNow();
  const mineNext = useNextGame(league, teams, meId, lnow);
  const upcoming = useUpcomingGames(league, lnow);
  // Any game can be the one (the user, 2026-11-29: "it should be possible to change the game. So you can play a game of a team(s)
  // you don't follow"): yours by default, else the league's next; Change picks another.
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const picked = upcoming.find((g) => g.id === pickedId) ?? null;
  const theGame = picked ?? mineNext?.g ?? upcoming[0] ?? null;
  const yourNext = !!mineNext && theGame?.id === mineNext.g.id;
  const next = theGame ? { g: theGame, mine: yourNext ? mineNext!.mine : (theGame.sides.find((x) => teams.some((t) => t.id === x.id && t.followers.some((f) => f.id === meId))) ?? theGame.sides[1]) } : null;
  const { games } = useLeagueWeek(league, lnow?.from ?? null, lnow?.to ?? null);
  const { start, busy } = useStartSport();
  const sport = league.split("/")[0];
  const left = games.filter((g) => !begun(g, now)).length;
  const team = teams.find((t) => t.followers.some((f) => f.id === meId && f.myTeam)) ?? teams.find((t) => t.followers.some((f) => f.id === meId)) ?? null;
  const own = useOwnCalls(league, team ? [team.id] : [], !!team).data;
  const [calling, setCalling] = useState(false);
  // The record is a result: held while you hide sports scores (as the season call's row held it).
  const hide = useHideSports(league);
  const scores = useGameScores();
  const season = team ? (own?.schedules[team.id] ?? []) : [];
  const toGo = season.filter((x) => !x.result && !x.off && (!x.at || Date.parse(x.at) > now)).length;
  const called = team ? own?.seasons.find((x) => x.team === team.id) : undefined;
  const record = { w: season.filter((x) => x.result === "W").length, l: season.filter((x) => x.result === "L").length, t: season.filter((x) => x.result === "T").length };
  // This week's tiles open on one week (BACKLOG 383: "This week" on the tile, never the regular season in the sheet).
  const slate = (base: string, week = false) => openSports({ kind: "start", target: { kind: "slate", league, leagueName: name, base, ...(week ? { length: "next" as const } : {}) } });
  const onGame = (base: string) => next && openSports({ kind: "start", target: { kind: "team", league, team: next.mine.id, teamName: next.mine.short, when: { kind: "games", games: [next.g.id] }, base } });
  // The preseason: only the season's own (no game this week, none on now; its preseason games count for nothing).
  const nextTiles = next && !pre
    ? [
        <GameTile key="pickem" data="next-pickem" icon="picks" colors={[next.g.sides[0].color, next.g.sides[1].color]} name="Pick'em" line="Call who wins" length="1 game" onClick={() => onGame("sp-pickem-team")} />,
        ...(sport === "football" || sport === "basketball" || sport === "hockey" ? [<GameTile key="squares" data="next-squares" icon="s-squares" name="Squares" line="A grid on the score" length="1 game" onClick={() => onGame("sp-squares")} />] : []),
        <GameTile key="draft" data="next-draft" icon="fantasy" name="Game-night draft" line="3 players each" length="1 game" onClick={() => onGame("sp-game-draft")} />,
        // B5 (decision 16): Start a game on this matchup, its This game (a player's line, a pool, the total, your own).
        <GameTile key="make" data="next-make" icon="calls" name="More on it" line="A player's line, a pool, your own" length="1 game" onClick={() => openSports({ kind: "start", target: { kind: "slate", league, leagueName: name, event: next.g.id } })} />,
      ]
    : [];
  const weekTiles =
    left > 0 && !pre
      ? [
          <GameTile key="pickem" data="week-pickem" icon="picks" name="Pick'em" line={left < games.length ? "The rest of this week" : "Every game this week"} length={`${left} ${left === 1 ? "game" : "games"}`} busy={busy} onClick={() => void start({ league, slate: {}, game: "pickem", only: true })} />,
          ...(sport === "football" ? [<GameTile key="confidence" data="week-confidence" icon="confidence" name="Confidence" line="Rank how sure you are" length="This week" onClick={() => slate("sp-confidence", true)} />] : []),
          <GameTile key="draft" data="week-draft" icon="fantasy" name="One-week draft" line="3 players for the week" length="This week" onClick={() => slate("sp-week-draft", true)} />,
        ]
      : [];
  const seasonTiles = [
    ...(team && (toGo > 1 || called)
      ? [<GameTile key="call" data="season-call" icon="seasonpred" colors={[team.color]} name="Call the season" line={called ? `You called ${called.wins} wins` : `Where do the ${team.short} finish?`} length={`${toGo} games left`} onClick={() => setCalling(true)} />]
      : []),
    <GameTile key="league" data="season-league" icon="fantasy" name="Season league" line="Draft a team, face a friend weekly" length="The season" onClick={() => slate("sp-league")} />,
    ...(team ? [<GameTile key="team" data="season-team" icon="h2h" colors={[team.color]} name={`Every ${team.short} game`} line="Pick'em on each" length="The season" onClick={() => openSports(startOn(league, team.id, team.short, { kind: "season" }))} />] : []),
  ];
  // On now (docs/PLAN-make-a-game.md step 4, the third door): the league's games being played, each one Make a game on the rest of it.
  // Headed as a start ("Make one on a live game"), so it never reads as Your games' Live now above it (BACKLOG 424 l).
  // One whose score is held stays by the clock: going as it ends, it said so.
  const held = (g: WeekGame) => {
    const s = scores({ id: g.id, league, at: g.at, state: g.state, final: g.final });
    return s.started && !s.open;
  };
  const onNow = pre ? [] : games.filter((g) => isOn(g, held(g), now)).slice(0, 4);
  return (
    <>
      {onNow.length > 0 && (
        <section data-games-on-now>
          <SportsLabel aside={<span className="text-detail font-semibold text-muted-foreground">{`${onNow.length} ${onNow.length === 1 ? "game" : "games"} on`}</span>}>Make one on a live game</SportsLabel>
          <GameTiles count={onNow.length}>
            {onNow.map((g) => (
              <GameTile key={g.id} data={`on-now-${g.id}`} icon="calls" colors={[g.sides[0]?.color, g.sides[1]?.color]} name={`${g.sides[0]?.short ?? "?"} at ${g.sides[1]?.short ?? "?"}`} line="Make a game on the rest of it" length={held(g) ? "Started" : "On now"} onClick={() => openMakeGame({ league, event: g.id })} />
            ))}
          </GameTiles>
        </section>
      )}
      {nextTiles.length > 0 && next && (
        <section data-games-next={next.g.id}>
          <SportsLabel
            aside={
              <span className="flex items-center gap-1.5 text-detail font-semibold text-muted-foreground">
                <TeamMark abbr={next.g.sides[0].abbreviation ?? next.g.sides[0].short.slice(0, 3)} color={next.g.sides[0].color} size="xs" />
                <TeamMark abbr={next.g.sides[1].abbreviation ?? next.g.sides[1].short.slice(0, 3)} color={next.g.sides[1].color} size="xs" />
                {next.g.at ? `${dayOf(next.g.at)}${next.g.tbd ? "" : ` ${clockOf(next.g.at)}`}` : ""}
              </span>
            }
          >
            {yourNext ? "Next game" : "A game"}
          </SportsLabel>
          <div className="-mt-1 mb-2 flex items-center justify-between gap-2">
            <span data-games-next-name className="min-w-0 truncate text-body-small font-semibold">
              {next.g.sides[0].short} at {next.g.sides[1].short}
            </span>
            {upcoming.length > 1 && (
              <button type="button" data-games-change onClick={() => setChoosing(true)} className="nd-press -my-2 flex h-11 flex-none items-center gap-0.5 text-body-small font-semibold underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
                Change
              </button>
            )}
          </div>
          <GameTiles count={nextTiles.length}>{nextTiles}</GameTiles>
        </section>
      )}
      <ChooseGame open={choosing} onOpenChange={setChoosing} games={upcoming} chosen={next?.g.id ?? null} onChoose={(id) => (setPickedId(id), setChoosing(false))} />
      {weekTiles.length > 0 && (
        <section data-games-week>
          <SportsLabel aside={<span className="text-detail font-semibold text-muted-foreground">{`${left} ${left === 1 ? "game" : "games"} to come`}</span>}>This week</SportsLabel>
          <GameTiles count={weekTiles.length}>{weekTiles}</GameTiles>
        </section>
      )}
      <section data-games-season>
        <SportsLabel aside={pre && lnow?.back ? <span className="text-detail font-semibold text-muted-foreground">{`Starts ${shortDay(lnow.back)}`}</span> : undefined}>{pre ? "The season to come" : "The season"}</SportsLabel>
        <GameTiles count={seasonTiles.length}>{seasonTiles}</GameTiles>
      </section>
      {team && <SeasonCallSheet open={calling} onOpenChange={setCalling} league={league} team={{ id: team.id, short: team.short, abbreviation: team.abbreviation, color: team.color }} record={hide ? null : record} left={toGo} />}
    </>
  );
}


/** The couch's rivalry games still to come this season, yours first: each a Start on that one game; a pair that meets again, every
 *  meeting as a quiet line. */
function Rivals({ league, teams, meId }: { league: string; teams: Team[]; meId: string }) {
  const now = useNow();
  const forms = useLeagueTeams(
    league,
    teams.map((t) => t.id),
    teams.length > 1
  ).data?.teams;
  const [all, setAll] = useState(false);
  const formMap = useMemo(() => new Map((forms ?? []).map((f) => [f.id, f])), [forms]);
  // A meeting the couch already plays a rivalry on opens that game instead of starting a second (BACKLOG 424 f).
  const couch = useCurrentCouch(useHome().data);
  const couchGames = useCouchGames(couch?.id ?? null, !!couch).data?.games;
  const onIt = useMemo(() => new Map((couchGames ?? []).filter((g) => g.picked === "rivalry" && g.event && !g.ended).map((g) => [g.event as string, g])), [couchGames]);
  const coming = rivalriesOf(teams, formMap, meId)
    .filter((r) => !r.final && (!r.at || Date.parse(r.at) > now))
    .sort((a, b) => +b.fans.some((f) => f.id === meId) - +a.fans.some((f) => f.id === meId) || (a.at ?? "").localeCompare(b.at ?? ""));
  if (!coming.length) return null;
  const shown = all ? coming : coming.slice(0, RIVALS_SHOWN);
  const pair = (r: Rivalry) => [r.away, r.home].sort().join("|");
  const left = (r: Rivalry) => coming.filter((x) => pair(x) === pair(r)).length;
  return (
    <section data-games-rivals={coming.length}>
      <SportsLabel>Rivals</SportsLabel>
      <ul className="flex flex-col">
        {shown.map((r, i) => {
          const lastOfPair = !shown.slice(i + 1).some((x) => pair(x) === pair(r));
          return (
            <li key={r.id}>
              <RivalRow r={r} teams={teams} meId={meId} league={league} game={onIt.get(r.id)} />
              {lastOfPair && left(r) > 1 && <EveryMeeting r={r} teams={teams} meId={meId} league={league} left={left(r)} />}
            </li>
          );
        })}
      </ul>
      {shown.length < coming.length && (
        <button type="button" data-games-rivals-all onClick={() => setAll(true)} className="nd-press mt-1 flex h-11 items-center gap-1 text-body-small font-semibold focus-visible:outline-2 focus-visible:outline-foreground">
          All {coming.length} <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </section>
  );
}

const who = (f: Fan, meId: string) => (f.id === meId ? "you" : f.name);
const cap = (s: string) => (s.startsWith("you") ? `Y${s.slice(1)}` : s);

function RivalRow({ r, teams, meId, league, game }: { r: Rivalry; teams: Team[]; meId: string; league: string; game?: JoinGame }) {
  const a = teams.find((t) => t.id === r.away);
  const b = teams.find((t) => t.id === r.home);
  // You first, whichever side you're on: a long name never cuts "you" off (the check).
  const mineAt = r.fans[1].id === meId ? 1 : 0;
  const people = cap(`${who(r.fans[mineAt], meId)} vs ${who(r.fans[1 - mineAt], meId)}`);
  const when = r.at ? `${dayOf(r.at)} ${clockOf(r.at)}` : "Time to be set";
  // Start on the game from your side when it's yours, else the home side's (the handoff adds that team's games).
  const side = r.fans[0].id === meId ? a : b;
  return (
    <div data-games-rival={r.id} className="flex min-h-[60px] items-center gap-3 border-b border-border py-1.5">
      <span className="flex flex-none gap-1">
        <TeamMark abbr={a?.abbreviation ?? a?.short.slice(0, 3)} color={a?.color} size="xs" team={a && teamKeyOf(league, a.id)} />
        <TeamMark abbr={b?.abbreviation ?? b?.short.slice(0, 3)} color={b?.color} size="xs" team={b && teamKeyOf(league, b.id)} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-row font-semibold">
          {a?.short} at {b?.short}
        </span>
        <span className="mt-0.5 block truncate text-detail text-muted-foreground">{`${people} · ${when}`}</span>
      </span>
      {game && game.seasonId ? (
        // The couch's rivalry on this meeting: yours to open, or to join by picking a side on its page.
        <NavLink
          href={paths.gamePage(game.seasonId, game.leagueId)}
          data-games-rival-open={r.id}
          aria-label={`${game.you?.playing ? "Open" : "Join"} the rivalry on ${a?.short ?? ""} at ${b?.short ?? ""}`}
          className="nd-press -mr-1 flex h-11 flex-none items-center gap-0.5 rounded-[3px] pl-2 pr-1 text-body-small font-semibold focus-visible:outline-2 focus-visible:outline-foreground"
        >
          {game.you?.playing ? "Open" : "Join"}
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </NavLink>
      ) : (
        <button
          type="button"
          data-games-rival-start={r.id}
          aria-label={`Start a game on ${a?.short ?? ""} at ${b?.short ?? ""}`}
          onClick={() => side && openSports(startOn(league, side.id, side.short, { kind: "games", games: [r.id] }))}
          className="nd-press -mr-1 flex h-11 flex-none items-center gap-0.5 rounded-[3px] pl-2 pr-1 text-body-small font-semibold focus-visible:outline-2 focus-visible:outline-foreground"
        >
          Start
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** A pair's every meeting still to come, as one game: a quiet line under its last row. */
function EveryMeeting({ r, teams, meId, league, left }: { r: Rivalry; teams: Team[]; meId: string; league: string; left: number }) {
  const mine = r.fans[0].id === meId ? r.away : r.fans[1].id === meId ? r.home : r.home;
  const other = mine === r.away ? r.home : r.away;
  const t = teams.find((x) => x.id === mine);
  const o = teams.find((x) => x.id === other);
  return (
    <button
      type="button"
      data-games-meetings={`${mine}-${other}`}
      onClick={() => t && openSports(startOn(league, t.id, t.short, { kind: "meetings", against: other }))}
      className="nd-press flex min-h-11 w-full items-center gap-1 border-b border-border pl-[68px] text-left text-body-small font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      <span className="min-w-0 truncate">{`Every ${t?.short ?? ""}–${o?.short ?? ""} game · ${left} left`}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Your teams here, your team first: each one's season, opening Start a game on it. */
function YourTeam({ league, teams, meId }: { league: string; teams: Team[]; meId: string }) {
  if (!teams.length) return null;
  const mine = [...teams].sort((a, b) => +!!b.followers.find((f) => f.id === meId)?.myTeam - +!!a.followers.find((f) => f.id === meId)?.myTeam);
  return (
    <section data-games-team={teams.length}>
      <SportsLabel>{teams.length === 1 ? "Your team" : "Your teams"}</SportsLabel>
      <div className="flex flex-col">
        {mine.map((t) => (
          <button
            key={t.id}
            type="button"
            data-games-team-season={t.id}
            onClick={() => openSports(startOn(league, t.id, t.short, { kind: "season" }))}
            className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
          >
            <TeamMark abbr={t.abbreviation ?? t.short.slice(0, 3)} color={t.color} size="sm" team={teamKeyOf(league, t.id)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-row font-semibold">{`Every ${t.short} game`}</span>
              <span className="mt-[3px] block truncate text-detail text-muted-foreground">The rest of the season · Pick&rsquo;em on its games, or a draft of its players</span>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Choose the game the tiles start on: every game still to come this week and next, by day, the chosen one marked. */
function ChooseGame({ open, onOpenChange, games, chosen, onChoose }: { open: boolean; onOpenChange: (o: boolean) => void; games: WeekGame[]; chosen: string | null; onChoose: (id: string) => void }) {
  const days = [...new Set(games.map((g) => dayOf(g.at!)))];
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Choose a game" subtitle="Any game still to come, this week or next">
      <div data-choose-game className="flex flex-col pb-1">
        {days.map((d) => (
          <div key={d}>
            <p className="mt-3 text-[12.5px] font-bold uppercase tracking-[.08em] text-muted-foreground">{d}</p>
            {games
              .filter((g) => dayOf(g.at!) === d)
              .map((g) => (
                <button
                  key={g.id}
                  type="button"
                  data-choose={g.id}
                  aria-pressed={g.id === chosen}
                  onClick={() => onChoose(g.id)}
                  className="nd-press flex min-h-[56px] w-full items-center gap-3 border-b border-border text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
                >
                  <span className="flex flex-none gap-1">
                    <TeamMark abbr={g.sides[0].abbreviation ?? g.sides[0].short.slice(0, 3)} color={g.sides[0].color} size="xs" />
                    <TeamMark abbr={g.sides[1].abbreviation ?? g.sides[1].short.slice(0, 3)} color={g.sides[1].color} size="xs" />
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-row ${g.id === chosen ? "font-bold" : "font-semibold"}`}>
                    {g.sides[0].short} at {g.sides[1].short}
                  </span>
                  <span className="flex-none text-detail text-muted-foreground">{g.tbd ? "TBD" : clockOf(g.at!)}</span>
                  {g.id === chosen && <Check className="size-4 flex-none" aria-hidden />}
                </button>
              ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
