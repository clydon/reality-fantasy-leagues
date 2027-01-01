"use client";

// The lab's stand-in for a couch's own team pictures (src/new/ui/team-pictures.tsx; swap.json): finished squares, as a couch's are, the logo on the team's first colour. The logos aren't ours and
// aren't in the repo: whoever builds the page hands them over on `window.__LOGOS` (field-lab-shots.js), and without them a team is its letters, as it is for anybody with no picture.
import type { ComponentProps } from "react";

export interface Art { main: string; alt: string; onMain: string; onAlt: string }
export const artOf = (id: string): Art | null => (typeof window === "undefined" ? null : ((window as unknown as { __LOGOS?: Record<string, Art> }).__LOGOS?.[id] ?? null));

const SHAPE = "M0 0H256V174L195 256H0Z";
export function useTeamPicture(key: string | null | undefined): string | null {
  const art = key ? artOf(key.split(":").at(-1)!) : null;
  if (!art) return null;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path d="${SHAPE}" fill="#${art.main}"/><image href="${art.onMain}" x="20" y="20" width="216" height="216"/></svg>`)}`;
}
export const useTeamPictures = (): Record<string, string> => ({});
export const isTeamBadge = (src: string | null | undefined): boolean => (void src, false);
// eslint-disable-next-line @next/next/no-img-element -- never drawn here
export const TeamPicture = ({ src, alt = "", ...props }: { src: string } & Omit<ComponentProps<"img">, "src">) => <img src={src} alt={alt} {...props} />;
