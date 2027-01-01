// Football's own, beside what every sport's questions share (table.tsx, night-parts.tsx): a line to get to, on the field for everybody to see.

/** A line on the grass that's been asked about, while you've something on it: where they have to get. Over the field, which is drawn with the away side's end on the left. `yard`: from that end. `color`: whoever asked it, where that's
 *  somebody. */
export function LineAt({ yard, color = null }: { yard: number; color?: string | null }) {
  return (
    <span aria-hidden data-line-at={yard} className="pointer-events-none absolute inset-x-4 bottom-0 z-[2] block aspect-[358/96]">
      <i className="tb-line" style={{ left: `${(((33 + (292 * yard) / 100) / 358) * 100).toFixed(2)}%`, ...(color && { background: color }) }} />
    </span>
  );
}
