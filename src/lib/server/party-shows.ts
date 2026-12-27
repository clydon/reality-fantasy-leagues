import FRONT from "@/front2/shows.json";
import IDS from "@/front2/tv-ids.json";
import { comingUp, type NextKind, type NextShow, type Starting } from "@/lib/game/on-next";
import { sameShow } from "@/lib/game/listing";
import { pool } from "./db";
import { listingsWeek } from "./tv-listings";

// What's coming up in competition and reality, for the door of gameyourshow.com/play (src/app/api/party/shows): the same for everybody, and nothing of anybody's in it. This week's episodes are
// Home's own list (tv-listings.ts, read by the daily job). The seasons that start are ours, for a show that's set up, and the front page's list for the rest (docs/FRONT-SHOWS.md: dates that have
// been said, and none that hasn't). How well known a show is goes by its place on that list. A picture is the front page's own, which the party's page has beside it; one it hasn't goes in the
// answer, small, so that page still shows no picture but its own (scripts/server/Caddyfile).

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

type Front = { key: string; name: string; kind: string; seasons?: { n: number; from: string }[]; art?: { poster?: string } };
const KINDS: Record<string, NextKind> = { competition: "competition", baking: "competition", reality: "reality", dating: "reality" };
/** The front page's shows of these two kinds, best known first. */
const LIST = (FRONT.shows as unknown as Front[]).filter((s) => KINDS[s.kind]).map((s, i) => ({ ...s, i, id: (IDS as Record<string, number>)[s.key] ?? null }));
/** A day with no hour: noon where the US networks are, which is that day anywhere here. */
const noon = (day: string) => Date.parse(`${day}T17:00:00Z`);

async function read(now: number): Promise<NextShow[]> {
  const [{ listings }, { rows }] = await Promise.all([
    listingsWeek(new Date(now)),
    // The season that's on or coming, of a show that's set up here; when it starts, by its own clock.
    pool.query<{ tvmaze: number; name: string; kind: string; type: string | null; id: string; n: number | null; day: string | null; at: Date | null }>(
      `SELECT s.tvmaze_id AS tvmaze, s.name, s.kind, s.listing->>'type' AS type, ss.id, ss.season_number AS n, ss.premiere_date::text AS day,
              CASE WHEN ss.air_time IS NOT NULL THEN (ss.premiere_date + ss.air_time) AT TIME ZONE ss.air_tz END AS at
         FROM shows s JOIN show_seasons ss ON ss.show_id = s.id
        WHERE s.tvmaze_id IS NOT NULL AND s.set_up_at IS NOT NULL AND s.archived IS NOT TRUE AND s.sports_league IS NULL ORDER BY ss.season_number DESC NULLS LAST`
    ),
  ]);
  const onList = (id: number, x: { name: string; country?: string | null }) => LIST.find((s) => (s.id ? s.id === id : sameShow(s.name, { name: x.name, country: x.country ?? null })));
  const known = new Map<number, number>();
  const keys = new Map<number, string>();
  const note = (id: number, s: (typeof LIST)[number] | undefined) => {
    if (!s) return;
    known.set(id, s.i);
    if (s.art?.poster) keys.set(id, s.key);
  };
  for (const l of listings) if (l.pick) note(l.tvmazeId, onList(l.tvmazeId, l));
  const starting: Starting[] = [];
  const ours = new Set<number>();
  for (const r of rows) {
    ours.add(r.tvmaze);
    note(r.tvmaze, onList(r.tvmaze, r));
    const kind: NextKind | null = r.kind === "competition" ? "competition" : /reality/i.test(r.type ?? "") ? "reality" : null;
    if (kind && r.day) starting.push({ tvmazeId: r.tvmaze, name: r.name, kind, at: r.at?.getTime() ?? noon(r.day), any: !r.at });
  }
  for (const s of LIST) {
    // (One we have goes by ours. One the listings have no number for goes by its place, and is nobody else.)
    const id = s.id ?? listings.find((l) => l.pick && onList(l.tvmazeId, l) === s)?.tvmazeId ?? rows.find((r) => onList(r.tvmaze, r) === s)?.tvmaze ?? -1 - s.i;
    if (ours.has(id)) continue;
    note(id, s);
    for (const x of s.seasons ?? []) starting.push({ tvmazeId: id, name: s.name, kind: KINDS[s.kind], at: noon(x.from), any: true });
  }
  const next = comingUp({ week: listings, starting, known, now });
  return Promise.all(
    next.map(async (c) => {
      const mine = rows.filter((r) => r.tvmaze === c.tvmazeId);
      const key = keys.get(c.tvmazeId) ?? null;
      return { name: c.name, kind: c.kind, at: c.at, any: c.any, starts: c.starts, season: (mine.find((r) => r.n === c.n) ?? mine[0])?.id ?? null, key, art: key ? null : await artOf(c.art) };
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
