// Dev-only: the public lobbies over the network, on this PC's own copy of what's put up at Cloudflare (room-stage.js; rooms/src/lobbies.ts): real objects
// calling each other, real WebSockets, one that's slept and one that's knocked over. What each decides is tests/lobbies.test.js's and lobbies-talk.test.js's.
//
//   node scripts/dev-test/check-lobbies-net.js [--port=3391] [--n=60]        about a minute and a half
//
// Reads and writes nothing of the app's. Prints what it checked, and fails with what was wrong.
const { rooms, Phone, body, wait, GAME } = require("./room-stage");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more ? `: ${more}` : ""}`);
  return !!cond;
};
const KEY = "a-key-for-the-desk-0123456789";
const N = Number(arg("n", "60"));
const vars = { LOBBIES: "yes", DESK_KEY: KEY, HOLDS: "50" };
const NAMES = "Priya Mo Dee Kit Jo Bea Al Noor Lena Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia".split(" ");
const guest = (r, i, more) => new Phone(r, { ip: `10.${20 + (i >> 8)}.${i & 255}.9`, name: NAMES[i % NAMES.length], ...more });
const desk = (r, m, key = KEY) => fetch(`${r.url}/desk`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(m) }).then(async (a) => ({ status: a.status, ...(await a.json()) }));
const door = (r) => r.ask("/lobbies").then((a) => a.json());

(async () => {
  const port = Number(arg("port", "3391"));
  const game = { ...GAME, starts: Date.now() + 20 * 60_000 };
  let r = await rooms({ port, vars, keep: true });
  try {
    console.log("many at once");
    ok(JSON.stringify(await door(r)) === '{"on":true,"games":{}}', "nothing till somebody joins");
    const all = await Promise.all(Array.from({ length: N }, (_, i) => guest(r, i).lobby(game)));
    const by = new Map();
    for (const p of all) by.set(p.id, (by.get(p.id) ?? 0) + 1);
    ok(all.every((p) => p.s.me), "every one of them's in", all.filter((p) => !p.s.me).map((p) => p.why ?? p.s.no?.why).join());
    ok(by.size === Math.ceil(N / 50) && Math.max(...by.values()) <= 50, `${N} at the same moment are in ${Math.ceil(N / 50)}`, [...by.values()].join());
    const mine = all.filter((p) => p.id === all[0].id);
    ok(await mine[1].until((s) => s.who.length === mine.length), "and each sees the rest");
    ok(new Set(mine[1].s.who.map((w) => w.name)).size === mine.length, "no two with one name");
    const other = await guest(r, 300).lobby({ ...game, event: "401873138" });
    ok(other.s.me && other.id !== all[0].id, "another game's is its own");
    ok((await desk(r, { do: "look" }, "wrong")).status === 403, "the desk's not anybody's");
    // It's told in a few seconds, not as each one comes.
    await wait(8_000);
    const is = await desk(r, { do: "look" });
    ok(is.lobbies.reduce((n, x) => n + x.n, 0) >= N * 0.9, "the desk has who's in them", JSON.stringify(is.lobbies.map((x) => x.n)));

    console.log("a whole question, asleep and knocked over");
    const [a, b, c] = mine;
    for (const p of mine) p.send({ k: "start" });
    ok(await b.until((s) => s.meta.started), "it starts itself");
    await wait(13_000);
    for (const p of mine) p.send({ k: "q", body: body("net1") });
    ok(await c.until((s) => s.calls.some((x) => x.id === "net1")), "a question, after a sleep");
    for (const p of mine) p.send({ k: "a", q: "net1", a: "yes", b: 20 });
    ok(await c.until((s) => s.calls.find((x) => x.id === "net1")?.in.length === mine.length, 5_000), "everybody's answer's in");
    ok(await c.until((s) => s.calls.find((x) => x.id === "net1")?.said?.length === mine.length, 6_000), "and told to everybody");
    a.send({ k: "say", x: Buffer.from("a2lsbCBhbGwgamV3cw==", "base64").toString() });
    b.send({ k: "say", x: "well that was something" });
    ok(await c.until((s) => s.lines.length === 1), "one line of the two");
    ok(await a.until((s) => s.lines.length === 2), "both, to whoever wrote the other");
    const said = await fetch(`${r.url}/said`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ event: game.event, items: [{ p: "401873137001", all: [{ team: "7", sub: "DenverBroncos", text: "What a run that was", at: Date.now() }] }] }) }).then((x) => x.json());
    ok(said.lobbies === by.size, "Reddit's goes to every lobby of the game", JSON.stringify(said));
    ok(await c.until((s) => Object.keys(c.got.at(-1) ? JSON.parse(c.got.at(-1)) : {}).includes("reddit") || c.got.some((t) => t.includes("DenverBroncos"))), "and to each phone");
    await wait(4_000);
    const me = c.s.me;
    await r.close();
    r = await rooms({ port, vars, keep: true, from: r.keep });
    c.r = r;
    await c.join(c.id);
    ok(c.s.me === me && c.s.calls[0]?.said?.length === mine.length && c.s.who.length === mine.length, "knocked over, it's the lobby it was, with everybody in their seats");
    ok(c.s.lines.length === 1, "and nobody else's slur in it");

    console.log("the switch");
    await desk(r, { do: "switch", on: false });
    await wait(500);
    ok(c.closed === 4002, "off is at once", String(c.closed));
    const gone = await guest(r, 400).connect(c.id).catch(() => null);
    await wait(500);
    ok(gone?.closed === 4002, "one that's over says so", String(gone?.closed));
    ok((await guest(r, 401).lobby(game)).why === "off", "and there are no seats");
    ok((await desk(r, { do: "switch", on: true })).on === true, "and on again");
    ok((await guest(r, 402).lobby(game)).s.me, "with one to be had");
    ok(!/Uncaught|TypeError|ReferenceError/.test(r.said()), "and it threw nothing", /.*(Uncaught|TypeError|ReferenceError).*/.exec(r.said())?.[0]);
  } catch (e) {
    ok(false, "it ran to its end", String(e.stack ?? e).split("\n").slice(0, 3).join(" "));
  } finally {
    await r.close(true);
  }
  console.log(`${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})();
