"use client";

// A whole season as a game (docs/PLAN-front-door.md, "The season"): the app's own card, playing Knockouts over a season that's long over, an episode
// at a time, with whoever's looking in the first seat. What's drawn is that card's markup, kept at each step (season.json, made by
// scripts/play/keep-season.js from the engine's own game): one step is turned into the next in place, so what moves is the app's own movement, and
// none of the app's code comes with it. It names nobody on the show.
import { useContext, useEffect, useRef, useState } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { BASE, animalSrc } from "../play/base";
import type { Me } from "../play/keep";
import { Ready } from "./pic";
import type Kept from "./season.json";

/** The first step's held a moment: who's playing is seen before anybody goes. */
const FIRST_MS = 900;

/** `now` made the same as `next`, in place: a mark or a style that changed changes where it is, so it moves; what's of another shape is swapped. */
function turn(now: Element, next: Element) {
  for (const { name } of [...now.attributes]) if (!next.hasAttribute(name)) now.removeAttribute(name);
  for (const { name, value } of [...next.attributes]) if (now.getAttribute(name) !== value) now.setAttribute(name, value);
  const [a, b] = [[...now.childNodes], [...next.childNodes]];
  if (a.length !== b.length || a.some((x, i) => x.nodeName !== b[i].nodeName)) return now.replaceChildren(...b);
  a.forEach((x, i) => (x instanceof Element ? turn(x, b[i] as Element) : x.nodeValue !== b[i].nodeValue && (x.nodeValue = b[i].nodeValue)));
}

/** A step's markup, with this page's pictures and your own animal in it. */
function made(html: string, me: Me | null): Element {
  const t = document.createElement("template");
  t.innerHTML = html.replaceAll("@a/", `${BASE}a/`);
  const el = t.content.firstElementChild!;
  // (Everybody was an animal when this page was made, and it's been off since: whoever's looking is the owl.)
  if (me) el.querySelector(`img[src="${animalSrc("owl")}"]`)?.setAttribute("src", animalSrc("sloth"));
  for (const x of el.querySelectorAll<HTMLElement>("[data-yours]")) {
    x.style.background = me?.colour ?? "";
    x.querySelector("img")?.setAttribute("src", me ? animalSrc("owl") : "");
  }
  return el;
}

export function Season({ me }: { me: Me | null }) {
  const ready = useContext(Ready);
  const [kept, setKept] = useState<typeof Kept | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  // Asked for as the page nears it, never with the question at its top.
  useEffect(() => {
    if (!ready || !card.current) return;
    const near = new IntersectionObserver(([e]) => e.isIntersecting && (near.disconnect(), void import("./season.json").then((x) => setKept(x.default as typeof Kept))), { rootMargin: "900px" });
    near.observe(card.current);
    const seen = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.6 });
    seen.observe(card.current);
    return () => (near.disconnect(), seen.disconnect());
  }, [ready]);
  const last = (kept?.steps.length ?? 1) - 1;
  const done = !!kept && at === last;
  useEffect(() => {
    if (!kept || !card.current) return;
    const next = made(kept.steps[at].html, me);
    const now = card.current.firstElementChild;
    if (now) turn(now, next);
    else card.current.append(next);
    if (at === last) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- less motion asked for: how it ends, at once
      return setAt(last);
    }
    if (!on) return;
    const t = window.setTimeout(() => setAt(at + 1), at ? kept.steps[at].ms : FIRST_MS);
    return () => window.clearTimeout(t);
  }, [kept, at, on, last, me]);
  const said = kept ? `Eight people playing Knockouts over ${kept.show}: ${kept.gone.map((g) => `${g.name} is out in Episode ${g.episode}`).join(", ")}. You and Riley are left.` : "";
  return (
    <section data-season={done ? "played" : kept ? "playing" : "waiting"} className="fd-part fd-season relative bg-[#06080c] pb-10 pt-12">
      <div className="fd-two">
        <div className="fd-say px-4">
          <h2 className="type-title fd-h2">Play the whole season</h2>
          <p className="mt-3 max-w-[34ch] type-body text-white/85">Pick a team of castaways. Each episode, whoever’s team did worst is out. Here’s Survivor 49, with seven made-up friends.</p>
        </div>
        <div className="fd-thing mt-5 px-4">
          <div ref={card} role="img" aria-label={said} className="fd-season-card" />
          <p className="flex min-h-[52px] items-center justify-between gap-3">
            <b role="status" className={`type-title fd-door transition-opacity duration-300 ${done ? "" : "opacity-0"}`}>
              {done ? "It’s you or Riley" : ""}
            </b>
            {done && (
              <button
                type="button"
                data-season-again
                aria-label="Play it again"
                onClick={() => {
                  // From the start with nothing in between: the card goes, and comes back as it began.
                  card.current?.replaceChildren();
                  setAt(0);
                }}
                className="nd-press grid size-11 flex-none place-items-center text-white/80 focus-visible:outline-2 focus-visible:outline-white"
              >
                <RotateCcw className="size-5" aria-hidden />
              </button>
            )}
          </p>
          <p className="type-body text-white/85">
            Or pick who’s safe each week, bet pretend money, or play together against the show.
          </p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- this page is a file of its own: every way off it is a whole load */}
          <a href="/start/1" data-season-start className="nd-press mt-4 flex h-[54px] items-center justify-between gap-3 rounded-[3px] bg-white/[.16] px-4 type-button outline-1 -outline-offset-1 outline-white/40 focus-visible:outline-2 focus-visible:outline-white">
            Play one on your show
            <ChevronRight className="size-5 flex-none" strokeWidth={2.5} aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
