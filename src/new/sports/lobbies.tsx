"use client";

// The ways into a public lobby from inside the app (docs/PLAN-guests.md; the user, 2026-12-25: "As a signed in user it should be easy to find these public
// lobbies"): no page of its own. A football game that's on stands under Home's posters whichever show you're on, first on its league's page, and first on
// Games; each says how many are in, and a tap asks who with, the nearest first: your couch, a private room for whoever you invite (the user, 2026-12-26), or
// everybody. Chosen once a game: next time it goes straight in, and the way to the others is in the watch along itself (ui/here.tsx) and under who's here in
// a room (play/room/elsewhere.tsx). With the lobbies closed there's nothing of this anywhere, nor room for it.
//
// Which games, their order and what's said: lib/sports/lobbies.ts. How many are in: one small answer for every game, asked for only by a page that has a
// football game on, or about to be. A face here is never anybody's in a lobby: they're dealt, by where they stand.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Plus } from "lucide-react";
import { BOT_FACE, dealtFace } from "@/lib/faces";
import { SPREAD } from "@/lib/people";
import { askRoom, chooseWith, chosenWith, couchLine, gameLine, hasLobbies, keepCouch, keepOpen, keptOpen, onNow, roomHref, worthAsking, type LobbiesNow, type OnNow, type With } from "@/lib/sports/lobbies";
import { ON_FOR } from "@/lib/game/your-row";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useCurrentCouch, useHome, useSetWatching, type WeekGame } from "../data";
import { TeamMarkAt } from "../hub/channels/team-picture";
import { useMe } from "../session";
import { Avatar, Faces } from "../ui/bars";
import { faceUri } from "../ui/face-art";
import { Sheet } from "../ui/sheet";
import { useOpenSportLive } from "./live-open";
import { teamField } from "./team-field";

interface Side {
  id: string;
  name: string;
  abbr: string;
  color: string | null;
  key: string;
}
/** A game as these say it (the hub's Match is one). */
export interface OnGame {
  id: string;
  league: string;
  at: number;
  moment: string;
  /** Where it is ("4:12 left · 2nd"), only where its score may be said. */
  clock: string | null;
  away: Side;
  home: Side;
}
type Who = { userId: string; name: string };
export type On = OnNow<OnGame, Who>;

/** The league's own game, as these say it. */
export function onGame(g: WeekGame, moment: "pre" | "on" | "over"): OnGame {
  const side = (s: WeekGame["sides"][number]): Side => ({ id: s.id, name: s.short, abbr: (s.abbreviation ?? s.short).slice(0, 4), color: s.color, key: teamKeyOf(g.league, s.id) });
  return { id: g.id, league: g.league, at: g.at ? Date.parse(g.at) : 0, moment, clock: null, away: side(g.sides[0]), home: side(g.sides[1]) };
}

const never = () => () => {};
const EVERY = 20_000;
/**
 * The lobbies, asked for while one of these games is on or about to be. `now`: null till they've answered, and wherever they're closed. `room`: they were
 * open when this phone last heard, so there's room for them from the first, and nothing moves when the answer lands.
 */
export function useLobbies(games: readonly { league: string; at: number; moment: string }[], now: number): { now: LobbiesNow | null; room: boolean; /** They've said they're closed. */ closed: boolean } {
  const ask = worthAsking(games, now);
  const q = useQuery({
    queryKey: ["new-design", "lobbies"],
    queryFn: async (): Promise<LobbiesNow> => {
      const r = await fetch("/api/sports/lobbies");
      // (A server that has none of them says so by not knowing the address.)
      const is = r.ok ? ((await r.json()) as LobbiesNow) : { open: false, games: [] };
      keepOpen(is.open);
      return is;
    },
    enabled: ask,
    staleTime: EVERY / 2,
    refetchInterval: EVERY,
    retry: false,
  });
  const was = useSyncExternalStore(never, () => keptOpen(), () => false);
  return { now: ask && q.data?.open ? q.data : null, room: ask && (q.data ? q.data.open : was && !q.isError), closed: q.data?.open === false };
}

