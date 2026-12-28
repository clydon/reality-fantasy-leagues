import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { pool, HttpError } from "@/lib/server/db";
import { isGuest } from "@/lib/server/guests";
import { Made } from "@/lib/server/letters-gate";
import { sentFromOf } from "@/lib/server/desk-reports";

// Port of SurvivorDraft's server/routes/reports.js POST / -- not admin-gated, any signed-in
// user can submit one. Where it was sent from (the desk's report page, docs/PLAN-desk-parity.md step 2): the device, from the
// user agent, and `installed` when the app says it's running installed.
//
// The longest there's any reading of; and from somebody who's only walked into a public lobby, which anybody at all can do, three a day of a normal length.
const LONGEST = 5_000;
const GUEST_LONGEST = 1_000;
const guests = ((globalThis as { gysGuestReports?: Made }).gysGuestReports ??= new Made(3, 86_400_000));
export const POST = apiRoute(async (req) => {
  const user = await requireAuth(req);
  const { type, message, route, leagueId, leagueName, installed } = (await req.json().catch(() => ({}))) as {
    installed?: unknown;
    type?: string;
    message?: string;
    route?: string;
    leagueId?: string | null;
    leagueName?: string | null;
  };
  const text = (message || "").trim();
  if (!text) throw new HttpError(400, "message required");
  if (type !== "issue" && type !== "feature") throw new HttpError(400, "invalid type");

  const guest = await isGuest(user.id);
  if (text.length > (guest ? GUEST_LONGEST : LONGEST)) throw new HttpError(400, "That’s a bit long. Can you say it shorter?");
  if (guest && !guests.may(user.id)) throw new HttpError(429, "That’s a few today. Send the next one tomorrow.");
  if (guest) guests.one(user.id);

  const username = (user as { username?: string | null }).username || user.name;
  await pool.query(
    `INSERT INTO issue_reports (user_id, username, league_id, league_name, type, message, route, sent_from)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [user.id, username, leagueId || null, leagueName || null, type, text, route || null, sentFromOf(req.headers.get("user-agent"), installed)]
  );
  return NextResponse.json({ ok: true });
});
