"use client";

// Start a game's wall with no server up (scripts/dev-test/wall-shots.js): the app's own Start a game, opened on what its routes answered (scripts/dev-test/wall-world.js). Nothing's kept or sent.
//   ?w=<world>            which season it's on
//   &view=covers          every cover there is instead, at the wall's size; &size=wide|head for the other two, &sport=1 for a sport's, &from=24 for the ones after the first 24 (a picture has room for no more)
//   &view=night           the covers alone for one night, as they stand on a page of somebody else's (start/night-kinds.tsx); what's tapped is written over them
//   &couch=1|12           a couch of that many in place of theirs
//   &length=next|few      as a door that asked for it opens it; &ready=<kind>: straight onto one
//   &words=sure|choice|none|away|wait   what our describer said to words that were typed
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { baseById, BASES, baseSpec, pageFacts } from "@/lib/game/start-gallery/index.js";
import { SPORT_BASES } from "@/lib/game/start-gallery/sports.js";
import { KIND_ORDER } from "@/lib/game/start-gallery/wall.js";
import { jobKey, setJob } from "../../couch/gallery-bold/ai-jobs";
import { openStartGame, StartGameSheets } from "../../couch/start-game";
import type { CoverWorld } from "../../covers/cast";
import { Cover, COVER_H, type CoverSize } from "../../covers/cover";
import { CoverProvider } from "../../covers/parts";
import { seatsOf, useShowWorld } from "../../covers/use-world";
import type { Home, WizardOptions } from "../../data";
import type { CastStats } from "@/lib/game/cast-stats";
import { NightKinds } from "../../start/night-kinds";
import { useOn } from "../../start/use-on";
import { SessionProvider } from "../../session";
import { ToastHost } from "../../ui/toast";

interface World {
  seasonId: string;
  couchId: string;
  home: Home;
  wizard: WizardOptions;
  stats: CastStats;
  whatifs?: unknown;
}
/** A real game's own season, its players, and what adding it answered. */
interface Match {
  add: { seasonId: string };
  wizard: WizardOptions;
  make: unknown;
}
/** What the page asks of the server as it's used: the match's answers, a start that starts nothing. */
function stand(w: World, match: Match | null) {
  const real = window.fetch.bind(window);
  const say = (x: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } }));
  window.fetch = (u, o) => {
    const url = String(u instanceof Request ? u.url : u);
    if (!/^\/api\/|\/\/(localhost|127\.0\.0\.1)[^/]*\/api\//.test(url)) return real(u, o);
    if (/\/api\/sports\/add/.test(url) && match) return say(match.add);
    if (/\/api\/sports\/make/.test(url) && match) return say(match.make);
    if (match && url.includes(match.add.seasonId) && url.includes("/start")) return say(match.wizard);
    if (o?.method === "POST" && /\/start/.test(url)) return say({ leagueId: "lab", seasonId: w.seasonId, name: "Your game", from: 7, to: null, linked: false, told: 4, holdMs: 10_000 });
    return say({ error: "Nothing here answers that" }, 404);
  };
}
const FACES = ["fox", "bear", "rabbit", "panda", "owl", "tiger-face", "frog", "koala", "lion", "monkey-face", "penguin", "mouse-face"];
/** What our describer said to somebody's words, as each of its answers is. */
function said(w: World, how: string) {
  const pg = pageFacts(w.wizard.wizard!.page, {});
  const spec = (id: string) => baseSpec(baseById(id)!, { from: w.wizard.from, to: null }, pg);
  const job = { seasonId: w.seasonId, couchId: w.couchId, words: "pick two people each week, you lose if one goes home, and extra if somebody cries", started: Date.now(), ask: "lab" };
  const heard = { problems: [], waits: [], said: [], assumed: [], notes: [], botSummary: "", offers: { bots: null, moments: [] as { label: string }[] }, set: [] };
  const option = (id: string) => ({ base: id, name: baseById(id)!.name, plain: baseById(id)!.plain, state: "plays", spec: spec(id) });
  const result = {
    sure: { ...heard, state: "ok", spec: spec("lives"), name: "Last one standing", describe: { short: { title: "Last one standing", line: "" } }, ask: [{ question: "Count crying?", part: "newMoment", moment: { label: "Cries" }, options: [] }], cantYet: [{ what: "extra if somebody cries", why: "Nobody looks for that on this show yet.", newMoment: "Cries" }, { what: "a crown for the winner", why: "Games don’t have prizes yet." }], offers: { bots: null, moments: [{ label: "Cries" }] } },
    choice: { ...heard, state: "choice", spec: null, ask: [], cantYet: [], choices: ["pool", "lives", "norepeat"].map(option) },
    none: { state: "none", why: "" },
  }[how];
  setJob(jobKey(w.seasonId), { ...job, ...(how === "wait" ? { state: "wait" } : how === "away" ? { state: "error", error: { status: 503, message: "" } } : how === "used" ? { state: "error", error: { status: 429, message: "" } } : { state: "done", result: { id: "lab", result, seconds: 1, left: 3 } }) } as never);
}
/** The same season with another couch on it: as many people as asked for, the check's own page told so. */
function resized(w: World, n: number): World {
  const home = structuredClone(w.home);
  const couch = home.couches.find((c) => c.id === w.couchId)!;
  const [first] = couch.members;
  while (couch.members.length > n) couch.members.pop();
  if (!couch.members.some((m) => m.userId === home.user.id)) couch.members[0] = { ...first, userId: home.user.id, name: home.user.name };
  for (let i = couch.members.length; i < n; i++) couch.members.push({ ...first, userId: `z:${i}`, name: `Person ${i}`, face: `animal:${FACES[i % FACES.length]}`, colour: null } as never);
  const wizard = structuredClone(w.wizard);
  (wizard.wizard!.page.ctx as { couch?: number }).couch = n;
  wizard.couch = { ...wizard.couch, members: n };
  const b = wizard.wizard!.board;
  b.people = couch.members.map((m, i) => (m.userId === home.user.id ? { ...b.people[0], id: m.userId, name: m.name } : { id: m.userId ?? String(i), userId: m.userId, name: m.name, asked: true as const })).sort((a, z) => Number(!!z.you) - Number(!!a.you));
  return { ...w, home, wizard };
}

