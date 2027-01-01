// Dev-only: the party's rooms on this PC, and pretend phones to put in them (docs/PLAN-guests.md, "A room"). Required by check-rooms.js, room-load.js
// and the two-phone films, not run by itself:
//
//   const { rooms, Phone, open } = require("./room-stage");
//   const r = await rooms();             the Worker under wrangler dev, on its own port and an empty folder; r.url, await r.close()
//     keep: true                         what it held stays when it's closed: rooms({ from: r.keep }) is the same rooms again; r.close(true) clears it
//     sites: ["http://localhost:1234"]   the pages that may use it, beside the pretend phones' own; opens: rooms a day from one address (500)
//   const { phone, code } = await open(r, { mode: "live" });   a new room and its host's phone, in it
//     face: one of the app's codes; without, it's a phone with a page from before faces, which sends an animal
//     v: which page it says it has open (rooms/src/protocol.ts PAGE); 0, and it's one from before that was said
//   const p = await new Phone(r, { ip: "10.0.0.2", name: "Priya" }).join(code);
//   p.send({ k: "say", x: "Hi" });  p.s (what it's been told, put together);  p.got (every message, as text);  await p.until((s) => s.meta.started)
//   await new Phone(r).lobby(game)                         into a game's public lobby: rooms({ vars: { LOBBIES: "yes" } })
//   await new Phone(r).letters("KQRM")                     into a public lobby by its letters (p.s.meta.letters)
//   p.drop() (the connection's gone);  await p.join(code) (the same phone again)
//
// Needs `npm install` in rooms/ once, or WRANGLER=<another checkout's rooms/node_modules/wrangler/bin/wrangler.js>. Reads and writes nothing of the app's.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const { spawn } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const PAGE = "http://phones.test";
const V = Number(/export const PAGE = (\d+)/.exec(fs.readFileSync(path.join(ROOT, "rooms", "src", "protocol.ts"), "utf8"))[1]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function rooms({ port = 8787, sites = [], opens = 500, vars = {}, log = false, keep: stays = false, from = null } = {}) {
  // Somebody else's rooms on it answer as ours would, and turn every page of ours away.
  if (await fetch(`http://localhost:${port}`, { signal: AbortSignal.timeout(2_000) }).then(() => true, () => false)) throw new Error(`port ${port} is somebody else's already: --port=<another>, and the page built for it`);
  const keep = from ?? fs.mkdtempSync(path.join(os.tmpdir(), "gys-rooms-"));
  const all = { SITES: [PAGE, ...sites].join(","), TEST: String(opens), ...vars };
  // A copy as it is now: wrangler starts itself again as a file it's reading changes, and everybody in it is dropped in the middle of a check.
  const copy = path.join(ROOT, "rooms", ".still", String(port));
  const still = path.join(copy, "rooms");
  fs.rmSync(copy, { recursive: true, force: true });
  fs.mkdirSync(still, { recursive: true });
  // What it takes of the app's own, where it looks for it.
  for (const f of ["lib/faces.ts", "lib/people.ts", "lib/face", "lib/sports/ask-line.ts", "play/room/emoji.ts"]) fs.cpSync(path.join(ROOT, "src", f), path.join(copy, "src", f), { recursive: true });
  for (const f of ["src", "wrangler.jsonc", "tsconfig.json"]) fs.cpSync(path.join(ROOT, "rooms", f), path.join(still, f), { recursive: true });
  const args = [process.env.WRANGLER || path.join(ROOT, "rooms", "node_modules", "wrangler", "bin", "wrangler.js"), "dev", "--port", String(port), "--persist-to", keep, "--show-interactive-dev-session=false"];
  for (const [k, v] of Object.entries(all)) args.push("--var", `${k}:${v}`);
  const p = spawn(process.execPath, args, { cwd: still, env: { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true", CI: "1" }, stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => ((out += d), log && process.stdout.write(d)));
  const url = `http://localhost:${port}`;
  for (let i = 0; ; i++) {
    if (await fetch(url, { headers: { origin: PAGE }, signal: AbortSignal.timeout(2_000) }).then((r) => r.ok, () => false)) break;
    if (i > 160 || p.exitCode != null) throw new Error(`the rooms didn't start:\n${out.slice(-2000)}`);
    await wait(250);
  }
  return {
    url,
    said: () => out,
    keep,
    /** What a page asks of it, from an address of our choosing. */
    ask: (at, { ip = "10.0.0.1", origin = PAGE, ...o } = {}) => fetch(`${url}${at}${at.includes("?") ? "&" : "?"}ip=${ip}`, { ...o, headers: { origin } }),
    close: async (gone = false) => {
      // Its own processes and no others: wrangler, and what it started.
      if (process.platform === "win32") spawn("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" });
      else p.kill();
      await new Promise((r) => (p.exitCode != null ? r() : p.once("exit", r)));
      await wait(300);
      fs.rmSync(copy, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      if (stays && !gone) return;
      try {
        fs.rmSync(keep, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // Windows has a file of it open still; it's in the temp folder.
      }
    },
  };
}

const put = (list, more) => {
  const m = new Map(list.map((x) => [x.id, x]));
  for (const x of more) m.set(x.id, { ...m.get(x.id), ...x });
  return [...m.values()];
};
class Phone {
  constructor(r, { ip = "10.0.0.2", name = "Priya", animal = "owl", face, colour = "#5089c9", v = V, key = crypto.randomBytes(12).toString("hex") } = {}) {
    Object.assign(this, { r, ip, name, animal, face, colour, v, key, got: [], sent: 0, closed: null });
    this.fresh();
  }
  fresh() {
    this.s = { me: null, you: null, who: [], calls: [], lines: [], meta: {}, on: {}, vote: null, quiz: null, asks: [], undo: null, no: null, now: 0 };
  }
  take(o) {
    if (o.all) this.fresh();
    const s = this.s;
    for (const k of ["me", "you", "on", "asks", "undo", "no", "now", "vote"]) if (k in o) s[k] = o[k];
    for (const k of ["who", "calls", "lines"]) if (o[k]) s[k] = put(s[k], o[k]);
    if (o.wants) s.wants = o.wants;
    if (o.yours) s.yours = o.yours;
    if (o.picks) s.picks = { ...s.picks, ...o.picks };
    if (o.cheers) s.cheers = { ...s.cheers, ...o.cheers };
    if (o.quiz) s.quiz = { ids: [], ...s.quiz, ...o.quiz, shut: o.quiz.shut, said: { ...s.quiz?.said, ...o.quiz.said }, at: { ...s.quiz?.at, ...o.quiz.at } };
    if (o.meta) s.meta = { ...s.meta, ...o.meta, ...(o.meta.run && { run: { ...s.meta.run, ...o.meta.run } }) };
  }
  /** Connected, and nothing said yet. */
  async connect(code) {
    this.closed = null;
    const ws = (this.ws = new WebSocket(`${this.r.url.replace(/^http/, "ws")}/${code.length > 4 ? "l" : "r"}/${code}?ip=${this.ip}`, { headers: { origin: PAGE } }));
    ws.onmessage = (e) => {
      if (e.data === "!") return;
      this.got.push(e.data);
      this.take(JSON.parse(e.data));
    };
    ws.onclose = (e) => {
      if (this.ws === ws) this.closed = e.code;
    };
    await new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = () => no(new Error(`no way in to ${code}`));
    });
    return this;
  }
  async join(code, more = {}) {
    await this.connect(code);
    this.s.you = this.s.no = null;
    this.send({ k: "join", key: this.key, name: this.name, ...(this.face ? { face: this.face } : { animal: this.animal }), colour: this.colour, ...(this.v && { v: this.v }), ...more });
    await this.until((s) => s.you || s.no || this.closed);
    return this;
  }
  /** Into a game's public lobby (the rooms with LOBBIES on): a seat, and in. `why` is said where there's none. */
  async lobby(game, more = {}) {
    const { id, why } = await (await this.r.ask("/seat", { ip: this.ip, method: "POST", body: JSON.stringify({ game, key: this.key }) })).json();
    this.id = id;
    this.why = why;
    return id ? this.join(id, more) : this;
  }
  /** The same by its letters. */
  async letters(letters, more = {}) {
    const { id, why } = await (await this.r.ask("/seat", { ip: this.ip, method: "POST", body: JSON.stringify({ letters, key: this.key }) })).json();
    this.id = id;
    this.why = why;
    return id ? this.join(id, more) : this;
  }
  send(m) {
    this.sent++;
    if (this.ws?.readyState === 1) this.ws.send(typeof m === "string" ? m : JSON.stringify(m));
  }
  async until(f, ms = 8000) {
    for (const t = Date.now(); Date.now() - t < ms; ) {
      if (f(this.s)) return true;
      await wait(10);
    }
    return false;
  }
  who(name) {
    return this.s.who.find((w) => w.name === name) ?? null;
  }
  drop() {
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}

const GAME = { event: "401873137", league: "football/nfl", mode: "live", starts: Date.now(), teams: [["Broncos", "0a2343"], ["Raiders", "3c4043"]] };
async function open(r, { mode = "live", ip = "10.0.0.1", name = "Sam", game = GAME, ...more } = {}) {
  const phone = new Phone(r, { ip, name, animal: "fox", ...more });
  const a = await r.ask("/open", { ip, method: "POST", body: JSON.stringify({ game: { ...game, mode }, key: phone.key }) });
  const { code, why } = await a.json();
  if (!code) throw Object.assign(new Error(`no room: ${why}`), { why, status: a.status });
  await phone.join(code);
  return { phone, code };
}
/** A question as a phone names one, good enough for a room (only a phone knows whether it's real). */
const breaks = [];
const body = (id, more = {}) => ({ id, kind: "drive", at: 1_800_000_000_000 + (breaks.includes(id) ? breaks.indexOf(id) : breaks.push(id) - 1) * 300_000, until: 1_900_000_000_000, text: "Do the Broncos score on this drive?", odds: { yes: 40, no: 60 }, make: {}, team: null, people: [], ...more });

module.exports = { rooms, Phone, open, body, wait, GAME, PAGE };
