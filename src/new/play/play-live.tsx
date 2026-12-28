"use client";

// The top of Games: playing live, for somebody signed in (the user, 2026-12-28: "a quick way for a logged in user. I think the play live should be a top section, private or public lobbies and how many people are playing
// now (real number)"). How many are playing at its right, and the front page's own two buttons under it (src/front2/first/hero.html): Join goes to one lobby's page, picked for them and named (lib/play-live-top.ts), one tap
// from being in it; Create asks what they're watching. Then what was only behind the tab that used to be here: a friend's code, and the whole of football's page.
// It's all drawn at once: the line under Join, and the number, come into places held for them.
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { lobbyPaths } from "@/lib/lobbies";
import { codeHref, joinOf, makeHref, toMake, whenSaid, type Follows, type OnPoster, type OnWall } from "@/lib/play-live-top";
import { Versus } from "@/lib/team-look/view";
import { useYourTeams, type Home } from "../data";
import { NavLink } from "../nav";
import { useRejoin } from "../sports/rejoin";
import { Btn } from "../ui/parts";
import { RejoinGame, useBacks } from "../ui/rejoin";
import { Sheet } from "../ui/sheet";
import { ShowArt } from "../ui/show-bar";

const ask = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`It didn’t answer (${r.status})`);
  return (await r.json()) as T;
};
const NOTHING: OnWall = { posters: [], doors: [] };
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

/** Asked as the page opens and each half minute while it's looked at. Nobody but you: nothing's said. */
function PlayingNow() {
  const { data } = useQuery({ queryKey: ["lobbies", "playing"], queryFn: () => ask<{ n: number }>("/api/lobbies/playing"), refetchInterval: 30_000, staleTime: 10_000, gcTime: 30_000, retry: false });
  return data?.n ? (
    <span data-playing-now={data.n} className="flex items-center gap-1.5 whitespace-nowrap text-body-small font-bold leading-none">
      <i aria-hidden className="size-2 flex-none rounded-full bg-live" />
      {data.n.toLocaleString("en-US")} playing now
    </span>
  ) : null;
}

function useFollows(home: Home): { follows: Follows; ready: boolean } {
  // (Somebody who follows none of it isn't asked for.)
  const sports = home.sports !== false;
  const teams = useYourTeams(sports);
  const follows = useMemo<Follows>(() => {
    const shows = home.shows.filter((s) => s.show.kind !== "sport" && (s.following || s.games.length > 0));
    // (Tonight's is on: it's the one before that they need to have seen.)
    const upTo = (s: Home["shows"][number]) => (s.upNext?.live ? s.upNext.number - 1 : s.latestAired);
    return {
      seasons: new Set(shows.map((s) => s.seasonId)),
      behind: new Set(shows.filter((s) => s.seenThrough !== null && s.seenThrough < upTo(s)).map((s) => s.seasonId)),
      teams: new Set((teams.data?.teams ?? []).map((t) => `${t.league}|${t.id}`)),
      leagues: new Set([...(teams.data?.leagues ?? []), ...home.shows.flatMap((s) => (s.sportsLeague && s.games.length ? [s.sportsLeague] : []))]),
    };
  }, [home.shows, teams.data]);
  return { follows, ready: !sports || !teams.isPending };
}

/** `quiet`: one of their games needs them now, or there's a room to go back to, and that's the page's yellow. */
export function PlayLive({ home, quiet }: { home: Home; quiet: boolean }) {
  const { follows, ready } = useFollows(home);
  const seasons = [...follows.seasons].sort().join(",");
  const wall = useQuery({ queryKey: ["lobbies", "wall", seasons], queryFn: () => ask<OnWall>(`/api/lobbies/wall?seasons=${seasons}`), staleTime: 60_000, refetchInterval: 60_000, retry: 1 });
  const join = useMemo(() => (wall.data && ready ? joinOf(wall.data, follows) : null), [wall.data, ready, follows]);
  const known = wall.isError || (!!wall.data && ready);
  const [open, setOpen] = useState<"make" | "code" | null>(null);
  const way = `nd-press flex h-[66px] min-w-0 flex-col justify-center rounded-[4px] px-2.5 text-left max-[379px]:px-2 ${FOCUS}`;
  const title = "type-caption block whitespace-nowrap leading-none";
  const size = { fontSize: "min(4.5vw, 18.5px)" };
  const line = "mt-1.5 block text-balance text-detail font-bold leading-[1.15]";
  const small = `nd-press relative text-body-small font-bold leading-none text-muted-foreground after:absolute after:-inset-x-2 after:-inset-y-3.5 after:content-[''] ${FOCUS}`;
  return (
    <section data-play-live aria-labelledby="play-live" className="mb-6 px-4 pt-1">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 id="play-live" className="type-section leading-none">Play live</h2>
        <PlayingNow />
      </div>
      <div className="grid grid-cols-[1fr_1.13fr] gap-2">
        <NavLink data-way="join" href={join?.href ?? lobbyPaths.front} className={`${way} ${quiet ? "bg-[#2b3650]" : "bg-chyron text-chyron-foreground"}`}>
          <b className={title} style={size}>Join a public lobby</b>
          <span data-join-line={known ? "" : undefined} className={line}>{join?.line ?? (known ? "See what’s open" : "\u00a0")}</span>
        </NavLink>
        <button type="button" data-way="make" onClick={() => setOpen("make")} className={`${way} bg-[#2b3650]`}>
          <b className={title} style={size}>Create a private lobby</b>
          <span className={line}>Invite friends with a link</span>
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" data-got-code onClick={() => setOpen("code")} className={small}>Got a code?</button>
        {/* (The party's page is a file of its own: a whole load.) */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- as above */}
        <a data-all-football href="/play" className={`${small} flex items-center gap-1`}>
          All football
          <ChevronRight className="size-4" strokeWidth={2.75} aria-hidden />
        </a>
      </div>
      <MakeSheet open={open === "make"} onOpenChange={(o) => setOpen(o ? "make" : null)} wall={wall.data ?? NOTHING} follows={follows} waiting={wall.isPending} />
      <CodeSheet open={open === "code"} onOpenChange={(o) => setOpen(o ? "code" : null)} />
    </section>
  );
}

