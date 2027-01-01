import { useMemo } from "react";
import { qrOf } from "@/lib/qr";

/** A link for a camera to read (lib/qr.ts), dark on light whatever's round it, since a camera may not read one the other way about; nothing where it's too long for one. */
export function Qr({ link, label, className = "" }: { link: string; label: string; className?: string }) {
  const rows = useMemo(() => qrOf(link), [link]);
  if (!rows) return null;
  const n = rows.length + 8;
  return (
    <svg data-qr={link} role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" className={`rounded-[4px] bg-[#e9e6df] text-[#0b0a10] ${className}`}>
      <path fill="currentColor" d={rows.flatMap((row, r) => row.flatMap((on, c) => (on ? [`M${c + 4} ${r + 4}h1v1h-1z`] : []))).join("")} />
    </svg>
  );
}
