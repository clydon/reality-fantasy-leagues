"use client";

// The Games page with no server up (scripts/dev-test/games-shots.js): the app's own page, on what its routes answered for real seasons (.ui-atlas/games/worlds, wall-world.js's) with a made-up couch and its games over
// them. Nothing's kept or sent.
//   ?s=all|one|none|twelve|crowd|saved|behind|watch|alone|noshows|sport|off|new    who's looking at it
//   ?s=off   no football this week, nor for months      &s=new   somebody brand new: no couch, no show, no sport      &on=1|3   that many games on now
//   &bar=live   the bar alone, as gameyourshow.com/play has it at its top (ui/play-live.tsx), on now, to come and none
//   &profile=<json>   what their own settings answer: a score they're saving
//   &slow=<ms>     what's been played back on a show is said that much later than the rest. Nothing has been here, so there's never a card: check-games-page.js looks at those
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { RaceSeat } from "@/lib/game/game-race";
import { StartGameSheets } from "../../couch/start-game";
import type { CouchHub, Home, HomeShow } from "../../data";
import { PlaySplit } from "../../ui/play-live";
import { GamesPage } from "../../play/games-page";
import { SessionProvider } from "../../session";
import { ToastHost } from "../../ui/toast";

type World = { seasonId: string; couchId: string; home: Home; wizard: Record<string, unknown> & { sport?: unknown }; stats: unknown };
type Answers = Record<string, unknown>;
const DAY = 86_400_000;
const NFL = "football/nfl";
const FACES = ["rabbit", "bear", "fox", "panda", "owl", "tiger-face", "frog", "koala", "lion", "monkey-face", "penguin", "mouse-face"];
const NAMES = ["Sam", "Rose", "Dev", "Mo", "Kim", "Alexandria", "Jo", "James", "Priya", "Theo", "Nell", "Bartholomew"];
const id = (n: string) => (n === "Sam" ? "me" : `z:${n.toLowerCase()}`);

