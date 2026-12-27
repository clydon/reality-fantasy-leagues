// Dev-only: signing in and out by the app's real auth routes, on one server or two side by side (made for Better Auth's `joins`,
// docs/PLAN-speed.md step 3: a session and its person read in one trip on every request). On zt- accounts of its own, taken out at the end.
//
//   node scripts/dev-test/check-auth.js --ports=3135,3134 --db=<db>          (each a server on that local database; the first is the old one)
//
//   a sign-up by username, and by email (nothing until it's verified); a sign-in by username, by email, a wrong password; who the session
//   says you are, whole (the admin plugin's and our own fields too); two phones, one signed out, then every other phone signed out; a password
//   reset by its emailed token, the old password refused after; a site admin acting as someone, and back; a session run out, one due its
//   daily renewal; an account stopped; reads signed out and with a made-up cookie. With two ports every step says the same on both.
// Exit 1 on a failure. Local databases only.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
if (arg("db", "")) url.pathname = `/${arg("db", "")}`;
const PORTS = arg("ports", "3034").split(",");
let failed = 0;

/** A phone: a server and its own cookies. */
function phone(port) {
  const jar = new Map();
  const base = `http://localhost:${port}`;
  const ask = async (method, path, body) => {
    const res = await once(method, path, body);
    // A production build refuses a run of sign-ins from one address for ten seconds (Better Auth's own limit).
    if (res.status !== 429) return res;
    await new Promise((r) => setTimeout(r, 11_000));
    return ask(method, path, body);
  };
  const once = async (method, path, body) => {
    const res = await fetch(`${base}${path}`, {
      method,
      redirect: "manual",
      headers: { origin: base, ...(body ? { "content-type": "application/json" } : {}), ...(jar.size ? { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie()) {
      const [, k, v] = /^([^=]+)=([^;]*)/.exec(c);
      if (!v || /max-age=0/i.test(c)) jar.delete(k);
      else jar.set(k, v);
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // not JSON
    }
    return { status: res.status, body: json };
  };
  return { get: (p) => ask("GET", p), post: (p, b) => ask("POST", p, b ?? {}), del: (p) => ask("DELETE", p), jar };
}

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const clear = () => c.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_auth%' OR email LIKE 'zt-auth%'`);
  await clear();
  const told = [];
  try {
    for (const port of PORTS) {
      console.log(`:${port}`);
      const said = [];
      told.push(said);
      const step = (words, ok, detail) => {
        said.push(`${words}: ${JSON.stringify(detail ?? null)}`);
        if (!ok) failed++;
        console.log(`  ${ok ? "ok  " : "FAIL"} ${words}${ok ? "" : ` ${JSON.stringify(detail)}`}`);
      };
      const user = async (name) => (await c.query(`SELECT * FROM "user" WHERE username = $1`, [name])).rows[0];
      const who = (r) => r.body?.user?.username ?? r.body?.username ?? null;
      const one = phone(port);
      const up = await one.post("/api/auth/sign-up/email", { name: "zt_auth", username: "zt_auth", email: "zt_auth.x1@no-email.invalid", password: "zt-pass-12345" });
      step("a sign-up by username", up.status === 200 && !!(await user("zt_auth")), up.status);
      await c.query(`UPDATE "user" SET approved = true WHERE username = 'zt_auth'`);
      const mail = phone(port);
      const up2 = await mail.post("/api/auth/sign-up/email", { name: "zt_auth_mail", username: "zt_auth_mail", email: "zt-auth@example.invalid", password: "zt-pass-12345" });
      step("a sign-up by email is in at once, its address still to confirm", up2.status === 200 && (await mail.get("/api/auth/get-session")).body?.user?.emailVerified === false, up2.status);
      const early = await phone(port).post("/api/auth/sign-in/email", { email: "zt-auth@example.invalid", password: "zt-pass-12345" });
      step("and signs in again before its letter's opened", early.status === 200, early.status);
      await c.query(`UPDATE "user" SET "emailVerified" = true, approved = true WHERE username = 'zt_auth_mail'`);
      const wrong = await phone(port).post("/api/auth/sign-in/username", { username: "zt_auth", password: "nope-nope-nope" });
      step("a wrong password", wrong.status === 401, wrong.status);

      const two = phone(port);
      const three = phone(port);
      for (const p of [one, two, three]) step("a sign-in by username", (await p.post("/api/auth/sign-in/username", { username: "ZT_auth", password: "zt-pass-12345" })).status === 200);
      const s = await one.get("/api/auth/get-session");
      const { rows: [row] } = await c.query(`SELECT u.* FROM "user" u WHERE username = 'zt_auth'`);
      const same = s.body?.user && s.body.user.id === row.id && s.body.user.approved === true && s.body.user.username === "zt_auth" && s.body.user.role === row.role && s.body.user.email === row.email;
      step("who it says you are", !!same, { user: Object.keys(s.body?.user ?? {}).sort(), session: Object.keys(s.body?.session ?? {}).sort(), role: s.body?.user?.role ?? null, banned: s.body?.user?.banned ?? null, verified: s.body?.user?.emailVerified });
      const home = await one.get("/api/me/home");
      step("a read signed in", home.status === 200 && home.body.user.id === row.id, home.status);

      await two.post("/api/auth/sign-out");
      step("one phone signed out, the others in", (await two.get("/api/me/home")).status === 401 && (await one.get("/api/me/home")).status === 200 && (await three.get("/api/me/home")).status === 200);
      const phones = await one.post("/api/me/phones", { signOutOthers: true });
      step("every other phone signed out", phones.status === 200 && (await three.get("/api/me/home")).status === 401 && (await three.get("/api/auth/get-session")).body === null && (await one.get("/api/me/home")).status === 200, phones.status);

      const ask = await phone(port).post("/api/auth/request-password-reset", { email: "zt-auth@example.invalid", redirectTo: "/reset-password" });
      const { rows: [v] } = await c.query(`SELECT identifier FROM verification WHERE identifier LIKE 'reset-password:%' AND value = (SELECT id FROM "user" WHERE username = 'zt_auth_mail') ORDER BY "createdAt" DESC LIMIT 1`);
      const token = v?.identifier.split(":")[1];
      const reset = await phone(port).post("/api/auth/reset-password", { newPassword: "zt-pass-67890", token });
      const old = await phone(port).post("/api/auth/sign-in/email", { email: "zt-auth@example.invalid", password: "zt-pass-12345" });
      const fresh = await mail.post("/api/auth/sign-in/email", { email: "zt-auth@example.invalid", password: "zt-pass-67890" });
      const again = await phone(port).post("/api/auth/reset-password", { newPassword: "zt-pass-00000", token });
      step("a password reset: the new one in, the old one and the token refused", ask.status === 200 && reset.status === 200 && old.status === 401 && fresh.status === 200 && again.status === 400, [ask.status, reset.status, old.status, fresh.status, again.status]);

      await c.query(`UPDATE "user" SET role = 'admin' WHERE username = 'zt_auth_mail'`);
      const act = await mail.post(`/api/desk/people/${row.id}/act`);
      const as = await mail.get("/api/auth/get-session");
      const me = await mail.get("/api/me");
      const desk = await mail.get("/api/desk/people");
      step("an admin acting as someone", act.status === 200 && who(as) === "zt_auth" && !!as.body.session.impersonatedBy && me.status === 200 && desk.status === 403, [act.status, who(as), me.status, desk.status]);
      const back = await mail.del("/api/desk/acting");
      const home2 = await mail.get("/api/auth/get-session");
      step("and back as themselves", back.status === 200 && who(home2) === "zt_auth_mail" && home2.body.user.role === "admin" && !home2.body.session.impersonatedBy, [back.status, who(home2)]);
      const other = await one.post(`/api/desk/people/${row.id}/act`);
      step("someone who isn't an admin can't", other.status === 403, other.status);

      await c.query(`UPDATE session SET "updatedAt" = now() - interval '3 days', "expiresAt" = now() + interval '57 days' WHERE "userId" = $1`, [row.id]);
      await one.get("/api/auth/get-session");
      const { rows: [renewed] } = await c.query(`SELECT "expiresAt" > now() + interval '59 days' AS on FROM session WHERE "userId" = $1`, [row.id]);
      step("a session renewed as it's used", renewed?.on === true, renewed?.on);
      await c.query(`UPDATE session SET "expiresAt" = now() - interval '1 minute' WHERE "userId" = $1`, [row.id]);
      step("a session run out", (await one.get("/api/me/home")).status === 401 && (await one.get("/api/auth/get-session")).body === null);

      await one.post("/api/auth/sign-in/username", { username: "zt_auth", password: "zt-pass-12345" });
      await c.query(`UPDATE "user" SET banned = true, "banReason" = 'zt' WHERE id = $1`, [row.id]);
      const stopped = await phone(port).post("/api/auth/sign-in/username", { username: "zt_auth", password: "zt-pass-12345" });
      step("an account stopped can't sign in", stopped.status === 403 && /can't sign in/.test(stopped.body?.message ?? ""), [stopped.status, stopped.body?.message]);
      await c.query(`UPDATE "user" SET banned = false WHERE id = $1`, [row.id]);

      const none = phone(port);
      none.jar.set("better-auth.session_token", "made.up");
      step("reads signed out, and with a made-up cookie", (await phone(port).get("/api/me/home")).status === 401 && (await none.get("/api/me/home")).status === 401 && (await phone(port).get("/api/auth/get-session")).body === null);
      await c.query(`DELETE FROM "user" WHERE id = $1`, [row.id]);
      step("an account that's gone", (await one.get("/api/me/home")).status === 401);
      await clear();
    }
    if (told.length === 2) {
      const differ = told[0].filter((x, i) => x !== told[1][i]);
      if (differ.length) failed++;
      console.log(differ.length ? `The two servers say different things:\n  ${differ.join("\n  ")}` : `the same on both, all ${told[0].length} steps`);
    }
  } finally {
    await clear();
    await c.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
