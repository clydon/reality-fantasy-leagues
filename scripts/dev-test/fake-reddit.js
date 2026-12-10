// Dev-only: a stand-in for Reddit (src/lib/server/reddit.ts), so a check can run the live view's Reddit line and room (docs/PLAN-live-
// view.md slices 3-4) without the real one. One origin answers both of Reddit's hosts, as reddit.ts asks them with a base:
//   POST /api/v1/access_token          { access_token, expires_in }, whatever's sent
//   GET  /r/:sub/search                that subreddit's threads, newest first, as Reddit's search lists them (not a thread with
//                                      `unsearched: true`: Reddit's search lags a new post)
//   GET  /r/:sub/hot                   that subreddit's front page: its `pinned` threads first, then the rest, newest first
//   GET  /api/info?id=t3_ID            a thread by its id (a pasted link's), or an empty listing
//   GET  /comments/:id                 [the thread, its comments newest first, or oldest with sort=old (up to `limit`, at most
//                                      `maxLimit`; the rest in a "more" stub)], each with created_utc, score, body,
//                                      permalink; only those posted by `upTo()` (a replay's moment: a comment isn't there before it's
//                                      written)
// Names start "ZT"; nothing here is anyone's.
//
//   const reddit = await require("./fake-reddit").start({ threads: [{ sub, id, title, created }], comments: { [id]: [{ id, at, score,
//                                      body, author? }] }, upTo: () => ms });
//   GET  /api/morechildren             { json: { data: { things } } }: the comments a "more" stub listed, up to 100 at a time
//   reddit.url (the x-gys-reddit header's value), reddit.asked (each path asked), await reddit.close()
const http = require("http");

async function start(opts = {}) {
  // maxLimit: at most this many comments a read (Reddit's is 500 for a thread, 100 newest), the rest of the top level listed in a
  // "more" stub, as Reddit does, for /api/morechildren.
  const r = { url: null, asked: [], threads: opts.threads || [], comments: opts.comments || {}, upTo: opts.upTo || (() => Infinity), maxLimit: opts.maxLimit || 500 };
  const comment = (t, c) => ({ kind: "t1", data: { id: c.id, body: c.body, created_utc: c.at / 1000, score: c.score, permalink: `/r/${t.sub}/comments/${t.id}/zt/${c.id}/`, subreddit: t.sub, author: c.author || "zt_fan", parent_id: `t3_${t.id}` } });
  const json = (res, code, body) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    r.asked.push(u.pathname);
    if (req.method === "POST" && u.pathname === "/api/v1/access_token") return json(res, 200, { access_token: "zt-token", token_type: "bearer", expires_in: 86400, scope: "*" });
    const post = (t) => ({ kind: "t3", data: { id: t.id, title: t.title, created_utc: t.created / 1000, permalink: `/r/${t.sub}/comments/${t.id}/zt/`, subreddit: t.sub, stickied: !!t.pinned } });
    let m = /^\/r\/([^/]+)\/(search|hot)$/.exec(u.pathname);
    if (m) {
      const sub = decodeURIComponent(m[1]).toLowerCase();
      const list = r.threads
        .filter((t) => t.sub.toLowerCase() === sub && (m[2] === "hot" || !t.unsearched))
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
      // sort=new (newest first, the default) or sort=old (oldest first: the reader's one read of a thread nobody watched live).
      const old = u.searchParams.get("sort") === "old";
      const all = (r.comments[t.id] || []).filter((c) => c.at <= upTo).sort((a, b) => (old ? a.at - b.at : b.at - a.at));
      const list = all.slice(0, limit);
      const rest = all.slice(limit).map((c) => c.id);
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
      const things = (r.comments[t.id] || []).filter((c) => ids.has(c.id)).sort((a, b) => a.at - b.at).map((c) => comment(t, c));
      return json(res, 200, { json: { errors: [], data: { things } } });
    }
    json(res, 404, { error: 404 });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  r.url = `http://127.0.0.1:${server.address().port}`;
  r.close = () => new Promise((ok) => server.close(() => ok()));
  return r;
}

module.exports = { start };
