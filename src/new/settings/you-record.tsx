"use client";

import { Grid3x3, Trophy, Zap } from "lucide-react";
import { againstEach, winsOf } from "@/lib/game/couch-standings";
import { leagueName } from "@/lib/sports/matchup";
import type { CouchHub } from "../data";
import { AGAINST_HEAD, againstRows, Between, PeopleTable, Said, usualWords, whoLeads } from "../couch/people-table";
import { PointsFrom } from "../couch/points-from";
import { ordinal } from "../games";
import { paths } from "../routes";
import { FactRow, Rows, RowsHead, ValueRow } from "./rows";
import { YouPage, type Page } from "./you-page";

// Your record, behind the three numbers on your page (docs/design-round/settings-one-door.md, look-couch-spec.md): how many you've won of how many,
// and how you usually finish, said first since that's what people come for; then every game you've finished by season, the ones you're in, you
// against each of them with the games behind each score, and where your Couch points came from. All of it is the couch's own read, up to where
// you've watched (couch-hub.ts): nothing here can give a result away.

type Game = CouchHub["games"][number];

const isFirst = (g: Game) => /^T?1$/.test(g.rank ?? "");

/** Your place in a game: its number, never a "T2" (a tie is said beside it). Won in green. */
function Place({ rank, won }: { rank: string | null; won?: boolean }) {
  const at = rank ? Number(rank.replace("T", "")) : null;
  // ("11th" is wider than the row's first column at the size "7th" is.)
  return <span className={`type-num ${at && at > 9 ? "text-num-row" : "text-num"} ${won ? "text-good" : ""}`}>{at ? ordinal(at) : "–"}</span>;
}

/** A game: your place, its name, out of how many and (away from its season's own heading) whose season, your points. */
function GameRow({ g, season }: { g: Game; season?: boolean }) {
  const line = [season ? g.label : null, g.rank?.startsWith("T") ? "Tied" : null, g.of > 1 ? `${g.of} people` : "Just you"].filter(Boolean).join(" · ");
  // A game won head to head is decided by who beat whom, so that's its number; a pool by the run.
  const value = g.run ? `${g.run} right in a row` : g.record ? `Won ${g.record.wins}, lost ${g.record.losses}` : g.points != null ? `${g.points} ${g.points === 1 ? "point" : "points"}` : null;
  return <ValueRow data={`game-${g.leagueId}`} mark={<Place rank={g.rank} won={g.ended && isFirst(g)} />} title={g.name || g.gameName} line={line} value={value} href={paths.gamePage(g.seasonId, g.leagueId)} />;
}

