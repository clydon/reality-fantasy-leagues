"use client";

// A lobby, before you're in it (docs/PLAN-lobbies.md): what you do in it, who's in it, and Join; or one of your own, for whoever you send its link. Strangers go by the name we deal them, since on a season that's
// over a typed one could say who wins. That some of them are bots is said here, over the button, always, while there's a bot in it.
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { Link2, Plus } from "lucide-react";
import { splitFrame } from "@/lib/art-frame";
import { BOT_FACE } from "@/lib/faces";
import { lineSaid, lobbyPaths, nameSaid, seasonLine, type LobbyFace, type LobbyPage, type LobbyScoring } from "@/lib/lobbies";
import { step } from "@/lib/step";
import { COMPUTERS } from "@/play/computers";
import { Face } from "@/play/pet";
import { Cover } from "../covers/cover";
import { CoverProvider } from "../covers/parts";
import { goTo } from "../nav";

import { FitLine } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { Held, LobbyTop, MyFace, Quiet, Yellow, type LobbyMe } from "./parts";
import { HowYouScore } from "./scoring";
import { isPrivate, MakeOwn } from "./own";
import { join, useLobbies } from "./read";
import { worldOf, type Cast } from "./show";
import { before, useEpisodeSaid, useWhen } from "./when";

const SEATS = 10;
const H = 310;
/** A bot in a seat has one of the party's own robots' faces, so five of them aren't one robot five times. */
export const drawn = (f: LobbyFace, i: number) => (f.bot && f.face === BOT_FACE ? { face: COMPUTERS[i % COMPUTERS.length].face, colour: COMPUTERS[i % COMPUTERS.length].colour } : f);

export function Seat({ who, name, you, plus = false, me, onTap }: { /** Whoever runs it, on somebody in it. */ onTap?: () => void; who?: { face: string; colour: string } | null; name?: string; you?: boolean; plus?: boolean; me?: LobbyMe | null }) {
  return (
    <li className="relative grid justify-items-center gap-2 max-[339px]:[zoom:.86]" data-seat={you ? "you" : who ? "taken" : "empty"}>
      <span className={`relative block rounded-[3px] ${you ? "outline-[3px] outline-offset-[3px] outline-foreground" : ""}`}>
        {you && me ? <MyFace me={me} size={60} /> : who ? <Face face={who.face} colour={who.colour} size={60} /> : <span className="grid size-[60px] place-items-center rounded-[3px] bg-foreground/[.09] text-foreground/75">{plus && <Plus className="size-6" aria-hidden />}</span>}
      </span>
      {onTap && <button type="button" data-seat-tap aria-label={`Take ${name} out`} onClick={onTap} className="absolute inset-0 rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground" />}
      {name && <b className={`block h-4 w-full px-1 text-center leading-none ${you ? "font-extrabold" : "font-semibold text-foreground/85"}`}><FitLine sizes={[13, 12, 11, 10]}>{name}</FitLine></b>}
    </li>
  );
}

/** The game's own cover behind the top of its page, gone into the page. */
export function DoorArt({ s, kind }: { s: Pick<LobbyPage["season"], "artUrl" | "backdropUrl">; kind: string }) {
  return (
    <>
      <span aria-hidden className="absolute inset-x-0 top-0 block overflow-hidden opacity-70" style={{ height: H }}>
        {kind === "watch" ? (
          // eslint-disable-next-line @next/next/no-img-element -- a show's art can be on any address
          <img src={splitFrame(s.backdropUrl ?? s.artUrl).src ?? undefined} alt="" className="size-full object-cover object-[50%_25%]" />
        ) : (
          <span className="absolute left-0 top-0 block w-full" style={{ height: H / 2, zoom: 2 }}>
            <Cover kind={kind} n={kind === "bank" ? 500 : undefined} />
          </span>
        )}
      </span>
      <i aria-hidden className="absolute inset-x-0 top-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.55),rgba(6,8,12,.1)_30%,rgba(6,8,12,.75)_62%,var(--background))]" style={{ height: H + 1 }} />
    </>
  );
}
export function DoorName({ head, name, on, line, near = false }: { /** There's more under it than on most: it stands higher. */ near?: boolean; head?: RefObject<HTMLHeadingElement | null>; name: string; on: string; line: string }) {
  return (
    <div className={`relative px-4 ${near ? "mt-[52px]" : "mt-[84px]"}`}>
      <h1 ref={head} tabIndex={-1} className="flex min-h-[72px] items-end outline-none">
        <FitLine sizes={name.length > 15 ? [60, 56, 52, 48, 44, 40] : [76, 68, 60, 54, 48, 42]} two leading={0.86} className="type-title !leading-[.86]">
          {/* Three words are two lines and never three. */}
          {name.split(" ").length > 2 ? name.replace(" ", "\u00a0") : name}
        </FitLine>
      </h1>
      <p className="mt-2 text-body font-bold">{on}</p>
      <p className="mt-0.5 text-balance text-num font-bold leading-tight">{line}</p>
    </div>
  );
}

