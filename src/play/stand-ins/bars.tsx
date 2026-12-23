// The app's Avatar (src/new/ui/bars.tsx) on this page, where a face is an animal kept on the phone and nobody has an account:
// scripts/play/build.js puts this in its place, so the calls' own parts (sports/midgame/parts.tsx) draw as they are.
import { Pet } from "../pet";

export { Wordmark } from "../../new/ui/bars";
export function Avatar({ id, size = 34 }: { id: string; name: string; size?: number; colour?: string; bot?: boolean }) {
  return <Pet id={id} size={size} />;
}
