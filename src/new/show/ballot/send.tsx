"use client";

// Your ballot as one picture, to send to anybody: before the show, who you've got; after, how you did. What's on the page is the picture itself, as it'll arrive.
import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Btn } from "../../ui/parts";
import { toast } from "../../ui/toast";
import { useApp } from "./app";
import { hasIn, madeOf, nomineeOf, points, winnersOf, type Award, type Ballot } from "./model";
import { laidOut, picturesOn } from "./paper";
import { Top } from "./parts";
import { PLAIN, sized } from "./pictures";

const W = 1080, H = 1660, HEAD = 176, FOOT = 92, GAP = 5;
const good = "#3fd69b", ink = "#04281a", white = "#f3f6fb", soft = "#c9d1e0";

/** TMDB and Apple both let a page draw with their pictures; one that won't come leaves its name on plain color. */
const had = (src: string | null | undefined): Promise<HTMLImageElement | null> => new Promise((ok) => {
  if (!src) return ok(null);
  const i = new Image();
  i.crossOrigin = "anonymous";
  i.onload = () => ok(i);
  i.onerror = () => ok(null);
  i.src = src;
});
/** The page's own letters, asked of the page. (How narrow they are goes in as a word: a canvas takes no percentage.) */
const fontOf = (cls: string) => { const e = document.createElement("span"); e.className = cls; (document.querySelector("[data-at=send]") ?? document.body).appendChild(e); const s = getComputedStyle(e), wide = parseFloat(s.fontStretch) || 100, f = { family: s.fontFamily || "sans-serif", weight: s.fontWeight, style: s.fontStyle, width: wide < 69 ? "extra-condensed" : wide < 82 ? "condensed" : wide < 95 ? "semi-condensed" : "normal" }; e.remove(); return f; };

/** The words as they'd be said of it, for whoever can't see it. */
const lineOf = (b: Ballot, over: boolean): string => {
  const me = b.you, done = b.awards.filter((a) => a.won).length;
  if (!me || !done) return "My ballot";
  const m = madeOf(b, me);
  return b.page.longShots ? `${me.right} of ${done} right, ${points(me.points)}` : m.ours && over ? `${m.mine} of my own ${m.own} right` : `${me.right} of ${done} right`;
};

