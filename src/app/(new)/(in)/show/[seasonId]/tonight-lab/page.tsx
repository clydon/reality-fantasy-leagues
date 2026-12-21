import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isUuid } from "@/lib/server/auth-helpers";
import { TonightLab } from "@/new/dev/tonight-lab/lab";

// The Tonight lab (the Impeccable-only Tonight pass, 2026-12-21): local development only; never an authenticated production feature.
export default async function TonightLabPage({ params }: PageProps<"/show/[seasonId]/tonight-lab">) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const { seasonId } = await params;
  if (!isUuid(seasonId)) notFound();
  return (
    <Suspense fallback={null}>
      <TonightLab seasonId={seasonId} />
    </Suspense>
  );
}