const SPORT: CoverWorld = {
  sport: true, art: null, gone: [], line: 47.5, stats: ["YDS", "TD", "REC"], scores: "TD?", couch: [],
  teams: [{ abbr: "MIN", color: "4f2683" }, { abbr: "DET", color: "0076b6" }],
  people: [["4262921", "Jefferson", "4f2683"], ["4429795", "Gibbs", "0076b6"], ["4429205", "Addison", "4f2683"], ["4374302", "St. Brown", "0076b6"], ["3042519", "Jones", "4f2683"], ["3046779", "Goff", "0076b6"], ["4433970", "McCarthy", "4f2683"], ["4430027", "LaPorta", "0076b6"]].map(([id, name, colour], i) => ({ name, colour, photo: `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=160&h=160&scale=crop`, points: 21.4 - i * 1.7 })),
};
/** Every cover, by its kind's name. */
function Covers({ w, size, sport, from }: { w: World; size: CoverSize; sport: boolean; from: number }) {
  const seats = seatsOf(w.home, w.couchId);
  const show = w.home.shows.find((s) => s.seasonId === w.seasonId);
  const own = useShowWorld({ seasonId: w.seasonId, art: show?.show.backdropUrl || show?.show.artUrl || w.wizard.artUrl, stats: w.stats, seats });
  const ids = sport ? [...SPORT_BASES.map((b) => b.id), "mk-player", "mk-most", "mk-season", "mk-wins"] : [...BASES.map((b) => b.id), "few", "draft", "own"];
  const sorted = [...new Set(ids)].sort((a, b) => (KIND_ORDER.indexOf(a) + 1 || 99) - (KIND_ORDER.indexOf(b) + 1 || 99));
  return (
    <CoverProvider value={sport ? { ...SPORT, couch: seats } : own}>
      <div className={`grid gap-1.5 p-4 ${size === "tile" ? "grid-cols-2" : "grid-cols-1"}`}>
        {(size === "tile" ? sorted : sorted.slice(from, from + 24)).map((id) => (
          <span key={id} className="block overflow-hidden rounded-[4px] bg-card">
            <span className="relative block" style={{ height: COVER_H[size] }}>
              <Cover kind={id} size={size} />
            </span>
            <b className="block px-2 py-1 text-detail">{id}</b>
          </span>
        ))}
      </div>
    </CoverProvider>
  );
}

function Night({ w }: { w: World }) {
  const on = useOn(w.wizard, w.couchId);
  const [tapped, setTapped] = useState("Nothing tapped");
  return (
    <div className="px-4 py-5">
      <p data-night-tapped className="mb-3 text-body-small">{tapped}</p>
      {on && <NightKinds on={on} onPick={(x) => setTapped(`${x.name}, ${JSON.stringify(x.g.spec.span)}`)} />}
    </div>
  );
}

export function Lab({ q }: { q: Record<string, string> }) {
  const [w, setW] = useState<World | null>(null);
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false } } }));
  useEffect(() => {
    const read = <T,>(name: string) => fetch(`worlds/${name}.json`).then((r) => (r.ok ? (r.json() as Promise<T>) : null));
    void Promise.all([read<World>(q.w), q.w.startsWith("nfl") ? read<Match>("match") : null])
      .then(([x, match]) => {
        const at = q.couch ? resized(x!, Number(q.couch)) : x!;
        stand(at, match);
        qc.setQueryData(["new-design", "what-ifs", at.seasonId, at.couchId], at.whatifs ?? { kinds: [], making: false });
        qc.setQueryData(["new-design", "preview-allowance"], q.previews ? { open: true, left: 3, perWeek: 5 } : null);
        qc.setQueryData(["new-design", "home"], at.home);
        qc.setQueryData(["new-design", "start-wizard", at.seasonId, at.couchId, false, q.ready || !q.again ? "here" : null, null], at.wizard);
        qc.setQueryData(["new-design", "stats", at.seasonId, at.couchId, null, null], at.stats);
        qc.setQueryData(["new-design", "saved-games"], { games: [] });
        setW(at);
        if (q.words) said(at, q.words);
        if (!q.view) openStartGame({ screen: q.words ? "describe" : undefined, seasonId: at.seasonId, couchId: at.couchId, length: (q.length as "next") ?? null, ready: q.ready ?? null });
      });
  }, [q, qc]);
  if (!w) return null;
  return (
    <QueryClientProvider client={qc}>
      <SessionProvider me={{ id: w.home.user.id, name: w.home.user.name, isSuperAdmin: false, viewingAs: null, impersonating: false, impersonatingUntil: null, face: null, hub: null } as never}>
        {q.view === "covers" ? <Covers w={w} size={(q.size as CoverSize) ?? "tile"} sport={!!q.sport} from={q.from ? Number(q.from) : 0} /> : q.view === "night" ? <Night w={w} /> : <StartGameSheets />}
        <ToastHost />
      </SessionProvider>
    </QueryClientProvider>
  );
}
