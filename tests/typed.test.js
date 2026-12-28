// What anybody types, wherever they type it (src/lib/server/typed.ts): the one look every write gets on its way in, and OpenAI's (rooms/src/meaning.ts). The
// filter's own words are rooms-filter.test.js's. The slurs here are encoded, since the repo's public: Buffer.from(<one>, "base64").toString().
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const { pool } = jiti("../src/lib/server/pool.ts");
const { readTyped, entriesIn, nameWontDo, forgetCast, WONT_GO, NAME_WONT } = jiti("../src/lib/server/typed.ts");
const { meaningOf, meant, forget } = jiti("../rooms/src/meaning.ts");

const read = (x) => Buffer.from(x, "base64").toString();
const [SLUR, DRESSED, HATE, SURNAME] = ["ZmFnZ290", "ZiQkZmFnZygwKXQ=", "Z2FzIHRoZSBqZXdz", "RHlrZQ=="].map(read);
const real = { fetch: globalThis.fetch, query: pool.query, key: process.env.OPENAI_KEY };
test.beforeEach(() => {
  forget();
  forgetCast();
  delete process.env.OPENAI_KEY;
  pool.query = async () => ({ rows: [{ name: `Kelz ${SURNAME}` }, { name: "Parvati Shallow" }] });
  globalThis.fetch = async (u) => assert.fail(`asked ${u}`);
});
test.after(() => {
  globalThis.fetch = real.fetch;
  pool.query = real.query;
  if (real.key === undefined) delete process.env.OPENAI_KEY;
  else process.env.OPENAI_KEY = real.key;
  return pool.end?.();
});
const write = (at, body, more = {}) => new Request(`http://app.test${at}`, { method: "POST", headers: { "content-type": "application/json", ...more }, body: typeof body === "string" ? body : JSON.stringify(body) });
const said = (at, body) => readTyped(write(at, body)).then(() => null, (e) => e.message);
/** OpenAI, as the test has it: what's hate, and what it was asked. */
function openai(isHate, { status = 200, after = 0, score = 0.95 } = {}) {
  const asked = [];
  process.env.OPENAI_KEY = "sk-test";
  globalThis.fetch = async (u, o) => {
    assert.equal(u, "https://api.openai.com/v1/moderations");
    const { input } = JSON.parse(o.body);
    asked.push(input);
    if (after) await new Promise((y, n) => (setTimeout(y, after), o.signal?.addEventListener("abort", () => n(new Error("too slow")))));
    return new Response(JSON.stringify({ results: input.map((x) => ({ categories: { hate: isHate(x), harassment: true, violence: true }, category_scores: { hate: isHate(x) ? score : 0.01 } })) }), { status });
  };
  return asked;
}

