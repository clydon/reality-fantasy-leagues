"use client";

// A lobby, before you're in it (docs/PLAN-lobbies.md): what you do in it, who's in it, and Join; or one of your own, for whoever you send its link. Strangers go by the name we deal them, since on a season that's
// over a typed one could say who wins. That some of them are bots is said here, over the button, always, while there's a bot in it.
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Lock, Play, Plus, Send } from "lucide-react";
import { splitFrame } from "@/lib/art-frame";
import { BOT_FACE } from "@/lib/faces";
import { lobbyPaths, seasonLine, type LobbyFace, type LobbyPage } from "@/lib/lobbies";
import { COMPUTERS } from "@/play/computers";
import { Face } from "@/play/pet";
import { Cover } from "../covers/cover";
import { CoverProvider } from "../covers/parts";
import { goTo } from "../nav";

import { FitLine } from "../ui/fit-line";
import { toast } from "../ui/toast";
import { LobbyTop, MyFace, Quiet, Yellow, type LobbyMe } from "./parts";
import { sitHere, useLobbies } from "./read";
import { worldOf, type Cast } from "./show";
import { midway, useWhen } from "./when";

const SEATS = 10;
const H = 310;
/** A bot in a seat has one of the party's own robots' faces, so five of them aren't one robot five times. */
const drawn = (f: LobbyFace, i: number) => (f.bot && f.face === BOT_FACE ? { face: COMPUTERS[i % COMPUTERS.length].face, colour: COMPUTERS[i % COMPUTERS.length].colour } : f);

function Seat({ who, name, you, plus = false, me }: { who?: { face: string; colour: string } | null; name?: string; you?: boolean; plus?: boolean; me?: LobbyMe | null }) {
  return (
    <li className="grid justify-items-center gap-2" data-seat={you ? "you" : who ? "taken" : "empty"}>
      <span className={`relative block rounded-[3px] ${you ? "outline-[3px] outline-offset-[3px] outline-foreground" : ""}`}>
        {you && me ? <MyFace me={me} size={60} /> : who ? <Face face={who.face} colour={who.colour} size={60} /> : <span className="grid size-[60px] place-items-center rounded-[3px] bg-foreground/[.09] text-foreground/75">{plus && <Plus className="size-6" aria-hidden />}</span>}
      </span>
      <b className={`block h-4 w-full text-center leading-none ${you ? "font-extrabold" : "font-semibold text-foreground/85"}`}>{name && <FitLine sizes={[13, 12, 11, 10]}>{name}</FitLine>}</b>
    </li>
  );
}

