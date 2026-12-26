// A screen's state put up in a box: its first state whole, and what changed in each one after it (scripts/front/screens/copy.js). By itself in a file, since the script that
// copies the screens draws them with this same function to hold each up to its photo.
export function put(box, states, n, drawings = [], base = null) {
  // (A drawing that's in all of them is kept once.)
  const whole = (html) => html.replace(/\{\{(\d+)\}\}/g, (_, k) => drawings[k]);
  const from = box.at ?? -1;
  if (n === from) return;
  const again = n < from || from < 0;
  // (One that begins nearly as another does is kept as what's different: `base`, that other's first.)
  const told = typeof states[0] !== "string";
  if (again) box.innerHTML = whole(told ? base : states[0]);
  for (let i = again ? Number(!told) : from + 1; i <= n; i++)
    for (const [path, html] of states[i]) {
      let e = box.firstElementChild;
      if (path) for (const k of path.split(".")) e = e.children[k];
      e.outerHTML = whole(html);
    }
  box.at = n;
}
