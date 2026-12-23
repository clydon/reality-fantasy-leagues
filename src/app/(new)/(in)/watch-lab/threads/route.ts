import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/server/api-route";
import { requireAuth } from "@/lib/server/auth-helpers";
import { HttpError, pool } from "@/lib/server/db";
import { threadIdOf } from "@/lib/server/reddit";

// The watch along lab's threads to add (src/new/dev/watch-lab): local development only, read from Reddit itself, nothing written.
//   GET ?subs=a,b            what people are commenting in there now, busiest first (comments since it was posted, an hour)
//   GET ?subs=a,b&q=words    those subreddits' threads with those words
//   GET ?link=               the thread a link names: { thread } or why not
//   GET ?ids=a,b             how many comments of each are kept here: { counts }

type Post = { id: string; title: string; subreddit: string; num_comments: number; created_utc: number; permalink: string; stickied?: boolean };
const shape = (p: Post) => ({ id: p.id, sub: p.subreddit, title: p.title, count: p.num_comments, at: p.created_utc * 1000, url: `https://www.reddit.com${p.permalink}` });

let token: { t: string; until: number } | null = null;
async function ask(path: string): Promise<{ data?: { children?: { data: Post }[] } }> {
  const agent = process.env.REDDIT_USER_AGENT ?? "web:gameyourshow:0.1";
  if (!token || token.until < Date.now()) {
    const r = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${process.env.REDDIT_CLIENT_ID}:`).toString("base64")}`, "User-Agent": agent, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "https://oauth.reddit.com/grants/installed_client", device_id: "DO_NOT_TRACK_THIS_DEVICE" }),
    });
    token = { t: ((await r.json()) as { access_token: string }).access_token, until: Date.now() + 45 * 60_000 };
  }
  const r = await fetch(`https://oauth.reddit.com${path}`, { headers: { Authorization: `Bearer ${token.t}`, "User-Agent": agent } });
  if (!r.ok) throw new HttpError(502, "Reddit didn't answer.");
  return r.json();
}

export const GET = apiRoute(async (req) => {
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.get("host") || "")) throw new HttpError(404, "Not found");
  await requireAuth(req);
  const q = new URL(req.url).searchParams;
  const ids = (q.get("ids") ?? "").split(",").filter(Boolean);
  if (ids.length) {
    const { rows } = await pool.query("SELECT thread_id, count(*)::int AS n FROM reddit_comments WHERE thread_id = ANY($1) GROUP BY 1", [ids]);
    return NextResponse.json({ counts: Object.fromEntries(rows.map((r) => [r.thread_id, r.n])) });
  }
  const link = q.get("link");
  if (link) {
    const id = await threadIdOf(link);
    if (!id) return NextResponse.json({ thread: null, why: "That link doesn't go to a Reddit thread." });
    const p = (await ask(`/api/info?id=t3_${id}&raw_json=1`)).data?.children?.[0]?.data;
    return NextResponse.json(p ? { thread: shape(p), why: null } : { thread: null, why: "Reddit has no thread at that link." });
  }
  const subs = (q.get("subs") ?? "").split(",").filter((s) => /^\w{2,24}$/.test(s)).slice(0, 4);
  const words = q.get("q")?.trim();
  const path = (s: string) => (words ? `/r/${s}/search?${new URLSearchParams({ q: words, restrict_sr: "1", sort: "relevance", t: "month", limit: "15", raw_json: "1" })}` : `/r/${s}/hot?limit=25&raw_json=1`);
  const posts = (await Promise.all(subs.map((s) => ask(path(s)).catch(() => null)))).flatMap((x) => x?.data?.children?.map((c) => shape(c.data)) ?? []);
  const rate = (p: { count: number; at: number }) => p.count / Math.max(1, (Date.now() - p.at) / 3_600_000);
  return NextResponse.json({ threads: posts.filter((p) => p.count > 0).sort((a, b) => (words ? 0 : rate(b) - rate(a))).slice(0, 8) });
});
