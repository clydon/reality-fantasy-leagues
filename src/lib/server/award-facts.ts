import { checkedScene, musicFrom, personFrom, personIn, personNamed, sceneIsTheirs, workFrom, workNamed } from "@/lib/game/awards/facts.js";
import { plain } from "@/lib/game/awards/names.js";
import { pool } from "./db";
import { latestBegun, seasonSchedules } from "./schedule";
import { askTmdb, tmdbOn } from "./show-art";

// What each nominee knows about itself (docs/PLAN-award-shows.md, section 3; the pure half is src/lib/game/awards/facts.js): fetched free by a program once a ceremony's list is in, a few at a time,
// and kept as one card a person or a thing for every award show they're ever in (award_facts). It asks:
//
//   Wikipedia and Wikidata   which film, show or person TMDB calls by what number, from the nominee's own link on the ceremony's page. No key. So nobody's ever found by name when there's a number
//   TMDB                     pictures, the trailer, its scenes, who's in it, what somebody's known from, where to watch (JustWatch's, credited). Kept five months, then asked again
//   Apple's search           a song's or an album's cover, thirty seconds of it, and its page. No key, and twenty asks a minute at most
//   YouTube's oEmbed         whether a scene is there, may be played in a page, and whose it is. No key
//
// A nominee nobody knows stays a name: nothing waits for this, and one that wasn't found is tried again the next day. A scene is settled before the night and then left alone.

const UA = { "User-Agent": "GameYourShow/1.0 (https://gameyourshow.com)" };
const TIMEOUT_MS = 8000;
/** TMDB's data may be kept six months: asked again a little before. */
const KEPT_DAYS = 150;
/** Apple's limit is about twenty a minute. */
const APPLE_EVERY_MS = 3200;

async function get<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}
/** A few at once, each on its own: one that fails is only its own. */
async function each<T>(list: T[], atOnce: number, fn: (x: T) => Promise<void>): Promise<void> {
  let i = 0;
  const go = async () => {
    while (i < list.length) await fn(list[i++]).catch((e) => console.error("[award-facts]", (e as Error).message));
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, list.length) }, go));
}

type K = "movie" | "tv";
interface Numbers {
  movie?: number;
  tv?: number;
  person?: number;
}
/** TMDB's numbers for these pages, through Wikidata (P4947 a film, P4983 a show, P4985 a person). */
async function numbersOf(pages: string[]): Promise<Map<string, Numbers>> {
  const out = new Map<string, Numbers>();
  const all = [...new Set(pages.filter(Boolean))];
  for (let i = 0; i < all.length; i += 50) {
    const some = all.slice(i, i + 50);
    const got = await get<{ query?: { normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[]; pages?: { title: string; pageprops?: { wikibase_item?: string } }[] } }>(
      `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", prop: "pageprops", ppprop: "wikibase_item", titles: some.join("|") })}`
    );
    const moved = new Map([...(got?.query?.normalized ?? []), ...(got?.query?.redirects ?? [])].map((r) => [r.from, r.to]));
    const item = new Map((got?.query?.pages ?? []).flatMap((p) => (p.pageprops?.wikibase_item ? [[p.title, p.pageprops.wikibase_item] as const] : [])));
    const q = new Map<string, string>();
    for (const t of some) {
      let to = t;
      for (let n = 0; n < 3 && moved.has(to); n++) to = moved.get(to)!;
      if (item.has(to)) q.set(t, item.get(to)!);
    }
    const ids = [...new Set(q.values())];
    if (!ids.length) continue;
    const said = await get<{ entities?: Record<string, { claims?: Record<string, { mainsnak?: { datavalue?: { value?: unknown } } }[]> }> }>(
      `https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: "wbgetentities", format: "json", props: "claims", ids: ids.join("|") })}`
    );
    const num = (id: string, p: string) => Number(said?.entities?.[id]?.claims?.[p]?.[0]?.mainsnak?.datavalue?.value) || undefined;
    for (const [t, id] of q) out.set(t, { movie: num(id, "P4947"), tv: num(id, "P4983"), person: num(id, "P4985") });
  }
  return out;
}

const WORK = (k: K) => `append_to_response=videos,credits,${k === "tv" ? "aggregate_credits," : ""}images,external_ids,watch/providers&include_image_language=en,null`;
// What TMDB sends is read by facts.js, which takes nothing in it for granted.
type Raw = Record<string, unknown>;
const rawWork = (k: K, id: number) => askTmdb<Raw>(`/${k}/${id}?${WORK(k)}`);
const rawPerson = (id: number) => askTmdb<Raw>(`/person/${id}?append_to_response=combined_credits,external_ids`);

async function keep(key: string, data: unknown): Promise<void> {
  await pool.query("INSERT INTO award_facts (key, data) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET data = $2, fetched_at = now()", [key, JSON.stringify(data)]);
}

interface Row {
  award_key: string;
  key: string;
  kind: string | null;
  name: string;
  for_what: string;
  who: string;
  link: string | null;
  for_link: string | null;
  scene_asked: string | null;
  scene: unknown;
}
/** Kinds TMDB has a page for, and nothing else. */
const ON_TMDB = new Set(["film", "show"]);

