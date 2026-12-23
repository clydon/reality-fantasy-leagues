// Dev-only: the party's rooms over the network, on this PC's own copy of what's put up at Cloudflare (room-stage.js; rooms/src/worker.ts): the
// door, who may use it, guessing, a room that's been asleep or knocked over, and its clock with nobody saying anything. What the room itself
// decides is tests/rooms.test.js's; the page's, check-rooms-page.js's.
//
//   node scripts/dev-test/check-rooms.js [--port=8787]        about two minutes
//
// Reads and writes nothing of the app's. Prints what it checked, and fails with what was wrong.
const { rooms, Phone, open, body, wait, PAGE } = require("./room-stage");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more ? `: ${more}` : ""}`);
  return !!cond;
};
const say = (what) => console.log(what);

(async () => {
  const port = Number(arg("port", "8787"));
  let r = await rooms({ port, opens: 3, keep: true });
  try {
    say("who may use it");
    for (const origin of ["", "https://evil.example", "https://www.gameyourshow.com.evil.example", "null"]) {
      const a = await r.ask("/look/KQRM", { origin });
      ok(a.status === 403, `a page at "${origin}" is turned away`, String(a.status));
      ok(a.headers.get("access-control-allow-origin") !== origin || !origin, "and can't read it");
      const ws = new WebSocket(`${r.url.replace(/^http/, "ws")}/r/KQRM`, { headers: { origin } });
      ok(await new Promise((y) => ((ws.onopen = () => y(false)), (ws.onerror = () => y(true)))), `nor join from "${origin}"`);
    }
    const mine = await r.ask("/look/KQRM", { ip: "9.9.9.1" });
    ok(mine.headers.get("access-control-allow-origin") === PAGE && !mine.headers.get("access-control-allow-credentials"), "the page may, with nothing of whoever's it is");

    say("opening one");
    const bad = [null, {}, { game: { event: "1" }, key: "k".repeat(24) }, { game: { event: "401873137", league: "football/nfl", mode: "live", starts: 1, teams: [["<b>x</b>", ""], ["B", ""]] }, key: "k".repeat(24) }, { game: { event: "401873137", league: "football/nfl", mode: "live", starts: 1, teams: [["Broncos", ""], ["Raiders", ""]] }, key: "short" }];
    for (const b of bad) ok((await r.ask("/open", { ip: "9.9.9.2", method: "POST", body: JSON.stringify(b) })).status === 400, `not from ${JSON.stringify(b)?.slice(0, 60)}`);
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await open(r, { ip: "9.9.9.3", name: "Sam" })).code);
    ok(new Set(codes).size === 3, "three of them, each with its own letters");
    ok(await open(r, { ip: "9.9.9.3" }).then(() => false, (e) => e.why === "lots" && e.status === 429), "day-gone: a fourth from the same connection isn't");
    ok(await open(r, { ip: "9.9.9.4" }).then(() => true, () => false), "and one from another is");

    say("codes: guessing");
    const { phone: sam, code } = await open(r, { ip: "10.0.0.1", name: "Sam" });
    const wrong = [];
    for (const c of ["BBCD", "CCDF", "DDFG", "FFGH", "GGHJ"]) wrong.push((await r.ask(`/look/${c}`, { ip: "6.6.6.6" })).status);
    ok(wrong.join() === "404,404,404,404,429", "five wrong tries", wrong.join());
    const then = await r.ask(`/look/${code}`, { ip: "6.6.6.6" });
    ok(then.status === 429 && (await then.json()).wait > 50_000, "and that connection waits a minute, even with the right letters");
    ok(await new Phone(r, { ip: "6.6.6.6" }).connect(code).then(() => false, () => true), "nor can it join with them");
    ok((await r.ask(`/look/${code}`, { ip: "6.6.6.7" })).status === 200, "the next one along doesn't");
    for (const c of ["DDFG", "FFGH", "GGHJ", "HHJK", "JJKL"]) await new Phone(r, { ip: "6.6.6.8" }).connect(c).catch(() => {});
    ok((await r.ask(`/look/${code}`, { ip: "6.6.6.8" })).status === 429, "trying them as rooms to join counts the same");
    ok((await r.ask(`/look/${code}`, { ip: "2001:db8:1:2:3:4:5:6" })).status === 200, "an IPv6 one too");
    for (const c of ["BBCD", "CCDF", "DDFG", "FFGH", "GGHJ"]) await r.ask(`/look/${c}`, { ip: `2001:db8:1:2::${c.length}` });
    ok((await r.ask(`/look/${code}`, { ip: "2001:db8:1:2:ffff::1" })).status === 429, "by the home it's in, not the phone");
    for (const at of ["/", "/look", "/look/KQR", "/look/kqrm", "/rooms", "/list", `/r/${code}/x`, "/look/../open"]) {
      const text = await (await r.ask(at, { ip: "7.7.7.7" })).text();
      ok(!text.includes(code), `there's no list of rooms: ${at}`);
    }

    say("two phones, and a sleep");
    const mo = await new Phone(r, { ip: "10.0.0.2", name: "Mo" }).join(code);
    ok(mo.s.you?.at === "in" && (await sam.until((s) => s.who.length === 2)), "Mo's in");
    mo.ws.send("?");
    await wait(300);
    ok(mo.ws.readyState === 1, "the line's asked after");
    sam.send({ k: "start" });
    await mo.until((s) => s.meta.started);
    await wait(3_800);
    // Nobody says a word for as long as it takes to go to sleep.
    await wait(16_000);
    for (const p of [sam, mo]) p.send({ k: "q", body: body("p1") });
    ok(await mo.until((s) => s.calls.length === 1), "it wakes with everybody still in it");
    const late = await new Phone(r, { ip: "10.0.0.9", name: "Late" }).join(code);
    ok(new Set([late, sam, mo].map((p) => p.s.me)).size === 3 && late.s.meta.host === sam.s.me && late.s.who.length === 3, "somebody who comes in after it's slept is somebody new, and not the host");
    late.send({ k: "leave" });
    mo.send({ k: "a", q: "p1", a: "yes", b: 40 });
    // The clock by itself: nothing's sent till it shuts.
    ok(await sam.until((s) => s.calls[0].shut, 27_500), "and shuts the question by its own clock, with nobody saying anything");
    ok(sam.s.calls[0].said?.[0]?.bet === 40, "with what Mo said");

    say("knocked over");
    const key = [sam.s.me, mo.s.me].join();
    await r.close();
    ok(await mo.until(() => mo.closed != null, 5_000), "the phones know");
    r = await rooms({ port, opens: 3, keep: true, from: r.keep });
    for (const p of [sam, mo]) {
      p.r = r;
      p.fresh();
      await p.join(code);
    }
    ok([sam.s.me, mo.s.me].join() === key, "everybody's back in their own seat");
    ok(mo.s.calls[0]?.said?.[0]?.bet === 40 && mo.s.meta.started && mo.s.meta.host === sam.s.me, "and it's the night it was");

    say("a phone that sends too much, or too long");
    const loud = await new Phone(r, { ip: "10.0.0.3", name: "Loud" }).join(code);
    loud.send({ k: "say", x: "x".repeat(30_000) });
    ok(await loud.until(() => loud.closed === 4003), "is put off the line", String(loud.closed));
    const many = [];
    for (let i = 0; i < 14; i++) many.push(await new Phone(r, { ip: "10.0.0.4" }).connect(code).then(() => true, () => false));
    ok(many.filter(Boolean).length === 12, "a dozen connections that never say who they are is all one place gets", String(many.filter(Boolean).length));
    const silent = await new Phone(r, { ip: "10.0.0.5" }).connect(code);
    sam.send({ k: "say", x: "Anyone there" });
    await wait(700);
    ok(silent.got.length === 0, "and they're told nothing");
    ok(mo.s.lines.some((l) => l.text === "Anyone there"), "which everyone in it was");

    say("over");
    sam.send({ k: "end" });
    await mo.until((s) => s.meta.ended);
    ok((await r.ask(`/look/${code}`, { ip: "8.8.8.8" })).status === 404, "its letters find nothing");
    ok(!/error|exception/i.test(r.said().replace(/onError|no-error/g, "")), "and nothing was thrown on the way", r.said().match(/.*(error|exception).*/i)?.[0]);
  } finally {
    await r.close(true);
  }
  console.log(`${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
