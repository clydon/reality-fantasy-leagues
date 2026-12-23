import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { HttpError } from "@/lib/server/http-error";
import { playWall, readRun, readWall } from "@/lib/server/play-wall";

// Find › The wall (docs/PLAN-play.md slice 2): every kind of game played over a season you watch. Site admins only.
//   GET  ?season=<id>             what's been played, and every kind with its line
//   GET  ?season=<id>&kind=<id>   one kind's season, week by week, as its card takes it
//   POST { season }               play them all again, in a process of its own; answers as soon as it has started
export const GET = apiRoute(async (req) => {
  const user = await requireDesk(req);
  const q = new URL(req.url).searchParams, season = q.get("season"), kind = q.get("kind");
  if (!season) throw new HttpError(400, "Which season?");
  return NextResponse.json(kind ? await readRun(user, season, kind) : await readWall(user, season));
});

export const POST = apiRoute(async (req) => {
  const user = await requireDesk(req);
  const { season } = (await req.json().catch(() => ({}))) as { season?: unknown };
  if (typeof season !== "string") throw new HttpError(400, "Which season?");
  await playWall(user, season);
  return NextResponse.json({ started: true });
});
