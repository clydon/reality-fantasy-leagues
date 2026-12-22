// Dev-only check of picking a captain where the lineup is (lane 7 part 17; new/show/league-page.tsx CaptainAsk): alex's captain in Tribe Lineup
// went home, so Home, Tonight's strip and the game's page ask for another. One tap on a starter names them; the ask goes, their face wears the
// ×2, and Undo brings the ask back; picked again, Home asks no more and the sheet's captain row has them chosen.
//
// Needs the world and the app at BASE:
//   node scripts/dev-test/game-types-world.js up --state=mid --real --pairwise --pools --captainless
//   BASE=http://localhost:3027 node scripts/dev-test/check-captain.js [--out=.ui-atlas/stories/game-types/check-captain]
// zt people only; frames are private, never committed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, api, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "game-types", "world.json"), "utf8"));
const OUT = arg("out", path.join(".ui-atlas", "stories", "game-types", "check-captain"));
const LOGIN = { user: "zt_nd_alex", pass: "zt-pass-12345" };

let failed = 0;
const ok = (yes, say) => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${say}`);
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const id = W.leagues?.W20;
  if (!id) throw new Error("no Tribe Lineup: bring the world up with --pairwise --captainless");
  const a = await api(LOGIN);
  const asks = async () => ((await a.call("GET", "/api/me/home")).body.moves ?? []).filter((m) => m.leagueId === id && m.captain);
  ok((await asks()).length === 1, "Home's moves ask for a captain, once");
  const b = await open({ ...LOGIN, width: 390, height: 844 });
  const p = b.page;
  const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
  await p.goto(`${BASE}/show/${W.seasonId}/game/${id}`, { waitUntil: "load" });
  const ask = p.locator("[data-pick-captain]");
  await ask.waitFor({ timeout: 30000 });
  const first = p.locator("[data-captain-pick]").first();
  const who = await first.getAttribute("data-captain-pick");
  const name = (await first.locator("b").innerText()).trim();
  await shot("1-ask");
  await first.click();
  await ask.waitFor({ state: "detached", timeout: 20000 }).catch(() => {});
  ok((await ask.count()) === 0, `one tap names ${name}, and the ask goes`);
  ok((await p.locator(`[data-lineup-row="${who}"] [data-capt]`).count()) === 1, "their face wears the ×2");
  await shot("2-picked");
  // A person's second: the toast's Undo ignores a tap in its first moment (toast.tsx UNDO_GUARD_MS).
  await p.waitForTimeout(900);
  await p.getByRole("button", { name: "Undo" }).first().click();
  await ask.waitFor({ timeout: 20000 }).catch(() => {});
  ok((await ask.count()) === 1, "Undo brings the ask back");
  await p.locator(`[data-captain-pick="${who}"]`).click();
  await ask.waitFor({ state: "detached", timeout: 20000 }).catch(() => {});
  ok((await asks()).length === 0, "picked, Home asks no more");
  await p.locator("[data-edit-lineup]").first().click();
  const chosen = p.locator(`[data-captain="${who}"]`);
  await chosen.waitFor({ timeout: 20000 });
  ok((await chosen.getAttribute("aria-checked")) === "true", "the lineup sheet has them as captain");
  await chosen.scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  await shot("3-sheet");
  await b.close();
  console.log(failed ? `${failed} failed` : "all ok");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