export function LobbyDoor({ first, kind, cast, me, friends, scoring }: { /** Where it's played for fantasy points: how they're made. */ scoring: LobbyScoring | null; first: LobbyPage; kind: string; cast: Cast; me: LobbyMe | null; friends: boolean }) {
  const router = useRouter();
  const ep = first.episode.n;
  const { data = first, refetch } = useLobbies(first.season.id, ep, first);
  const s = first.season;
  const world = useMemo(() => worldOf(cast, s.artUrl), [cast, s.artUrl]);
  const t = data.lobbies.find((x) => x.kind === kind) ?? first.lobbies.find((x) => x.kind === kind)!;
  const closes = useWhen(t.closes);
  const episodeSaid = useEpisodeSaid();
  const soon = t.open !== true;
  const sat = !!t.yours;
  /** They've started the episode in another of its games: the way back to that one's here in Join's place. */
  const shut = !!t.started && !sat;
  const theirs = data.lobbies.find((x) => x.yours && x.kind !== "watch");
  const watch = t.kind === "watch";
  const at = { episode: ep };
  const up = lobbyPaths.show(s.id, at);
  const you = t.you ?? null;
  const people = t.who.filter((w) => !w.bot);
  const bots = t.who.filter((w) => w.bot);
  const other = first.lobbies.find((x) => x.open === true && x.group === "episode") ?? first.lobbies.find((x) => x.kind === "watch");
  const top = useRef<HTMLHeadingElement>(null);
  // Another lobby in this one's place (your friends' own): its top, and said to whoever's listening.
  useEffect(() => {
    if (friends) top.current?.focus({ preventScroll: true });
  }, [friends]);
  // (Making one of their own is counted apart: own.tsx.)
  useEffect(() => {
    if (!friends && !soon) step("lobby.open", s.id);
  }, [friends, soon, s.id]);
  const [going, setGoing] = useState(false);
  /** They're further back on this show than the episode: said first, since who there is to pick says who's gone. */
  const [ahead, setAhead] = useState<string | null>(null);
  const go = async () => {
    if (going) return;
    setGoing(true);
    try {
      // (A whole load: somebody with no account's signed in by the answer, which every page reads as it's made.)
      // In the door's place, so Back from it is the list they came from.
      const is = await join(s.id, ep, t.kind, !!ahead);
      step("lobby.join", s.id);
      location.replace(watch ? lobbyPaths.watch(s.id, ep, is.lobby, { only: true }) : is.go);
    } catch (e) {
      const x = e as Error & { why?: string; may?: boolean };
      setGoing(false);
      if (x.why === "ahead" && x.may) setAhead(x.message);
      else {
        toast(x.message, { quiet: true });
        // Started somewhere else since this was asked for: it's asked again, and says so itself.
        if (x.why === "started") void refetch();
      }
    }
  };
  const line = watch ? "Just the show, and what everybody said." : `${lineSaid(t.line)}.`;

  return (
    <CoverProvider value={world}>
      <main data-lobby-door={t.kind} className="relative flex min-h-[100svh] flex-col overflow-x-clip">
        <DoorArt s={s} kind={t.kind} />
        <LobbyTop
          up={up}
          me={me}
          right={
            friends ? isPrivate : undefined
          }
        />
        <DoorName near={!!scoring && !friends} head={top} name={nameSaid(t)} on={`${seasonLine(s)}, ${episodeSaid(s.words.episode, first.episode)}`} line={soon ? "Opens next week." : line} />

        {soon ? (
          <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
            <p className="mb-5 text-body font-semibold leading-snug">We’re still building this one.</p>
            {other && (
              <Yellow data-next="other" line="In the meantime" onClick={() => goTo(router, lobbyPaths.door(s.id, other.kind, at), true)}>
                {other.kind === "watch" ? "Watch along" : `Play ${nameSaid(other)}`}
              </Yellow>
            )}
          </div>
        ) : friends ? (
          <MakeOwn season={s.id} episode={ep} kind={t.kind} you={you} me={me} />
        ) : (
          <>
            {!watch && (
              <ul aria-label="Who’s in it" className="relative mt-5 grid grid-cols-5 gap-y-2 px-3">
                <Seat you me={me} who={you} name={sat ? "You" : "You?"} />
                {people.slice(0, SEATS - 1).map((w, i) => (
                  <Seat key={`p${i}`} who={w} name={w.name} />
                ))}
                {bots.map((w, i) => (
                  <Seat key={`b${i}`} who={drawn(w, i)} />
                ))}
                {Array.from({ length: Math.max(0, SEATS - 1 - people.length - bots.length) }, (_, i) => (
                  <Seat key={`e${i}`} />
                ))}
              </ul>
            )}
            {/* (On a short phone that there are bots is said first: it's to be read before Join, and the points can wait for a scroll.) */}
            {scoring && <HowYouScore of={scoring} className="mt-3.5 [@media(max-height:700px)]:order-1" />}
            <div className="relative mt-auto px-4 pt-4">
              {watch && t.watch && (t.watch.here > 0 || t.watch.before > 0) && (
                <p className="mb-5 flex items-center gap-2 text-body font-bold">
                  {t.watch.here > 0 && <i className="block size-2.5 rounded-full bg-live" />}
                  {[t.watch.here > 0 ? `${t.watch.here} watching` : null, t.watch.before > 0 ? `${t.watch.before} before you` : null].filter(Boolean).join(", ")}
                </p>
              )}
              {bots.length > 0 && !shut && (
                <p data-bots className="text-body font-semibold leading-snug">
                  Bots are keeping seats warm. Real people take their places as they come.
                </p>
              )}
              {shut && (
                <p data-shut className="mt-4 text-body font-semibold leading-snug">
                  You’ve started this {s.words.episode.toLowerCase()}, so its other games have closed.
                </p>
              )}
              {ahead && (
                <p role="alert" data-ahead className="mt-4 text-body font-semibold leading-snug">
                  {ahead}
                </p>
              )}
            </div>
            <Held>
              {/* The name's this phone's own, dealt once it's known here: its line's place is held. */}
              {shut ? (
                <Yellow data-next="theirs" onClick={() => goTo(router, theirs?.yours ? lobbyPaths.mine(theirs.yours) : up, true)}>
                  {theirs ? `Back to ${nameSaid(theirs)}` : "See what’s open"}
                </Yellow>
              ) : (
              <Yellow data-next="join" busy={going} line={you && !sat ? `As ${you.name}` : "\u00a0"} onClick={go}>
                {sat ? "Back in" : watch ? "Start watching" : ahead ? "Join anyway" : "Join"}
              </Yellow>
              )}
            </Held>
            <div className="relative order-2 -mt-2 px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
              {!watch && !shut && (
                <Quiet data-next="friends" icon={Link2} onClick={() => goTo(router, lobbyPaths.door(s.id, t.kind, { ...at, friends: true }))}>
                  Invite friends instead
                </Quiet>
              )}
              <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">{[closes ? `Get in ${before(closes)}` : null, me ? "Free" : "Free. No account"].filter(Boolean).join(". ")}.</p>
            </div>
          </>
        )}
      </main>
    </CoverProvider>
  );
}
