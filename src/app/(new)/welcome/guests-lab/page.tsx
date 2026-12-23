import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GuestsLab } from "@/new/dev/guests-lab/lab";

// The guests round's lab (docs/design-round/guests-shape.md, 2026-12-22): local development only; nothing it does is kept or sent.
export default async function GuestsLabPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  return (
    <Suspense fallback={null}>
      <GuestsLab />
    </Suspense>
  );
}
