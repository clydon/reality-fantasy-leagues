import { after, NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { pool, HttpError } from "@/lib/server/db";
import { askBot, botFor } from "@/lib/server/ask-bot";
import { lookAtDoor } from "@/lib/server/bot-door";
import { LATELY_MS, RUNS_WAIT, savingTill, spentTill } from "@/lib/server/bot-month";
import { recordAiUse } from "@/lib/server/ai-usage";
import { botSend } from "@/lib/server/bot-results";
import { requireCron } from "@/lib/server/cron";
import { listingsFor } from "@/lib/server/listings";
import { airHoursNextAt, runDueAirHour } from "@/lib/server/air-hour-ask";
import { listingsDue, refreshListings } from "@/lib/server/tv-listings";
import { advanceAllAuto } from "@/lib/server/keep-up";
import { followPrices } from "@/lib/server/follow-prices";
import { followCorrections } from "@/lib/server/season-decisions";
import { notifyResearched } from "@/lib/server/push-events";
import { fillsNextAt, runDueFill, tellAllReady } from "@/lib/server/season-fill";
import { runNext, planRuns } from "@db/bot-research.js";
import { catchUpsNextAt, runDueCatchUp } from "@/lib/server/catch-up";
import { fixesNextAt, runDueFix } from "@/lib/server/result-fixes";
import { askedBeforeRecaps, recapsNextAt, runDueRecaps } from "@/lib/server/episode-recaps";
import { blindThrough } from "@/lib/server/blind";
import { mailNewAccounts } from "@/lib/server/new-accounts";
import { heldNow } from "@/lib/server/newcomers";
import { fillAllDaily } from "@/lib/server/came-in";
import { funCountsNextAt, runDueFunCounts } from "@/lib/server/fun-counts";
import { goesByNextAt, runDueGoesBy } from "@/lib/server/goes-by";
import { lookUpsPlan, runDueLookUp } from "@/lib/server/watched-results";
import { ownLooksNextAt, runDueOwnLook } from "@/lib/server/own-looks";
import { madeAhead } from "@/lib/server/cards-warm-start";
import { warmWalls } from "@/lib/server/what-ifs";

// The bot research clock (db/bot-research.js): the ask-AI bot's VM calls this, and each call runs at most
// one due run. Vercel's own cron can't run minutes after an episode airs on this plan, and the VM is up
// anyway. Every answer carries `next`, when the next run comes due (null: none left), and the VM's tick
// (llm-browser-api's deploy/tick.py) only calls again then, plus a check-in every few hours: a call every
// couple of minutes kept the database awake around the clock (docs/HOSTING.md).
//
//   POST            run the earliest due run, if any; { job, ..., next }
//   GET ?dry=1      what's due (`lookUps`: the clock's own) and `next`, run nothing
//
// Each answer is a source like anyone's (step 6c, src/lib/server/bot-results.ts): what's trusted reaches every league on
// the season on its own, and who went home that can't be trusted yet waits in Backstage and is asked again.
//
// The daily listings job rides on these calls (step 11 part 2, src/lib/server/tv-listings.ts): a call that ran no bot job,
// when today's listings are still to read, reads them after its answer is sent (after()), so it wakes nothing the call
// hadn't woken already and never holds up a bot run. `listings` in the answer says it did.
//
// So do shows set to move along by themselves (keep-up.ts advanceAllAuto): every call moves their marks forward, after its answer.
//
// Results someone asked for (research-asks.ts, slot 'asked') are planned with the rest; a run that ends its ask (it worked, or
// was its last try) tells whoever asked (push-events.ts notifyResearched), after the answer.
//
// So is Getting it ready (season-fill.ts, docs/PLAN-getting-it-ready.md): a call that ran no research runs the earliest season
// job that's due (`fill`: its season), and `next` counts when the next one comes due.
//
// So is the catch-up (catch-up.ts, docs/PLAN-cast-properties.md 6c): a call that ran no research and no Getting it ready job runs
// the earliest due catch-up step (`catchup`: its season), and `next` counts it.
//
// Then the write-ups (episode-recaps.ts runDueRecaps; the user, 2026-11-23: every show, sports too): a call that ran none of
// those asks for the earliest season someone follows or plays whose newest aired episodes lack a write-up and headline
// (`recaps`: its season and how many it filled), two hours after an episode ends; `next` counts it.
//
// Then an episode's results nobody asked for, on a show somebody watches or plays (watched-results.ts runDueLookUp, 2026-12-22): one full
// research a call, the first that's due by where people are. It's answered as a research run is (`job`, slot 'watched'), so a queue of
// them goes back to back; `next` counts the next one.
//
// Before all of those but the research, a fix someone sent from an Episodes tab that our bot couldn't check when it was sent
// (result-fixes.ts runDueFix; `fix`: its id): a person is waiting on it. `next` counts it.
// Last, what a season's people go by (goes-by.ts runDueGoesBy, migration 0494): a call that asked nothing else looks it up for the
// season that's due, twice in a season's life (`names`: the season, which of the two, and how many it filled); `next` counts it.
// And after that, a couch's own moments no research run brings (own-looks.ts runDueOwnLook; `own`: its season, episode and line); `next`
// counts it.
// Then what time a season's next episode comes out, where its listing gives a day and no hour (air-hour-ask.ts runDueAirHour, migration
// 0538; `hour`: its season and how many episodes have it for that): once a season, unless its days move. `next` counts it.
// Last of all, what's fun to count on a story (fun-counts.ts runDueFunCounts, migration 0537;
// `fun`: its season and what it's to count): once in a season's life. `next` counts it.
//
// And once a day, who comes into a season partway (came-in.ts fillAllDaily), after its answer: results that come in say so of their own season as they do.
//
// A show only new accounts are on waits its turn for tomorrow once they've had what new people may of our bot in a day (newcomers.ts heldNow): it's left out of
// what's due, and of `next`, by every one of these.
//
// And when its allowance is nearly gone (bot-month.ts savingTill), only what somebody's waiting for goes: `saving` in the answer says till when, and `next` is no later than that.
//
// Authorization: Bearer <CRON_SECRET>, the same value in Vercel and the VM's .env.
export const maxDuration = 300;

// A test's clock, so a dev check can ask "what would be due at 8:10pm Wednesday?". Never in production.
function nowFrom(req: Request): Date {
  const at = new URL(req.url).searchParams.get("now");
  if (!at || process.env.NODE_ENV === "production") return new Date();
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, "now must be an ISO time");
  return d;
}

