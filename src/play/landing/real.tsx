"use client";

// The app's own screens in the door's two phones (the user, 2026-12-27: "We need to use real screenshots"): the real thing played and copied as it stood (scripts/front/screens.js
// door-<what>), a state at a time, as the front page's phones have it (src/front2/kit/phone.js). It's boxes and words rather than a photo, so it's as sharp as the app is and a
// sixth of the weight; each is a file of its own, asked for once the page is up. You're on it as yourself: your own face where the copy has "you".
import { useContext, useEffect, useRef, useState } from "react";
import { count, goesOn, lands, onTable, pays, sweeps, ticks } from "../../front2/kit/table-moves.js";
import { faceUri } from "../../new/ui/face-art";
import { BASE } from "../base";
import type { Me } from "../keep";
import { MeContext } from "../pet";
import { FRIENDS, type Who } from "./acts";

type State = string | [path: string, html: string][];
interface Kept {
  size: number[];
  css: string;
  drawings: string[];
  phones: { you: State[] };
}
const FILES = {
  nfl: () => import("./screens/nfl.json"),
  nba: () => import("./screens/nba.json"),
  mlb: () => import("./screens/mlb.json"),
  nhl: () => import("./screens/nhl.json"),
  survivor: () => import("./screens/survivor.json"),
  challenge: () => import("./screens/challenge.json"),
  house: () => import("./screens/house.json"),
  traitors: () => import("./screens/traitors.json"),
};
export type Screen = keyof typeof FILES;
const asked: Partial<Record<Screen, Promise<Kept>>> = {};
/** One of them, with its styles in the page. No signal: asked for again the next time it's wanted, and till then the phone's dark. */
export function screenOf(of: Screen): Promise<Kept> {
  const got = (asked[of] ??= FILES[of]().then((m) => {
    const k = m.default as unknown as Kept;
    const css = k.css.replace(/font-family:Archivo,sans-serif/g, "font-family:var(--font-archivo)").replace(/url\((a\/[\w./-]+)\)/g, (_, f) => `url(${BASE}${f})`);
    document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
    return k;
  }));
  got.catch(() => delete asked[of]);
  return got;
}
/** Everybody's face as this page draws them, and the pictures where this page keeps them. */
const drawn = (html: string, k: Kept, me: Me | null) =>
  html
    .replace(/\{\{(\d+)\}\}/g, (_, n) => k.drawings[Number(n)])
    .replace(/a\/face-(\w+)(\.s)?\.svg/g, (_, who: Who, s) => {
      const f = who === "you" ? me : FRIENDS[who];
      return f ? faceUri(f.face, f.colour, s ? 24 : 40) : "data:,";
    })
    .replace(/(src="|url\()(a\/)/g, (_, b, a) => `${b}${BASE}${a}`);
const at = (box: Element, path: string) => path.split(".").reduce((e, k) => (k === "" ? e : e.children[Number(k)]), box.firstElementChild!);

/** One screen in one state. What a state changes comes in softly in its own place, and nothing else moves but a question's card, which does what it does in the app (kit/table-moves.js). `tap`: a
 *  finger on the answer. */
export function RealScreen({ of, state, width, tap = false, on = false }: { of: Screen; state: number; width: number; tap?: boolean; /** It's the one that's playing, in sight: a count on it counts. */ on?: boolean }) {
  const me = useContext(MeContext);
  const box = useRef<HTMLDivElement>(null);
  const was = useRef<{ of: Screen; me: Me | null; state: number } | null>(null);
  const [kept, setKept] = useState<{ of: Screen; k: Kept } | null>(null);
  const [spot, setSpot] = useState<[number, number] | null>(null);
  useEffect(() => {
    let on = true;
    screenOf(of).then((k) => on && setKept({ of, k }), () => {});
    return () => {
      on = false;
    };
  }, [of]);
  const k = kept?.of === of ? kept.k : null;
  const scale = k ? width / k.size[0] : 1;
  useEffect(() => {
    const el = box.current;
    if (!el || !k) return;
    const states = k.phones.you;
    const to = Math.min(state, states.length - 1);
    const had = was.current?.of === of && was.current.me === me && was.current.state <= to ? was.current.state : -1;
    if (had === to) return;
    const less = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const go = () => {
      const [on, tag, won] = [onTable(el), el.querySelector(".h-tag"), el.querySelector(".h-won")];
      const left = had < 0 ? null : count(el);
      const fresh: Element[] = [];
      if (had < 0) {
        el.innerHTML = drawn(states[0] as string, k, me);
        fresh.push(el);
      }
      for (let i = Math.max(0, had) + 1; i <= to; i++)
        for (const [path, html] of states[i] as [string, string][]) {
          at(el, path).outerHTML = drawn(html, k, me);
          if (had >= 0) fresh.push(at(el, path));
        }
      goesOn(el, left);
      was.current = { of, me, state: to };
      if (less) return;
      for (const e of fresh) if (e.isConnected && (e === el || !e.querySelector(".h-chip"))) e.animate([{ opacity: e === el ? 0 : 0.15 }, { opacity: 1 }], { duration: 320, easing: "cubic-bezier(.16,1,.3,1)" });
      if (had < 0) return;
      lands(el, on, tag);
      if (!won) pays(el);
    };
    const wait = less || had < 0 ? 0 : sweeps(el);
    if (!wait) return go();
    const t = window.setTimeout(go, wait);
    return () => window.clearTimeout(t);
  }, [of, k, state, me]);
  useEffect(() => {
    if (!on || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => box.current && ticks(box.current), 1_000);
    return () => window.clearInterval(t);
  }, [on]);
  useEffect(() => {
    const el = box.current;
    if (!tap || !el) return setSpot(null);
    const yes = el.querySelector(".h-answer") ?? null;
    if (!yes) return;
    const [a, b] = [el.parentElement!.getBoundingClientRect(), yes.getBoundingClientRect()];
    // (By the glass's own size: the phone may be drawn smaller or larger than it's laid out.)
    const by = a.width / el.parentElement!.offsetWidth;
    setSpot([(b.left - a.left + Math.min(b.width / 2, 46 * by)) / by, (b.top - a.top + b.height / 2) / by]);
  }, [tap]);
  return (
    <span className="pl-screen relative block overflow-hidden" data-screen={of} data-state={state}>
      <div ref={box} className="pl-copy absolute left-0 top-0" style={{ width: k?.size[0] ?? 320, height: k?.size[1] ?? 620, transform: `scale(${scale})` }} />
      {spot && <i className="pl-finger absolute block" style={{ left: spot[0], top: spot[1] }} />}
    </span>
  );
}