/** A scene that's surely theirs: the one ChatGPT found if it passes, else one of the film's own. Each is asked of YouTube before it's ever shown. */
async function sceneFor(asked: string | null, who: { name: string; part: string; from: string }, scenes: { youtube: string; title: string }[]) {
  const check = async (id: string) => checkedScene(id, await get<{ title?: string; author_name?: string }>(`https://www.youtube.com/oembed?${new URLSearchParams({ format: "json", url: `https://www.youtube.com/watch?v=${id}` })}`), who);
  const first = asked ? await check(asked) : null;
  if (first) return first;
  for (const s of scenes.filter((x) => sceneIsTheirs(x.title, who)).slice(0, 3)) {
    const ok = await check(s.youtube);
    if (ok) return ok;
  }
  return null;
}

/** When each season was last gone through, on this server: one that stays undone isn't gone back to at once. */
const tried = new Map<string, number>();
const REST_MS = 10 * 60_000;
/** The season somebody follows with nominees still to be looked up, the soonest first; null for none. */
export async function factsDue(): Promise<string | null> {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE s.kind = 'awards' AND NOT s.archived AND EXISTS (SELECT 1 FROM award_nominees n WHERE n.season_id = ss.id AND n.state = 'in' AND ${TO_LOOK_UP})
      ORDER BY ss.status = 'completed', ss.premiere_date LIMIT 20`
  );
  return rows.find((r) => Date.now() - (tried.get(r.id) ?? 0) > REST_MS)?.id ?? null;
}
/** Never looked up, or looked up in vain yesterday for a night still to come. */
const TO_LOOK_UP = "(n.facts_at IS NULL OR (n.fact IS NULL AND n.work_fact IS NULL AND n.facts_at < now() - interval '20 hours' AND ss.premiere_date >= current_date))";

let going: Promise<unknown> = Promise.resolve();
/** Every nominee of a season that hasn't been looked up, looked up. One season at a time on this server. How many were, and how many have a picture. */
export function fillAwardFacts(seasonId: string, o: { budgetMs?: number } = {}): Promise<{ looked: number; known: number }> {
  const next = going.then(
    () => fill(seasonId, o.budgetMs ?? 240_000),
    () => fill(seasonId, o.budgetMs ?? 240_000)
  );
  going = next.catch(() => undefined);
  return next;
}
async function fill(seasonId: string, budgetMs: number): Promise<{ looked: number; known: number }> {
  tried.set(seasonId, Date.now());
  const t0 = Date.now();
  const late = () => Date.now() - t0 > budgetMs;
  const { rows } = await pool.query<Row & { year: number }>(
    `SELECT n.award_key, n.key, a.kind, n.name, n.for_what, n.who, n.link, n.for_link, n.scene_asked, n.scene, COALESCE(extract(year FROM ss.premiere_date)::int, ss.season_number) AS year
       FROM award_nominees n JOIN season_awards a ON a.season_id = n.season_id AND a.key = n.award_key JOIN show_seasons ss ON ss.id = n.season_id
      WHERE n.season_id = $1 AND n.state = 'in' AND ${TO_LOOK_UP} ORDER BY a.position`,
    [seasonId]
  );
  if (!rows.length) return { looked: 0, known: 0 };
  const began = latestBegun((await seasonSchedules([seasonId], new Date())).get(seasonId)) > 0;
  const numbers = tmdbOn() ? await numbersOf(rows.flatMap((r) => [r.link, r.for_link].filter((x): x is string => !!x))) : new Map<string, Numbers>();

  // What each is from, or is: one film, however many awards it's up for.
  interface Work {
    name: string;
    links: Set<string>;
    kind: string | null;
    key?: string;
    raw?: Raw;
    scenes: { youtube: string; title: string }[];
  }
  const works = new Map<string, Work>();
  const workOf = new Map<Row, Work>();
  for (const r of rows) {
    const isOne = r.kind !== "person" && r.kind !== "song" && r.kind !== "album";
    const name = isOne ? (ON_TMDB.has(r.kind ?? "") ? r.name : "") : r.for_what;
    if (!name) continue;
    const w = works.get(plain(name)) ?? { name, links: new Set<string>(), kind: isOne ? r.kind : null, scenes: [] };
    const link = isOne ? r.link : r.for_link;
    if (link) w.links.add(link);
    works.set(plain(name), w);
    workOf.set(r, w);
  }
  if (tmdbOn())
    await each([...works.values()], 5, async (w) => {
      if (late()) return;
      const n = [...w.links].map((l) => numbers.get(l)).find((x) => x?.movie || x?.tv);
      let hit: { k: K; id: number } | null = n?.movie ? { k: "movie", id: n.movie } : n?.tv ? { k: "tv", id: n.tv } : null;
      if (!hit) {
        const found = await askTmdb<{ results?: unknown[] }>(`/search/multi?include_adult=false&query=${encodeURIComponent(w.name)}`);
        hit = workNamed(found?.results ?? [], w.name, { year: rows[0].year, kind: w.kind }) as typeof hit;
      }
      const raw = hit && (await rawWork(hit.k, hit.id));
      const data = raw && workFrom(hit!.k, raw);
      if (!data) return;
      w.key = `tmdb:${hit!.k}:${hit!.id}`;
      w.raw = raw;
      w.scenes = data.scenes;
      await keep(w.key, data);
    });

  const people = new Map<number, Promise<string | null>>();
  const person = (id: number) => {
    if (!people.has(id))
      people.set(
        id,
        (async () => {
          const key = `tmdb:person:${id}`;
          const { rowCount } = await pool.query(`SELECT 1 FROM award_facts WHERE key = $1 AND fetched_at > now() - interval '${KEPT_DAYS} days'`, [key]);
          if (rowCount) return key;
          const data = personFrom(await rawPerson(id));
          if (!data) return null;
          await keep(key, data);
          return key;
        })().catch(() => null)
      );
    return people.get(id)!;
  };
  let looked = 0;
  let known = 0;
  const done = async (r: Row, fact: string | null, work: string | null, scene: unknown) => {
    looked++;
    if (fact || work) known++;
    // (A scene's settled before the night: one that's in is never changed once it's begun.)
    await pool.query(
      `UPDATE award_nominees SET fact = $4, work_fact = $5, scene = CASE WHEN $7 AND scene IS NOT NULL THEN scene ELSE $6::jsonb END, facts_at = now() WHERE season_id = $1 AND award_key = $2 AND key = $3`,
      [seasonId, r.award_key, r.key, fact, work, scene ? JSON.stringify(scene) : null, began]
    );
  };
  const music = rows.filter((r) => r.kind === "song" || r.kind === "album");
  await each(rows.filter((r) => !music.includes(r)), 5, async (r) => {
    if (late()) return;
    const w = workOf.get(r);
    if (r.kind !== "person") return done(r, w?.key ?? null, w?.key ?? null, null);
    const inIt = w?.raw ? personIn(w.raw, r.name) : null;
    let id = (r.link && numbers.get(r.link)?.person) || inIt?.id || null;
    // (By name alone only somebody who's one person, and never two names at once.)
    if (!id && tmdbOn() && !/,| and | & /i.test(r.name)) id = personNamed((await askTmdb<{ results?: unknown[] }>(`/search/person?query=${encodeURIComponent(r.name)}`))?.results ?? [], r.name);
    const acting = !!inIt?.part;
    const scene = acting || r.scene_asked ? await sceneFor(r.scene_asked, { name: r.name, part: inIt?.part ?? "", from: r.for_what }, acting ? (w?.scenes ?? []) : []) : null;
    await done(r, id ? await person(id) : null, w?.key ?? null, scene);
  });
  for (const r of music) {
    if (late()) break;
    const began = Date.now();
    const album = r.kind === "album";
    const found = await get<{ results?: unknown[] }>(`https://itunes.apple.com/search?${new URLSearchParams({ media: "music", entity: album ? "album" : "song", limit: "15", term: `${r.name} ${r.who || r.for_what}`.slice(0, 200) })}`);
    const data = musicFrom(found?.results ?? [], { name: r.name, who: r.for_what ? "" : r.who, from: r.for_what, album });
    const key = data?.apple ? `apple:${data.is}:${data.apple}` : null;
    if (key) await keep(key, data);
    await done(r, key, workOf.get(r)?.key ?? null, null);
    await new Promise((go) => setTimeout(go, Math.max(0, APPLE_EVERY_MS - (Date.now() - began))));
  }
  return { looked, known };
}

/** Cards about to be six months old, asked again if somebody's still on one and dropped if nobody is. A few a day: the daily listings job's. */
export async function refreshAwardFacts(most = 60): Promise<number> {
  await pool.query(`DELETE FROM award_facts f WHERE fetched_at < now() - interval '${KEPT_DAYS} days' AND NOT EXISTS (SELECT 1 FROM award_nominees n WHERE n.fact = f.key OR n.work_fact = f.key)`);
  const { rows } = await pool.query<{ key: string }>(`SELECT key FROM award_facts WHERE fetched_at < now() - interval '${KEPT_DAYS} days' AND key LIKE 'tmdb:%' ORDER BY fetched_at LIMIT $1`, [most]);
  let n = 0;
  if (tmdbOn())
    await each(rows, 3, async ({ key }) => {
      const [, k, id] = key.split(":");
      const data = k === "person" ? personFrom(await rawPerson(Number(id))) : workFrom(k as K, await rawWork(k as K, Number(id)));
      if (!data) return;
      await keep(key, data);
      n++;
    });
  // One TMDB wouldn't answer for is gone before the six months are up, whoever's on it: they're a name again till it does.
  await pool.query("DELETE FROM award_facts WHERE key LIKE 'tmdb:%' AND fetched_at < now() - interval '178 days'");
  return n;
}
