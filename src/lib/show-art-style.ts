import type { CSSProperties } from "react";

// How a show's art looks behind Overview's header (shows.art_style, migration 0056). Every key is
// optional: one left out takes the default look, which is what every show had before this existed --
// greyscale at the theme's strength, centred a little above the middle.
export type ArtStyle = {
  /** Share of the art's color kept, 0 (greyscale) to 1. */
  color?: number;
  /** Multiplier on the theme's own strength (--art-opacity). */
  strength?: number;
  /** Scale-up before cropping to the header. */
  zoom?: number;
  /** The point the crop centres on, in % of the image. */
  x?: number;
  y?: number;
};

export const ART_STYLE_DEFAULTS: Required<ArtStyle> = { color: 0, strength: 1, zoom: 1, x: 50, y: 40 };

export function resolveArtStyle(style: ArtStyle | null | undefined): Required<ArtStyle> {
  return { ...ART_STYLE_DEFAULTS, ...(style ?? {}) };
}

// The CSS custom properties .show-art reads (globals.css).
export function artStyleVars(style: ArtStyle | null | undefined): CSSProperties {
  const s = resolveArtStyle(style);
  return {
    "--art-grey": String(1 - s.color),
    "--art-strength": String(s.strength),
    "--art-zoom": String(s.zoom),
    "--art-pos": `${s.x}% ${s.y}%`,
  } as CSSProperties;
}