export function LobbyDoor({ first, kind, cast, me, friends, examples }: { first: LobbyPage; kind: string; cast: Cast; me: LobbyMe | null; friends: boolean; examples: boolean }) {
  const router = useRouter();
  const ep = first.episode.n;
  const { data = first } = useLobbies(first.season.id, ep, first);
  const s = first.season;
  const world = useMemo(() => worldOf(cast, s.artUrl), [cast, s.artUrl]);
  const t = data.lobbies.find((x) => x.kind === kind) ?? first.lobbies.find((x) => x.kind === kind)!;
  const closes = useWhen(t.closes);
  const soon = t.open !== true;
  const [now, setNow] = useState(false);
  const sat = now || !!t.yours;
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
  const line = watch ? "Just the show, and what everybody said." : `${t.line.replace(/\.$/, "")}.`;

  return (
    <CoverProvider value={world}>
      <main data-lobby-door={t.kind} className="relative flex min-h-[100svh] flex-col overflow-x-clip">
        <span aria-hidden className="absolute inset-x-0 top-0 block overflow-hidden opacity-70" style={{ height: H }}>
          {watch ? (
            // eslint-disable-next-line @next/next/no-img-element -- a show's art can be on any address
            <img src={splitFrame(s.backdropUrl ?? s.artUrl).src ?? undefined} alt="" className="size-full object-cover object-[50%_25%]" />
          ) : (
            <span className="absolute left-0 top-0 block w-1/2" style={{ height: H / 2, zoom: 2 }}>
              <Cover kind={t.kind} n={t.kind === "bank" ? 500 : undefined} />
            </span>
          )}
        </span>
        <i aria-hidden className="absolute inset-x-0 top-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.55),rgba(6,8,12,.1)_30%,rgba(6,8,12,.75)_62%,var(--nd-backdrop))]" style={{ height: H + 1 }} />
        <LobbyTop
          up={up}
          me={me}
          right={
            friends ? (
              <span className="flex items-center gap-1.5">
                <Lock className="size-4" strokeWidth={2.75} aria-hidden />
                Private
              </span>
            ) : undefined
          }
        />
        <div className="relative mt-[84px] px-4">
          <h1 ref={top} tabIndex={-1} className="flex min-h-[72px] items-end outline-none">
            <FitLine sizes={[76, 68, 60, 54, 48]} two leading={0.86} className="type-title !leading-[.86]">
              {t.name}
            </FitLine>
          </h1>
          <p className="mt-2 text-body font-bold">{`${seasonLine(s)}, ${s.words.episode} ${ep}`}</p>
          <p className="mt-0.5 text-num font-bold leading-tight">{soon ? "Opens next week." : line}</p>
        </div>

        {soon ? (
          <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
            <p className="mb-5 text-body font-semibold leading-snug">We’re still building this one.</p>
            {other && (
              <Yellow data-next="other" line="In the meantime" onClick={() => goTo(router, lobbyPaths.door(s.id, other.kind, at), true)}>
                {other.kind === "watch" ? "Watch along" : `Play ${other.name}`}
              </Yellow>
            )}
          </div>
        ) : friends ? (
          <OwnLobby t={t} you={you} me={me} examples={examples} />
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
            <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4">
              {watch && t.watch && (t.watch.here > 0 || t.watch.before > 0) && (
                <p className="mb-5 flex items-center gap-2 text-body font-bold">
                  {t.watch.here > 0 && <i className="block size-2.5 rounded-full bg-live" />}
                  {[t.watch.here > 0 ? `${t.watch.here} watching` : null, t.watch.before > 0 ? `${t.watch.before} before you` : null].filter(Boolean).join(", ")}
                </p>
              )}
              {bots.length > 0 && (
                <p data-bots className="mb-4 text-body font-semibold leading-snug">
                  Bots are keeping seats warm. Real people take their places as they come.
                </p>
              )}
              {sat ? (
                <Yellow data-next="sat" off line="Picking opens this week">
                  You’re in
                </Yellow>
              ) : (
                // The name's this phone's own, dealt once it's known here: its line's place is held.
                <Yellow data-next="join" line={you ? `As ${you.name}` : "\u00a0"} onClick={() => (sitHere(s.id, ep, t.kind), setNow(true))}>
                  {watch ? "Start watching" : "Join"}
                </Yellow>
              )}
              {!watch && (
                <Quiet data-next="friends" icon={Link2} onClick={() => goTo(router, lobbyPaths.door(s.id, t.kind, { ...at, friends: true }))}>
                  Invite friends instead
                </Quiet>
              )}
              <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">{[closes ? `Picks close ${midway(closes)}` : null, me ? "Free" : "Free. No account"].filter(Boolean).join(". ")}.</p>
            </div>
          </>
        )}
      </main>
    </CoverProvider>
  );
}

/** One of your own: everybody in it came by its link. */
function OwnLobby({ t, you, me, examples }: { t: LobbyPage["lobbies"][number]; you: LobbyFace | null; me: LobbyMe | null; examples: boolean }) {
  // Private lobbies are the server's next part: till then this is what one looks like, and there's no link to send that would go nowhere.
  const notYet = () => toast("Private lobbies open this week", { quiet: true });
  return (
    <>
      <ul aria-label="Who’s in it" className="relative mt-5 grid grid-cols-5 gap-y-2 px-3">
        <Seat you me={me} who={you} name="You" />
        {Array.from({ length: SEATS - 1 }, (_, i) => (
          <Seat key={i} plus />
        ))}
      </ul>
      <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4">
        <span data-link className="flex h-[52px] items-center gap-2.5 rounded-[4px] bg-foreground/[.12] px-3.5 text-body font-bold">
          <Link2 className="size-5 flex-none" strokeWidth={2.5} aria-hidden />
          gameyourshow.com/KQRM
        </span>
        <div className="mt-2">
          <Yellow data-next="send" icon={Send} onClick={notYet}>
            Send the link
          </Yellow>
        </div>
        <Quiet data-next="alone" icon={Play} line="They can catch up whenever they like" onClick={notYet}>
          Start without them
        </Quiet>
        <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">{t.closes ? "Free." : me ? "Free, for you and for them." : "Free. No account, for you or for them."}{examples ? " The link’s an example." : ""}</p>
      </div>
    </>
  );
}
