// As the server starts: migration 0480's versions set as CARDS_VERSIONS says (card-switch.ts, the way back of docs/PLAN-settle-once.md
// step 3). Not awaited, so a database still waking never holds the server up: until the switch lands no card is served unless the
// database already says the versions are on, and turning them on lets every kept card and mark go in the same transaction. Never during
// a build (a build reaches no database), nor on the edge runtime. Then the cards a release made stale are made again in the background,
// one at a time between looks, before anyone asks for them, on production alone unless CARDS_WARM=on (cards-warm-start.ts, cards-warm.ts;
// CARDS_WARM=off turns it off).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || !process.env.AUTH_DATABASE_URL) return;
  const { switchVersions } = await import("./lib/server/card-switch");
  void switchVersions()
    .then(async () => (await import("./lib/server/cards-warm-start")).warmWhenQuiet())
    .catch((e) => console.error("[cards] warming after the start:", e));
}
