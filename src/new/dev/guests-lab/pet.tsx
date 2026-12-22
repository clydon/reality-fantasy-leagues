import { faceUri } from "../../ui/face-art";
import { lookOf } from "./night";

const PHOTO: Record<string, string> = { "g:lena": "/test-art/guests/priya.jpg" };

/** Someone in the room: their animal on their colour (ui/bars.tsx Avatar's square, drawn here so a hundred people have a hundred). */
export function Pet({ id, size = 34, photo = false }: { id: string; name?: string; size?: number; /** Among friends, someone's own picture; strangers only ever see an animal. */ photo?: boolean }) {
  const l = lookOf(id);
  return (
    <span className="relative block flex-none overflow-hidden rounded-[3px]" style={{ width: size, height: size, background: l.colour }} data-pet={l.animal} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing the app ships, or the lab's stand-in photo */}
      <img src={(photo && PHOTO[id]) || faceUri(l.animal)} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
    </span>
  );
}
