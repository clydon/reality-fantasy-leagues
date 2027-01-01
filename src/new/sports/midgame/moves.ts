// The table's chips on the move (table.tsx): thrown, across, swept off, home. Each is worked out once, from where things stand on the page, and handed to the browser whole (element.animate,
// transforms and opacity): nothing here runs a frame at a time, and nothing waits on it. With less motion asked for there's none of it, and everything's where it ends up.

export type Was = Map<string, { x: number; y: number; to: string; bet: string }>;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FALL = "cubic-bezier(.5,0,.9,.6)";
const RISE = "cubic-bezier(.15,.6,.4,1)";

/** Where something's put on the page, whatever's moving it: its middle, from the table's corner. */
function put(el: HTMLElement, root: HTMLElement): { x: number; y: number } {
  let [x, y] = [el.offsetWidth / 2, el.offsetHeight / 2];
  for (let e: HTMLElement | null = el; e && e !== root; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y };
}

/** Up out of where it was and down on its place, over once on the way: its back shows the number, and what lands is a face. */
function toss(el: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }, wait: number) {
  const [dx, dy] = [from.x - to.x, from.y - to.y];
  const duration = 400;
  const up = Math.min(0, dy) - 44;
  const o = { duration, delay: wait, fill: "backwards" as const };
  el.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { ...o, easing: "cubic-bezier(.3,.4,.6,1)" });
  el.querySelector<HTMLElement>("[data-chip-up]")?.animate(
    [
      { transform: `translateY(${dy}px)`, easing: RISE },
      { transform: `translateY(${up}px)`, offset: 0.36, easing: FALL },
      { transform: "none", offset: 0.86, easing: RISE },
      { transform: "translateY(-5px)", offset: 0.93, easing: FALL },
      { transform: "none" },
    ],
    { ...o, duration: duration * 1.16 }
  );
  el.querySelector<HTMLElement>("[data-chip-turn]")?.animate([{ transform: "perspective(400px) rotateX(0deg)" }, { transform: "perspective(400px) rotateX(360deg)" }], o);
  // Its other side's up till it's edge on for the second time.
  el.querySelector<HTMLElement>("[data-chip-back]")?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0, offset: 0.7501 }, { opacity: 0 }], o);
}

/** After each change to who's on it: whoever's new comes from the tray, whoever's changed goes across, whoever's been made room for shifts along. `was`: how it was; null, it's only just up, and
 *  what's on it was there already. */
