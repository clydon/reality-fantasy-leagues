import { readFile } from "node:fs/promises";
import path from "node:path";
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
  // Round 3: what today's reads don't send, drawn by the round's world (scripts/dev-test/hub-round-world.js).
  const overlay = await readFile(path.join(process.cwd(), ".ui-atlas", "hub-r3", "overlay.json"), "utf8").then(JSON.parse, () => null);
  return (
    <Suspense fallback={null}>
      <HomeLab overlay={overlay} />
    </Suspense>
  );
}
