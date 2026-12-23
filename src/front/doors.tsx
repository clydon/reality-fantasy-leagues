"use client";

// The way in (docs/design-round/front-door-spec.md, 5): straight into a game with nothing to sign up for, with your friends, with a code somebody
// sent, or with a whole crowd. What happens after signing up is the site's own setting (src/lib/signups.ts): every way of it is in the page and the
// server says which one shows (src/lib/server/front.ts), so the words can't be behind it. While there's a list, the door that's open to all leads.
import { useState, type ReactNode } from "react";
import { Check, ChevronRight, Copy, Plus } from "lucide-react";
import { SIGNUP_MODES, type SignupMode } from "../lib/signups";
import { BASE, SITE } from "../play/base";
import { Pic } from "./pic";
import { AFTER } from "./words";

const PLAY = BASE.replace(/\/$/, "");
const CODE = 6;
const COLOURS = ["#a76bb0", "#5089c9", "#e86f9a", "#8db85e", "#cfc8bb", "#f2804b"];
const FRIENDS = ["penguin", "fox", "cat"];
/** A crowd: no two alike beside each other. */
const CROWD = ["dog", "bear", "panda", "koala", "tiger", "lion", "cow", "pig", "frog", "monkey", "rabbit", "mouse", "hamster", "wolf", "owl", "raccoon", "horse", "otter", "zebra", "parrot", "shark"];

const Animal = ({ is, colour, className }: { is: string; colour: string; className: string }) => <Pic src={`${is}.svg`} className={`block flex-none rounded-[3px] ${className}`} style={{ background: colour }} />;

/** Only where that's how people get in (front.css). */
const When = ({ modes, children }: { modes: SignupMode[]; children: ReactNode }) => (
  <div data-when={modes.join(" ")} className="contents">
    {children}
  </div>
);

/** A door: what's behind it, and its bar, one thing to tap. The one to take is yellow, on the house's slant. */
function Door({ href, title, line, first = false, name, children }: { href: string; title: string; line: string; first?: boolean; name: string; children: ReactNode }) {
  return (
    <a href={href} data-door={name} className={`nd-press flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${first ? "text-chyron-foreground" : "text-white"}`}>
      <span aria-hidden className="fd-behind relative isolate block overflow-hidden rounded-t-[3px]">
        {children}
      </span>
      <span className="relative isolate flex min-h-[84px] flex-1 items-center gap-3 px-4 py-3">
        <span aria-hidden className={`absolute inset-0 -z-10 ${first ? "bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" : "rounded-b-[3px] bg-[#1e2534]"}`} />
        <span className="min-w-0 flex-1">
          <b className="type-caption fd-door block leading-none">{title}</b>
          <span className={`mt-1.5 block type-sub ${first ? "font-semibold opacity-85" : "text-white/85"}`}>{line}</span>
        </span>
        <ChevronRight className={`size-7 flex-none ${first ? "mr-3" : ""}`} strokeWidth={2.5} aria-hidden />
      </span>
    </a>
  );
}

export function Doors() {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const start = (mode: SignupMode, first: boolean) => (
    <Door name="start" href="/start/1" first={first} title="Start with your friends" line={AFTER[mode]}>
      <span className="absolute inset-0 -z-10 bg-[linear-gradient(105deg,#45305a_0_49.8%,#2b3d63_50%)]" />
      <span className="flex h-full items-end justify-center gap-2 px-4">
        {FRIENDS.map((f, i) => (
          <Animal key={f} is={f} colour={COLOURS[i]} className="aspect-square w-[21%] max-w-[104px] rounded-b-none" />
        ))}
        <span className="grid aspect-square w-[21%] max-w-[104px] place-items-center rounded-t-[3px] bg-black/30 text-white/85">
          <Plus className="size-8" strokeWidth={2.5} />
        </span>
      </span>
    </Door>
  );
  const play = (first: boolean) => (
    <Door name="play" href={PLAY} first={first} title="Play now" line="Football, on your own. No account">
      <Pic src="night-football.webp" className="size-full object-cover object-[50%_78%] brightness-125" />
    </Door>
  );
  return (
    <section data-doors className="fd-part px-4 pb-12 pt-12">
      <div className="fd-wide">
        <div className="fd-say">
          <h2 className="type-title fd-h2">Your turn</h2>
          <p className="mt-3 type-body text-white/85">Play on your own right now, or send your friends a link. It’s free, with nothing to install.</p>
        </div>
        <div className="fd-doors mt-6 grid gap-3">
          {SIGNUP_MODES.map((m) => (
            <When key={m} modes={[m]}>
              {m === "open" ? (
                <>
                  {start(m, true)}
                  {play(false)}
                </>
              ) : (
                <>
                  {play(true)}
                  {start(m, false)}
                </>
              )}
            </When>
          ))}
        </div>
        <div className="fd-back mt-7">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a file of its own: every way off it is a whole load
              if (code.length === CODE) window.location.assign(`/join/${code}`);
            }}
          >
            <label htmlFor="code" className="type-row block font-bold">
              Got a code from a friend?
            </label>
            <div className="mt-2 flex gap-1.5">
              <input
                id="code"
                data-code
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE))}
                placeholder="6 letters and numbers"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="type-num gl-26 h-[54px] min-w-0 flex-1 rounded-[3px] bg-[#131824] px-3.5 uppercase tracking-[.12em] text-white outline-1 -outline-offset-1 outline-[#6b778f] placeholder:text-body placeholder:font-normal placeholder:normal-case placeholder:not-italic placeholder:tracking-normal placeholder:[font-stretch:100%] placeholder:[font-variation-settings:normal] placeholder:text-white/60 focus:outline-2 focus:outline-white"
              />
              <button type="submit" disabled={code.length !== CODE} className="nd-press h-[54px] flex-none rounded-[3px] bg-white/[.16] px-5 type-button focus-visible:outline-2 focus-visible:outline-white disabled:text-white/55">
                Join
              </button>
            </div>
          </form>
          <p className="type-body text-white/85">
            Been here before?{" "}
            <a href="/signin" className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4">
              Sign in
            </a>
          </p>
        </div>
      </div>
      {/* A crowd: every one of them on their own phone, playing their own game. */}
      <div data-stream className="fd-stream relative isolate -mx-4 mt-10 overflow-hidden bg-[#131824]">
        <div aria-hidden className="fd-crowd grid gap-[3px] overflow-hidden">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex gap-[3px]" style={{ marginLeft: row === 1 ? "-7%" : 0 }}>
              {Array.from({ length: 14 }, (_, i) => (
                <Animal key={i} is={CROWD[(row * 7 + i) % CROWD.length]} colour={COLOURS[(row * 2 + i) % COLOURS.length]} className="fd-one" />
              ))}
            </div>
          ))}
        </div>
        <div className="fd-stream-say px-4 pb-8 pt-6">
          <h2 className="type-title fd-h2">Got a stream, or a big group chat?</h2>
          <p className="mt-3 max-w-[36ch] type-body text-white/85">Send everybody one address. However many open it, each of them plays on their own phone, right away.</p>
          <div className="mt-5 flex items-stretch">
            <b className="type-caption fd-address flex min-h-[58px] min-w-0 flex-1 items-center bg-white pl-3.5 pr-6 text-[#121018] [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)]">gameyourshow.com/play</b>
            <button type="button" data-copy onClick={() => void navigator.clipboard?.writeText(`${SITE}/play`).then(() => setCopied(true), () => {})} className="nd-press -ml-2 flex flex-none items-center gap-2 px-3.5 type-button focus-visible:outline-2 focus-visible:outline-white">
              {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
              <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