export function tossed(root: HTMLElement, was: Was | null, live: boolean): Was {
  const now: Was = new Map();
  const moves: (() => void)[] = [];
  let n = 0;
  for (const el of root.querySelectorAll<HTMLElement>("[data-chip-of]")) {
    const who = el.dataset.chipOf!;
    const at = { ...put(el, root), to: el.dataset.to!, bet: el.dataset.bet! };
    now.set(who, at);
    const had = was?.get(who);
    if (!was) continue;
    if (had && had.to === at.to && (had.bet === at.bet || !live)) {
      if (Math.abs(had.x - at.x) + Math.abs(had.y - at.y) > 2) moves.push(() => el.animate([{ transform: `translate(${had.x - at.x}px, ${had.y - at.y}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.8,.3,1)" }));
      continue;
    }
    const mine = el.dataset.chipMine != null;
    const home = root.querySelector<HTMLElement>(mine ? `[data-chip-home="${el.dataset.chipOn ?? "face"}"]` : "[data-chip-from]");
    // Another chip's from the tray, whoever's; to another side, the same one across.
    const from = had && had.to !== at.to ? had : home ? put(home, root) : { x: root.offsetWidth - 60, y: root.offsetHeight };
    const wait = mine ? 0 : n++ * 90;
    moves.push(() => toss(el, from, at, wait));
  }
  if (!still()) for (const m of moves) m();
  return now;
}

/** The slant between the two goes over the side that wasn't, and whatever's on that side goes with it. Between four, each goes off its own edge. Given back: what takes it all away again. */
export function sweep(root: HTMLElement, right: string, at: number): () => void {
  const sides = [...root.querySelectorAll<HTMLElement>("[data-table-side]")];
  const all: Animation[] = [];
  const less = still();
  const rake = root.querySelector<HTMLElement>("[data-rake]");
  const width = root.offsetWidth;
  const mid = width / 2;
  const dir = sides[0]?.dataset.tableSide === right ? 1 : -1;
  /** Pixels a millisecond. */
  const speed = 0.62;
  if (rake && !less) {
    const to = dir > 0 ? width + 20 : -40;
    const from = `translateX(${mid - 15}px) skewX(-6deg)`;
    all.push(rake.animate([{ transform: from, opacity: 0 }, { transform: from, opacity: 1, offset: 0.3 }, { transform: `translateX(${to}px) skewX(-6deg)`, opacity: 1 }], { duration: 160 + Math.abs(to - mid) / speed, delay: at - 160, fill: "both" }));
  }
  for (const s of sides.filter((x) => x.dataset.tableSide !== right)) {
    const way = rake ? dir : s.offsetLeft > mid / 2 ? 1 : -1;
    for (const [k, el] of [...s.querySelectorAll<HTMLElement>("[data-chip-of],[data-side-pile]")].entries()) {
      if (less) {
        all.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: at, fill: "both" }));
        continue;
      }
      const x = put(el, root).x;
      const far = way > 0 ? width - x + 100 : -(x + 100);
      const wait = rake ? Math.max(0, (Math.abs(x - mid) - el.offsetWidth / 2) / speed) : k * 40;
      all.push(el.animate([{ transform: "none" }, { transform: `translateX(${far}px) rotate(${el.dataset.chipOf ? way * 130 : 0}deg)` }], { duration: Math.abs(far) / speed, delay: at + wait, fill: "both" }));
    }
  }
  return () => all.forEach((a) => a.cancel());
}

/** Yours, and what it won, up to your points; or with `all`, everybody's back to whoever's it was: to their place in the row over the field where they have one, or away. Over everything, since
 *  the table's own place is cut off at the field. */
export function flyHome(root: HTMLElement, all: boolean) {
  const host = root.closest<HTMLElement>("[data-watch-along]") ?? document.body;
  const pile = host.querySelector<HTMLElement>("[data-pile]") ?? host.querySelector<HTMLElement>('[data-wa-chip="calls"]');
  const go = (el: HTMLElement | null, to: Element | null, wait: number, grow = 0.6) => {
    if (!el) return;
    const [a, b] = [el.getBoundingClientRect(), to?.getBoundingClientRect()];
    if (still() || !b?.width || !a.width) return void el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: wait, fill: "both" });
    const ghost = document.createElement("span");
    ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: "60", pointerEvents: "none" });
    const up = document.createElement("span");
    up.style.cssText = "display:block;position:absolute;inset:0";
    const copy = el.cloneNode(true) as HTMLElement;
    copy.classList.remove("tb-won");
    for (const x of copy.querySelectorAll(".tb-drop,.tb-jump")) x.classList.remove("tb-drop", "tb-jump");
    for (const x of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) for (const k of Object.keys(x.dataset)) delete x.dataset[k];
    Object.assign(copy.style, { position: "absolute", left: "0", top: "0", right: "auto", bottom: "auto", margin: "0" });
    up.append(copy);
    ghost.append(up);
    host.append(ghost);
    el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 10, delay: wait, fill: "forwards" });
    const [dx, dy] = [b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height / 2];
    const o = { duration: 440, delay: wait, fill: "both" as const };
    ghost.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.92 }, { transform: `translateX(${dx}px)`, opacity: 0 }], { ...o, easing: "cubic-bezier(.5,0,.6,1)" });
    const done = () => ghost.remove();
    up.animate([{ transform: "none", easing: RISE }, { transform: `translateY(${dy - 26}px) scale(${(1 + grow) / 2})`, offset: 0.62, easing: FALL }, { transform: `translateY(${dy}px) scale(${grow})` }], o).finished.then(done, done);
  };
  if (!all) {
    go(root.querySelector("[data-chip-you]"), pile, 0);
    return go(root.querySelector("[data-table-won]"), pile, 60, 0.4);
  }
  for (const [k, el] of [...root.querySelectorAll<HTMLElement>("[data-chip-of]:not([data-chip-mine]),[data-chip-you]")].slice(0, 12).entries()) go(el, el.dataset.chipYou != null ? pile : host.querySelector(`[data-runner="${CSS.escape(el.dataset.chipOf!)}"]`), k * 50, 0.5);
}
