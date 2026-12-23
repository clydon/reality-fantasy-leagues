"use client";

// The way in (docs/design-round/front-door-spec.md, 5): with your friends, with a code somebody sent, or straight into a game with nothing to
// sign up for. What happens after signing up is the site's own setting (src/lib/signups.ts): all three are in the page and the server says
// which one shows (src/lib/server/front.ts), so the words can't be behind it.
import { useState } from "react";
import { Check, ChevronRight, Copy } from "lucide-react";
import type { SignupMode } from "../lib/signups";
import { BASE, SITE } from "../play/base";
import { Bar } from "../play/parts";

const PLAY = BASE.replace(/\/$/, "");
/** What to say under Start, for each of the three. */
export const AFTER: Record<SignupMode, string> = {
  open: "Make an account and you’re in.",
  invites: "We’re letting people in a few at a time. Sign up to get on the list; a friend’s invite gets you straight in.",
  approve: "We’re letting people in a few at a time. Sign up to get on the list.",
};
const CODE = 6;

export function Doors() {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const go = (at: string) => window.location.assign(at);
  return (
    <section data-doors className="fd-part px-4 pb-14 pt-14">
      <div className="fd-two">
      <div className="fd-say">
        <h2 className="type-title fd-h2">Bring your friends</h2>
        <p className="mt-3 type-body text-white/80">Pick what you watch, then send one link. Everyone plays on their own phone. It’s free, and there’s nothing to install.</p>
      </div>
      <div className="fd-thing mt-6">
        <Bar data="start" title="Start with your friends" onClick={() => go("/start/1")} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
        <p className="mt-2.5 type-sub text-white/80" data-after>
          {(Object.keys(AFTER) as SignupMode[]).map((m) => (
            <span key={m} data-when={m}>
              {AFTER[m]}
            </span>
          ))}
        </p>
        <form
          className="mt-7"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === CODE) go(`/join/${code}`);
          }}
        >
          <label htmlFor="code" className="type-row block font-bold">
            Somebody sent you a code?
          </label>
          <div className="mt-2 flex gap-1.5">
            <input
              id="code"
              data-code
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE))}
              placeholder="6 letters"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="type-num gl-26 h-[54px] min-w-0 flex-1 rounded-[3px] bg-[#131824] px-3.5 uppercase tracking-[.12em] text-white outline-1 -outline-offset-1 outline-[#6b778f] placeholder:text-[17px] placeholder:font-normal placeholder:normal-case placeholder:not-italic placeholder:tracking-normal placeholder:text-white/60 focus:outline-2 focus:outline-white"
            />
            <button type="submit" disabled={code.length !== CODE} className="nd-press h-[54px] flex-none rounded-[3px] bg-white/[.14] px-5 text-row font-bold focus-visible:outline-2 focus-visible:outline-white disabled:text-white/55">
              Join
            </button>
          </div>
        </form>
        <div className="mt-7 border-t border-white/15 pt-5">
          <b className="type-row block font-bold">Or play right now, on your own</b>
          <p className="mt-1.5 type-sub text-white/80">
            <a href={PLAY} className="font-bold text-white underline underline-offset-4">
              gameyourshow.com/play
            </a>{" "}
            needs no account. Send it to a friend, or to everyone watching your stream: each of them plays on their own phone.
          </p>
          <button
            type="button"
            data-copy
            onClick={() => void navigator.clipboard?.writeText(`${SITE}/play`).then(() => setCopied(true), () => {})}
            className="nd-press mt-3 flex h-11 items-center gap-2 rounded-[3px] bg-white/[.14] px-4 text-row font-bold focus-visible:outline-2 focus-visible:outline-white"
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            <span aria-live="polite">{copied ? "Copied" : "Copy the link"}</span>
          </button>
        </div>
      </div>
      </div>
    </section>
  );
}
