import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/http-error";
import { episodeThreads } from "@/lib/server/reddit-episode";
import { likedComments, redditFor } from "@/lib/server/reddit";

// The night an episode aired, as Reddit talked about it (Channels, for someone on their own with a show: docs/PLAN-hub.md, slice 7).
// GET `?season=&n=`: whether there was a thread. `&said=1`: what it liked most, in the order it was said, from the airing to the small hours: a
// comment put in the thread days later can know what came next, so none after that is read. The same for everyone, and kept at the edge: the
// night is over.
const NIGHT_MS = 6 * 3_600_000;
const MOST = 30;

export const GET = apiRoute(async (req) => {
  const q = new URL(req.url).searchParams;
  const season = q.get("season") ?? "";
  const n = Number(q.get("n"));
  if (!isUuid(season) || !Number.isInteger(n) || n < 1) throw new HttpError(400, "Say which episode: ?season=&n=");
  const base = redditFor(req);
  const { threads, at, names } = await episodeThreads(season, n, base);
  const over = threads.length > 0 && Date.now() - at > NIGHT_MS;
  const keep = { headers: { "Cache-Control": over ? "public, s-maxage=3600, stale-while-revalidate=86400" : "public, s-maxage=60" } };
  if (q.get("said") !== "1") return NextResponse.json({ there: threads.length > 0 }, keep);
  const said = (await Promise.all(threads.map((t) => likedComments(t, at - 5 * 60_000, at + NIGHT_MS, MOST, base)))).flat().sort((a, b) => a.at - b.at);
  return NextResponse.json({ there: threads.length > 0, said, names }, keep);
});