/** Those of these games there's a band or a row for now, the first of them first. `watching`: who of your couch is watching what; `mine`: your teams, "league|id". */
export function useOnNow(games: readonly OnGame[], now: number, watching: readonly { userId: string; name: string; league?: string; game?: string }[], mine: ReadonlySet<string>, meId: string | undefined) {
  const { now: lobbies, room, closed } = useLobbies(games, now);
  const [up, setUp] = useState<string[]>([]);
  const on = useMemo(
    () => onNow<OnGame, Who>(games, { lobbies, mine, up, couchIn: (league, event) => watching.filter((w) => w.game === event && (!w.league || w.league === league) && w.userId !== meId).map((w) => ({ userId: w.userId, name: w.name })) }),
    [games, lobbies, mine, watching, meId, up]
  );
  const ids = on.map((x) => x.game.id);
  if (ids.join() !== up.join()) setUp(ids);
  // (Room for one only where there's one to be on: the game may be only about to begin.)
  return { on, room: room && games.some((g) => g.moment === "on" && hasLobbies(g.league)), closed };
}

// ---------- in, by whichever door ----------

/** What a tap does: straight in by the door you chose for this game; else it asks. `ask`: asks, whatever you'd chosen. `inside`: you're in the couch's watch along already. */
export function useLobbyDoor({ inside = false }: { inside?: boolean } = {}): { tap: (x: On) => void; ask: (x: On) => void; sheet: ReactNode } {
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const [asking, setAsking] = useState<On | null>(null);
  const [open, setOpen] = useState(false);
  /** On its way out to a room or a lobby: a second tap does nothing, or it would be a second room. */
  const out = useRef(false);
  const alone = (couch?.members.length ?? 0) < 2;
  const known = !!home;
  useEffect(() => {
    if (known) keepCouch(!alone);
  }, [known, alone]);
  const live = useOpenSportLive();
  const setWatching = useSetWatching(couch?.id ?? null, asking?.game.league ?? "football/nfl");
  // Out to a page of its own (gameyourshow.com/play), so Back comes here. `asked`: by a tap on this sheet, just now, which is what may open a room (lib/sports/lobbies.ts).
  const go = (x: On, who: With, asked: boolean) => {
    if (out.current) return;
    chooseWith(x.game.id, who);
    if (who !== "couch") {
      out.current = true;
      if (who === "room" && asked) askRoom(x.game.id);
      return window.location.assign(who === "room" ? roomHref(x.game.id) : x.href);
    }
    setOpen(false);
    if (inside) return;
    if (couch) void setWatching(x.game.id, true).catch(() => {});
    live(x.game.league, x.game.id);
  };
  const ask = (x: On) => {
    out.current = false;
    setAsking(x);
    setOpen(true);
  };
  const tap = (x: On) => {
    const chosen = chosenWith(x.game.id);
    if (chosen && !(alone && chosen === "couch")) return go(x, chosen, false);
    ask(x);
  };
  // Back from the lobby to the page as it was left, the sheet still up on it: it's been answered.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      out.current = false;
      setOpen(false);
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  // (Going out to the lobby it's left up: closing takes a step back of its own, which would call the leaving off.)
  const sheet = asking && <WhoWith x={asking} couch={alone ? null : (couch?.members ?? []).map((m) => ({ userId: m.userId, name: m.name }))} open={open} onOpenChange={setOpen} onChoose={(who) => go(asking, who, true)} />;
  return { tap, ask, sheet };
}

/** How the three are drawn, till the user's picked (docs/BACKLOG.md 1094): `rows`, one under another from the nearest to everybody; `tiles`, the two there were with the private room wide
 *  under them. On a PC of ours `gys.ways-look` in the phone's storage has the other. The one that isn't picked comes out. */