/** What they're watching: a tap is that show's lobbies, or that game's, for making one of their own. */
function MakeSheet({ open, onOpenChange, wall, follows, waiting }: { open: boolean; onOpenChange: (o: boolean) => void; wall: OnWall; follows: Follows; waiting: boolean }) {
  const { yours, rest } = useMemo(() => toMake(wall, follows), [wall, follows]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="What will you watch?" subtitle="Then send your friends the link" tall>
      {waiting ? (
        <div aria-busy className="h-[300px] animate-pulse rounded-[4px] bg-secondary motion-reduce:animate-none" />
      ) : yours.length + rest.length ? (
        <div data-make-from>
          {yours.length > 0 && <Posters of={yours} />}
          {yours.length > 0 && rest.length > 0 && <h3 className="type-section mb-2.5 mt-6 leading-none">More</h3>}
          <Posters of={rest} />
        </div>
      ) : (
        <p className="text-body font-semibold">Nothing’s open just now. Try again in a minute.</p>
      )}
    </Sheet>
  );
}
const Posters = ({ of }: { of: OnPoster[] }) => (
  <div className="grid grid-cols-3 gap-x-2 gap-y-3.5">
    {of.map((p) => (
      <NavLink key={p.key} data-make={p.key} href={makeHref(p)} className={`nd-press block min-w-0 ${FOCUS}`}>
        <span className="relative block h-[132px] overflow-hidden rounded-[4px] bg-secondary">
          {p.match ? <Versus g={{ league: p.match.league, away: p.match.away, home: p.match.home }} w={118} h={132} letters={30} mark={34} lay="corners" pad={9} className="!size-full" /> : <ShowArt seasonId={`make-${p.key}`} artUrl={p.art ?? null} name={p.name} bare className="absolute inset-0 size-full" position="50% 30%" />}
        </span>
        <b className="mt-1.5 block text-balance text-detail font-bold leading-tight">{p.name}</b>
        {p.when !== "any" && (
          <span className="mt-1 flex items-center gap-1.5 text-detail font-semibold leading-none text-muted-foreground">
            {p.when === "live" && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
            {whenSaid(p).replace(/^./, (c) => c.toUpperCase())}
          </span>
        )}
      </NavLink>
    ))}
  </div>
);

/** A friend's code, whichever kind it is: its own page says what it's for before anybody's in it. */
function CodeSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [typed, setTyped] = useState("");
  const href = codeHref(typed);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Got a code?" subtitle="Four or six letters and numbers, from a friend">
      <form
        className="grid gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          // (A football room's page is a file of its own: a whole load for every one of them.)
          if (href) window.location.assign(href);
        }}
      >
        <input data-code-input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Your friend’s code" maxLength={120} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go" className="type-num h-[64px] w-full rounded-[3px] bg-background text-center text-headline-card uppercase tracking-[.2em] outline-1 -outline-offset-1 outline-input focus:outline-2 focus:outline-foreground" />
        <Btn type="submit" tone="must" wide className="type-caption h-14 text-num" disabled={!href}>
          Go
        </Btn>
      </form>
    </Sheet>
  );
}

/** The one you were just in, before anything else on the page. */
export function RejoinHere() {
  const all = useBacks();
  const rejoin = useRejoin();
  return all.length ? (
    <div className="mx-4 mb-4 mt-1 grid gap-1.5">
      {all.map((b, i) => (
        <RejoinGame key={b.id} b={b} quiet={i > 0} onClick={() => rejoin(b)} />
      ))}
    </div>
  ) : null;
}
