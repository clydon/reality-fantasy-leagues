/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: in and out by the front page, as a person does it (docs/RELEASE-4.3.md): / signed out is the front page; Sign in there, a wrong password first,
// then Home; / goes to Home while signed in; your picture, Sign out, and it's the front page again, the phone's back included; and a sign-in that has run out
// is Sign in on a phone that's used the app and the front page on one that hasn't. Best on the release as the live server runs it (docs/DEPLOY.md, "A release tried here"):
//
//   BASE=http://127.0.0.1:3142 node scripts/dev-test/check-front-signin.js [--who=zt_nd_alex] [--shots=<dir>]
//
// Needs that person (password zt-pass-12345) in the app's database: new-fixture.js up. Reads only. Exits 1 on a failure.
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WHO = arg("who", "zt_nd_alex");
const SHOTS = arg("shots", ".ui-atlas/front-signin");
let bad = 0;
const ok = (is, what, saw) => {
  if (!is) bad++;
  console.log(`${is ? "PASS" : "FAIL"}  ${what}${is ? "" : `  (${JSON.stringify(saw)})`}`);
};

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const { page: p, errors, close } = await open({ width: 390, height: 844 });
  const where = () => new URL(p.url()).pathname;
  const front = () => p.locator("[data-football]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const at = (re) => p.waitForURL((u) => re.test(u.pathname), { timeout: 60_000 }).then(() => true, () => false);
  await p.goto(`${BASE}/`, { waitUntil: "load" });
  ok(await front(), "/ signed out is the front page", where());
  await p.getByRole("link", { name: "Sign in" }).first().click();
  ok(await at(/^\/signin$/), "Sign in opens the sign-in page", where());
  const [name, pass] = [p.locator("[data-signin] input").nth(0), p.locator("[data-signin] input[type=password]")];
  await name.fill(WHO);
  await pass.fill("not-the-password");
  await pass.press("Enter");
  await p.locator("#signin-error").waitFor({ timeout: 20_000 });
  ok(where() === "/signin", "a wrong password says so and stays", where());
  await pass.fill("zt-pass-12345");
  await pass.press("Enter");
  ok(await at(/^\/home$/), "the right one goes to Home", where());
  await p.locator("[data-you-door]").first().waitFor({ timeout: 60_000 });
  await p.screenshot({ path: path.join(SHOTS, "1-home.png") });
  await p.goto(`${BASE}/`, { waitUntil: "load" });
  ok(await at(/^\/home$/), "/ goes to Home while signed in", where());
  await p.locator("[data-you-door]").first().click();
  ok(await at(/^\/settings$/), "the picture opens your page", where());
  await p.locator('[data-row="sign-out"]').first().click();
  await p.getByRole("button", { name: "Sign out" }).last().click();
  ok((await at(/^\/(welcome)?$/)) && (await front()), "Sign out, asked once, is the front page", where());
  await p.screenshot({ path: path.join(SHOTS, "2-out.png") });
  ok(!(await p.context().cookies()).some((c) => /session_token/.test(c.name) && c.value), "nothing of the sign-in is left on the phone");
  await p.goBack({ waitUntil: "load" }).catch(() => {});
  await p.waitForTimeout(3000);
  ok(!(await p.locator("[data-you-door]").count()), "the phone's back shows nothing of yours", where());
  await p.goto(`${BASE}/`, { waitUntil: "load" });
  ok(await front(), "/ is the front page again", where());
  // A sign-in that has run out: a phone that's used the app goes on to Sign in, as it always has; one that hasn't gets the front page.
  const runOut = { name: "better-auth.session_token", value: "run-out.nothing", url: BASE };
  await p.context().addCookies([runOut]);
  await p.goto(`${BASE}/`, { waitUntil: "load" });
  ok(await at(/^\/signin$/), "a sign-in that's run out, on a phone that's used the app: Sign in", where());
  const other = await open({ width: 390, height: 844 });
  await other.page.context().addCookies([runOut]);
  await other.page.goto(`${BASE}/`, { waitUntil: "load" });
  ok(await other.page.locator("[data-football]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false), "on any other phone: the front page", other.page.url());
  await other.close();
  const real = errors.filter((e) => !/40[01]|404/.test(e));
  ok(!real.length, "no errors", real.slice(0, 3));
  await close();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
