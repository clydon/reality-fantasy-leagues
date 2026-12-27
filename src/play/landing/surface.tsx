"use client";

// Where each sport's played, from above: lines alone, on the sport's own colour. It's how one's told from another here with no league's logo and no team's: a field's yards, a
// key and its arc, a diamond, a rink's circles. All of them drawn the one way, on the house's slant.
import type { ReactNode } from "react";
import { side } from "../../front2/kit/marks.js";
import type { Surface as Kind } from "./acts";

const n = (k: number, f: (i: number) => ReactNode) => Array.from({ length: k }, (_, i) => f(i));
const LINES: Record<Kind, ReactNode> = {
  football: (
    <>
      <path d="M-40 18H460M-40 242H460" />
      {n(11, (i) => <path key={i} d={`M${i * 48 - 30} 18V242`} strokeWidth={i % 2 ? 2 : 3.5} />)}
      {n(52, (i) => <path key={`h${i}`} d={`M${i * 9.6 - 30} 96v9M${i * 9.6 - 30} 155v9`} strokeWidth="1.6" />)}
    </>
  ),
  basketball: (
    <>
      <path d="M-40 14H460M-40 246H460M130 14V246" />
      <circle cx="130" cy="130" r="42" />
      <path d="M460 30H390A130 100 0 0 0 390 230H460M460 86H346V174H460" />
      <path d="M346 90A40 40 0 0 0 346 170" />
      <circle cx="424" cy="130" r="9" />
    </>
  ),
  baseball: (
    <>
      <path d="M200 268 -40 28M200 268 440 28" />
      <path d="M200 268 116 184 200 100 284 184Z" />
      <path d="M62 130A190 190 0 0 1 338 130" />
      <path d="M-20 62A300 300 0 0 1 420 62" strokeWidth="2" />
      <circle cx="200" cy="186" r="13" />
      {[[116, 184], [200, 100], [284, 184]].map(([x, y]) => <path key={x} d={`M${x} ${y - 9}l9 9-9 9-9-9Z`} fill="#fff" />)}
    </>
  ),
  hockey: (
    <>
      <path d="M200 -10V270" strokeWidth="6" strokeDasharray="16 10" />
      <path d="M96 -10V270M304 -10V270" strokeWidth="7" />
      <circle cx="200" cy="130" r="46" />
      {[[20, 56], [20, 204], [380, 56], [380, 204]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="38" /><circle cx={x} cy={y} r="5" fill="#fff" /></g>)}
    </>
  ),
  soccer: (
    <>
      <path d="M-40 14H460M-40 246H460M150 14V246" />
      <circle cx="150" cy="130" r="52" />
      <circle cx="150" cy="130" r="4" fill="#fff" />
      <path d="M460 46H342V214H460M460 88H392V172H460M342 100A40 40 0 0 0 342 160" />
    </>
  ),
  golf: (
    <>
      {[0, 26, 54, 84, 118].map((k) => <path key={k} d={`M${212 - k * 1.5} 132C${206 - k * 1.5} ${86 - k} ${262 - k * 0.2} ${74 - k * 0.8} ${306 + k * 0.7} ${98 - k * 0.7}S${344 + k * 1.3} ${166 + k * 0.7} ${292 + k * 0.4} ${176 + k * 0.9} ${218 - k * 1.2} ${180 + k * 0.7} ${212 - k * 1.5} 132Z`} strokeWidth={k ? 2 : 3.5} />)}
      <path d="M284 140V52L324 66 284 80" fill="#fff" strokeWidth="3" />
    </>
  ),
  racing: (
    <>
      <path d="M-40 214C90 214 120 206 170 150S280 40 460 52" strokeWidth="5" />
      <path d="M-40 286C140 286 180 262 226 208S320 122 460 128" strokeWidth="5" />
      <path d="M-40 200C84 200 112 192 160 138S276 26 460 38" strokeWidth="11" strokeDasharray="15 15" />
    </>
  ),
  mma: (
    <>
      {[0, 14, 78].map((k) => <path key={k} d={`M${146 + k * 0.42} ${-6 + k}H${254 - k * 0.42}L${336 - k} ${76 + k * 0.42}V${184 - k * 0.42}L${254 - k * 0.42} ${266 - k}H${146 + k * 0.42}L${64 + k} ${184 - k * 0.42}V${76 + k * 0.42}Z`} strokeWidth={k === 14 ? 2 : 4.5} />)}
      <path d="M176 112V148M224 112V148" strokeWidth="5" />
    </>
  ),
  tennis: (
    <>
      <path d="M-40 26H380V234H-40M-40 56H380M-40 204H380M262 56V204M96 130H262" />
      <path d="M96 -10V270" strokeWidth="6" strokeDasharray="4 5" />
      <path d="M368 130H380" />
    </>
  ),
};
export function SurfaceLines({ of, strength = 0.26, className = "" }: { of: Kind; strength?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={`absolute inset-0 size-full ${className}`} fill="none" stroke="#fff" strokeWidth="3" style={{ opacity: strength }}>
      <g transform="skewX(-9) translate(20 0)">{LINES[of]}</g>
    </svg>
  );
}
/** A side by its city's letters, as the front page draws it. */
export const City = ({ league, city, width }: { league: string; city: string; width: number }) => (
  <span aria-hidden className="block flex-none [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" style={{ width }} dangerouslySetInnerHTML={{ __html: (side as (l: string, k: string) => string)(league, city) }} />
);
