"use client";

// A salary cap, from the game being made to its end (docs/design-round/salary-cap-spec.md): drawn on a real season with made-up people. Dev only, one still page
// with no server and no database: scripts/dev-test/lab-static.js money-lab; every picture: scripts/dev-test/games-shots-lab.js money-lab.
//
//   ?at=team|build|buy|reveal|buys|somebody|castaway|season|tile|start|auction   &seen=6   &open (somebody's gone home, nobody bought yet)
//   &picks=Maggie,Mike   &pick=Mike (tapped)   &swap=Thien An   &who=kim
import { LEAGUE, seat, SEASON } from "./model";
import { Peopled } from "./people";
import { Auction, BuildPage, BuyPage, BuysPage, Castaway, GamePage, Reveal, Season, Somebody, StartPage, TeamPage, Tile } from "./screens";

export type Q = Record<string, string | undefined>;
export const Lab = ({ q }: { q: Q }) => (
  <Peopled ids={LEAGUE.map((s) => ({ id: s.id, name: s.name }))}>
    <main data-lab={q.at ?? "team"} className="mx-auto min-h-screen w-full bg-background"><Frame q={q} /></main>
  </Peopled>
);
const idOf = (name?: string) => SEASON.cast.find((c) => c.name === name)?.id ?? null;

function Frame({ q }: { q: Q }) {
  const seen = Number(q.seen ?? 6);
  const s = seat(q.who ?? "jo");
  const at = q.at ?? "team";
  const page = {
    team: () => <GamePage tab="My team"><TeamPage s={s} seen={seen} open={"open" in q} /></GamePage>,
    build: () => <BuildPage after={seen} picks={(q.picks ?? "").split(",").filter(Boolean).map((x) => idOf(x)!)} />,
    buy: () => <BuyPage s={s} seen={seen} open={"open" in q} swap={idOf(q.swap)} pick={idOf(q.pick)} />,
    reveal: () => <Reveal s={s} n={seen} />,
    buys: () => <GamePage tab="Best buys"><BuysPage s={s} seen={seen} /></GamePage>,
    somebody: () => <Somebody s={s} seen={seen} />,
    castaway: () => <Castaway id={idOf(q.pick)!} seen={seen} b={s.buys.find((b) => b.id === idOf(q.pick) && b.from <= seen && (b.to === null || b.to > seen)) ?? null} />,
    season: () => <GamePage tab="Season"><Season n={q.seen ? seen : SEASON.episodes} /></GamePage>,
    tile: () => <div className="px-4 pt-6"><Tile s={s} seen={seen} /></div>,
    start: () => <StartPage />,
    auction: () => <Auction />,
  }[at];
  return page ? page() : null;
}
