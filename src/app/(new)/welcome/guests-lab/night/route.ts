import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { sportOf } from "@/lib/sports";
import type { TeamSport } from "@/lib/sports/sport";
import { bestCalls, promptsOf } from "@/lib/sports/call-prompt";
import { standingOf } from "@/lib/sports/call-view";
import { surname } from "@/lib/sports/matchup-game";
import { linePoints, type StatScore } from "@/lib/sports/spec";
import { sportsProviders } from "@/lib/server/sports";
import type { LeagueLeaders } from "@/lib/server/sports/types";
import FOOTBALL from "@/lib/sports/defaults/football.json";

// (The comment inside each path keeps a build from packing the whole repo into the release: these files are only on a dev machine.)
const WEEK = path.join(/* turbopackIgnore: true */ process.cwd(), ".ui-atlas/midgame/week15");
/** The league's season so far, asked of ESPN once and kept beside the game. */
async function leaders(league: string): Promise<LeagueLeaders | null> {
  const file = path.join(WEEK, "leaders-nfl.json");
  const kept = await readFile(file, "utf8").catch(() => null);
  if (kept) return JSON.parse(kept);
  const got = await sportsProviders()[0].leaders!(league);
  if (got) await writeFile(file, JSON.stringify(got));
  return got;
}

/** Who a draft on this game is from: everybody who scores in it by the app's own one-night table (defaults/football.json, `short`), with
 *  what they make a game this season before tonight, and what they have after each of its plays. */
async function poolOf(sport: TeamSport, league: string, plays: ReturnType<TeamSport["timeline"]>, people: { id: string; name: string; team: string; position: string | null }[], sides: { id: string }[], jerseys: Map<string, string>) {
  const score = FOOTBALL.specs.short.spec.score as unknown as StatScore;
  const made = (line: Record<string, number>) => linePoints(score, sport.full(line)).points;
  const season = new Map(((await leaders(league))?.people ?? []).map((p) => [p.id, p]));
  const line = new Map<string, Record<string, number>>();
  const by = new Map(people.map((p) => [p.id, [] as number[]]));
  const now = new Map<string, number>();
  for (const p of plays) {
    for (const [id, d] of Object.entries(p.deltas)) {
      const l = line.get(id) ?? {};
      for (const [k, n] of Object.entries(d)) l[k] = (l[k] ?? 0) + n;
      line.set(id, l);
      now.set(id, made(l));
    }
    for (const [id, xs] of by) xs.push(Math.round((now.get(id) ?? 0) * 10) / 10);
  }
  return people
    .map((p) => {
      const s = season.get(p.id);
      const games = (s?.games ?? 0) - 1;
      const avg = s && games > 0 ? (made(s.stats) - (now.get(p.id) ?? 0)) / games : 0;
      return { id: p.id, name: surname(p.name), full: p.name, number: jerseys.get(p.id) ?? null, pos: (s?.position ?? "").replace(/^PK$/, "K"), was: Object.fromEntries(Object.entries(s?.stats ?? {}).map(([k, n]) => [k, n - (line.get(p.id)?.[k] ?? 0)])), side: sides.findIndex((x) => x.id === p.team), photo: s?.headshot ?? null, avg: Math.round(avg * 10) / 10, by: by.get(p.id)! };
    })
    .filter((p) => ["QB", "RB", "WR", "TE", "K"].includes(p.pos) && p.avg >= 2)
    .sort((a, b) => b.avg - a.avg);
}

// The guests lab's game (docs/design-round/guests-shape.md): Cowboys at Rams, 2026-12-20, as ESPN's summary had it (kept by
// call-prompts-replay.js --keep), read by the app's own reader, with the calls the app would have asked on it. Local development only.
export async function GET(req: Request) {
  const host = req.headers.get("host") || "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return new NextResponse(null, { status: 404 });
  const league = "football/nfl";
  const s = JSON.parse(await readFile(path.join(WEEK, "401873136.json"), "utf8"));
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
  const jerseys = new Map<string, string>();
  for (const t of s.boxscore.players) for (const c of t.statistics) for (const a of c.athletes) if (a.athlete.jersey) jerseys.set(String(a.athlete.id), a.athlete.jersey);
  const pool = await poolOf(sport, league, plays, Object.values(people), sides, jerseys);
  return NextResponse.json({ stats: sport.stats.map((x) => ({ key: x.key, label: x.label, kind: x.kind, better: x.better, judged: x.judged })), pool, total: all.total, league, plays, sides, people, calls, drop: one && settled(one) });
}
