"use client";

// A private lobby (docs/PLAN-lobbies.md, "A private one"): the same game with nobody in it but who you send its link to. `MakeOwn` is its first step, on the game's own door; `FriendsDoor` is what whoever's sent
// the link opens (gameyourshow.com/KSRM); `SendLink` is what's at its foot once you're in (in.tsx). Friends go by the name each gives, since they know each other: a stranger in a public one never does.
import { useMemo, useState } from "react";
import { Lock, Send } from "lucide-react";
import { lineSaid, lobbyPaths, nameSaid, seasonLine, type LobbyFace } from "@/lib/lobbies";
import type { LobbyDoor as Found } from "@/lib/server/show-lobbies";
import { step } from "@/lib/step";
import type { Me } from "@/play/keep";
import { MeRow } from "@/play/me";
import { CoverProvider } from "../covers/parts";
import { toast } from "../ui/toast";
import { DoorArt, DoorName, Seat } from "./door";
import { LobbyTop, Yellow, type LobbyMe } from "./parts";
import { intoOwn, useOnce, useYou, type No } from "./read";
import { worldOf, type Cast } from "./show";
import { before, useEpisodeSaid, useWhen } from "./when";

/** Seats a private one shows as it stands: the ones taken, and room for as many more as make two rows. */
const SHOWN = 10;
export const isPrivate = (
  <span className="flex items-center gap-1.5">
    <Lock className="size-4" strokeWidth={2.75} aria-hidden />
    Private
  </span>
);
export const roomLeft = (there: number, of: number) => Math.max(0, Math.min(of, Math.max(SHOWN, Math.ceil((there + 1) / 5) * 5)) - there);

/** Your name where you've no account, and the way in. `ask`: what's sent, but for who you are. */
function Enter({ me, dealt, ask, children, line }: { me: LobbyMe | null; dealt: LobbyFace | null; ask: Record<string, unknown>; children: string; line: string }) {
  const [mine, setMine] = useState<Me | null>(null);
  const [early, setEarly] = useState("");
  const [no, setNo] = useState<No | null>(null);
  const [going, setGoing] = useState(false);
  const known = me && !me.guest;
  const from = me?.guest && me.face ? { face: me.face, colour: me.colour } : dealt;
  const as: Me | null = mine ?? (from && { face: from.face, colour: from.colour, name: early });
  const go = async () => {
    if (going) return;
    setGoing(true);
    try {
      // (A whole load: who's signed in is new. In this page's place, so Back is where they came from.)
      const is = await intoOwn({ ...ask, // (Tapped before who they'd be has come, the name they gave still goes with it.)
        ...(known ? {} : !as ? (early.trim() ? { name: early.trim() } : {}) : { name: as.name.trim(), face: as.face, colour: as.colour }), ...(no?.why === "ahead" ? { anyway: true } : {}) });
      if (typeof ask.season === "string") step("private.make", ask.season);
      location.replace(is.go);
    } catch (e) {
      const x = e as No;
      // Taken out while this was open: the page itself has what to say of it.
      if (x.why === "out") return void location.reload();
      setGoing(false);
      setNo(x);
      if (x.field !== "name" && !(x.why === "ahead" && x.may)) toast(x.message, { quiet: true });
    }
  };
  return (
    <>
      {!known && (
        <div className="mb-3">
          <MeRow early={[early, setEarly]} me={as} onMe={(x) => (setMine(x), setNo(null))} bad={no?.field === "name"} />
        </div>
      )}
      {(no?.field === "name" || (no?.why === "ahead" && no.may)) && (
        <p role="alert" className="mb-3 text-body font-semibold leading-snug">
          {no.message}
        </p>
      )}
      <Yellow data-next="own" busy={going} line={line} onClick={go}>
        {no?.why === "ahead" && no.may ? "Go in anyway" : children}
      </Yellow>
    </>
  );
}

export function MakeOwn({ season, episode, kind, you, me }: { season: string; episode: number; kind: string; you: LobbyFace | null; me: LobbyMe | null }) {
  return (
    <>
      <ul aria-label="Who’s in it" className="relative mt-5 grid grid-cols-5 gap-y-2 px-3">
        <Seat you me={me} who={you} name="You" />
        {Array.from({ length: SHOWN - 1 }, (_, i) => (
          <Seat key={i} plus />
        ))}
      </ul>
      <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-5">
        <Enter me={me} dealt={you} ask={{ season, episode, kind }} line="Then send your friends the link">
          Create my lobby
        </Enter>
        <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">{me && !me.guest ? "Free, for you and for them." : "Free. No account, for you or for them."}</p>
      </div>
    </>
  );
}

