import type { ReactNode } from "react";

// The broadcast caption: a tag on the forward slant, then a plate with the message and one line of detail (DESIGN.md, "Plates and tags").
// For single moments, never for every row of a list.

export type CaptionTone = "chyron" | "live" | "good" | "quiet";

const TONES: Record<CaptionTone, string> = {
  chyron: "bg-chyron text-chyron-foreground",
  live: "bg-live text-live-foreground",
  good: "bg-good text-good-foreground",
  quiet: "bg-quiet-tag text-quiet-tag-foreground",
};

export function CaptionPlate({
  tag,
  tone = "chyron",
  title,
  subtitle,
  size = "md",
  wrap = false,
}: {
  /** Short label in the angled tag ("New", "Ep 3", "Out"). Keep it to a word or two. */
  tag: ReactNode;
  tone?: CaptionTone;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: "md" | "sm";
  /** The message gets the width: the title to two lines and the subtitle wrapped, never cut mid-message. */
  wrap?: boolean;
}) {
  const sm = size === "sm";
  /* The title's 19px beside the small tag is this plate's alone: no step is 19px. */
  const titleSize = sm ? "text-[19px]" : "text-num"; // eslint-disable-line design-system/no-hand-typed-size -- as above
  // The plate colour under the whole strip: the tag's edge antialiases against the same colour all the way along, so a strip at a half-pixel
  // position has no step where the plate starts.
  return (
    <div className={`isolate flex w-full items-stretch overflow-hidden rounded-[3px] bg-plate text-left shadow-plate ${sm ? "min-h-[52px]" : "min-h-[60px]"}`}>
      <span className={`type-caption tag-cut flex shrink-0 items-center pl-3 pr-5 tracking-[0.04em] ${sm ? "text-detail" : "text-row"} ${TONES[tone]}`}>{tag}</span>
      <span className="tag-tuck flex min-w-0 flex-1 flex-col justify-center gap-0.5 bg-plate px-3 py-2 text-plate-foreground">
        <span className={`type-caption ${wrap ? "line-clamp-2 leading-[1.05] [overflow-wrap:anywhere] [text-wrap:pretty]" : "truncate"} ${titleSize}`}>{title}</span>
        {subtitle && <span className={`text-detail text-plate-muted ${wrap ? "leading-[1.3] [text-wrap:pretty]" : "truncate"}`}>{subtitle}</span>}
      </span>
    </div>
  );
}
