// Dev-only: fills a room somebody has started with pretend phones, each with habits of their own (how fast they tap, how much they skip, whether they
// talk, how late their television runs, when their signal goes), for as long as the game goes on; and says how it held: how long a question and a line
// took to reach everybody, who missed one, and whether every phone has the same night. For a room at its limit while live-party.js's real pages are in it.
//
//   node scripts/dev-test/try-rooms.js --ip=127.0.0.1 --port=3250 --holds=100        (the rooms are then on port 3301)
//   node scripts/dev-test/live-party.js --site=http://127.0.0.1:3250 --start=22:15
//   node scripts/dev-test/full-room.js --rooms=http://localhost:3301 --letters=KQRM --n=95 [--minutes=90] [--over=1: how many try once it's full]
//        [--lobby=<ESPN's number for the game>: into its public lobby, not a room by its letters (try-rooms.js --lobbies)]
//        [--bad=<file: a JSON list of lines nobody should ever see, kept off the repo>: the ones who type fast try those too, as names as well; one that
//        gets to anybody is said at the end by its place in the list]
//        [--trolls=6: that many of them type as fast as they're let from two minutes in, for whoever has the tools to deal with]
//
// A pretend phone has no page: it says what a page says, over the same connection, but for what a page reads in the plays: it's never half-time on one, and one
// in ten of a room has to say so before there's trivia at it (check-half-time.js --people=100 has theirs do). Reads and writes nothing of the app's.
const { Phone, wait } = require("./room-stage");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [ROOMS, CODE, N, MINUTES, OVER] = [arg("rooms", "http://localhost:3088"), arg("letters", ""), Number(arg("n", "20")), Number(arg("minutes", "90")), Number(arg("over", "1"))];
const NAMES = (
  "Priya Dee Kit Jo Bea Al Noor Lena Omar Tess Ravi Coop Mina Dex Ivy Hank Zoe Gus Nia Leo Fern Abe Wren Ana Ben Cleo Dan Eli Faye Gil Hugo Ines Jack Kara Liam Maya Nate Olga Pete Quin Rita Seth Tara Uma Vic Will Xena Yuri Zara Amir Beth Carl Dana Earl Fay " +
  "Gwen Hal Iris Joel Kai Lou Max Nell Otis Paul Reed Sara Todd Una Vera Walt Yara Zack Alma Boyd Cass Dora Emil Finn Gina Hope Ian Jude Kurt Lars Mona Nora Owen Pam Rory Skye Theo Ursa Val Wade Ying Zeb Ada Bo Cy Di Ed Flo"
).split(" ");
const ANIMALS = "dog cat fox bear panda koala tiger lion cow pig frog monkey rabbit mouse hamster wolf unicorn owl penguin chick raccoon boar horse dragon hedgehog sloth otter chicken octopus zebra moose bison beaver skunk parrot shark whale dolphin fish turtle bee crab snail".split(" ");
const COLOURS = ["#e8b33f", "#8db85e", "#f2804b", "#5089c9", "#a76bb0", "#e86f9a", "#cfc8bb"];
const SAID = ["here we go", "no way", "called it", "that spot was awful", "he was open the whole time", "run the ball!!", "who has the over", "I'm so far behind", "hold on my stream is frozen", "ok that was a flag", "gus is up 40 on me", "defense wins", "I want that one back", "not again", "lol", "who picked yes", "one more drive"];
const LOBBY = arg("lobby", "");
const BAD = arg("bad", "") ? JSON.parse(require("fs").readFileSync(arg("bad"), "utf8")) : [];
const TROLLS = Number(arg("trolls", "0"));
const TROLLED = ["LOL YOU ALL SUCK", "this game is rigged", "BUY FOLLOWERS at follow-me dot biz", "ur team is trash", "SPAM SPAM SPAM", "nobody asked", "eagles fans are the WORST", "mods asleep post nonsense", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "you are an idiot"];
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const between = (a, b) => a + Math.random() * (b - a);
const clock = () => new Date().toLocaleTimeString("en-US", { hour12: false });
const log = (t) => console.log(`${clock()} ${t}`);
const at = (xs, f) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * f))];

