import { apiRoute } from "@/lib/server/api-route";
import { ALONE_HEADER } from "@/lib/alone-header";
import { requireSession } from "@/lib/server/auth-helpers";
import { keepWhere } from "@/lib/server/whereabouts";

// Once a visit, this phone says roughly where it is and what it's set to (lib/say-where.ts): { place: { town, region, country }, locale, tz, app, from }. Written down for the site's admins and nobody else
// (server/whereabouts.ts), and nothing's answered. Somebody still waiting to be let in says it too.
export const POST = apiRoute(async (req) => {
  const session = await requireSession(req);
  // (Watching something by themselves, they aren't here: visits.ts.)
  if (req.headers.get(ALONE_HEADER)) return new Response(null, { status: 204 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (body && typeof body === "object") await keepWhere(session, req.headers.get("user-agent"), body);
  return new Response(null, { status: 204 });
});