const earliest = (...at: (Date | null)[]) => at.reduce((a, b) => (a && b ? (a < b ? a : b) : (a ?? b)), null);
/** When the bot next calls: now when something's due, never a time that's gone. */
const nextOf = (now: Date, ...at: (Date | null)[]) => {
  const next = earliest(...at);
  return next && next < now ? now : next;
};

/** What a call may ask: everything there is, or, with little of the allowance left, what somebody's waiting for (`since`: an episode or a show from after it). */
async function mayAskNow(now: Date, bot?: string) {
  const till = await savingTill(bot, now.getTime());
  return { till, since: till && new Date(now.getTime() - LATELY_MS), held: { ...(await heldNow()), ...(till ? { runs: RUNS_WAIT } : {}) } };
}
type May = Awaited<ReturnType<typeof mayAskNow>>;
/** When the bot next has something to be asked: `research` and `lookUp` as they're planned already. */
const nextAsk = async (now: Date, may: May, research: Date | null, lookUp: Date | null) =>
  nextOf(
    now,
    research,
    await fixesNextAt(),
    await fillsNextAt(may.since),
    await recapsNextAt(now, may.since),
    lookUp,
    await ownLooksNextAt(now),
    ...(may.till ? [may.till] : [await catchUpsNextAt(), await goesByNextAt(), await funCountsNextAt(), await airHoursNextAt(now)])
  );

export const GET = apiRoute(async (req) => {
  requireCron(req);
  const now = nowFrom(req);
  const may = await mayAskNow(now, botFor(req));
  const { due, next: research } = await planRuns(pool, { now, held: may.held });
  const lookUps = await lookUpsPlan(now, may.since);
  const next = await nextAsk(now, may, research, lookUps.next);
  return NextResponse.json({
    due: due.map((d) => ({ season: d.season.slug, seasonNumber: d.season.season_number, episode: d.episode, slot: d.slot, at: d.at })),
    // The clock's own (watched-results.ts), in the order it would ask: after everything in `due`.
    lookUps: lookUps.due.map((l) => ({ seasonId: l.seasonId, episode: l.episode })),
    next,
    saving: may.till,
  });
});

