"use client";

// Being handed a ballot (docs/design-round/award-shows-spec.md, "A guest's first look"): whoever scans the code or opens the link sees whose it is, the show, and one thing to do. With no account
// they type what they're called and they're picking, on their first award: nothing to get, no password (server: game-guest.ts). Everybody else goes in as by any game's link (game-invite.tsx).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { lockTime } from "../clock";
import { couches as couchApi, type JoinGame } from "../data";
import { NavLink } from "../nav";
import { Cast } from "../show/ballot/cast";
import { FitLine } from "../show/ballot/parts";
import { Wordmark } from "../ui/bars";
import { useAction } from "../ui/busy";
import { Btn } from "../ui/parts";
import { Field } from "./account";
import { Faces, type InviteFace } from "./invite-faces";
import { whoFromPlay, type Someone } from "./you";

/** As long as a name on a ballot can be (server person-name.ts MAX_NAME). */
const NAME_MAX = 15;

export function BallotDoor({ id, ballot, from, host, show, who, faces, home, note, children }: { id: string; ballot: NonNullable<JoinGame["ballot"]>; /** Whose link it is. */ from: string | null; host: InviteFace | null; show: string; /** "Kim, Dee and 4 more are playing". */ who: string | null; faces: InviteFace[]; home: string; note: string | null; children: ReactNode }) {
  // (Its day and hour are this phone's to say, never the server's.)
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's own clock
    if (ballot.startsAt) setAt(ballot.begun ? null : lockTime(Date.parse(ballot.startsAt)));
  }, [ballot.startsAt, ballot.begun]);
  const name = show.replace(/\s*\([^)]*\)\s*$/, "");
  return (
    <main data-game-invite={id} data-ballot-door className="dark relative isolate flex min-h-dvh flex-col overflow-hidden text-foreground">
      <div className="absolute inset-x-0 top-0 -z-[2] h-[54dvh]"><Cast faces={ballot.faces} /></div>
      <i aria-hidden className="absolute inset-x-0 top-0 -z-[1] h-[calc(54dvh+1px)] bg-[linear-gradient(180deg,rgba(6,9,14,.6),rgba(6,9,14,.05)_24%,rgba(6,9,14,.1)_42%,rgba(6,9,14,.72)_76%,var(--background))]" />
      <NavLink href={home} aria-label="Home" className="inline-block self-start px-4 pt-[calc(14px+env(safe-area-inset-top,0px))]">
        <Wordmark />
      </NavLink>
      <div className="mt-auto px-4 pb-[max(20px,env(safe-area-inset-bottom,0px))] pt-[24dvh]">
        {from && (
          <p className="mb-3 flex items-center gap-3">
            {host && <Faces people={[host]} size={44} />}
            <span className="type-row [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">{ballot.films ? `${from} wants you in` : `${from}\u2019s saved you a ballot`}</span>
          </p>
        )}
        <h1 className="type-title"><FitLine two="first" sizes={[60, 54, 48, 42]} leading={0.86}>{name}</FitLine></h1>
        <p className="type-body mt-3 min-h-[1.4em] font-semibold">{ballot.begun ? "It’s started" : at}</p>
        <p className="type-body mt-1 text-[#c9d1e0] [text-wrap:balance]">{ballot.films ? "We deal you some of what\u2019s nominated. A point for every award yours win." : <>Pick who wins each award. {ballot.longShots ? "Long shots pay more" : "Most right wins"}. Any you leave, we guess.</>}</p>
        {who && (
          <p data-invite-playing className="type-small mt-4 flex items-center gap-2.5 text-[#c9d1e0]">
            <Faces people={faces} size={28} apart />
            <span className="min-w-0">{who}</span>
          </p>
        )}
        <div className="mt-5">{children}</div>
        {note && <p data-ballot-note className="type-small mt-3 text-center text-[#c9d1e0]">{note}</p>}
      </div>
    </main>
  );
}

/** What they're called, and they're in: an account of that name on this phone, a seat in the game, and their first award. */
export function ComeByName({ code, label, go, signIn }: { code: string; label: string; go: string; signIn: string }) {
  const [me, setMe] = useState<Someone | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const { state, run } = useAction();
  useEffect(() => {
    const w = whoFromPlay();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- who they were at /play, on this phone
    setMe({ ...w, name: w.name.slice(0, NAME_MAX) });
  }, []);
  const named = !!me?.name.trim();
  const comeIn = async () => {
    if (!me) return;
    setProblem(null);
    try {
      await couchApi.joinByName(code, { name: me.name.trim(), face: me.face, colour: me.colour });
    } catch (e) {
      setProblem((e as Error).message);
      form.current?.querySelector("input")?.focus();
      return;
    }
    // (Signed in by the answer: the page is read again as theirs. Held till it goes.)
    window.location.assign(go);
    await new Promise((done) => setTimeout(done, 8000));
  };
  return (
    <form
      ref={form}
      data-by-name
      onSubmit={(e) => {
        e.preventDefault();
        if (named) void run(comeIn, { quiet: true, timeoutMs: 20_000 });
      }}
    >
      <Field id="ballot-name" label="Your name" value={me?.name ?? ""} onChange={(e) => (setMe((m) => m && { ...m, name: e.target.value }), setProblem(null))} autoComplete="given-name" autoCapitalize="words" spellCheck={false} maxLength={NAME_MAX} placeholder="So they know it’s you" says={problem} />
      {/* (The form's own submit waits for it, so Enter on the keyboard does too.) */}
      <Btn type="submit" tone="must" wide className="mt-2.5" data-by-name-go disabled={!named && state === "idle"} aria-busy={state === "busy" || undefined}>
        {state === "busy" ? "Getting you in…" : label}
      </Btn>
      <p className="type-small mt-3 text-center text-[#c9d1e0]">
        Been here before?{" "}
        <a href={signIn} className="inline-flex min-h-11 items-center font-bold text-foreground underline underline-offset-[3px]">Sign in</a>
        <a href="/privacy" target="_blank" data-privacy-link className="ml-5 inline-flex min-h-11 items-center underline underline-offset-[3px]">Privacy</a>
      </p>
    </form>
  );
}
