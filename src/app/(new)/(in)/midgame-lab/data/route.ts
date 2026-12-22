import fs from "fs";
import path from "path";
import { playersOf, type SleeperRow } from "@/lib/sports/projections";

// Dev only: the two sides' projected yards from the week's file the round keeps (.ui-atlas/midgame, ignored), for the lab's questions.
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 });
  const sides = (new URL(req.url).searchParams.get("sides") ?? "").split(",").filter(Boolean).map((x) => ({ id: x.split(":")[0], abbreviation: x.split(":")[1] ?? null }));
  const file = path.join(process.cwd(), ".ui-atlas/midgame/sleeper-nfl-2026-15.json");
  const rows = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as SleeperRow[]) : [];
  return Response.json({ projections: playersOf(rows, sides) });
}
