"use client";

// What a ballot's pages are made of: a face, somebody's or a film's picture, a film's own lettering, what a pick is worth, and its buttons.
import { useSyncExternalStore, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { Avatar } from "../../ui/bars";
import { FitLine as Fit } from "../../ui/fit-line";
import { titleOf, type Award, type Friend, type Nominee } from "./model";
import { sized, useMark, useTint } from "./pictures";

/* eslint-disable @next/next/no-img-element -- TMDB's and Apple's pictures, in the sizes they come in */

export function Face({ f, size = 26, className = "", style }: { f: Friend; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <span data-face-of={f.id} className={`flex flex-none rounded-[3px] ${className}`} style={{ boxShadow: f.you ? "0 0 0 2px var(--foreground)" : "0 0 0 2px var(--background)", ...style }}>
      <Avatar id={f.userId ?? f.id} name={f.name} size={size} bot={f.bot} />
    </span>
  );
}
export function Faces({ who, size = 24, max = 4, lap = 7, className = "" }: { who: Friend[]; size?: number; max?: number; lap?: number; className?: string }) {
  const shown = who.length > max ? who.slice(0, max - 1) : who;
  return (
    <span className={`flex items-center ${className}`}>
      {shown.map((f, i) => <Face key={f.id} f={f} size={size} style={{ marginLeft: i ? -lap : 0, zIndex: shown.length - i }} />)}
      {who.length > shown.length && <span className="type-num grid flex-none place-items-center rounded-[3px] bg-[#2a3346] px-[5px]" style={{ height: size, minWidth: size, marginLeft: -lap, fontSize: size * 0.52, boxShadow: "0 0 0 2px var(--background)" }}>+{who.length - shown.length}</span>}
    </span>
  );
}

/** A film's own lettering, in white where it was made for a white poster, or its name in ours where it has none. */
export function Lettering({ n, w, h, left, short }: { n: Nominee; w: number; h: number; left?: boolean; /** a small place: what comes after the colon in a long title is left off */ short?: boolean }) {
  const { src, dark } = useMark(n);
  const all = titleOf(n), title = short && all.length > 30 ? all.split(": ")[0] : all;
  if (src) return <img src={src} alt={title} draggable={false} className={`object-contain ${left ? "object-left" : "mx-auto"}`} style={{ maxWidth: w, maxHeight: h, filter: `${dark ? "brightness(0) invert(1) " : ""}drop-shadow(0 2px 10px rgba(0,0,0,.55))` }} />;
  const size = Math.min(h * 0.62, 46);
  return <span className={`type-caption block [text-shadow:0_2px_12px_rgba(0,0,0,.6)] ${left ? "text-left" : "text-center"}`} style={{ width: w, maxWidth: "100%" }}><FitLine two="first" least={13} leading={0.95} lines={h < 60 ? 2 : 3} sizes={[size, size * 0.86, size * 0.74, size * 0.62, size * 0.5].map(Math.round)}>{title}</FitLine></span>;
}

/** In a small place, what comes after the colon in a long title, or in brackets, is left off. */
export const brief = (t: string) => (t.length > 30 ? t.split(/: | \(/)[0] : t);
/** A small picture of whoever or whatever it is, filling its box: a face, a still, a cover; none at all: its name, set large on its own colour. */
export function Thumb({ n, still, named, foot = 4, eyes = 12, size = "w342", className = "", style }: { n: Nominee; still?: boolean; named?: boolean; /** how much of its foot has something else written on it (px): its name stays above that */ foot?: number; /** how far down a face the box looks, in hundredths: further where a name covers the foot of it */ eyes?: number; size?: "w185" | "w342"; className?: string; style?: CSSProperties }) {
  const tint = useTint(n);
  const src = n.kind === "person" ? sized(n.picture, size) : n.kind === "cover" || (n.kind === "song" && n.picture && !still) ? n.picture : still ? sized(n.still, "w780") : (sized(n.poster ?? n.picture, size) ?? sized(n.still, "w300"));
  const back = n.kind === "person" && !src ? sized(n.still, "w300") : null;
  return (
    <span className={`${className.includes("absolute") ? "" : "relative"} block overflow-hidden ${className}`} style={{ background: `linear-gradient(160deg, ${tint}, #10151f)`, ...style }}>
      {src ? <img src={src} alt="" draggable={false} className="absolute inset-0 size-full object-cover" style={{ objectPosition: n.kind === "person" ? `50% ${eyes}%` : "50% 30%" }} /> : back ? <img src={back} alt="" draggable={false} className="absolute inset-0 size-full object-cover opacity-60" /> : null}
      {!src && named !== false && <span className="type-title absolute inset-x-1.5 top-2" style={{ bottom: foot }}><FitLine two="first" tall least={7} leading={0.9} sizes={[26, 22, 19, 16, 14, 13, 12, 11]}>{brief(n.name)}</FitLine></span>}
    </span>
  );
}

/** What a pick is worth, large: the braver it is, the larger. The one most likely says so as well. Only where long shots pay more: nothing else ever says who's likely. */
export function Worth({ n, big, small, className = "", style }: { n: Nominee; big?: boolean; small?: boolean; className?: string; style?: CSSProperties }) {
  const v = n.worth, fav = n.favorite;
  const px = big ? "clamp(60px, 12.4dvh, 84px)" : small ? (fav ? 18 : 15 + v * 1.3) : fav ? 21 : 19 + v * 1.9;
  return (
    <span className={`flex [text-shadow:0_1px_2px_rgba(0,0,0,.55),0_2px_14px_rgba(0,0,0,.5)] ${small ? "items-center gap-2" : "flex-col items-start"} ${className}`} style={style}>
      {fav && <span className={`type-caption bg-foreground pr-[11px] text-background [clip-path:polygon(0_0,100%_0,calc(100%_-_5px)_100%,0_100%)] [text-shadow:none] ${big ? "mb-1.5 py-[5px] pl-2 text-row" : `py-[3px] pl-1.5 text-badge ${small ? "" : "mb-1"}`}`}>Favorite</span>}
      <span className="flex items-baseline gap-1">
        <b data-pays={v} className="type-score" style={{ fontSize: px, lineHeight: 0.82 }}>{v}</b>
        <span className="type-caption" style={{ fontSize: big ? 18 : 12 }}>{v === 1 ? "point" : "points"}</span>
      </span>
    </span>
  );
}

export function Press({ tone = "glass", className = "", children, ...rest }: { tone?: "go" | "glass" | "plain" } & ComponentProps<"button">) {
  const look = { go: "bg-chyron text-chyron-foreground", glass: "bg-foreground/[.14]", plain: "" }[tone];
  return <button type="button" {...rest} className={`nd-press type-button inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[3px] px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${look} ${className}`}>{children}</button>;
}
/** The yellow, with what comes of it under it. */
export const Going = ({ children, line, className = "", onClick }: { children: ReactNode; line?: ReactNode; className?: string; onClick: () => void }) => (
  <Press tone="go" onClick={onClick} className={`min-w-0 flex-col !gap-0 !py-1.5 ${className}`}>
    <span className="type-head leading-[1.15]">{children}</span>
    {line && <span className="type-small max-w-full truncate font-semibold leading-[1.2] opacity-80">{line}</span>}
  </Press>
);
export function Close({ onClick, label = "Close", className = "" }: { onClick: () => void; label?: string; className?: string }) {
  return <button type="button" aria-label={label} onClick={onClick} className={`nd-press grid size-11 flex-none place-items-center rounded-[3px] ${className}`}><X className="size-6" aria-hidden /></button>;
}
/** The top of a page that scrolls: back to where it's in, said by name. */
export const Top = ({ back, onBack, children }: { back: string; onBack: () => void; children?: ReactNode }) => (
  <div className="relative z-20 flex h-[58px] flex-none items-center justify-between gap-2 px-3">
    <button type="button" onClick={onBack} className="nd-press type-button flex h-11 items-center gap-1 rounded-[3px] bg-[rgba(12,16,24,.5)] pl-2 pr-3.5"><ChevronLeft className="size-5" aria-hidden />{back}</button>
    {children}
  </div>
);
/** An award as a small picture: who it is, and what for; right, or not. */
/** Nobody has a picture that stands for it: its name does. */
export const unpictured = (n: Nominee) => !(n.picture ?? (n.kind === "person" ? null : n.poster ?? n.still));
export function Small({ a, n, onClick, i = 0, lit, who, covered, className = "" }: { a: Award; n?: Nominee; onClick: () => void; i?: number; lit?: "right" | "wrong" | null; who?: Friend[]; /** something's said over it, so a name isn't */ covered?: boolean; className?: string }) {
  return (
    <button type="button" data-small={a.key} onClick={onClick} aria-label={`${a.called}: ${n ? n.name : "not picked"}`} className={`bal-tile relative block overflow-hidden bg-card text-left ${className}`} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
      {n && <Thumb n={n} named={!covered} foot={who?.length ? 74 : 40} eyes={24} className={`absolute inset-0 ${lit === "wrong" ? "opacity-35 grayscale" : ""}`} />}
      <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.1)_30%,rgba(6,9,14,.6)_62%,rgba(6,9,14,.95))]" />
      {lit === "right" && <i aria-hidden className="absolute inset-x-0 top-0 h-[4px] bg-good" />}
      {!!who?.length && <span className={`absolute left-1.5 ${n && unpictured(n) ? "bottom-[42px]" : "top-2"}`}><Faces who={who} size={28} max={3} /></span>}
      <span className="absolute inset-x-2 bottom-2 block text-[#dfe5f0]"><FitLine two="first" least={10} leading={1.05} className="font-semibold" sizes={[13, 12, 11]}>{a.short}</FitLine></span>
    </button>
  );
}

// (The width's kept, never asked for while something's being drawn: asking makes the browser lay the page out there and then.)
let wide = typeof window === "undefined" ? 0 : window.innerWidth;
const turned = (on: () => void) => { const f = () => { wide = window.innerWidth; on(); }; window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); };
/** The app's own, measured again when the phone's turned. */
export function FitLine(p: ComponentProps<typeof Fit>) {
  return <Fit key={useSyncExternalStore(turned, () => wide, () => 0)} {...p} />;
}
