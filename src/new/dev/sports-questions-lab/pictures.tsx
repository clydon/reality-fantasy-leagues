"use client";

// This lab's stand-in for a couch's own team pictures (src/new/ui/team-pictures.tsx; swap.json), as football's lab has it (questions-lab/pictures.tsx), for whichever sport's on: the logo on the side's
// own color. The logos aren't ours and aren't in the repo: sports-questions-shots.js hands them over on `window.__LOGOS`, by league and team, and without them a team is its letters.
import type { ComponentProps } from "react";
import { apart, ground } from "@/lib/team-look/colours";
import { GAMES } from "./games";

export interface Art { main: string; alt: string; onMain: string; onAlt: string }
const SHAPE = "M0 0H256V174L195 256H0Z";
export function useTeamPicture(key: string | null | undefined): string | null {
  const [, league, id] = key?.split(":") ?? [];
  const art = typeof window === "undefined" ? null : (window as unknown as { __LOGOS?: Record<string, Art> }).__LOGOS?.[`${league}:${id}`];
  const side = Object.values(GAMES).find((g) => g.league === league)?.sides.find((s) => s.id === id);
  if (!art || !side) return null;
  const on = ground(side);
  const logo = apart(on, `#${art.main}`) <= apart(on, `#${art.alt}`) ? art.onMain : art.onAlt;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path d="${SHAPE}" fill="${on}"/><image href="${logo}" x="20" y="20" width="216" height="216"/></svg>`)}`;
}
/** (The square's already in tonight's color.) */
export const useTeamLogo = (): string | null => null;
export const useTeamPictures = (): Record<string, string> => ({});
export const isTeamBadge = (src: string | null | undefined): boolean => (void src, false);
// eslint-disable-next-line @next/next/no-img-element -- never drawn here
export const TeamPicture = ({ src, alt = "", ...props }: { src: string } & Omit<ComponentProps<"img">, "src">) => <img src={src} alt={alt} {...props} />;
