import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth, requireAuthSession } from "@/lib/server/auth-helpers";
import { HttpError } from "@/lib/server/http-error";
import { readProfile, rename, saveSettings } from "@/lib/server/profile";

// Your profile and account settings in the new design (docs/PLAN-new-design.md step 15 part 1; profile.ts): read when Settings,
// the profile sheet or an Ask an AI sheet first opens.
export const GET = apiRoute(async (req) => {
  const user = await requireAuth(req);
  return NextResponse.json(await readProfile(user));
});

// Body: any of { name (with `username`, what they'd sign in as with it), colour, face (src/lib/faces.ts), ai, hideScores, hideSportsScores, fillsSeats, notify: { moment, on } | { chat }, sharing: { preset } | { where?, now?, gifs?,
// reactions? } }; only what's sent changes. A new name is your
// seat's name in every league you play and the name on your messages, and what you sign in with is made from it (checked as sign-up checks it).
// Answers the profile as it now is.
export const PUT = apiRoute(async (req) => {
  const session = await requireAuthSession(req);
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; username?: unknown; colour?: unknown; face?: unknown; ai?: unknown; hideScores?: unknown; hideSportsScores?: unknown; notify?: unknown; sharing?: unknown; theme?: unknown };
  const { name, username, ...rest } = body;
  if (name === undefined && !Object.keys(rest).length) throw new HttpError(400, "Nothing to change");
  if (name !== undefined) await rename(req, session, name, username);
  if (Object.keys(rest).length) await saveSettings(session, rest);
  return NextResponse.json(await readProfile(session.user));
});
