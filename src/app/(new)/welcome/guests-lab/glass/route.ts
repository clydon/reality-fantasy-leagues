import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

// The guests lab's nights (docs/PLAN-guests.md, "A show's night"): a season's file as scripts/dev-test/glass-seasons.js wrote it. Local development only.
export async function GET(req: Request) {
  const host = req.headers.get("host") || "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return new NextResponse(null, { status: 404 });
  const key = new URL(req.url).searchParams.get("k") ?? "";
  if (!/^[a-z0-9-]+$/.test(key)) return new NextResponse(null, { status: 404 });
  const file = await readFile(path.join(process.cwd(), ".ui-atlas/hourglass", `${key}.json`), "utf8").catch(() => null);
  if (!file) return new NextResponse(null, { status: 404 });
  const f = JSON.parse(file);
  for (const c of f.cast) if (c.p && !/^(https?:|\/)/.test(c.p)) c.p = `/${c.p}`;
  return NextResponse.json(f);
}
