import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/http-error";
import { readWhatIf, readWhatIfs } from "@/lib/server/what-ifs";

// What if you'd played it (docs/PLAN-play.md, "Kept for everyone"): a season you watch, played back as each kind of game with your couch in it.
//   GET ?couch=<id>              which kinds there are to see, as far as you've seen; asks for the ones that are missing
//   GET ?couch=<id>&kind=<base>  one kind's season, week by week, as its card takes it (never past your own mark)
export const GET = apiRoute(async (req, { params }: { params: Promise<{ seasonId: string }> }) => {
  const { seasonId } = await params;
  const user = await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const couch = q.get("couch");
  if (!couch) throw new HttpError(400, "couch required");
  const kind = q.get("kind");
  return NextResponse.json(kind ? await readWhatIf(user, seasonId, couch, kind) : await readWhatIfs(user, seasonId, couch));
});
