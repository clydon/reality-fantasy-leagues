"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { AtDoor, NoDoor, Side } from "@/lib/server/letters";
import { NAME_MAX } from "../../../rooms/src/protocol";
import { isLobbys, isOurs, isPartys, tidyLetters } from "@/lib/letters";
import { when } from "@/lib/hub/words";
import { keepPass } from "../pass";
import { paths } from "../routes";
import { PickBar } from "../sports/matchup/pick-bar";
import { teamsClose } from "../sports/matchup/split-bar";
import { facing, stepped, teamLook } from "@/lib/team-look/colours";
import { LettersIn } from "@/lib/team-look/view";
import { teamField } from "../sports/team-field";
import { Wordmark } from "../ui/bars";
import { useAction } from "../ui/busy";
import { MustPlate } from "../ui/must-plate";
import { Faces } from "./invite-faces";
import { whoFromPlay, YouRow, type Someone } from "./you";
import { PrivacyLink } from "./account";

// Four letters from a friend (gameyourshow.com/AKRM; docs/design-round/one-room-shape.md, step 3; server/letters.ts), for somebody who may never have been here:
// whose watch along it is, the game, and who wins, said with a tap on one of the two teams; then a name, and in. No app, no password: the name's an account on
// this phone, and Settings is where it gets a password, for another. Never the score, who else is there, or anything of whose it is but a first name and a face.
//
// The tap comes first and the name with it, in a place kept for it, so nothing on the page moves. One screen, on a small phone too.

const noop = () => () => {};
/** The phone's own time zone: the server hasn't it, so a time's said once the page is the phone's. */
const useOnPhone = () => useSyncExternalStore(noop, () => true, () => false);

/** In: to the watch along itself, live, over Home. (A whole load: who's signed in is new.) */
const goIn = (league: string, event: string) => window.location.replace(`${paths.home}?${new URLSearchParams({ page: "live", league, event, go: "live" })}`);

function Frame({ children, state }: { children: ReactNode; state: string }) {
  return (
    <main data-letters-door={state} className="mx-auto flex min-h-[100svh] w-full max-w-[672px] flex-col overflow-x-clip px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-[calc(6px+env(safe-area-inset-top,0px))]">
      {/* A plain link: "/" is another page for a stranger (next.config.ts), so a whole load. */}
      <a href="/" aria-label="Game Your Show" className="nd-press inline-flex min-h-[52px] origin-left scale-[.86] items-center self-start">
        <Wordmark />
      </a>
      {children}
    </main>
  );
}

/** This phone's way in from here on. */
const keep = ({ league, event, by, game }: AtDoor, pass: string) => keepPass({ pass, league, event, name: game.name, by });

/** Somebody on the couch, or in it already: no door for them. */
export function StraightIn({ found }: { found: AtDoor }) {
  useEffect(() => {
    if (found.pass) keep(found, found.pass);
    goIn(found.league, found.event);
  }, [found]);
  return null;
}

/** A team's half, all of it the button: its letters (its logo is a couch's own to put there), and what the tap says at its foot, on the colours behind both. */
function Half({ side, away, pick, step, onPick }: { side: Side; away: boolean; pick: string | null; step: boolean; onPick: () => void }) {
  const mine = pick === side.id;
  return (
    <button
      type="button"
      data-door-pick={side.id}
      aria-pressed={mine}
      aria-label={mine ? `You say the ${side.short} win` : `Pick the ${side.short}`}
      onClick={onPick}
      className={`nd-press relative block h-[clamp(160px,calc(100svh-490px),300px)] min-w-0 text-left focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${away ? FROM_AWAY : FROM_HOME}`}
    >
      <LettersIn abbr={side.abbr ?? side.short.slice(0, 3)} color={side.color} alt={side.alt} on={stepped(teamLook(side).main, mine ? "lit" : "rest")} small={false} at={away ? "left" : "right"} className={`absolute top-1/2 h-[clamp(40px,13vw,58px)] w-[72%] -translate-y-[calc(50%+4px)] ${away ? "left-4" : "right-3"}`} />
      <span className={`type-caption absolute inset-x-0 top-5 z-[1] px-3.5 text-[clamp(25px,8vw,34px)] leading-[0.92] text-white [text-shadow:0_1px_3px_rgba(0,0,0,.5)] ${away ? "text-right" : ""}`}>{side.short}</span>
      <PickBar t={{ name: side.short, color: side.color }} away={away} bar={mine ? "yours" : pick ? "switch" : "pick"} step={step && away} />
    </button>
  );
}
const FROM_AWAY = "motion-safe:animate-[door-away_.42s_cubic-bezier(.16,1,.3,1)_both]";
const FROM_HOME = "motion-safe:animate-[door-home_.42s_cubic-bezier(.16,1,.3,1)_both]";

