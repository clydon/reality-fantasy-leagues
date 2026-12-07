import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireDesk } from "@/lib/server/desk";
import { earlyAccessTally } from "@/lib/server/early-access";

// Settings › Who gets in's tally of early access's answers (src/lib/server/early-access.ts): which shows people would make a
// game of, and where they heard about us.
export const GET = apiRoute(async (req) => {
  await requireDesk(req);
  return NextResponse.json(await earlyAccessTally());
});
