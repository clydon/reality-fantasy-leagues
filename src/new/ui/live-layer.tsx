/** The live view's frame, a show's (src/new/show/watch-along.tsx) and a sport's (src/new/sports/live-view.tsx): over everything,
 *  like a player's screen: you're watching TV. */
export function Layer({ children, className = "", label = "Watch along" }: { children: React.ReactNode; className?: string; label?: string }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} data-watch-along className={`dark nd-fixed-x nd-wa-in fixed inset-y-0 z-[72] flex flex-col overflow-hidden bg-[#0b0a10] text-foreground ${className}`}>
      {children}
    </div>
  );
}
