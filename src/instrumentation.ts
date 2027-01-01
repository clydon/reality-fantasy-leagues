// As the server starts: migration 0480's versions set as CARDS_VERSIONS says (card-switch.ts, the way back of docs/PLAN-settle-once.md
// step 3). Not awaited, so a database still waking never holds the server up: until the switch lands no card is served unless the
// database already says the versions are on, and turning them on lets every kept card and mark go in the same transaction. Never during
// a build (a build reaches no database), nor on the edge runtime. Then the cards a release made stale are made again in the background,
// one at a time between looks, before anyone asks for them, on production alone unless CARDS_WARM=on (cards-warm-start.ts, cards-warm.ts;
// CARDS_WARM=off turns it off).
//
// A release makes most of them before it's live at all (lib/server/ahead.ts): started beside the live one, it does that and ends; started as the live one,
// it takes them in here first, awaited (Next answers nobody till this returns), four seconds at the most.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || !process.env.AUTH_DATABASE_URL) return;
  const { AHEAD } = await import("./lib/server/ahead");
  const { makeAhead, takeAhead } = await import("./lib/server/cards-ahead");
  // Not awaited: its first looks are asked of this server's own door.
  if (AHEAD) return void makeAhead();
  await takeAhead(process.env.CARDS_ENGINE || "unbuilt");
  // What Reddit makes of a play, for a public lobby with somebody in it (lobby-reddit.ts): nothing at all without the rooms' key.
  if (process.env.LOBBIES_KEY) (await import("./lib/server/lobby-reddit")).lobbyReddit();
  // Who's won, while an award show's on (award-night.ts): one read of its own page a minute, and nothing at all till the next one starts. The live site's alone.
  if (process.env.NODE_ENV === "production" && process.env.AWARD_NIGHTS !== "off") (await import("./lib/server/award-night")).awardNights();
  const { switchVersions } = await import("./lib/server/card-switch");
  void switchVersions()
    .then(async () => (await import("./lib/server/cards-warm-start")).warmWhenQuiet())
    .catch((e) => console.error("[cards] warming after the start:", e));
}
