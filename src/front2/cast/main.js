// The Cast (docs/design-round/front-page-2.md, A): Survivor 49's eighteen, cut out, on one stage from the top of the page to the bottom. A scene is only a place
// for each of them; between two scenes they walk from one to the next under your thumb.
import { $, make, put, wideScreen } from "../kit/kit.js";

/** Front to back. Their pictures are in a/cast/survivor-49/. */
export const CAST = ["savannah-louie", "jawan-pitts", "sophi-balerdi", "steven-ramm", "mc-chukwujekwu", "alex-moore", "rizo-velovic", "kristina-mills", "nate-moore", "sage-ahrens-nichols", "jason-treul", "shannon-fairweather", "jake-latimer", "sophie-segreti", "matt-williams", "annie-davis", "jeremiah-ing", "nicole-mazullo"];
const cast = $(".cast");
const toks = CAST.map((n) => make(`<div class="tok"><i></i><img src="a/cast/survivor-49/${n}.webp" alt=""></div>`));
// The back row's drawn first, so whoever's in front is in front.
[...toks].reverse().forEach((t) => cast.append(t));

/** The crowd: three rows, the front one biggest, each half a head over the one behind. */
function crowd(i) {
  const [w, h] = [innerWidth, innerHeight];
  const wide = wideScreen();
  const row = i < 5 ? 0 : i < 11 ? 1 : 2;
  const [first, n] = [[0, 5], [5, 6], [11, 7]][row];
  const size = wide ? [330, 280, 236][row] : w * [0.5, 0.42, 0.35][row];
  const k = i - first - (n - 1) / 2;
  const gap = wide ? [262, 222, 196][row] : w * [0.268, 0.212, 0.178][row];
  const head = wide ? h * [0.5, 0.375, 0.27][row] : 108 + w * 0.36 + w * [0.375, 0.17, 0][row];
  return { x: (wide ? w * 0.64 : w / 2) + k * gap - 60, y: head + size / 2 - 60 + Math.abs(k) * (row ? 4 : 9), s: size / 120 };
}
const draw = () => toks.forEach((t, i) => put(t, crowd(i)));
draw();
addEventListener("resize", draw);
