"use client";

// A game's link (docs/design-round/guests-shape.md): the text, the page with the question on it, the first pick, saving it, and the same page
// on Thursday. Survivor 49's real cast at Episode 12, when Steven went home; the people playing are made up. Local development only.
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";
import showcase from "@/components/landing/showcase.json";
import { Segmented } from "../../settings/controls";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { Pet } from "./pet";
import { Save } from "./sheets";
import { Bar, Fit, useFilm } from "./room";

const S49 = showcase.seasons.find((s) => s.slug === "survivor" && s.season === 49)!;
export type Castaway = (typeof S49.cast)[number];
export const CAST = S49.cast;
const TRIBE = S49.tribes as Record<string, string | undefined>;
export const first = (n: string) => n.split(" ")[0];
const EP = 12;
const OUT = "Steven Ramm";
export const stillIn = (ep: number) => CAST.filter((c) => (c.exitEp ?? 99) >= ep);

/** The show's own picture behind the page, its figure left out where a question stands over it, falling away to the ground. */
export function Ground({ h = 430, figure = false }: { h?: number; figure?: boolean }) {
  return (
    <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block overflow-hidden [mask-image:linear-gradient(180deg,#000_40%,transparent)]" style={{ height: h }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local picture */}
      <img src={figure ? "/test-art/guests/survivor-back.jpg" : "/test-art/hub-j/survivor-far.webp"} alt="" className={`size-full object-cover ${figure ? "object-[50%_20%]" : "object-[0%_20%]"}`} />
      <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.55),rgba(6,8,12,.38)_45%,rgba(6,8,12,.86))]" />
    </span>
  );
}

export function Page({ children, h }: { children: ReactNode; h?: number }) {
  return (
    <main data-ask-page className="dark relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#06080c] px-4 pb-6 text-white">
      <Ground h={h} />
      {children}
    </main>
  );
}

export function Asker({ line = "Conor’s Survivor game", id = "g:conor" }: { line?: string; id?: string }) {
  return (
    <span className="flex h-11 flex-none items-center gap-2.5 pt-3 text-body font-bold">
      <Pet id={id} size={30} />
      <span className="min-w-0 truncate">{line}</span>
    </span>
  );
}

