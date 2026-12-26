// A screen's state put up in a box: its first state whole, and what changed in each one after it (scripts/front/screens/copy.js). By itself in a file, since the script that
// copies the screens draws them with this same function to hold each up to its photo.
export function put(box, states, n, drawings = []) {
  // (A drawing that's in all of them is kept once.)
  const whole = (html) => html.replace(/\{\{(\d+)\}\}/g, (_, k) => drawings[k]);
  const from = box.at ?? -1;
  if (n === from) return;
  const again = n < from || from < 0;
  if (again) box.innerHTML = whole(states[0]);
  for (let i = (again ? 0 : from) + 1; i <= n; i++)
    for (const [path, html] of states[i]) {
      let e = box.firstElementChild;
      if (path) for (const k of path.split(".")) e = e.children[k];
      e.outerHTML = whole(html);
    }
  box.at = n;
}
