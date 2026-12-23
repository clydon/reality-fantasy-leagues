"use client";

// The way in (docs/design-round/front-door-spec.md, 5): with your friends, with a code somebody sent, or straight into a game with nothing to
// sign up for. What happens after signing up is the site's own setting (src/lib/signups.ts): every way of it is in the page and the server says
// which one shows (src/lib/server/front.ts), so the words can't be behind it. While there's a list, the door that's open to everyone leads.
import { useState, type ReactNode } from "react";
import { Check, ChevronRight, Copy } from "lucide-react";
import { SIGNUP_MODES, type SignupMode } from "../lib/signups";
import { BASE, SITE } from "../play/base";
import { AFTER } from "./words";

const PLAY = BASE.replace(/\/$/, "");
const CODE = 6;

/** Only where that's how people get in (front.css). */
const When = ({ modes, children }: { modes: SignupMode[]; children: ReactNode }) => (
  <div data-when={modes.join(" ")} className="contents">
    {children}
  </div>
);

/** A door: the one to take in yellow on the house's slant, the others outlined. */
function Door({ href, title, line, first = false, name }: { href: string; title: string; line: string; first?: boolean; name: string }) {
  return (
    <a href={href} data-door={name} className={`nd-press relative isolate flex min-h-[74px] items-center gap-3 px-4 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${first ? "text-chyron-foreground" : "rounded-[3px] text-white outline-1 -outline-offset-1 outline-[#6b778f]"}`}>
      {first && <span aria-hidden className="absolute inset-0 -z-10 bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />}
      <span className="min-w-0 flex-1">
        <b className="type-caption gl-26 block">{title}</b>
        <span className={`mt-1 block type-sub ${first ? "font-semibold opacity-85" : "text-white/80"}`}>{line}</span>
      </span>
      <ChevronRight className={`size-7 flex-none ${first ? "mr-3" : ""}`} strokeWidth={2.5} aria-hidden />
    </a>
  );
}

export function Doors() {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const start = (mode: SignupMode, first: boolean) => <Door name="start" href="/start/1" first={first} title="Start with your friends" line={AFTER[mode]} />;
  const play = (first: boolean) => <Door name="play" href={PLAY} first={first} title="Play now" line="Football, on your own. No account" />;
  return (
    <section data-doors className="fd-part px-4 pb-14 pt-12">
      <div className="fd-two">
        <div className="fd-say">
          <h2 className="type-title fd-h2">Your turn</h2>
          <p className="mt-3 type-body text-white/80">Play on your own right now. Or pick what you and your friends watch and send them a link. It’s free, with nothing to install.</p>
        </div>
        <div className="fd-thing mt-6">
          <div className="grid gap-2">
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
          <form
            className="mt-7"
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
                className="type-num gl-26 h-[54px] min-w-0 flex-1 rounded-[3px] bg-[#131824] px-3.5 uppercase tracking-[.12em] text-white outline-1 -outline-offset-1 outline-[#6b778f] placeholder:text-body placeholder:font-normal placeholder:normal-case placeholder:not-italic placeholder:tracking-normal placeholder:text-white/60 focus:outline-2 focus:outline-white"
              />
              <button type="submit" disabled={code.length !== CODE} className="nd-press h-[54px] flex-none rounded-[3px] bg-white/[.16] px-5 type-button focus-visible:outline-2 focus-visible:outline-white disabled:text-white/55">
                Join
              </button>
            </div>
          </form>
          <div className="mt-7 flex items-center gap-4 border-t border-white/15 pt-5">
            <p className="min-w-0 flex-1 type-sub text-white/80">
              <b className="block type-row font-bold text-white">Got a stream, or a big group chat?</b>
              Send them gameyourshow.com/play. However many open it, each plays their own game on their own phone.
            </p>
            <button type="button" data-copy onClick={() => void navigator.clipboard?.writeText(`${SITE}/play`).then(() => setCopied(true), () => {})} className="nd-press flex h-11 flex-none items-center gap-2 rounded-[3px] bg-white/[.16] px-4 type-button focus-visible:outline-2 focus-visible:outline-white">
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <p className="mt-5 type-sub text-white/80">
            Been here before?{" "}
            <a href="/signin" className="font-bold text-white underline underline-offset-4">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
