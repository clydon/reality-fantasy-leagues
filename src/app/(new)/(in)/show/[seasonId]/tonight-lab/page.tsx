import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isUuid } from "@/lib/server/auth-helpers";
import { pool } from "@/lib/server/db";
import { TonightLab } from "@/new/dev/tonight-lab/lab";

// The Tonight lab (the Impeccable-only Tonight pass, 2026-12-21): local development only; never an authenticated production feature.
export default async function TonightLabPage({ params }: PageProps<"/show/[seasonId]/tonight-lab">) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const { seasonId } = await params;
  if (!isUuid(seasonId)) notFound();
  // The episodes' titles from the listings: the lab keeps only those up to your mark (a title can give an episode away).
  const { rows } = await pool.query("SELECT number, title FROM season_episodes WHERE season_id = $1 AND title IS NOT NULL", [seasonId]);
  const titles = Object.fromEntries(rows.map((r) => [r.number as number, r.title as string]));
  return (
    <Suspense fallback={null}>
      <TonightLab seasonId={seasonId} titles={titles} />
    </Suspense>
  );
}
