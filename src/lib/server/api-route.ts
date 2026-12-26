import { NextResponse } from "next/server";
import { HttpError } from "./http-error";
import { READ_ONLY_HEADER, READ_ONLY_SAYS, writableWhileReadOnly } from "@/lib/read-only";
import { sportsFor } from "./sports";
import { requestSports } from "./sports/request-sports";
import { inRequest } from "./request-once";
import { inBackground, lookStarted, stirred, untilQuiet } from "./looks";
import { askedAheadFor } from "./ask-ahead";
import { inAiRequest } from "./ai-usage";
import { readTyped } from "./typed";
import { OLD_PAGES, OURS_AGAIN } from "@/lib/old-addresses";

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

// Wraps a Route Handler body so every route doesn't need its own try/catch: an HttpError thrown
// anywhere inside (by requireAuth/requireLeagueRole/withLeagueLock, or thrown directly) becomes
// a { error: message } JSON response at the right status -- same shape SurvivorDraft's Express
// error middleware produces, which src/lib/api.ts's ApiError already expects. Anything else
// (a genuine bug) logs and becomes a 500, matching that same middleware's `status >= 500` branch.
export function apiRoute<Args extends unknown[]>(
  handler: (req: Request, ...args: Args) => Promise<Response>
): (req: Request, ...args: Args) => Promise<Response> {
  return async (req, ...args) => {
    // A tab with a game open read-only (src/lib/read-only.ts) changes nothing: its writes are refused here, before any
    // route's own checks (a site admin passes most of those).
    if (!READS.has(req.method) && req.headers.has(READ_ONLY_HEADER) && !writableWhileReadOnly(new URL(req.url).pathname)) {
      return NextResponse.json({ error: READ_ONLY_SAYS }, { status: 403 });
    }
    // Counted while it's answered (looks.ts): background work (cards-warm.ts) waits for none to be in flight. A first look the server makes
    // ahead of somebody (ask-ahead.ts) is background work itself: not counted, and it gives way to anybody's.
    const ahead = !!askedAheadFor(req);
    if (ahead) await untilQuiet();
    const ended = ahead ? () => {} : lookStarted();
    try {
      // Whatever's been typed into it, before any route has it (typed.ts): no slurs and no hate, anywhere in the app.
      if (!READS.has(req.method)) await readTyped(req);
      // Under `next dev`, a check's request (its stand-in ESPN, or a stand-in world's that asks nobody) says so to what runs under
      // it without the request (a league read's live points: sports/live-lines.ts), so a check never reaches the real ESPN.
      const standIn = process.env.NODE_ENV === "development" ? sportsFor(req) : undefined;
      const run = () => (standIn === undefined ? handler(req, ...args) : requestSports.run(standIn, () => handler(req, ...args)));
      // Each shared read once a request (request-once.ts); a route answering inside a screen's call shares that call's. A read's only:
      // a write reads again after it writes, so its answer is what it wrote (2026-12-18: the reveal read your mark before its write,
      // again after it from the kept answer, and said "Nothing to reveal for that episode yet" with every mark moved).
      // Who and which game, for any AI asked inside it (ai-usage.ts): its row says so without each route passing it.
      const answer = () => inAiRequest(new URL(req.url).pathname, () => (READS.has(req.method) ? inRequest(run) : run()));
      const res = await (ahead ? inBackground({ promoted: false, pausedMs: 0 }, answer) : answer());
      // A write that was taken may have moved everybody's kept cards: they're made again once it's quiet (cards-quiet.ts).
      if (!READS.has(req.method) && res.status < 400) stirred();
      return res;
    } catch (e) {
      if (e instanceof HttpError) {
        return NextResponse.json({ error: e.message, ...e.more }, { status: e.status });
      }
      console.error(e);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    } finally {
      ended();
    }
  };
}

/**
 * A move's answer, to whoever saved it: that it's saved, and never the game itself, which holds results they may not have watched (the
 * older design adopted the whole state; a screen reads its own guarded view after a save: guard.ts). A page of that design still open from
 * before it came out would take this for its game and fall over, so it hears what to do instead, in the only place it shows words.
 */
export function saved(req: Request): Response {
  const from = req.headers.get("referer");
  const page = from && URL.canParse(from) ? new URL(from).pathname.split("/")[1] : null;
  if (page && (OLD_PAGES as readonly string[]).includes(page) && !OURS_AGAIN.includes(page))
    return NextResponse.json({ error: "Saved. Game Your Show has been updated since you opened this. Reload the page to carry on." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
