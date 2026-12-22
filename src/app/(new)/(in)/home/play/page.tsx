import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlayLab } from "@/new/dev/play-lab/lab";

// Play's lab (docs/design-round/play-shape.md): local development only; never an authenticated production feature. It reads what the
// engine played (scripts/dev-test/what-if.js, what-if-sport.js: .ui-atlas/play/runs, ignored) and the round's art.
export default async function PlayLabPage({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const dir = path.join(process.cwd(), ".ui-atlas", "play", "runs"), { w } = await searchParams;
  const read = (f: string) => readFile(f, "utf8").then(JSON.parse, () => null);
  const overlay = await read(path.join(process.cwd(), ".ui-atlas", "hub-r3", "overlay.json"));
  // One asked for: it first, then the round's others; none: the first view's.
  const all = (await readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  const lead = ["traitors-guillotine", "survivor-market", "nba-s-cats"].filter((x) => all.includes(x));
  const keys = [...new Set([...(w && all.includes(w) ? [w] : []), ...lead])];
  const runs = (await Promise.all(keys.map((k) => read(path.join(dir, `${k}.json`))))).filter(Boolean);
  return (
    <Suspense fallback={null}>
      <PlayLab runs={runs} overlay={overlay} />
    </Suspense>
  );
}