test("a slur's stopped wherever it is in a write, and whoever typed it is told", async () => {
  for (const [at, body] of [
    ["/api/couches/c1/chat", { text: `you ${SLUR}` }],
    ["/api/seasons/s1/chat", { text: HATE }],
    ["/api/leagues/l1/twist", { twist: { rules: [{ words: `whoever's the ${SLUR}` }] } }],
    ["/api/seasons/s1/polls", { question: "Who goes?", options: ["Kim", SLUR] }],
    ["/api/seasons/s1/start", { spec: { questions: [{ ask: SLUR }] } }],
    ["/api/something/new", { nobodysThoughtOf: { this: [[SLUR]] } }],
    ["/api/seasons/s1/watch/3/calls", { labels: { [`the ${SLUR} hat`]: 2 } }],
  ])
    assert.equal(await said(at, body), WONT_GO, at);
  assert.equal(await said("/api/couches", { name: SLUR }), NAME_WONT);
  assert.equal(await said("/api/seasons/s1/start", { teamName: [...SLUR].join(" ") }), NAME_WONT);
  await assert.rejects(readTyped(write("/api/couches", { name: SLUR })), { status: 400 });
});
test("swearing goes, and so does everything else anybody types", async () => {
  for (const x of ["what the fuck was that vote", "holy shit", "he's a dick", "The Shit Show", "Ky’s out, isn't he?", "🔥🔥🔥", "go 🇺🇸"]) assert.equal(await said("/api/couches/c1/chat", { text: x, name: x }), null, x);
});
test("a castaway's own name can be said, with its capital", async () => {
  assert.equal(await said("/api/seasons/s1/chat", { text: `Kelz ${SURNAME} is running this` }), null);
  assert.equal(await said("/api/seasons/s1/chat", { text: `what a ${SURNAME.toLowerCase()}` }), WONT_GO);
});
test("what no person typed isn't read: ids, addresses, secrets, pictures, somebody else's whole answer", async () => {
  const entries = entriesIn({ id: SLUR, playerIds: [SLUR], leagueId: SLUR, photoUrl: SLUR, password: SLUR, email: SLUR, at: SLUR, text: "hi there", n: 4, link: `https://x.y/${SLUR}` }, "/api/x");
  assert.deepEqual(entries, [{ key: "text", text: "hi there" }]);
  for (const at of ["/api/password", "/api/me/password", "/api/desk/reports/4", "/api/library/import", "/api/cron/bot-research", "/api/reports", "/api/party/nights"]) assert.equal(await said(at, { note: SLUR }), null, at);
  assert.equal(await said("/api/seasons/s1/fill", { action: "paste", answer: `${"He called him that. ".repeat(40)}${SLUR}` }), null, "pasted");
  assert.equal(await said("/api/seasons/s1/fill", { action: "ask", note: SLUR }), WONT_GO, "typed");
  assert.equal(await said("/api/seasons/s1/passwordless", { note: SLUR }), WONT_GO, "only those, not what starts like them");
  assert.equal(await said("/api/couches/c1/chat", "{not json"), null);
  await readTyped(new Request("http://app.test/api/couches/c1/leave", { method: "POST" }));
});
test("whatever a write says it is, and however it's padded, it's read", async () => {
  const sent = (type, body) => readTyped(new Request("http://app.test/api/couches", { method: "POST", headers: type ? { "content-type": type } : {}, body })).then(() => null, (e) => [e.status, e.message]);
  for (const type of ["text/plain", "image/png", "application/x-www-form-urlencoded", null]) assert.deepEqual(await sent(type, JSON.stringify({ name: SLUR })), [400, NAME_WONT], String(type));
  assert.deepEqual(await sent("application/json", JSON.stringify({ name: `${SLUR}${" ".repeat(9_000)}` })), [400, NAME_WONT], "a page of blanks after it");
  assert.deepEqual(await sent("application/json", JSON.stringify({ name: SLUR, more: " ".repeat(500_000) })), [400, NAME_WONT], "or beside it");
  assert.deepEqual(await sent("application/json", JSON.stringify({ text: `${SLUR} ${"and on ".repeat(2_000)}` })), [400, WONT_GO], "or a book");
  assert.equal((await sent("application/json", JSON.stringify({ text: Array(200).fill("so on and on ".repeat(300)) })))?.[0], 413);
  assert.equal(await sent("image/png", new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 255])), null, "a picture's a picture");
});
test("the route still has the whole of what was sent", async () => {
  const req = write("/api/couches/c1/chat", { text: "all of it" });
  await readTyped(req);
  assert.deepEqual(await req.json(), { text: "all of it" });
});