/** The two teams, meeting: their colours on one ground behind both halves, blended where they meet, as a matchup's head has them (matchup/hero.tsx). */
function Teams({ sides, pick, onPick }: { sides: Side[]; pick: string | null; onPick: (side: string) => void }) {
  const [away, home] = facing(sides[0], sides[1]);
  const step = teamsClose(away.color, home.color);
  const field = "absolute inset-y-0 w-[calc(50%+36px)] transition-[background-color] duration-200 ease-out motion-reduce:transition-none";
  const blend = "linear-gradient(90deg, transparent 0, #000 72px)";
  return (
    <div className="relative -mx-4 mt-2.5 grid grid-cols-2 overflow-hidden" role="group" aria-label="Who wins?">
      <span aria-hidden className={`left-0 ${field} ${FROM_AWAY}`} style={{ background: teamField(away.color, pick === away.id ? "lit" : "rest", step) }} />
      <span aria-hidden className={`right-0 ${field} ${FROM_HOME}`} style={{ background: teamField(home.color, pick === home.id ? "lit" : "rest"), maskImage: blend, WebkitMaskImage: blend }} />
      <Half side={away} away pick={pick} step={step} onPick={() => onPick(away.id)} />
      <Half side={home} away={false} pick={pick} step={step} onPick={() => onPick(home.id)} />
    </div>
  );
}

