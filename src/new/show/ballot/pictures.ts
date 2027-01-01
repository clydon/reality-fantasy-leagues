"use client";

// What a ballot's pictures are, worked out on the phone: the size to ask for, a film's own colour, whether its lettering is drawn in black, and whether somebody's picture is large enough to fill the
// screen. And everything an award can show had before it's asked for, so a tap has nothing to wait for.
import { useEffect, useSyncExternalStore } from "react";
import type { Award, Nominee } from "./model";

/** The same picture in another of its sizes. One from anywhere but TMDB has the one. */
export const sized = (url: string | null | undefined, size: "w92" | "w185" | "w300" | "w342" | "w500" | "w780" | "w1280" | "h632"): string | null => (url ? url.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)[wh]\d+\//, `$1${size}/`) : null);

interface Known { /** how wide it really is, and as against its height */ wide?: number; shape?: number; tint?: string; dark?: boolean }
const known = new Map<string, Known>(), asked = new Set<string>(), ears = new Set<() => void>();
const learn = (url: string, k: Known) => { known.set(url, { ...known.get(url), ...k }); ears.forEach((f) => f()); };
const hear = (f: () => void) => { ears.add(f); return () => void ears.delete(f); };
export const PLAIN = "#26314a";

/** A few pixels of it, to look at. */
function read(url: string, w: number, h: number, then: (d: Uint8ClampedArray, i: HTMLImageElement) => void) {
  if (asked.has(url)) return;
  asked.add(url);
  const i = new Image();
  i.crossOrigin = "anonymous";
  i.onload = () => {
    try {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(i, 0, 0, w, h);
      then(g.getImageData(0, 0, w, h).data, i);
    } catch {
      /* (not ours to read: the plain colour) */
    }
  };
  i.onerror = () => asked.delete(url);
  i.src = url;
}
/** Its colour, deep enough for white letters: what the coloured parts of its poster add up to. */
const tintFrom = (url: string) => read(url, 16, 24, (d) => {
  let r = 0, g = 0, b = 0, t = 0;
  for (let i = 0; i < d.length; i += 4) {
    const max = Math.max(d[i], d[i + 1], d[i + 2]), min = Math.min(d[i], d[i + 1], d[i + 2]), w = 0.04 + (max ? (max - min) / max : 0) * (max > 40 ? 1 : 0.2);
    r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; t += w;
  }
  [r, g, b] = [r / t, g / t, b / t];
  const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, k = light > 0.17 ? 0.17 / light : Math.min(1.5, 0.11 / Math.max(light, 0.02));
  learn(url, { tint: `rgb(${[r, g, b].map((v) => Math.round(Math.min(255, v * k))).join(" ")})` });
});
/** Lettering made for a white poster can't be read on a dark page; nor can one all in a gray or a dull blue, made for a pale sky. A red or an orange can, and two colors together are left as they are. */
const markFrom = (url: string) => read(url, 48, 24, (d, i) => {
  const c = [0, 0, 0], lights: number[] = [];
  let t = 0;
  for (let p = 0; p < d.length; p += 4) {
    const a = d[p + 3] / 255, l = 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
    c.forEach((_, k) => (c[k] += a * d[p + k]));
    t += a;
    if (a > 0.9) lights.push(l);
  }
  lights.sort((x, y) => x - y);
  const light = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / (t || 1), even = lights.length > 9 && lights[Math.floor(lights.length * 0.95)] - lights[Math.floor(lights.length * 0.05)] < 40;
  const dull = even && (Math.max(...c) - Math.min(...c)) / t < 80;
  learn(url, { dark: t > 0 && light < (dull ? 120 : 62), shape: i.naturalWidth / Math.max(1, i.naturalHeight) });
});

const tintUrl = (n: Nominee) => sized(n.poster ?? (n.kind === "work" ? n.picture : null) ?? n.still, "w92");
export function useTint(n: Nominee | undefined): string {
  const url = n ? tintUrl(n) : null;
  useEffect(() => { if (url) tintFrom(url); }, [url]);
  return useSyncExternalStore(hear, () => (url && known.get(url)?.tint) || PLAIN, () => PLAIN);
}
const markUrl = (n: Nominee) => sized(n.lettering, "w300");
const NONE: Known = {};
export function useMark(n: Nominee | undefined): { src: string | null; dark: boolean; /** taller than most: it needs more room to be as large */ tall: boolean } {
  const url = n ? markUrl(n) : null;
  useEffect(() => { if (url) markFrom(url); }, [url]);
  const k = useSyncExternalStore(hear, () => (url && known.get(url)) || NONE, () => NONE);
  return { src: url, dark: !!k.dark, tall: !!k.shape && k.shape < 1.5 };
}
/** Under this, somebody's picture is soft across a whole phone: it stands smaller, on their film's. */
const LARGE = 600;
export const bigOf = (n: Nominee) => sized(n.picture, "w780");
/** Whether it fills the screen: taken for large till it's been had. */
export function useLarge(n: Nominee): boolean {
  const url = n.kind === "person" ? bigOf(n) : null;
  return useSyncExternalStore(hear, () => !!url && (known.get(url)?.wide ?? LARGE) >= LARGE, () => !!url);
}

// ---------- had ahead ----------

const had = new Map<string, HTMLImageElement>();
let want: string[] = [], going = 0;
function more() {
  while (going < 4 && want.length) {
    const src = want.shift()!;
    if (had.has(src)) continue;
    const i = new Image();
    had.set(src, i);
    going++;
    i.src = src;
    i.decode().then(() => learn(src, { wide: i.naturalWidth }), () => void had.delete(src)).finally(() => { going--; more(); });
  }
}
/** What's wanted soonest first, four at a time. */
export function ahead(...lists: (string | null | undefined)[][]) {
  const now = lists.flat().filter((x): x is string => !!x && !had.has(x));
  want = [...new Set([...now, ...want])];
  more();
}
/** An award with nothing picked: what its page is made of. */
export const lineUpOf = (a?: Award) => (a ? a.nominees.flatMap((n) => [n.kind === "person" ? sized(n.picture, "w342") : n.kind === "work" ? sized(n.still, "w780") : n.picture, n.kind === "person" ? null : markUrl(n)]) : []);
/** Any one of them touched: the large picture, and what's under it. */
export const cardsOf = (a?: Award) => (a ? [...a.nominees.map((n) => (n.kind === "person" ? (bigOf(n) ?? sized(n.still, "w780")) : n.kind === "cover" ? n.picture : sized(n.still, "w780"))), ...a.nominees.flatMap((n) => (n.kind === "person" ? n.known.map((k) => sized(k.picture, "w92")) : n.cast.map((c) => sized(c.picture, "w185"))))] : []);