async function draw(b: Ballot): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!, title = fontOf("type-title"), cap = fontOf("type-caption"), plain = fontOf("type-row");
  // (A page only fetches the letters it shows, and a canvas won't wait for the ones it doesn't.)
  await Promise.all([title, cap, plain].map((f) => document.fonts?.load(`${f.style} ${f.weight} ${f.width} 40px ${f.family}`).catch(() => null)));
  const set = (f: typeof cap, px: number) => { g.font = `${f.style} ${f.weight} ${f.width} ${px}px ${f.family}`; };
  const line = (t: string, f: typeof cap, sizes: number[], x: number, y: number, w: number, color = white) => { const up = f === plain ? t : t.toUpperCase(); for (const s of sizes) { set(f, s); if (g.measureText(up).width <= w) break; } g.fillStyle = color; g.fillText(up, x, y, w); };
  /** On two lines where it won't go on one: broken at the space nearest the middle. */
  const two = (t: string, f: typeof cap, sizes: number[], x: number, at0: number | { top: number }, w: number, color = white) => {
    set(f, sizes[0]);
    const from = typeof at0 === "number" ? null : at0.top, foot = typeof at0 === "number" ? at0 : at0.top;
    const up = t.toUpperCase(), at = [...up.matchAll(/ /g)].map((m) => m.index!).sort((p, q) => Math.abs(p - up.length / 2) - Math.abs(q - up.length / 2))[0];
    if (g.measureText(up).width <= w || at === undefined) { line(t, f, sizes, x, foot, w, color); return sizes[0]; }
    const halves = [up.slice(0, at), up.slice(at + 1)], s = sizes.find((px) => { set(f, px); return halves.every((t) => g.measureText(t).width <= w); }) ?? sizes[sizes.length - 1];
    line(halves[0], f, [s], x, from ?? foot - s * 0.96, w, color);
    line(halves[1], f, [s], x, from === null ? foot : from + s * 0.96, w, color);
    return s * 1.96;
  };
  g.fillStyle = "#0b0e15";
  g.fillRect(0, 0, W, H);
  const { night } = b.page, over = b.page.ended;
  line(night.name, title, [104, 96, 88, 80, 72, 64, 56], 36, 100, W - 72);
  line(lineOf(b, over), plain, [34], 36, 146, W - 72, soft);

  const pics = picturesOn(b, b.whole), { film, faces, lines } = laidOut(b);
  const tall = H - HEAD - FOOT, parts = (film ? 1.3 : 0) + (faces.length ? 1.72 : 0) + lines.length, unit = (tall - GAP * (lines.length + 1)) / parts;
  const cells: { a: Award; x: number; y: number; w: number; h: number; size: "film" | "face" | "small" }[] = [];
  let y = HEAD;
  const row = (of: Award[], h: number, size: "film" | "face" | "small") => { const w = (W - GAP * (of.length - 1)) / of.length; of.forEach((a, i) => cells.push({ a, x: i * (w + GAP), y, w, h, size })); y += h + GAP; };
  if (film) row([film], unit * 1.3, "film");
  if (faces.length) row(faces, unit * 1.72, "face");
  for (const l of lines) row(l, unit, "small");
  const art = await Promise.all(cells.map(({ a }) => { const n = nomineeOf(a, b.whole[a.key]); return had(n && (pics.get(a.key) ?? (n.kind === "person" ? sized(n.picture, "w342") : n.picture) ?? sized(n.still, "w780"))); }));
  const marks = await Promise.all(cells.map(({ a, size }) => had(size === "film" ? sized(nomineeOf(a, b.whole[a.key])?.lettering, "w500") : null)));
  cells.forEach(({ a, x, y, w, h, size }, i) => {
    const n = nomineeOf(a, b.whole[a.key]), img = art[i], own = !!b.mine[a.key], me = b.you && hasIn(b, a, b.you), right = !!a.won && !!me && a.won.winners.includes(me.key), wrong = !!a.won && !right;
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = n ? PLAIN : "#161d2b"; g.fillRect(x, y, w, h);
    if (img) {
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k, down = n?.kind === "person" ? 0.24 : size === "film" ? 0.12 : 0.24;
      g.globalAlpha = wrong ? 0.35 : 1;
      g.drawImage(img, x + (w - iw) / 2, y + (h - ih) * down, iw, ih);
      g.globalAlpha = 1;
      if (!own || wrong) { g.globalCompositeOperation = "color"; g.fillStyle = wrong ? "#808080" : "#3a5788"; g.fillRect(x, y, w, h); g.globalCompositeOperation = "source-over"; }
      if (!own && !wrong) { g.fillStyle = "rgba(20,32,58,.42)"; g.fillRect(x, y, w, h); }
    }
    const shade = g.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0.36, "rgba(6,9,14,.04)"); shade.addColorStop(0.68, "rgba(6,9,14,.66)"); shade.addColorStop(1, "rgba(6,9,14,.96)");
    g.fillStyle = shade; g.fillRect(x, y, w, h);
    const pad = size === "small" ? 12 : 16;
    if (size === "film") {
      const m = marks[i];
      if (m) { const k = Math.min(480 / m.naturalWidth, 120 / m.naturalHeight); g.drawImage(m, x + 32, y + h - 32 - m.naturalHeight * k, m.naturalWidth * k, m.naturalHeight * k); } else if (n) two(n.name, title, [64], x + 32, y + h - 36, w * 0.6);
      set(cap, 34); g.textAlign = "right"; g.fillStyle = white; g.fillText(a.short.toUpperCase(), x + w - 32, y + h - 36, w * 0.34); g.textAlign = "left";
    } else {
      const used = two(a.short, cap, [32, 30, 28, 26, 23, 21], x + pad, y + h - pad, w - pad * 2, size === "face" || !own ? soft : white);
      if (!img && n && size === "small") two(n.name.length > 26 ? n.name.split(/: | \(/)[0] : n.name, cap, [32, 29, 26, 23, 20], x + pad, { top: y + 38 }, w - pad * 2 - (right ? 34 : 0), soft);
      if (size === "face" && n) two(n.name, cap, [56, 51, 46, 41, 36, 30], x + pad, y + h - pad - used - 8, w - pad * 2);
    }
    if (right) {
      g.fillStyle = good; g.fillRect(x, y, w, 9);
      const s = size === "small" ? 44 : 56, pay = a.won!.paid, label = b.page.longShots && !a.flat ? `+${pay}` : null;
      set(cap, s * 0.8);
      const tw = label ? g.measureText(label).width + 26 : s;
      const bx = !img && size !== "film" ? x + w - tw : x;
      g.fillStyle = good; g.fillRect(bx, y, tw, s);
      if (label) { g.fillStyle = ink; g.fillText(label, bx + 11, y + s * 0.8); } else { g.strokeStyle = ink; g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(bx + s * 0.24, y + s * 0.54); g.lineTo(bx + s * 0.43, y + s * 0.72); g.lineTo(bx + s * 0.76, y + s * 0.32); g.stroke(); }
    }
    g.restore();
  });
  line("Game Your Show", cap, [36], 36, H - 34, 500);
  if (!over) { set(plain, 32); g.textAlign = "right"; g.fillStyle = soft; g.fillText("gameyourshow.com", W - 36, H - 34); g.textAlign = "left"; }
  return new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("no picture"))), "image/png"));
}