const LOOK: "rows" | "tiles" = "rows";
const lookNow = () => (typeof window !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname) && window.localStorage.getItem("gys.ways-look") === "tiles" ? "tiles" : LOOK);

/** Who with: the one thing Watch along asks, on a game that's on. `couch`: null with nobody on one with you, and then it's the other two. */
function WhoWith({ x, couch, open, onOpenChange, onChoose }: { x: On; couch: Who[] | null; open: boolean; onOpenChange: (o: boolean) => void; onChoose: (who: With) => void }) {
  const me = useMe();
  const others = (couch ?? []).filter((m) => m.userId !== me.id);
  // You between two of them, whoever's in it first.
  const beside = [...others].sort((a, b) => Number(x.couch.some((w) => w.userId === b.userId)) - Number(x.couch.some((w) => w.userId === a.userId))).slice(0, 2);
  const rows = lookNow() === "rows";
  const wideRoom = rows || !!couch;
  const line = "text-body-small font-semibold leading-snug text-muted-foreground";
  const you = (size: number) => (
    <span className="mx-0.5 flex-none rounded-[3px] outline-2 outline-offset-1 outline-foreground">
      <Avatar id={me.id} name={me.name} size={size} />
    </span>
  );
  /** The sizes of what's in a picture: yours, those beside you, a team's mark. */
  const [big, small] = rows ? [44, 30] : [56, 42];
  const ways: { id: With; name: string; line: ReactNode; picture: ReactNode }[] = [
    ...(couch
      ? [
          {
            id: "couch" as const,
            name: "Your couch",
            line: couchLine(x.couch.map((w) => w.name)),
            picture: (
              <>
                {beside[0] && <Avatar id={beside[0].userId} name={beside[0].name} size={small} />}
                {you(big)}
                {beside[1] && <Avatar id={beside[1].userId} name={beside[1].name} size={small} />}
              </>
            ),
          },
        ]
      : []),
    {
      id: "room",
      name: "Private room",
      line: "Only who you invite",
      // (Wide whichever way it's drawn, but with two of them side by side.)
      picture: (
        <>
          <Seat size={wideRoom ? 30 : small} />
          {you(wideRoom ? 44 : big)}
          <Seat size={wideRoom ? 30 : small} />
        </>
      ),
    },
    {
      id: "all",
      name: "Everybody",
      line: x.here ? (
        <>
          <Num n={x.here} /> {x.here === 1 ? "is" : "are"} in
        </>
      ) : (
        "Just bots so far"
      ),
      // The two teams, each in its own half (your couch's picture of it, else its letters), and whoever's in along the foot: drawn over the colours, which stood on top of them.
      picture: (
        <span className={`relative flex w-full flex-col self-stretch ${rows ? "justify-center gap-2" : "justify-between pt-3"}`}>
          <span className={`flex justify-between ${rows ? "px-2.5" : "px-4 max-[359px]:px-2.5"}`}>
            {[x.game.away, x.game.home].map((t) => (
              <TeamMarkAt key={t.id} t={t} size={rows ? 44 : 60} plain />
            ))}
          </span>
          {!rows && (
            <span className="flex justify-center gap-[3px]">
              {x.here ? <Crowd n={Math.min(x.here, 6)} size={26} /> : Array.from({ length: 4 }, (_, i) => <Pet key={i} size={26} bot />)}
            </span>
          )}
        </span>
      ),
    },
  ];
  const press = "nd-press relative flex min-w-0 overflow-hidden rounded-[4px] bg-background/45 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
  const button = (w: (typeof ways)[number], wide: boolean, className = "") => (
    <button key={w.id} type="button" data-with={w.id} onClick={() => onChoose(w.id)} className={`${press} ${wide ? "w-full items-center" : "flex-col"} ${className}`}>
      <span aria-hidden className={`relative flex flex-none overflow-hidden ${w.id === "all" ? "" : "bg-secondary"} ${wide ? "w-[132px] self-stretch max-[359px]:w-[112px]" : "h-[128px] w-full pb-3"}`}>
        {w.id === "all" && <Halves g={x.game} />}
        <span className={`relative flex w-full justify-center ${wide ? "items-center gap-1" : "items-end gap-1.5"} max-[359px]:[zoom:.84]`}>{w.picture}</span>
      </span>
      <span className={wide ? "min-w-0 flex-1 px-3.5 py-3" : "px-3 pb-3.5 pt-3"}>
        <b className="type-section block">{w.name}</b>
        <span className={`mt-1 block ${line}`}>{w.line}</span>
      </span>
      {wide && <ChevronRight className="mr-2.5 size-5 flex-none text-muted-foreground max-[374px]:hidden" strokeWidth={2.5} aria-hidden />}
    </button>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Watch along" subtitle={gameLine(`${x.game.away.name} at ${x.game.home.name}`, x.game.clock)}>
      <div data-who-with={x.game.id} className={`grid gap-1.5 pb-2 ${rows ? "" : "grid-cols-2"}`}>
        {rows || ways.length < 3 ? ways.map((w) => button(w, rows, rows ? "min-h-[84px]" : "")) : [button(ways[0], false), button(ways[2], false), button(ways[1], true, "col-span-2 min-h-[84px]")]}
      </div>
    </Sheet>
  );
}

