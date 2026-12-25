// Dev-only: a night in one room with this many pretend phones, and what it came to: did everybody hear everything, how long it took to reach them,
// how many messages each sent, and how long the room worked over each one (a free Worker has 10 ms a time).
//
//   node scripts/dev-test/room-load.js [--n=25,100] [--calls=14] [--talk=6] [--core] [--port=8787]
//
// The room's own work is timed by itself for each of --n (--core: only that; its limit of 25 is lifted for it). Then 25 phones play a night over
// WebSockets with this PC's own copy of the rooms (room-stage.js): everyone answers each question, some talk, and one in eight loses its
// connection in the middle of every third and comes back. Reads and writes nothing of the app's.
const { rooms, Phone, open, body, wait } = require("./room-stage");
const jiti = require("jiti")(__filename);
const { Room } = jiti("../../rooms/src/room.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

function core(n, calls, talk) {
  let bytes = 0;
  const r = new Room({ send: (_, t) => void (bytes += t.length), close: () => {}, random: Math.random });
  let now = 1_800_000_000_000;
  r.s = Room.fresh({ code: "KQRM", game: { event: "401873137", league: "football/nfl", mode: "live", starts: now, teams: [["A", ""], ["B", ""]] }, key: "h".repeat(24), now });
  Object.defineProperty(r, "full", { get: () => false });
  const times = [];
  const send = (i, m) => {
    const t = performance.now();
    r.message(`c${i}`, JSON.stringify(m), now);
    // What's written before anybody's told, as worker.ts does it.
    for (const p of r.dirty) JSON.stringify(r.s[p]);
    r.dirty.clear();
    r.flush(now);
    r.nextAt();
    times.push(performance.now() - t);
    now += 40;
  };
  for (let i = 0; i < n; i++) {
    r.connect({ id: `c${i}`, ip: `${i}`, who: null });
    send(i, { k: "join", key: i ? `k${i}`.padEnd(24, "x") : "h".repeat(24), name: `M${"aeiou"[i % 5]}${"bdfgkmnprt"[Math.floor(i / 5) % 10]}${"aeiou"[Math.floor(i / 50) % 5]}`, animal: "owl", colour: "#5089c9" });
  }
  send(0, { k: "start" });
  now += 5_000;
  for (let c = 0; c < calls; c++) {
    for (const i of [0, 1]) send(i, { k: "q", body: body(`play${c}`) });
    for (let i = 0; i < n; i++) send(i, { k: "a", q: `play${c}`, a: i % 3 ? "yes" : "no", b: 20 });
    now += 40_000;
    r.tick(now);
    if (c < talk) for (let i = 0; i < n; i++) send(i, { k: "say", x: "They have to stop this one" });
    now += 60_000;
  }
  times.sort((a, b) => a - b);
  const at = (q) => times[Math.min(times.length - 1, Math.floor(times.length * q))].toFixed(2);
  const answers = r.s.calls.map((c) => Object.keys(c.ans).length);
  return { messages: times.length, right: r.s.people.length === n && answers.length === calls && answers.every((x) => x === n), answers, mid: at(0.5), p99: at(0.99), most: at(1), kb: Math.round(bytes / 1024) };
}

async function night(calls, talk) {
  const r = await rooms({ port: Number(arg("port", "8787")) });
  try {
    const n = 25;
    const { phone: sam, code } = await open(r, { name: "Sam" });
    const all = [sam];
    const names = "Priya Mo Dee Kit Jo Bea Al Noor Lena Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia Leo Fern Abe Wren".split(" ");
    for (let i = 1; i < n; i++) all.push(await new Phone(r, { ip: `10.0.1.${i}`, name: names[i - 1] }).join(code));
    sam.send({ k: "start" });
    await wait(3_900);
    const lag = [];
    for (let q = 0; q < calls; q++) {
      const id = `play${q}`;
      const t0 = Date.now();
      for (const p of [sam, all[1]]) p.send({ k: "q", body: body(id) });
      const seen = await Promise.all(all.map((p) => p.until((s) => s.calls.some((c) => c.id === id), 3000).then((y) => y && Date.now() - t0)));
      lag.push(...seen.filter(Boolean));
      if (seen.includes(false)) console.log(`   question ${q}: ${seen.filter((x) => !x).length} never saw it`);
      const away = q % 3 === 1 ? all.filter((_, i) => i % 8 === 5) : [];
      for (const p of away) p.drop();
      for (const p of all) if (p.ws) (p.send({ k: "a", q: id, a: p.key.charCodeAt(0) % 2 ? "yes" : "no", b: 20 }), await wait(20));
      if (q < talk) for (const p of all) p.send({ k: "say", x: "They have to stop this one" });
      await sam.until((s) => s.calls.find((c) => c.id === id)?.shut, 30_000);
      for (const p of away) await p.join(code);
    }
    await wait(1_500);
    const told = all.map((p) => JSON.stringify([p.s.calls.map((c) => [c.id, (c.said ?? []).map((x) => `${x.who}${x.answer}${x.t}`).sort()]), p.s.lines.map((l) => l.id).sort()]));
    lag.sort((a, b) => a - b);
    console.log(`${n} phones over WebSockets: ${told.every((x) => x === told[0]) ? "everybody ends with the same list" : "THE LISTS DIFFER"}: ${sam.s.calls.length} questions, ${sam.s.calls.map((c) => c.said?.length).join(" ")} answers, ${sam.s.lines.length} lines`);
    console.log(`   a question reached a phone in ${lag[lag.length >> 1]} ms, ${lag.at(-1)} at most; ${all.reduce((k, p) => k + p.sent, 0)} messages sent, ${Math.max(...all.map((p) => p.sent))} the most by one; ${Math.round(sam.got.reduce((k, t) => k + t.length, 0) / 1024)} KB to one phone`);
    for (const p of all) p.drop();
  } finally {
    await r.close();
  }
}

(async () => {
  const [calls, talk] = [Number(arg("calls", "14")), Number(arg("talk", "6"))];
  for (const n of arg("n", "25,100").split(",").map(Number)) {
    const c = core(n, calls, talk);
    console.log(`${n} people, the room's own work: ${c.messages} messages, ${c.mid} ms each in the middle, ${c.p99} at the 99th, ${c.most} at most; ${c.right ? "every answer kept" : `ANSWERS MISSING: ${c.answers}`}; ${c.kb} KB handed round`);
  }
  if (!process.argv.includes("--core")) await night(calls, talk);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