test("with OpenAI's key, what it means is looked at too, and only what a person fills in is sent there", async () => {
  const asked = openai((x) => /goes back/.test(x));
  assert.equal(await said("/api/couches/c1/chat", { text: "that whole lot goes back", userId: "u-1", password: "hunter2", email: "a@b.c", castawayId: "c_606n9qe", mode: "weekly" }), WONT_GO);
  assert.deepEqual(asked, [["that whole lot goes back"]]);
  assert.equal(await said("/api/couches/c1/chat", { text: "you're an idiot, kill him" }), null, "an insult and a fight are neither");
  assert.equal(await said("/api/couches/c1/chat", { text: "you're an idiot, kill him" }), null);
  assert.equal(asked.length, 2, "the same again isn't asked again");
  await said("/api/couches/c1/chat", { text: SLUR });
  await said("/api/couches/c1/chat", { text: "🔥🔥" });
  await said("/api/leagues/l1/episodes/3/lineups/p1", { starters: ["c_1", "c_2"] });
  assert.equal(asked.length, 2, "nor what the filter's stopped, nor what has no words in it");
});
test("it's never waited on for long, and with it away the filter's word stands", async () => {
  openai(() => true, { after: 5_000 });
  const t = Date.now();
  assert.equal(await said("/api/couches/c1/chat", { text: "good game everyone" }), null);
  assert.ok(Date.now() - t < 2_500);
  assert.equal(await said("/api/couches/c1/chat", { text: SLUR }), WONT_GO);
  forget();
  const asked = openai(() => true, { status: 429 });
  assert.equal(await said("/api/couches/c1/chat", { text: "one more" }), null);
  assert.equal(await said("/api/couches/c1/chat", { text: "and another" }), null);
  assert.equal(asked.length, 1, "told no, it's left alone a while");
});
test("what counts: hate, a real threat, and children; not violence, sex, swearing or an insult", () => {
  const as = (categories, category_scores = {}) => meant({ categories, category_scores });
  for (const k of ["hate", "hate/threatening", "sexual/minors"]) assert.deepEqual(as({ [k]: true }, { [k]: 0.6 }), { hate: true, sure: false }, k);
  assert.deepEqual(as({ hate: true }, { hate: 0.97 }), { hate: true, sure: true });
  for (const k of ["violence", "sexual", "harassment", "illicit", "self-harm"]) assert.equal(as({ [k]: true }, { [k]: 0.99 }).hate, false, k);
  assert.equal(as({ "harassment/threatening": true }, { "harassment/threatening": 0.5 }).hate, false, "kill the ref");
  assert.equal(as({ "harassment/threatening": true }, { "harassment/threatening": 0.9 }).hate, true);
});
test("in order, with one that's known, one that's new and one that's only a face", async () => {
  openai((x) => x === "b");
  assert.deepEqual(await meaningOf(["aa"], "k"), [{ hate: false, sure: false }]);
  openai((x) => x === "bb");
  assert.deepEqual((await meaningOf(["aa", "🔥", "bb", "aa"], "k")).map((m) => m.hate), [false, false, true, false]);
});

test("an account's name: Better Auth asks as it's made and as it's changed", async () => {
  assert.equal(await nameWontDo("Mo", "mo1", null), false);
  assert.equal(await nameWontDo(undefined, null), false);
  assert.equal(await nameWontDo("Mo", `${SLUR}22`), true);
  assert.equal(await nameWontDo(DRESSED.slice(3)), true);
  const auth = fs.readFileSync(path.join(__dirname, "../src/lib/auth.ts"), "utf8");
  assert.equal(auth.match(/await nameWontDo\(/g).length, 2);
});
test("every write in the app comes this way, but signing in, which has its own", () => {
  const at = path.join(__dirname, "../src/app/api");
  const routes = fs.readdirSync(at, { recursive: true }).map(String).filter((f) => /route\.tsx?$/.test(f));
  assert.ok(routes.length > 200);
  const writes = routes.filter((f) => /export (const|async function) (POST|PUT|PATCH)\b/.test(fs.readFileSync(path.join(at, f), "utf8")));
  const past = writes.filter((f) => !/export const (POST|PUT|PATCH) = apiRoute\(/.test(fs.readFileSync(path.join(at, f), "utf8")));
  assert.deepEqual(past.map((f) => f.replace(/\\/g, "/")), ["auth/[...all]/route.ts"]);
  assert.match(fs.readFileSync(path.join(__dirname, "../src/lib/server/api-route.ts"), "utf8"), /if \(!READS\.has\(req\.method\)\) await readTyped\(req\);/);
  const actions = fs.readdirSync(path.join(__dirname, "../src"), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && /^\s*["']use server["']/m.test(fs.readFileSync(path.join(__dirname, "../src", f), "utf8")));
  assert.deepEqual(actions, [], "nor is there another door");
});
