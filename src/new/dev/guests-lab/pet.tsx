import { faceUri } from "../../ui/face-art";
import { lookOf } from "./night";

/** Someone in the room: their animal on their colour (ui/bars.tsx Avatar's square, drawn here so a hundred people have a hundred). */
export function Pet({ id, size = 34 }: { id: string; name?: string; size?: number }) {
  const l = lookOf(id);
  return (
    <span className="relative block flex-none overflow-hidden rounded-[3px]" style={{ width: size, height: size, background: l.colour }} data-pet={l.animal} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships */}
      <img src={faceUri(l.animal)} alt="" draggable={false} className="absolute inset-0 size-full" />
    </span>
  );
}