export function LettersDoor({ found, me }: { found: AtDoor; me: { id: string; name: string } | null }) {
  const { by, game, here } = found;
  const onPhone = useOnPhone();
  const [now] = useState(() => Date.now());
  const [pick, setPick] = useState<string | null>(null);
  const [who, setWho] = useState<Someone | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // (Who they were at gameyourshow.com/play, on this phone, or anybody.)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the phone's own to say, and never the server's
    if (!me) setWho(whoFromPlay());
  }, [me]);
  const form = useRef<HTMLFormElement>(null);
  const { state, run, id } = useAction();
  const at = game.at ? Date.parse(game.at) : null;
  // Before it starts, on, or just finished: then there's nobody to say wins, and only a name to give.
  const over = found.final;
  const on = !over && at !== null && at <= now;

  const go = async () => {
    setProblem(null);
    const res = await fetch(`/api/letters/${found.letters}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pick, ...(who && { name: who.name.trim(), face: who.face, colour: who.colour }) }) }).catch(() => null);
    const r = (await res?.json().catch(() => null)) as { league?: string; event?: string; pass?: string | null; error?: string; field?: string } | null;
    if (!res?.ok || !r?.event || !r.league) {
      setProblem(r?.error ?? "Couldn’t reach us. Try again.");
      if (r?.field === "name") form.current?.querySelector("input")?.focus();
      return;
    }
    if (r.pass) keep(found, r.pass);
    goIn(r.league, r.event);
    // Held till the page goes.
    await new Promise((done) => setTimeout(done, 8000));
  };
  const named = !!me || !!who?.name.trim();
  return (
    <Frame state="open">
      <div className="mt-1.5 flex items-center gap-3.5">
        <Faces people={[{ userId: by.userId, name: by.name, face: by.face, colour: by.colour }]} size={64} apart />
        <div className="min-w-0">
          <h1 className="type-title text-balance text-headline max-[359px]:text-headline-card">Watch with {by.name}</h1>
          <p className="mt-1.5 flex min-h-[22px] items-center gap-2 text-body text-foreground/85">
            {on && <i aria-hidden className="size-2 flex-none rounded-full bg-live" />}
            {[over ? "Just finished" : on ? "On now" : at !== null && onPhone ? when(at, now).replace(/^./, (c) => c.toUpperCase()) : null, here > 0 && `${here} here`].filter(Boolean).join(", ")}
          </p>
        </div>
      </div>

      {over ? (
        <p className="type-section mt-[clamp(14px,3svh,28px)]">{game.name}</p>
      ) : (
        <>
          <h2 className="type-section mt-[clamp(14px,3svh,28px)]">Who wins?</h2>
          <Teams sides={game.sides} pick={pick} onPick={setPick} />
        </>
      )}

      {/* What comes with the tap has its place from the first. */}
      <div className={`mt-4 ${me ? "min-h-[136px]" : "min-h-[178px]"}`}>
        {!pick && !over ? (
          <p className="type-body text-muted-foreground">{me ? "Then you’re in." : "Then a name, and you’re in."}</p>
        ) : (
          <form
            ref={form}
            data-door-in
            onSubmit={(e) => {
              e.preventDefault();
              if (named) void run(go, { quiet: true, timeoutMs: 20_000 });
            }}
            className="motion-safe:animate-[chat-in_.26s_cubic-bezier(.16,1,.3,1)_both]"
          >
            {who ? (
              <YouRow
                me={who}
                onMe={(w) => (setWho(w), setProblem(null))}
                placeholder="So they know it’s you"
                max={NAME_MAX}
                invalid={!!problem}
                hint={
                  problem && (
                    <span role="alert" data-door-problem className="font-semibold text-live">
                      {problem}
                    </span>
                  )
                }
              />
            ) : (
              me && (
                <p className="text-body">
                  As <b className="font-bold">{me.name}</b>
                </p>
              )
            )}
            <MustPlate data-door-go type="submit" className="mt-3" title="Go in" busyTitle="Going in" line={on ? "It’s live, with the score" : over ? "With the final score" : undefined} ready={named} held={{ state, id }} />
            {me && (
              <p role="alert" data-door-problem className="mt-2 text-detail font-semibold text-live">
                {problem}
              </p>
            )}
          </form>
        )}
      </div>
      {!me && (
        <p className="mt-auto pt-1 text-center type-small text-muted-foreground">
          Been here before?{" "}
          <a href={paths.signin(`/${found.letters}`)} className="inline-flex min-h-11 items-center font-bold text-foreground underline underline-offset-[3px]">
            Sign in
          </a>
        </p>
      )}
      {!me && <PrivacyLink />}
    </Frame>
  );
}

/** Letters typed: one field, drawn as four. Whichever they are, a couch's, a party's or a private lobby's, the fourth goes there. `ready`: they're asked for again there and then. */
function LettersBox({ ready }: { ready: boolean }) {
  const [typed, setTyped] = useState("");
  const [on, setOn] = useState(false);
  const wrong = typed.length === 4 && !isOurs(typed) && !isPartys(typed) && !isLobbys(typed);
  const type = (x: string) => {
    // (Four that can't be anybody's: the next letter starts again.)
    const t = tidyLetters(wrong && x.length > typed.length ? x.slice(typed.length) : x);
    setTyped(t);
    if (isOurs(t) || isPartys(t) || isLobbys(t)) window.location.assign(`/${t}`);
  };
  return (
    <div className="mt-6">
      <div className="relative grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <b key={i} aria-hidden style={{ fontSize: "min(56px, 14vw)" }} className={`type-score grid h-[84px] place-items-center rounded-[4px] bg-secondary leading-none ${wrong ? "outline-2 -outline-offset-2 outline-live" : on && i === Math.min(3, typed.length) ? "outline-2 -outline-offset-2 outline-foreground" : "outline-1 -outline-offset-1 outline-edge"}`}>
            {/* Where the next one goes, as a field's own caret says it. */}
            {typed[i] ?? (on && i === typed.length && <i className="h-10 w-[3px] bg-foreground motion-safe:animate-[nd-caret_1.1s_steps(1)_infinite]" />)}
          </b>
        ))}
        <input
          data-letters-box
          autoFocus={ready}
          value={typed}
          onChange={(e) => type(e.target.value)}
          onFocus={() => setOn(true)}
          onBlur={() => setOn(false)}
          aria-label="The four letters"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className="absolute inset-0 size-full cursor-text opacity-0"
          style={{ fontSize: 56 }}
        />
      </div>
      <p role="status" className="mt-2 min-h-5 text-detail font-semibold text-live">
        {wrong && "Nobody has those either"}
      </p>
    </div>
  );
}

/** Letters that open nothing now, and what there is to do about it. */
export function LettersShut({ why, by = null }: { why: NoDoor | { why: "no" | "full" }; by?: AtDoor["by"] | null }) {
  const minutes = why.why === "wait" ? Math.max(1, Math.ceil(why.wait / 60_000)) : 0;
  const [title, line] = {
    none: ["Nobody has those letters", "Check them with whoever sent them."],
    over: ["That one’s over", "Ask for new letters."],
    wait: ["That’s a few wrong ones", `Try again in ${minutes === 1 ? "a minute" : `${minutes} minutes`}.`],
    no: [`${by?.name ?? "They"}${by ? " isn’t" : " aren’t"} letting anybody new in`, by ? `Ask ${by.name}, then try again.` : "Try again later."],
    full: ["It’s full", "Try again when somebody’s left."],
  }[why.why];
  return (
    <Frame state={why.why}>
      {by && (
        <span className="mt-3">
          <Faces people={[{ userId: by.userId, name: by.name, face: by.face, colour: by.colour }]} size={64} apart />
        </span>
      )}
      <h1 className="type-title mt-5 text-balance text-headline">{title}</h1>
      <p className="mt-3 type-body text-foreground/85">{line}</p>
      {why.why === "none" || why.why === "over" ? (
        <LettersBox ready={why.why === "none"} />
      ) : (
        why.why !== "wait" && (
          <MustPlate className="mt-6" title="Try again" onClick={() => window.location.reload()} />
        )
      )}
    </Frame>
  );
}
