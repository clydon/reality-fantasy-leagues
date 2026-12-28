import { NextResponse } from "next/server";
import { keptAppOn, releaseName } from "@/lib/server/kept-app";

export const dynamic = "force-dynamic";

/** Open to anyone: nobody's asked who they are, and nothing's read but the build's own name (lib/server/kept-app.ts). A page with no signal asks it too, to know when there's one. */
export async function GET() {
  const release = await releaseName();
  return NextResponse.json({ on: keptAppOn() && !!release, release }, { headers: { "Cache-Control": "no-store" } });
}
