/** One of your games somebody who went home was on your team in (episode-view.ts), and whether they sat it out. */
export type OnTeam = { game: string; bench?: boolean };

const some = (games: string[]) => (games.length > 3 ? `${games.length} of your games` : games.length > 1 ? `${games.slice(0, -1).join(", ")} and ${games.at(-1)}` : games[0]);

/** What their card in the reveal says of your team, a line each: "On your team", "On your bench, so it cost you nothing"; with several games
 *  (`many`), which. */
export function onTeamWords(on: OnTeam[] | undefined, many: boolean): string[] {
  if (!on?.length) return ["On your team"];
  const [team, bench] = [false, true].map((b) => on.filter((x) => !!x.bench === b).map((x) => x.game));
  if (!many) return [team.length ? "On your team" : "On your bench, so it cost you nothing"];
  return [...(team.length ? [`On your team in ${some(team)}`] : []), ...(bench.length ? [`On your bench in ${some(bench)}, so it cost you nothing${team.length ? " there" : ""}`] : [])];
}
