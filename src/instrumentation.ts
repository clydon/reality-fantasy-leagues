// As the server starts: migration 0480's versions set as CARDS_VERSIONS says (card-switch.ts, the way back of docs/PLAN-settle-once.md
// step 3). Not awaited, so a database still waking never holds the server up: until the switch lands no card is served unless the
// database already says the versions are on, and turning them on lets every kept card and mark go in the same transaction. Never during
// a build (a build reaches no database), nor on the edge runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" || !process.env.AUTH_DATABASE_URL) return;
  const { switchVersions } = await import("./lib/server/card-switch");
  void switchVersions();
}
