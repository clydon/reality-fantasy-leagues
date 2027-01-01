"use client";

// Tonight's list as a picture (docs/design-round/take-a-sip-list-spec.md, "Sent"): for a group chat, or somebody with no app. Drawn on this phone, the way the page looks, and nobody's name is in it.
import { useEffect, useRef } from "react";
import { splitFrame } from "@/lib/art-frame";
import type { Line } from "@/lib/game/sip/list";
import { artFor } from "@/lib/sports/league-art";
import { toast } from "../ui/toast";
import { GLASS } from "./glass";
import type { SipGround } from "./ground";

/** Drawn at a phone's width, and made this many times as big. */
const W = 390, H = 488, K = 1080 / W;
const ART = 180, LEFT = 20;

interface Sent {
  said: string;
  on: SipGround;
  list: Line[];
}

const had = (src: string | null | undefined): Promise<HTMLImageElement | null> =>
  new Promise((ok) => {
    if (!src) return ok(null);
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });

/** The page's own letters and colors, asked of the page. (How narrow they are goes in as a word: a canvas takes no percentage.) */
function styleOf(cls: string) {
  const e = document.createElement("span");
  e.className = cls;
  (document.querySelector(".nd") ?? document.body).appendChild(e);
  const s = getComputedStyle(e);
  const wide = parseFloat(s.fontStretch) || 100;
  const out = { family: s.fontFamily || "sans-serif", weight: s.fontWeight, style: s.fontStyle, width: wide < 69 ? "extra-condensed" : wide < 82 ? "condensed" : "normal", color: s.color, ground: s.backgroundColor };
  e.remove();
  return out;
}
type Face = ReturnType<typeof styleOf>;

async function draw({ said, on, list }: Sent): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = Math.round(H * K);
  const g = c.getContext("2d")! as CanvasRenderingContext2D & { letterSpacing?: string; wordSpacing?: string };
  g.scale(c.width / W, c.height / H);
  const title = styleOf("type-title"), cap = styleOf("type-caption"), plain = styleOf("text-row font-semibold"), small = styleOf("text-detail font-semibold text-muted-foreground");
  const ground = styleOf("bg-background").ground, panel = styleOf("bg-secondary").ground, ink = styleOf("text-foreground").color;
  // (A page only fetches the letters it shows, and a canvas won't wait for the ones it doesn't.)
  await Promise.all([title, cap, plain].map((f) => document.fonts?.load(`${f.style} ${f.weight} ${f.width} 40px ${f.family}`).catch(() => null)));
  /** `t` with its middle at `y`, in the largest of `sizes` it fits at. */
  const line = (t: string, f: Face, sizes: number[], x: number, y: number, color: string, words = 0) => {
    const up = f === title || f === cap ? t.toUpperCase() : t;
    for (const s of sizes) {
      g.font = `${f.style} ${f.weight} ${f.width} ${s}px ${f.family}`;
      g.letterSpacing = f === title || f === cap ? `${s * 0.01}px` : "0px";
      g.wordSpacing = `${s * words}px`;
      if (g.measureText(up).width <= W - LEFT - x) break;
    }
    // (By its capitals' height, so a line of them sits in the middle whatever the face leaves over and under.)
    const m = g.measureText("H");
    g.fillStyle = color;
    g.fillText(up, x, y + m.actualBoundingBoxAscent / 2);
  };
  const head = (t: string, size: number, top: number, empty: boolean) => {
    const tall = size * 0.72, k = tall / GLASS.h;
    g.save();
    g.translate(LEFT, top + (size - tall) / 2);
    g.scale(k, k);
    g.fillStyle = g.strokeStyle = ink;
    g.lineWidth = GLASS.line;
    g.lineJoin = "round";
    if (!empty) g.fill(new Path2D(GLASS.full));
    g.stroke(new Path2D(GLASS.side));
    g.restore();
    line(t, title, [size], LEFT + GLASS.w * k + 12, top + size / 2, ink, 0.14);
  };

  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  // What it stands on: the show's own picture or its sport's, as its page has it.
  const sport = "league" in on ? artFor(on.league)[0] : null;
  const { src, frame } = "seasonId" in on ? splitFrame(on.art) : { src: sport?.src ?? null, frame: null };
  const art = await had(src);
  if (art) {
    const [px, py] = frame ? [frame.x, frame.y] : sport ? sport.position.split(" ").map(parseFloat) : [50, 22];
    const k = Math.max(W / art.naturalWidth, ART / art.naturalHeight), z = frame?.zoom ?? 1;
    const w = art.naturalWidth * k, h = art.naturalHeight * k;
    g.save();
    g.beginPath();
    g.rect(0, 0, W, ART);
    g.clip();
    g.translate((W * px) / 100, (ART * py) / 100);
    g.scale(z, z);
    g.drawImage(art, -(w * px) / 100, -(h * py) / 100, w, h);
    g.restore();
  }
  const dark = g.createLinearGradient(0, 0, 0, ART);
  for (const [at, a] of [[0, 0.5], [0.38, 0.32], [0.72, 0.72]]) dark.addColorStop(at, `rgba(8,10,16,${a})`);
  dark.addColorStop(0.98, ground);
  g.fillStyle = dark;
  g.fillRect(0, 0, W, ART);

  const usual = list.filter((l) => !l.rare), rare = list.find((l) => l.rare);
  const foot = H - 40, over = rare ? foot - 94 : foot, top = 103;
  line(said, plain, [15, 14, 13, 12, 11], LEFT, 31, "rgba(255,255,255,.85)");
  head("Take a sip", 46, 49, false);
  const each = (over - top) / usual.length;
  usual.forEach((l, i) => {
    g.fillStyle = "rgba(255,255,255,.13)";
    g.fillRect(LEFT, top + i * each, W - LEFT * 2, 1);
    line(l.words, cap, [29, 27, 25, 23], LEFT, top + (i + 0.5) * each, ink);
  });
  if (rare) {
    g.fillStyle = panel;
    g.fillRect(0, over, W, foot - over);
    head("Finish it", 30, over + 12, true);
    line(rare.words, cap, [29, 27, 25, 23], LEFT, over + 65, ink);
  }
  line("gameyourshow.com", small, [13], LEFT, foot + 20, small.color);
  return new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("no picture"))), "image/png"));
}

/** Sends the list as it stands. It's made before there's a tap to send it with: a phone only shares inside the tap itself. */
export function usePicture({ said, on, list }: { said: string; on: SipGround; list: Line[] | null }): () => Promise<void> {
  const made = useRef<{ key: string; file: Promise<File> } | null>(null);
  const key = list && JSON.stringify([said, list]);
  const now = useRef({ key, said, on, list });
  useEffect(() => void (now.current = { key, said, on, list }));
  const make = () => {
    const { key, said, on, list } = now.current;
    if (!key || !list) return null;
    if (made.current?.key === key) return made.current.file;
    const file = draw({ said, on, list }).then((b) => new File([b], "take-a-sip.png", { type: "image/png" }));
    made.current = { key, file };
    file.catch(() => made.current?.key === key && (made.current = null));
    return file;
  };
  useEffect(() => {
    if (!key) return;
    // (Once the page is up and its letters are here: nothing of it holds the list back.)
    const t = window.setTimeout(make, 600);
    return () => window.clearTimeout(t);
  }, [key]);
  return async () => {
    const file = await make();
    if (!file) return;
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) return void (await nav.share({ files: [file] }));
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1_000);
    toast("Saved the picture");
  };
}
