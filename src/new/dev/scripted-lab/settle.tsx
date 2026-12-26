"use client";
/* eslint-disable design-system/no-hand-typed-size -- a drawing: its sizes are what is being decided, and become steps when it is built */

// The answers (docs/design-round/scripted-games-shape.md, "Who settles what"): ChatGPT has the big things, which recaps write up; whoever watched has the small ones, asked as it ends while
// they remember, and anything ChatGPT couldn't tell. Everybody says yes, no or not sure without seeing what anybody else said; most of those who were sure settles it, a tie goes to everybody
// else who's seen it, and nobody has a say in their own guess.
import type { ReactNode } from "react";
import { ChevronRight, ExternalLink, HelpCircle, RefreshCw, RotateCcw, Users, X } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Bar, Face, Foot, Must, PEOPLE, Phone, Poster, SHOWS, Spot, useShow, YesNo, type Ask, type Pic, type Who } from "./kit";

const ALL: Who[] = ["you", "rose", "mo"];
const names = (ws: Who[]) => ws.map((w) => PEOPLE[w].name).join(" and ");
/** How far along: one bar a question. */
export const Steps = ({ at, n = 5 }: { at: number; n?: number }) => (
  <span className="flex gap-1" aria-label={`${at + 1} of ${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} className={`h-[4px] flex-1 rounded-full ${i <= at ? "bg-foreground" : "bg-foreground/25"}`} />
    ))}
  </span>
);
/** The picture behind one question, dark at the top and all the way down. */
const Behind = ({ p, h = 560 }: { p: Pic; h?: number }) => (
  <div className="absolute inset-0 -z-10">
    <Poster p={p} className="absolute inset-x-0 top-0" style={{ height: h }} zoom={1.16} />
    <span className="absolute inset-x-0 top-0" style={{ height: h + 2, background: "linear-gradient(180deg,rgba(8,10,16,.72) 0%,rgba(8,10,16,.1) 30%,rgba(8,10,16,.25) 52%,var(--background) 100%)" }} />
  </div>
);
const Head = ({ at, n, title }: { at: number; n: number; title: string }) => (
  <div className="px-4 pt-3">
    <Steps at={at} n={n} />
    <div className="mt-3 flex items-center justify-between">
      <span className="text-row font-bold">
        {title} <span className="font-normal text-white/75">Ep {useShow().ep}</span>
      </span>
      <X className="size-6" aria-hidden />
    </div>
  </div>
);
const Say = ({ children, h, className = "" }: { children: ReactNode; h: number; className?: string }) => (
  <span className={`grid place-items-center rounded-[4px] bg-white/[.13] px-1 text-center font-extrabold leading-tight backdrop-blur-sm ${className}`} style={{ height: h }}>
    {children}
  </span>
);
const Unknown = () => (
  <span className="inline-flex h-[26px] flex-none items-center gap-1.5 rounded-[2px] bg-white/[.16] px-2 text-[13px] font-bold">
    <HelpCircle className="size-[15px]" strokeWidth={2.5} aria-hidden />
    ChatGPT couldn’t tell
  </span>
);

/** It's over: the small ones while they're fresh. */
export const Over = () => {
  const s = useShow();
  const big = s.asks.filter((a) => !a.small);
  return (
    <Phone art={{ p: "back", h: 420, dim: 0.3 }}>
      <Bar title="" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <p className="type-kicker text-[13px]">
          {s.name} · {s.season}
        </p>
        <h1 className="type-title mt-1.5 whitespace-nowrap text-[52px]">That’s Episode {s.ep}</h1>
        <p className="mt-5 text-[17px] font-semibold">Two for you to settle, while you remember</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {s.asks
            .filter((a) => a.small)
            .map((a) => (
              <span key={a.q} className="relative isolate flex h-[136px] items-end overflow-hidden rounded-[4px] p-3 text-white">
                <Poster p={a.p} className="absolute inset-0 -z-10" zoom={1} />
                <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,10,16,.05)_25%,rgba(8,10,16,.92)_100%)]" />
                <b className="text-[16px] font-bold leading-[1.15] [text-wrap:balance]">{a.past}</b>
              </span>
            ))}
        </div>
        <div className="mt-2">
          <Must end="10 seconds">Settle them</Must>
        </div>
        <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
          <span className="flex flex-none gap-1">
            {big.map((a) => (
              <Poster key={a.q} p={a.p} className="size-9 rounded-[2px]" zoom={1} />
            ))}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <b className="block text-row font-semibold">The big three</b>
            <span className="block type-small text-muted-foreground">ChatGPT can answer</span>
          </span>
          <span className="flex h-11 flex-none items-center gap-1 rounded-[3px] bg-secondary px-3.5 text-row font-bold">
            Ask it
            <ChevronRight className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </Phone>
  );
};

/** One question, three answers. What the others said stays shut until you've said. */
export const SettleCard = ({ i = 3 }: { i?: number }) => {
  const a = useShow().asks[i];
  return (
    <Phone>
      <Behind p={a.p} />
      <Head at={i - 3} n={2} title="You settle it" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <Spot />
        <h1 className="mt-3 text-[33px] font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">{a.past}</h1>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Say h={88} className="text-[30px]">
            Yes
          </Say>
          <Say h={88} className="text-[30px]">
            No
          </Say>
          <Say h={58} className="col-span-2 text-[20px]">
            Not sure
          </Say>
        </div>
        <div className="mt-4 flex items-center gap-2.5">
          <Face who="rose" size={28} />
          <span className="text-body-small font-semibold text-white/80">Rose has said. You’ll see what once you have.</span>
        </div>
      </div>
    </Phone>
  );
};

/** Who said what, on the side they said it: the one it came out as lifted. */
const Sides = ({ saw, is }: { saw: Partial<Record<Who, boolean | null>>; is: boolean | null }) => (
  <div className="grid grid-cols-3 gap-2">
    {(
      [
        ["Yes", true],
        ["No", false],
        ["Not sure", null],
      ] as [string, boolean | null][]
    ).map(([t, v]) => {
      const mine = ALL.filter((w) => w in saw && saw[w] === v);
      return (
        <span key={t} className={`flex h-[104px] flex-col justify-between rounded-[4px] p-2.5 ${is !== null && v === is ? "chosen" : `bg-card ${mine.length ? "" : "text-muted-foreground"}`}`}>
          <b className="text-row font-bold">{t}</b>
          <span className="flex gap-1.5">
            {mine.map((w) => (
              <Face key={w} who={w} size={38} />
            ))}
          </span>
        </span>
      );
    })}
  </div>
);
const Called = ({ a, n = 1 }: { a: Ask; n?: number }) => (
  <div className="flex items-center gap-2">
    {ALL.map((w) => {
      const right = a.said[w] === a.is;
      return (
        <span key={w} className={`flex h-[54px] flex-1 items-center gap-2 rounded-[4px] bg-card px-2.5 ${right ? "" : "text-muted-foreground"}`}>
          <Face who={w} size={30} dim={!right} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-body-small">{PEOPLE[w].name}</span>
            <b className={`type-num block text-[19px] ${right ? "text-good" : ""}`}>{right ? `+${n}` : "0"}</b>
          </span>
        </span>
      );
    })}
  </div>
);
/** Once enough of you have said. */
export const Settled = ({ i = 4 }: { i?: number }) => {
  const a = useShow().asks[i];
  const n = ALL.filter((w) => a.saw?.[w] === a.is).length;
  return (
    <Phone>
      <Behind p={a.p} h={420} />
      <Head at={i - 3} n={2} title="You settled it" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <p className="text-[20px] font-semibold leading-tight">{a.past}</p>
        <h1 className="type-title mt-1 text-[112px] leading-[.84]">{a.is ? "Yes" : "No"}</h1>
        <div className="mt-5">
          <Sides saw={a.saw ?? {}} is={a.is} />
        </div>
        <p className="mt-3 text-row font-semibold">{n === 3 ? "All three of you" : "Two of you saw it"}, so that’s that.</p>
        <h2 className="type-section mb-2 mt-5 text-[18px]">Who’d called it</h2>
        <Called a={a} />
        <div className="mt-4">
          <Must>See how you did</Must>
        </div>
      </div>
    </Phone>
  );
};
/** One each: everybody else who's seen it breaks the tie. */
export const Split = ({ i = 3 }: { i?: number }) => {
  const a = useShow().asks[i];
  const [yes, no] = [41, 3];
  return (
    <Phone>
      <Behind p={a.p} h={420} />
      <Head at={0} n={2} title="You don’t agree" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <h1 className="text-[31px] font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">{a.past}</h1>
        <div className="mt-4">
          <Sides saw={a.saw ?? {}} is={null} />
        </div>
        <div className="mt-3 rounded-[4px] bg-card p-4">
          <b className="flex items-center gap-2 text-[17px]">
            <Users className="size-5" aria-hidden />
            Everybody else breaks the tie
          </b>
          <span className="mt-4 flex h-[14px] gap-[3px]" aria-hidden>
            <i className="rounded-[2px] bg-foreground" style={{ flex: yes }} />
            <i className="rounded-[2px] bg-foreground/25" style={{ flex: no }} />
          </span>
          <span className="mt-2 flex items-baseline justify-between">
            <span className="text-row font-semibold">
              <b className="type-num text-[26px]">{yes}</b> say yes
            </span>
            <span className="text-row text-muted-foreground">
              <b className="type-num text-[20px]">{no}</b> say no
            </span>
          </span>
        </div>
        <p className="mt-4 text-[17px] font-bold">It’s a yes. You had it right.</p>
        <div className="mt-4">
          <Must end="1 to go">Next</Must>
        </div>
      </div>
    </Phone>
  );
};
/** Somebody's own guess: everybody but them. */
export const SettleGuess = () => {
  const t = SHOWS.hp.thoughts[2];
  return (
    <Phone>
      <Behind p={t.p} h={470} />
      <Head at={0} n={1} title="You settle it" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <Unknown />
        <span className="mt-4 flex items-center gap-2.5">
          <Face who={t.who} size={34} />
          <b className="text-[17px]">Mo’s guess</b>
        </span>
        <h1 className="mt-2.5 text-[31px] font-bold leading-[1.08] tracking-[-.015em] [text-wrap:balance]">
          <span className="text-white/70">I think </span>
          {t.says}
        </h1>
        <div className="mt-6 grid grid-cols-3 gap-2">
          {["It happened", "Half of it", "It didn’t"].map((w) => (
            <Say key={w} h={88} className="text-[17px]">
              {w}
            </Say>
          ))}
          <Say h={58} className="col-span-3 text-[20px]">
            Not sure
          </Say>
        </div>
        <div className="mt-4 flex items-center gap-2.5">
          <Face who="mo" size={28} dim />
          <span className="text-body-small font-semibold text-white/80">Mo doesn’t get a say in it.</span>
        </div>
      </div>
    </Phone>
  );
};

// ---------- all of them ----------

const Row = ({ a, on, line, open }: { a: Ask; on: string | null; line: ReactNode; open?: ReactNode }) => (
  <div className="relative overflow-hidden rounded-[4px] bg-card">
    <div className="flex min-h-[76px] items-center gap-3 pr-3.5">
      <Poster p={a.p} className="w-[62px] flex-none self-stretch" />
      <span className="min-w-0 flex-1 py-2.5">
        <b className="block text-[15.5px] font-semibold leading-tight [text-wrap:pretty]">{a.past}</b>
        <span className="mt-1.5 flex items-center gap-1.5 type-small leading-snug text-muted-foreground">{line}</span>
      </span>
      {on && <b className={`text-[20px] font-extrabold ${on === "No" ? "text-muted-foreground" : ""}`}>{on}</b>}
    </div>
    {open}
    {open && <span aria-hidden className="absolute inset-0 rounded-[4px] outline-2 -outline-offset-2 outline-white/60" />}
  </div>
);
type State = "wait" | "done" | "wrong" | "many";
export const Answers = ({ at = "wait" }: { at?: State }) => {
  const s = useShow();
  const who = (a: Ask) => ALL.filter((w) => a.saw?.[w] === a.is);
  const crowd = [212, 187];
  const small = s.asks.filter((a) => a.small);
  return (
    <Phone h={at === "wrong" ? 830 : 760} art={{ p: "back", h: 220 }}>
      <Bar />
      <div className="px-4 pt-6">
        <p className="type-kicker text-[13px]">Episode {s.ep}</p>
        <h1 className="type-title mt-1.5 text-[46px]">Did it happen?</h1>
      </div>
      {at === "wait" && (
        <div className="px-4 pt-4">
          <Must end="Rose has">Settle two</Must>
        </div>
      )}
      <h2 className="px-4 pb-2 pt-5 text-body-small font-semibold text-muted-foreground">ChatGPT found</h2>
      <div className="flex flex-col gap-2 px-4">
        {s.asks
          .filter((a) => !a.small)
          .map((a, i) => (
            <Row
              key={a.q}
              a={a}
              on={a.is ? "Yes" : "No"}
              line={a.why}
              open={
                at === "wrong" && i === 1 ? (
                  <span className="block border-t border-border p-3">
                    <b className="block pb-2 text-row">What did you see?</b>
                    <YesNo on={false} wide h={54} />
                    <span className="mt-3 flex items-center gap-2 text-body-small">
                      <Face who="rose" size={24} />
                      <Face who="mo" size={24} />
                      <span className="flex-1 text-muted-foreground">Now Rose and Mo get asked</span>
                      <b className="flex items-center gap-1.5">
                        <RotateCcw className="size-4" aria-hidden />
                        Undo
                      </b>
                    </span>
                  </span>
                ) : undefined
              }
            />
          ))}
      </div>
      <h2 className="px-4 pb-2 pt-5 text-body-small font-semibold text-muted-foreground">{at === "wait" ? "Yours to settle" : at === "many" ? "Everybody who’s seen it settled" : "You settled"}</h2>
      <div className="flex flex-col gap-2 px-4">
        {small.map((a, i) =>
          at === "wait" ? (
            <Row
              key={a.q}
              a={a}
              on={null}
              line={
                <>
                  <Face who="rose" size={18} /> has said
                </>
              }
            />
          ) : (
            <Row
              key={a.q}
              a={a}
              on={a.is ? "Yes" : "No"}
              line={
                at === "many" ? (
                  `${crowd[i]} of ${crowd[i] + 9 + i * 6} people say so`
                ) : (
                  <>
                    {who(a).map((w) => (
                      <Face key={w} who={w} size={18} />
                    ))}
                    {who(a).length === 3 ? "All three of you" : names(who(a))}
                  </>
                )
              }
            />
          )
        )}
      </div>
      <p className="px-4 py-5 text-center text-body-small text-muted-foreground">{at === "wait" ? "" : "Tap one that’s wrong"}</p>
    </Phone>
  );
};

// ---------- with only your own ChatGPT ----------

const Two = ({ title, steps, act, or }: { title: string; steps: [string, string, ReactNode?][]; act: string; or: string }) => (
  <Phone art={{ p: "back", h: 230, dim: 0.72 }}>
    <div className="absolute inset-x-0 bottom-0 rounded-t-[14px] bg-card px-4 pb-5 pt-2.5">
      <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-white/25" />
      <div className="mt-3 flex items-center justify-between">
        <h1 className="type-sheet-title">{title}</h1>
        <X className="size-5" aria-hidden />
      </div>
      {steps.map(([t, l, more], i) => (
        <div key={t} className="mt-5 flex gap-3.5">
          <b className="type-num grid size-10 flex-none place-items-center rounded-[3px] bg-white/[.1] text-[22px]">{i + 1}</b>
          <span className="min-w-0 flex-1">
            <b className="block text-[18px] leading-tight">{t}</b>
            <span className="mt-1 block text-body-small leading-snug text-muted-foreground">{l}</span>
            {more}
          </span>
        </div>
      ))}
      <Btn tone="must" wide className="mt-6 h-[56px]">
        {act}
      </Btn>
      <p className="mt-3 text-center text-body-small font-semibold text-muted-foreground underline underline-offset-[3px]">{or}</p>
    </div>
  </Phone>
);
/** ChatGPT's reply, as it really comes: the trial's own words. */
const Reply = ({ first, link }: { first: string; link: string }) => (
  <span className="mt-3 block rounded-[12px] rounded-tl-[3px] bg-[#2b2f3a] p-3.5 text-[14px] leading-snug">
    {first}
    <span className="mt-2 flex items-start gap-2 text-[16px] font-bold text-[#8ab8ff] underline underline-offset-[3px]">
      <ExternalLink className="mt-0.5 size-4 flex-none" aria-hidden />
      {link}
    </span>
  </span>
);
export const Gpt = () => (
  <Two
    title="Ask ChatGPT the big ones"
    steps={[
      ["Open it, and send", "Three questions and your three guesses are already typed in."],
      ["Tap the link it gives you", "The answers come back here by themselves.", <Reply key="r" first={`Checked Episode ${useShow().ep}.`} link="Tap here to send the answers back to Game Your Show" />],
    ]}
    act="Open ChatGPT"
    or="Or settle these ourselves too"
  />
);
/** What it really wrote for each of them, the morning these were drawn (scripts/dev-test/story-write-trial.js). */
const WROTE: Record<string, [string, Pic][]> = {
  hp: [
    ["Does Harry make magic happen without meaning to?", "harry"],
    ["Does Dumbledore investigate the Gringotts break-in again?", "albus"],
    ["Does Snape question Harry during a lesson?", "snape"],
    ["Does Ron mention Percy?", "ron"],
    ["Does Neville mention Trevor?", "neville"],
  ],
  scrubs: [
    ["Does J.D. have a daydream?", "jd"],
    ["Does Dr. Cox give J.D. a nickname?", "cox"],
    ["Does the Janitor play a prank on J.D.?", "janitor"],
    ["Does Turk mention food?", "turk"],
    ["Does Dr. Kelso eat a muffin?", "kelso"],
  ],
  st: [
    ["Does Joyce try to contact Will with lights?", "joyce"],
    ["Does Hopper investigate Hawkins Lab?", "hopper"],
    ["Do Mike and his friends search for Will?", "mike"],
    ["Does Hopper drink coffee?", "hopper"],
    ["Does Joyce smoke a cigarette?", "joyce"],
  ],
};
export const Wrote = () => {
  const s = useShow();
  return (
    <Phone art={{ p: "back", h: 230 }}>
      <Bar back="Back" />
      <div className="px-4 pt-6">
        <p className="type-kicker text-[13px]">Episode {s.ep}</p>
        <h1 className="type-title mt-1.5 text-[42px]">Five from ChatGPT</h1>
      </div>
      <div className="mt-5 flex flex-col gap-2 px-4">
        {WROTE[s.id].map(([q, p], i) => (
          <div key={q} className="flex min-h-[74px] items-center gap-3 overflow-hidden rounded-[4px] bg-card pr-1.5">
            <Poster p={p} className="w-[62px] flex-none self-stretch" />
            <span className="min-w-0 flex-1 py-2">
              <b className="block text-[15.5px] font-semibold leading-[1.22] [text-wrap:pretty]">{q}</b>
              {i > 2 && (
                <span className="mt-1.5 block">
                  <Spot small />
                </span>
              )}
            </span>
            <span className="grid size-11 flex-none place-items-center text-muted-foreground">
              <RefreshCw className="size-[18px]" aria-label="Another in its place" />
            </span>
          </div>
        ))}
      </div>
      <Foot>
        <Must end={`Ep ${s.ep}`}>Use these five</Must>
      </Foot>
    </Phone>
  );
};