/** A place somebody could have. */
const Seat = ({ size }: { size: number }) => (
  <span className="grid flex-none place-items-center rounded-[3px] bg-foreground/[.14] text-foreground" style={{ width: size, height: size }}>
    <Plus className="size-[55%]" strokeWidth={2.75} />
  </span>
);

// ---------- the ways in ----------

const Num = ({ n }: { n: number }) => <span className="type-num text-[1.2em] leading-none text-foreground">{n}</span>;
/** One of the faces in a lobby's picture: nobody's own. */
const Pet = ({ i = 0, size, bot = false }: { i?: number; size: number; bot?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- drawn here (a data URL), nothing fetched
  <img src={bot ? faceUri(BOT_FACE, null, size) : faceUri(dealtFace(`lobby-${i}`), SPREAD[(i * 5) % SPREAD.length], size)} alt="" draggable={false} width={size} height={size} className="block flex-none rounded-[3px]" />
);
const Crowd = ({ n, size }: { n: number; size: number }) => Array.from({ length: n }, (_, i) => <Pet key={i} i={i} size={size} />);
/** The two teams' colours, meeting on the slant. */
const Halves = ({ g }: { g: OnGame }) => <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(104deg, ${teamField(g.away.color, "lit")} calc(50% - .2px), ${teamField(g.home.color, "lit", g.away.color === g.home.color)} calc(50% + .2px))` }} />;

/** A band's height, and what's over it on Home (channels.tsx makes room for both). */
export const BAND_ROOM = 84;
/** A game that's on, in one band: no score on it, so nothing's given away to somebody who's saving it. `room`: its place, till there's an answer. */
export function OnBand({ x, onClick }: { x: On | null; onClick?: (x: On) => void }) {
  if (!x) return <div aria-hidden data-lobby-band="held" className="h-[68px]" />;
  const { away, home } = x.game;
  const n = (x.here ?? 0) + x.couch.length;
  return (
    <button type="button" data-lobby-band={x.game.id} data-here={n || undefined} onClick={() => onClick?.(x)} className="nd-press relative isolate flex min-h-[68px] w-full items-center overflow-hidden rounded-[4px] bg-card text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
      <span aria-hidden className="relative flex w-[112px] flex-none items-center justify-between self-stretch overflow-hidden pl-2.5 pr-5 [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)] max-[359px]:w-[92px] max-[359px]:pl-2 max-[359px]:pr-4">
        <Halves g={x.game} />
        {[away, home].map((t) => (
          <span key={t.id} className="relative max-[359px]:[zoom:.84]">
            <TeamMarkAt t={t} size={36} plain />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1 py-2 pl-2">
        <b className="type-bar-title block text-balance italic">
          {away.name} at {home.name}
        </b>
        <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-detail font-semibold text-muted-foreground">
          <i aria-hidden className="size-2 flex-none rounded-full bg-live" />
          <span className={n ? "max-[359px]:sr-only" : ""}>On now</span>
          {n > 0 && (
            <span className="ml-1 max-[359px]:ml-0">
              <Num n={n} /> watching
            </span>
          )}
        </span>
      </span>
      {x.couch.length > 0 && (
        <span className="flex-none pl-2">
          <span className="sr-only">{couchLine(x.couch.map((w) => w.name))}</span>
          <Faces marks={x.couch} ground="var(--card)" size={28} max={2} />
        </span>
      )}
      <ChevronRight className="ml-1.5 mr-2 size-5 flex-none text-muted-foreground" strokeWidth={2.5} aria-hidden />
    </button>
  );
}

/** Under a game on its league's page, while it's on. `x`: null till they've answered. `tight`: on a tile half the phone's width, how many are in and no faces. */
export function LobbyRow({ x, onClick, tight = false }: { x: On | null; onClick: (x: On) => void; tight?: boolean }) {
  const n = x ? (x.here ?? 0) + x.couch.length : 0;
  return (
    <button type="button" data-lobby-row={x?.game.id ?? "held"} data-here={n || undefined} disabled={!x} onClick={() => x && onClick(x)} className={`nd-press flex w-full items-center border-t border-border bg-card text-left font-bold ${tight ? "min-h-11 gap-1.5 px-2.5 text-body-small" : "min-h-12 gap-2.5 px-3 text-row"} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}>
      <span className="flex-1 whitespace-nowrap">Watch along</span>
      {n > 0 && x && (
        <>
          {!tight && (
            <span aria-hidden className="flex flex-none items-center gap-0.5">
              {x.couch.length > 0 ? <Faces marks={x.couch} ground="var(--card)" size={24} max={3} /> : null}
              <Crowd n={Math.min(x.here ?? 0, x.couch.length ? 2 : 4)} size={22} />
            </span>
          )}
          <span className="flex-none">
            <Num n={n} /> in
          </span>
        </>
      )}
      {!(tight && n) && <ChevronRight className="-mr-1 size-5 flex-none text-muted-foreground max-[374px]:hidden" aria-hidden />}
    </button>
  );
}

