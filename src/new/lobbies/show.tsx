"use client";

// A show, and everything on it you could walk into (docs/PLAN-lobbies.md; the user, 2026-12-28: "I want this to feel almost like a video game lobby selector"). One thing here changes the page, the episode;
// everything else is a way in, and there's no yellow till you're at a door. What's still to come stands after what's open. Nothing here says what happened, whichever episode's looked at: a cover's people are
// the season's as it began (lib/server/lobby-pages.ts castOf).
import { epTitle } from "@/lib/game/show-words";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { beforeYou, howMany, inOrder, lobbyPaths, nameSaid, seasonLine, type LobbyEpisode, type LobbyPage, type LobbyTile } from "@/lib/lobbies";
import { RedditMark } from "@/play/room/foot";
import { step } from "@/lib/step";
import type { CoverWorld } from "../covers/cast";
import { Cover } from "../covers/cover";
import { CoverProvider } from "../covers/parts";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { FitLine } from "../ui/fit-line";
import { Banner, Head, LobbyTop, type LobbyMe } from "./parts";
import { useLobbies } from "./read";
import { LobbyRow } from "./row";
import { before as until, useDay, useWhen } from "./when";

export type Cast = { name: string; photo: string | null }[];
/** Who and what the covers are drawn from: nobody's said to have gone, and nobody has points. */
export const worldOf = (cast: Cast, art: string | null): CoverWorld => ({ sport: false, art, people: cast, gone: [], couch: [], teams: [] });