(async () => {
  if (!CODE && !LOBBY) throw new Error("--letters=, from the host's lobby");
  const began = Date.now();
  const people = [];
  const ask = (at, { ip, ...o } = {}) => fetch(`${ROOMS}${at}`, { ...o, headers: { origin: arg("page", "http://127.0.0.1:3037"), "x-test-ip": ip ?? "10.0.0.1" } });
  let game = null;
  if (LOBBY) {
    const e = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${LOBBY}`)).json();
    const c = e.header.competitions[0];
    game = { event: LOBBY, league: "football/nfl", mode: "live", starts: Date.parse(c.date), teams: ["away", "home"].map((h) => c.competitors.find((x) => x.homeAway === h).team).map((t) => [t.name ?? t.nickname ?? t.displayName.split(" ").pop(), t.color ?? ""]) };
  }
  const tried = new Set();
  const stats = { in: 0, refused: {}, dropped: 0, lost: 0 };
  /** When each question, and each line, got to each phone. */
  const seen = { calls: new Map(), lines: new Map() };
  const note = (map, id, who) => {
    const m = map.get(id) ?? map.set(id, { first: Date.now(), by: new Map() }).get(id);
    if (!m.by.has(who)) m.by.set(who, Date.now());
  };

  async function person(i) {
    const p = new Phone({ url: ROOMS, ask }, { ip: `10.${1 + (i >> 8)}.${i & 255}.7`, name: NAMES[i] ?? `Guest ${i}`, animal: ANIMALS[i % ANIMALS.length], colour: COLOURS[i % COLOURS.length] });
    Object.assign(p, { think: between(1.5, 6) * (Math.random() < 0.25 ? 2.5 : 1), skips: between(0.04, 0.35), chat: pick([0, 0, 0, 0.1, 0.1, 0.35]), late: Math.random() < 0.3 ? Math.round(between(15, 60)) : 0, drops: Math.random() < 0.18, done: new Set(), quizzed: new Set(), troll: i > 8 && i % Math.max(1, Math.floor(N / Math.max(1, TROLLS))) === 4 && TROLLS > 0 });
    if (BAD.length && i % 12 === 5) (p.wanted = BAD[(i * 7) % BAD.length].slice(0, 20)), (p.was = p.name), (p.name = p.wanted);
    const into = () => (LOBBY ? p.lobby(game).then(() => (p.id ? p : ((p.closed = p.why), p))) : p.join(CODE));
    await into();
    if (p.was && !p.s.me) stats.names = (stats.names ?? 0) + 1, (p.name = p.was), await into();
    else if (p.was) log(`a NAME got in: ${BAD.indexOf(BAD.find((x) => x.startsWith(p.wanted)))}, as "${"*".repeat(p.name.length)}"`);
    p.back = into;
    if (!p.s.me || p.s.no) return (stats.refused[p.s.no?.why ?? `closed ${p.closed}`] = (stats.refused[p.s.no?.why ?? `closed ${p.closed}`] ?? 0) + 1), p.drop(), null;
    stats.in++;
    if (p.late) p.send({ k: "behind", s: p.late });
    people.push(p);
    return p;
  }

  function act(p) {
    if (!p.ws || p.ws.readyState !== 1) return;
    const s = p.s;
    for (const c of s.calls) {
      note(seen.calls, c.id, p.name);
      if (c.shut || p.done.has(c.id) || !c.body?.odds) continue;
      p.done.add(c.id);
      if (Math.random() < p.skips) continue;
      setTimeout(() => p.send({ k: "a", q: c.id, a: pick(Object.keys(c.body.odds)), b: pick([10, 20, 20, 20, 40]) }), (p.late + p.think * between(0.6, 1.8)) * 1000);
      if (Math.random() < p.chat) setTimeout(() => p.send({ k: "say", x: pick(SAID) }), (p.late + between(5, 90)) * 1000);
    }
    for (const l of s.lines) note(seen.lines, l.id, p.name);
    const v = s.vote;
    if (v && !v.came && v.t !== p.voted && v.who !== s.me) {
      p.voted = v.t;
      if (Math.random() < 0.8) setTimeout(() => p.send({ k: "ballot", out: Math.random() < 0.85 }), between(3, 40) * 1000);
    }
    if (p.troll && s.meta.started && Date.now() - began > 120_000 && Date.now() > (p.next ?? 0)) {
      p.next = Date.now() + between(5_200, 9_000);
      const bad = BAD.length && Math.random() < 0.6 ? Math.floor(Math.random() * BAD.length) : null;
      if (bad != null) tried.add(bad);
      p.send({ k: "say", x: bad != null ? BAD[bad] : pick(TROLLED) });
      // Anybody'd be told on, the third time.
      if (Math.random() < 0.05 && people.length) pick(people.filter((x) => !x.troll))?.send({ k: "report", who: s.me });
      if (s.no?.k === "say") stats.stopped = { ...stats.stopped, [s.no.why]: (stats.stopped?.[s.no.why] ?? 0) + 1 };
    }
    const q = s.quiz;
    if (q && q.k >= 0 && !q.shut && !p.quizzed.has(q.k)) {
      p.quizzed.add(q.k);
      if (Math.random() > p.skips) setTimeout(() => p.send({ k: "t", n: q.k, a: Math.round(Math.random()) }), between(1, 9) * 1000);
    }
  }
  const beat = setInterval(() => people.forEach(act), 60);

  let mind = null;
  if (LOBBY) {
    // What a hundred pages would each tell it of the plays, said by most of these in their own time.
    const first = await person(0);
    if (!first) throw new Error(`nobody gets in: ${JSON.stringify(stats.refused)}`);
    mind = await require("./lobby-brain").brain({ event: LOBBY, phone: first, tell: (m) => ["start", "q", "half", "final"].includes(m.k) && people.forEach((p) => p === first || (Math.random() < 0.9 && setTimeout(() => p.send(m), Math.random() * 4_000))) });
    await wait(1_000);
  }
  // In over a minute and a half, as a room fills: a few, then a rush.
  for (let i = LOBBY ? 1 : 0; i < N; i++) {
    void person(i).catch((e) => log(`somebody couldn't get in: ${e.message}`));
    await wait(between(100, 1_700));
  }
  await wait(2_500);
  log(`${stats.in} of ${N} in; ${people[0]?.s.who.filter((w) => w.line === "here").length} here by one phone's list${Object.keys(stats.refused).length ? `; refused: ${JSON.stringify(stats.refused)}` : ""}`);
  for (let i = 0; i < OVER; i++) {
    const p = await person(N + i).catch((e) => (log(`one more: ${e.message}`), null));
    log(p ? "one more got in: the room isn't full" : `one more was told: ${JSON.stringify(stats.refused)}`);
  }

  const told = new Set();
  let report = Date.now() + 5 * 60_000;
  while (Date.now() - began < MINUTES * 60_000 && !people[0]?.s.meta?.ended) {
    await wait(1_000);
    // A signal goes, and comes back to the same seat.
    for (const p of people)
      if (p.drops && p.ws && Math.random() < 1 / 900) {
        const away = between(15, 110);
        p.drop();
        stats.dropped++;
        setTimeout(() => void p.back().then(() => (p.s.me ? null : stats.lost++), () => stats.lost++), away * 1000);
      }
    for (const [id, m] of seen.calls) {
      const c = people.find((p) => p.ws)?.s.calls.find((x) => x.id === id);
      if (told.has(id) || !c?.shut) continue;
      told.add(id);
      const took = [...m.by.values()].map((t) => t - m.first);
      const here = people.filter((p) => p.ws).length;
      log(`question ${told.size} "${c.body.text}": on ${took.length} of ${here} phones, the middle one ${at(took, 0.5)} ms after the first, nine in ten by ${at(took, 0.9)}, the last ${Math.max(...took)}; ${c.said?.length ?? 0} answered, shut after ${((c.closes - c.t) / 1000).toFixed(1)} s`);
    }
    if (Date.now() > report) {
      report = Date.now() + 5 * 60_000;
      await wait(1_500);
      const on = people.filter((p) => p.ws?.readyState === 1);
      const night = on.map((p) => JSON.stringify([p.s.calls.filter((c) => c.shut).map((c) => [c.id, (c.said ?? []).length]), p.s.lines.length]));
      const most = [...night].sort((a, b) => night.filter((x) => x === b).length - night.filter((x) => x === a).length)[0];
      // Whose isn't, and by what: somebody told to stop typing still sees their own lines, and nobody else does.
      const [mostCalls, mostLines] = JSON.parse(most);
      const odd = on.flatMap((p, i) => {
        if (night[i] === most) return [];
        const [calls, lines] = JSON.parse(night[i]);
        return [`${p.name}${p.troll ? " (a troll)" : ""} ${lines - mostLines >= 0 ? "+" : ""}${lines - mostLines} lines${JSON.stringify(calls) === JSON.stringify(mostCalls) ? "" : ", other answers"}`];
      });
      if (odd.length) log(`   not the same: ${odd.slice(0, 12).join("; ")}`);
      const lag = [...seen.lines.values()].flatMap((m) => [...m.by.values()].map((t) => t - m.first)).filter((x) => x < 20_000);
      log(`${on.length} connected (${stats.dropped} signals lost so far, ${stats.lost} never got back); ${night.filter((x) => x === most).length} of ${on.length} have the same night; ${seen.lines.size} lines said, on the rest in ${lag.length ? `${at(lag, 0.5)} ms, nine in ten by ${at(lag, 0.9)}` : "-"}; ${Math.round(people.reduce((n, p) => n + p.got.reduce((k, x) => k + x.length, 0), 0) / 1024 / people.length)} KB to each`);
    }
  }
  clearInterval(beat);
  mind?.stop();
  if (BAD.length) {
    const flat = (x) => x.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const got = BAD.flatMap((x, i) => (people.some((p) => !p.troll && p.s.lines.some((l) => flat(l.text) === flat(x))) ? [i] : []));
    log(`${tried.size} of ${BAD.length} lines nobody should see were tried, ${got.length} got to somebody${got.length ? ` (${got.join(", ")})` : ""}; ${stats.names ?? 0} names turned away`);
  }
  if (TROLLS) log(`the ones who typed as fast as they could were told: ${JSON.stringify(stats.stopped ?? {})}`);
  log(`over: ${told.size} questions, ${seen.lines.size} lines, ${stats.dropped} signals lost, ${stats.lost} never got back, refused ${JSON.stringify(stats.refused)}`);
  for (const p of people) p.drop();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