/** By its link: whose it is, what it is, who's there, and in. */
export function FriendsDoor({ found: f, cast, me }: { found: Found; cast: Cast; me: LobbyMe | null }) {
  const world = useMemo(() => worldOf(cast, f.season.artUrl), [cast, f.season.artUrl]);
  const once = useOnce();
  const dealt = useYou(f.letters, me ? null : once);
  const closes = useWhen(f.closes);
  const episodeSaid = useEpisodeSaid();
  // (Started: this episode, in another game of it.)
  const started = f.started;
  const shut = f.door !== "open" || started;
  return (
    <CoverProvider value={world}>
      <main data-friends-door={f.door} className="relative flex min-h-[100svh] flex-col overflow-x-clip">
        <DoorArt s={f.season} kind={f.kind} />
        <LobbyTop up={lobbyPaths.show(f.season.id, { episode: f.episode.n })} me={me} right={isPrivate} />
        <DoorName name={nameSaid(f)} on={`${f.host ? `${f.host.name}’s lobby. ` : ""}${seasonLine(f.season)}, ${episodeSaid(f.season.words.episode, f.episode)}`} line={`${lineSaid(f.line)}.`} />
        <ul aria-label="Who’s in it" className="relative mt-5 grid grid-cols-5 gap-y-2 px-3">
          {f.who.map((w, i) => (
            <Seat key={i} who={w} name={w.name} />
          ))}
          {Array.from({ length: roomLeft(f.who.length, f.of) }, (_, i) => (
            <Seat key={`e${i}`} />
          ))}
        </ul>
        <div className="relative mt-auto px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-6">
          {shut ? (
            <>
              <p className="mb-4 text-body font-semibold leading-snug">{started ? "You’ve started this episode, so its other games have closed. The next one’s open." : f.door === "full" ? "It’s full. Play this one with whoever’s here instead." : "It’s begun, so its picks are closed. There’s more to play on this show."}</p>
              <Yellow data-next="show" href={lobbyPaths.show(f.season.id, { episode: f.episode.n })}>
                See what’s open
              </Yellow>
            </>
          ) : (
            <Enter me={me} dealt={dealt} ask={{ letters: f.letters }} line={me && !me.guest ? `As ${me.name}` : "As the name above"}>
              Join
            </Enter>
          )}
          <p className="mt-3 text-center text-body-small font-semibold text-foreground/85">{[closes && !shut ? `Get in ${before(closes)}` : null, me ? "Free" : "Free. No account"].filter(Boolean).join(". ")}.</p>
        </div>
      </main>
    </CoverProvider>
  );
}

/** Whoever runs it took them out: said plainly, and somewhere to play. */
export const TakenOut = () => (
  <main data-taken-out className="flex min-h-[100svh] flex-col px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
    <h1 className="type-title mt-[26svh] !leading-[.9]" style={{ fontSize: 48 }}>
      You’re out of this one
    </h1>
    <p className="mt-3 text-num font-bold leading-snug">Whoever runs it took you out. Public lobbies are open to anybody.</p>
    <div className="mt-auto pt-6">
      {/* (The front page is a file of its own: a whole load.) */}
      <Yellow data-next="open" onClick={() => location.assign(lobbyPaths.front)}>
        See what’s open
      </Yellow>
    </div>
  </main>
);

/** Its link, and a tap that sends it: the phone's own way of sharing, else it's copied. */
export function SendLink({ letters, what, onSent }: { letters: string; what: string; onSent?: () => void }) {
  const send = async () => {
    const url = `${location.origin}/${letters}`;
    try {
      if (navigator.share) {
        await navigator.share({ text: `Play ${what} with me`, url });
        return onSent?.();
      }
      await navigator.clipboard.writeText(url);
      onSent?.();
      toast("Copied. Paste it to your friends");
    } catch (e) {
      // (They looked at where it could go, and shut it.)
      if ((e as Error).name !== "AbortError") toast("Couldn’t copy it. The address is above", { quiet: true });
    }
  };
  return (
    <>
      <span data-link={letters} className="mb-2 flex h-[52px] select-text items-center gap-2.5 rounded-[4px] bg-foreground/[.12] px-3.5 text-body font-bold">{`gameyourshow.com/${letters}`}</span>
      <Yellow data-next="send" icon={Send} onClick={send}>
        Send the link
      </Yellow>
    </>
  );
}
