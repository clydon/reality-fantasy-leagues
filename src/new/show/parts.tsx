"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { SectionHead } from "../ui/parts";
import { isTeamBadge, TeamPicture } from "../ui/team-pictures";

// Small pieces the show space's tabs share (the mock's .blk, the cast's faces, an icon box).

/** A section of a tab: a heading with an aside, then its content (the mock's .blk). */
export function Block({ title, aside, id, className = "", children }: { title?: ReactNode; aside?: ReactNode; id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={`mt-[26px] px-4 ${className}`}>
      {title && <SectionHead title={title} aside={aside} flush />}
      {children}
    </section>
  );
}

/** A move's way in on a Games tab card: due, the ink on the raised fill (the strip above has the tab's one yellow: BACKLOG 623's four
 *  yellow dots); set or optional, the words alone. */
export const moveButton = (due: boolean) => `nd-press relative inline-flex min-h-11 flex-none items-center justify-center whitespace-nowrap rounded-[3px] text-row font-bold ${due ? "bg-secondary px-4 outline-1 -outline-offset-1 outline-edge" : "-mr-2 px-2 text-muted-foreground"}`;

/** A cast member's photo, cropped to the face; greyed once they're out. No photo: their initial on a tile. */
export function Face({ src, name, out, className = "", ...props }: { src: string | null; name?: string; out?: boolean } & Omit<ComponentProps<"img">, "src">) {
  // A photo that doesn't load (a provider with no headshot for someone: lane 6 part 24's tennis draw) is their initial, never a
  // broken image, the same size (a size given as a style too: an answer's face with no photo was a bare letter under its tick).
  const [broken, setBroken] = useState<string | null>(null);
  if (!src || broken === src) {
    return (
      <span aria-hidden className={`type-caption grid place-items-center bg-secondary text-muted-foreground ${out ? "opacity-70" : ""} ${className}`} style={props.style}>
        {(name ?? "?").slice(0, 1)}
      </span>
    );
  }
  const cls = `object-cover object-[center_20%] ${out ? "grayscale" : ""} ${className}`;
  // Our badge for a team: your couch's picture for it when there is one (team-pictures.tsx).
  if (isTeamBadge(src)) return <TeamPicture src={src} {...props} className={cls} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- cast photos come from anywhere a show's cast was imported from
    <img src={src} alt="" {...props} onError={() => setBroken(src)} className={cls} />
  );
}

/** A row's icon in its square (the mock's .ic). */
export function IconBox({ icon: Icon, className = "bg-secondary" }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={`grid size-10 flex-none place-items-center rounded-[3px] ${className}`}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}
