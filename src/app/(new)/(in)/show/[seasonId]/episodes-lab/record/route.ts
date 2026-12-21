import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/db";
import { seasonRecord, whatIf } from "@/new/dev/episodes-lab/read";

// The Episodes lab's reads (src/new/dev/episodes-lab/read.ts): local development only, and nothing is written (the POST only asks what a
// fix would do).
type Args = { params: Promise<{ seasonId: string }> };

const local = (req: Request) => {
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.get("host") || "")) throw new HttpError(404, "Not found");
};

export const GET = apiRoute(async (req, { params }: Args) => {
  local(req);
  return NextResponse.json(await seasonRecord(await requireAuth(req), (await params).seasonId, new URL(req.url).searchParams.get("couch")));
});

export const POST = apiRoute(async (req, { params }: Args) => {
  local(req);
  return NextResponse.json(await whatIf(await requireAuth(req), (await params).seasonId, new URL(req.url).searchParams.get("couch"), await req.json().catch(() => ({}))));
});