export const POST = apiRoute(async (req) => {
  requireCron(req);
  const t0 = Date.now();
  const bot = botFor(req);
  const base = listingsFor(req);
  // Whether it's signed in to ChatGPT still, and the admins told if it isn't: not waited for.
  if (!bot) void lookAtDoor();
  // Results a release put right: every game on those seasons counted again, before anything's asked.
  await followCorrections().catch((e) => console.error("[follow] corrections:", e));
  // And what moments are worth, where a release changed how that's worked out.
  await followPrices().catch((e) => console.error("[follow] prices:", e));
  const may = await mayAskNow(nowFrom(req), bot);
  const all = !may.till;
  // Nothing left at all: nothing's asked, so nothing's refused and counted as a try. What a call does besides asking goes on.
  const spent = await spentTill(bot, nowFrom(req).getTime());
  const out: Partial<Awaited<ReturnType<typeof runNext>>> & { job: Awaited<ReturnType<typeof runNext>>["job"]; next: Date | null } = spent ? { job: null, next: null } : await runNext(pool, { ask: (prompt, o) => askBot(prompt, { ...o, bot }), send: botSend, now: nowFrom(req), record: recordAiUse, blind: blindThrough, held: may.held });
  // Getting it ready's own asks are quiet: its one notification comes when everything's in (tellReady).
  if (out.job && out.asked?.userId && !out.asked.quiet) {
    notifyResearched({ userId: out.asked.userId, seasonId: out.job.seasonId, episode: out.job.episode, askedAt: new Date(out.asked.askedAt), ok: out.asked.ok, found: out.asked.found });
  }
  // A job whose last episode just came in (or gave up) is all in: whoever added it hears so, once.
  await tellAllReady().catch((e) => console.error("[season-fill] tell:", e));
  const fix = spent || out.job ? null : await runDueFix({ bot, budgetMs: 280_000 - (Date.now() - t0) });
  const fill = spent || out.job || fix ? null : await runDueFill({ base, bot, budgetMs: 280_000 - (Date.now() - t0), added: may.since });
  const catchup = !all || out.job || fix || fill ? null : await runDueCatchUp({ bot, budgetMs: 280_000 - (Date.now() - t0) });
  const recaps = spent || fix || askedBeforeRecaps({ job: out.job, fill, catchup }) ? null : await runDueRecaps({ bot, budgetMs: 280_000 - (Date.now() - t0), now: nowFrom(req), since: may.since });
  const lookUp = spent || fix || askedBeforeRecaps({ job: out.job, fill, catchup }) || recaps ? null : await runDueLookUp({ bot, budgetMs: 280_000 - (Date.now() - t0), now: nowFrom(req), since: may.since });
  const names = !all || fix || askedBeforeRecaps({ job: out.job, fill, catchup }) || recaps || lookUp ? null : await runDueGoesBy({ bot, budgetMs: 280_000 - (Date.now() - t0) });
  const own = spent || fix || askedBeforeRecaps({ job: out.job, fill, catchup }) || recaps || lookUp || names ? null : await runDueOwnLook({ bot, budgetMs: 280_000 - (Date.now() - t0) });
  // (Before what's fun to count: an episode's day comes round.)
  const hour = !all || fix || askedBeforeRecaps({ job: out.job, fill, catchup }) || recaps || lookUp || names || own ? null : await runDueAirHour({ bot, budgetMs: 280_000 - (Date.now() - t0), now: nowFrom(req) });
  const fun = !all || hour || fix || askedBeforeRecaps({ job: out.job, fill, catchup }) || recaps || lookUp || names || own ? null : await runDueFunCounts({ bot, budgetMs: 280_000 - (Date.now() - t0) });
  const now = nowFrom(req);
  // A look-up can bring a run with it (its answer split a result: the tie-break is an hour on), so what's scheduled is planned again after one.
  const research = lookUp ? (await planRuns(pool, { now, held: may.held })).next : out.next;
  const next = spent ?? (await nextAsk(now, may, research, (await lookUpsPlan(now, may.since)).next));
  const listings = !out.job && !lookUp && (await listingsDue());
  if (listings) after(() => refreshListings(base, { how: "clock" }).catch((e) => console.error("[listings] the daily run:", e)));
  // Shows set to move along by themselves (keep-up.ts): marks moved for everyone, so a couch sees each other where they are.
  after(() => advanceAllAuto().catch((e) => console.error("[keep-up] auto:", e)));
  after(() => fillAllDaily());
  // New accounts whose email to the admins was still to go when this server was last started over (new-accounts.ts).
  after(() => mailNewAccounts().catch((e) => console.error("[new-accounts]", e)));
  // The wall's replays for what's being watched here (what-ifs.ts), where they're made ahead: results in since, a mark moved on.
  if (madeAhead()) after(() => warmWalls().catch((e) => console.error("[what-ifs] making them ahead:", e)));
  return NextResponse.json({ ...out, ...lookUp, next, fix, fill, catchup, recaps, names, own, hour, fun, listings, saving: may.till });
});