export function SendIt() {
  const { b, up } = useApp(), over = b.page.ended;
  const [pic, setPic] = useState<{ file: File; url: string } | null>(null), [failed, setFailed] = useState(false);
  // (Made when it's opened, before there's a tap to share with: a phone only shares inside the tap itself.)
  const key = `${Object.entries(b.whole).join()} ${b.awards.map((a) => winnersOf(a).length).join("")}`;
  useEffect(() => {
    let on = true, url = "";
    void draw(b).then((x) => { if (!on) return; url = URL.createObjectURL(x); setPic({ file: new File([x], "my-ballot.png", { type: "image/png" }), url }); }, () => on && setFailed(true));
    return () => { on = false; if (url) setTimeout(() => URL.revokeObjectURL(url), 1_000); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for what's on it, not at every read
  }, [key]);
  const send = async () => {
    if (!pic) return;
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare?.({ files: [pic.file] })) return void (await nav.share({ files: [pic.file] }));
      const a = document.createElement("a");
      a.href = pic.url; a.download = pic.file.name; a.click();
      toast("Saved the picture");
    } catch (e) {
      if ((e as Error).name !== "AbortError") throw new Error("That didn\u2019t send. Try again.");
    }
  };
  return (
    <main data-at="send" className="bal-page mx-auto flex max-w-[480px] flex-col bg-[#05070b]">
      <Top back={over ? "Back" : "Your ballot"} onBack={() => up("your-ballot")} />
      <div className="grid min-h-0 flex-1 place-items-center px-7">
        {/* eslint-disable-next-line @next/next/no-img-element -- made on this phone */}
        {pic ? <img src={pic.url} alt={`${b.page.night.name}. ${lineOf(b, over)}.`} className="bal-in max-h-full max-w-full rounded-[4px] object-contain shadow-[0_24px_60px_rgba(0,0,0,.6)]" /> : failed ? <p className="type-body">The picture didn&rsquo;t come out. Try again in a moment.</p> : <span aria-busy className="aspect-[1080/1660] h-full max-w-full animate-pulse rounded-[4px] bg-card" />}
      </div>
      <div className="flex-none px-4 pb-[max(16px,env(safe-area-inset-bottom,0px))] pt-4">
        <p className="type-small mb-3 text-center text-[#c9d1e0]">A picture, for anybody you like.</p>
        <Btn wide tone="must" disabled={!pic} action={send}><Send className="size-[18px]" aria-hidden />Send</Btn>
      </div>
    </main>
  );
}