// ---------- from inside the couch's watch along ----------

/** Whether its lobby could be going, by the clock alone: a night watched back a week later asks for nothing. */
export const lobbyTime = (at: string | null, now: number) => !!at && now > Date.parse(at) - 45 * 60_000 && now < Date.parse(at) + ON_FOR;

/** The other ways, for a game you're watching along with your couch already: the same sheet. Null: there are none. */
export function useElsewhere(game: OnGame | null, couchIn: Who[]): { go: () => void; sheet: ReactNode } | null {
  const { now } = useLobbies(game && hasLobbies(game.league) ? [{ league: game.league, at: 0, moment: "on" }] : NONE, 0);
  const { ask, sheet } = useLobbyDoor({ inside: true });
  const event = game?.id;
  // Here by whichever way, it's where this game's band brings you back to, if you'd said everybody. (A room of your own has people in it who were asked: a look in here doesn't lose the way to it.)
  useEffect(() => {
    if (event && chosenWith(event) === "all") chooseWith(event, "couch");
  }, [event]);
  if (!now || !game) return null;
  const l = now.games.find((g) => g.league === game.league && g.event === game.id);
  return { go: () => ask({ game, couch: couchIn, here: l?.here ?? null, href: l?.href ?? `/play#join-${game.id}` }), sheet };
}
const NONE: never[] = [];
