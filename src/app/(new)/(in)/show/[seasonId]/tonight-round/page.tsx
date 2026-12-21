import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isUuid } from "@/lib/server/auth-helpers";
import { TonightRound } from "@/new/dev/tonight-round/round";

// The Tonight round's mock (docs/design-round/tonight-r2-*.md): local development only, never linked from a production screen.
export default async function TonightRoundPage({ params }: PageProps<"/show/[seasonId]/tonight-round">) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const { seasonId } = await params;
  if (!isUuid(seasonId)) notFound();
  return (
    <Suspense fallback={null}>
      <TonightRound seasonId={seasonId} />
    </Suspense>
  );
}
