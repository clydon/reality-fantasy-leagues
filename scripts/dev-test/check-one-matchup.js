// Dev-only check of a game made on one matchup, on its own page and on the matchup's screen (docs/design-round/one-matchup-spec.md; BACKLOG 703), at
// phone size on redesign-map-world.js's week with one-matchup-world.js's extra games (world.json). The real routes and rows throughout:
//   buttons   Cowboys at Giants before kickoff: each half of the head is a button with its tap in words; a tap is yours at once (the bar, the
//             rule, your face), kept after a reload; the other half switches it; Take back empties it; the same on the matchup's screen
//   asks      a prop sheet's over and under: a tap saves with no Save button, kept after a reload; tapped again, taken back
//   furniture no kind's page says "Your season", "Game 1", "each of their games" or "Your sheet", draws a dashed box, or says the teams'
//             names more than twice above its rules
//   held      sam holds scores: Eagles at Jets (on) and Bills at Chiefs (final) say Started, no score, nothing right or wrong, no table; the
//             two read alike but for the time
//   doors     a row under On this game opens the Pick'em's own page (it once came straight back), and Back returns
//   fits      nothing wider than the phone, at 390, 320
//
//   BASE=http://localhost:<port> node scripts/dev-test/check-one-matchup.js [--world=.ui-atlas/redesign-map/world.json] [--only=buttons,held]
//
// It puts alex's picks back as it found them (Cowboys at Giants' pages alone are written to). Prints PASS/FAIL; exits 1 on a FAIL.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const LEAGUE = arg("league", "football/zt-scf");
const ONLY = arg("only", "").split(",").filter(Boolean);
const on = (part) => !ONLY.length || ONLY.includes(part);
let failed = 0;
const ok = (cond, what, more = "") => {
  if (!cond) failed++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${what}${!cond && more ? `: ${more}` : ""}`);
};
const page = (k) => `/show/${W.games[k].seasonId}/game/${W.games[k].leagueId}`;
const matchup = (e) => `/league/${LEAGUE}/game/${W.events[e]}`;

async function go(b, to, wait = "[data-one-moment], [data-matchup-moment]") {
  await b.page.goto(BASE + to, { waitUntil: "load" });
  await b.page.locator(wait).first().waitFor({ timeout: 60000 });
  await b.quiet();
}
const words = (p) => p.evaluate(() => (document.querySelector("[data-one-matchup], [data-matchup-screen]") ?? document.body).innerText);
const wide = (p) => p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest("[aria-hidden=true]") && getComputedStyle(e).position !== "fixed" && !e.closest("[data-matchup-hero],[data-matchup-head]"); }).slice(0, 3).map((e) => `${e.tagName}.${String(e.className).slice(0, 60)}`));

(async () => {
  const sign = (who, o = {}) => open({ user: W.people[who], pass: W.password, headers: W.headers, width: 390, height: 844, ...o });
  const a = await sign("alex");
  try {
    if (on("buttons")) {
      for (const [where, to] of [["Pick'em's page", page("pickemCG")], ["the matchup's screen", matchup("CG")]]) {
        await go(a, to);
        const bars = () => a.page.locator("[data-matchup-bar]").evaluateAll((x) => x.map((e) => `${e.getAttribute("data-matchup-bar")}:${e.textContent}`));
        const back = a.page.locator("[data-matchup-takeback]");
        const saved = async () => {
          await a.page.locator("[data-matchup-where=saved]").waitFor({ timeout: 30000 });
          await a.quiet();
        };
        if (await back.count()) {
          await back.click();
          await a.page.locator("[data-matchup-payoff]").waitFor({ timeout: 30000 });
          await a.quiet();
        }
        ok((await bars()).join() === "pick:Pick Cowboys,pick:Pick Giants", `${where}: each team is a button, its tap in words`, (await bars()).join());
        const [away, home] = [a.page.locator("[data-matchup-pick]").nth(0), a.page.locator("[data-matchup-pick]").nth(1)];
        ok((await home.boundingBox()).height >= 200, `${where}: the whole half takes the tap`);
        await home.click();
        ok((await bars())[1] === "yours:Your pick", `${where}: a tap is yours at once`, (await bars()).join());
        await saved();
        await go(a, to);
        ok((await bars()).join() === "switch:Switch to Cowboys,yours:Your pick", `${where}: kept after a reload`, (await bars()).join());
        ok((await a.page.locator("[data-matchup-faces]").nth(1).innerText()).includes("You"), `${where}: your face is on its side`);
        await away.click();
        await saved();
        ok((await bars()).join() === "yours:Your pick,switch:Switch to Giants", `${where}: the other half switches it`, (await bars()).join());
        await a.page.locator("[data-matchup-takeback]").click();
        await a.page.locator("[data-matchup-payoff]").waitFor({ timeout: 30000 });
        await a.quiet();
        ok((await bars()).every((x) => x.startsWith("pick:")), `${where}: Take back empties it`, (await bars()).join());
      }
    }
    if (on("asks")) {
      await go(a, page("propsCG"));
      ok((await a.page.locator("[data-one-ask]").count()) === 2 && !/Who wins\?/.test((await words(a.page)).split(/How it plays/i)[0]), "a prop sheet: who wins is the head, not asked again");
      ok((await a.page.locator("[data-sheet-save]").count()) === 0, "a prop sheet: no Save button");
      const over = a.page.locator('[data-one-answer="over"]');
      if ((await over.getAttribute("aria-pressed")) === "true") {
        await over.click();
        await a.quiet();
      }
      await over.click();
      ok((await over.getAttribute("aria-pressed")) === "true", "over: yours at once");
      await a.quiet();
      await go(a, page("propsCG"));
      ok((await over.getAttribute("aria-pressed")) === "true", "over: saved on the tap");
      await over.click();
      await a.quiet();
      await go(a, page("propsCG"));
      ok((await over.getAttribute("aria-pressed")) === "false", "over: tapped again, taken back");
    }
    if (on("furniture") || on("fits")) {
      for (const width of [390, 320]) {
        await a.page.setViewportSize({ width, height: width === 320 ? 667 : 844 });
        for (const k of Object.keys(W.games).filter((x) => /^(pickem|ou|margin|parlay|squares|few|night|props|bank)(CG|EJ|BK)$/.test(x))) {
          await go(a, page(k));
          const w = await words(a.page);
          const top = w.split(/How it plays/i)[0];
          ok(!/Your season|Game 1\b|each of their games|Your sheet|Game by game/i.test(w), `${k} at ${width}: no season's furniture`, w.match(/.*(Your season|Game 1\b|each of their games|Your sheet|Game by game).*/i)?.[0]);
          const names = await a.page.locator("[data-one-matchup]").evaluate((e) => [...e.querySelectorAll("*")].filter((x) => getComputedStyle(x).borderStyle.includes("dashed") && x.getBoundingClientRect().width > 0 && !x.closest("[data-again]")).length);
          ok(names === 0, `${k} at ${width}: no dashed box`);
          const [t] = await a.page.locator("[data-matchup-head], [data-matchup-hero]").first().evaluate((e) => [e.getAttribute("aria-label").split(" at ")[0]]);
          const said = (top.match(new RegExp(t, "gi")) ?? []).length;
          ok(said <= (/squares|night/.test(k) ? 9 : 3), `${k} at ${width}: ${t} said ${said} times above the rules`);
          const over = await wide(a.page);
          ok(!over.length, `${k} at ${width}: nothing wider than the phone`, over.join(" | "));
        }
      }
      await a.page.setViewportSize({ width: 390, height: 844 });
    }
    if (on("doors")) {
      await go(a, matchup("CG"));
      await a.page.locator(`[data-matchup-game="${W.games.pickemCG.leagueId}"]`).click();
      await a.page.locator("[data-one-moment]").waitFor({ timeout: 30000 });
      await a.page.waitForTimeout(1500);
      ok(a.page.url().endsWith(page("pickemCG")), "On this game's row opens the Pick'em's own page, and stays there", a.page.url());
      await a.page.goBack();
      await a.page.locator("[data-matchup-moment]").waitFor({ timeout: 30000 });
      ok(a.page.url().includes(matchup("CG")), "Back returns to the matchup");
    }
  } finally {
    await a.close();
  }
  if (on("held")) {
    const s = await sign("sam");
    try {
      for (const kind of ["pickem", "ou", "margin", "parlay", "bank", "few", "props"].filter((k) => W.games[`${k}EJ`] && W.games[`${k}BK`])) {
        const seen = {};
        for (const [e, at] of [["EJ", "on"], ["BK", "final"]]) {
          await go(s, page(`${kind}${e}`));
          const w = await words(s.page);
          // (The players people named are each game's own, their bets too; and Sam's in one of the two prop sheets, whose head asks who wins.)
          seen[e] = await s.page.evaluate(() => {
            const c = document.querySelector("[data-one-matchup]").cloneNode(true);
            for (const x of c.querySelectorAll("[data-one-people], [data-one-everyone], [data-one-bets]")) x.remove();
            document.body.append(c);
            const t = c.innerText;
            c.remove();
            return t;
          });
          ok((await s.page.locator("[data-one-held]").count()) === 1 && /Started/i.test(w), `${kind}, ${at}, held: it says Started`);
          ok((await s.page.locator("[data-matchup-score], [data-one-now], [data-one-result], [data-one-outcome], [data-week-ended], [data-matchup-result], [data-matchup-called], [data-matchup-standing], [data-week-reveal], [data-one-facts], [data-one-if-now]").count()) === 0 && !/\bFinal\b|won\b(?! by \d)|so far|\blive\b/i.test(w.split(/How it plays/i)[0]), `${kind}, ${at}, held: no score, nothing right or wrong`, w.slice(0, 300).replace(/\n/g, " · "));
        }
        const shape = (w) => w.split(/How it plays/i)[0].split("\n").map((x) => x.trim()).filter((x) => /[a-z]/i.test(x) && !/Eagles|Jets|Bills|Chiefs|AM|PM|Today|You|Sam|Alex|Riley|Jordan|Over|Under|and |^Who wins\?$/i.test(x)).join("|");
        ok(shape(seen.EJ) === shape(seen.BK), `${kind}, held: on and final read alike`, `${shape(seen.EJ)} / ${shape(seen.BK)}`);
      }
    } finally {
      await s.close();
    }
  }
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
