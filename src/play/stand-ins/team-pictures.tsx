// A couch's own pictures for its teams (src/new/ui/team-pictures.tsx): there's no couch here, so our mark is drawn. In its place on this page
// (scripts/play/build.js).
import type { ComponentProps } from "react";

export const useTeamPicture = (key: string | null | undefined): string | null => (void key, null);
export const useTeamPictures = (): Record<string, string> => ({});
export const isTeamBadge = (src: string | null | undefined): boolean => (void src, false);
// eslint-disable-next-line @next/next/no-img-element -- never drawn here: nothing is a team's badge
export const TeamPicture = ({ src, alt = "", ...props }: { src: string } & Omit<ComponentProps<"img">, "src">) => <img src={src} alt={alt} {...props} />;
