// A phone's own half of notifications (src/lib/push-client.ts): a sign-up made with a key we no longer have is made again as the app
// opens, quietly, and nothing is called on that isn't. A made-up browser and server; nothing is sent anywhere. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const TODAY = Buffer.from([4, 1, 2, 3, 250]);
const OLD = Buffer.from([4, 9, 9, 9, 9]);
const bytes = (b) => new Uint8Array(b).buffer;

/** A phone, opened: `key` is what its sign-up was made with (null: the browser won't say; undefined: it isn't signed up). */
function phone({ key, permission = "granted", online = true, kept = {}, server = {} } = {}) {
  const calls = [];
  let n = 0;
  const p = { sub: null, calls, server, kept, asked: 0 };
  const make = (k, endpoint) => ({
    endpoint,
    options: { applicationServerKey: k === null ? null : bytes(k) },
    toJSON: () => ({ endpoint, keys: { p256dh: "k", auth: "a" } }),
    async unsubscribe() {
      calls.push(`let go ${endpoint}`);
      p.sub = null;
      return true;
    },
  });
  if (key !== undefined) p.sub = make(key, "https://push.example/old");
  const pushManager = {
    getSubscription: async () => p.sub,
    async subscribe(o) {
      if (server.noService) throw new Error("push service unreachable");
      calls.push("signed up");
      return (p.sub = make(Buffer.from(o.applicationServerKey), `https://push.example/new${++n}`));
    },
  };
  const registration = { pushManager };
  const Notification = { permission, requestPermission: async () => (p.asked++, (Notification.permission = "granted")) };
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = TODAY.toString("base64url");
  const nav = { onLine: online, userAgent: "", serviceWorker: { getRegistration: async () => registration, ready: Promise.resolve(registration) } };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: nav });
  Object.assign(globalThis, {
    window: globalThis,
    PushManager: class {},
    Notification,
    localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), removeItem: (k) => void delete kept[k] },
    fetch: async (url, init) => {
      const body = JSON.parse(init.body);
      calls.push([init.method, body.endpoint.split("/").pop(), body.replaces?.split("/").pop() ?? null, !!body.quiet]);
      if (server.fails) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, json: async () => ({ ok: true, ...(server.off && { off: true }) }) };
    },
  });
  // A fresh open: the module anew.
  const jiti = require("jiti")(__filename, { moduleCache: false, requireCache: false, alias: { "@": path.join(__dirname, "..", "src") } });
  Object.assign(p, jiti("../src/lib/push-client.ts"));
  return p;
}

test("signed up with the old key: off until it's made again, then on, and the server forgets the old address", async () => {
  const p = phone({ key: OLD });
  assert.equal(await p.isThisDeviceSubscribed(), false, "Settings doesn't say on for a phone nothing reaches");
  await Promise.all([p.renewPushOnThisDevice("me"), p.renewPushOnThisDevice("me")]);
  assert.deepEqual(p.calls, ["let go https://push.example/old", "signed up", ["POST", "new1", "old", true]], "once an open");
  assert.equal(await p.isThisDeviceSubscribed(), true);
  assert.equal(p.asked, 0, "nothing's asked");
  assert.deepEqual(p.kept, {});
});

test("nothing for a phone that's fine, that won't say, that isn't signed up, or that isn't let", async () => {
  for (const [what, o, on] of [
    ["today's key", { key: TODAY }, true],
    ["a browser that won't say", { key: null }, true],
    ["turned off", {}, false],
    ["permission not given", { key: OLD, permission: "default" }, false],
    ["blocked", { key: OLD, permission: "denied" }, false],
    ["no signal", { key: OLD, online: false }, false],
  ]) {
    const p = phone(o);
    await p.renewPushOnThisDevice("me");
    assert.deepEqual([p.calls, p.asked], [[], 0], what);
    assert.equal(await p.isThisDeviceSubscribed(), on, what);
  }
});

test("turned off from another phone: it stays off", async () => {
  const p = phone({ key: OLD, server: { off: true } });
  await p.renewPushOnThisDevice("me");
  assert.equal(p.sub, null);
  assert.deepEqual(p.kept, {});
  assert.equal(await p.isThisDeviceSubscribed(), false);
});

test("cut short: not called on till the server knows, and the next open finishes it", async () => {
  for (const server of [{ fails: true }, { noService: true }]) {
    const p = phone({ key: OLD, server });
    await p.renewPushOnThisDevice("me");
    assert.equal(await p.isThisDeviceSubscribed(), false);
    const next = phone({ kept: p.kept });
    await next.renewPushOnThisDevice("me");
    assert.deepEqual(next.calls, ["signed up", ["POST", "new1", "old", true]]);
    assert.equal(await next.isThisDeviceSubscribed(), true);
  }
  const p = phone({ key: OLD, server: { noService: true } });
  await p.renewPushOnThisDevice("me");
  await p.disablePushOnThisDevice();
  const next = phone({ kept: p.kept });
  await next.renewPushOnThisDevice("me");
  assert.deepEqual(next.calls, [], "turned off in between: that's the end of it");
  const other = phone({ kept: { "gys.push.renewing": JSON.stringify({ id: "me", from: "https://push.example/old" }) } });
  await other.renewPushOnThisDevice("somebody else");
  assert.deepEqual(other.calls, [], "nor for whoever signs in next");
});

test("turning it on by hand makes an old sign-up again, and keeps one that's fine", async () => {
  let p = phone({ key: OLD });
  await p.enablePushOnThisDevice();
  assert.deepEqual(p.calls, ["let go https://push.example/old", "signed up", ["POST", "new1", "old", false]]);
  assert.equal(await p.isThisDeviceSubscribed(), true);
  p = phone({ key: TODAY });
  await p.enablePushOnThisDevice();
  assert.deepEqual(p.calls, [["POST", "old", null, false]]);
});
