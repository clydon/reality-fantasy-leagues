import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PlayLab } from "@/new/dev/play-lab/lab";
import type { Run } from "@/new/dev/play-lab/what-if";

// Play's lab (docs/design-round/play-shape.md): local development only; never an authenticated production feature. It reads what the
// engine played (scripts/dev-test/what-if.js, what-if-sport.js: .ui-atlas/play/runs, ignored) and the round's art.
const LEAD = ["traitors-guillotine", "survivor-market", "nba-s-cats", "survivor-lives", "survivor-coop"];

export default async function PlayLabPage({ searchParams }: { searchParams: Promise<{ w?: string; wall?: string; lead?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  const dir = path.join(process.cwd(), ".ui-atlas", "play", "runs"), { w, wall, lead } = await searchParams;
  const read = (f: string) => readFile(f, "utf8").then(JSON.parse, () => null);
  const run = (k: string) => read(path.join(dir, `${k}.json`)) as Promise<Run | null>;
  const overlay = await read(path.join(process.cwd(), ".ui-atlas", "hub-r3", "overlay.json"));
  const all = (await readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith(".json") && !f.startsWith("index-")).map((f) => f.slice(0, -5));
  const index = wall ? await read(path.join(dir, `index-${wall}.json`)) : null;
  // The wall: every kind on one season. One asked for: it first, then the round's others. None: the page's own.
  const keys = index ? Object.keys(index).map((id) => `${wall}-${id}`) : [...new Set([...(w ? [w] : []), ...(lead ? lead.split(",") : LEAD)])];
  const runs = (await Promise.all(keys.filter((k) => all.includes(k)).map(run))).filter((x): x is Run => !!x);
  const tiles = index || w ? [] : (await Promise.all(all.filter((k) => /^survivor-(lives|picks|norepeat|confidence|bestball|outlast|reverse|hat|coop|guillotine|bounty|traitors|twist|market|bank|cap|auction)$/.test(k)).map(run))).filter((x): x is Run => !!x);
  // A tile shows where it has got to, and plays when it's opened: its last week, and the ones its picture is drawn over.
  const small = tiles.map((t) => ({ ...t, weeks: t.weeks.map((g, i) => (i === t.weeks.length - 1 ? g : ({ table: [], plays: { rows: {}, episodes: [] } } as never))) }));
  const games = index ? Object.entries(index as Record<string, { name: string; plain: string | null; ok: boolean; why: string | null; ms: number | null }>).map(([id, x]) => ({ id, ...x })) : null;
  return (
    <Suspense fallback={null}>
      <PlayLab runs={runs} tiles={small} overlay={overlay} wall={games ? { label: runs[0]?.label ?? wall ?? "", games } : null} />
    </Suspense>
  );
}