/** The next day of the week at this hour, here. */
const next = (day: number, hour: number, now: number) => {
  const d = new Date(now);
  d.setHours(hour, 0, 0, 0);
  while (d.getDay() !== day || d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.toISOString();
};
const race = (rows: [string, number, boolean?][]): RaceSeat[] => rows.map(([name, n, out]) => ({ id: id(name), name, n, ...(name === "Sam" ? { you: true as const } : {}), ...(out ? { out: true as const } : {}) }));

function world(s: string, w: Record<string, World>, now: number, on: number) {
  const of = s === "alone" ? 1 : s === "crowd" ? 12 : 5;
  const people = NAMES.slice(0, of);
  const show = (key: string, o: Partial<HomeShow>): HomeShow => {
    const was = w[key].home.shows.find((x) => x.seasonId === w[key].seasonId)!;
    return { ...was, status: "airing", following: true, seasonCalled: null, seasonName: null, games: [], results: {}, upNext: null, progress: [], week: [], ...o } as unknown as HomeShow;
  };
  const up = (number: number, at: string) => ({ number, airAt: at, runtimeMin: 60, title: null, note: null, live: false });
  const [wed, thu, sun] = [next(3, 20, now), next(4, 21, now), next(0, 13, now)];
  const tonight = new Date(new Date(now).setHours(new Date(now).getHours() + 2, 0, 0, 0)).toISOString();
  const shows = s === "noshows" || s === "sport" || s === "new" ? [] : [show("survivor", { upNext: up(7, tonight) as never }), show("traitors", { upNext: up(7, thu) as never }), show("challenge", { upNext: up(6, wed) as never, ...(s === "behind" ? { seenThrough: 3 } : { seenThrough: 4 }) }), show("race", { upNext: up(7, wed) as never }), show("crew", { upNext: up(7, thu) as never }), show("bake", {})];
  const g = (n: string, key: string, name: string, kind: string, o: Record<string, unknown>) => ({ leagueId: n, seasonId: w[key].seasonId, name, gameName: name, gameType: "x", label: shows.find((x) => x.seasonId === w[key].seasonId)?.show.name ?? "", when: null, artUrl: null, kind, of, through: 6, ended: false, ownPace: false, life: "mid", ...o });
  const crowd = NAMES.map((n, i): [string, number] => [["Rose", "Dev", "James", "Alexandria", "Mo", "Sam", "Kim", "Jo", "Priya", "Theo", "Nell", "Bartholomew"][i], 104 - i * 6]);
  const four = [
    g("fantasy", "survivor", "Fantasy league", "fantasy", of === 1 ? { of: 1, chip: "98 points", rank: null, fact: "14 above an average pick" } : { chip: of > 5 ? "6th" : "2nd", rank: of > 5 ? "6" : "2", fact: of > 5 ? "6 points behind Mo in 5th" : "6.5 points behind Rose", race: of > 5 ? race(crowd) : race([["Rose", 104.5], ["Sam", 98], ["Dev", 91.5], ["Mo", 83], ["Kim", 70.5]]) }),
    g("outlast", "traitors", "Outlast", "outlast", of === 1 ? { of: 1, chip: "11 points", rank: null, fact: "" } : { chip: "Tied 3rd", rank: "T3", fact: "With Dev", race: race([["Rose", 31], ["Mo", 24], ["Sam", 22], ["Dev", 22], ["Kim", 9]]) }),
    g("bank", "challenge", "Betting pool", "bank", of === 1 ? { of: 1, chip: "500 banked", rank: null, fact: "" } : { chip: "4th", rank: "4", fact: "Bank 500 · 20 behind Mo in 3rd", race: race([["Dev", 640], ["Kim", 590], ["Mo", 520], ["Sam", 500], ["Rose", 210]]) }),
  ];
  const more = [
    g("guillotine", "race", "Guillotine", "guillotine", { chip: "Out", rank: "4", out: true, fact: "3 still in", race: race([["Dev", 44], ["Rose", 39], ["Kim", 30], ["Sam", 22, true], ["Mo", 11, true]]) }),
    g("coop", "crew", "All together", "coop", { chip: "2 lives", rank: "T1", coop: { lives: 2, result: null, of: 3 }, fact: "The couch has 2 lives left", race: race([["Sam", 2], ["Rose", 2], ["Dev", 2], ["Mo", 2], ["Kim", 2]]) }),
    g("h2h", "bake", "Head to head", "h2h", { chip: "1st", rank: "1", fact: "Beat Rose in Ep 5 · Mo next", race: race([["Sam", 4], ["Kim", 3], ["Dev", 2.5], ["Mo", 2], ["Rose", 1]]) }),
    g("draft", "race", "Fantasy draft", "draft", { life: "draft", chip: null, rank: null, fact: "Jordan's turn in the draft", race: race([["Sam", 0], ["Rose", 0], ["Dev", 0], ["Mo", 0], ["Kim", 0]]) }),
    g("bingo", "bake", "Bingo", "bingo", { chip: null, rank: null, fact: "No points yet", race: race([["Sam", 0], ["Rose", 0], ["Dev", 0], ["Mo", 0], ["Kim", 0]]) }),
    g("named", "crew", "The Christopherson Family Invitational", "hat", { chip: "1st", rank: "1", fact: "126.9 points ahead of Bartholomew", race: race([["Sam", 200], ["Rose", 73.1], ["Dev", 73], ["Mo", 72.9], ["Kim", 72.8]]) }),
    g("pool", "traitors", "Survival pool", "pool", { chip: "Tied 1st", rank: "T1", fact: "6 episodes survived", race: race([["Sam", 6], ["Rose", 6], ["Dev", 6], ["Mo", 2], ["Kim", 1]]) }),
    g("majority", "survivor", "Read each other", "majority", { chip: "2nd", rank: "2", fact: "2 points behind Kim", race: race([["Kim", 11], ["Sam", 9], ["Rose", 9], ["Dev", 4], ["Mo", 3]]) }),
  ];
  const sporty = !["alone", "noshows", "new"].includes(s);
  const list = ({ none: [], watch: [], noshows: [], sport: [], new: [], one: four.slice(0, 1), twelve: [...four, ...more] } as Record<string, typeof four>)[s] ?? four;
  const picks = sporty && !["one", "none", "watch", "sport", "off"].includes(s);
  const nfl = { ...show("survivor", {}), seasonId: w.nfl2.seasonId, seasonNumber: null, sportsLeague: NFL, sportsSlate: true, gameNames: { 17: { long: "Week 17", short: "Week 17", tag: "17" } }, seenThrough: null, show: { ...w.survivor.home.shows[0].show, name: "NFL 2026", kind: "sport", terms: { castaway: null, tribe: null, episode: "Week" } }, following: false, games: picks ? [{ leagueId: "pickem", name: "Pick'em · Week 17", gameType: "questions", gameName: "Pick'em", on: { what: "Week 17", when: null }, couchId: "couch", seasonId: w.nfl2.seasonId, groupId: null, yourRole: "member" }] : [] } as unknown as HomeShow;
  const moves = [
    ...(list.some((x) => x.leagueId === "fantasy") && s !== "behind" ? [{ kind: "lineup", text: "Set your episode 7 lineup (2 empty slots)", leagueId: "fantasy", leagueName: "Fantasy league", episode: 7, deadline: tonight }] : []),
    ...(picks && s !== "saved" ? [{ kind: "questions", text: "3 left to pick (13 of 16 answered)", leagueId: "pickem", leagueName: "Pick'em", episode: 17, deadline: sun }] : []),
  ];
  const home = {
    ...w.survivor.home, user: { ...w.survivor.home.user, id: "me", name: "Sam", face: "animal:tv" }, moves, couchShows: [], unscheduled: [], plans: [], sports: sporty,
    couches: s === "new" ? [] : [{ ...w.survivor.home.couches[0], id: "couch", name: "The couch", games: [], seasons: [], members: people.map((n, i) => ({ userId: id(n), name: n, role: "member", joinedAt: "2026-01-01", colour: null, picture: null, face: `animal:${FACES[i % FACES.length]}`, watching: [] })) }],
    shows: [...shows, ...(picks ? [nfl] : [])],
  };
  const done = list.length > 0;
  const hub = { couchId: "couch", rankings: null, accolades: [], watching: [], feed: [], again: [], you: {}, games: list, won: { people: people.map((n) => ({ id: id(n), name: n })), bands: [{ id: "b", name: "Survivor 50", art: null }], games: done ? [{ id: "x", seasonId: "x", band: "b", name: "Fantasy league", at: people.map((_, i) => i + 1), ended: "2026-05-20T00:00:00Z", through: "Episode 13" }] : [], runs: [], on: [] } } as unknown as CouchHub;
  // This week: two games on now or just begun where a score's being saved, the rest on Sunday.
  const T = (abbreviation: string, short: string, color: string, tid: string) => ({ id: tid, abbreviation, short, name: short, color, logo: null });
  const [min, det, phi, dal, kc, buf] = [T("MIN", "Vikings", "4f2683", "16"), T("DET", "Lions", "0076b6", "8"), T("PHI", "Eagles", "06424d", "21"), T("DAL", "Cowboys", "002a5c", "6"), T("KC", "Chiefs", "e31837", "12"), T("BUF", "Bills", "00338d", "2")];
  const begun = s === "saved" || on ? new Date(now - 1.5 * 3_600_000).toISOString() : null;
  const match = (eid: string, a: object, h: object, at: string) => ({ id: eid, day: new Date(at).toLocaleDateString("en-CA"), league: NFL, at, state: Date.parse(at) < now ? "in" : "pre", final: false, sides: [{ id: "", ...a, home: false, score: null }, { id: "", ...h, home: true, score: null }] });
  const games = [match("g1", min, det, begun ?? sun), match("g2", phi, dal, on > 1 ? begun! : sun), match("g3", kc, buf, on > 2 ? begun! : sun)];
  const pickem = { leagueId: "pickem", seasonId: w.nfl2.seasonId, name: "Pick'em · Week 17", events: games.map((x) => x.id), at: sun, over: false, players: of, you: { points: 11, place: 1, rank: "1" }, winners: [], level: false, asks: true, picks: games.map((x, i) => ({ q: "w", answer: "side", event: x.id, mine: String(x.sides[0].id), name: null, line: null, outcome: i ? "waiting" : "right", points: 1 })), seats: [{ name: "Sam", points: 11, place: 1, you: true }, { name: "Mo", points: 9, place: 2, you: false }, { name: "Rose", points: 8, place: 3, you: false }], race: race([["Sam", 11], ["Mo", 9], ["Rose", 8], ["Dev", 8], ["Kim", 6]]) };
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA");
  const lnow = { league: NFL, leagueName: "NFL", season: "2026", on: s !== "off", pre: false, stage: "regular", week: "Week 17", from: day(now - 2 * DAY), to: day(now + 4 * DAY), back: s === "off" ? "2027-09-09" : null, weeks: [{ label: "Week 17", from: day(now - 2 * DAY), to: day(now + 4 * DAY) }], days: [], regular: { from: "2026-09-10", to: "2027-01-10" } };
  const catalog = Object.values(w).filter((x) => !x.wizard.sport).map((x) => ((h) => ({ seasonId: x.seasonId, show: h?.show.name ?? "", label: "", season: "", seasonNumber: 1, seasonCalled: null, artUrl: h?.show.artUrl ?? null, artPosition: "50% 30%", status: "airing" }))(x.home.shows.find((y) => y.seasonId === x.seasonId)));
  return { home, hub, games, pickem: picks ? pickem : null, lnow, catalog, people, off: s === "off" };
}

function answer(url: URL, q: Record<string, string>, w: Record<string, World>, x: ReturnType<typeof world>): unknown {
  const p = url.pathname;
  const season = /^\/api\/seasons\/([^/]+)\/(\S+)$/.exec(p);
  if (season) {
    const at = Object.values(w).find((y) => y.seasonId === season[1]);
    if (!at) return null;
    if (season[2] === "start") {
      const o = structuredClone(at.wizard) as { couch?: object; wizard: { page: { ctx: { couch?: number } }; board: { people: { id: string; you?: boolean }[] } } };
      o.couch = { ...o.couch, id: "couch", members: x.people.length };
      o.wizard.page.ctx.couch = x.people.length;
      const b = o.wizard.board.people;
      o.wizard.board.people = x.people.map((n, i) => ({ ...b[Math.min(i, b.length - 1)], id: id(n), userId: id(n), name: n, you: n === "Sam" ? true : undefined })) as never;
      return o;
    }
    if (season[2] === "stats") return at.stats;
    if (season[2] === "what-ifs") return { through: 6, seats: x.people.length, kinds: [], making: false };
    return null;
  }
  const all: Answers = {
    "/api/me/home": x.home, "/api/couches/couch/hub": x.hub, "/api/me/profile": JSON.parse(q.profile ?? "{}"), "/api/me/saved-games": { games: [] }, "/api/catalog": { seasons: x.catalog },
    "/api/sports/mine": { games: [], seasons: [], times: x.pickem ? [{ leagueId: "pickem", league: NFL, live: [], next: x.games[1].at, ended: false, event: null, last: Date.parse(x.games[0].at) < Date.now() ? x.games[0].at : null }] : [] },
    "/api/sports/results": { results: x.pickem ? [x.pickem] : [], games: x.games }, "/api/sports/held": { windows: {}, shown: [] }, "/api/sports/recordings": { recordings: [] },
    "/api/sports/follow": { leagues: [NFL], teams: [] }, "/api/sports/couch": { teams: [], leagues: [] }, "/api/sports/league/now": x.lnow, 
    "/api/sports/week": url.searchParams.get("part") === "scores" ? { games: x.games.filter((g) => (url.searchParams.get("events") ?? "").split(",").includes(g.id)) } : x.off ? { days: [], down: [] } : { days: [{ day: x.games[0].day, games: [x.games[0]] }, { day: x.games[1].day, games: x.games.slice(1) }], down: [] },
    "/api/sports/add": { seasonId: w.nfl2.seasonId, name: "NFL 2026", episodes: 18 }, "/api/preview-live": null, "/api/me/pictures": { pictures: [] },
  };
  return p in all ? all[p] : null;
}

const WORLDS = ["survivor", "traitors", "challenge", "race", "crew", "bake", "nfl2"];
export function Lab({ q }: { q: Record<string, string> }) {
  const [up, setUp] = useState(false);
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }));
  useEffect(() => {
    const real = window.fetch.bind(window);
    void Promise.all(WORLDS.map((n) => real(`worlds/${n}.json`).then((r) => r.json() as Promise<World>))).then(async (all) => {
      const w = Object.fromEntries(WORLDS.map((n, i) => [n, all[i]]));
      const x = world(q.s ?? "all", w, Date.now(), Number(q.on ?? 0));
      // The couch's own pictures of its teams, where this PC has some to show (worlds/team-pictures.json, never committed).
      const pictures = await real("worlds/team-pictures.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      window.fetch = (u, o) => {
        const url = new URL(String(u instanceof Request ? u.url : u), location.href);
        if (!url.pathname.startsWith("/api/")) return real(u, o);
        const a = url.pathname === "/api/me/team-pictures" ? pictures : answer(url, q, w, x);
        const wait = q.slow && url.pathname.endsWith("/what-ifs") ? Number(q.slow) : 0;
        return new Promise((ok) => setTimeout(() => ok(new Response(JSON.stringify(a ?? { error: "Nothing here answers that" }), { status: a ? 200 : 404, headers: { "content-type": "application/json" } })), wait));
      };
      setUp(true);
    });
  }, [q]);
  if (!up) return null;
  if (q.bar) return (
    <div className="grid gap-4 p-4">
      {([["On now", true, ["203731", "0085ca"]], ["Tonight, 8:15 PM", false, ["4f2683", "0076b6"]], ["Tomorrow, 8:15 PM", false, ["002a5c", "115740"]], ["Replays till Sep 9", false, null], [null, false, null]] as const).map(([line, live, c]) => (
        <PlaySplit key={String(line)} at="live" games={{ href: "/games" }} live={{ line, live, teams: c && [{ color: c[0] }, { color: c[1] }], href: "/play" }} />
      ))}
    </div>
  );
  return (
    <QueryClientProvider client={qc}>
      <SessionProvider me={{ id: "me", name: "Sam", isSuperAdmin: false, viewingAs: null, impersonating: false, impersonatingUntil: null, face: null, hub: null } as never}>
        <GamesPage />
        <StartGameSheets />
        <ToastHost />
      </SessionProvider>
    </QueryClientProvider>
  );
}
