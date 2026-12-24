import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { listingsWeek } from "@/lib/server/tv-listings";

// The week on TV for the guide's Also on (docs/PLAN-new-design.md step 11 part 2; tv-listings.ts): every evening's airings
// and streaming drops from yesterday on, from tv_listings (refreshed once a day). The same for everyone, with nobody's data
// in it (the browser leaves out your shows, the couch's and what you've hidden), so the edge keeps it for an hour: at most one
// read from the database an hour, whoever opens the hub (Home's week asks for it on every visit now, so the server keeps its answer a few minutes too, where no edge
// stands before it). Open signed out too (it's TV listings), never a title.
type Week = Awaited<ReturnType<typeof listingsWeek>>;
const KEPT_MS = 5 * 60_000;
let kept: { at: number; week: Promise<Week> } | null = null;

export const GET = apiRoute(async () => {
  // (Not in development, where a check changes them between two looks.)
  if (process.env.NODE_ENV !== "production" || !kept || Date.now() - kept.at > KEPT_MS) {
    const week = listingsWeek();
    const mine = (kept = { at: Date.now(), week });
    week.catch(() => kept === mine && (kept = null));
  }
  return NextResponse.json(await kept!.week, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=3600" } });
});
