// Dev-only: the rooms put up again under people who are in them, and a page and a Worker of different releases (docs/RELEASE-ROOMS.md): what an open room wrote down with another release's
// Worker is read by this folder's, and back again if it has to come down; a page from before and one from after in the same room. On lobby-stage.js's Cloudflare, nothing asked of anybody.
//
//   mkdir <dir> && git archive <release> rooms/src src/lib | tar -x -C <dir>
//   node scripts/dev-test/rooms-across.js --was=<dir>/rooms/src
//
// Prints what it checked, and fails with what was wrong. What's new here is Reddit in a private room (rooms/src/protocol.ts `Fan`): add to it with whatever's next.
const path = require("path");
const { stage, jiti } = require("./lobby-stage");
process.env.ROOMS_ON_FILE = __filename;
const { openNow } = jiti("../../src/lib/server/lobbies.ts");
const was = path.resolve((process.argv.find((a) => a.startsWith("--was=")) ?? "").slice(6) || ".");
const KEY = "rooms-across-its-own-key-for-the-desk";
const EVENT = 401873137;
let [right, wrong] = [0, 0];
const ok = (is, what, more = "") => (is ? right++ : (wrong++, console.log(`  WRONG  ${what}${more !== "" ? `: ${more}` : ""}`)));
const J = JSON.stringify;

/** A Worker with what another one had written down. */
function up(code, from = null) {
  const c = stage({ LOBBIES: "yes", DESK_KEY: KEY }, { ...(code && { code }), ...(from && { now: from.now + 2_000 }) });
  if (from)
    for (const k of ["ROOMS", "GATES", "HALL"])
      for (const [id, o] of from.env[k].all) {
        c.env[k].get(id);
        for (const [a, b] of o.store) c.env[k].all.get(id).store.set(a, structuredClone(b));
      }
  // Our server's asks of it, by the site's own code; `desk`: from the release before.
  c.ours = (at, body) => c.worker.default.fetch(new Request(`http://rooms.test${at}`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: J(body) }), c.env).then((r) => r.json());
  return c;
}
/** A phone in a private room. `page`: "new" says what it wants of Reddit as it joins; "old" doesn't know there's any. */
async function sit(c, code, who, page) {
  const p = c.phone({ name: who, key: who.padEnd(24, "k"), ip: `10.0.0.${who.length}` });
  p.id = code;
  const send = p.send;
  p.send = (m) => send(m.k === "join" && page === "new" ? { ...m, fans: 1 } : m);
  await p.back();
  await c.on(400);
  return p;
}
const comment = (c, n) => ({ event: String(EVENT), items: [{ p: `40187313790${n}`, all: [{ team: "8", sub: "detroitlions", text: `What a run ${n}`, at: c.now - 20_000 }] }] });
const heard = (p) => Object.values(p.s.reddit ?? {}).flat().map((x) => x.text).join();
/** What the site's own server asks. */
async function asking(c) {
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => Response.json(await c.ours(new URL(u).pathname, JSON.parse(o.body)));
  try {
    return (await openNow("http://rooms.test", KEY)).map((x) => `${x.event}/${x.here}`).join();
  } finally {
    globalThis.fetch = real;
  }
}

(async () => {
  console.log("the new page, and the old one, with the rooms from before");
  let c = up(was);
  const { code } = await c.ask("/open", { ip: "10.0.0.3", body: { game: c.game(EVENT), key: "Sam".padEnd(24, "k") } });
  let [sam, rose] = [await sit(c, code, "Sam", "new"), await sit(c, code, "Rose", "old")];
  ok(sam.me && rose.me, "both are in");
  ok(sam.s.meta.fans === undefined, "it doesn't say it can have Reddit, so there's no button for it");
  sam.send({ k: "start" });
  await c.on(6_000);
  const pub = await c.phone({ name: "Ann", ip: "10.9.9.9" }).join(EVENT);
  pub.send({ k: "start" });
  await c.on(6_000 * 60);
  ok((await asking(c)) === `${EVENT}/1`, "our new server's told of the public one as before", await asking(c));
  await c.ours("/said", comment(c, 1));
  await c.on(500);
  ok(heard(pub) === "What a run 1" && heard(sam) === "", "which has its comments, and the private one none");
  rose.send({ k: "say", x: "well well" });
  await c.on(1_000);
  const at = { me: sam.me, lines: sam.s.lines.length, started: sam.s.meta.started };

  console.log("the new rooms put up under them");
  c.close();
  let next = up(null, c);
  [sam, rose] = [await sit(next, code, "Sam", "new"), await sit(next, code, "Rose", "old")];
  ok(sam.me === at.me && sam.s.lines.length === at.lines && sam.s.meta.started === at.started && sam.s.who.length === 2, "everybody's where they were");
  ok(sam.s.meta.fans === true, "and it can have Reddit now");
  await next.on(7_000);
  ok((await asking(next)).includes(String(EVENT)), "our server's told the game");
  const look = await next.ours("/desk", { do: "look" });
  ok(!("asks" in look), "the server that's live, which asks for a look, isn't told of any", J(look).slice(0, 200));
  await next.ours("/said", comment(next, 2));
  await next.on(500);
  ok(heard(sam) === "What a run 2" && heard(rose) === "What a run 2", "and it comes, to a page from before too, which has nowhere to show it", heard(rose));
  rose.send({ k: "say", x: "still here then" });
  await next.on(1_000);
  ok(sam.s.lines.length === at.lines + 1, "they talk on");

  console.log("nobody but pages from before in it");
  const old = await next.ask("/open", { ip: "10.0.0.4", body: { game: next.game(401873139), key: "Kimm".padEnd(24, "k") } });
  const kim = await sit(next, old.code, "Kimm", "old");
  kim.send({ k: "start" });
  await next.on(60_000);
  ok(!(await asking(next)).includes("401873139"), "it's never asked for");

  console.log("and the rooms from before put back");
  next.close();
  c = up(was, next);
  [sam, rose] = [await sit(c, code, "Sam", "new"), await sit(c, code, "Rose", "old")];
  ok(sam.me === at.me && sam.s.lines.length === at.lines + 1 && sam.s.who.length === 2, "everybody's where they were");
  ok(sam.s.meta.fans === undefined && !(await asking(c)).includes("undefined"), "with no Reddit, and no button for it");
  sam.send({ k: "say", x: "and on it goes" });
  await c.on(1_000);
  ok(rose.s.lines.length === at.lines + 2, "they talk on");
  c.close();
  console.log(`${right} right, ${wrong} wrong`);
  process.exit(wrong ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
