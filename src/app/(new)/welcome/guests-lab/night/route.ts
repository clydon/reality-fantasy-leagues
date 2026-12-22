import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { sportOf } from "@/lib/sports";
import type { TeamSport } from "@/lib/sports/sport";
import { bestCalls, promptsOf } from "@/lib/sports/call-prompt";
import { standingOf } from "@/lib/sports/call-view";

// The guests lab's game (docs/design-round/guests-shape.md): Cowboys at Rams, 2026-12-20, as ESPN's summary had it (kept by
// call-prompts-replay.js --keep), read by the app's own reader, with the calls the app would have asked on it. Local development only.
export async function GET(req: Request) {
  const host = req.headers.get("host") || "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return new NextResponse(null, { status: 404 });
  const league = "football/nfl";
  const s = JSON.parse(await readFile(path.join(process.cwd(), ".ui-atlas/midgame/week15/401873136.json"), "utf8"));
  const sport = sportOf(league)! as TeamSport;
  const plays = sport.timeline(s);
  const people = sport.readBox(s)!.people;
  type Team = { homeAway: string; team: { id: string; displayName: string; name: string; abbreviation: string; color: string } };
  const teams = s.header.competitions[0].competitors as Team[];
  const sides = ["away", "home"].map((k) => teams.find((t) => t.homeAway === k)!).map((t) => ({ id: String(t.team.id), name: t.team.displayName, short: t.team.name ?? t.team.displayName.split(" ").at(-1)!, abbr: t.team.abbreviation, color: t.team.color, home: t.homeAway === "home" }));
  const pc = s.pickcenter?.[0];
  const all = { league, plays, sides, total: pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: [], people: Object.values(people), injuries: [], calls: [] };
  const asked = promptsOf(all);
  const settled = (x: { id: string; at: number; make: (typeof asked)[number]["make"]; odds: Record<string, number> | null }) => {
    const i = plays.findIndex((p) => p.id === x.id);
    let j = i;
    while (j < plays.length - 1 && !standingOf(x.make, plays.slice(0, j + 1), false).answer) j++;
    return { id: x.id, at: x.at, make: x.make, odds: x.odds, i, j, answer: standingOf(x.make, plays.slice(0, j + 1), j >= plays.length - 1).answer ?? "off" };
  };
  const calls = asked.map(settled);
  // Someone walks in mid-drive in the 3rd: the best question there is right then.
  const here = plays.findIndex((p, i) => i > 90 && p.period === 3 && p.kind === "catch");
  const best = bestCalls({ ...all, plays: plays.slice(0, here + 1) }, Date.parse(plays[here].at!) + 8000, []);
  const one = best.find((x) => x.odds && Object.keys(x.odds).length === 2) ?? null;
  return NextResponse.json({ league, plays, sides, people, calls, drop: one && settled(one) });
}
