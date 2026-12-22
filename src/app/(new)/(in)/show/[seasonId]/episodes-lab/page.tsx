import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isUuid } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { EpisodesLab } from "@/new/dev/episodes-lab/lab";

// The Episodes round's lab (docs/design-round/episodes-*.md, 2026-12-21): local development only; never an authenticated production feature.
export default async function EpisodesLabPage({ params }: PageProps<"/show/[seasonId]/episodes-lab">) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const { seasonId } = await params;
  if (!isUuid(seasonId)) notFound();
  // The episodes' titles from the listings: the lab keeps only those up to your mark (a title can give an episode away).
  const { rows } = await pool.query("SELECT number, title FROM season_episodes WHERE season_id = $1 AND title IS NOT NULL", [seasonId]);
  return (
    <Suspense fallback={null}>
      <EpisodesLab seasonId={seasonId} titles={Object.fromEntries(rows.map((r) => [r.number as number, r.title as string]))} />
    </Suspense>
  );
}
