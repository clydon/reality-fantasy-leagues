// Lives as hearts (lane 4, l4-shape.md A8): filled in the ink for each left, outlined in Control Edge for each lost. One part for every
// size: the plate and ladder (16 to 20 px), Tonight's card, and the watch along's chip (10 px, A13).
import { Heart } from "lucide-react";

export function Hearts({ left, of, size = 20 }: { left: number; of: number; size?: number }) {
  return (
    <span className={`flex flex-none items-center ${size <= 12 ? "gap-0.5" : "gap-1"}`} aria-label={`${left} of ${of} lives left`} data-hearts>
      {Array.from({ length: of }, (_, i) => (
        <Heart key={i} style={{ width: size, height: size }} className={i < left ? "fill-foreground text-foreground" : "text-edge"} aria-hidden />
      ))}
    </span>
  );
}
