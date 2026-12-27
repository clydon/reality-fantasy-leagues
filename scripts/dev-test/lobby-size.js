// Dev-only: what a public lobby's like at one size beside another (rooms/src/protocol.ts LOBBY): so many pretend phones in it on this PC's own rooms, half of them by its letters, and a real page on
// an old phone's processor, through two minutes of a game: a question everybody answers, the talk as fast as a crowd's let, and what Reddit says. How long a question, an answer and a line took to
// get to everybody; what a phone was sent; and how busy the old phone was.
//
//   node scripts/play/build.js --rooms=http://localhost:3391 --out=.play-lobby
//   node scripts/dev-test/lobby-size.js [--sizes=100,200] [--slow=6: how many times slower than this PC] [--port=3391] [--dir=.play-lobby] [--shots=<dir>]
//
// Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const { stage, phone, there, tap, wait } = require("./check-rooms-page");
const { tonight, guest, numbers } = require("./check-lobbies");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SHOTS = arg("shots", null);
const at = (xs, f) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * f))] ?? 0;
const SAYS = ["here we go", "no way", "called it", "run the ball!!", "that was a flag", "not again", "defense wins", "one more drive", "who has the over", "hold on my stream is frozen"];

(async () => {
  for (const n of arg("sizes", "100,200").split(",").map(Number)) {
    const { T, r, page } = await stage([], { LOBBIES: "yes" });
    const t = tonight(33);
    try {
      // The page first: a break's question is asked by whoever's been in it longest, and a pretend phone has no plays to ask from.
      const s = await phone(T, { width: 412, height: 760, espn: t.answer, name: "Kim", ip: "10.99.0.1", at: "/play" });
      // (With no season's numbers there's nobody to ask about, and nothing's asked.)
      await numbers(s.p);
      const cdp = await s.p.context().newCDPSession(s.p);
      await cdp.send("Performance.enable");
      let bytes = 0;
      let named = null;
      s.p.on("websocket", (ws) => {
        ws.on("framereceived", (f) => (bytes += f.payload.length));
        ws.on("framesent", (f) => /^\{"k":"q"/.test(f.payload) && (named ??= JSON.parse(f.payload)));
      });
      await s.p.goto(`${T.site}/play#join-${t.event}`);
      await s.p.reload();
      await there(s.p, "[data-open-lobby],[data-watch-along]", 20_000);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(arg("slow", "6")) });
      const all = [];
      const began = Date.now();
      for (let i = 0; i < n - 1; i += 10) {
        const code = all[0]?.s.meta.letters;
        all.push(...(await Promise.all(Array.from({ length: Math.min(10, n - 1 - i) }, (_, k) => (code && i + k >= n / 2 ? guest(T, i + k).letters(code) : guest(T, i + k).lobby(t.game))))));
      }
      const inIt = all.filter((p) => p.s.me).length;
      const joined = Date.now() - began;
      for (const p of all.slice(0, Math.ceil(n / 8))) p.send({ k: "start" });
      const got = await there(s.p, "[data-watch-along]", 40_000);
      const seen = { q: [], a: [], line: [] };
      const asked = new Map();
      for (const p of all) {
        let had = 0;
        p.tick = setInterval(() => {
          for (; had < p.got.length; had++) {
            const m = JSON.parse(p.got[had]);
            for (const c of m.calls ?? []) if (c.body && asked.has(c.id)) seen.q.push(Date.now() - asked.get(c.id));
            for (const l of m.lines ?? []) if (asked.has(l.text) && l.who !== p.s.me) seen.line.push(Date.now() - asked.get(l.text));
          }
        }, 25);
      }
      if (await there(s.p, 'button:has-text("Cable")', 12_000)) await tap(s.p, 'button:has-text("Cable")');
      const of = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
      await s.p.evaluate(() => ((window.__long = []), new PerformanceObserver((l) => window.__long.push(...l.getEntries().map((e) => e.duration))).observe({ entryTypes: ["longtask"] })));
      const from = [await of(), bytes, Date.now()];
      let done = false;
      let said = 0;
      const talk = setInterval(() => {
        // One in five of them talks, and each no more than a crowd's let (protocol.ts CROWD).
        const p = all[Math.floor(Math.random() * all.length * 0.2)];
        const x = `${SAYS[said % SAYS.length]} ${++said}`;
        asked.set(x, Date.now());
        p.send({ k: "say", x });
      }, 60_000 / (n * 0.2));
      for (let i = 0; i < 330 && !done; i++) {
        await wait(1_000);
        if (!named || asked.has(named.body.id)) continue;
        asked.set(named.body.id, Date.now());
        for (const p of all.slice(0, Math.ceil(n / 5))) p.send(named);
        all.forEach((p, k) => setTimeout(() => p.send({ k: "a", q: named.body.id, a: Object.keys(named.body.odds)[k % 2], b: [10, 20, 40][k % 3] }), 1_500 + Math.random() * 14_000));
        await there(s.p, "[data-ask]", 10_000);
        await wait(24_000);
        if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true }), await s.p.screenshot({ path: path.join(SHOTS, `size-${n}.png`) });
        // Till it's shut, when everybody's told what everybody said.
        for (let k = 0; k < 60 && !all[0].s.calls.find((c) => c.id === named.body.id)?.shut; k++) await wait(1_000);
        await wait(3_000);
        done = true;
      }
      clearInterval(talk);
      const to = [await of(), bytes, Date.now()];
      const long = await s.p.evaluate(() => window.__long);
      const kept = named && all.filter((p) => p.s.calls.find((c) => c.id === named.body.id)?.said?.length).map((p) => p.s.calls.find((c) => c.id === named.body.id).said.length);
      for (const p of all) clearInterval(p.tick);
      for (const [i, p] of all.entries()) if (named && !p.s.calls.some((c) => c.id === named.body.id)) console.log(`   (the ${i + 1}th, ${p.name}, hadn't the question: in ${!!p.s.me}, ${p.why ?? "with a seat"}, its connection closed ${p.closed}, ${p.got.length} messages, room said ${JSON.stringify(p.s.no)}, in the same lobby ${p.id === all[0].id})`);
      const secs = (to[2] - from[2]) / 1000;
      console.log(`${n}: ${inIt} in within ${(joined / 1000).toFixed(1)} s${got ? "" : "; THE PAGE NEVER GOT IN"}. A question on every phone in ${at(seen.q, 1)} ms at most (${seen.q.length} of them); every answer kept, of ${all.length}: ${kept?.length ? `${Math.min(...kept)} to ${Math.max(...kept)}` : "no question came"}.`);
      console.log(`   ${said} lines said, on ${seen.line.length} phones, half of them in ${at(seen.line, 0.5)} ms, all but one in twenty in ${at(seen.line, 0.95)}. The page was sent ${((to[1] - from[1]) / 1024 / (secs / 60)).toFixed(0)} KB a minute.`);
      console.log(`   The old phone was busy ${(((to[0].TaskDuration - from[0].TaskDuration) / secs) * 100).toFixed(0)}% of the time; ${long.length} times over 50 ms, the longest ${Math.max(0, ...long).toFixed(0)} ms, one in twenty over ${at(long, 0.95).toFixed(0)}. Its memory: ${(to[0].JSHeapUsedSize / 1048576).toFixed(0)} MB.`);
      await s.close();
      for (const p of all) p.drop();
    } finally {
      await page.close();
      await r.close();
    }
  }
  process.exit(0);
})().catch((e) => (console.error(e), process.exit(1)));
