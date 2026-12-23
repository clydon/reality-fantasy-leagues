import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { setNewPassword } from "@/lib/server/new-password";

// POST { token, password, here? }: an emailed link's new password, and signed in with it (new-password.ts). `in` is false where it's set but signing in
// is still theirs to do. 410 where the link's been used or is too old. Signed out, like Better Auth's own: the link is what lets them.
export const POST = apiRoute(async (req) => {
  const { token, password, here } = (await req.json().catch(() => ({}))) as { token?: unknown; password?: unknown; here?: unknown };
  if (typeof token !== "string" || typeof password !== "string") throw new HttpError(400, "token and password");
  const cookies = await setNewPassword(token, password, req.headers, typeof here === "string" ? here : null);
  const res = NextResponse.json({ ok: true, in: !!cookies?.length });
  for (const c of cookies ?? []) res.headers.append("set-cookie", c);
  return res;
});
