"use client";

// The lab's stand-in for the app's faces (src/new/ui/bars.tsx; swap.json): everybody in it is made up, so a face is the lab's own (night.ts CAST), drawn by the one thing that draws them all.
import { useContext } from "react";
import { FacesContext, Pet } from "../../../play/pet";

export const Avatar = ({ id, size = 34 }: { id: string; name: string; size?: number; colour?: string; bot?: boolean }) => <Pet id={id} size={size} />;
export const usePersonColour = (id: string): string => useContext(FacesContext).get(id)?.colour ?? "#5089c9";
// The rest of that file's, which nothing here draws.
const none = () => null;
export { none as Faces, none as PageHeader, none as TopBar, none as Wordmark, none as YouDoor };
export const useNow = () => 0;