/** The one thing here that changes the page. */
function Episodes({ all, on, word, onPick }: { all: LobbyEpisode[]; on: number; word: string; onPick: (n: number) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const day = useDay();
  const next = all.find((e) => e.state === "next");
  const when = useWhen(next?.airAt ?? null);
  // The one it's on is in sight, wherever along a long season it is.
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el && row.current) row.current.scrollLeft = Math.max(0, el.offsetLeft - (row.current.clientWidth - el.offsetWidth) / 2);
  }, [on, when]);
  return (
    <div className="mt-3 flex items-center pl-4">
      <b className="mr-3 flex-none text-body font-bold">{word}</b>
      <div ref={row} role="group" aria-label={`Which ${word.toLowerCase()}`} className="relative flex min-w-0 flex-1 gap-1.5 overflow-x-auto overscroll-x-contain pr-4 [scrollbar-width:none]">
        {all.map((e) => {
          const lit = e.n === on;
          return (
            <button key={e.n} type="button" data-ep={e.n} aria-pressed={lit} aria-label={`${epTitle({ episode: word }, e.n)}${e === next ? (when ? `, ${when}` : "") : day(e.airAt) ? `, ${day(e.airAt)}` : ""}`} onClick={() => onPick(e.n)} className={`nd-press h-[54px] flex-none rounded-[3px] leading-none ${e === next ? "min-w-[104px] px-3.5 text-body font-bold" : "w-[52px]"} ${lit ? "chosen" : "bg-foreground/[.07] text-foreground/85"}`}>
              {e === next ? (
                (when ?? "Next")
              ) : (
                <>
                  <b className="type-num block leading-none" style={{ fontSize: 22 }}>
                    {e.n}
                  </b>
                  {day(e.airAt) && <span className="mt-1 block whitespace-nowrap text-detail font-semibold leading-none">{day(e.airAt)}</span>}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One of the night's comments, where one's been found that gives nothing away (from its first two minutes), landing at its moment on the whole of the episode. What's ahead is only ever flat. */
function Said({ said }: { said: { at: number; text: string } }) {
  const s = Math.floor(said.at / 1000);
  return (
    <span className="mt-2.5 block">
      <span className="line-clamp-2 w-fit max-w-full rounded-[4px] bg-[#3a4763] px-3 py-1.5 text-row font-extrabold leading-tight">{said.text}</span>
      <span className="mt-1.5 flex items-center gap-2.5">
        <b className="type-num leading-none" style={{ fontSize: 19 }}>
          {`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}
        </b>
        <span aria-hidden className="relative block h-[3px] flex-1 bg-[repeating-linear-gradient(90deg,rgba(243,246,251,.3)_0_4px,transparent_4px_6px)]">
          <i className="absolute -top-2 left-0 block h-[19px] w-1 rounded-full bg-foreground" />
        </span>
      </span>
    </span>
  );
}

/** Just the show and the crowd: who's here now, and who was. */
function Along({ t, episode, href, quiet }: { t: LobbyTile; episode: LobbyEpisode; href: string; quiet: boolean }) {
  const n = howMany(t);
  const when = useWhen(episode.state === "next" ? episode.airAt : null);
  const before = t.watch && beforeYou(t.watch);
  return (
    <NavLink data-lobby="watch" href={href} className="nd-press relative mx-4 mt-3 block overflow-hidden rounded-[4px] bg-[#1b2740] px-3.5 pb-3 pt-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
      <span className="flex h-8 items-center justify-between gap-2">
        <span className="flex items-center gap-2.5">
          <RedditMark size={26} on="#ff4500" />
          <b className="type-title !leading-none" style={{ fontSize: 28 }}>
            {t.name}
          </b>
        </span>
        {n > 0 && (
          <span className={`flex items-baseline gap-1.5 text-detail font-bold ${quiet ? "invisible" : ""}`}>
            <i className="block size-2.5 self-center rounded-full bg-live" />
            <b className="type-num leading-none" style={{ fontSize: 27 }}>
              {n.toLocaleString("en-US")}
            </b>
            watching
          </span>
        )}
      </span>
      {episode.state === "next" ? (
        <span className="mt-3 block h-[22px] text-body font-semibold leading-snug">{when ? `${when}. Comments and polls.` : ""}</span>
      ) : (
        <>
          {t.watch?.comment && <Said said={t.watch.comment} />}
          <span className="mt-2.5 flex items-baseline justify-between gap-3 text-body-small font-semibold leading-snug">
            <span>{t.watch?.comments ? "Comments as you watch" : "Everybody’s comments as you watch"}</span>
            {before && <span className={`flex-none ${quiet ? "invisible" : ""}`}>{before}</span>}
          </span>
        </>
      )}
    </NavLink>
  );
}
/** Into Start a game: everything there is. */
export const YourRules = ({ me, kinds = ["fantasy", "bank", "pool", "see"] }: { me: LobbyMe | null; kinds?: string[] }) => (
  <a data-lobby="own" href={me && !me.guest ? paths.games : paths.start(1)} className="nd-press relative mx-4 mt-[18px] flex h-24 items-center justify-between overflow-hidden rounded-[4px] bg-[#1b2233] px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
    <span aria-hidden className="absolute inset-y-0 right-0 grid w-[46%] grid-cols-2 opacity-55 [mask-image:linear-gradient(90deg,transparent,#000_45%)]">
      {kinds.map((k) => (
        <span key={k} className="relative block h-12 overflow-hidden">
          <span className="absolute left-0 top-0 block w-full" style={{ height: 48 / 0.55, zoom: 0.55 }}>
            <Cover kind={k} n={k === "bank" ? 100 : undefined} />
          </span>
        </span>
      ))}
    </span>
    <span className="relative">
      <b className="type-title block !leading-none" style={{ fontSize: 28 }}>
        Your own rules
      </b>
      <span className="mt-1.5 block text-body font-bold leading-tight">Thousands of games.</span>
      {(!me || me.guest) && <span className="mt-0.5 block text-body-small font-semibold text-foreground/85">Free account</span>}
    </span>
    <ChevronRight className="relative size-7 flex-none" strokeWidth={2.75} aria-hidden />
  </a>
);

/** What isn't open yet, all of it in one quiet place under everything that is (the owner, 2026-12-28: a page mostly of closed rows read as a closed page). */
function Coming({ of, hrefOf }: { of: LobbyTile[]; hrefOf: (t: LobbyTile) => string }) {
  return (
    <section data-coming={of.length} className="mx-4 mt-2 rounded-[4px] bg-[#131824] px-3.5 pb-3 pt-3.5">
      <h2 className="text-body-small font-bold text-foreground/85">Opening next week</h2>
      <ul className="mt-2 grid grid-cols-2 gap-x-3">
        {of.map((t) => (
          <li key={t.kind}>
            <NavLink data-lobby={t.kind} data-soon href={hrefOf(t)} className="nd-press flex h-12 items-center gap-2.5 text-body-small font-bold leading-tight text-foreground/85 focus-visible:outline-2 focus-visible:outline-foreground">
              <span aria-hidden className="relative block h-9 w-14 flex-none overflow-hidden rounded-[3px] opacity-70">
                <span className="absolute left-0 top-0 block w-full" style={{ height: 36 / 0.4, zoom: 0.4 }}>
                  <Cover kind={t.kind} n={t.kind === "bank" ? 500 : undefined} />
                </span>
              </span>
              {nameSaid(t)}
            </NavLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ShowLobbies({ first, cast, me, friends }: { first: LobbyPage; cast: Cast; me: LobbyMe | null; /** They came to make one of their own. */ friends: boolean; }) {
  const router = useRouter();
  const [ep, setEp] = useState(first.episode.n);
  const { data = first, isPlaceholderData } = useLobbies(first.season.id, ep, first);
  const s = first.season;
  useEffect(() => step("lobby.show", s.id), [s.id]);
  const world = useMemo(() => worldOf(cast, s.artUrl), [cast, s.artUrl]);
  // Another episode's names stay up while its numbers come: never the last one's numbers.
  const quiet = data.episode.n !== ep || (isPlaceholderData && ep !== first.episode.n);
  const episode = first.episodes.find((e) => e.n === ep) ?? first.episode;
  const at = { episode: ep, friends };
  const pick = (n: number) => {
    setEp(n);
    router.replace(lobbyPaths.show(s.id, { episode: n, friends }), { scroll: false });
  };
  const of = (g: LobbyTile["group"]) => data.lobbies.filter((t) => t.group === g);
  const watch = of("watch")[0];
  const [night, season] = [inOrder(of("episode").filter((t) => !friends || t.open === true), (t) => (t.open === true ? t.kind : "")), of("season")];
  const coming = [...night, ...season].filter((t) => t.open !== true);
  const closing = night.find((t) => t.closes)?.closes ?? null;
  const by = useWhen(closing);
  const date = useDay()(episode.airAt, true);
  return (
    <CoverProvider value={world}>
      <main data-lobbies={s.id} className="pb-10">
        <Banner art={s.backdropUrl ?? s.artUrl} h={176}>
          <LobbyTop up={me && !me.guest ? paths.games : lobbyPaths.front} me={me} />
          <h1 className="absolute inset-x-4 bottom-0">
            <FitLine sizes={[62, 56, 50, 46, 42]} two leading={0.88} className="type-title !leading-[.88]">
              {seasonLine(s)}
            </FitLine>
          </h1>
        </Banner>
        {first.episodes.length > 1 && <Episodes all={first.episodes} on={ep} word={s.words.episode} onPick={pick} />}
        {friends && <p className="mt-4 px-4 text-body font-bold">Pick a game, then send your friends the link.</p>}
        {watch && !friends && <Along t={watch} episode={episode} href={lobbyPaths.door(s.id, "watch", at)} quiet={quiet} />}
        {night.some((t) => t.open === true) && (
          <>
            {/* (By its day too: it's what tells somebody they're on the right season.) */}
            <Head right={date && <span data-date className="text-body font-medium">{date}</span>}>{epTitle(s.words, ep)}</Head>
            <div className="grid gap-2 px-4">
              {night.filter((t) => t.open === true).map((t) => (
                <LobbyRow key={t.kind} t={t} own={friends} href={t.yours && !friends ? lobbyPaths.mine(t.yours) : lobbyPaths.door(s.id, t.kind, at)} quiet={quiet} />
              ))}
            </div>
            {by && <p className="mt-2.5 px-4 text-body-small font-semibold text-foreground/85">{`Get your picks in ${until(by)}.`}</p>}
          </>
        )}
        {season.some((t) => t.open === true) && !friends && (
          <>
            <Head right={me && !me.guest ? undefined : "Free account"}>All season</Head>
            <div className="grid gap-2 px-4">
              {season.filter((t) => t.open === true).map((t) => (
                <LobbyRow key={t.kind} t={t} href={lobbyPaths.door(s.id, t.kind, at)} quiet={quiet} />
              ))}
            </div>
          </>
        )}
        <YourRules me={me} />
        {coming.length > 0 && !friends && <Coming of={coming} hrefOf={(t) => lobbyPaths.door(s.id, t.kind, at)} />}
      </main>
    </CoverProvider>
  );
}
