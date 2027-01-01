// Dev-only: a stand-in for Reddit (src/lib/server/reddit.ts), so a check can run the live view's Reddit line and room (docs/PLAN-live-
// view.md slices 3-4) without the real one. One origin answers both of Reddit's hosts, as reddit.ts asks them with a base:
//   POST /api/v1/access_token          { access_token, expires_in }, whatever's sent
//   GET  /search                       every subreddit's threads, the most commented first (reddit.ts loudest)
//   GET  /r/:sub/search                that subreddit's threads, newest first, as Reddit's search lists them (not a thread with
//                                      `unsearched: true`: Reddit's search lags a new post; one with `needs: /.../`, only when the
//                                      words asked for match it)
//   GET  /r/:sub/hot                   that subreddit's front page: its `pinned` threads first, then the rest, newest first (not one
//                                      with `unlisted: true`)
//   GET  /api/info?id=t3_ID            a thread by its id (a pasted link's), or an empty listing
//   GET  /comments/:id                 [the thread, its comments newest first, or oldest with sort=old, or most upvoted with sort=top (up
//                                      to `limit`, at most `maxLimit`; the rest's ids in a "more" stub)], each with created_utc,
//                                      score, body, permalink; only those posted by `upTo()` (a replay's moment: a comment isn't there
//                                      before it's written)
//   GET  /api/morechildren             { json: { data: { things } } }: the comments a "more" stub listed, up to 100 at a time
// Names start "ZT"; nothing here is anyone's.
//
// As Reddit is (measured 2026-12-22): a comment's id is its moment (reddit.ts idTime), so each comment's `id` is made one as the
// stand-in starts, or as it's first listed when pushed later (`plainIds: true` leaves them as given: the counter they were until this
// autumn); and a "more" stub's ids aren't in the order they were posted but a heap's (each after its parent in the list).
//
//   const reddit = await require("./fake-reddit").start({ threads: [{ sub, id, title, created }], comments: { [id]: [{ id, at, score,
//                                      body, author?, edited? (when it was last changed) }] }, upTo: () => ms });
//   reddit.url (the x-gys-reddit header's value), reddit.asked (each path asked), reddit.read (each comment id asked for by
//   /api/morechildren), await reddit.close()
//   A thread's `comments` says how many it has on the listings (its own count when left out). reddit.comments[id].push(...) grows one.
//   reddit.slow = ms: every answer takes this long (Reddit's own take half a second to a second and a half).
//   reddit.fail = (path) => status: answer that instead (0: as usual). reddit.left = n: what Reddit says is left of its allowance.
const http = require("http");

/** reddit.ts's own (ID_START): the milliseconds an id counts from. */
const ID_START = 1_079_538_455_554;
let seq = 0;
const idOf = (at, n) => ((BigInt(Math.round(at) + ID_START) << 21n) + BigInt(n % 2_000_000)).toString(36);
const timedId = (at) => idOf(at, ++seq);
/** The list as a heap's array: heap order, never sorted. */
function heaped(list, before) {
  const h = [];
  for (const x of [...list].sort((a, b) => (a.id < b.id ? -1 : 1)).reverse()) {
    let i = h.push(x) - 1;
    for (let up; i && before(h[i], h[(up = (i - 1) >> 1)]); i = up) [h[i], h[up]] = [h[up], h[i]];
  }
  return h;
}

