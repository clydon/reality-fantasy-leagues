import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { HttpError } from "@/lib/server/db";
import { requireLibrary } from "@/lib/server/library/key";
import { addFinale } from "@/lib/server/library/finale";
import { importSeason, takeBack } from "@/lib/server/library/import";

// The show library's way in (docs/PLAN-show-library.md): scripts/server/library.sh, run on the server itself, posts a season's file here. Nothing
// else calls it, and nothing outside the server can (library/key.ts).
//
//   POST { file }               a try: what it would add, what it leaves, where it and the site differ, or why it can't go in. Nothing's written
//   POST { file, go: true }     the same, kept
//   POST { finale, go? }        what a finished season's last votes were worth, where nobody plays it (library/finale.ts); a try unless go
//   POST { takeBack: <id> }     an import taken back (the desk's History does the same)
export const maxDuration = 300;

/** A season of 36 episodes, three readers each, is about 3 MB. */
const MOST = 8 * 1024 * 1024;

export const POST = apiRoute(async (req) => {
  requireLibrary(req);
  const text = await req.text();
  if (text.length > MOST) throw new HttpError(413, "That's too big to be a season's file");
  let body: { file?: unknown; finale?: unknown; go?: unknown; takeBack?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "That isn't JSON");
  }
  if (typeof body.takeBack === "string") return NextResponse.json(await takeBack(body.takeBack));
  const go = body.go === true;
  const report = body.finale ? await addFinale(body.finale, { go }) : await importSeason(body.file, { go });
  return NextResponse.json(report, { status: report.problems.length ? 422 : 200 });
});
