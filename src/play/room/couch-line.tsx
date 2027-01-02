"use client";

// A game of yours on the same match-up, over the party's own page (docs/PLAN-guests.md, "The couch line"): whose it is, where you are and with how much. It's
// yours alone, so it says so, it's on a band of its own over everything of the party's, and nothing of it goes to the room: this file has no way to one.
// Asked of our server by somebody signed in and by nobody else, as the game opens and as its score moves, at most once a minute; and only as far as this phone's
// got, so what's on it is never ahead of the plays under it.
import { useEffect, useRef, useState } from "react";
import { ChevronRight, EyeOff, Sofa } from "lucide-react";
import { readPartyGames, writeHere, type PartyGame } from "../../lib/party";
import { useHere } from "../here";
import { Face as Photo } from "../../new/show/parts";
import type { Side } from "../../new/sports/live-strip";
import { headshotOf } from "../../new/sports/midgame/parts";
import { FitLine } from "../../new/ui/fit-line";
import { Sheet } from "../parts";
import { Face } from "../pet";
import { useLeague } from "../league";

const EVERY_MS = 60_000;

/** `at`: the last play reached (ms), or a moment before the first; `sig`: what moves it, the score; `over`: the end's been reached. */
export function usePartyGames(o: { league: string; event: string; at: number; sig: string; over: boolean } | null): { games: PartyGame[]; /** The play they were read at, never past the one this phone's at (`now`). */ asOf: number; now: number } {
  const here = useHere();
  const [got, setGot] = useState<{ me: string; at: number; games: PartyGame[] } | null>(null);
  const now = useRef(o);
  const asked = useRef(0);
  useEffect(() => {
    now.current = o;
  });
  const [me, sig] = [here?.id, o && `${o.event}:${o.sig}:${o.over}`];
  // A television put further back: what's there was read ahead of it.
  const ahead = !!got && !!o && got.at > o.at;
  useEffect(() => {
    if (!here || !sig) return;
    let on = true;
    /** Its time came with the phone put away: as it's picked up. */
    let missed = false;
    const ask = async () => {
      const q = now.current;
      if (!q) return;
      if ((missed = document.visibilityState !== "visible")) return;
      asked.current = Date.now();
      const at = Math.floor(q.at);
      const games = await readPartyGames(here, { ...q, at });
      if (!on) return;
      if (games === "out") return writeHere(null);
      if (games) setGot({ me: here.id, at, games });
    };
    const id = window.setTimeout(() => void ask(), Math.max(0, asked.current + EVERY_MS - Date.now()));
    const seen = () => void (missed && ask());
    document.addEventListener("visibilitychange", seen);
    return () => {
      on = false;
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", seen);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- by who it is and not the note's every word
  }, [me, sig, ahead]);
  return { games: got && got.me === me && !ahead ? got.games : NONE, asOf: got?.at ?? 0, now: Math.floor(o?.at ?? 0) };
}
const NONE: PartyGame[] = [];

/** What it goes by on one line: "Pick'em". Which week it is, is the game this is all on. */
const shortName = (g: PartyGame) => g.name.replace(/ · Week \d+$/, "");
/** Who you said, as everybody says it: "Colts". */
const pickOf = (g: PartyGame, sides: Side[]) => sides.find((s) => s.name === g.pick)?.short ?? g.pick;
const stand = (g: PartyGame, sides: Side[]) => [g.place, g.points].filter(Boolean).join(", ") || (g.pick ? `You said ${pickOf(g, sides)}` : g.people.length ? `${g.people.length} of yours playing` : "");

/** `still`: a question's up, so it doesn't come in under anybody's thumb: it waits for a quiet moment, and then it's there for good. */
export function CouchLine({ of: { games, asOf, now }, sides, late, still = false, foot = false }: { of: ReturnType<typeof usePartyGames>; /** The two that are playing. */ sides: Side[]; /** This phone's behind the app's own pages. */ late: boolean; still?: boolean; /** On the last page, in its flow. */ foot?: boolean }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(foot);
  if (games.length && !shown && !still) setShown(true);
  if (!games.length || !shown) return null;
  const one = games.length === 1 ? games[0] : null;
  const about = one ? shortName(one) : `${games.length} games of yours`;
  return (
    <>
      <button type="button" data-couch-line={games.length} data-as-of={`${asOf} ${now}`} onClick={() => setOpen(true)} aria-label={`${about}${one ? `${one.couch ? `, ${one.couch}` : ""}, ${stand(one, sides)}` : ""}. Only you see this`} className={`nd-press relative z-20 flex w-full flex-none items-center gap-2.5 bg-black px-4 text-left text-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${foot ? "min-h-[58px] border-b border-white/15" : "min-h-11 border-b border-border pt-[env(safe-area-inset-top,0px)]"}`}>
        <Sofa className="size-[18px] flex-none text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 leading-tight">
          {/* Never cut: the game over whose it is, each a size down or on two lines before it loses a letter. */}
          <b className="block font-semibold">
            <FitLine two sizes={[14, 13]}>
              {about}
            </FitLine>
          </b>
          <span className="flex items-center gap-1 text-muted-foreground">
            <EyeOff className="size-3.5 flex-none" aria-hidden />
            <span className="block min-w-0 flex-1">
              <FitLine two sizes={[13, 12]}>
                {one?.couch ?? "Only you see this"}
              </FitLine>
            </span>
          </span>
        </span>
        {one && <b className="type-num max-w-[50%] flex-none text-right text-num-row leading-tight">{stand(one, sides)}</b>}
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={one ? one.name : "Your games on this"} line={one?.couch ?? undefined}>
        <p className="type-small mb-3 flex items-center gap-1.5 text-muted-foreground">
          <EyeOff className="size-4" aria-hidden />
          Only you see this
        </p>
        <div className="flex flex-col gap-7">
          {games.map((g) => (
            <Game key={g.id} g={g} sides={sides} late={late} head={!one} />
          ))}
        </div>
      </Sheet>
    </>
  );
}

function Game({ g, sides, late, head }: { g: PartyGame; sides: Side[]; late: boolean; head: boolean }) {
  const league = useLeague();
  return (
    <section data-couch-game={g.id}>
      {head && (
        <h3 className="mb-2">
          <b className="type-head block">{g.name}</b>
          {g.couch && <span className="type-small block text-muted-foreground">{g.couch}</span>}
        </h3>
      )}
      {g.pick && <p className="type-row mb-2 font-semibold">You said {pickOf(g, sides)}</p>}
      {g.people.length > 0 && (
        <ul data-couch-people={g.people.length} className="mb-3">
          {g.people.map((p, i) => (
            <li key={i} className="flex min-h-13 items-center gap-3 border-b border-border last:border-0">
              <Photo src={p.athlete && headshotOf(league, p.athlete)} name={p.name} alt="" aria-hidden className="size-9 flex-none rounded-full" />
              <span className={`type-row min-w-0 flex-1 truncate font-semibold ${p.bench ? "text-muted-foreground" : ""}`}>
                {p.name}
                {p.bench && <span className="type-small ml-2 font-normal">bench</span>}
              </span>
              {p.points && <b className={`type-num text-num-row flex-none ${p.bench ? "text-muted-foreground" : ""}`}>{p.points}</b>}
            </li>
          ))}
        </ul>
      )}
      {g.table.length > 0 ? (
        <ol data-couch-table={g.table.length} className="-mx-4">
          {g.table.map((r, i) => (
            <li key={i} className={`flex min-h-11 items-center gap-3 px-4 ${r.you ? "chosen" : ""}`}>
              <span className="type-num w-5 flex-none text-num-row text-muted-foreground">{r.place}</span>
              <Face face={r.face} colour={r.colour} size={28} name={r.name} />
              <b className={`type-row min-w-0 flex-1 truncate ${r.you ? "font-extrabold" : "font-semibold"}`}>{r.you ? "You" : r.name}</b>
              {r.points && <b className="type-num text-num-row flex-none">{r.points}</b>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="type-small text-muted-foreground">{late ? "Where everybody stands shows when you’ve got to the end" : "Nobody has any points yet"}</p>
      )}
      <a href={g.href} data-couch-open className="nd-press mt-3 flex min-h-12 items-center justify-between gap-3 rounded-[3px] bg-secondary px-3.5 py-2 focus-visible:outline-2 focus-visible:outline-foreground">
        <span>
          <b className="type-row block">Open its page</b>
          {late && <span className="type-small block text-muted-foreground">It’s further on than you are, so it may give the score away</span>}
        </span>
        <ChevronRight className="size-5 flex-none" aria-hidden />
      </a>
    </section>
  );
}
