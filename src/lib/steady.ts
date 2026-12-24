/**
 * A clock that only goes on: not moved with the phone's own, nor stopped with the page while the phone's asleep (some stop it: the wall clock's
 * word is taken for that stretch, and no other). The party's rooms have the same one (src/play/room/link.ts).
 */
export const steady = (() => {
  let slept = 0;
  let hid: { wall: number; run: number } | null = null;
  const run = () => performance.now();
  const from = Date.now() - run();
  if (typeof document !== "undefined")
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState !== "visible") hid ??= { wall: Date.now(), run: run() };
        else if (hid) {
          const lost = Date.now() - hid.wall - (run() - hid.run);
          if (lost > 1_500) slept += lost;
          hid = null;
        }
      },
      true
    );
  return () => from + run() + slept;
})();
