import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { isApprovedUser, isSuperAdminUser, requireSession } from "@/lib/server/auth-helpers";
import { keepTimeZone } from "@/lib/server/notify-prefs";

// Who's signed in: asked as somebody signs in (whether they've been let in yet), and by a release that has just gone up (a 401 says the
// app is answering: scripts/server/release.sh). What they play and watch is GET /api/me/home's.
export const GET = apiRoute(async (req) => {
  const { user, session } = await requireSession(req);
  // Better Auth's admin plugin marks impersonation on the session row (impersonatedBy), not the user.
  const impersonating = !!(session as { impersonatedBy?: unknown }).impersonatedBy;
  // The time zone this phone is in (`?tz=`, step 15 part 2), so a push says the reader's time; written only when it's changed.
  if (!impersonating) await keepTimeZone(user.id, new URL(req.url).searchParams.get("tz"));
  return NextResponse.json({
    user: {
      id: user.id,
      username: (user as { username?: string | null }).username,
      isSuperAdmin: isSuperAdminUser(user),
      // Early access gate (db/migrations/0058_user_approval.sql): false until somebody lets them in.
      approved: isApprovedUser(user),
    },
    impersonating,
  });
});
