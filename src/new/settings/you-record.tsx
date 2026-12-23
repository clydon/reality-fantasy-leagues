"use client";

import { Grid3x3, Trophy, Zap } from "lucide-react";
import { COUCH_POINTS, POINT_GROUPS } from "@/lib/game/couch-standings";
import type { CouchHub } from "../data";
import { ordinal } from "../games";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import { FactRow, Rows, RowsHead, ValueRow } from "./rows";
import { YouPage, type Page } from "./you-page";

// Your record, behind the three numbers on your page (docs/design-round/settings-one-door.md): what you've won first, since that's what
// people come for (the cold walk: "0 Titles" was a dead box, and the rankings said points aren't for winning), then every game you've
// finished by season, the ones you're in, you against each of them, and where your Couch points came from. All of it is the couch's own
// read, up to where you've watched (couch-hub.ts): nothing here can give a result away. Only a game opens anything (its own page): a number
// that opened something else read as a wrong turn (the cold walk).

type Game = CouchHub["games"][number];

const place = (rank: string | null) => (!rank ? "–" : rank.startsWith("T") ? rank : ordinal(Number(rank)));
const isFirst = (g: Game) => /^T?1$/.test(g.rank ?? "");

function Place({ rank, won }: { rank: string | null; won?: boolean }) {
  return <span className={`type-num text-num italic leading-none ${won ? "text-accent-2" : ""}`}>{place(rank)}</span>;
}

/** A game: your place, its name, out of how many and (away from its season's own heading) whose season, your points. */
function GameRow({ g, season }: { g: Game; season?: boolean }) {
  const line = [season ? g.label : null, g.of > 1 ? `${g.of} playing` : "Just you"].filter(Boolean).join(" · ");
  return <ValueRow data={`game-${g.leagueId}`} mark={<Place rank={g.rank} won={g.ended && isFirst(g)} />} title={g.name || g.gameName} line={line} value={g.points != null ? `${g.points} ${g.points === 1 ? "point" : "points"}` : null} href={paths.gamePage(g.seasonId, g.leagueId)} />;
}

export function RecordPage({ page, hub, me }: { page: Page; hub: CouchHub | undefined; me: string }) {
  return (
    <YouPage page={page} title="Your record">
      {!hub ? <div aria-busy className="h-60 animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" /> : <Record hub={hub} me={me} />}
    </YouPage>
  );
}

function Record({ hub, me }: { hub: CouchHub; me: string }) {
  const y = hub.you;
  const done = hub.games.filter((g) => g.ended && g.rank);
  const wins = done.filter(isFirst);
  const on = hub.games.filter((g) => !g.ended);
  // By season, in the order the couch's games come (newest first).
  const seasons = [...new Set(done.map((g) => g.label))].map((label) => ({ label, games: done.filter((g) => g.label === label) }));
  const row = (hub.rankings?.year ?? hub.rankings?.all)?.find((r) => r.userId === me);
  const groups = POINT_GROUPS.map(({ group, name }) => ({ name, points: (row?.byKind ?? []).filter((k) => COUCH_POINTS.find((p) => p.kind === k.kind)?.group === group).reduce((n, k) => n + k.points, 0) })).filter((g) => g.points > 0);
  const h2h = hub.rankings?.h2h ?? [];
  return (
    <>
      {/* No wins is already the 0 on your page: said again only where there'd be nothing else to say. */}
      {(wins.length > 0 || !hub.games.length) && (
      <section data-record-wins={wins.length}>
        <Rows data="wins">
          {wins.length ? (
            wins.map((g) => <ValueRow key={g.leagueId} data={`win-${g.leagueId}`} mark={<Trophy className="size-[22px] text-accent-2" aria-hidden />} title={`You won ${g.name || g.gameName}`} value={g.label} href={paths.gamePage(g.seasonId, g.leagueId)} />)
          ) : (
            <FactRow data="no-wins" icon={Trophy} title="No wins yet" value={y.bestFinish ? `Best: ${place(y.bestFinish.rank)}` : null} />
          )}
        </Rows>
      </section>
      )}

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

      {h2h.length > 0 && (
        <section>
          <RowsHead>You against each of them{on.length ? ", so far" : ""}</RowsHead>
          <Rows data="h2h">
            {h2h.map((h) => (
              <FactRow
                key={h.userId}
                data={`h2h-${h.userId}`}
                mark={<Avatar id={h.userId} name={h.name} size={32} />}
                title={h.name}
                value={`${h.won}–${h.lost}${h.tied ? `–${h.tied}` : ""} in ${h.games} ${h.games === 1 ? "game" : "games"}`}
              />
            ))}
          </Rows>
        </section>
      )}

      {row && (
        <section>
          <RowsHead>Couch points{hub.rankings?.year ? " this year" : ""}, for joining in</RowsHead>
          <Rows data="points">
            <FactRow data="points-all" mark={<Place rank={row.rank} />} title="On the couch" value={`${row.total} points`} />
            {groups.map((g) => (
              <div key={g.name} className="flex items-center gap-3 border-t border-border px-3.5 py-2.5 text-body-small" data-points-from={g.name}>
                <span className="w-[108px] flex-none truncate text-muted-foreground">{g.name}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <i className="block h-full rounded-full bg-muted-foreground" style={{ width: `${(g.points / Math.max(...groups.map((x) => x.points))) * 100}%` }} />
                </span>
                <b className="type-num w-8 flex-none text-right text-num">{g.points}</b>
              </div>
            ))}
          </Rows>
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