export function RecordPage({ page, hub, me }: { page: Page; hub: CouchHub | undefined; me: string }) {
  return (
    <YouPage page={page} title="Your record">
      {hub ? <Record hub={hub} me={me} /> : <div aria-busy className="h-60 animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />}
    </YouPage>
  );
}

function Record({ hub, me }: { hub: CouchHub; me: string }) {
  const y = hub.you;
  // Played on your own there's no place to have, and it's still a game you finished.
  const done = hub.games.filter((g) => !g.picks && g.ended && (g.rank || g.of < 2));
  const on = hub.games.filter((g) => !g.picks && !g.ended);
  // Picks on one game or one week of a sport: a line a league, since there are dozens and the league's Games tab is where each of them is.
  const picks = [...new Set(hub.games.flatMap((g) => g.picks ?? []))].map((league) => ({ league, n: hub.games.filter((g) => g.picks === league).length })).sort((a, b) => b.n - a.n);
  const played = hub.played ?? [];
  // By season, the newest first, as the couch's own games are (couch-standings.ts playedOf); one that isn't among those (played alone, together) after them.
  const at = (label: string) => ((i) => (i < 0 ? played.length : i))(played.findIndex((g) => g.label === label));
  const seasons = [...new Set(done.map((g) => g.label))].sort((a, b) => at(a) - at(b)).map((label) => ({ label, games: done.filter((g) => g.label === label) }));
  const wins = winsOf(played, (hub.rankings?.all ?? []).map((r) => ({ userId: r.userId, name: r.name })));
  const mine = wins.find((w) => w.userId === me);
  const best = wins.filter((w) => w.place === 1 && w.won > 0);
  const row = (hub.rankings?.year ?? hub.rankings?.all)?.find((r) => r.userId === me);
  const against = againstEach(played, (hub.rankings?.all ?? []).map((r) => ({ userId: r.userId, name: r.name })), me);
  const lead = whoLeads(best, me);
  const head = !mine?.of ? (done.length ? `${done.length} ${done.length === 1 ? "game" : "games"} finished` : on.length ? "Nothing finished yet" : "No games yet") : mine.won ? `You’ve won ${mine.won} of ${mine.of} ${mine.of === 1 ? "game" : "games"}` : `${mine.of} ${mine.of === 1 ? "game" : "games"}, none won yet`;
  const usual = usualWords(mine);
  const comes = !usual ? null : usual.startsWith("usually") ? `You usually finish ${usual.slice(8)}.` : usual.startsWith("came") ? `You ${usual}.` : `You finish ${usual}.`;
  const line = !mine?.of
    ? done.length
      ? "All on your own. Finish one with a friend and who won is kept here."
      : on.length
      ? "What you win stays here, every season after."
      : "Join a game, and how you did in it stays here."
    : [comes, best.length && !lead.you ? `${lead.who} ${lead.many ? "have" : "has"} won the most, ${best[0].won}.` : null].filter(Boolean).join(" ");
  return (
    <>
      {/* (The page's own gutter is the panels': the sentence and the table bring theirs.) */}
      <div className="-mx-4 -mb-2">
        <Said data="record" line={line}>
          {head}
        </Said>
      </div>
      {seasons.map((s) => (
        <section key={s.label} data-record-season={s.label}>
          <RowsHead>{s.label}</RowsHead>
          <Rows>
            {s.games.map((g) => (
              <GameRow key={g.leagueId} g={g} />
            ))}
          </Rows>
        </section>
      ))}

      {on.length > 0 && (
        <section>
          <RowsHead>Playing now</RowsHead>
          <Rows data="now">
            {on.map((g) => (
              <GameRow key={g.leagueId} g={g} season />
            ))}
          </Rows>
        </section>
      )}

      {picks.length > 0 && (
        <section data-record-picks>
          <RowsHead>Sports picks</RowsHead>
          <Rows>
            {picks.map(({ league, n }) => (
              <ValueRow key={league} data={`picks-${league.split("/").pop()}`} icon={Trophy} title={leagueName(league)} line={`${n} ${n === 1 ? "pick" : "picks"} on games and weeks`} href={paths.league(league, "games")} />
            ))}
          </Rows>
        </section>
      )}

      {against.rows.length > 0 && (
        <section data-record-h2h>
          <PeopleTable data="h2h" title="You and each of them" className="-mx-4" head={AGAINST_HEAD} rows={againstRows(against, (h) => <Between played={played} me={me} them={h.userId} name={h.name} />)} />
        </section>
      )}

      {row && (
        <section data-record-points={row.total}>
          <RowsHead>
            {row.total} points{hub.rankings?.year ? " this year" : ""}, for joining in
          </RowsHead>
          <div className="rounded-[6px] bg-card">
            <PointsFrom row={row} />
          </div>
        </section>
      )}

      {(y.called > 0 || (y.bingos ?? 0) > 0) && (
        <Rows data="calls">
          {y.called > 0 && <FactRow data="called" icon={Zap} title="Predictions you got right" value={String(y.called)} />}
          {(y.bingos ?? 0) > 0 && <FactRow data="bingos" icon={Grid3x3} title="Bingo lines" value={String(y.bingos)} />}
        </Rows>
      )}
    </>
  );
}
