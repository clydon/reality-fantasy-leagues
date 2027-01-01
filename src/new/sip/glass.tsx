/** A glass: one sip out of it, or the lot. */
export const GLASS = { full: "M4.9 9h14.2l-1.5 15.2H6.4z", side: "M3.4 2h17.2l-2.3 24H5.7z", line: 2.2, w: 24, h: 28 } as const;
export function Glass({ empty = false, size = 34 }: { empty?: boolean; size?: number }) {
  return (
    <svg viewBox={`0 0 ${GLASS.w} ${GLASS.h}`} width={(size * GLASS.w) / GLASS.h} height={size} fill="none" aria-hidden className="flex-none">
      {!empty && <path d={GLASS.full} fill="currentColor" opacity=".95" />}
      <path d={GLASS.side} stroke="currentColor" strokeWidth={GLASS.line} strokeLinejoin="round" />
    </svg>
  );
}
