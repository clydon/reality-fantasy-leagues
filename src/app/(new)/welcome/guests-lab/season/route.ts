import { gzipSync } from "node:zlib";
import { NextResponse } from "next/server";
import showcase from "@/new/dev/guests-lab/showcase.json";
import { BUILT_IN_BLOCKS } from "@/lib/game/formats/blocks/index.js";
import { formatFor } from "@/lib/game/formats/index.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { callOffers, type CallAsk } from "@/lib/game/show-calls";
import { pool } from "@/lib/server/db";
import type { Beat, SeasonFile } from "@/new/dev/guests-lab/show";

// The guests lab's season file (docs/PLAN-guests.md, "The shows file"): what a room on a show's episode reads, and all it reads. Tonight's
// questions are the app's own (show-calls.ts callOffers, from the season's rulebook), so nothing here is a show's by hand but Survivor 49's
// three first tribes, which showcase.json (the old landing page’s own) doesn’t keep. Local development only; it reads, and writes nothing.

/** Survivor 49 as it began (its tribes were remade in Episode 4). */
const TRIBES: Record<string, string> = Object.fromEntries(
  Object.entries({ Kele: "Alex Annie Jake Jeremiah Nicole Sophi", Hina: "Jason Kristina Matt MC Sophie Steven", Uli: "Jawan Nate Rizo Sage Savannah Shannon" }).flatMap(([t, names]) => names.split(" ").map((n) => [n, t]))
);
/** How often somebody had played one by then: Episodes 2, 3, 7 and 8 of the nine before the tenth (the season's own results). */
const USUAL: Record<string, number> = { advantagesPlayed: 4 / 9 };

/** A segment's name as a cell has room for it: its last word goes when it only says what kind of thing it is. */
const short = (name: string) => name.replace(/\s+(challenge|competition|council|ceremony|vote|meeting)$/i, "");
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** The questions a room can answer for itself: who wins, who leaves, and one thing that may or may not happen. Each settles on one tap. */
function beatsOf(offers: CallAsk[], blocks: RulebookBlocks): Beat[] {
  const beats = offers
    .filter((o) => o.form === "wins" || o.form === "leaves")
    .sort((a, b) => blocks.segments.findIndex((s) => s.id === a.segment) - blocks.segments.findIndex((s) => s.id === b.segment))
    .map((o): Beat => ({ id: o.id, ask: o.question.replaceAll("'", "’"), label: o.form === "leaves" ? cap(o.question.replace(/^Who's | next|\?$/g, "")) : short(o.segmentName ?? ""), seg: o.segmentName ?? "", at: o.segmentAt ?? o.segmentName ?? "", how: o.answers === "groups" ? "group" : "one", out: o.form === "leaves", chance: null }));
  const any = offers.filter((o) => o.form === "anyone").sort((a, b) => (b.usual ?? 0) - (a.usual ?? 0) || Number(/play|shield/i.test(b.question)) - Number(/play|shield/i.test(a.question)))[0];
  if (any) {
    const twist = (blocks.twists as { id: string; oneIsCalled?: string }[]).find((t) => any.scoreMoment?.startsWith(t.id));
    // "an idol or advantage": a cell has room for the first of them, and it's the one people say.
    const it = cap((twist?.oneIsCalled ?? any.question).replace(/^an? /, "").split(" or ")[0]);
    // Said of tonight, before it has happened.
    beats.push({ id: any.id, ask: any.question.replace(/^Anyone (play|turn)ed /, "Does anyone $1 ").replace(/^Anyone got /, "Does anyone get "), label: it, seg: it, at: beats.findLast((x) => x.out)?.at ?? "", how: "yesNo", out: false, chance: any.usual != null ? Math.round(any.usual * 100) : null });
  }
  return beats;
}

export async function GET(req: Request) {
  const host = req.headers.get("host") || "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return new NextResponse(null, { status: 404 });
  const q = new URL(req.url).searchParams;
  const slug = q.get("show") === "traitors" ? "traitors" : "survivor";
  const ep = Math.max(1, Number(q.get("ep") ?? 10));
  const b = BUILT_IN_BLOCKS[slug] as unknown as { blocks: RulebookBlocks; aliases?: { events?: Record<string, string> } };
  let cast: SeasonFile["cast"];
  let groups: SeasonFile["groups"] = [];
  let season = 49;
  if (slug === "survivor") {
    const s = showcase.seasons.find((x) => x.slug === "survivor" && x.season === 49)!;
    const colours = s.tribes as Record<string, string>;
    const tribal = ep < 4;
    cast = s.cast.filter((c) => (c.exitEp ?? 99) >= ep).map((c) => {
      const first = c.name.split(" ")[0];
      const so = c.perEp.slice(0, ep - 1);
      return { n: c.name, s: first, p: c.photo, g: tribal ? TRIBES[first] : null, avg: so.length ? Math.round((so.reduce((a, x) => a + x, 0) / so.length) * 10) / 10 : null };
    });
    if (tribal) groups = ["Hina", "Kele", "Uli"].map((n) => ({ n, c: colours[n] }));
  } else {
    // Episode 1's: everybody, so there's nothing in it to spoil.
    season = 5;
    const { rows } = await pool.query<{ name: string; photo_url: string | null }>("select c.name, c.photo_url from season_cast c join show_seasons s on s.id = c.season_id join shows w on w.id = s.show_id where w.name = 'The Traitors (US)' and s.season_number = 5 order by c.sort_order, c.name");
    const firsts = rows.map((r) => r.name.split(" ")[0]);
    cast = rows.map((r, i) => ({ n: r.name, s: firsts.filter((x) => x === firsts[i]).length > 1 ? `${firsts[i]} ${r.name.split(" ").at(-1)![0]}` : firsts[i], p: r.photo_url, g: null, avg: null }));
  }
  const offers = callOffers({ blocks: b.blocks, episode: ep, lastEpisode: 13, phaseStarts: slug === "survivor" ? { merged: 7 } : {}, groups: groups.map((g) => g.n), scored: [], usual: { moments: slug === "survivor" ? USUAL : {} }, people: cast.length });
  const beats = beatsOf(offers, b.blocks);
  // A draft's points, for what a room's taps can say and nothing else: the show's own table's.
  const events = formatFor(slug).events as { id: string; defaultPoints: number | { shared: number } }[];
  const worth = (m: string) => {
    const e = events.find((x) => x.id === (b.aliases?.events?.[m] ?? m));
    return e ? (typeof e.defaultPoints === "number" ? e.defaultPoints : e.defaultPoints.shared) : null;
  };
  const pays = beats.flatMap((x) => {
    const m = x.out ? (b.blocks.waysOut as { id: string; cause?: unknown }[]).find((w) => (w.cause as { segment?: string } | undefined)?.segment === offers.find((o) => o.id === x.id)?.segment)?.id : x.how === "yesNo" ? offers.find((o) => o.id === x.id)?.scoreMoment : `${offers.find((o) => o.id === x.id)?.segment}Won`;
    const n = m ? worth(m) : null;
    return n == null ? [] : [{ beat: x.id, n }];
  });
  const file: SeasonFile = { show: b.blocks.show ?? "", season, ep, people: b.blocks.cast.plural ?? "people", group: groups.length ? (b.blocks.cast.groups?.singular ?? "team") : null, cast, groups, beats, pays };
  const text = JSON.stringify(file);
  return NextResponse.json({ ...file, size: { raw: text.length, sent: gzipSync(text).length } });
}
