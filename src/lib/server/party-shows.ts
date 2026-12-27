import { onNext, type NextShow } from "@/lib/game/on-next";
import { pool } from "./db";
import { listingsWeek } from "./tv-listings";

// This week's competition and reality for the door of gameyourshow.com/play (src/app/api/party/shows): the same for everybody, and nothing of anybody's in it. What's on is Home's own list
// (tv-listings.ts, read by the daily job); where a tap goes is the show's page here, for one that's set up. Its picture goes in the answer, small, so the party's page still shows no picture but
// its own (scripts/server/Caddyfile).

const FRESH_MS = 5 * 60_000;
/** Drawn 62 by 88: two and a bit of that. */
const [WIDE, TALL] = [150, 212];
const ART_FROM = /^https:\/\/static\.tvmaze\.com\/[\w./-]+$/;
const ART_MAX = 12 * 1024;
/** Made small once while the server's up. One that couldn't be had is asked for again with the next answer. */
const small = new Map<string, string>();
const KEPT = 60;

async function artOf(url: string | null): Promise<string | null> {
  const from = url?.replace(/^http:/, "https:");
  if (!from || !ART_FROM.test(from)) return null;
  const had = small.get(from);
  if (had) return had;
  try {
    const r = await fetch(from, { signal: AbortSignal.timeout(4_000) });
    if (!r.ok) return null;
    const sharp = (await import("sharp")).default;
    const made = await sharp(Buffer.from(await r.arrayBuffer())).resize(WIDE, TALL, { fit: "cover", position: "top" }).webp({ quality: 58 }).toBuffer();
    if (made.length > ART_MAX) return null;
    const data = `data:image/webp;base64,${made.toString("base64")}`;
    if (small.size >= KEPT) small.delete(small.keys().next().value!);
    small.set(from, data);
    return data;
  } catch {
    return null;
  }
}

async function read(now: number): Promise<NextShow[]> {
  const shows = onNext((await listingsWeek(new Date(now))).listings, now);
  if (!shows.length) return [];
  // The season that's on, of a show that's set up here: the listing's own, else its newest.
  const { rows } = await pool.query<{ tvmaze: number; id: string; n: number | null }>(
    `SELECT s.tvmaze_id AS tvmaze, ss.id, ss.season_number AS n FROM shows s JOIN show_seasons ss ON ss.show_id = s.id
      WHERE s.tvmaze_id = ANY($1::int[]) AND s.set_up_at IS NOT NULL AND s.archived IS NOT TRUE ORDER BY ss.season_number DESC NULLS LAST`,
    [shows.map((l) => l.tvmazeId)]
  );
  return Promise.all(
    shows.map(async (l) => {
      const ours = rows.filter((r) => r.tvmaze === l.tvmazeId);
      return { name: l.name.replace(/\s*\([^)]*\)\s*$/, ""), kind: l.pick!.kind as NextShow["kind"], at: l.at, any: l.binge, network: l.network, season: (ours.find((r) => r.n === l.season) ?? ours[0])?.id ?? null, art: await artOf(l.art) };
    })
  );
}

let kept: { at: number; is: Promise<NextShow[]> } | null = null;
/** Asked for once in five minutes, however many are at the door. */
export function partyShows(now = Date.now()): Promise<NextShow[]> {
  if (kept && now - kept.at < FRESH_MS) return kept.is;
  const is = read(now);
  kept = { at: now, is };
  is.catch(() => kept?.is === is && (kept = null));
  return is;
}