/** A castaway: their photo, their tribe's colour along its foot, their name. `down`: turned over, so the page can say what it shows first. */
export function Face({ c, on = false, dim = false, down = false, out = false, turn, onClick, small = false }: { c: Castaway; on?: boolean; dim?: boolean; down?: boolean; out?: boolean; /** Turned over this many ms in, in the film. */ turn?: number; onClick?: () => void; small?: boolean }) {
  return (
    <button type="button" data-face-of={c.name} aria-pressed={on} disabled={!onClick || down} onClick={onClick} aria-label={down ? "A castaway, still turned over" : on ? `${c.name}, your pick` : c.name} className={`nd-press relative block overflow-hidden rounded-[3px] text-left transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${dim ? "opacity-45" : ""}`}>
      {down ? (
        // Exactly as tall as it will be face up, so nothing under it moves.
        <span className="block bg-[#0f3b40]">
          {/* eslint-disable-next-line @next/next/no-img-element -- the show's own picture, as a card's back */}
          <img src="/test-art/guests/survivor-poster.jpg" alt="" className="aspect-square w-full object-cover opacity-80" />
          <i aria-hidden className="block h-[3px]" />
          <span className={`block px-2 font-bold ${small ? "py-1 text-detail" : "py-1.5 text-body"}`}>&nbsp;</span>
        </span>
      ) : (
        <span key="up" className={`block ${turn != null ? "gl-turn" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a season's own photo the app ships */}
          <img src={c.photo!} alt="" className={`aspect-square w-full object-cover object-[50%_18%] ${out ? "grayscale" : ""}`} />
          <i aria-hidden className="block h-[3px]" style={{ background: out ? "#6b778f" : (TRIBE[c.tribe ?? ""] ?? "#6b778f") }} />
          <span className={`block bg-[#1e2534] px-2 font-bold ${small ? "py-1 text-detail" : "py-1.5 text-body"} ${on ? "bg-[#3a4356]" : ""}`}>{first(c.name)}</span>
          {on && <i aria-hidden className="absolute inset-x-0 top-0 block h-1 bg-white" />}
          {on && <span className="type-label absolute left-0 top-1 bg-[#06080c]/80 px-2 py-1 text-white">Your pick</span>}
        </span>
      )}
    </button>
  );
}

export type Ask = "ask" | "early" | "turning" | "behind" | "picked" | "later" | "taken";

/** The page the link opens: the question, what it shows, the faces. A tap is the pick. */
export function AskPage({ way, film = false, solo = false, inside = false }: { way: Ask; film?: boolean; /** A link made for them: a tap is the whole thing. */ solo?: boolean; inside?: boolean }) {
  const t = useFilm(film, 60);
  const people = useMemo(() => (way === "early" ? CAST.filter((c) => c.photo) : stillIn(EP)), [way]);
  const [pick, setPick] = useState<string | null>(way === "picked" || way === "later" ? OUT : null);
  const [hold, setHold] = useState(way === "behind");
  const [saveOpen, setSaveOpen] = useState(way === "picked");
  // A link to anyone keeps them down till a tap says Episode 11's been seen; one made for a person is made by someone who knows.
  const [seen, setSeen] = useState(solo || (way !== "turning" && !film));
  const [at, setAt] = useState<number | null>(null);
  const upAt = (i: number) => i * 90;
  const down = (i: number) => hold || !seen || (at != null && t - at < upAt(i));
  const many = people.length > 9;
  if (hold) return <Behind onBack={() => setHold(false)} />;
  if (solo && pick) return <Saved solo />;
  const name = "Grandma";
  const lead = pick && (
    // eslint-disable-next-line @next/next/no-img-element -- a season's own photo the app ships
    <img src={CAST.find((c) => c.name === pick)!.photo!} alt={first(pick)} className="size-[58px] flex-none rounded-[3px] object-cover shadow-[inset_0_3px_0_#fff]" />
  );
  return (
    <Page h={many ? 330 : 430}>
      <Asker />
      <h1 className="type-title mt-3 [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
        <span className="block">
          <Fit max={74}>Who goes home</Fit>
        </span>
        <span className="block">
          <Fit max={74}>{way === "early" ? "in Episode 1?" : "Wednesday?"}</Fit>
        </span>
      </h1>
      {way !== "early" && <p className="mt-2.5 text-body font-semibold">Everyone left after Episode 11</p>}
      <div className={`relative mt-3 grid ${many ? "grid-cols-4 gap-1.5" : "grid-cols-3 gap-2"}`} data-grid={people.length}>
        {!seen && (
          <span className="absolute inset-x-0 top-1/2 z-10 block -translate-y-1/2 shadow-[0_14px_40px_rgba(0,0,0,.6)]">
            <Bar title="I’ve seen Episode 11" line="Turn them over" onClick={() => (setSeen(true), setAt(film ? t : null))} data="seen" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
          </span>
        )}
        {people.map((c, i) => (
          <Face key={c.name} c={c} small={many} on={pick === c.name} dim={!!pick && pick !== c.name} down={down(i)} turn={at != null ? upAt(i) : undefined} onClick={() => (setPick(c.name), setSaveOpen(!solo))} />
        ))}
      </div>
      {!seen ? (
        <button type="button" data-behind onClick={() => setHold(true)} className="nd-press mt-3 h-12 self-center text-body font-bold underline underline-offset-4">
          I&rsquo;m not there yet
        </button>
      ) : way === "taken" ? (
        <p className="mt-4 text-body leading-snug text-white/90">
          <b className="block">This link’s been used on another phone.</b>
          Pick, and save your own. If it was meant for you, ask Conor for a new one.
        </p>
      ) : (
        <p className="mt-4 text-body font-semibold text-white/85">5 people have picked</p>
      )}
      {way === "later" && !saveOpen && (
        <div className="mt-auto pt-5">
          <Bar title="Save it" line="Not saved yet, so it doesn’t count" onClick={() => setSaveOpen(true)} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="save" />
        </div>
      )}
      <Save open={saveOpen && !solo} state={inside ? "inside" : "both"} title="Save your pick" line="So it counts, and you can see how you did." name={name} lead={lead} onClose={() => setSaveOpen(false)} />
    </Page>
  );
}

/** Not there yet: the faces stay down, and the link keeps. */
function Behind({ onBack }: { onBack: () => void }) {
  return (
    <Page h={620}>
      <Asker />
      <h1 className="type-title gl-64 mt-3 [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">It&rsquo;ll keep</h1>
      <div className="mt-6 grid grid-cols-6 gap-1.5 opacity-80" aria-hidden>
        {stillIn(EP).map((c) => (
          <Face key={c.name} c={c} down small />
        ))}
      </div>
      <p className="gl-22 mt-7 max-w-[24ch] font-bold leading-snug">Open this same link once you&rsquo;ve seen Episode 11.</p>
      <p className="mt-2 text-body text-white/85">You can pick until Wednesday at 8 PM.</p>
      <button type="button" onClick={onBack} className="nd-press mt-auto flex h-12 items-center justify-center gap-2 text-row font-bold underline underline-offset-4">
        I&rsquo;ve seen it, show me
      </button>
    </Page>
  );
}

const PLAYING = [
  { id: "g:conor", name: "Conor" },
  { id: "g:riley", name: "Riley" },
  { id: "g:casey", name: "Casey" },
  { id: "g:sam", name: "Sam" },
  { id: "g:joanna", name: "Joanna" },
  { id: "g:you", name: "You", you: true },
];

function Playing({ people = PLAYING }: { people?: { id: string; name: string; you?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-3">
      {people.map((p) => (
        <li key={p.id} className="flex w-[46px] flex-col items-center gap-1.5 text-detail font-semibold">
          <span className={`rounded-[3px] ${p.you ? "outline-[2.5px] outline-offset-2 outline-white" : ""}`}>
            <Pet id={p.id} size={44} />
          </span>
          {p.name}
        </li>
      ))}
    </ul>
  );
}

/** Saved: what happens next, in a line, and who else is in. Nothing left to do. */
export function Saved({ solo = false }: { solo?: boolean }) {
  const c = CAST.find((x) => x.name === OUT)!;
  return (
    <Page h={560}>
      <Asker />
      <h1 className="type-title mt-3 [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
        <span className="gl-in block">
          <Fit max={74}>You&rsquo;re in,</Fit>
        </span>
        <span className="gl-in mt-2 block">
          <Fit max={74}>Grandma</Fit>
        </span>
      </h1>
      <div className="mt-5 w-[176px]">
        <Face c={c} on />
      </div>
      <p className="gl-22 mt-6 max-w-[25ch] font-bold leading-snug">We&rsquo;ll know Wednesday after the show.</p>
      <p className="mt-1.5 max-w-[34ch] text-body text-white/85">Open this same link then to see how you did.</p>
      <div className="mt-7">
        <Playing />
      </div>
      <button type="button" data-solo={solo || undefined} className="nd-press mt-auto h-12 self-center text-row font-bold underline underline-offset-4">
        Pick someone else
      </button>
    </Page>
  );
}

/** Before any result, for everyone: two answers the same size, and nothing that hints. */
export function Watched() {
  const b = "nd-press relative isolate flex h-[70px] w-full items-center px-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <Page h={700}>
      <Asker />
      {/* The question's over its answers, not at the other end of the page from them. */}
      <h1 className="type-title mt-auto [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
        <span className="block">
          <Fit max={74}>Have you seen</Fit>
        </span>
        <span className="block">
          <Fit max={74}>Wednesday&rsquo;s?</Fit>
        </span>
      </h1>
      <p className="gl-20 mt-3 max-w-[28ch] font-semibold leading-snug">Episode 12. Your pick, and who went home, are on the next page.</p>
      <div className="mt-5 flex flex-col gap-[3px] pb-3">
        {["Yes, show me", "Not yet"].map((x) => (
          <button key={x} type="button" className={b}>
            <span aria-hidden className="absolute inset-0 -z-10 bg-white/[.22] [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)]" />
            <b className="type-caption gl-26">{x}</b>
          </button>
        ))}
      </div>
    </Page>
  );
}

const TABLE = [
  { id: "g:riley", name: "Riley", n: 3 },
  { id: "g:you", name: "You", n: 2, you: true },
  { id: "g:conor", name: "Conor", n: 2 },
  { id: "g:joanna", name: "Joanna", n: 1 },
  { id: "g:casey", name: "Casey", n: 1 },
  { id: "g:sam", name: "Sam", n: 0 },
];

/** How it went: right or not, where that leaves you, and next week's question already under it. */
export function HowItWent({ right }: { right: boolean }) {
  const out = CAST.find((c) => c.name === OUT)!;
  const said = right ? out : CAST.find((c) => c.name.startsWith("Rizo"))!;
  const table = right ? TABLE : TABLE.map((r) => ({ ...r, n: r.you ? 1 : r.n })).sort((a, b) => b.n - a.n || Number(!!b.you) - Number(!!a.you));
  const place = table.findIndex((r) => r.you) + 1;
  const next = stillIn(EP + 1);
  return (
    <Page h={500}>
      <Asker />
      <h1 className="type-title mt-3 [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
        <Fit max={74}>{right ? "You were right" : "Not this time"}</Fit>
      </h1>
      <div className="mt-4 flex items-end gap-3">
        <span className="relative block w-[124px] flex-none">
          <Face c={said} on out={right} />
          {right && (
            <>
              <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-good" />
              <span className="absolute bottom-[42px] right-1.5 grid size-7 place-items-center rounded-full bg-good text-good-foreground">
                <Check className="size-4" strokeWidth={3.5} aria-hidden />
              </span>
            </>
          )}
        </span>
        {!right && (
          <span className="block w-[96px] flex-none">
            <Face c={out} out />
          </span>
        )}
        <span className="min-w-0 pb-1">
          <b className="gl-22 block font-bold leading-tight">Steven went home</b>
          <span className="mt-1 block text-body leading-snug text-white/85">{right ? "3 others said so" : "3 of you said so"}</span>
        </span>
      </div>
      <p className="mt-6 flex items-baseline">
        <b className="type-score gl-64">{place}</b>
        <span className="type-title gl-30">{["st", "nd", "rd"][place - 1] ?? "th"} of 6</span>
      </p>
      <ol className="mt-3" data-short-table>
        {table.slice(0, 6).map((r, i) => (
          <li key={r.id} className={`flex h-11 items-center gap-3 border-t border-white/15 px-2 ${r.you ? "chosen" : ""} ${i > 2 && !r.you ? "gl-tall" : ""}`}>
            <span className="type-num w-4 text-num-row text-white/70">{i + 1}</span>
            <Pet id={r.id} size={26} />
            <b className="type-row flex-1">{r.name}</b>
            <span className="text-body-small text-white/75">{r.n} of 3 right</span>
          </li>
        ))}
      </ol>
      <h2 className="type-title gl-34 mt-9">And next Wednesday?</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {next.map((c) => (
          <Face key={c.name} c={c} onClick={() => {}} />
        ))}
      </div>
    </Page>
  );
}

// ---- how it gets there ----

/** The text she gets: his words, then the link's own picture. */
export function Text() {
  return (
    <main className="dark flex min-h-[100svh] flex-col bg-black px-3 pb-8 text-white" data-text>
      <p className="flex h-[92px] flex-none flex-col items-center justify-end gap-1 border-b border-white/15 pb-3 text-detail text-white/80">
        <Pet id="g:conor" size={36} />
        Conor
      </p>
      <div className="mt-auto flex max-w-[300px] flex-col gap-1.5">
        <p className="w-fit rounded-[18px] bg-[#26262a] px-3.5 py-2 text-body">Grandma! Who goes home Wednesday?</p>
        <div className="overflow-hidden rounded-[18px] bg-[#26262a]">
          <Card />
          <p className="px-3.5 py-2.5 leading-tight">
            <b className="block text-row font-semibold">Conor wants your pick</b>
            <span className="text-detail text-white/65">gameyourshow.com</span>
          </p>
        </div>
      </div>
      <p className="mt-6 h-10 rounded-full border border-white/25 px-4 text-body leading-[38px] text-white/50">Text message</p>
    </main>
  );
}

/** The link's own picture, 1200 by 630: the show, the question, and what opening it shows. Never a castaway, a score or a game's own name. */
export function Card({ big = false }: { big?: boolean }) {
  return (
    <span className={`relative isolate block w-full overflow-hidden ${big ? "h-[100svh]" : "aspect-[1200/630]"}`} style={{ containerType: "inline-size" } as CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local picture */}
      <img src="/test-art/guests/survivor-back.jpg" alt="" className="absolute left-[14%] top-0 -z-10 w-[112%] max-w-none" />
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#120e0c_14%,rgba(12,10,10,.72)_44%,transparent_76%)]" />
      <span className="absolute inset-y-0 left-[5cqw] flex flex-col justify-center text-white">
        <span className="type-title text-[length:15cqw]">
          Who goes
          <br />
          home?
        </span>
        <span className="mt-[3cqw] text-[length:5cqw] font-bold leading-tight">
          Survivor, Wednesday 8 PM
          <br />
          <span className="font-semibold text-white/85">Shows who&rsquo;s left after Ep 11</span>
        </span>
      </span>
    </span>
  );
}

/** The email, and the page its button opens: the pick, once more, and one tap. A scanner that opens the link spends nothing. */
export function Email() {
  return (
    <main className="min-h-[100svh] bg-[#f3f4f7] px-4 pt-8 text-[#121018]" data-email>
      <p className="text-body-small text-[#5d586b]">Game Your Show</p>
      <h1 className="gl-22 mt-1 font-bold">Your pick: Steven</h1>
      <div className="mt-5 rounded-[6px] bg-white p-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- a season's own photo the app ships */}
        <img src={CAST.find((c) => c.name === OUT)!.photo!} alt="Steven" className="size-28 rounded-[4px] object-cover" />
        <p className="mt-4 text-body">Steven, to go home on Survivor this Wednesday. It isn&rsquo;t saved yet.</p>
        <span className="mt-5 flex h-[52px] items-center justify-center rounded-[4px] bg-[#ffc531] text-body font-bold">Finish saving it</span>
        <p className="mt-5 text-body-small text-[#5d586b]">Didn&rsquo;t ask for this? Ignore it and nothing happens. <u>Never email me again</u></p>
      </div>
    </main>
  );
}
export function Mailed() {
  return (
    <Page h={620}>
      <Asker />
      <h1 className="type-title mt-3 [text-shadow:0_6px_26px_rgba(0,0,0,.45)]">
        <Fit max={74}>One more tap</Fit>
      </h1>
      <div className="mt-5 w-[210px]">
        <Face c={CAST.find((x) => x.name === OUT)!} on />
      </div>
      <p className="gl-20 mt-6 max-w-[28ch] font-semibold leading-snug">Steven, to go home Wednesday. Save it and you&rsquo;re in.</p>
      <div className="mt-auto">
        <Bar title="Save my pick" line="Next time, this phone knows you" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
        <button type="button" className="nd-press mt-2 h-12 w-full text-row font-bold underline underline-offset-4">
          This isn&rsquo;t mine
        </button>
      </div>
    </Page>
  );
}

/** From Conor's chair: one person by name, or anyone. */
export function Invite({ who: start }: { who: "one" | "any" }) {
  const [who, setWho] = useState(start);
  return (
    <>
      <div className="relative isolate h-[100svh] bg-background">
        <Ground h={420} figure />
      </div>
      <Sheet open onOpenChange={() => {}} title="Ask someone" subtitle="Who goes home Wednesday?">
        <div data-invite={who}>
          <Segmented label="Who's it for?" options={[{ id: "one", title: "One person", sub: "They just tap a face" }, { id: "any", title: "Anyone", sub: "They save their pick" }]} value={who} onPick={setWho} attrs={(id) => ({ "data-who": id })} />
          {who === "one" ? (
            <label className="mt-4 flex min-h-[58px] w-full flex-col justify-center rounded-[4px] bg-background px-3.5 outline-1 -outline-offset-1 outline-input focus-within:outline-2 focus-within:outline-foreground">
              <span className="text-detail text-muted-foreground">Their name</span>
              <input defaultValue="Grandma" maxLength={15} className="gl-20 w-full bg-transparent font-bold outline-none" />
            </label>
          ) : null}
          <p className="mt-3 text-body-small text-muted-foreground">{who === "one" ? "Nothing for them to sign up for. It works on the first phone that picks with it, and you’ll see who they picked." : "Post it anywhere. They save their pick with Google or an email."}</p>
          <Btn tone="must" wide className="mt-4 !h-[56px]">
            {who === "one" ? "Text it to Grandma" : "Copy the link"}
          </Btn>
        </div>
      </Sheet>
    </>
  );
}
