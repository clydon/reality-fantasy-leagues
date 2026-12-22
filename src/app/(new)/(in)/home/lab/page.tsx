import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HomeLab } from "@/new/dev/home-lab/lab";

// The home lab (the hub, round 2, pass A; docs/design-round/hub-r2-shape.md): local development only; never an authenticated production
// feature.
export default async function HomeLabPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  return (
    <Suspense fallback={null}>
      <HomeLab />
    </Suspense>
  );
}
