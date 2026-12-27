import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { checkUsername } from "@/lib/server/free-username";
import { HttpError } from "@/lib/server/db";
import { Made, whence } from "@/lib/server/letters-gate";

// GET ?name=Theo: whether nobody has it as a username, and one like it that's free (free-username.ts). Signed out: it's asked while an account's being made. A name's
// all it says anything of, which anybody's friends see anyway; an email never. More in an hour from one place than people typing would ask is told nothing.
const asks = ((globalThis as { gysNameAsks?: Made }).gysNameAsks ??= new Made(600));

export const GET = apiRoute(async (req) => {
  const from = whence(req.headers);
  if (!asks.may(from)) throw new HttpError(429, "Try again in a while.");
  asks.one(from);
  const name = new URL(req.url).searchParams.get("name") ?? "";
  if (name.length > 100) throw new HttpError(400, "name");
  return NextResponse.json(await checkUsername(name), { headers: { "cache-control": "no-store" } });
});
