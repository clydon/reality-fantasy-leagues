import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Lab } from "@/new/dev/league-games-lab/lab";

// The league Games tab's lab (docs/design-round/league-games-spec.md): local development only, never linked from a production screen. Its real games come
// from a file git ignores: node scripts/dev-test/league-games-season.js
export default async function LeagueGamesLabPage({ searchParams }: PageProps<"/home/league-games-lab">) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const season = await readFile(path.join(process.cwd(), ".ui-atlas", "league-games", "season.json"), "utf8").then(JSON.parse, () => null);
  if (!season) notFound();
  return <Lab season={season} q={(await searchParams) as Record<string, string | undefined>} />;
}