async function start(opts = {}) {
  // maxLimit: at most this many comments a read (Reddit's is 500 for a thread, 100 newest), the rest of the top level listed in a
  // "more" stub, as Reddit does, for /api/morechildren.
  const r = { url: null, asked: [], read: [], threads: opts.threads || [], comments: opts.comments || {}, upTo: opts.upTo || (() => Infinity), maxLimit: opts.maxLimit || 500, fail: () => 0, left: 900, slow: opts.slow || 0 };
  const timed = new WeakSet();
  const commentsOf = (id) => {
    const list = r.comments[id] || [];
    for (const c of opts.plainIds ? [] : list) {
      if (timed.has(c)) continue;
      c.id = timedId(c.at);
      timed.add(c);
    }
    return list;
  };
  Object.keys(r.comments).forEach(commentsOf);
  const comment = (t, c) => ({ kind: "t1", data: { id: c.id, body: c.body, created_utc: c.at / 1000, score: c.score, permalink: `/r/${t.sub}/comments/${t.id}/zt/${c.id}/`, subreddit: t.sub, author: c.author || "zt_fan", parent_id: `t3_${t.id}`, edited: c.edited ? c.edited / 1000 : false } });
  const json = (res, code, body) => {
    res.writeHead(code, { "Content-Type": "application/json", "x-ratelimit-remaining": String(r.left), "x-ratelimit-reset": "300", "x-ratelimit-used": String(1000 - r.left) });
    const say = () => res.end(JSON.stringify(body));
    if (r.slow) setTimeout(say, r.slow);
    else say();
  };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    r.asked.push(u.pathname);
    const bad = r.fail(u.pathname + u.search);
    if (bad) return json(res, bad, { error: bad });
    if (req.method === "POST" && u.pathname === "/api/v1/access_token") return json(res, 200, { access_token: "zt-token", token_type: "bearer", expires_in: 86400, scope: "*" });
    const post = (t) => ({ kind: "t3", data: { id: t.id, title: t.title, created_utc: t.created / 1000, permalink: `/r/${t.sub}/comments/${t.id}/zt/`, subreddit: t.sub, stickied: !!t.pinned, num_comments: t.comments ?? commentsOf(t.id).filter((c) => c.at <= r.upTo()).length } });
    if (u.pathname === "/search") return json(res, 200, { kind: "Listing", data: { children: r.threads.map(post).sort((x, y) => y.data.num_comments - x.data.num_comments) } });
    let m = /^\/r\/([^/]+)\/(search|hot)$/.exec(u.pathname);
    if (m) {
      const sub = decodeURIComponent(m[1]).toLowerCase();
      const list = r.threads
        .filter((t) => t.sub.toLowerCase() === sub && (m[2] === "hot" ? !t.unlisted : !t.unsearched && (!t.needs || t.needs.test(u.searchParams.get("q") || ""))))
        .sort((a, b) => (m[2] === "hot" ? Number(!!b.pinned) - Number(!!a.pinned) : 0) || b.created - a.created);
      return json(res, 200, { kind: "Listing", data: { children: list.map(post) } });
    }
    if (u.pathname === "/api/info") {
      const id = (u.searchParams.get("id") || "").replace(/^t3_/, "");
      const t = r.threads.find((x) => x.id === id);
      return json(res, 200, { kind: "Listing", data: { children: t ? [post(t)] : [] } });
    }
    m = /^\/comments\/([^/]+)$/.exec(u.pathname);
    if (m) {
      const t = r.threads.find((x) => x.id === m[1]);
      if (!t) return json(res, 404, { error: 404 });
      const limit = Math.min(r.maxLimit, Number(u.searchParams.get("limit") || 100));
      const upTo = r.upTo();
      // sort=new (newest first, the default), old (oldest first) or top (most upvoted first).
      const by = { old: (a, b) => a.at - b.at, top: (a, b) => b.score - a.score || a.at - b.at }[u.searchParams.get("sort")] ?? ((a, b) => b.at - a.at);
      const all = commentsOf(t.id).filter((c) => c.at <= upTo).sort(by);
      const list = all.slice(0, limit);
      const rest = heaped(all.slice(limit), (a, b) => by(a, b) < 0).map((c) => c.id);
      return json(res, 200, [
        { kind: "Listing", data: { children: [{ kind: "t3", data: { id: t.id, title: t.title, subreddit: t.sub } }] } },
        { kind: "Listing", data: { children: [...list.map((c) => comment(t, c)), ...(rest.length ? [{ kind: "more", data: { children: rest, parent_id: `t3_${t.id}`, count: rest.length } }] : [])] } },
      ]);
    }
    if (u.pathname === "/api/morechildren") {
      const link = (u.searchParams.get("link_id") || "").replace(/^t3_/, "");
      const t = r.threads.find((x) => x.id === link);
      const ids = new Set((u.searchParams.get("children") || "").split(",").slice(0, 100));
      if (!t) return json(res, 404, { error: 404 });
      r.read.push(...ids);
      const things = commentsOf(t.id).filter((c) => ids.has(c.id)).sort((a, b) => a.at - b.at).map((c) => comment(t, c));
      return json(res, 200, { json: { errors: [], data: { things } } });
    }
    json(res, 404, { error: 404 });
  });
  await require("./listen")(server);
  r.url = `http://127.0.0.1:${server.address().port}`;
  r.close = () => new Promise((ok) => server.close(() => ok()));
  return r;
}

module.exports = { start, idOf };
