// Dev-only: are the live football rooms well, just after they've been put up (docs/RELEASE-ROOMS.md)? Two made-up phones open a private room on Cloudflare, one says hello, the other hears it, one drops
// and comes back to the same seat, and both leave. A few seconds.
//
//   node scripts/dev-test/rooms-live.js [--url=https://room.gameyourshow.com] [--site=https://www.gameyourshow.com]
//
// Nothing of the app's is read or written: no account, no visit counted, nobody told. The room's for a game a week away, so it never starts; both phones ask to be left out of what's kept of a night, and it
// closes by itself. It takes one of the day's room openings for this address. Exit 1 when something isn't so.
"use strict";
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const ROOMS = arg("url", "https://room.gameyourshow.com");
const SITE = arg("site", "https://www.gameyourshow.com");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 10_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (f()) return true;
  return false;
};
let bad = 0;
const say = (ok, what) => (console.log(`${ok ? "ok " : "NOT"}  ${what}`), ok || bad++);

class Phone {
  constructor(name, face) {
    Object.assign(this, { name, animal: face, key: crypto.randomUUID() });
  }
  async join(code) {
    this.heard = "";
    this.ws = new WebSocket(`${ROOMS.replace(/^http/, "ws")}/r/${code}`, { headers: { origin: SITE } });
    this.ws.onmessage = (e) => (this.heard += e.data);
    await new Promise((ok, no) => ((this.ws.onopen = ok), (this.ws.onerror = () => no(new Error("no way in")))));
    // `own`: as from whoever runs the site, so their phone isn't told that somebody's here (rooms/src/protocol.ts). It was, at 4:25 in the morning.
    this.send({ k: "join", key: this.key, name: this.name, animal: this.animal, colour: "#5089c9", own: true });
    return until(() => /"you":/.test(this.heard));
  }
  send(o) {
    this.ws.send(JSON.stringify(o));
  }
}

(async () => {
  const one = new Phone("Priya", "owl");
  const two = new Phone("Tom", "fox");
  say((await (await fetch(`${ROOMS}/`, { headers: { origin: SITE } })).json()).open === true, "the door's open");
  const game = { event: "401872958", league: "football/nfl", mode: "live", starts: Date.now() + 7 * 86_400_000, teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] };
  const opened = await (await fetch(`${ROOMS}/open`, { method: "POST", headers: { origin: SITE }, body: JSON.stringify({ game, key: one.key }) })).json();
  say(/^[A-Z]{4}$/.test(opened.code || ""), `a room opens${opened.why ? `: ${opened.why}` : ""}`);
  if (!opened.code) return;
  say(await one.join(opened.code), "one's in");
  say(await two.join(opened.code), "two's in");
  for (const p of [one, two]) p.send({ k: "apart" });
  one.send({ k: "say", x: "hello over there" });
  say(await until(() => two.heard.includes("hello over there")), "what one says, two hears");
  two.ws.close();
  await wait(300);
  say((await two.join(opened.code)) && two.heard.includes("hello over there"), "two drops, and comes back to it");
  one.ws.close();
  two.ws.close();
})()
  .catch((e) => say(false, e.message))
  .finally(() => setTimeout(() => process.exit(bad ? 1 : 0), 200));
