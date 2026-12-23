"use client";

// A picture further down the page: asked for once the question's up and can be answered, so on a slow line it never holds that up.
import { createContext, useContext, type CSSProperties } from "react";
import { BASE } from "../play/base";

export const Ready = createContext(false);

export function Pic({ src, className = "", style }: { /** Under the page's own folder: "s49/nate-moore.jpg". */ src: string; className?: string; style?: CSSProperties }) {
  const ready = useContext(Ready);
  // eslint-disable-next-line @next/next/no-img-element -- a file of the page's own
  return ready ? <img loading="lazy" src={`${BASE}a/${src}`} alt="" className={className} style={style} /> : <span aria-hidden className={`block ${className}`} style={style} />;
}
