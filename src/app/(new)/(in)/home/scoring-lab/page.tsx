import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ScoringLab } from "@/new/dev/scoring-lab/lab";

// The Scoring round's lab (docs/design-round/scoring-spec.md): local development only, never linked from a production screen.
export default async function ScoringLabPage({ searchParams }: PageProps<"/home/scoring-lab">) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const worlds = await readFile(path.join(process.cwd(), ".ui-atlas", "scoring", "world.json"), "utf8").then(JSON.parse, () => null);
  if (!worlds) notFound();
  return <ScoringLab worlds={worlds} q={(await searchParams) as Record<string, string | undefined>} />;
}
