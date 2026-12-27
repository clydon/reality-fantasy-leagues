import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuthSession } from "@/lib/server/auth-helpers";
import { changeEmail, sendAgain } from "@/lib/server/my-email";

// Your own email (server/my-email.ts). PUT { email, password? }: another one, unconfirmed till its letter's opened; 403 with why "password" where they have to say theirs first. POST: the
// letter again, to the one that's there.
export const PUT = apiRoute(async (req) => {
  const { email, password } = (await req.json().catch(() => ({}))) as { email?: unknown; password?: unknown };
  return NextResponse.json(await changeEmail(req, await requireAuthSession(req), email, password));
});

export const POST = apiRoute(async (req) => NextResponse.json(await sendAgain(req, await requireAuthSession(req))));
